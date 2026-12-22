/* Ejercicio 1: control de la reproducción (estados, pausa, repetición e histórico). */
import { World, raise } from "./engine.js";
import { ACT, ENV, TRACKS, RENDER_ID, breakFile, closeStream, finish, getTrackInfo, newPlayer, newProvider, openStream, player, playerCard, providerCard, readChunk, setMute, setUp } from "./comun.js";

const T = {
  load: ["BadReference", "IOError", "PlayerError", "StreamError", "TrackError"],
  player: ["PlayerError"],
};

function world() {
  const w = new World({
    control: { name: "MediaControl" },
    render: { name: "MediaRender", provider: null, track: null, state: "STOPPED", repeat: false, history: [], generation: 0, lock: null },
    player: newPlayer(),
    provider: newProvider("MediaProvider", "mediaProvider0:tcp -p 10000", ["A", "B", "C", "D"], ["D"]),
  });
  w.reach = (from, to) => (to === "provider" && !w.s.provider.up ? "ConnectionRefusedException" : null);
  return w;
}

const R = (name, ...hl) => ["r", `MediaRenderI.${name}`, ...hl];
const invoke = (w, op, args, throws, text, fn, back) =>
  w.call("control", "render", op, { args, throws, text, back, code: R(op, `def ${op}`) }, fn);

function ensureBound(w) {
  if (!w.s.render.provider) {
    w.at("render", "self.provider es None: no hay provider vinculado.", R("ensure_provider_bound", "raise"));
    raise("BadReference", "No MediaProvider bound");
  }
}

function startPlayback(w) {
  const r = w.s.render;
  openStream(w, "provider", r.track);
  r.generation += 1;
  w.at("render", `generation pasa a ${r.generation}: así se distinguen los finales de reproducciones anteriores.`, R("start_playback", "self.generation += 1"));
  if (!player.play(w, r.track)) raise("PlayerError", "Failed to confirm playback");
  r.state = "PLAYING";
  w.at("render", "Con el player confirmado, el estado pasa a PLAYING.", R("start_playback", "State.PLAYING"));
}

function stopImpl(w) {
  const r = w.s.render;
  w.lock("render", () => {
    if (r.provider) closeStream(w, "provider");
    r.state = "STOPPED";
    w.at("render", "El estado pasa a STOPPED antes de confirmar la parada. La pista actual se conserva.", R("stop", "State.STOPPED"));
    if (!player.stop(w)) raise("PlayerError", "Failed to confirm stop");
  });
  w.log("render", "INFO", "Stopped");
}

function changeTrack(w, id) {
  const r = w.s.render;
  const saved = r.state;
  w.at("render", `change_track() recuerda el estado de partida: ${saved}.`, R("change_track", "saved_state = self.state"));
  if (saved !== "STOPPED") stopImpl(w);
  r.track = id;
  w.at("render", `La pista actual pasa a ser ${id}.`, R("change_track", "self.current_track = track"));
  if (saved === "PLAYING") startPlayback(w);
  else if (saved === "PAUSED") {
    r.state = "PAUSED";
    w.at("render", "Vuelve a PAUSED, pero sin pipeline: play() empezará la pista nueva desde el principio.", R("change_track", "self.state = State.PAUSED"));
  }
}

