/* Piezas comunes: pistas, reproductor (GstPlayer) y flujo de audio del provider base. */
import { raise } from "./engine.js";

export const TRACKS = {
  A: "Science is Fun",
  B: "Reconstructing More Science",
  C: "You Will Be Perfect",
  D: "Fichero dañado",
};
export const BLOCKS = 3; // bloques por pista (en la realidad son cientos)
export const RENDER_ID = "mediaRender0";

export const newPlayer = () => ({ name: "GstPlayer", pipeline: null, track: null, received: 0, mute: false, source: null });

/* ---------- GstPlayer: un hilo con una cola de comandos ---------- */

function command(w, name, text, apply) {
  const p = w.s.player;
  w.push({ type: "cmd", from: "render", to: "player", label: `cola ← ${name}`, text, code: ["g", "GstPlayer.send_command", "put"] });
  if (p.mute) {
    w.push({
      type: "return", from: "player", to: "render", label: "False", op: name,
      text: `El player no confirma ${name} en 2 s (TIMEOUT_SECS): wait_result() devuelve False.`,
      code: ["g", "GstPlayer.wait_result", "FutureTimeoutError", "retval = False"],
    });
    return false;
  }
  const result = w.thread("Hilo del GstPlayer", apply);
  w.push({
    type: "return", from: "player", to: "render", label: result ? "True" : "False", op: name,
    text: result ? `El player confirma ${name}.` : `No hay pipeline: el player responde False a ${name}.`,
    code: ["g", "GstPlayer.dispatch", `Cmd.${name}`],
  });
  return result;
}

export const player = {
  isPlaying: (w) => w.s.player.pipeline !== null,

  play(w, track) {
    return command(w, "PLAY", "El render pide al player que empiece. El comando va a una cola que atiende el hilo del player, y confirm_play_starts() espera la respuesta.", () => {
      const p = w.s.player;
      Object.assign(p, { pipeline: "PLAYING", track, received: 0 });
      w.at("player", "Crea el pipeline de GStreamer y lo pone en PLAYING. A partir de ahora pedirá bloques con need-data.", ["g", "GstPlayer.activate_stream", "setup_pipeline", "PLAYING"]);
      return true;
    });
  },
  stop(w) {
    return command(w, "STOP", "Pide al player que pare y espera la confirmación.", () => {
      const p = w.s.player;
      if (p.pipeline) {
        Object.assign(p, { pipeline: null, track: null });
        w.at("player", "Desmonta el pipeline: ya no hay reproducción en curso.", ["g", "GstPlayer.deactivate_stream", "NULL", "self.pipeline = None"]);
      }
      return true; // STOP se confirma aunque no hubiera pipeline
    });
  },
  setState(w, name, state) {
    return command(w, name, name === "PAUSE" ? "Pide pausar el pipeline sin desmontarlo: se conserva el punto exacto." : "Pide reanudar el pipeline pausado en el mismo punto.", () => {
      if (!w.s.player.pipeline) return false;
      w.s.player.pipeline = state;
      w.at("player", `El pipeline pasa a ${state}.`, ["g", "GstPlayer.set_pipeline_state", "set_state"]);
      return true;
    });
  },

  // El pipeline necesita datos. read() devuelve >0 (bytes), 0 (fin de pista) o null (error)
  needData(w, read, onExhausted) {
    const p = w.s.player;
    if (p.pipeline !== "PLAYING") {
      w.at("player", p.pipeline ? "En pausa: el pipeline no consume audio y no pide más bloques." : "No hay pipeline: nadie pide bloques.", ["g", "GstPlayer.on_need_data", "read_chunk"]);
      return "nada";
    }
    return w.thread("Hilo de GStreamer (need-data)", () => {
      w.push({ type: "cmd", from: "player", to: "render", label: "need-data → read_chunk(4096)", text: "Al pipeline le falta audio y llama a la función read_chunk que le dio el render.", code: ["g", "GstPlayer.on_need_data", "self.read_chunk(chunk_size)"] });
      const size = read();
      if (size === null) {
        w.push({ type: "return", from: "render", to: "player", label: "None", op: "read_chunk", text: "read_chunk capturó el error y devolvió None: el player aborta el flujo (ABORTED)." });
        w.log("player", "WARNING", "Stream aborted: the chunk could not be read.");
        Object.assign(p, { pipeline: null, track: null });
        w.at("player", "ABORTED desmonta el pipeline y NO avisa al render: on_track_exhausted solo se invoca con EXHAUSTED.", ["g", "GstPlayer.dispatch", "deactivate_stream() and command"]);
        return "abortado";
      }
      if (size === 0) {
        w.push({ type: "return", from: "render", to: "player", label: "b''", op: "read_chunk", text: "Un bloque vacío significa fin de pista." });
        Object.assign(p, { pipeline: null, track: null });
        w.at("player", "EXHAUSTED: desmonta el pipeline y, si procede, avisa al render desde un hilo nuevo.", ["g", "GstPlayer.dispatch", "deactivate_stream() and command", "Thread"]);
        if (onExhausted) w.thread("Hilo de fin de pista", onExhausted);
        return "fin";
      }
      p.received += 1;
      w.push({ type: "return", from: "render", to: "player", label: `${size} bytes`, op: "read_chunk", chunk: true, text: `El bloque llega al pipeline (push-buffer) y suena. Van ${p.received}.` });
      return "bloque";
    });
  },
};

