/* Ejercicio 7: despliegue con IceGrid. Registry, nodos, grupo de réplica y render bajo demanda. */
import { World, raise } from "./engine.js";
import { ACT, ENV, RENDER_ID, finish, newPlayer, newProvider, playerCard, providerCard, setMute } from "./comun.js";
import { baseRender, newRender, renderCard } from "./base.js";

const NODES = ["n1", "n2", "n3"];
const MPS = ["m1", "m2", "m3"];
const GROUP = "Spotifice.MediaProviderGroup";
const X = (...hl) => ["x", "ejercicio7.xml", ...hl];
const nodeOf = (id) => (id === "render" ? "n1" : `n${id[1]}`);

function world() {
  const w = new World({
    control: { name: "MediaControl", up: false, cache: null, nocache: false, renderKnown: false },
    registry: { name: "IceGrid Registry", up: true, next: 0, policy: "round-robin" },
    render: { ...newRender("mediaRender0 @ adaptador del registry"), up: false, enabled: true, cache: null, pid: null },
    player: newPlayer(),
    n1: { name: "node1", up: true }, n2: { name: "node2", up: true }, n3: { name: "node3", up: true },
    ...Object.fromEntries(MPS.map((id, i) => [id, { ...newProvider(`MediaProvider-${i + 1}`, `mediaProvider · node${i + 1}`, ["A", "B", "C", "D"], ["D"]), enabled: true, pid: 100 + i }])),
    ids: { next: 200 },
  });
  w.reach = (from, to) => (w.s[to].up === false ? "ConnectionRefusedException" : null);
  return w;
}

const newPid = (w) => (w.s.ids.next += 1);

/* ---------- Localización ---------- */

// El registry elige una réplica. Se salta las que no están activas.
function pick(w) {
  const reg = w.s.registry;
  const order = reg.policy === "ordered" ? [0, 1, 2] : [0, 1, 2].map((i) => (reg.next + i) % 3);
  const found = order.find((i) => w.s[MPS[i]].up);
  if (found === undefined) return null;
  if (reg.policy === "round-robin") reg.next = (found + 1) % 3;
  return MPS[found];
}

function locateProvider(w, who) {
  w.call(who, "registry", "findObjectById", { args: ["mediaProvider"], text: "El proxy es solo una identidad, «mediaProvider». El runtime de Ice pregunta al locator dónde está ese objeto.", code: X('<object identity="mediaProvider"') }, () => GROUP);
  const pid = w.call(who, "registry", "findAdapterById", { args: [GROUP], text: "Ahora pide las direcciones del grupo de réplica.", code: X("<replica-group", "<load-balancing"), back: "Devuelve los endpoints de una sola réplica (n-replicas = 1)." }, () => {
    const id = pick(w);
    w.at("registry", id ? `Reparto ${w.s.registry.policy}: le toca a ${w.s[id].name}.` : "Ninguna réplica está activa: no hay direcciones que devolver.", X("<load-balancing"));
    return id ? w.s[id].name : null;
  });
  if (!pid) {
    w.at(who, "El adaptador existe, pero sin endpoints: Ice lanza NoEndpointException en el cliente.");
    raise("NoEndpointException");
  }
  return MPS[Number(pid.slice(-1)) - 1];
}

// Réplica a la que irá la siguiente invocación de este cliente
function resolve(w, who) {
  const c = w.s[who];
  if (who === "control" && c.nocache) {
    w.at("control", "LocatorCacheTimeout = 0 y ConnectionCached = 0: vuelve a preguntar en cada invocación.");
    c.cache = locateProvider(w, who);
    return c.cache;
  }
  if (c.cache && w.s[c.cache].up && c.conn === w.s[c.cache].pid) return c.cache;
  if (c.cache) {
    w.at(who, `La conexión con ${w.s[c.cache].name} se ha perdido y la dirección guardada ya no vale. Ice borra la entrada de su caché y vuelve a preguntar al locator, sin que el programa se entere.`);
    c.cache = null;
  }
  c.cache = locateProvider(w, who);
  c.conn = w.s[c.cache].pid;
  return c.cache;
}