const ops = {
  bind: (w) => invoke(w, "bind_media_provider", ["mediaProvider0"], ["BadReference"], "El control entrega al render el proxy del provider.", () => {
    try {
      w.call("render", "provider", "ice_ping", { text: "Comprueba que el provider responde, con un plazo de 500 ms.", code: R("bind_media_provider", "ice_timeout(500)", "ice_ping") }, () => {});
    } catch (e) {
      if (e.type !== "ConnectionRefusedException") throw e;
      raise("BadReference", "MediaProvider not reachable");
    }
    w.lock("render", () => {
      w.s.render.provider = "mediaProvider0";
      w.s.render.history = [];
      w.at("render", "Guarda el proxy y vacía el histórico. No toca ni la pista actual ni el estado.", R("bind_media_provider", "self.provider = media_provider", "history.clear"));
    });
    w.log("render", "INFO", "Bound to MediaProvider 'mediaProvider0'");
  }),
  bindNull: (w) => invoke(w, "bind_media_provider", [null], ["BadReference"], "El control pasa un proxy nulo.", () => {
    w.at("render", "Lo primero que se comprueba es si el proxy es None.", R("bind_media_provider", "is None", "Null MediaProvider"));
    raise("BadReference", "Null MediaProvider");
  }),
  unbind: (w) => invoke(w, "unbind_media_provider", [], [], "El control desvincula el provider.", () =>
    w.lock("render", () => {
      try {
        stopImpl(w);
      } catch (e) {
        if (e.type !== "PlayerError") throw e;
        w.at("render", "La parada falla, pero la desvinculación sigue adelante.", R("unbind_media_provider", "except", "logger.error"));
        w.log("render", "ERROR", `Unbinding despite stop failure: ${e.reason}`);
      }
      w.s.render.provider = null;
      w.s.render.history = [];
      w.at("render", "provider = None e histórico vacío. La pista actual se conserva.", R("unbind_media_provider", "self.provider = None", "history.clear"));
    })),
  load: (id) => (w) => invoke(w, "load_track", [id], T.load, `El control pide cargar la pista ${id}.`, () => {
    ensureBound(w);
    w.lock("render", () => {
      const r = w.s.render;
      getTrackInfo(w, "provider", id);
      const reloading = r.track === id;
      changeTrack(w, id);
      if (reloading) w.at("render", "Era la misma pista: el histórico no cambia.", R("load_track", "if not reloading"));
      else {
        r.history.push(id);
        w.at("render", `Añade ${id} al histórico.`, R("load_track", "history.append"));
      }
    });
    w.log("render", "INFO", `Current track set to: ${TRACKS[id] || id}`);
  }),
  play: (w) => invoke(w, "play", [], T.load, "El control pide reproducir.", () => {
    ensureBound(w);
    const r = w.s.render;
    if (!r.track) {
      w.at("render", "No hay pista cargada.", R("play", "No track loaded"));
      raise("TrackError", "No track loaded");
    }
    w.lock("render", () => {
      if (r.state === "PLAYING") {
        w.at("render", "El estado ya es PLAYING. Se mira self.state, no el pipeline.", R("play", "== State.PLAYING", "Already playing"));
        raise("PlayerError", "Already playing");
      }
      if (r.state === "PAUSED" && player.isPlaying(w)) {
        w.at("render", "Está en pausa y conserva el pipeline: se reanuda en el mismo punto, sin abrir otro flujo.", R("play", "is_playing()"));
        if (!player.setState(w, "RESUME", "PLAYING")) raise("PlayerError", "Failed to resume playback");
        r.state = "PLAYING";
        w.at("render", "El estado vuelve a PLAYING.", R("play", "self.state = State.PLAYING"));
        return;
      }
      w.at("render", r.state === "PAUSED" ? "Está en PAUSED, pero sin pipeline (se cambió de pista en pausa): empieza desde el principio." : "Estaba parado: empieza desde el principio.", R("play", "start_playback"));
      startPlayback(w);
    });
  }),
  pause: (w) => invoke(w, "pause", [], T.player, "El control pide pausar.", () =>
    w.lock("render", () => {
      const r = w.s.render;
      if (r.state === "STOPPED") {
        w.at("render", "No se puede pausar lo que está parado.", R("pause", "Cannot pause"));
        raise("PlayerError", "Cannot pause when stopped");
      }
      if (r.state === "PAUSED") {
        w.at("render", "Ya está en pausa: retorna sin hacer nada.", R("pause", "return"));
        return;
      }
      if (!player.setState(w, "PAUSE", "PAUSED")) raise("PlayerError", "Failed to pause playback");
      r.state = "PAUSED";
      w.at("render", "Con la confirmación del player, el estado pasa a PAUSED.", R("pause", "self.state = State.PAUSED"));
    })),
  stop: (w) => invoke(w, "stop", [], T.player, "El control pide parar.", () => stopImpl(w)),
  repeat: (on) => (w) => invoke(w, "set_repeat", [on], [], on ? "Activa la repetición de la pista actual." : "Desactiva la repetición.", () => {
    w.s.render.repeat = on;
    w.at("render", "Solo guarda el valor. Se consultará cuando termine la pista.", R("set_repeat", "self.repeat"));
  }),
  previous: (w) => invoke(w, "previous", [], T.load, "El control pide volver a la pista anterior.", () =>
    w.lock("render", () => {
      const r = w.s.render;
      if (r.history.length < 2) {
        w.at("render", "El histórico tiene menos de dos pistas: no hace nada, ni siquiera lanza una excepción.", R("previous", "len(self.history) < 2", "return"));
        return;
      }
      ensureBound(w);
      const id = r.history[r.history.length - 2];
      w.at("render", `La penúltima del histórico es ${id}.`, R("previous", "history[-2]"));
      getTrackInfo(w, "provider", id, "previous");
      changeTrack(w, id);
      r.history.pop();
      w.at("render", "Quita del histórico la pista que se abandona.", R("previous", "history.pop"));
    })),
  status: (w) => invoke(w, "get_status", [], [], "El control consulta el estado. Esta operación no toma el cerrojo.", () => {
    const r = w.s.render;
    return `${r.state}, ${r.track || "None"}, repeat=${r.repeat ? "True" : "False"}`;
  }, "Devuelve un PlaybackStatus con estado, pista y repetición."),
  chunk: (w) => player.needData(w, () => readChunk(w, "provider"), () => onTrackEnd(w, w.s.render.generation)),
};

