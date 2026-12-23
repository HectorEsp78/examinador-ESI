/* Tests tipo test de 30 preguntas: Laboratorio (parciales 1 y 2) y Problemas y Casos.
 *
 * Cada test toma 30 preguntas al azar de un banco más grande y baraja sus opciones.
 * En data/lab_tests.json la primera opción de cada pregunta es la correcta; aquí
 * nunca se muestra en ese orden. Corrección: acierto +1, cada 3 fallos -1, en blanco 0.
 * Las preguntas con «s» salen de los enunciados de los ejercicios; las demás, del código.
 * Se puede elegir de dónde se sacan (ORIGINS).
 * El intento en curso y el historial se guardan en localStorage.
 */

import { createBubble } from "./bubble.js";
import { codeHtml } from "./code.js";

const PREFIX = "examinador:v1:lab:";
const LETTERS = ["a", "b", "c", "d", "e", "f"];
const SECTION_META = {
  Laboratorio: {
    color: "#0f766e",
    blurb:
      "Proyecto Spotifice: el parcial 1 cubre los ejercicios 1 y 2, y el parcial 2 los ejercicios 3 a 6. Cada parcial tiene el test completo y un test por cada ejercicio, con un banco de 160 preguntas por ejercicio: 130 sobre el código y 30 sobre el enunciado.",
  },
  "Problemas y Casos": {
    color: "#9333ea",
    blurb:
      "Trabajo de IceGrid: escenarios de despliegue y ejercicio 7 (grupo de réplica), con los resultados reales de las pruebas.",
  },
};

let data = null;
let ctx = null; // { leaveCurrentView, showConfirm, showToast, openNotes }
let current = null; // { test, session }
let soap = null; // pompa de la nota (js/bubble.js)

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o desactivado: el test sigue funcionando sin guardar */
  }
}

export async function loadLabTests(context) {
  ctx = context;
  try {
    const response = await fetch("data/lab_tests.json", { cache: "no-cache" });
    if (response.ok) data = await response.json();
  } catch {
    data = null;
  }
  return data;
}

export const labNotes = () => data?.notes || null;
export const labCode = () => data?.code || {};

export function labTests() {
  return data?.tests || [];
}

function getTest(id) {
  return labTests().find((test) => test.id === id) || null;
}

export function labHistory(id) {
  return read(`${id}:history`, []);
}

/* --------------------------------------------------------------------------
   Corrección
   -------------------------------------------------------------------------- */

function grade(test, session) {
  const byId = new Map(test.questions.map((q) => [q.id, q]));
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  const details = session.items.map((item) => {
    const question = byId.get(item.qid);
    const chosen = session.answers[item.qid]; // índice en el banco (0 = correcta)
    const isBlank = chosen === undefined || chosen === null;
    const isCorrect = !isBlank && chosen === 0;
    if (isBlank) blank += 1;
    else if (isCorrect) correct += 1;
    else wrong += 1;
    return { item, question, chosen, blank: isBlank, correct: isCorrect };
  });
  const total = details.length;
  const penalty = Math.floor(wrong / 3);
  const score = Math.max(0, correct - penalty);
  const note = total ? (score / total) * 10 : 0;
  return { details, correct, wrong, blank, total, penalty, score, note };
}

