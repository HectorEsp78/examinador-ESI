/* Ejercicio 2: listas de reproducción. */
import { World, raise } from "./engine.js";
import { ACT, ENV, RENDER_ID, TRACKS, breakFile, closeStream, finish, getTrackInfo, newPlayer, newProvider, openStream, player, playerCard, providerCard, readChunk, setMute, setUp } from "./comun.js";

const T_LOAD = ["BadReference", "IOError", "PlayerError", "StreamError", "TrackError"];
const R = (name, ...hl) => ["r", `MediaRenderI.${name}`, ...hl];
const P = (name, ...hl) => ["p", `MediaProviderI.${name}`, ...hl];

// Lo que hay en el directorio playlists/ del provider
const FILES = [
  { file: "1-vol.playlist", id: "P1", ids: ["A", "B", "C"] },
  { file: "2-mezcla.playlist", id: "P2", ids: ["B", "Z", "D", "C"] },
  { file: "3-ajena.playlist", id: "P3", ids: ["Y", "Z"] },
  { file: "4-rota.playlist", error: "JSONDecodeError", why: "No es JSON válido" },
  { file: "5-fecha.playlist", error: "ValueError", why: "created_at no tiene el formato dd-mm-aaaa" },
];

function loadPlaylists(w, quiet) {
  const p = w.s.provider;
  p.playlists = {};
  for (const f of FILES) {
    if (f.error) {
      if (!quiet) {
        w.at("provider", `${f.file}: ${f.why}. Se registra un aviso y se salta el fichero; el provider arranca igual.`, P("load_playlists", "except", "Skipping playlist", "continue"));
        w.log("provider", "WARNING", `Skipping playlist '${f.file}': ${f.error}(...)`);
      }
      continue;
    }
    p.playlists[f.id] = f.ids.filter((t) => p.tracks.includes(t));
    const lost = f.ids.filter((t) => !p.tracks.includes(t));
    if (!quiet) w.at("provider", `${f.file} → ${f.id} = [${p.playlists[f.id].join(", ")}].${lost.length ? ` Descarta ${lost.join(" y ")}: este provider no tiene ${lost.length > 1 ? "esas pistas" : "esa pista"}.` : ""}`, P("read_playlist", "if tid in self.tracks"));
  }
  if (!quiet) w.log("provider", "INFO", `Load playlists: ${Object.keys(p.playlists).length} playlists`);
}

function world() {
  const w = new World({
    control: { name: "MediaControl" },
    render: { name: "MediaRender", up: true, provider: null, track: null, playlist: null, ids: [], index: 0, repeat: false, generation: 0, lock: null },
    player: newPlayer(),
    provider: { ...newProvider("MediaProvider", "mediaProvider0:tcp -p 10000", ["A", "B", "C", "D"], ["D"]), playlists: {} },
    files: { name: "playlists/" },
  });
  loadPlaylists(w, true);
  w.reach = (from, to) => (to === "provider" && !w.s.provider.up ? "ConnectionRefusedException" : null);
  return w;
}

const invoke = (w, op, args, throws, text, fn, back) =>
  w.call("control", "render", op, { args, throws, text, back, code: R(op, `def ${op}`) }, fn);

function ensureBound(w) {
  if (w.s.render.provider) return;
  w.at("render", "self.provider es None: no hay provider vinculado.", R("ensure_provider_bound", "raise"));
  raise("BadReference", "No MediaProvider bound");
}

function stopImpl(w) {
  w.lock("render", () => {
    if (w.s.render.provider) closeStream(w, "provider");
    if (!player.stop(w)) raise("PlayerError", "Failed to confirm stop");
  });
  w.log("render", "INFO", "Stopped");
}

function startPlayback(w) {
  const r = w.s.render;
  openStream(w, "provider", r.track);
  r.generation += 1;
  w.at("render", `generation pasa a ${r.generation}.`, R("start_playback", "self.generation += 1"));
  if (!player.play(w, r.track)) raise("PlayerError", "Failed to confirm playback");
}

function playImpl(w) {
  ensureBound(w);
  if (!w.s.render.track) {
    w.at("render", "No hay ninguna pista cargada.", R("play", "No track loaded"));
    raise("TrackError", "No track loaded");
  }
  w.lock("render", () => {
    if (player.isPlaying(w)) {
      w.at("render", "El player ya tiene un pipeline.", R("ensure_player_stopped", "raise"));
      raise("PlayerError", "Already playing");
    }
    startPlayback(w);
  });
}

