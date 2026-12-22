/* Ejercicio 6: anuncios periódicos y servicio de directorio. */
import { World, raise } from "./engine.js";
import { ACT, ENV, RENDER_ID, newPlayer, newProvider, playerCard, providerCard, setMute } from "./comun.js";
import { baseRender, newRender, renderCard } from "./base.js";
import { getTopic, newStorm, publish, stormCard, stormDown, stormUp } from "./storm.js";

const D = (name, ...hl) => ["d", name, ...hl];
const M = (name, ...hl) => ["m", name, ...hl];
const C = (name, ...hl) => ["c", name, ...hl];
const PIDS = ["p1", "p2"];
const SERVERS = ["p1", "p2", "render"];
const ops = baseRender();
const idOf = (w, id) => (id === "render" ? RENDER_ID : w.s[id].where.split(":")[0]);

function world() {
  const w = new World({
    control: { name: "MediaControl", provider: null, render: null },
    directory: { name: "MediaDirectory", up: true, providers: ["p1", "p2"], renders: ["render"] },
    storm: newStorm("DiscoveryTopic", ["directory"]),
    render: { ...newRender(), epoch: 1 },
    player: newPlayer(),
    p1: { ...newProvider("Provider 1", "mediaProvider1:tcp -p 10000", ["A", "B"]), epoch: 1 },
    p2: { ...newProvider("Provider 2", "mediaProvider2:tcp -p 10010", ["C"]), epoch: 1 },
    clock: { t: 0 },
  });
  w.reach = (from, to) => (w.s[to].up === false ? "ConnectionRefusedException" : null);
  return w;
}

/* ---------- Directorio ---------- */

function serverUp(w, id) {
  const dir = w.s.directory;
  const up = (...hl) => M("MediaDirectoryI.server_up", ...hl);
  if (id === null) {
    w.at("directory", "Proxy nulo: se ignora.", up("if proxy is None", "return"));
    w.log("directory", "WARNING", "server_up() with a null proxy: ignored");
    return;
  }
  const isA = (type) => w.call("directory", id, "ice_isA", { args: [type], text: `El anuncio trae un Object* sin tipo. El directorio pregunta al propio objeto si es un ${type}.`, code: up(`ice_isA(${type === "MediaProvider" ? "PROVIDER_ID" : "RENDER_ID"})`) }, () => (type === "MediaProvider" ? PIDS.includes(id) : id === "render"));
  let table;
  try {
    if (isA("MediaProvider")) table = "providers";
    else if (isA("MediaRender")) table = "renders";
    else {
      w.at("directory", "No es ni un provider ni un render: se ignora.", up("else:", "not a MediaProvider"));
      return;
    }
  } catch (e) {
    if (!e.local) throw e;
    w.at("directory", "Quien se anuncia no responde: no entra en el inventario.", up("except Ice.Exception", "unreachable"));
    return;
  }
  const isNew = !dir[table].includes(id);
  if (isNew) dir[table].push(id);
  w.at("directory", isNew ? `Alta en ${table}: ${idOf(w, id)}.` : `${idOf(w, id)} ya estaba: se actualiza su proxy, sin duplicados.`, up("table[key] = typed"));
  if (isNew) w.log("directory", "INFO", `Server up: ${idOf(w, id)}`);
}

function serverDown(w, id) {
  const dir = w.s.directory;
  const known = dir.providers.includes(id) || dir.renders.includes(id);
  dir.providers = dir.providers.filter((x) => x !== id);
  dir.renders = dir.renders.filter((x) => x !== id);
  w.at("directory", known ? `Baja inmediata de ${idOf(w, id)}.` : "No lo conocía: se ignora.", M("MediaDirectoryI.server_down", "self.providers.pop"));
  if (known) w.log("directory", "INFO", `Server down: ${idOf(w, id)}`);
}

/* ---------- Announcer ---------- */

function announce(w, id, op) {
  const s = w.s[id];
  if (!s.epoch) {
    w.at(id, "Arrancó sin IceStorm: no tiene publicador y no anuncia nada.", D("Announcer.start", "if self.publisher is None", "return"));
    return;
  }
  const code = op === "server_up" ? D("Announcer.run", "self.publisher.server_up") : D("Announcer.stop", "self.publisher.server_down");
  w.thread("Hilo del Announcer", () => {
    try {
      publish(w, id, op, [idOf(w, id)], { code, epoch: s.epoch, text: op === "server_up" ? "Anuncia que está en marcha, con su propio proxy." : "Avisa de que se va." }, () => (op === "server_up" ? serverUp(w, id) : serverDown(w, id)));
    } catch (e) {
      if (!e.local) throw e;
      w.at(id, `No se puede anunciar: se avisa${op === "server_up" ? " y se volverá a intentar en 15 s" : ""}.`, op === "server_up" ? D("Announcer.run", "except", "Could not announce") : D("Announcer.stop", "except", "Could not announce"));
      w.log(id, "WARNING", `Could not announce ${op}`);
    }
  });
}

