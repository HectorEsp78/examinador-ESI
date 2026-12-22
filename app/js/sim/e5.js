/* Ejercicio 5: búsqueda de pistas con IceStorm y callback. */
import { World, raise } from "./engine.js";
import { ACT, ENV, RENDER_ID, TRACKS, newPlayer, newProvider, playerCard, providerCard, setMute } from "./comun.js";
import { baseRender, newRender, renderCard } from "./base.js";
import { forget, getTopic, newStorm, publish, stormCard, stormDown, stormUp } from "./storm.js";

const C = (name, ...hl) => ["c", name, ...hl];
const P = (name, ...hl) => ["p", name, ...hl];
const PIDS = ["p1", "p2", "p3"];
const ops = baseRender();

function world() {
  const w = new World({
    control: { name: "MediaControl", results: [], chosen: null },
    listener: { name: "MediaFinderListener", active: false, results: [] },
    storm: newStorm("FinderTopic", ["p1", "p2", "p3"]),
    render: newRender(),
    player: newPlayer(),
    p1: newProvider("Provider 1", "mediaProvider1:tcp -p 10000", ["A", "B"]),
    p2: newProvider("Provider 2", "mediaProvider2:tcp -p 10010", ["B", "C"]),
    p3: newProvider("Provider 3", "mediaProvider3:tcp -p 10020", ["D"], ["D"]),
  });
  w.reach = (from, to) => {
    if (PIDS.includes(to) || to === "storm") return w.s[to].up ? null : "ConnectionRefusedException";
    if (to === "listener") return w.s.listener.active ? null : "ConnectionRefusedException";
    return null;
  };
  return w;
}

// Lo que hace cada provider al recibir find_track()
function onFind(w, pid, id, listener) {
  const find = (...hl) => P("MediaProviderI.find_track", ...hl);
  if (!w.s[pid].tracks.includes(id)) {
    w.at(pid, `No tiene la pista ${id}: no responde. El silencio es la respuesta negativa.`, find("if track is None", "return"));
    return;
  }
  if (!listener) {
    w.at(pid, "Tiene la pista, pero el listener es nulo: lo registra y lo ignora.", find("if listener is None", "null listener"));
    w.log(pid, "WARNING", `find_track('${id}') with a null listener: ignored`);
    return;
  }
  try {
    w.call(pid, "listener", "ice_isA", { args: ["MediaFinderListener"], text: `${w.s[pid].name} tiene la pista. Antes de responder comprueba el tipo del listener, con un plazo de 1 s.`, code: find("ice_timeout(1000)", "ice_isA") }, () => true);
    w.call(pid, "listener", "track_found", { args: [id, w.s[pid].where.split(":")[0]], text: "Callback: el provider invoca directamente al listener del control, sin pasar por IceStorm, y le entrega su propio proxy.", code: find("createProxy(current.id)", "listener.track_found") }, () => {
      w.s.listener.results.push(pid);
      w.at("listener", "Se ejecuta en un hilo del adaptador del control: guarda el resultado y despierta al hilo principal con found.set().", C("MediaFinderListenerI.track_found", "self.results.append", "self.found.set()"));
    });
    w.log(pid, "INFO", `Track '${TRACKS[id]}' found: answered`);
  } catch (e) {
    if (!e.local) throw e;
    w.at(pid, `No se puede responder (${e.type}): se registra y el provider sigue atendiendo búsquedas.`, find("except Ice.Exception", "Could not answer"));
    w.log(pid, "WARNING", `Could not answer find_track('${id}')`);
  }
}

const search = (id, { gone = false, nul = false } = {}) => (w) => {
  const { control, listener } = w.s;
  control.results = [];
  control.chosen = null;
  Object.assign(listener, { active: true, results: [] });
  w.at("listener", "El control también es servidor: crea su adaptador, añade el listener con un UUID y lo activa antes de publicar, porque la respuesta puede llegar enseguida.", C("find_track", "createObjectAdapter", "addWithUUID", "adapter.activate()"));
  try {
    getTopic(w, "control", C("get_finder", "topic_manager.retrieve"));
  } catch (e) {
    listener.active = false;
    w.at("control", "El control no captura este error: el programa termina.");
    throw e;
  }
  if (gone) {
    listener.active = false;
    w.at("control", "El control se cierra justo después de publicar: cuando llegue la respuesta ya no habrá nadie escuchando.");
  }
  publish(w, "control", "find_track", [id, nul ? "None" : "listener"], { code: C("find_track", "finder.find_track"), text: "Publica la búsqueda usando el publicador del topic como si fuera un MediaFinder. Junto al id va el proxy del listener: la dirección de respuesta." }, (pid) => onFind(w, pid, id, !nul));
  if (gone) return "control cerrado";
  listener.active = false;
  control.results = listener.results.slice();
  if (!control.results.length) {
    w.at("control", "Pasan 3 s sin ninguna respuesta: find_track() devuelve None y el control da la pista por no encontrada.", C("find_track", "servant.found.wait(timeout)", "return None"));
    return null;
  }
  control.chosen = control.results[0];
  w.at("control", `Con la primera respuesta deja de esperar, da 0,2 s de margen y se queda con results[0]: ${w.s[control.chosen].name}.${control.results.length > 1 ? " El orden entre varios depende de quién conteste antes." : ""}`, C("find_track", "sleep(0.2)", "return list(servant.results)"));
  return control.results.map((p) => w.s[p].name);
};

