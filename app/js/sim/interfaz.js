/* Interfaz tipo aplicación del simulador: qué botones y listas tiene en cada ejercicio, y
 * los casos preparados para probar con ella.
 *
 * view(s) describe la pantalla a partir del estado de un paso; simulator.js la dibuja. Cada
 * botón lanza una acción del ejercicio. Lo marcado con only solo aparece en los casos que
 * lo piden en «show»: son cosas que una aplicación normal no dejaría hacer.
 *
 * Un caso preparado deja el sistema en un punto (pre), propone qué pulsar (run) y explica
 * qué se ve (r). exp y end son lo que tiene que ocurrir: lo comprueba tools/sim_trazas.mjs.
 */
import { BLOCKS, TRACKS } from "./comun.js";

const item = (act, t, d = "", extra = {}) => ({ act, t, d, ...extra });
const list = (title, items, empty = "") => ({ kind: "list", title, items, empty });
const buttons = (title, items) => ({ kind: "buttons", title, items });
const pick = (id, title, button, options) => ({ kind: "pick", id, title, button, options });
const facts = (rows) => ({ kind: "facts", rows });

const song = (id, on, d = "") => item(`load${id}`, TRACKS[id] || "Canción retirada", d || `Pista ${id}`, { on });
const ghost = (on) => item("loadX", "Canción retirada", "Pista X: el servidor ya no la tiene", { on, only: true });
const connection = (s, name = "el servidor de música") =>
  buttons(s.render.provider ? `Conectado con ${name}` : "Sin conectar", [
    item("bind", "Conectar", "", { on: !!s.render.provider }),
    item("unbind", "Desconectar"),
    item("bindNull", "Conectar sin servidor", "", { only: true }),
  ]);

/* ---------- Reproductor de abajo, común a todos ---------- */

export function dock(s, ex) {
  const { pipeline, track, received } = s.player;
  const has = (id) => ex.actions.some((a) => a.id === id);
  const wanted = s.render.track;
  const state = s.render.state;
  let note = "";
  if (pipeline && wanted && track !== wanted) note = `Suena la pista ${track}, pero la elegida es la ${wanted}`;
  else if (state === "PLAYING" && !pipeline) note = "El render cree que suena, pero no hay audio";
  else if (state === "PAUSED" && !pipeline) note = "En pausa y sin empezar: sonará desde el principio";
  return {
    title: wanted ? TRACKS[wanted] : "Ninguna canción elegida",
    state: pipeline === "PLAYING" ? "Sonando" : pipeline === "PAUSED" || state === "PAUSED" ? "En pausa" : "Parado",
    playing: pipeline === "PLAYING",
    progress: pipeline ? received / BLOCKS : 0,
    note,
    buttons: [["previous", "⏮", "Anterior"], ["play", "▶", "Reproducir"], ["pause", "⏸", "Pausar"], ["stop", "⏹", "Parar"], ["next", "⏭", "Siguiente"]].filter(([id]) => has(id)),
    repeat: has("repeatOn") ? s.render.repeat : undefined,
  };
}

/* ---------- Sesiones: ejercicios 3 y 4 ---------- */

const login = pick("login", "Cuenta", "Entrar", [
  ["auth", "user · contraseña correcta"],
  ["auth2", "jdoe · contraseña correcta"],
  ["authBad", "user · contraseña incorrecta"],
  ["authNo", "nadie · usuario que no existe"],
]);

function sessions(s) {
  const mine = s.control.session;
  const used = ["s1", "s2", "s3"].filter((id) => s[id].used);
  return facts([
    ["Tu sesión", mine ? `${mine.toUpperCase()} (${s[mine].user})${s[mine].alive ? "" : " · cerrada"}` : "ninguna"],
    ["La del render", s.render.session ? s.render.session.toUpperCase() : "ninguna"],
    ...(used.length > 1 ? [["Abiertas", used.filter((id) => s[id].alive).map((id) => id.toUpperCase()).join(", ") || "ninguna"]] : []),
  ]);
}