function onTrackEnd(w, generation) {
  const r = w.s.render;
  w.push({ type: "cmd", from: "player", to: "render", label: `on_track_end(${generation})`, text: "El player avisa de que la pista ha terminado, desde un hilo que no es de Ice.", code: ["g", "GstPlayer.dispatch", "Thread"] });
  w.lock("render", () => {
    if (generation !== r.generation || r.state !== "PLAYING") {
      w.at("render", "La generación no coincide o el estado no es PLAYING: es un final antiguo y se ignora.", R("on_track_end", "generation != self.generation", "return"));
      return;
    }
    if (r.repeat && r.provider) {
      try {
        w.at("render", "La repetición está activa: vuelve a abrir el flujo de la misma pista.", R("on_track_end", "if self.repeat", "start_playback"));
        startPlayback(w);
        return;
      } catch (e) {
        if (e.python) throw e;
        w.at("render", `No se ha podido repetir (${e.type}): lo registra y sigue.`, R("on_track_end", "Repeat failed"));
        w.log("render", "ERROR", `Repeat failed: ${e.type}`);
      }
    }
    r.state = "STOPPED";
    w.at("render", "Fin de la pista: STOPPED. Sigue siendo la pista actual.", R("on_track_end", "self.state = State.STOPPED"));
    w.log("render", "INFO", "Track finished");
  });
}