function locateRender(w) {
  const { render: r, control: c } = w.s;
  if (r.up && c.renderKnown === r.pid) return;
  w.call("control", "registry", "findAdapterById", { args: ["adaptador de mediaRender0"], text: "El control localiza el render a través del registry.", code: X('<object identity="mediaRender0"'), back: "Devuelve los endpoints del render." }, () => {
    if (r.up) return;
    if (!w.s.n1.up || !r.enabled) {
      w.at("registry", w.s.n1.up ? "El servidor está deshabilitado: no se puede activar." : "node1 no responde: no se puede activar el render.");
      return;
    }
    w.call("registry", "n1", "activate", { args: ["MediaRender"], text: "El render es on-demand y estaba parado. El registry pide a su nodo que lo arranque.", code: X('id="MediaRender"', "on-demand") }, () => {
      Object.assign(r, newRender(r.where), { up: true, pid: newPid(w), cache: null });
      Object.assign(w.s.player, newPlayer(), { mute: w.s.player.mute });
      w.at("n1", `Lanza el proceso MediaRender (pid ${r.pid}) y espera a que active su adaptador.`, X('id="MediaRender"'));
    });
  });
  if (!r.up) {
    w.at("control", "No hay endpoints: NoEndpointException.");
    raise("NoEndpointException");
  }
  c.renderKnown = r.pid;
}

const ops = baseRender({ resolve: (w) => resolve(w, "render"), chunkFn: "chunk_reader", before: locateRender });

/* ---------- Control ---------- */

const needsControl = (w) => {
  if (w.s.control.up) return;
  Object.assign(w.s.control, { up: true, cache: null, conn: null, renderKnown: false });
  w.at("control", "Arranca un proceso nuevo del control: empieza sin nada en la caché del locator.");
};
const provider = (op, throws, text, fn) => (w) => {
  needsControl(w);
  const id = resolve(w, "control");
  return w.call("control", id, op, { throws, text, code: op === "get_all_tracks" ? ["p", "MediaProviderI.get_all_tracks", "return"] : ["c", "get_proxy", op === "ice_ping" ? "ice_ping" : "checkedCast"] }, () => fn(w, id));
};
const ping = provider("ice_ping", [], "Comprueba que el provider responde.", () => {});
const isA = provider("ice_isA", [], "checkedCast() pregunta por el tipo.", () => true);
const tracks = provider("get_all_tracks", ["IOError"], "Pide el catálogo.", (w, id) => w.s[id].tracks.slice());
const withControl = (fn) => (w) => {
  needsControl(w);
  return fn(w);
};
const bind = withControl(ops.bind("grupo", "mediaProvider"));
const program = (w) => {
  w.s.control.up = false;
  const { n3 } = w.s;
  w.at("n3", n3.up ? "icegridadmin: server start MediaControl. El nodo 3 lanza el control." : "node3 no está: no se puede lanzar el control.", X('id="MediaControl"'));
  if (!n3.up) return "nodo caído";
  needsControl(w);
  try {
    ping(w);
    isA(w);
    locateRender(w);
    w.call("control", "render", "ice_ping", { text: "Comprueba que el render responde.", code: ["c", "get_proxy", "ice_ping"] }, () => {});
    w.call("control", "render", "ice_isA", { args: ["MediaRender"], text: "checkedCast() del render.", code: ["c", "get_proxy", "checkedCast"] }, () => true);
    tracks(w);
    bind(w);
    ops.stop(w);
    ops.load("A")(w);
    ops.play(w);
    ops.chunk(w);
    ops.stop(w);
    ops.load("B")(w);
    ops.play(w);
    ops.chunk(w);
  } finally {
    w.s.control.up = false;
  }
  w.at("control", "El programa termina, pero la pista B sigue sonando: el audio no pasa por el control.");
  return "fin del programa";
};

/* ---------- Averías y administración ---------- */