function formatNote(note) {
  return note.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

/* --------------------------------------------------------------------------
   Burbuja flotante con la nota del intento en curso
   -------------------------------------------------------------------------- */

const RING_LENGTH = 2 * Math.PI * 42; // radio del anillo en el viewBox de 100

// Nota sobre el total del test: las preguntas pendientes cuentan como en blanco.
function runningGrade(test, session) {
  const result = grade(test, session);
  const answered = result.correct + result.wrong;
  const running = answered ? result.note : null;
  // Nota si se acertaran todas las que faltan
  const best = (Math.max(0, result.correct + result.blank - result.penalty) / result.total) * 10;
  return { ...result, answered, running, best };
}

function noteTier(note, best) {
  if (note === null) return { cls: "empty", label: "Sin empezar" };
  if (note >= 9) return { cls: "top", label: "Excelente" };
  if (note >= 7) return { cls: "good", label: "Notable" };
  if (note >= 5) return { cls: "pass", label: "Aprobado" };
  if (best >= 5) return { cls: "going", label: "En marcha" };
  return { cls: "fail", label: "Ya no llegas al 5" };
}

function bubbleNote(note) {
  return note.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function noteBubble() {
  return `
    <aside class="note-bubble" id="note-bubble" aria-label="Nota hasta el momento">
      <div class="note-panel" id="note-panel" hidden>
        <div class="note-panel-head">
          <strong data-note="label"></strong>
          <span data-note="answered"></span>
        </div>
        <dl class="note-stats">
          <div class="ok"><dt>Aciertos</dt><dd data-note="correct"></dd></div>
          <div class="bad"><dt>Fallos</dt><dd data-note="wrong"></dd></div>
          <div class="warn"><dt>Penaliz.</dt><dd data-note="penalty"></dd></div>
        </dl>
        <p class="note-next">
          <span class="note-pips" aria-hidden="true"><i></i><i></i><i></i></span>
          <span data-note="next"></span>
        </p>
        <p class="note-final">Máxima que puedes sacar <strong data-note="best"></strong></p>
      </div>
      <span class="note-shadow" aria-hidden="true"></span>
      <button class="note-orb" type="button" id="note-orb" aria-expanded="false"
        aria-controls="note-panel">
        <span class="note-skin" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <circle class="note-track" cx="50" cy="50" r="42"></circle>
            <circle class="note-ring" cx="50" cy="50" r="42" transform="rotate(-90 50 50)"
              stroke-dasharray="${RING_LENGTH}" stroke-dashoffset="${RING_LENGTH}"></circle>
          </svg>
          <canvas class="note-film"></canvas>
        </span>
        <span class="note-value" id="note-value">–</span>
        <span class="note-caption">Tu nota</span>
      </button>
    </aside>`;
}

function setupNoteBubble() {
  const orb = $("#note-orb");
  orb.addEventListener("click", () => {
    const panel = $("#note-panel");
    panel.hidden = !panel.hidden;
    orb.setAttribute("aria-expanded", String(!panel.hidden));
  });
  soap = createBubble($("#note-bubble"));
  updateNoteBubble();
}

// «answer» es true (acierto) o false (fallo) al responder; sin él, solo se pinta el estado.
function updateNoteBubble(answer) {
  const bubble = $("#note-bubble");
  if (!bubble) return;
  const result = runningGrade(current.test, current.session);
  const tier = noteTier(result.running, result.best);
  bubble.dataset.tier = tier.cls;
  soap.setTone(tier.cls);
  const ring = $(".note-ring", bubble);
  ring.style.strokeDashoffset = RING_LENGTH * (1 - (result.running ?? 0) / 10);
  ring.style.opacity = result.running ? 1 : 0; // con un 0 quedaría un punto suelto

  const set = (name, text) => {
    $(`[data-note="${name}"]`, bubble).textContent = text;
  };
  const pending = result.wrong % 3; // fallos acumulados hacia el siguiente −1
  set("label", tier.label);
  set("answered", `${result.answered} de ${result.total}`);
  set("correct", result.correct);
  set("wrong", result.wrong);
  set("penalty", result.penalty ? `−${result.penalty}` : "0");
  set("next", `${plural(3 - pending, "fallo", "fallos")} más y restas 1`);
  set("best", bubbleNote(result.best));
  $$(".note-pips i", bubble).forEach((pip, i) => pip.classList.toggle("on", i < pending));

  const orb = $("#note-orb");
  orb.setAttribute(
    "aria-label",
    result.running === null
      ? "Tu nota: todavía no has respondido. Ver detalle"
      : `Tu nota hasta el momento: ${bubbleNote(result.running)} sobre 10. Ver detalle`
  );
  animateNote($("#note-value"), result.running, answer !== undefined);
  if (answer === undefined) return;
  // Acierto: bota y suelta pompas. Fallo: se sacude. Si el fallo resta un punto, revienta.
  if (answer) soap.hit();
  else if (pending) soap.miss();
  else soap.pop();
  showDelta(bubble, answer, answer ? "+1" : pending ? `${pending}/3` : "−1");
}

// Cuenta desde la nota que se ve ahora hasta la nueva.
function animateNote(el, target, animate) {
  cancelAnimationFrame(Number(el.dataset.frame));
  if (target === null) {
    el.textContent = "–";
    return;
  }
  const from = Number(el.dataset.shown) || 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!animate || reduced || from === target) {
    el.dataset.shown = target;
    el.textContent = bubbleNote(target);
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / 700));
    const value = from + (target - from) * (1 - (1 - t) ** 3);
    el.dataset.shown = value;
    el.textContent = bubbleNote(value);
    if (t < 1) el.dataset.frame = requestAnimationFrame(step);
  };
  el.dataset.frame = requestAnimationFrame(step);
}