export default {
  id: "e1", num: "1", title: "Control de la reproducción", files: { r: "soluciones/e1/media_render.py", p: "soluciones/e1/media_provider.py", g: "spotifice_v0/gst_player.py" },
  intro: "El render gana estado propio (PLAYING, PAUSED, STOPPED), pausa, repetición de pista e histórico para volver atrás.",
  world,
  areas: ["control render player", ". provider ."],
  links: [["control", "render"], ["render", "provider"], ["render", "player"]],
  flow: (s) => (s.provider.streams[RENDER_ID] && s.player.pipeline === "PLAYING" ? ["provider", "render", "player"] : null),
  cards: (s) => [
    { id: "control", icon: "control", title: "MediaControl", sub: "cliente", up: true, rows: [["Render.Proxy", "mediaRender0:tcp -p 10001"], ["Provider.Proxy", "mediaProvider0:tcp -p 10000"]] },
    {
      id: "render", icon: "render", title: "MediaRender", sub: "mediaRender0:tcp -p 10001", up: true, badge: s.render.state,
      rows: [["state", s.render.state], ["current_track", s.render.track || "None"], ["repeat", s.render.repeat ? "True" : "False"], ["history", `[${s.render.history.join(", ")}]`], ["provider", s.render.provider || "None"], ["generation", String(s.render.generation)], ["lock", s.render.lock ? "tomado" : "libre"]],
    },
    playerCard(s.player),
    providerCard("provider", s.provider),
  ],
  summary: (s) => [s.render.state, s.render.track, s.render.history.join(""), s.render.repeat, !!s.render.provider, s.player.pipeline, s.provider.streams[RENDER_ID]?.track || null],
  actions: [
    ACT("bind", "bind(provider)", "Conexión", ops.bind),
    ACT("bindNull", "bind(None)", "Conexión", ops.bindNull),
    ACT("unbind", "unbind()", "Conexión", ops.unbind),
    ACT("loadA", "load_track(A)", "Contenido", ops.load("A")),
    ACT("loadB", "load_track(B)", "Contenido", ops.load("B")),
    ACT("loadC", "load_track(C)", "Contenido", ops.load("C")),
    ACT("loadD", "load_track(D) dañada", "Contenido", ops.load("D")),
    ACT("loadX", "load_track(X) no existe", "Contenido", ops.load("X")),
    ACT("play", "play()", "Reproducción", ops.play),
    ACT("pause", "pause()", "Reproducción", ops.pause),
    ACT("stop", "stop()", "Reproducción", ops.stop),
    ACT("previous", "previous()", "Reproducción", ops.previous),
    ACT("repeatOn", "set_repeat(True)", "Reproducción", ops.repeat(true)),
    ACT("repeatOff", "set_repeat(False)", "Reproducción", ops.repeat(false)),
    ACT("status", "get_status()", "Reproducción", ops.status),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", (w) => finish(w, ops.chunk)),
    ENV("kill", "Apagar el provider", setUp("provider", false)),
    ENV("revive", "Arrancar el provider", setUp("provider", true)),
    ENV("breakA", "Se estropea el fichero de A", breakFile("provider", "A")),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "sin", label: "Recién arrancado, sin vincular", pre: [] },
    { id: "vinc", label: "Vinculado, sin pista", pre: ["bind"] },
    { id: "stopA", label: "STOPPED con A cargada", pre: ["bind", "loadA"] },
    { id: "playA", label: "PLAYING A", pre: ["bind", "loadA", "play", "chunk"] },
    { id: "pauseA", label: "PAUSED A (con pipeline)", pre: ["bind", "loadA", "play", "chunk", "pause"] },
    { id: "pauseB", label: "PAUSED B tras cambiar en pausa (sin pipeline)", pre: ["bind", "loadA", "play", "pause", "loadB"] },
    { id: "histAB", label: "PLAYING B, histórico [A, B]", pre: ["bind", "loadA", "loadB", "play"] },
    { id: "rep", label: "PLAYING A con repetición", pre: ["bind", "loadA", "repeatOn", "play"] },
    { id: "failD", label: "load_track(D) falló mientras sonaba A", pre: ["bind", "loadA", "play", "loadD"] },
    { id: "caido", label: "PLAYING A y el provider se cae", pre: ["bind", "loadA", "loadB", "loadA", "play", "kill"] },
    { id: "abort", label: "Flujo abortado (PLAYING sin pipeline)", pre: ["bind", "loadA", "play", "kill", "chunk", "revive"] },
    { id: "mute", label: "PLAYING A y el player no confirma", pre: ["bind", "loadB", "loadA", "play", "mute"] },
    { id: "unb", label: "Desvinculado con A cargada", pre: ["bind", "loadA", "unbind"] },
  ],
  cases: [
    { t: "Listado 2 del enunciado, completo", d: "Todo el recorrido: vincular, cargar, reproducir, cambiar de pista sonando, pausar, volver atrás y repetir.", run: ["bind", "stop", "loadA", "play", "chunk", "status", "loadB", "chunk", "pause", "previous", "play", "chunk", "repeatOn", "stop", "status"] },
    { t: "Reproducir una pista entera", d: "Los bloques de audio van del provider al render y de ahí al player, hasta el bloque vacío.", run: ["bind", "loadA", "play", "finish"] },
    { t: "Pausar y reanudar en el mismo punto", d: "El pipeline se conserva: no se abre otro flujo.", pre: ["bind", "loadA", "play", "chunk"], run: ["pause", "chunk", "play", "chunk"] },
    { t: "Cambiar de pista en pausa", d: "Queda en PAUSED sin pipeline, y play() empieza la nueva desde el principio.", pre: ["bind", "loadA", "play", "pause"], run: ["loadB", "play", "chunk"] },
    { t: "Repetición al terminar la pista", d: "on_track_end vuelve a abrir el flujo de la misma pista.", pre: ["bind", "loadA", "play"], run: ["repeatOn", "finish", "chunk"] },
    { t: "Histórico: previous() varias veces", d: "Cada previous() quita la última pista hasta quedar una.", pre: ["bind", "loadA", "loadB", "loadC", "play"], run: ["previous", "previous", "previous"] },
    { t: "Recargar la pista actual", d: "Vuelve a empezar, pero no se añade al histórico.", pre: ["bind", "loadA", "play", "chunk"], run: ["loadA"] },
    { t: "La carga falla a medias (pista dañada)", d: "La pista actual ya ha cambiado, pero el histórico no: previous() se salta una pista.", pre: ["bind", "loadC", "loadA", "play"], run: ["loadD", "previous"] },
    { t: "Pista que no existe", d: "TrackError antes de tocar nada: lo que sonaba sigue sonando.", pre: ["bind", "loadA", "play"], run: ["loadX", "chunk"] },
    { t: "El provider se cae mientras suena", d: "El flujo se aborta, pero el estado se queda en PLAYING. Hace falta stop() para volver a reproducir.", pre: ["bind", "loadA", "play", "chunk"], run: ["kill", "chunk", "pause", "play", "revive", "stop", "play"] },
    { t: "La repetición falla", d: "El fichero deja de poder leerse mientras suena. Al acabar, open_stream() da IOError y el render se queda en STOPPED.", pre: ["bind", "loadA", "repeatOn", "play", "chunk"], run: ["breakA", "finish", "status"] },
    { t: "El player no confirma la parada", d: "stop() lanza PlayerError con el estado ya en STOPPED; unbind() sigue adelante.", pre: ["bind", "loadA", "play", "mute"], run: ["stop", "status", "unbind"] },
    { t: "Vincular otra vez vacía el histórico", d: "La pista actual no cambia, así que recargarla no la añade.", pre: ["bind", "loadA", "loadB"], run: ["bind", "loadB", "loadA", "previous"] },
    { t: "Errores de orden", d: "Qué excepción sale en cada operación sin vincular o sin pista.", run: ["play", "loadA", "pause", "previous", "bind", "play", "pause", "bindNull"] },
  ],
};
