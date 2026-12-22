/* Ejercicio 4: caducidad de sesiones (patrón Lease). */
import { sessionExercise } from "./sesiones.js";

export default {
  ...sessionExercise(true),
  title: "Caducidad de sesiones",
  intro: "La sesión es un alquiler de 300 s. El render la renueva cada 60 s y el provider cierra las que nadie renueva.",
  situations: [
    { id: "sin", label: "Recién arrancado, sin sesión", pre: [] },
    { id: "aut", label: "Autenticado, sin vincular", pre: ["auth"] },
    { id: "stopA", label: "A cargada, parado", pre: ["auth", "bind", "loadA"] },
    { id: "playA", label: "Sonando A", pre: ["auth", "bind", "loadA", "play", "chunk"] },
    { id: "dos", label: "Sonando con S1 y el control tiene S2", pre: ["auth", "bind", "loadA", "play", "auth2"] },
    { id: "cad", label: "Sesión caducada sin vincular", pre: ["auth", "wait310"] },
    { id: "cerr", label: "Sonando A y la sesión se ha cerrado", pre: ["auth", "bind", "loadA", "play", "close"] },
    { id: "perd", label: "El render se ha desvinculado solo", pre: ["auth", "bind", "loadA", "play", "close", "wait60"] },
    { id: "rmuer", label: "Sonando A y el render muere", pre: ["auth", "bind", "loadA", "play", "renderDown"] },
    { id: "caido", label: "Sonando A y el provider se cae", pre: ["auth", "bind", "loadA", "play", "kill"] },
    { id: "rein", label: "Sonando A y el provider se ha reiniciado", pre: ["auth", "bind", "loadA", "play", "kill", "revive"] },
    { id: "mute", label: "Sonando A y el player no confirma", pre: ["auth", "bind", "loadA", "play", "mute"] },
  ],
  cases: [
    { t: "Ejecución completa de media_control.py", d: "Como en el ejercicio 3, preguntando además si la sesión sigue viva.", run: ["auth", "info", "alive", "valid", "bind", "stop", "loadA", "play", "chunk", "stop", "loadB", "play", "chunk", "unbind", "close"] },
    { t: "La renovación mantiene viva la sesión", d: "Aunque pasen 310 s, el render la renueva cada 60.", run: ["auth", "bind", "loadA", "wait310", "alive", "play"] },
    { t: "Una sesión sin renovar caduca", d: "Nadie la ha vinculado: a los 300 s vence y el provider la cierra.", run: ["auth", "alive", "wait310", "valid", "alive"] },
    { t: "El control renueva a mano", d: "Sin render, basta con llamar a renew() antes de que venza.", run: ["auth", "wait60", "renew", "wait60", "wait60", "wait60", "wait60", "alive"] },
    { t: "El render muere", d: "Es el caso que justifica el alquiler: el provider recupera la sesión y el flujo sin que nadie los cierre.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["renderDown", "wait60", "valid", "wait310", "valid", "renderUp", "loadA"] },
    { t: "Cierran la sesión y el render lo descubre al renovar", d: "En la siguiente renovación recibe ObjectNotExistException y se desvincula solo.", pre: ["auth", "bind", "loadA", "play", "chunk"], run: ["close", "wait60", "play"] },
    { t: "Cierran la sesión y el render lo descubre en play()", d: "play() también llama a on_session_lost().", pre: ["auth", "bind", "loadA", "close"], run: ["play", "play"] },
    { t: "El provider se cae y vuelve", d: "Mientras está caído solo hay avisos. Al volver, la sesión no existe y el render se desvincula.", pre: ["auth", "bind", "loadA", "play"], run: ["kill", "wait60", "revive", "wait60", "auth", "bind", "play"] },
    { t: "Consultar no renueva", d: "is_alive() y get_user_info() no llaman a touch().", run: ["auth", "wait60", "wait60", "info", "alive", "wait60", "wait60", "wait60", "wait60", "alive"] },
    { t: "Consultas sobre sesiones que no existen", d: "is_alive() lanza ObjectNotExistException; is_valid_session() responde False.", run: ["auth", "close", "alive", "valid", "validNull", "renew"] },
    { t: "Dos sesiones con vidas distintas", d: "El render solo renueva la suya; la otra caduca.", run: ["auth", "bind", "auth2", "wait310", "alive", "swap", "alive"] },
    { t: "Credenciales incorrectas", d: "No se crea ninguna sesión.", run: ["authBad", "authNo", "authNull", "valid"] },
  ],
};
