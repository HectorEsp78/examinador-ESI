/* Proyecto base: vincular, cargar, reproducir y parar. */
import { World } from "./engine.js";
import { ACT, ENV, RENDER_ID, breakFile, newPlayer, newProvider, playerCard, providerCard, setMute, setUp } from "./comun.js";
import { baseRender, newRender, renderCard } from "./base.js";

const ops = baseRender({ chunkFn: "chunk_reader" });

function world() {
  const w = new World({
    control: { name: "MediaControl" },
    render: newRender(),
    player: newPlayer(),
    provider: newProvider("MediaProvider", "mediaProvider0:tcp -p 10000", ["A", "B", "C", "D"], ["D"]),
  });
  w.reach = (from, to) => (to === "provider" && !w.s.provider.up ? "ConnectionRefusedException" : null);
  return w;
}

const allTracks = (w) =>
  w.call("control", "provider", "get_all_tracks", { throws: ["IOError"], text: "El control pide el catálogo directamente al provider.", code: ["p", "MediaProviderI.get_all_tracks", "return"], back: "Devuelve una secuencia de TrackInfo." }, () => w.s.provider.tracks.slice());

export default {
  id: "e0", num: "Base", title: "Proyecto base", files: { r: "icegrid/spotifice/media_render.py", p: "spotifice_v0/media_provider.py", g: "spotifice_v0/gst_player.py" },
  intro: "El punto de partida: un control que da órdenes, un render que reproduce y un provider que sirve el audio por bloques.",
  world,
  areas: ["control render player", ". provider ."],
  links: [["control", "render"], ["control", "provider"], ["render", "provider"], ["render", "player"]],
  flow: (s) => (s.provider.streams[RENDER_ID] && s.player.pipeline ? ["provider", "render", "player"] : null),
  cards: (s) => [
    { id: "control", icon: "control", title: "MediaControl", sub: "cliente", up: true, rows: [["Render.Proxy", "mediaRender0"], ["Provider.Proxy", "mediaProvider0"]] },
    renderCard(s),
    playerCard(s.player),
    providerCard("provider", s.provider),
  ],
  summary: (s) => [s.render.track, !!s.render.provider, s.player.pipeline, s.provider.streams[RENDER_ID]?.track || null],
  actions: [
    ACT("tracks", "get_all_tracks()", "Contenido", allTracks),
    ACT("bind", "bind(provider)", "Conexión", ops.bind("provider")),
    ACT("bindNull", "bind(None)", "Conexión", ops.bind(null)),
    ACT("unbind", "unbind()", "Conexión", ops.unbind),
    ACT("loadA", "load_track(A)", "Contenido", ops.load("A")),
    ACT("loadB", "load_track(B)", "Contenido", ops.load("B")),
    ACT("loadD", "load_track(D) dañada", "Contenido", ops.load("D")),
    ACT("loadX", "load_track(X) no existe", "Contenido", ops.load("X")),
    ACT("current", "get_current_track()", "Contenido", ops.current),
    ACT("play", "play()", "Reproducción", ops.play),
    ACT("stop", "stop()", "Reproducción", ops.stop),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", ops.finish),
    ENV("kill", "Apagar el provider", setUp("provider", false)),
    ENV("revive", "Arrancar el provider", setUp("provider", true)),
    ENV("breakA", "Se estropea el fichero de A", breakFile("provider", "A")),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "sin", label: "Recién arrancado, sin vincular", pre: [] },
    { id: "vinc", label: "Vinculado, sin pista", pre: ["bind"] },
    { id: "stopA", label: "A cargada, parado", pre: ["bind", "loadA"] },
    { id: "playA", label: "Sonando A", pre: ["bind", "loadA", "play", "chunk"] },
    { id: "playD", label: "D cargada (dañada), parado", pre: ["bind", "loadD"] },
    { id: "caido", label: "Sonando A y el provider se cae", pre: ["bind", "loadA", "play", "kill"] },
    { id: "reini", label: "Sonando A y el provider se ha reiniciado", pre: ["bind", "loadA", "play", "kill", "revive"] },
    { id: "abort", label: "Flujo abortado", pre: ["bind", "loadA", "play", "kill", "chunk", "revive"] },
    { id: "mute", label: "Sonando A y el player no confirma", pre: ["bind", "loadA", "play", "mute"] },
    { id: "unb", label: "Desvinculado con A cargada", pre: ["bind", "loadA", "unbind"] },
  ],
  cases: [
    { t: "Ejecución completa de media_control.py", d: "Catálogo, vincular, cargar, reproducir y cambiar de pista.", run: ["tracks", "bind", "stop", "loadA", "play", "chunk", "chunk", "stop", "loadB", "play", "finish"] },
    { t: "Cambiar de pista mientras suena", d: "keep_playing_state() para, cambia y vuelve a reproducir.", pre: ["bind", "loadA", "play", "chunk"], run: ["loadB", "chunk"] },
    { t: "Cargar una pista que no existe mientras suena", d: "La carga falla, pero el finally vuelve a reproducir la anterior desde el principio.", pre: ["bind", "loadA", "play", "chunk"], run: ["loadX", "chunk"] },
    { t: "Cargar una pista dañada mientras suena", d: "La información se lee bien. El fallo llega al abrir el flujo, dentro del finally.", pre: ["bind", "loadA", "play", "chunk"], run: ["loadD", "current", "play"] },
    { t: "Reproducir sin haber vinculado o cargado", d: "Las dos comprobaciones de play(), en su orden.", run: ["play", "bind", "play", "loadA", "play", "play"] },
    { t: "El provider está apagado al vincular", d: "La conexión rechazada se convierte en BadReference.", pre: ["kill"], run: ["bind", "revive", "bind"] },
    { t: "El provider se cae mientras suena", d: "El siguiente bloque falla, read_chunk devuelve None y el player aborta sin avisar al render.", pre: ["bind", "loadA", "play", "chunk"], run: ["kill", "chunk", "stop"] },
    { t: "El provider se reinicia mientras suena", d: "Vuelve a responder, pero el flujo estaba en memoria: StreamError.", pre: ["bind", "loadA", "play", "chunk"], run: ["kill", "revive", "chunk", "play", "chunk"] },
    { t: "stop() y unbind() con el provider caído", d: "close_stream() falla antes de parar el player: sigue sonando y sigue vinculado.", pre: ["bind", "loadA", "play", "kill"], run: ["stop", "unbind"] },
    { t: "bind(None) en el código base", d: "Un error de Python sin capturar llega al cliente como UnknownException.", run: ["bindNull"] },
    { t: "El player no confirma", d: "play() y stop() terminan en PlayerError.", pre: ["bind", "loadA", "mute"], run: ["play", "stop", "unbind"] },
  ],
};