/* ---------- StreamManager del proyecto base (ejercicios 1, 2, 5 y 6) ---------- */

export function getTrack(w, pid, id) {
  if (!w.s[pid].tracks.includes(id)) {
    w.at(pid, `La pista ${id} no está en self.tracks.`, ["p", "MediaProviderI.get_track", "except KeyError", "raise"]);
    raise("TrackError", "Track not found", id);
  }
  return id;
}

export const getTrackInfo = (w, pid, id, fn = "load_track") =>
  w.call("render", pid, "get_track_info", {
    args: [id], throws: ["IOError", "TrackError"],
    text: `El render solo tiene el id; pide el título de la pista ${id} al provider.`,
    code: ["r", `MediaRenderI.${fn}`, "get_track_info"],
    back: "Devuelve un TrackInfo con id y título.",
  }, () => getTrack(w, pid, id));

function closeOwn(w, pid) {
  const streams = w.s[pid].streams;
  if (streams[RENDER_ID]) {
    delete streams[RENDER_ID];
    w.log(pid, "INFO", `Closed stream for render '${RENDER_ID}'`);
    return true;
  }
  return false;
}

export const openStream = (w, pid, id, fn = "start_playback") =>
  w.call("render", pid, "open_stream", {
    args: [RENDER_ID, id], throws: ["BadIdentity", "IOError", "TrackError"],
    text: "El render pide abrir el flujo de audio. Se identifica con su propia identidad de Ice.",
    code: ["r", `MediaRenderI.${fn}`, "open_stream"],
    back: "El flujo queda abierto en el provider, listo para servir bloques.",
  }, () => {
    getTrack(w, pid, id);
    if (closeOwn(w, pid)) w.at(pid, "Había un flujo anterior de este render: lo cierra antes de abrir otro.", ["p", "MediaProviderI.open_stream", "close_stream"]);
    if (w.s[pid].bad.includes(id)) {
      w.at(pid, "GstTranscoder no puede leer el fichero: StreamedFile lanza IOError y no se guarda ningún flujo.", ["p", "StreamedFile.__init__", "raise"]);
      raise("IOError", "Error opening media file", id);
    }
    w.s[pid].streams[RENDER_ID] = { track: id, left: BLOCKS };
    w.at(pid, `Guarda el flujo en active_streams['${RENDER_ID}'].`, ["p", "MediaProviderI.open_stream", "StreamedFile"]);
    w.log(pid, "INFO", `Open stream for track '${TRACKS[id]}' on render '${RENDER_ID}'`);
  });

export const closeStream = (w, pid) =>
  w.call("render", pid, "close_stream", {
    args: [RENDER_ID], text: "Cierra el flujo de este render en el provider.",
    code: ["r", "MediaRenderI.stop", "close_stream"],
  }, () => {
    const had = closeOwn(w, pid);
    w.at(pid, had ? "Quita el flujo de active_streams y cierra el transcoder." : "No había flujo abierto: pop() devuelve None y no pasa nada.", ["p", "MediaProviderI.close_stream", "pop"]);
  });