function keepPlaying(w, fn) {
  const playing = player.isPlaying(w);
  w.at("render", playing ? "keep_playing_state(): está sonando, así que para primero y reproducirá al final." : "keep_playing_state(): no suena nada, solo cambia la pista.", R("keep_playing_state", "playing = self.player.is_playing()"));
  if (playing) stopImpl(w);
  try {
    fn();
  } finally {
    if (playing) {
      w.at("render", `El bloque finally vuelve a reproducir: ${w.s.render.track}.`, R("keep_playing_state", "finally", "self.play(current)"));
      playImpl(w);
    }
  }
}

function goto(w, id, ids, index) {
  const r = w.s.render;
  getTrackInfo(w, "provider", ids[index], "goto");
  keepPlaying(w, () => {
    Object.assign(r, { track: ids[index], playlist: id, ids, index });
    w.at("render", `Playlist ${id}, pista ${index + 1} de ${ids.length}: ${ids[index]}.`, R("goto", "self.current_track = track", "self.index = index"));
  });
}

function nextIndex(w) {
  const r = w.s.render;
  const say = (text, hl) => w.at("render", text, R("next_index", ...hl));
  if (!r.playlist) {
    say("No hay playlist cargada: next_index() devuelve None.", ["if self.playlist is None"]);
    return null;
  }
  if (r.index + 1 < r.ids.length) {
    say(`La siguiente posición es ${r.index + 1}.`, ["return self.index + 1"]);
    return r.index + 1;
  }
  if (r.repeat) {
    say("Era la última y la repetición está activa: vuelve a la posición 0.", ["if self.repeat", "return 0"]);
    return 0;
  }
  say("Era la última y no hay repetición: next_index() devuelve None.", ["if self.repeat"]);
  return null;
}

function onTrackEnd(w, generation) {
  const r = w.s.render;
  w.push({ type: "cmd", from: "player", to: "render", label: `on_track_end(${generation})`, text: "El player avisa de que la pista ha terminado, desde un hilo que no es de Ice.", code: ["g", "GstPlayer.dispatch", "Thread"] });
  w.lock("render", () => {
    if (generation !== r.generation || !r.provider) {
      w.at("render", "Es el final de una reproducción anterior, o ya no hay provider: se ignora.", R("on_track_end", "generation != self.generation", "return"));
      return;
    }
    const index = nextIndex(w);
    if (index === null) {
      w.at("render", "No hay más pistas: queda parado, con la última como pista actual.", R("on_track_end", "Track finished"));
      w.log("render", "INFO", "Track finished");
      return;
    }
    try {
      getTrackInfo(w, "provider", r.ids[index], "on_track_end");
      Object.assign(r, { track: r.ids[index], index });
      w.at("render", `Avance automático a la posición ${index}: ${r.track}.`, R("on_track_end", "self.current_track =", "self.index = index"));
      startPlayback(w);
      w.log("render", "INFO", `Auto-advance to: ${TRACKS[r.track]}`);
    } catch (e) {
      if (e.python) throw e;
      w.at("render", `El avance falla (${e.type}): se registra y la playlist se detiene ahí. Nadie llama a este método desde fuera, así que ningún cliente recibe la excepción.`, R("on_track_end", "except", "Could not advance"));
      w.log("render", "ERROR", `Could not advance to the next track: ${e.type}`);
    }
  });
}