function showDelta(bubble, ok, text) {
  $$(".note-delta", bubble).forEach((old) => old.remove());
  const delta = document.createElement("span");
  delta.className = `note-delta ${ok ? "ok" : "bad"}`;
  delta.setAttribute("aria-hidden", "true");
  delta.textContent = text;
  delta.addEventListener("animationend", () => delta.remove());
  bubble.append(delta);
}

/* --------------------------------------------------------------------------
   Catálogo (pestaña «Laboratorio y casos»)
   -------------------------------------------------------------------------- */

export function renderLabCatalog(query = "") {
  const tests = labTests();
  if (!tests.length) {
    return `<div class="empty-state">No se pudieron cargar los tests de laboratorio.</div>`;
  }
  const folded = query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const matches = (test) =>
    !folded ||
    `${test.section} ${test.title} ${test.subtitle}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes(folded);

  const sections = [...new Set(tests.map((test) => test.section))];
  const blocks = sections
    .map((section) => {
      const list = tests.filter((test) => test.section === section && matches(test));
      if (!list.length) return "";
      const meta = SECTION_META[section] || { color: "#8b1e3f", blurb: "" };
      return `
        <section class="lab-section" style="--accent:${meta.color}">
          <div class="subject-head">
            <span class="subject-dot" aria-hidden="true"></span>
            <h3>${esc(section)}</h3>
            <span class="subject-count">${list.length}</span>
          </div>
          <p class="lab-blurb">${esc(meta.blurb)}</p>
          <div class="exam-grid">${list.map(renderLabCard).join("")}</div>
        </section>`;
    })
    .join("");
  return blocks || `<div class="empty-state">No hay tests que coincidan con la búsqueda.</div>`;
}

function renderLabCard(test) {
  const meta = SECTION_META[test.section] || { color: "#8b1e3f" };
  const history = labHistory(test.id);
  const inProgress = read(`${test.id}:current`, null);
  const best = history.length ? Math.max(...history.map((h) => h.note)) : null;
  const label = test.title.split("·").pop().trim();
  return `
    <a class="exam-card lab-card" href="#/test/${encodeURIComponent(test.id)}"
       style="--accent:${meta.color}">
      <div class="card-top">
        <span class="subject-pill">${esc(test.section)}</span>
      </div>
      <h3>${esc(label)}</h3>
      <div class="card-meta">
        <span>${esc(test.subtitle)}</span>
        <span>${test.perExam} preguntas al azar de ${test.questions.length}${
          test.balanced ? ", repartidas por ejercicio" : ""
        } · cada 3 fallos restan 1</span>
        ${
          best === null
            ? ""
            : `<span class="card-history ${best >= 5 ? "passed" : ""}">
                ${plural(history.length, "intento", "intentos")} · mejor ${formatNote(best)}/10
              </span>`
        }
      </div>
      <div class="card-footer">
        <span class="badge ${inProgress ? "readonly" : "ok"}">${
          inProgress ? "A medias" : "Tipo test"
        }</span>
        <span class="card-cta">${inProgress ? "Continuar →" : "Empezar →"}</span>
      </div>
    </a>`;
}

/* --------------------------------------------------------------------------
   Vista del test
   -------------------------------------------------------------------------- */

/* Test completo de un parcial con varios ejercicios: reparte las preguntas entre los
   grupos (q.g) a partes iguales; el resto va a grupos elegidos al azar. */
function pickQuestions(test) {
  const mode = origin();
  if (!test.balanced) return shuffle(draw(test.questions, test.perExam, mode));
  const groups = new Map();
  for (const q of test.questions) {
    if (!groups.has(q.g)) groups.set(q.g, []);
    groups.get(q.g).push(q);
  }
  const keys = [...groups.keys()];
  const base = Math.floor(test.perExam / keys.length);
  const extra = new Set(shuffle(keys).slice(0, test.perExam - base * keys.length));
  const picked = keys.flatMap((key) =>
    draw(groups.get(key), base + (extra.has(key) ? 1 : 0), mode),
  );
  return shuffle(picked);
}

// De dónde salen las preguntas del test. Se recuerda para los siguientes.
const ORIGINS = [
  { id: "mix", label: "Mitad y mitad", hint: "Mitad sobre el enunciado y mitad sobre el código" },
  { id: "statement", label: "El enunciado", hint: "Solo preguntas sobre lo que piden los enunciados" },
  { id: "code", label: "El código", hint: "Solo preguntas sobre la implementación" },
];

function origin() {
  const saved = read("origin", "mix");
  return ORIGINS.some((o) => o.id === saved) ? saved : "mix";
}

// n preguntas de la lista según el origen; si faltan de un tipo, se completa con el otro
function draw(list, n, mode) {
  const statement = shuffle(list.filter((q) => q.s));
  const code = shuffle(list.filter((q) => !q.s));
  if (mode === "statement") return [...statement, ...code].slice(0, n);
  if (mode === "code") return [...code, ...statement].slice(0, n);
  const half = Math.random() < 0.5 ? Math.floor(n / 2) : Math.ceil(n / 2);
  return [...statement.slice(0, half), ...code, ...statement.slice(half)].slice(0, n);
}

function newSession(test) {
  const picked = pickQuestions(test);
  return {
    startedAt: new Date().toISOString(),
    items: picked.map((q) => ({ qid: q.id, order: shuffle(q.o.map((_, i) => i)) })),
    answers: {},
    finished: false,
  };
}

function validSession(test, session) {
  if (!session?.items?.length) return false;
  const ids = new Set(test.questions.map((q) => q.id));
  return session.items.every(
    (item) => ids.has(item.qid) && Array.isArray(item.order) && item.order.length >= 2
  );
}

export function openLabTest(id) {
  ctx.leaveCurrentView();
  const test = getTest(id);
  if (!test) {
    $("#view").innerHTML = `
      <div class="review"><a class="back-link" href="#/laboratorio">← Tests</a>
      <div class="empty-state review-empty">No existe ese test.</div></div>`;
    return;
  }
  let session = read(`${test.id}:current`, null);
  if (!validSession(test, session)) {
    const last = read(`${test.id}:last`, null);
    session = validSession(test, last) ? last : newSession(test);
    if (!session.finished) write(`${test.id}:current`, session);
  }
  current = { test, session };
  render();
}

function restart() {
  const { test } = current;
  current.session = newSession(test);
  write(`${test.id}:current`, current.session);
  render();
  window.scrollTo({ top: 0 });
}

function render() {
  const { test, session } = current;
  if (session.finished) renderResult();
  else renderQuiz();
  $("#topbar-right").innerHTML = "";
  document.title = `${test.title} · Examinador`;
}

function questionOf(qid) {
  return current.test.questions.find((q) => q.id === qid);
}

// Tarjeta de una pregunta durante el test: sin responder, botones; respondida, corregida.
function quizCard(item, index, total) {
  const question = questionOf(item.qid);
  const chosen = current.session.answers[item.qid];
  const answered = chosen !== undefined;
  const options = item.order
    .map((optIndex, pos) => {
      const tag = !answered
        ? ""
        : optIndex === 0
          ? '<span class="lab-tag ok">Correcta</span>'
          : optIndex === chosen
            ? '<span class="lab-tag bad">Tu respuesta</span>'
            : "";
      const inner = `<span class="review-letter">${LETTERS[pos]}</span>
        <span class="review-option-text">${esc(question.o[optIndex])}${tag}</span>`;
      if (!answered) {
        return `<button class="review-option" type="button" data-qid="${esc(item.qid)}"
          data-opt="${optIndex}">${inner}</button>`;
      }
      const status =
        optIndex === 0 ? (chosen === 0 ? "correct" : "missed") : optIndex === chosen ? "wrong" : "";
      return `<div class="review-option ${status}">${inner}</div>`;
    })
    .join("");
  let feedback = "";
  if (answered) {
    const ok = chosen === 0;
    const letter = LETTERS[item.order.indexOf(0)];
    feedback = `
      <div class="review-verdict ${ok ? "ok" : "bad"}" role="status">
        <strong>${ok ? "¡Correcto! · +1" : "Incorrecto"}</strong>
        ${ok ? "" : `<span>La respuesta correcta es la ${letter}): ${esc(question.o[0])}</span>`}
      </div>
      <div class="review-explanation"><h3>Por qué</h3>${explanationHtml(question.e)}${codeHtml(question.c, data.code)}${notesButton(question, index)}</div>`;
  }
  const state = answered ? `corrected ${chosen === 0 ? "ok" : "bad"}` : "";
  return `
    <article class="review-card lab-question ${state}" id="lab-q-${index + 1}">
      <p class="review-exam">Pregunta ${index + 1} de ${total}</p>
      <h2 class="review-question">${esc(question.q)}</h2>
      <div class="review-options">${options}</div>
      ${feedback}
    </article>`;
}

/* --------------------------------------------------------------------------
   Índice lateral: los números de las preguntas, para saltar de una a otra
   -------------------------------------------------------------------------- */

function railState(item) {
  const chosen = current.session.answers[item.qid];
  if (chosen === undefined) return ["blank", current.session.finished ? "en blanco" : "sin responder"];
  return chosen === 0 ? ["ok", "acertada"] : ["bad", "fallada"];
}

function railHtml() {
  const links = current.session.items
    .map((item, index) => {
      const [cls, text] = railState(item);
      return `<button type="button" class="lab-jump ${cls}" data-jump="${index + 1}"
        aria-label="Ir a la pregunta ${index + 1}, ${text}">${index + 1}</button>`;
    })
    .join("");
  return `<nav class="lab-rail" aria-label="Índice de preguntas"><div class="lab-rail-list">${links}</div></nav>`;
}

function updateRail(index) {
  const button = $(`.lab-rail [data-jump="${index + 1}"]`);
  if (!button) return;
  const [cls, text] = railState(current.session.items[index]);
  button.classList.remove("blank", "ok", "bad");
  button.classList.add(cls);
  button.setAttribute("aria-label", `Ir a la pregunta ${index + 1}, ${text}`);
}

function setupRail() {
  const rail = $(".lab-rail");
  const list = $(".lab-rail-list");
  if (!rail) return;
  rail.addEventListener("click", (event) => {
    const button = event.target.closest("[data-jump]");
    if (button) $(`#lab-q-${button.dataset.jump}`)?.scrollIntoView({ block: "start" });
  });
  // Marca la pregunta que se está leyendo y la mantiene a la vista en el índice
  let shown = null;
  let queued = false;
  const mark = () => {
    queued = false;
    const line = innerHeight * 0.4;
    let index = 0;
    $$(".lab-question").forEach((card, i) => {
      if (card.getBoundingClientRect().top <= line) index = i;
    });
    // Al llegar al final de la página, la última pregunta puede no alcanzar esa línea
    const { scrollHeight } = document.documentElement;
    if (scrollY > 0 && scrollY + innerHeight >= scrollHeight - 2) index = rail.querySelectorAll("[data-jump]").length - 1;
    if (index === shown) return;
    shown = index;
    $$("[data-jump]", rail).forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    const button = $$("[data-jump]", rail)[index];
    if (!button) return;
    list.scrollTo({
      top: button.offsetTop - (list.clientHeight - button.offsetHeight) / 2,
      left: button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2,
    });
  };
  const onScroll = () => {
    if (!rail.isConnected) {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    } else if (!queued) {
      queued = true;
      requestAnimationFrame(mark);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  mark();
}

function originPicker() {
  const mode = origin();
  const buttons = ORIGINS.map(
    (o) => `<button type="button" data-origin="${o.id}" title="${o.hint}"
      aria-pressed="${o.id === mode}">${o.label}</button>`,
  ).join("");
  return `<div class="lab-origin" role="group" aria-label="Sobre qué se pregunta">
      <span>Preguntas sobre</span>${buttons}</div>`;
}

function changeOrigin(id) {
  if (id === origin()) return;
  const apply = () => {
    write("origin", id);
    restart();
  };
  if (!Object.keys(current.session.answers).length) {
    apply();
    return;
  }
  ctx.showConfirm({
    title: "¿Cambiar de preguntas?",
    message: "Se descartan las respuestas de este intento y se eligen otras 30 preguntas.",
    confirmLabel: "Cambiar",
    onConfirm: apply,
  });
}

function renderQuiz() {
  const { test, session } = current;
  const answered = Object.keys(session.answers).length;
  const total = session.items.length;

  const cards = session.items.map((item, index) => quizCard(item, index, total)).join("");

  $("#view").innerHTML = `
    <div class="review lab-test">
      <div class="review-head">
        <a class="back-link" href="#/laboratorio">← Tests de laboratorio</a>
        <h1>${esc(test.title)}</h1>
        <p class="lab-rules">
          ${test.perExam} preguntas elegidas al azar de un banco de ${test.questions.length}${
            test.balanced ? ", con el mismo número de cada ejercicio" : ""
          }.
          Una sola respuesta correcta por pregunta. Acierto +1, en blanco 0 y
          <strong>cada 3 fallos restan 1</strong>. Al responder verás en el momento si has
          acertado, la respuesta correcta y por qué; la respuesta ya no se puede cambiar.
        </p>
        ${originPicker()}
      </div>
      <div class="lab-sticky">
        <div class="exam-progress-label">
          <span id="lab-count">${answered} de ${total} respondidas</span>
          <strong id="lab-pct">${Math.round((answered / total) * 100)}%</strong>
        </div>
        <div class="progress-track"><span id="lab-bar" style="width:${(answered / total) * 100}%"></span></div>
        ${railHtml()}
      </div>
      ${cards}
      <div class="review-actions lab-actions">
        <button class="btn ghost" type="button" id="lab-restart">Cambiar preguntas</button>
        <button class="btn primary" type="button" id="lab-finish">Terminar y corregir</button>
      </div>
      ${noteBubble()}
    </div>`;
  setupNoteBubble();
  setupRail();

  // Al responder, la pregunta queda fijada y se corrige en el momento.
  $(".lab-test").addEventListener("click", (event) => {
    const mode = event.target.closest("[data-origin]");
    if (mode) {
      changeOrigin(mode.dataset.origin);
      return;
    }
    const source = event.target.closest(".lab-source");
    if (source) {
      openSource(source, test, questionOf(session.items[Number(source.dataset.index)].qid));
      return;
    }
    const button = event.target.closest(".lab-question button.review-option");
    if (!button) return;
    const qid = button.dataset.qid;
    if (session.answers[qid] !== undefined) return;
    session.answers[qid] = Number(button.dataset.opt);
    write(`${test.id}:current`, session);
    const index = session.items.findIndex((item) => item.qid === qid);
    button.closest(".lab-question").outerHTML = quizCard(session.items[index], index, total);
    updateCounter();
    updateRail(index);
    updateNoteBubble(session.answers[qid] === 0);
  });

  $("#lab-finish").addEventListener("click", () => {
    const blank = total - Object.keys(session.answers).length;
    if (blank > 0) {
      ctx.showConfirm({
        title: "¿Corregir ya?",
        message: `Te ${blank === 1 ? "queda 1 pregunta" : `quedan ${blank} preguntas`} sin responder. Las que dejes en blanco no suman ni restan.`,
        confirmLabel: "Corregir",
        onConfirm: finish,
      });
    } else {
      finish();
    }
  });

  $("#lab-restart").addEventListener("click", () => {
    if (!Object.keys(session.answers).length) {
      restart();
      return;
    }
    ctx.showConfirm({
      title: "¿Cambiar de preguntas?",
      message: "Se descartan las respuestas de este intento y se eligen otras 30 preguntas.",
      confirmLabel: "Cambiar",
      onConfirm: restart,
    });
  });
}

function updateCounter() {
  const { session } = current;
  const answered = Object.keys(session.answers).length;
  const total = session.items.length;
  $("#lab-count").textContent = `${answered} de ${total} respondidas`;
  $("#lab-pct").textContent = `${Math.round((answered / total) * 100)}%`;
  $("#lab-bar").style.width = `${(answered / total) * 100}%`;
}

function finish() {
  const { test, session } = current;
  session.finished = true;
  session.finishedAt = new Date().toISOString();
  const result = grade(test, session);
  const history = labHistory(test.id);
  history.push({
    date: session.finishedAt,
    correct: result.correct,
    wrong: result.wrong,
    blank: result.blank,
    score: result.score,
    note: Number(result.note.toFixed(2)),
  });
  write(`${test.id}:history`, history.slice(-50));
  write(`${test.id}:last`, session);
  write(`${test.id}:current`, null);
  render();
  window.scrollTo({ top: 0 });
}

// Botón «Ver en los apuntes»: cada pregunta lleva en «a» la página y el apartado de los
// apuntes del laboratorio que la explica (lo calcula tools/lab_apuntes.py).
export function explanationHtml(text) {
  return String(text ?? "")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const match = line.match(/^(Por qué no las otras:|En el examen:)\s*(.*)$/);
      return match
        ? `<p><strong>${esc(match[1])}</strong> ${esc(match[2])}</p>`
        : `<p>${esc(line)}</p>`;
    })
    .join("");
}

