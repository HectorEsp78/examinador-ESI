/* Motor del simulador de Spotifice.
 *
 * Cada ejercicio es un modelo que ejecuta la misma lógica que la solución en Python y va
 * dejando pasos: mensajes entre objetos, cambios de estado y registros. Cada paso guarda
 * una copia del estado completo, así la pantalla puede avanzar y retroceder libremente.
 * No depende del navegador: tools/sim_contraste.py lo ejecuta con node para compararlo
 * con el código real.
 */

const LOCAL = new Set([
  "ConnectionRefusedException",
  "ObjectNotExistException",
  "NoEndpointException",
  "NotRegisteredException",
  "ConnectTimeoutException",
  "UnknownLocalException",
  "UnknownUserException",
  "UnknownException",
]);
const PYTHON = new Set(["AttributeError", "TypeError", "ValueError", "KeyError", "RuntimeError"]);
// Estas excepciones locales sí llegan tal cual al cliente cuando salen de un sirviente
const PASS = new Set([
  "ObjectNotExistException",
  "UnknownLocalException",
  "UnknownUserException",
  "UnknownException",
]);

export class SimError extends Error {
  constructor(type, reason = "", item = "") {
    super(`${type}: ${reason}`);
    this.type = type;
    this.reason = reason;
    this.item = item;
  }
  get local() {
    return LOCAL.has(this.type);
  }
  get python() {
    return PYTHON.has(this.type);
  }
  toString() {
    return this.reason ? `${this.type}("${this.reason}")` : this.type;
  }
}

export const raise = (type, reason, item) => {
  throw new SimError(type, reason, item);
};

// Lo que recibe el cliente cuando una excepción sale del sirviente
export function asSeenByClient(error, throws = []) {
  if (!(error instanceof SimError)) throw error; // fallo del propio simulador
  if (error.python) return new SimError("UnknownException", `${error.type}: ${error.reason}`);
  if (error.local) return PASS.has(error.type) ? error : new SimError("UnknownLocalException", error.type);
  return throws.includes(error.type) ? error : new SimError("UnknownUserException", error.type);
}

export function show(value) {
  if (value === null) return "None";
  if (value === undefined) return "";
  if (value === true) return "True";
  if (value === false) return "False";
  if (Array.isArray(value)) return `[${value.map(show).join(", ")}]`;
  return String(value);
}

export class World {
  constructor(state) {
    this.s = state;
    this.steps = [];
    this.depth = 0;
    this.th = "";
    this.quiet = false;
    this.last = null; // resultado de la última acción
    this.reach = () => null; // (from, to) => tipo de excepción si no se puede llegar
  }

  push(step) {
    if (this.quiet) return; // solo interesa el resultado (tabla de combinaciones)
    this.steps.push({
      depth: this.depth,
      th: this.th,
      logs: [],
      ...step,
      snap: structuredClone(this.s),
    });
  }

  // Algo que ocurre dentro de un objeto: comprobación, cambio de estado...
  at(actor, text, code) {
    this.push({ type: "do", from: actor, to: actor, text, code });
  }

  log(actor, level, message) {
    const step = this.steps[this.steps.length - 1];
    if (step) step.logs.push({ actor, level, message });
  }

  thread(name, fn) {
    const before = this.th;
    this.th = name;
    try {
      return fn();
    } finally {
      this.th = before;
    }
  }

  // with self.lock (RLock): el mismo hilo puede volver a tomarlo
  lock(actor, fn) {
    const target = this.s[actor];
    const outer = target.lock;
    if (!outer) target.lock = this.th;
    try {
      return fn();
    } finally {
      if (!outer) target.lock = null;
    }
  }

  // Invocación remota: mensaje de ida, ejecución en el servidor y vuelta (valor o excepción)
  call(from, to, op, options, fn) {
    const { args = [], throws = [], text = "", code, back = "", oneway = false, kind = "call" } = options;
    const label = `${op}(${args.map(show).join(", ")})`;
    const down = this.reach(from, to);
    if (down) {
      this.push({ type: "fail", from, to, label, text: `${text} ${explainDown(down)}`.trim(), code, exc: down });
      raise(down);
    }
    this.push({ type: kind, from, to, label, text, code });
    this.depth += 1;
    try {
      const value = this.thread(`Hilo de Ice en ${this.s[to]?.name || to}`, fn);
      this.depth -= 1;
      if (!oneway)
        this.push({ type: "return", from: to, to: from, label: value === undefined ? "ok" : show(value), op, text: back || `${op}() termina bien.` });
      return value;
    } catch (error) {
      this.depth = Math.max(0, this.depth - 1);
      const seen = asSeenByClient(error, throws);
      const changed = seen !== error;
      this.push({
        type: "throw",
        from: to,
        to: from,
        label: seen.toString(),
        op,
        exc: seen.type,
        text: changed
          ? `Dentro del sirviente saltó ${error}. ${whyChanged(error)} Por eso llega ${seen.type}.`
          : `${op}() termina con ${seen.type}${seen.reason ? `: «${seen.reason}»` : ""}.`,
      });
      throw seen;
    }
  }

  // Ejecuta una acción de primer nivel y guarda cómo ha acabado
  act(fn) {
    this.depth = 0;
    try {
      const value = fn();
      this.last = { ok: true, value: show(value) };
    } catch (error) {
      if (!(error instanceof SimError)) throw error;
      this.last = { ok: false, exc: error.type, reason: error.reason };
    }
    this.depth = 0;
    return this.last;
  }
}

function explainDown(type) {
  return {
    ConnectionRefusedException: "Nadie escucha en ese puerto: Ice lanza ConnectionRefusedException en el cliente.",
    ObjectNotExistException:
      "El servidor responde, pero no tiene ningún objeto con esa identidad: ObjectNotExistException.",
    NoEndpointException: "El locator conoce el adaptador, pero no está activo: NoEndpointException.",
    NotRegisteredException: "El registry no conoce esa identidad: NotRegisteredException.",
    ConnectTimeoutException: "El cortafuegos descarta la conexión y vence el plazo.",
  }[type];
}

function whyChanged(error) {
  if (error.python) return "Es un error de Python que nadie captura.";
  if (error.local) return "Es una excepción local de Ice y no viaja tal cual desde un sirviente.";
  return "Es una excepción de usuario que la operación no declara en su throws.";
}