const chosen = (w) => w.s.control.chosen;
const bindChosen = (w) => {
  if (!chosen(w)) {
    w.at("control", "No hay ningún resultado que vincular: el programa ya habría terminado.", C("main", "if not results", "return"));
    return "sin resultado";
  }
  return ops.bind(chosen(w), w.s[chosen(w)].where.split(":")[0])(w);
};
const program = (id) => (w) => {
  if (!search(id)(w)) return "not found";
  bindChosen(w);
  ops.load(id)(w);
  ops.play(w);
  ops.chunk(w);
  ops.chunk(w);
  ops.stop(w);
  return "fin del programa";
};

const down = (pid, clean) => (w) => {
  const p = w.s[pid];
  if (!p.up) {
    w.at(pid, "Ya estaba apagado.");
    return;
  }
  if (clean) {
    try {
      w.call(pid, "storm", "unsubscribe", { args: [p.where.split(":")[0]], text: "Apagado ordenado: antes de terminar se da de baja del topic.", code: P("main", "topic.unsubscribe") }, () => {
        forget(w, pid);
      });
    } catch (e) {
      if (!e.local) throw e;
      w.at(pid, "IceStorm no responde: solo se avisa.", P("main", "Could not unsubscribe"));
    }
  }
  p.up = false;
  p.streams = {};
  w.at(pid, clean ? "El proceso termina." : "El proceso muere sin darse de baja: IceStorm lo sigue teniendo como suscriptor.");
};
const up = (pid) => (w) => {
  const p = w.s[pid];
  if (p.up) {
    w.at(pid, "Ya estaba en marcha.");
    return;
  }
  p.up = true;
  w.at(pid, "Arranca y activa su adaptador. Solo después se suscribe, para que el primer mensaje no lo encuentre cerrado.", P("main", "adapter.activate()"));
  try {
    getTopic(w, pid, P("get_topic", "topic_manager.retrieve"));
    w.call(pid, "storm", "subscribeAndGetPublisher", { args: ["{}", p.where.split(":")[0]], throws: ["AlreadySubscribed"], text: "Se suscribe al topic con su propio proxy.", code: P("main", "subscribeAndGetPublisher") }, () => {
      if (w.s.storm.subs.includes(pid)) raise("AlreadySubscribed");
      w.s.storm.subs.push(pid);
    });
  } catch (e) {
    if (e.type === "AlreadySubscribed") w.at(pid, "Ya constaba como suscriptor de la vez anterior: se ignora y sigue valiendo.", P("main", "except IceStorm.AlreadySubscribed", "pass"));
    else if (e.local) {
      w.at(pid, "Sin IceStorm el provider funciona igual, pero no recibirá búsquedas. No lo reintenta más tarde.", P("get_topic", "except Ice.Exception", "return None"));
      w.log(pid, "WARNING", "IceStorm not available: track search disabled");
    } else throw e;
  }
};