const sessionButtons = (s, lease) =>
  buttons("Tu sesión", [
    item("info", "¿Quién soy?"),
    ...(lease ? [item("alive", "¿Sigue viva?"), item("valid", "¿Es válida?"), item("renew", "Renovar")] : []),
    ...(["s1", "s2", "s3"].filter((id) => s[id].used).length > 1 ? [item("swap", "Cambiar de sesión")] : []),
    item("close", "Cerrar sesión"),
    item("steal", "Pedir audio desde la app", "", { only: true }),
    item("authNull", "Entrar sin render", "", { only: true }),
    ...(lease ? [item("validNull", "Validar una sesión nula", "", { only: true })] : []),
  ]);

const catalogue = (s) => list("Canciones", [song("A", s.render.track === "A"), song("B", s.render.track === "B"), song("D", s.render.track === "D"), ghost(s.render.track === "X")]);

const names = { p1: "Provider 1", p2: "Provider 2", p3: "Provider 3" };

/* ---------- Una pantalla y sus casos por ejercicio ---------- */

export const INTERFACES = {
  e0: {
    view: (s) => [
      connection(s),
      list("Canciones", [song("A", s.render.track === "A"), song("B", s.render.track === "B"), song("D", s.render.track === "D"), ghost(false)]),
      buttons("Consultas", [item("tracks", "Actualizar la lista"), item("current", "¿Qué hay cargado?")]),
    ],
    tests: [
      { t: "El servidor se cae mientras suena", d: "Suena A y el proceso del provider acaba de morir.", pre: ["bind", "loadA", "play", "kill"], run: ["chunk", "play"], exp: ["abortado", "UnknownLocalException"],
        r: "El siguiente bloque falla y el player corta el audio. play() lo vuelve a intentar: dentro del render salta ConnectionRefusedException, pero al control le llega UnknownLocalException." },
      { t: "El servidor se ha reiniciado", d: "Suena A, pero el provider es un proceso nuevo y sus flujos se perdieron.", pre: ["bind", "loadA", "play", "kill", "revive"], run: ["chunk", "play"], exp: ["abortado", "ok"], end: { pipeline: "PLAYING" },
        r: "Hay servidor, pero no el flujo: get_chunk() da StreamError y el audio se corta. El proxy del render sigue sirviendo, así que play() abre otro flujo sin volver a conectar." },
      { t: "El fichero se estropea antes de sonar", d: "A está cargada y su fichero ya no se puede leer.", pre: ["bind", "loadA", "breakA"], run: ["play"], exp: ["IOError"],
        r: "Cargar solo pide el título. El fichero se abre en play(), y ahí es donde aparece IOError." },
      { t: "El player no contesta", d: "Suena A y el player ha dejado de confirmar comandos.", pre: ["bind", "loadA", "play", "mute"], run: ["stop", "play"], exp: ["PlayerError", "PlayerError"],
        r: "stop() cierra el flujo, espera 2 s la confirmación y lanza PlayerError. Como el pipeline sigue montado, play() responde «Already playing»." },
      { t: "La lista está anticuada", d: "La app aún enseña una canción que el servidor ya no tiene.", pre: ["bind"], show: ["loadX"], run: ["loadX", "current"], exp: ["TrackError", "None"],
        r: "El provider lanza TrackError, el render lo deja pasar y la pista actual no cambia." },
      { t: "Conectar sin servidor", d: "La app manda un proxy nulo.", pre: [], show: ["bindNull"], run: ["bindNull"], exp: ["UnknownException"],
        r: "El proyecto base no comprueba si el proxy es nulo. Falla al usarlo con una excepción de Python, que al control le llega como UnknownException." },
    ],
  },

  e1: {
    view: (s) => [
      connection(s),
      list("Canciones", [song("A", s.render.track === "A"), song("B", s.render.track === "B"), song("C", s.render.track === "C"), song("D", s.render.track === "D"), ghost(false)]),
      facts([["Histórico", s.render.history.join(" → ") || "vacío"]]),
      buttons("Consultas", [item("status", "Ver estado")]),
    ],
    tests: [
      { t: "La pausa esconde la caída", d: "Suena A y el provider acaba de morir.", pre: ["bind", "loadA", "play", "kill"], run: ["pause", "play", "chunk"], exp: ["ok", "ok", "abortado"],
        r: "Pausar y reanudar funcionan: solo hablan con el player. El fallo aparece al pedir el siguiente bloque." },
      { t: "Dice que suena, pero no se oye", d: "El flujo se cortó por una caída y el provider ya ha vuelto.", pre: ["bind", "loadA", "play", "kill", "chunk", "revive"], run: ["play", "pause", "stop", "play"], exp: ["PlayerError", "PlayerError", "ok", "ok"], end: { pipeline: "PLAYING" },
        r: "Nadie avisó al render del corte, así que sigue en PLAYING. play() y pause() fallan; hay que parar para poder volver a reproducir." },
      { t: "Anterior se salta una canción", d: "Sonaba A después de B y falló la carga de D, que está dañada.", pre: ["bind", "loadB", "loadA", "play", "loadD"], run: ["previous"], exp: ["ok"], end: { track: "B" },
        r: "La pista actual ya era D, pero D no llegó al histórico. previous() quita A, la última guardada, y acaba en B." },
      { t: "Cambiar de canción en pausa", d: "A está en pausa a mitad.", pre: ["bind", "loadA", "play", "chunk", "pause"], run: ["loadB", "play"], exp: ["ok", "ok"], end: { track: "B", pipeline: "PLAYING" },
        r: "Al cargar B se desmonta el pipeline, pero el estado sigue en PAUSED. play() no reanuda nada: abre B desde el principio." },
      { t: "La repetición falla", d: "Suena A con repetición y su fichero deja de poder leerse.", pre: ["bind", "loadA", "repeatOn", "play", "breakA"], run: ["finish", "status"], exp: ["ok", "STOPPED, A, repeat=True"], end: { pipeline: null },
        r: "Lo que ya estaba abierto suena hasta el final. Al repetir, open_stream() da IOError, nadie lo recibe porque ocurre en un hilo interno, y el render queda en STOPPED." },
      { t: "El player no contesta", d: "Suena A y el player ha dejado de confirmar comandos.", pre: ["bind", "loadA", "play", "mute"], run: ["stop", "status"], exp: ["PlayerError", "STOPPED, A, repeat=False"],
        r: "stop() acaba en PlayerError, pero el estado ya había pasado a STOPPED aunque el pipeline siga vivo." },
      { t: "La lista está anticuada", d: "Suena A y la app enseña una canción que ya no existe.", pre: ["bind", "loadA", "play"], show: ["loadX"], run: ["loadX", "status"], exp: ["TrackError", "PLAYING, A, repeat=False"],
        r: "Se pregunta por la pista antes de tocar nada: TrackError y A sigue sonando." },
    ],
  },

  e2: {
    view: (s) => [
      connection(s),
      list("Listas de reproducción", ["P1", "P2", "P3"].map((id) => item(`load${id}`, id, s.provider.playlists[id].join(" · ") || "vacía", { on: s.render.playlist === id })).concat(item("loadPX", "PX", "lista que ya no existe", { only: true }))),
      list("Canciones sueltas", [song("A", !s.render.playlist && s.render.track === "A"), song("D", !s.render.playlist && s.render.track === "D"), ghost(false)]),
      facts([["En la lista", s.render.playlist ? `${s.render.ids.map((id, i) => (i === s.render.index ? `[${id}]` : id)).join(" ")}` : "ninguna"]]),
      buttons("Consultas", [item("all", "Actualizar las listas"), item("current", "¿Qué hay cargado?")]),
    ],
    tests: [
      { t: "Una canción dañada en medio", d: "Suena B, la primera de P2. La siguiente es D, que está dañada.", pre: ["bind", "loadP2", "play"], run: ["next", "next"], exp: ["IOError", "ok"], end: { track: "C" },
        r: "next() avanza a D y falla al abrirla. La posición ya había cambiado, así que otro next() llega a C." },
      { t: "La lista avanza sola y falla", d: "Suena B en P2 y no vas a tocar nada.", pre: ["bind", "loadP2", "play"], run: ["finish", "current"], exp: ["ok", "D"], end: { pipeline: null },
        r: "Al acabar B, un hilo interno pasa a D y recibe IOError. Ningún cliente lo ve: solo queda en el registro y deja de sonar." },
      { t: "Última canción con repetición", d: "Suena C, la última de P1, con la repetición puesta.", pre: ["bind", "loadP1", "play", "next", "next", "repeatOn"], run: ["next"], exp: ["ok"], end: { track: "A" },
        r: "Con repetición, la siguiente a la última es la primera." },
      { t: "Última canción sin repetición", d: "Suena C, la última de P1.", pre: ["bind", "loadP1", "play", "next", "next"], run: ["next", "current"], exp: ["ok", "C"],
        r: "No hay siguiente: next() vuelve sin hacer nada y C sigue sonando." },
      { t: "Saltar con el servidor caído", d: "Suena A de P1 y el provider ha muerto.", pre: ["bind", "loadP1", "play", "kill"], run: ["next"], exp: ["UnknownLocalException"],
        r: "El render necesita el título de la siguiente y no encuentra a nadie. Su ConnectionRefusedException llega al control como UnknownLocalException." },
      { t: "Lista vacía y lista borrada", d: "Suena P1 y la app aún enseña PX, que ya no existe.", pre: ["bind", "loadP1", "play"], show: ["loadPX"], run: ["loadP3", "loadPX", "current"], exp: ["PlaylistError", "PlaylistError", "A"],
        r: "Las dos dan PlaylistError, con motivos distintos, antes de cambiar nada: P1 sigue sonando." },
      { t: "El player no contesta al saltar", d: "Suena P1 y el player ha dejado de confirmar comandos.", pre: ["bind", "loadP1", "play", "mute"], run: ["next", "current"], exp: ["PlayerError", "A"],
        r: "next() pide el título de B, cierra el flujo de A y se queda esperando la parada: PlayerError. La posición no cambia y A sigue siendo la actual." },
    ],
  },

  e3: {
    view: (s) => [login, sessions(s), sessionButtons(s, false), connection(s, "tu sesión"), catalogue(s)],
    tests: [
      { t: "Cierras sesión mientras suena", d: "Suena A con la sesión S1 y la app acaba de cerrarla.", pre: ["auth", "bind", "loadA", "play", "close"], run: ["chunk", "play"], exp: ["abortado", "BadReference"],
        r: "El objeto de la sesión ya no existe: get_chunk() da ObjectNotExistException y se corta el audio. play() lo traduce a BadReference «Session closed or expired»." },
      { t: "El servidor se ha reiniciado", d: "Las sesiones solo estaban en memoria y se han perdido.", pre: ["auth", "bind", "loadA", "play", "kill", "revive"], run: ["loadB", "auth", "bind", "play"], exp: ["BadReference", "S2", "ok", "ok"], end: { pipeline: "PLAYING" },
        r: "La sesión antigua no vale. Hay que volver a entrar y conectar otra vez el render con la sesión nueva." },
      { t: "Dos cuentas a la vez", d: "Suena A con la sesión de user y la app acaba de entrar como jdoe.", pre: ["auth", "bind", "loadA", "play", "auth2"], run: ["info", "bind", "play"], exp: ["John Doe", "ok", "ok"],
        r: "Entrar otra vez no cambia nada en el render: sigue con S1. Al conectarlo con S2, para la música antes de cambiar, y play() abre el flujo en la sesión nueva." },
      { t: "Usar la sesión desde otro programa", d: "Suena A con S1 y la app también tiene su proxy.", pre: ["auth", "bind", "loadA", "play"], show: ["steal"], run: ["steal", "finish"], exp: ["4096", "ok"],
        r: "Quien tiene el proxy de la sesión puede usarla: la app se lleva un bloque y al player solo le llegan dos de los tres." },
      { t: "Conectar sin haber entrado", d: "La app no tiene ninguna sesión.", pre: [], run: ["bind", "auth", "bind"], exp: ["BadReference", "S1", "ok"],
        r: "Sin sesión se manda un proxy nulo y el render lo rechaza con BadReference. Después de entrar, funciona." },
      { t: "Entrar sin indicar el render", d: "La app llama a authenticate() con un render nulo.", pre: [], show: ["authNull"], run: ["authNull"], exp: ["BadReference"],
        r: "El provider comprueba el render antes que la contraseña." },
      { t: "El servidor está caído al entrar", d: "El provider no está en marcha.", pre: ["kill"], run: ["auth"], exp: ["ConnectionRefusedException"],
        r: "Aquí el cliente es la propia app, así que recibe ConnectionRefusedException tal cual, sin pasar por UnknownLocalException." },
    ],
  },

  e4: {
    view: (s) => [
      login, sessions(s), sessionButtons(s, true),
      buttons(`Reloj: ${s.clock.t} s`, [item("wait60", "Pasan 60 s"), item("wait310", "Pasan 310 s")]),
      connection(s, "tu sesión"), catalogue(s),
    ],
    tests: [
      { t: "Dejas la app abierta y te vas", d: "Entraste, pero no conectaste el render. Han pasado 310 s.", pre: ["auth", "wait310"], run: ["valid", "info", "bind"], exp: ["False", "ObjectNotExistException", "BadReference"],
        r: "Nadie renovó y la sesión caducó a los 300 s. is_valid_session() responde False sin error, porque pregunta al provider; usar la sesión sí falla." },
      { t: "Renovar en el último momento", d: "Han pasado 240 s de los 300 que dura la sesión.", pre: ["auth", "wait60", "wait60", "wait60", "wait60"], run: ["renew", "wait60", "wait60", "alive"], exp: ["ok", "ok", "ok", "True"],
        r: "renew() pone el contador a cero. En t = 360 s la sesión sigue viva." },
      { t: "Mucho rato con el render conectado", d: "El render tiene tu sesión y han pasado 310 s.", pre: ["auth", "bind", "loadA", "wait310"], run: ["valid", "play"], exp: ["True", "ok"],
        r: "El render renueva por su cuenta cada 60 s, así que no caduca." },
      { t: "El render muere", d: "Sonaba A y el proceso del render ha desaparecido sin cerrar nada.", pre: ["auth", "bind", "loadA", "play", "renderDown"], run: ["valid", "wait310", "valid"], exp: ["True", "ok", "False"],
        r: "Al principio el provider no se entera. Como nadie renueva, la sesión caduca y su flujo se libera solo." },
      { t: "El render se da cuenta solo", d: "Suena A y la app acaba de cerrar la sesión.", pre: ["auth", "bind", "loadA", "play", "close"], run: ["wait60", "play"], exp: ["ok", "BadReference"],
        r: "Al ir a renovar recibe ObjectNotExistException y se desvincula. Por eso play() dice «No MediaProvider bound»." },
      { t: "El servidor se ha reiniciado", d: "Suena A, pero el provider es un proceso nuevo sin sesiones.", pre: ["auth", "bind", "loadA", "play", "kill", "revive"], run: ["valid", "wait60", "play"], exp: ["False", "ok", "BadReference"],
        r: "El provider nuevo no conoce la sesión. La siguiente renovación falla y el render se desvincula." },
      { t: "Validar una sesión nula", d: "La app pregunta por una sesión que no tiene.", pre: [], show: ["validNull"], run: ["validNull"], exp: ["BadReference"],
        r: "is_valid_session() rechaza el proxy nulo con BadReference; no responde False." },
    ],
  },

  e5: {
    view: (s) => [
      pick("search", "Buscar una canción", "Buscar", [["findA", `${TRACKS.A} (A)`], ["findB", `${TRACKS.B} (B)`], ["findD", `${TRACKS.D} (D)`], ["findX", "Una que no tiene nadie (X)"]]),
      facts([["Han respondido", s.control.results.map((id) => names[id]).join(", ") || "nadie"], ["Elegido", names[s.control.chosen] || "ninguno"], ["Conectado con", names[s.render.provider] || "ninguno"]]),
      buttons("Servidor elegido", [item("bind", "Conectar", "", { on: !!s.render.provider }), item("unbind", "Desconectar")]),
      list("Canciones", ["A", "B", "D"].map((id) => song(id, s.render.track === id))),
      buttons("Otras formas de buscar", [item("program", "Buscar B y reproducir, todo seguido"), item("findNull", "Buscar A sin dirección de respuesta", "", { only: true }), item("findGone", "Buscar A y cerrar la app", "", { only: true })]),
    ],
    tests: [
      { t: "Un servidor murió sin avisar", d: "Provider 1 ha desaparecido, pero sigue apuntado en IceStorm.", pre: ["kill1"], run: ["findA", "findB"], exp: ["None", "[Provider 2]"],
        r: "IceStorm intenta entregarle la búsqueda y falla; tú solo ves que nadie responde. En la siguiente publicación ya lo ha borrado, y B la encuentra Provider 2." },
      { t: "Se cae el servidor que suena", d: "Suena B desde Provider 1, que acaba de morir.", pre: ["findB", "bind", "loadB", "play", "kill1"], run: ["chunk", "findB", "bind", "play"], exp: ["abortado", "[Provider 2]", "ok", "ok"], end: { provider: "p2", pipeline: "PLAYING" },
        r: "El audio se corta. Buscas de nuevo, responde solo Provider 2 y sigues con él. El render conserva la canción elegida." },
      { t: "IceStorm está parado", d: "Los tres servidores funcionan, pero no hay canal de eventos.", pre: ["stormDown"], run: ["findA"], exp: ["ConnectionRefusedException"],
        r: "La app habla directamente con IceStorm para publicar, así que recibe el error. No es lo mismo que no encontrar la canción." },
      { t: "IceStorm se ha reiniciado", d: "Se paró y ha vuelto a arrancar.", pre: ["stormDown", "stormUp"], run: ["findB"], exp: ["[Provider 1, Provider 2]"],
        r: "Las suscripciones están en su base de datos: los servidores siguen apuntados sin hacer nada." },
      { t: "Un servidor que arrancó sin IceStorm", d: "Provider 1 arrancó cuando el canal estaba parado y no pudo suscribirse.", pre: ["down1", "stormDown", "up1", "stormUp"], run: ["findA", "findB"], exp: ["None", "[Provider 2]"],
        r: "Está en marcha y tiene la canción, pero no le llegan búsquedas. A la app no le llega ningún error, solo silencio." },
      { t: "Encontrada, pero dañada", d: "Provider 3 tiene D con el fichero estropeado.", pre: [], run: ["findD", "bind", "loadD", "play"], exp: ["[Provider 3]", "ok", "ok", "IOError"],
        r: "Buscar, conectar y cargar funcionan, porque solo miran el catálogo. El fichero se abre en play()." },
      { t: "Conectado con quien no la tiene", d: "Buscaste A y estás conectado con Provider 1.", pre: ["findA", "bind"], run: ["loadD", "findD", "bind", "loadD"], exp: ["TrackError", "[Provider 3]", "ok", "ok"],
        r: "Cada canción se pide al servidor conectado. Provider 1 no tiene D; hay que buscarla y cambiar." },
      { t: "Buscar sin poder recibir respuesta", d: "La app busca sin dar su dirección, o se cierra antes de la respuesta.", pre: [], show: ["findNull", "findGone"], run: ["findNull", "findGone"], exp: ["None", "control cerrado"],
        r: "Con el listener nulo, el servidor avisa en su registro y no responde. Si la app se cierra, el servidor falla al llamarla, captura el error y sigue atendiendo." },
    ],
  },

  e6: {
    view: (s) => [
      buttons("Directorio", [item("providers", "Ver servidores"), item("renders", "Ver reproductores"), item("locate", "Usar los primeros")]),
      facts([["Servidores anunciados", s.directory.up ? s.directory.providers.map((id) => names[id]).join(", ") || "ninguno" : "directorio caído"], ["Elegido", s.control.provider ? names[s.control.provider] : "ninguno"], ["Conectado con", names[s.render.provider] || "ninguno"]]),
      buttons("Reproductor", [item("bind", "Conectar", "", { on: !!s.render.provider }), item("load", "Cargar su primera canción", "", { on: !!s.render.track })]),
      buttons(`Reloj: ${s.clock.t} s`, [item("tick", "Pasan 15 s")]),
      buttons("Todo seguido", [item("program", "Buscar y reproducir")]),
      buttons("Anuncios raros", [item("annNull", "Anunciar un proxy nulo", "", { only: true }), item("annOther", "Anunciar otro objeto", "", { only: true })]),
    ],
    tests: [
      { t: "El directorio ofrece un servidor muerto", d: "Provider 1 murió sin avisar.", pre: ["kill1"], run: ["locate", "bind"], exp: ["mediaProvider1, mediaRender0", "BadReference"],
        r: "El directorio no comprueba si siguen vivos. El render sí: hace ping y responde «MediaProvider not reachable»." },
      { t: "Un servidor se despide bien", d: "Provider 1 se apagó avisando con server_down().", pre: ["down1"], run: ["providers", "locate", "bind", "load"], exp: ["[mediaProvider2]", "mediaProvider2, mediaRender0", "ok", "ok"], end: { track: "C" },
        r: "Ya no aparece en la lista, así que eliges Provider 2 y funciona a la primera." },
      { t: "Directorio recién arrancado", d: "Se reinició y no recuerda a nadie.", pre: ["dirDown", "dirUp"], run: ["providers", "tick", "providers"], exp: ["[]", "ok", "[mediaProvider1, mediaProvider2]"],
        r: "La lista empieza vacía porque solo estaba en memoria. Con los anuncios de cada 15 s se vuelve a llenar sin tocar nada." },
      { t: "Directorio caído con todo ya elegido", d: "La app ya tenía los proxies.", pre: ["locate", "dirDown"], run: ["providers", "bind", "load", "play"], exp: ["ConnectionRefusedException", "ok", "ok", "ok"], end: { pipeline: "PLAYING" },
        r: "Consultar el directorio falla, pero solo hacía falta para encontrar los objetos. Con los proxies, la música funciona." },
      { t: "Se despidió, pero nadie lo oyó", d: "Provider 1 se apagó bien mientras IceStorm estaba parado.", pre: ["stormDown", "down1", "stormUp"], run: ["providers", "locate", "bind"], exp: ["[mediaProvider1, mediaProvider2]", "mediaProvider1, mediaRender0", "BadReference"],
        r: "El server_down() se perdió y el directorio lo sigue ofreciendo, como si hubiera muerto sin avisar." },
      { t: "El reproductor muere mientras suena", d: "Suena A y el proceso del render ha desaparecido.", pre: ["locate", "bind", "load", "play", "killR"], run: ["stop", "renders"], exp: ["ConnectionRefusedException", "[mediaRender0]"],
        r: "El control lo invoca directamente y recibe ConnectionRefusedException. El directorio lo sigue ofreciendo porque nadie publicó server_down()." },
      { t: "No queda ningún servidor", d: "Los dos se han apagado.", pre: ["down1", "down2"], run: ["locate"], exp: ["Giving up"],
        r: "La lista llega vacía y la app se rinde con un mensaje, sin excepción." },
      { t: "Anuncios que no valen", d: "Alguien publica en el topic algo que no es un servidor.", pre: [], show: ["annNull", "annOther"], run: ["annNull", "annOther", "providers"], exp: ["ok", "ok", "[mediaProvider1, mediaProvider2]"],
        r: "El directorio descarta los dos y su lista no cambia. Quien los publicó no se entera." },
    ],
  },

  e7: {
    view: (s) => [
      facts([["Aplicación", s.control.up ? "abierta" : "cerrada"], ["La app usa", s.control.cache && s.control.up ? s[s.control.cache].name : "sin localizar"], ["El render usa", s.render.cache ? s[s.render.cache].name : "sin localizar"]]),
      buttons("Aplicación", [item("tracks", "Pedir la lista"), item("ping", "Probar conexión"), item("exit", "Cerrar la app")]),
      buttons(s.render.provider ? "Render conectado con mediaProvider" : "Render sin conectar", [item("bind", "Conectar", "", { on: !!s.render.provider })]),
      list("Canciones", [song("A", s.render.track === "A"), song("B", s.render.track === "B")]),
      buttons("Caché de la app", [item("cache", "Con caché", "", { on: !s.control.nocache }), item("nocache", "Sin caché", "", { on: s.control.nocache })]),
      buttons("Reparto del registry", [item("rr", "round-robin", "", { on: s.registry.policy !== "ordered" }), item("ordered", "ordered", "", { on: s.registry.policy === "ordered" })]),
      buttons("Todo seguido", [item("program", "Ejecutar MediaControl")]),
    ],
    tests: [
      { t: "Muere la réplica que suena", d: "Suena A y el proceso que la servía ha recibido SIGKILL.", pre: ["bind", "loadA", "play", "killServing"], run: ["chunk", "play"], exp: ["abortado", "ok"], end: { pipeline: "PLAYING" },
        r: "Ice encuentra otra réplica sin dar error, pero el flujo estaba en la que murió: StreamError y se corta. play() abre uno nuevo en la réplica nueva." },
      { t: "Muere el render", d: "Sonaba A y el proceso del render ha muerto.", pre: ["bind", "loadA", "play", "killRender"], run: ["play", "bind", "loadA", "play"], exp: ["BadReference", "ok", "ok", "ok"], end: { pipeline: "PLAYING" },
        r: "Al llamarlo, IceGrid lo vuelve a arrancar bajo demanda. Es un proceso nuevo sin memoria: «No MediaProvider bound». Hay que repetir los pasos." },
      { t: "Sin caché, cada llamada a una réplica", d: "La app tiene desactivadas la caché del locator y la de conexiones.", pre: ["nocache"], run: ["tracks", "tracks", "tracks"], exp: ["[A, B, C, D]", "[A, B, C, D]", "[A, B, C, D]"], cache: "m3",
        r: "Cada petición pregunta al registry y round-robin da la siguiente: 1, 2 y 3. Con caché serían todas a la misma." },
      { t: "Todas las réplicas deshabilitadas", d: "Se han deshabilitado las tres.", pre: ["off1", "off2", "off3"], run: ["tracks"], exp: ["NoEndpointException"],
        r: "El registry conoce el grupo, pero no tiene ninguna dirección que dar." },
      { t: "El registry se para con todo en marcha", d: "Suena A y el registry ya no responde.", pre: ["bind", "loadA", "play", "regDown"], run: ["loadB", "tracks"], exp: ["ok", "ConnectionRefusedException"],
        r: "Entre la app y el render ya hay conexión, y todo sigue. La app aún no había localizado el provider y ya no puede hacerlo." },
      { t: "Un nodo apagado", d: "node2 y su réplica no están.", pre: ["n2down"], run: ["tracks", "exit", "tracks", "exit", "tracks"], exp: ["[A, B, C, D]", "ok", "[A, B, C, D]", "ok", "[A, B, C, D]"], cache: "m1",
        r: "Cada vez que abres la app se resuelve de nuevo: 1, 3 y otra vez 1. El registry se salta la réplica 2." },
      { t: "Reparto ordered", d: "El grupo reparte por prioridad en lugar de por turnos.", pre: ["ordered"], run: ["tracks", "exit", "tracks"], exp: ["[A, B, C, D]", "ok", "[A, B, C, D]"], cache: "m1",
        r: "Siempre toca la primera réplica disponible: las tres están en marcha, pero solo trabaja una." },
    ],
  },
};