const signal = (id) => (w) => {
  const s = w.s[id];
  if (!s.up) {
    w.at(id, "No está en marcha.");
    return "parado";
  }
  Object.assign(s, { up: false, streams: {} });
  w.at(id, `SIGKILL a ${s.name} (pid ${s.pid}): el proceso muere y con él sus flujos abiertos.`);
  if (id === "render") {
    Object.assign(s, newRender(s.where), { up: false, enabled: s.enabled, pid: null, cache: null });
    Object.assign(w.s.player, newPlayer(), { mute: w.s.player.mute });
    w.at("n1", "El nodo lo detecta. Como es on-demand, no lo arranca hasta que alguien lo localice.", X('id="MediaRender"', "on-demand"));
    return undefined;
  }
  revive(w, id);
  return undefined;
};
function revive(w, id) {
  const s = w.s[id];
  const n = nodeOf(id);
  if (!s.enabled || !w.s[n].up) return;
  s.up = true;
  s.pid = newPid(w);
  w.at(n, `activation="always": el nodo detecta que ${s.name} ha terminado y lanza otro proceso (pid ${s.pid}), con otro puerto y sin flujos.`, X("MediaProvider-${index}"));
}
const serving = (w) => {
  const id = w.s.render.cache;
  if (!id) {
    w.at("render", "El render no está usando ninguna réplica todavía.");
    return "ninguna";
  }
  return signal(id)(w);
};
const idle = (w) => signal(MPS.find((id) => id !== w.s.render.cache && w.s[id].up) || "m1")(w);
const disable = (id) => (w) => {
  Object.assign(w.s[id], { enabled: false, up: false, streams: {} });
  w.at(id, "server disable y server stop: se para y el nodo no lo vuelve a arrancar.");
};
const enable = (id) => (w) => {
  w.s[id].enabled = true;
  w.at(id, "server enable: el nodo puede volver a activarlo.");
  if (!w.s[id].up) revive(w, id);
};
const nodeDown = (w) => {
  if (!w.s.n2.up) return void w.at("n2", "Ya estaba apagado.");
  w.s.n2.up = false;
  Object.assign(w.s.m2, { up: false, streams: {} });
  w.at("n2", "Se apaga el ordenador de node2 con todo lo que ejecutaba. El registry deja de contar con él.");
};
const nodeUp = (w) => {
  if (w.s.n2.up) return void w.at("n2", "Ya estaba en marcha: no cambia nada.");
  w.s.n2.up = true;
  w.at("n2", "node2 vuelve y se registra. Arranca sus servidores always.");
  if (!w.s.m2.up) revive(w, "m2");
};