const tick = (w) => {
  w.s.clock.t += 15;
  w.at("storm", "Pasan 15 s: cada servidor en marcha vuelve a anunciarse.");
  for (const id of SERVERS) if (w.s[id].up) announce(w, id, "server_up");
};

const start = (id) => (w) => {
  const s = w.s[id];
  if (s.up) {
    w.at(id, "Ya estaba en marcha.");
    return;
  }
  if (id === "render") Object.assign(s, newRender());
  Object.assign(s, { up: true, epoch: null });
  w.at(id, "Arranca, activa su adaptador y crea el Announcer.");
  try {
    getTopic(w, id, D("get_topic", "topic_manager.retrieve"));
    s.epoch = w.s.storm.epoch;
  } catch (e) {
    if (!e.local) throw e;
    w.at(id, "IceStorm no responde: funciona, pero no se anunciará nunca.", D("get_topic", "except Ice.Exception", "return None"));
    w.log(id, "WARNING", "IceStorm not available: discovery disabled");
    return;
  }
  announce(w, id, "server_up");
};

const end = (id, clean) => (w) => {
  const s = w.s[id];
  if (!s.up) {
    w.at(id, "Ya estaba apagado.");
    return;
  }
  if (clean) announce(w, id, "server_down");
  s.up = false;
  if (id === "render") {
    Object.assign(s, { provider: null, track: null });
    Object.assign(w.s.player, newPlayer(), { mute: w.s.player.mute });
  } else s.streams = {};
  w.at(id, clean ? "El proceso termina." : "El proceso muere sin publicar server_down(): el directorio no se entera.");
};

const dirDown = (w) => {
  Object.assign(w.s.directory, { up: false, providers: [], renders: [] });
  w.at("directory", "El directorio muere. El inventario solo estaba en memoria.");
};
const dirUp = (w) => {
  if (w.s.directory.up) {
    w.at("directory", "Ya estaba en marcha.");
    return;
  }
  w.s.directory.up = true;
  w.at("directory", "Arranca con el inventario vacío y activa su adaptador.");
  try {
    getTopic(w, "directory", D("get_topic", "topic_manager.retrieve"));
    w.call("directory", "storm", "subscribeAndGetPublisher", { args: ["{}", "directory"], throws: ["AlreadySubscribed"], text: "Se suscribe al topic de descubrimiento.", code: M("main", "subscribeAndGetPublisher") }, () => {
      if (w.s.storm.subs.includes("directory")) raise("AlreadySubscribed");
      w.s.storm.subs.push("directory");
    });
  } catch (e) {
    if (e.type === "AlreadySubscribed") w.at("directory", "La suscripción anterior sigue en IceStorm: se avisa y se continúa.", M("main", "except Exception", "Subscription"));
    else if (e.local) w.at("directory", "Sin IceStorm no recibirá anuncios.", D("get_topic", "except Ice.Exception", "return None"));
    else throw e;
  }
};

/* ---------- Control ---------- */

const query = (what) => (w) =>
  w.call("control", "directory", `get_media_${what}`, { text: `El control pregunta al directorio qué ${what === "providers" ? "providers" : "renders"} hay.`, code: M(`MediaDirectoryI.get_media_${what}`, "return list"), back: "Devuelve una secuencia de proxies, ya con su tipo." }, () => w.s.directory[what].map((id) => idOf(w, id)));

function locate(w) {
  const found = {};
  for (const what of ["providers", "renders"]) {
    let list = query(what)(w);
    if (!list.length) {
      w.at("control", "Lista vacía: reintenta cada segundo durante 20 s, lo justo para que pase al menos un periodo de anuncios.", C("wait_for_servers", "sleep(interval)"));
      tick(w);
      list = query(what)(w);
    }
    found[what] = w.s.directory[what][0] || null;
  }
  Object.assign(w.s.control, { provider: found.providers, render: found.renders });
  if (!found.providers || !found.renders) {
    w.at("control", "Sigue faltando un provider o un render: el programa se rinde.", C("main", "Giving up", "return"));
    return "Giving up";
  }
  w.at("control", `Usa el primero de cada lista: ${idOf(w, found.providers)} y ${idOf(w, found.renders)}. El orden depende de qué anuncio llegó antes.`, C("main", "providers[0], renders[0]"));
  return `${idOf(w, found.providers)}, ${idOf(w, found.renders)}`;
}