// Las preguntas de enunciado llevan además «s»: el documento y la página que las responden.
function notesButton(question, index) {
  if (!ctx?.openNotes) return "";
  const button = (kind, text, title) => `<button class="btn ghost small review-temario lab-source"
      type="button" data-source="${kind}" data-index="${index}" title="${esc(title)}">${text}</button>`;
  const statement = question.s && data?.statements?.[question.s[0]];
  return `<div class="lab-sources">${
    statement ? button("statement", `Ver en el enunciado · p. ${question.s[1]}`, statement.title) : ""
  }${
    question.a && data?.notes ? button("notes", `Ver en los apuntes · p. ${question.a.p}`, question.a.t) : ""
  }</div>`;
}

function openSource(button, test, question) {
  const number = Number(button.dataset.index) + 1;
  openLabSource(button.dataset.source, question, `Pregunta ${number} · ${test.title}`);
}

// Abre los apuntes («notes») o el enunciado («statement») por la página de la pregunta
export function openLabSource(kind, question, sub) {
  if (kind === "notes") openNotes(question, sub);
  else openStatement(question, sub);
}

function openStatement(question, sub) {
  const [doc, page] = question.s;
  const deck = data.statements[doc];
  ctx.openNotes({
    decks: [deck, ...Object.values(data.statements).filter((other) => other !== deck)],
    suggestions: [{ deck: deck.id, page, title: deck.title }],
    title: "Enunciados del laboratorio de Sistemas Distribuidos",
    sub,
    questionText: question.q,
    hint: "La página sugerida es la que responde a esta pregunta. También puedes abrir los demás enunciados.",
  });
}