export default {
  id: "e7", num: "IceGrid", title: "Despliegue con IceGrid", files: { r: "icegrid/spotifice/media_render.py", p: "icegrid/spotifice/media_provider.py", c: "icegrid/spotifice/media_control.py", x: "icegrid/descriptores/ejercicio7.xml", g: "spotifice_v0/gst_player.py" },
  intro: "Tres réplicas del provider en un grupo, un render que se arranca bajo demanda y proxies que solo llevan un nombre.",
  world,
  areas: ["control registry render player", "n1 n2 n3 .", "m1 m2 m3 ."],
  links: [["control", "registry"], ["control", "render"], ["registry", "render"], ["render", "player"], ...NODES.map((n) => ["registry", n]), ...NODES.map((n, i) => [n, MPS[i]])],
  dynamicLinks: (s) => [...(s.render.cache ? [["render", s.render.cache]] : []), ...(s.control.up && s.control.cache ? [["control", s.control.cache]] : [])],
  flow: (s) => (s.render.cache && s[s.render.cache].streams[RENDER_ID] && s.player.pipeline ? [s.render.cache, "render", "player"] : null),
  cards: (s) => {
    const short = (id) => s[id].name.replace("Media", "");
    const srv = (id, label) => [label, s[id].up ? `pid ${s[id].pid}` : s[id].enabled ? "inactivo" : "deshabilitado"];
    return [
      { id: "control", icon: "control", title: "MediaControl", sub: "lo lanza node3 (manual)", up: s.control.up, ghost: !s.control.up, rows: [["caché", s.control.cache && s.control.up ? short(s.control.cache) : "vacía"], ["propiedades", s.control.nocache ? "sin caché" : "por defecto"]] },
      { id: "registry", icon: "registry", title: "IceGrid Registry", sub: "Spotifice/Locator:tcp -p 4061", up: s.registry.up, rows: [["reparto", s.registry.policy], ["siguiente", s.registry.policy === "ordered" ? "1ª activa" : short(MPS[s.registry.next])], ["activas", MPS.filter((m) => s[m].up).map((m) => m.slice(1)).join(" ") || "ninguna"]] },
      renderCard(s, [["caché", s.render.cache ? short(s.render.cache) : "vacía"], ["pid", s.render.up ? String(s.render.pid) : "—"]]),
      playerCard(s.player),
      { id: "n1", icon: "node", title: "node1", sub: "icegridnode", up: s.n1.up, rows: [srv("m1", "Provider-1"), srv("render", "Render")] },
      { id: "n2", icon: "node", title: "node2", sub: "icegridnode", up: s.n2.up, rows: [srv("m2", "Provider-2")] },
      { id: "n3", icon: "node", title: "node3", sub: "icegridnode", up: s.n3.up, rows: [srv("m3", "Provider-3"), ["Control", s.control.up ? "activo" : "inactivo"]] },
      ...MPS.map((id) => providerCard(id, s[id])),
    ];
  },
  summary: (s) => [s.render.up, s.render.track, s.render.cache, s.player.pipeline, MPS.filter((m) => s[m].up).join("+")],
  actions: [
    ACT("program", "server start MediaControl", "Control", program),
    ACT("ping", "provider.ice_ping()", "Control", ping),
    ACT("tracks", "provider.get_all_tracks()", "Control", tracks),
    ACT("bind", "render.bind(mediaProvider)", "Control", bind),
    ACT("loadA", "render.load_track(A)", "Control", withControl(ops.load("A"))),
    ACT("loadB", "render.load_track(B)", "Control", withControl(ops.load("B"))),
    ACT("play", "render.play()", "Control", withControl(ops.play)),
    ACT("stop", "render.stop()", "Control", withControl(ops.stop)),
    ACT("exit", "Terminar el control", "Control", (w) => {
      w.s.control.up = false;
      w.at("control", "El proceso del control termina y se pierde su caché.");
    }),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", (w) => finish(w, ops.chunk)),
    ACT("nocache", "Control sin caché", "Propiedades", (w) => { w.s.control.nocache = true; w.at("control", "Se añade al control Proxy.LocatorCacheTimeout = 0 y Proxy.ConnectionCached = 0. Solo afecta a su proxy del provider."); }),
    ACT("cache", "Control con caché", "Propiedades", (w) => { w.s.control.nocache = false; w.at("control", "El control vuelve a las propiedades por defecto."); }),
    ACT("ordered", "Reparto ordered", "Propiedades", (w) => { w.s.registry.policy = "ordered"; w.at("registry", "Con ordered siempre se elige la primera réplica activa por prioridad.", X("<load-balancing")); }),
    ACT("rr", "Reparto round-robin", "Propiedades", (w) => { w.s.registry.policy = "round-robin"; w.at("registry", "Con round-robin cada resolución recibe la siguiente réplica.", X("<load-balancing")); }),
    ENV("killServing", "SIGKILL a la réplica en uso", serving),
    ENV("killIdle", "SIGKILL a una réplica libre", idle),
    ENV("killRender", "SIGKILL al render", signal("render")),
    ENV("off1", "Deshabilitar MediaProvider-1", disable("m1")),
    ENV("off2", "Deshabilitar MediaProvider-2", disable("m2")),
    ENV("off3", "Deshabilitar MediaProvider-3", disable("m3")),
    ENV("on1", "Habilitar MediaProvider-1", enable("m1")),
    ENV("n2down", "Apagar node2", nodeDown),
    ENV("n2up", "Encender node2", nodeUp),
    ENV("regDown", "Parar el registry", (w) => { w.s.registry.up = false; w.at("registry", "El registry se para. En esta simulación los nodos siguen en marcha aparte."); }),
    ENV("regUp", "Arrancar el registry", (w) => { w.s.registry.up = true; w.at("registry", "El registry vuelve con la aplicación desplegada: está en su base de datos."); }),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "ini", label: "Recién desplegado, render parado", pre: [] },
    { id: "vinc", label: "Render vinculado, sin pista", pre: ["bind"] },
    { id: "play", label: "Sonando A", pre: ["bind", "loadA", "play", "chunk"] },
    { id: "killed", label: "Sonando A y muere la réplica en uso", pre: ["bind", "loadA", "play", "killServing"] },
    { id: "rend", label: "El render ha muerto mientras sonaba", pre: ["bind", "loadA", "play", "killRender"] },
    { id: "reg", label: "Sonando A y el registry parado", pre: ["bind", "loadA", "play", "regDown"] },
    { id: "reg0", label: "Registry parado y nada localizado", pre: ["regDown"] },
    { id: "none", label: "Todas las réplicas deshabilitadas", pre: ["off1", "off2", "off3"] },
    { id: "ord", label: "Reparto ordered", pre: ["ordered"] },
  ],
  cases: [
    { t: "Experimento 1: lanzar el control", d: "El control y el render resuelven el mismo proxy por separado, así que usan réplicas distintas.", run: ["program"] },
    { t: "Lanzar el control dos veces", d: "El control es un proceso nuevo y le toca otra réplica. El render conserva la suya.", run: ["program", "program"] },
    { t: "Activación bajo demanda", d: "El render no existe hasta que alguien lo localiza.", run: ["bind", "loadA", "play", "chunk"] },
    { t: "Experimento 3: SIGKILL a la réplica en uso", d: "Ice encuentra otra réplica, pero el flujo estaba en la que murió: StreamError.", pre: ["bind", "loadA", "play", "chunk"], run: ["killServing", "chunk", "play", "chunk"] },
    { t: "SIGKILL a una réplica libre", d: "Nadie lo nota y el nodo la vuelve a arrancar.", pre: ["bind", "loadA", "play", "chunk"], run: ["killIdle", "chunk"] },
    { t: "Experimento 6: control sin caché", d: "Cada invocación del control va a una réplica distinta. El render sigue igual.", run: ["nocache", "ping", "tracks", "ping", "tracks"] },
    { t: "Con caché, siempre la misma réplica", d: "round-robin reparte resoluciones, no invocaciones.", run: ["ping", "tracks", "ping", "exit", "ping"] },
    { t: "SIGKILL al render", d: "Se arranca otra vez al localizarlo, pero ha perdido el provider y la pista.", pre: ["bind", "loadA", "play", "chunk"], run: ["killRender", "play", "bind", "loadA", "play"] },
    { t: "Parar el registry mientras suena", d: "Lo que ya está localizado funciona; lo nuevo no.", pre: ["bind", "loadA", "play", "chunk"], run: ["regDown", "chunk", "stop", "exit", "ping", "regUp", "ping"] },
    { t: "Muere la réplica con el registry parado", d: "Ya no hay quien dé otra dirección.", pre: ["bind", "loadA", "play", "chunk"], run: ["regDown", "killServing", "chunk"] },
    { t: "Deshabilitar réplicas una a una", d: "El registry reparte entre las que quedan, hasta que no queda ninguna.", run: ["ping", "off1", "ping", "off2", "ping", "off3", "ping", "on1", "ping"] },
    { t: "Reparto ordered", d: "Todas las resoluciones reciben la misma réplica mientras esté activa.", pre: ["ordered"], run: ["ping", "exit", "ping", "off1", "ping", "on1", "exit", "ping"] },
    { t: "Se apaga un ordenador entero", d: "node2 cae con su réplica y el grupo sigue dando servicio.", run: ["n2down", "nocache", "ping", "ping", "ping", "n2up", "ping", "ping"] },
  ],
};