const need = (fn) => (w) => {
  if (!w.s.control.provider || !w.s.control.render) {
    w.at("control", "El control aún no ha obtenido los proxies del directorio.");
    return "sin proxies";
  }
  return fn(w);
};
const bind = need((w) => ops.bind(w.s.control.provider, idOf(w, w.s.control.provider))(w));
const first = (w) => w.s[w.s.control.provider].tracks[0];
const program = (w) => {
  if (locate(w) === "Giving up") return "Giving up";
  const id = first(w);
  w.call("control", w.s.control.provider, "get_all_tracks", { text: "Con el proxy del provider ya se habla con él directamente.", code: ["p", "MediaProviderI.get_all_tracks", "return"] }, () => w.s[w.s.control.provider].tracks.slice());
  bind(w);
  ops.stop(w);
  ops.load(id)(w);
  ops.play(w);
  ops.chunk(w);
  ops.chunk(w);
  ops.stop(w);
  return "fin del programa";
};
const strange = (id, label) => (w) => {
  publish(w, "control", "server_up", [label], { text: "Cualquiera puede publicar en el topic." }, () => serverUp(w, id));
};

export default {
  id: "e6", num: "6", title: "Directorio y descubrimiento", files: { r: "soluciones/e6/media_render.py", p: "soluciones/e6/media_provider.py", c: "soluciones/e6/media_control.py", m: "soluciones/e6/media_directory.py", d: "soluciones/e6/discovery.py", g: "spotifice_v0/gst_player.py" },
  intro: "Los servidores se anuncian cada 15 s en un topic, el directorio apunta quién hay y el control solo necesita conocer el directorio.",
  world,
  areas: ["control directory storm p1", "player render clock p2"],
  links: [["control", "directory"], ["control", "render"], ["directory", "storm"], ...SERVERS.map((id) => [id, "storm"]), ["render", "player"]],
  dynamicLinks: (s) => (s.render.provider ? [["render", s.render.provider]] : []),
  flow: (s) => {
    const src = s.player.source;
    return src && s.player.pipeline && s[src].streams[RENDER_ID] ? [src, "render", "player"] : null;
  },
  cards: (s) => {
    const name = (id) => (id === "render" ? RENDER_ID : s[id].where.split(":")[0]);
    const pub = (x) => ["anuncios", !x.up ? "—" : x.epoch === null ? "sin IceStorm" : x.epoch !== s.storm.epoch ? "publicador caducado" : "cada 15 s"];
    return [
      { id: "control", icon: "control", title: "MediaControl", sub: "solo conoce el directorio", up: true, rows: [["provider", s.control.provider ? name(s.control.provider) : "—"], ["render", s.control.render ? name(s.control.render) : "—"]] },
      { id: "directory", icon: "directory", title: "MediaDirectory", sub: "directory:tcp -p 10002", up: s.directory.up, rows: [["providers", s.directory.providers.map(name).join(", ") || "{}"], ["renders", s.directory.renders.map(name).join(", ") || "{}"]] },
      stormCard(s),
      renderCard(s, [pub(s.render)]),
      playerCard(s.player),
      ...PIDS.map((p) => providerCard(p, s[p], [pub(s[p])])),
      { id: "clock", icon: "clock", title: "Tiempo", sub: "reloj de la simulación", up: true, rows: [["t", `${s.clock.t} s`], ["periodo", "15 s"]] },
    ];
  },
  summary: (s) => [s.directory.providers.join("+"), s.directory.renders.join("+"), s.storm.subs.join("+"), s.render.track, !!s.render.provider, s.player.pipeline],
  actions: [
    ACT("providers", "get_media_providers()", "Directorio", query("providers")),
    ACT("renders", "get_media_renders()", "Directorio", query("renders")),
    ACT("locate", "Obtener proxies del directorio", "Directorio", locate),
    ACT("tick", "Pasan 15 s", "Anuncios", tick),
    ACT("annNull", "Anunciar un proxy nulo", "Anuncios", strange(null, "None")),
    ACT("annOther", "Anunciar otro tipo de objeto", "Anuncios", strange("storm", "TopicManager")),
    ACT("program", "media_control.py completo", "Reproducción", program),
    ACT("bind", "bind(provider)", "Reproducción", bind),
    ACT("load", "load_track(primera)", "Reproducción", need((w) => ops.load(first(w))(w))),
    ACT("play", "play()", "Reproducción", need(ops.play)),
    ACT("stop", "stop()", "Reproducción", need(ops.stop)),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", ops.finish),
    ENV("down1", "Apagar bien el provider 1", end("p1", true)),
    ENV("kill1", "Matar el provider 1", end("p1", false)),
    ENV("up1", "Arrancar el provider 1", start("p1")),
    ENV("down2", "Apagar bien el provider 2", end("p2", true)),
    ENV("up2", "Arrancar el provider 2", start("p2")),
    ENV("downR", "Apagar bien el render", end("render", true)),
    ENV("killR", "Matar el render", end("render", false)),
    ENV("upR", "Arrancar el render", start("render")),
    ENV("dirDown", "Matar el directorio", dirDown),
    ENV("dirUp", "Arrancar el directorio", dirUp),
    ENV("stormDown", "Parar IceStorm", stormDown),
    ENV("stormUp", "Arrancar IceStorm", stormUp),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ],
  situations: [
    { id: "ini", label: "Todo en marcha y anunciado", pre: [] },
    { id: "loc", label: "El control ya tiene los proxies", pre: ["locate"] },
    { id: "play", label: "Sonando desde el provider 1", pre: ["locate", "bind", "load", "play", "chunk"] },
    { id: "kill1", label: "El provider 1 ha muerto sin avisar", pre: ["kill1"] },
    { id: "down1", label: "El provider 1 se apagó bien", pre: ["down1"] },
    { id: "nop", label: "No queda ningún provider", pre: ["down1", "down2"] },
    { id: "dir", label: "Directorio recién reiniciado", pre: ["dirDown", "dirUp"] },
    { id: "nodir", label: "Directorio caído", pre: ["locate", "dirDown"] },
    { id: "storm", label: "IceStorm parado", pre: ["stormDown"] },
    { id: "storm2", label: "IceStorm reiniciado", pre: ["stormDown", "stormUp"] },
  ],
  cases: [
    { t: "Ejecución completa de media_control.py", d: "El control obtiene los proxies del directorio y después habla con cada servidor.", run: ["program"] },
    { t: "Puesta en marcha desde cero", d: "Cada servidor se anuncia nada más arrancar.", pre: ["down1", "down2", "downR", "dirDown"], run: ["dirUp", "up1", "up2", "upR", "providers", "renders"] },
    { t: "Anuncios periódicos", d: "Los repetidos no crean duplicados, porque se indexa por identidad.", run: ["tick", "providers"] },
    { t: "Apagado ordenado", d: "server_down() lo quita del inventario enseguida.", run: ["down1", "providers", "program"] },
    { t: "Un provider muere sin avisar", d: "El directorio no caduca entradas: lo sigue ofreciendo y el control falla.", run: ["kill1", "tick", "providers", "program"] },
    { t: "Vuelve después de morir", d: "Se anuncia otra vez y su entrada vuelve a servir.", run: ["kill1", "up1", "program"] },
    { t: "El directorio se reinicia", d: "Pierde el inventario y lo reconstruye con los siguientes anuncios.", run: ["dirDown", "dirUp", "providers", "tick", "providers"] },
    { t: "El control llega antes que los anuncios", d: "Por eso reintenta durante 20 s.", pre: ["dirDown", "dirUp"], run: ["program"] },
    { t: "El directorio cae durante un anuncio", d: "IceStorm no puede entregar y borra la suscripción; al volver se suscribe de nuevo.", run: ["dirDown", "tick", "dirUp", "tick", "providers"] },
    { t: "Todo suena sin el directorio", d: "Una vez que el control tiene los proxies, el directorio ya no participa.", pre: ["locate", "bind", "load", "play"], run: ["dirDown", "chunk", "stop", "play", "providers"] },
    { t: "IceStorm se reinicia", d: "Los Announcer guardan el publicador antiguo y fallan siempre, hasta que se reinicie cada servidor.", run: ["stormDown", "tick", "stormUp", "tick", "down1", "up1", "providers"] },
    { t: "Arrancar sin IceStorm", d: "El servidor funciona, pero el directorio no sabe que existe.", pre: ["down1"], run: ["stormDown", "up1", "stormUp", "tick", "providers"] },
    { t: "Anuncios extraños", d: "El directorio comprueba el tipo y descarta lo que no reconoce.", run: ["annNull", "annOther", "providers"] },
    { t: "No queda ningún provider", d: "Tras 20 s de reintentos, el control se rinde.", pre: ["down1", "down2"], run: ["program"] },
  ],
};