export const getChunk = (w, pid, fn = "read_chunk") =>
  w.call("render", pid, "get_chunk", {
    args: [RENDER_ID, 4096], throws: ["IOError", "StreamError"], kind: "call",
    text: "Pide el siguiente bloque de audio. No es idempotent: repetirla entregaría otro bloque distinto.",
    code: ["r", `MediaRenderI.${fn}`, "get_chunk"],
    back: "Responde con los datos del bloque.",
  }, () => {
    const stream = w.s[pid].streams[RENDER_ID];
    if (!stream) {
      w.at(pid, "No hay ningún flujo abierto para ese render.", ["p", "MediaProviderI.get_chunk", "KeyError", "StreamError"]);
      raise("StreamError", "No open stream for render", RENDER_ID);
    }
    if (stream.left === 0) {
      closeOwn(w, pid);
      w.at(pid, "La pista se ha agotado: cierra el flujo y devuelve una secuencia vacía.", ["p", "MediaProviderI.get_chunk", "if not data", "close_stream"]);
      return 0;
    }
    stream.left -= 1;
    return 4096;
  });

// read_chunk del render: captura los errores y devuelve None
export function readChunk(w, pid, fn = "read_chunk") {
  try {
    return getChunk(w, typeof pid === "function" ? pid() : pid, fn);
  } catch (error) {
    if (error.type === "IOError" || error.type === "StreamError" || error.local) {
      w.at("render", `read_chunk captura ${error.type}, lo registra y devuelve None.`, ["r", `MediaRenderI.${fn}`, "except"]);
      w.log("render", error.local ? "CRITICAL" : "INFO", error.local ? error.type : `Stream closed while reading: ${error.reason}`);
      return null;
    }
    throw error;
  }
}

/* ---------- Tarjetas comunes ---------- */

export const streamText = (s) => (s ? `${s.track} · quedan ${s.left}` : "—");

export function providerCard(id, s, extra = []) {
  const streams = Object.entries(s.streams).map(([k, v]) => `${k}: ${streamText(v)}`);
  return {
    id, icon: "provider", title: s.name, sub: s.where, up: s.up, code: "MediaProviderI",
    rows: [["tracks", s.tracks.map((t) => (s.bad.includes(t) ? `${t}✗` : t)).join(" ")], ...extra, ["active_streams", streams.join(", ") || "{}"]],
  };
}

export function playerCard(s) {
  return {
    id: "player", icon: "player", title: "GstPlayer", sub: "hilo propio · cola de comandos", up: true, code: "GstPlayer",
    player: { state: s.pipeline, track: s.track, received: s.received },
    rows: [["pipeline", s.pipeline || "None"], ["pista", s.track || "—"], ["bloques", String(s.received)], ...(s.mute ? [["avería", "no confirma"]] : [])],
  };
}

/* ---------- Acciones de avería que comparten los ejercicios ---------- */

export const newProvider = (name, where, tracks, bad = []) => ({ name, where, up: true, tracks, bad, streams: {} });

export const setUp = (id, up, text) => (w) => {
  if (w.s[id].up === up) {
    w.at(id, up ? "Ya estaba en marcha: no cambia nada." : "Ya estaba apagado.");
    return false;
  }
  w.s[id].up = up;
  w.s[id].streams = {};
  w.at(id, text || (up ? "El provider arranca con la misma identidad y el mismo puerto, sin ningún flujo abierto." : "El proceso termina: se pierden los flujos abiertos, que solo estaban en memoria."));
  return true;
};

export const setMute = (mute) => (w) => {
  w.s.player.mute = mute;
  w.at("player", mute ? "Desde ahora el player no confirma ningún comando en los 2 s de plazo." : "El player vuelve a confirmar los comandos.");
};

export const breakFile = (pid, id) => (w) => {
  if (!w.s[pid].bad.includes(id)) w.s[pid].bad.push(id);
  w.at(pid, `El fichero de la pista ${id} deja de poder leerse. Sigue en el catálogo, que se cargó al arrancar, y lo que ya estaba abierto no se ve afectado.`);
};

export const ACT = (id, label, group, run, extra = {}) => ({ id, label, group, run, ...extra });
export const ENV = (id, label, run) => ({ id, label, group: "Averías", env: true, run: (w) => void run(w) });

export function finish(w, chunk) {
  for (let i = 0; i < 12; i += 1) if (chunk(w) !== "bloque") return;
}