export default {
  id: "e5", num: "5", title: "Búsqueda con IceStorm", files: { r: "soluciones/e5/media_render.py", p: "soluciones/e5/media_provider.py", c: "soluciones/e5/media_control.py", g: "spotifice_v0/gst_player.py" },
  intro: "El control pregunta a todos los providers a la vez publicando en un topic. Solo contestan los que tienen la pista, llamando al listener.",
  world,
  areas: ["control storm p1", "listener render p2", ". player p3"],
  links: [["control", "storm"], ["control", "render"], ...PIDS.map((p) => ["storm", p]), ["render", "player"]],
  dynamicLinks: (s) => (s.render.provider ? [["render", s.render.provider]] : []),
  flow: (s) => {
    const src = s.player.source;
    return src && s.player.pipeline && s[src].streams[RENDER_ID] ? [src, "render", "player"] : null;
  },
  cards: (s) => [
    { id: "control", icon: "control", title: "MediaControl", sub: "cliente y también servidor", up: true, rows: [["resultados", s.control.results.map((p) => s[p].name).join(", ") || "—"], ["elegido", s.control.chosen ? s[s.control.chosen].name : "—"]] },
    { id: "listener", icon: "listener", title: "FinderListener", sub: "dentro del proceso del control", up: s.listener.active, ghost: !s.listener.active, badge: s.listener.active ? "ESPERANDO" : "INACTIVO", rows: [["results", s.listener.results.map((p) => s[p].name).join(", ") || "[]"]] },
    stormCard(s),
    renderCard(s),
    playerCard(s.player),
    ...PIDS.map((p) => providerCard(p, s[p])),
  ],
  summary: (s) => [s.control.results.slice().sort().join("+"), s.storm.subs.slice().sort().join("+"), s.render.track, !!s.render.provider, s.player.pipeline],
  actions: [
    ACT("findA", "Buscar A (la tiene uno)", "Búsqueda", search("A")),
    ACT("findB", "Buscar B (la tienen dos)", "Búsqueda", search("B")),
    ACT("findD", "Buscar D (fichero dañado)", "Búsqueda", search("D")),
    ACT("findX", "Buscar X (no la tiene nadie)", "Búsqueda", search("X")),
    ACT("findGone", "Buscar A y cerrar el control", "Búsqueda", search("A", { gone: true })),
    ACT("findNull", "Buscar A con listener nulo", "Búsqueda", search("A", { nul: true })),
    ACT("program", "media_control.py con B", "Búsqueda", program("B")),
    ACT("bind", "bind(provider elegido)", "Reproducción", bindChosen),
    ACT("loadA", "load_track(A)", "Reproducción", ops.load("A")),
    ACT("loadB", "load_track(B)", "Reproducción", ops.load("B")),
    ACT("loadD", "load_track(D)", "Reproducción", ops.load("D")),
    ACT("play", "play()", "Reproducción", ops.play),
    ACT("stop", "stop()", "Reproducción", ops.stop),
    ACT("unbind", "unbind()", "Reproducción", ops.unbind),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", ops.finish),
    ENV("kill1", "Matar el provider 1", down("p1", false)),
    ENV("down1", "Apagar bien el provider 1", down("p1", true)),
    ENV("up1", "Arrancar el provider 1", up("p1")),
    ENV("kill2", "Matar el provider 2", down("p2", false)),
    ENV("up2", "Arrancar el provider 2", up("p2")),
    ENV("stormDown", "Parar IceStorm", stormDown),
    ENV("stormUp", "Arrancar IceStorm", stormUp),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "ini", label: "Todo en marcha", pre: [] },
    { id: "enc", label: "A encontrada, sin vincular", pre: ["findA"] },
    { id: "play", label: "Sonando A desde el provider 1", pre: ["findA", "bind", "loadA", "play", "chunk"] },
    { id: "kill1", label: "El provider 1 ha muerto sin avisar", pre: ["kill1"] },
    { id: "down1", label: "El provider 1 se apagó bien", pre: ["down1"] },
    { id: "pk", label: "Sonando A y muere el provider 1", pre: ["findA", "bind", "loadA", "play", "kill1"] },
    { id: "storm", label: "IceStorm parado", pre: ["stormDown"] },
    { id: "storm2", label: "IceStorm reiniciado", pre: ["stormDown", "stormUp"] },
    { id: "tarde", label: "El provider 1 arrancó sin IceStorm", pre: ["down1", "stormDown", "up1", "stormUp"] },
  ],
  cases: [
    { t: "Ejecución completa de media_control.py", d: "Buscar, elegir, vincular, cargar y reproducir.", run: ["program"] },
    { t: "La pista la tiene un provider", d: "Los otros dos reciben la búsqueda y callan.", run: ["findA", "bind", "loadA", "play", "chunk"] },
    { t: "La pista la tienen dos", d: "Llegan dos respuestas y se usa la primera.", run: ["findB", "bind", "loadB", "play", "chunk"] },
    { t: "No la tiene nadie", d: "No hay respuesta negativa: lo único que lo indica es que vence el plazo de 3 s.", run: ["findX", "bind"] },
    { t: "El control se cierra antes de la respuesta", d: "El provider captura el error y sigue atendiendo.", run: ["findGone", "findA"] },
    { t: "Listener nulo", d: "Solo el provider que tiene la pista llega a comprobarlo.", run: ["findNull"] },
    { t: "Un provider muere sin darse de baja", d: "IceStorm lo descubre en la siguiente entrega y borra la suscripción.", run: ["kill1", "findB", "findA"] },
    { t: "Un provider se apaga bien y vuelve", d: "Se da de baja al salir y se suscribe otra vez al arrancar.", run: ["down1", "findA", "up1", "findA"] },
    { t: "Muere y vuelve sin que nadie busque", d: "La suscripción antigua sigue ahí: AlreadySubscribed, que se ignora.", run: ["kill1", "up1", "findA"] },
    { t: "IceStorm parado", d: "El control no puede buscar, pero lo que ya sonaba no depende de IceStorm.", pre: ["findA", "bind", "loadA", "play"], run: ["stormDown", "chunk", "findB", "stormUp", "findB"] },
    { t: "Un provider arranca sin IceStorm", d: "Funciona, pero nadie lo encontrará aunque IceStorm vuelva.", run: ["down1", "stormDown", "up1", "stormUp", "findA"] },
    { t: "La pista se encuentra, pero está dañada", d: "find_track() solo mira el catálogo; el fallo aparece al reproducir.", run: ["findD", "bind", "loadD", "play"] },
    { t: "El provider elegido muere antes de vincular", d: "El proxy recibido ya no sirve: BadReference.", run: ["findA", "kill1", "bind"] },
  ],
};