const ops = {
  bind: (nul) => (w) => invoke(w, "bind_media_provider", [nul ? null : "mediaProvider0"], ["BadReference"], "El control entrega al render el proxy del provider.", () => {
    if (nul) {
      w.at("render", "El proxy es None.", R("bind_media_provider", "is None", "Null MediaProvider"));
      raise("BadReference", "Null MediaProvider");
    }
    try {
      w.call("render", "provider", "ice_ping", { text: "Comprueba que el provider responde.", code: R("bind_media_provider", "ice_timeout(500)", "ice_ping") }, () => {});
    } catch (e) {
      if (e.type !== "ConnectionRefusedException") throw e;
      raise("BadReference", "MediaProvider not reachable");
    }
    w.lock("render", () => {
      Object.assign(w.s.render, { provider: "mediaProvider0", playlist: null, ids: [] });
      w.at("render", "Guarda el proxy y descarta la playlist que hubiera.", R("bind_media_provider", "self.provider = media_provider", "self.playlist = None"));
    });
  }),
  unbind: (w) => invoke(w, "unbind_media_provider", [], [], "El control desvincula el provider.", () => w.lock("render", () => {
    try {
      stopImpl(w);
    } catch (e) {
      if (e.type !== "PlayerError") throw e;
      w.at("render", "La parada falla, pero la desvinculación sigue adelante.", R("unbind_media_provider", "except", "logger.error"));
    }
    Object.assign(w.s.render, { provider: null, playlist: null, ids: [] });
    w.at("render", "provider = None y playlist = None. La pista actual se conserva.", R("unbind_media_provider", "self.provider = None", "self.playlist = None"));
  })),
  all: (w) => w.call("control", "provider", "get_all_playlists", { text: "El control pregunta al provider qué playlists tiene.", code: P("get_all_playlists", "return"), back: "Devuelve una secuencia de Playlist." }, () => Object.keys(w.s.provider.playlists)),
  loadPl: (id) => (w) => invoke(w, "load_playlist", [id], [...T_LOAD, "PlaylistError"], `El control pide cargar la playlist ${id}.`, () => {
    ensureBound(w);
    w.lock("render", () => {
      const ids = w.call("render", "provider", "get_playlist", { args: [id], throws: ["PlaylistError"], text: "El render pide la playlist completa. Primero se valida todo: si algo falla, el reproductor no cambia.", code: R("load_playlist", "get_playlist"), back: "Devuelve un Playlist con sus track_ids." }, () => {
        const found = w.s.provider.playlists[id];
        if (found) return found.slice();
        w.at("provider", `No hay ninguna playlist ${id}.`, P("get_playlist", "except KeyError", "PlaylistError"));
        return raise("PlaylistError", "Playlist not found", id);
      });
      if (!ids.length) {
        w.at("render", "La playlist no tiene pistas: PlaylistError, sin haber tocado nada.", R("load_playlist", "Empty playlist"));
        raise("PlaylistError", "Empty playlist", id);
      }
      goto(w, id, ids, 0);
    });
  }),
  load: (id) => (w) => invoke(w, "load_track", [id], T_LOAD, `El control pide cargar la pista suelta ${id}.`, () => {
    ensureBound(w);
    w.lock("render", () => {
      keepPlaying(w, () => {
        getTrackInfo(w, "provider", id);
        w.s.render.track = id;
        w.at("render", `La pista actual pasa a ser ${id}.`, R("load_track", "self.current_track ="));
      });
      const had = w.s.render.playlist;
      Object.assign(w.s.render, { playlist: null, ids: [] });
      w.at("render", had ? "Cargar una pista suelta descarta la playlist." : "playlist = None (no había ninguna).", R("load_track", "self.playlist = None"));
    });
  }),
  play: (w) => invoke(w, "play", [], T_LOAD, "El control pide reproducir.", () => playImpl(w)),
  stop: (w) => invoke(w, "stop", [], ["PlayerError"], "El control pide parar.", () => stopImpl(w)),
  next: (w) => invoke(w, "next", [], T_LOAD, "El control pide la pista siguiente.", () => w.lock("render", () => {
    const index = nextIndex(w);
    if (index === null) {
      w.at("render", "No hay adónde ir: retorna sin hacer nada y lo que sonaba sigue sonando.", R("next", "return"));
      return;
    }
    ensureBound(w);
    goto(w, w.s.render.playlist, w.s.render.ids, index);
  })),
  previous: (w) => invoke(w, "previous", [], T_LOAD, "El control pide la pista anterior.", () => w.lock("render", () => {
    const r = w.s.render;
    if (!r.playlist || r.index === 0) {
      w.at("render", r.playlist ? "Está en la primera: no hace nada, aunque la repetición esté activa." : "No hay playlist: no hace nada.", R("previous", "self.index == 0", "return"));
      return;
    }
    ensureBound(w);
    goto(w, r.playlist, r.ids, r.index - 1);
  })),
  repeat: (on) => (w) => invoke(w, "set_repeat", [on], [], on ? "Activa la repetición de la playlist." : "Desactiva la repetición.", () => {
    w.s.render.repeat = on;
    w.at("render", "Solo guarda el valor; lo consultará next_index().", R("set_repeat", "self.repeat"));
  }),
  current: (w) => invoke(w, "get_current_track", [], [], "El control consulta la pista actual.", () => w.s.render.track, "Devuelve un TrackInfo, o None si no hay pista."),
  chunk: (w) => player.needData(w, () => readChunk(w, "provider"), () => onTrackEnd(w, w.s.render.generation)),
};