function openNotes(question, sub) {
  ctx.openNotes({
    decks: [data.notes],
    suggestions: [{ deck: data.notes.id, page: question.a.p, title: question.a.t }],
    title: "Apuntes del laboratorio de Sistemas Distribuidos",
    sub,
    questionText: question.q,
    hint: "El apartado sugerido es el que explica esta pregunta. Puedes pasar de página o elegir otro apartado de la lista.",
  });
}

function renderResult() {
  const { test, session } = current;
  const result = grade(test, session);
  const history = labHistory(test.id);
  const pct = Math.round(result.note * 10);
  const ring = result.note >= 6 ? "#15803d" : result.note >= 5 ? "#b45309" : "#dc2626";
  const label =
    result.note >= 9 ? "Excelente" : result.note >= 7 ? "Notable" : result.note >= 5 ? "Aprobado" : "Suspenso";
  const best = history.length ? Math.max(...history.map((h) => h.note)) : result.note;

  const cards = result.details
    .map((detail, index) => {
      const { item, question, chosen } = detail;
      const options = item.order
        .map((optIndex, pos) => {
          let status = "";
          if (optIndex === 0) status = chosen === 0 ? "correct" : "missed";
          else if (optIndex === chosen) status = "wrong";
          const tag =
            optIndex === 0
              ? '<span class="lab-tag ok">Correcta</span>'
              : optIndex === chosen
                ? '<span class="lab-tag bad">Tu respuesta</span>'
                : "";
          return `
            <div class="review-option ${status}">
              <span class="review-letter">${LETTERS[pos]}</span>
              <span class="review-option-text">${esc(question.o[optIndex])}${tag}</span>
            </div>`;
        })
        .join("");
      const verdict = detail.blank
        ? '<div class="review-verdict blank"><strong>En blanco</strong></div>'
        : detail.correct
          ? '<div class="review-verdict ok"><strong>Correcta · +1</strong></div>'
          : '<div class="review-verdict bad"><strong>Incorrecta</strong></div>';
      const state = detail.blank ? "blank" : detail.correct ? "ok" : "bad";
      return `
        <article class="review-card lab-question corrected ${state}" id="lab-q-${index + 1}">
          <p class="review-exam">Pregunta ${index + 1} de ${result.total}</p>
          <h2 class="review-question">${esc(question.q)}</h2>
          <div class="review-options">${options}</div>
          ${verdict}
          <div class="review-explanation"><h3>Explicación</h3>${explanationHtml(question.e)}${codeHtml(question.c, data.code)}${notesButton(question, index)}</div>
        </article>`;
    })
    .join("");

  const jump = result.details
    .map((detail, index) => {
      const cls = detail.blank ? "blank" : detail.correct ? "ok" : "bad";
      return `<a class="lab-jump ${cls}" href="#lab-q-${index + 1}" data-jump="${index + 1}"
        title="Pregunta ${index + 1}">${index + 1}</a>`;
    })
    .join("");

  $("#view").innerHTML = `
    <div class="review lab-test">
      <div class="review-head">
        <a class="back-link" href="#/laboratorio">← Tests de laboratorio</a>
        <h1>${esc(test.title)} · corrección</h1>
      </div>
      ${railHtml()}
      <section class="review-card lab-score">
        <div class="lab-score-top">
          <div class="score-ring" style="--pct:${pct};--ring-color:${ring}">
            <div class="score-ring-inner"><strong>${formatNote(result.note)}</strong><span>/ 10</span></div>
          </div>
          <div class="score-copy">
            <h3>${result.score} de ${result.total} puntos</h3>
            <p>
              ${result.correct} aciertos − ${result.penalty} por fallos
              (${plural(result.wrong, "fallo", "fallos")}, cada 3 restan 1)
              · ${history.length > 1 ? `mejor nota: ${formatNote(best)}` : "primer intento"}
            </p>
            <span class="score-label">${label}</span>
          </div>
        </div>
        <div class="stats-grid">
          <div class="stat ok"><strong>${result.correct}</strong><span>Aciertos</span></div>
          <div class="stat bad"><strong>${result.wrong}</strong><span>Fallos</span></div>
          <div class="stat"><strong>${result.blank}</strong><span>En blanco</span></div>
          <div class="stat warn"><strong>−${result.penalty}</strong><span>Penalización</span></div>
        </div>
        <nav class="lab-jumps" aria-label="Ir a una pregunta">${jump}</nav>
        <div class="review-actions">
          <a class="btn ghost" href="#/laboratorio">Volver a los tests</a>
          <button class="btn primary" type="button" id="lab-again">Nuevo intento</button>
        </div>
      </section>
      ${cards}
      <div class="review-actions lab-actions">
        <a class="btn ghost" href="#/laboratorio">Volver a los tests</a>
        <button class="btn primary" type="button" id="lab-again-bottom">Nuevo intento</button>
      </div>
    </div>`;

  setupRail();
  $$("#lab-again, #lab-again-bottom").forEach((button) => button.addEventListener("click", restart));
  $$(".lab-source").forEach((button) =>
    button.addEventListener("click", () =>
      openSource(button, test, result.details[Number(button.dataset.index)].question),
    ),
  );
  $$(".lab-jumps .lab-jump").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault(); // el hash cambiaría de vista: se desplaza sin tocarlo
      $(`#lab-q-${link.dataset.jump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    })
  );
}
