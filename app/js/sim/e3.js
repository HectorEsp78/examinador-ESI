/* Ejercicio 3: autenticación y sesiones. */
import { sessionExercise } from "./sesiones.js";

export default {
  ...sessionExercise(false),
  title: "Autenticación y sesiones",
  intro: "authenticate() es una factoría: crea un objeto remoto por sesión y el flujo de audio pasa a vivir dentro de él.",
  situations: [
    { id: "sin", label: "Recién arrancado, sin sesión", pre: [] },
    { id: "aut", label: "Autenticado, sin vincular", pre: ["auth"] },
    { id: "vinc", label: "Vinculado, sin pista", pre: ["auth", "bind"] },
    { id: "stopA", label: "A cargada, parado", pre: ["auth", "bind", "loadA"] },
    { id: "playA", label: "Sonando A", pre: ["auth", "bind", "loadA", "play", "chunk"] },
    { id: "dos", label: "Sonando con S1 y el control tiene S2", pre: ["auth", "bind", "loadA", "play", "auth2"] },
    { id: "cerr", label: "Sonando A y la sesión se ha cerrado", pre: ["auth", "bind", "loadA", "play", "close"] },
    { id: "cerrs", label: "Parado y la sesión se ha cerrado", pre: ["auth", "bind", "loadA", "close"] },
    { id: "caido", label: "Sonando A y el provider se cae", pre: ["auth", "bind", "loadA", "play", "kill"] },
    { id: "rein", label: "Sonando A y el provider se ha reiniciado", pre: ["auth", "bind", "loadA", "play", "kill", "revive"] },
    { id: "mute", label: "Sonando A y el player no confirma", pre: ["auth", "bind", "loadA", "play", "mute"] },
    { id: "unb", label: "Desvinculado, con la sesión abierta", pre: ["auth", "bind", "loadA", "unbind"] },
  ],
  cases: [
    { t: "Ejecución completa de media_control.py", d: "Autenticar, vincular con la sesión, reproducir dos pistas y cerrar.", run: ["auth", "info", "bind", "stop", "loadA", "play", "chunk", "stop", "loadB", "play", "chunk", "unbind", "close"] },
    { t: "Credenciales incorrectas", d: "Usuario que no existe y contraseña mala dan el mismo AuthError.", run: ["authBad", "authNo", "authNull"] },
    { t: "Dos usuarios a la vez", d: "Cada authenticate() crea su propio objeto, con su propio flujo.", run: ["auth", "auth2", "info", "swap", "info"] },
    { t: "La misma cuenta, dos sesiones", d: "El mismo usuario puede tener varias sesiones independientes.", run: ["auth", "auth", "bind", "loadA", "play", "swap", "close"] },
    { t: "Cambiar de sesión mientras suena", d: "bind() para antes de cambiar, para no mezclar los flujos.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["auth2", "bind", "play", "chunk"] },
    { t: "Cerrar la sesión mientras suena", d: "El flujo muere con la sesión: ObjectNotExistException en el siguiente bloque.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["close", "chunk", "play", "stop"] },
    { t: "Usar una sesión cerrada", d: "Qué responde cada operación cuando el objeto ya no existe.", pre: ["auth", "bind", "loadA", "close"], run: ["info", "close", "play", "stop", "bind"] },
    { t: "Quien tiene el proxy puede usarlo", d: "La sesión no comprueba quién la invoca: el control roba un bloque al render.", pre: ["auth", "bind", "loadA", "play"], run: ["steal", "chunk", "steal", "chunk"] },
    { t: "Vincular sin sesión", d: "El proxy de la sesión es obligatorio.", run: ["bindNull", "loadA", "play"] },
    { t: "Pista inexistente y pista dañada", d: "TrackError en la carga y IOError al abrir el flujo.", pre: ["auth", "bind", "loadA", "play"], run: ["loadX", "loadD", "play"] },
    { t: "El provider se cae mientras suena", d: "stop() solo avisa y para igualmente, a diferencia del proyecto base.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["kill", "stop", "play", "unbind"] },
    { t: "El provider se reinicia", d: "Todas las sesiones se han perdido: hay que autenticarse otra vez.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["kill", "revive", "chunk", "play", "auth", "bind", "play"] },
    { t: "El player no confirma la parada", d: "PlayerError en stop(); unbind() sigue adelante.", pre: ["auth", "bind", "loadA", "play", "mute"], run: ["stop", "unbind"] },
  ],
};