export default {
  id: "e2", num: "2", title: "Listas de reproducción", files: { r: "soluciones/e2/media_render.py", p: "soluciones/e2/media_provider.py", g: "spotifice_v0/gst_player.py" },
  intro: "El provider lee playlists de disco y el render las recorre: siguiente, anterior, repetición y avance automático.",
  world,
  areas: ["control render player", "files provider ."],
  links: [["control", "render"], ["control", "provider"], ["render", "provider"], ["render", "player"], ["files", "provider"]],
  flow: (s) => (s.provider.streams[RENDER_ID] && s.player.pipeline ? ["provider", "render", "player"] : null),
  cards: (s) => [
    { id: "control", icon: "control", title: "MediaControl", sub: "cliente", up: true, rows: [["Render.Proxy", "mediaRender0"], ["Provider.Proxy", "mediaProvider0"]] },
    { id: "render", icon: "render", title: "MediaRender", sub: "mediaRender0:tcp -p 10001", up: true, badge: s.player.pipeline ? "SONANDO" : "PARADO",
      rows: [["current_track", s.render.track || "None"], ["playlist", s.render.playlist ? `${s.render.playlist} [${s.render.ids.map((t, i) => (i === s.render.index ? `▸${t}` : t)).join(" ")}]` : "None"], ["index", String(s.render.index)], ["repeat", s.render.repeat ? "True" : "False"], ["provider", s.render.provider || "None"], ["generation", String(s.render.generation)], ["lock", s.render.lock ? "tomado" : "libre"]] },
    playerCard(s.player),
    providerCard("provider", s.provider, [["playlists", Object.entries(s.provider.playlists).map(([k, v]) => `${k}=[${v.join(" ")}]`).join(" ")]]),
    { id: "files", icon: "files", title: "playlists/", sub: "ficheros JSON del provider", up: true, rows: FILES.map((f) => [f.file.replace(".playlist", ""), f.error ? "no se puede leer" : `${f.id}: ${f.ids.join(" ")}`]) },
  ],
  summary: (s) => [s.render.track, s.render.playlist, s.render.playlist ? s.render.index : null, s.render.repeat, !!s.render.provider, s.player.pipeline, s.provider.streams[RENDER_ID]?.track || null],
  actions: [
    ACT("all", "get_all_playlists()", "Contenido", ops.all),
    ACT("bind", "bind(provider)", "Conexión", ops.bind(false)),
    ACT("bindNull", "bind(None)", "Conexión", ops.bind(true)),
    ACT("unbind", "unbind()", "Conexión", ops.unbind),
    ACT("loadP1", "load_playlist(P1)", "Contenido", ops.loadPl("P1")),
    ACT("loadP2", "load_playlist(P2) con D dañada", "Contenido", ops.loadPl("P2")),
    ACT("loadP3", "load_playlist(P3) vacía", "Contenido", ops.loadPl("P3")),
    ACT("loadPX", "load_playlist(PX) no existe", "Contenido", ops.loadPl("PX")),
    ACT("loadA", "load_track(A)", "Contenido", ops.load("A")),
    ACT("loadD", "load_track(D) dañada", "Contenido", ops.load("D")),
    ACT("loadX", "load_track(X) no existe", "Contenido", ops.load("X")),
    ACT("current", "get_current_track()", "Contenido", ops.current),
    ACT("play", "play()", "Reproducción", ops.play),
    ACT("stop", "stop()", "Reproducción", ops.stop),
    ACT("next", "next()", "Reproducción", ops.next),
    ACT("previous", "previous()", "Reproducción", ops.previous),
    ACT("repeatOn", "set_repeat(True)", "Reproducción", ops.repeat(true)),
    ACT("repeatOff", "set_repeat(False)", "Reproducción", ops.repeat(false)),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", (w) => {
      const start = w.s.render.generation;
      for (let i = 0; i < 12 && w.s.render.generation === start; i += 1) if (ops.chunk(w) !== "bloque") return;
    }),
    ENV("kill", "Apagar el provider", setUp("provider", false)),
    ENV("revive", "Arrancar el provider", (w) => {
      if (setUp("provider", true, "El provider arranca y vuelve a leer el directorio de playlists.")(w)) loadPlaylists(w);
    }),
    ENV("breakA", "Se estropea el fichero de A", breakFile("provider", "A")),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "sin", label: "Recién arrancado, sin vincular", pre: [] },
    { id: "vinc", label: "Vinculado, sin pista", pre: ["bind"] },
    { id: "suelta", label: "Sonando la pista suelta A", pre: ["bind", "loadA", "play", "chunk"] },
    { id: "p1", label: "P1 en la primera, parado", pre: ["bind", "loadP1"] },
    { id: "p1s", label: "P1 en la primera, sonando", pre: ["bind", "loadP1", "play", "chunk"] },
    { id: "p1m", label: "P1 en la segunda, sonando", pre: ["bind", "loadP1", "play", "next"] },
    { id: "p1u", label: "P1 en la última, sonando", pre: ["bind", "loadP1", "play", "next", "next"] },
    { id: "p1r", label: "P1 en la última, sonando, con repetición", pre: ["bind", "loadP1", "play", "next", "next", "repeatOn"] },
    { id: "p2", label: "P2 sonando justo antes de la pista dañada", pre: ["bind", "loadP2", "play"] },
    { id: "caido", label: "P1 sonando y el provider se cae", pre: ["bind", "loadP1", "play", "next", "kill"] },
    { id: "mute", label: "P1 sonando y el player no confirma", pre: ["bind", "loadP1", "play", "mute"] },
    { id: "unb", label: "Desvinculado con P1 cargada antes", pre: ["bind", "loadP1", "unbind"] },
  ],
  cases: [
    { t: "Arranque del provider: leer las playlists", d: "Ficheros correctos, con pistas ajenas, con JSON roto y con la fecha mal escrita.", pre: ["kill"], run: ["revive", "all"] },
    { t: "Reproducir una playlist entera", d: "Al agotarse cada pista, on_track_end() pasa a la siguiente sin que el control intervenga.", pre: ["bind"], run: ["loadP1", "play", "finish", "finish", "finish"] },
    { t: "Repetición de la playlist", d: "De la última vuelve a la primera.", pre: ["bind", "loadP1", "play", "next", "next"], run: ["repeatOn", "finish", "chunk"] },
    { t: "next() y previous() mientras suena", d: "Cada salto para, cambia y vuelve a reproducir.", pre: ["bind", "loadP1", "play", "chunk"], run: ["next", "next", "next", "previous", "previous", "previous"] },
    { t: "next() y previous() en parado", d: "Cambia la pista, pero no empieza a sonar.", pre: ["bind", "loadP1"], run: ["next", "previous", "play"] },
    { t: "Los extremos con repetición", d: "next() en la última vuelve al principio; previous() en la primera no hace nada.", pre: ["bind", "loadP1", "repeatOn"], run: ["previous", "next", "next", "next"] },
    { t: "Playlist vacía o inexistente", d: "PlaylistError sin tocar lo que estaba sonando.", pre: ["bind", "loadP1", "play", "chunk"], run: ["loadP3", "loadPX", "chunk"] },
    { t: "Una pista suelta descarta la playlist", d: "Después, next() y previous() no hacen nada.", pre: ["bind", "loadP1", "play"], run: ["loadA", "next", "previous"] },
    { t: "Pista dañada en mitad de la playlist (automático)", d: "El avance falla, se registra y la playlist se detiene en la dañada. next() permite seguir.", pre: ["bind", "loadP2", "play"], run: ["finish", "current", "next", "play"] },
    { t: "Pista dañada en mitad de la playlist (con next)", d: "Aquí el cliente sí recibe IOError.", pre: ["bind", "loadP2", "play"], run: ["next", "current", "next", "play"] },
    { t: "load_track() de una pista inexistente", d: "Falla la carga: la playlist se conserva y vuelve a sonar la pista de antes.", pre: ["bind", "loadP1", "play", "next"], run: ["loadX", "next"] },
    { t: "El provider se cae a mitad de playlist", d: "El flujo se aborta y no hay avance automático.", pre: ["bind", "loadP1", "play", "chunk"], run: ["kill", "chunk", "next", "revive", "next", "play"] },
    { t: "Vincular otra vez descarta la playlist", d: "La pista actual se conserva y se puede reproducir.", pre: ["bind", "loadP1", "next"], run: ["bind", "next", "play"] },
  ],
};
