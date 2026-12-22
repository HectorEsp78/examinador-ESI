/* Tests tipo test de 30 preguntas: Laboratorio (parciales 1 y 2) y Problemas y Casos.
 *
 * Cada test toma 30 preguntas al azar de un banco más grande y baraja sus opciones.
 * En data/lab_tests.json la primera opción de cada pregunta es la correcta; aquí
 * nunca se muestra en ese orden. Corrección: acierto +1, cada 3 fallos -1, en blanco 0.
 * El intento en curso y el historial se guardan en localStorage.
 */

const PREFIX = "examinador:v1:lab:";
const LETTERS = ["a", "b", "c", "d", "e", "f"];
const SECTION_META = {
  Laboratorio: {
    color: "#0f766e",
    blurb:
      "Proyecto Spotifice: el parcial 1 cubre los ejercicios 1 y 2, y el parcial 2 los ejercicios 3 a 6. Cada parcial tiene el test completo y un test por cada ejercicio, con un banco de 100 preguntas por ejercicio.",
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
  if (!test.balanced) return shuffle(test.questions).slice(0, test.perExam);
  const groups = new Map();
  for (const q of test.questions) {
    if (!groups.has(q.g)) groups.set(q.g, []);
    groups.get(q.g).push(q);
  }
  const keys = [...groups.keys()];
  const base = Math.floor(test.perExam / keys.length);
  const extra = new Set(shuffle(keys).slice(0, test.perExam - base * keys.length));
  const picked = keys.flatMap((key) =>
    shuffle(groups.get(key)).slice(0, base + (extra.has(key) ? 1 : 0)),
  );
  return shuffle(picked);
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
      <div class="review-explanation"><h3>Por qué</h3>${explanationHtml(question.e)}${notesButton(question, index)}</div>`;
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
      </div>
      <div class="lab-sticky">
        <div class="exam-progress-label">
          <span id="lab-count">${answered} de ${total} respondidas</span>
          <strong id="lab-pct">${Math.round((answered / total) * 100)}%</strong>
        </div>
        <div class="progress-track"><span id="lab-bar" style="width:${(answered / total) * 100}%"></span></div>
      </div>
      ${cards}
      <div class="review-actions lab-actions">
        <button class="btn ghost" type="button" id="lab-restart">Cambiar preguntas</button>
        <button class="btn primary" type="button" id="lab-finish">Terminar y corregir</button>
      </div>
    </div>`;

  // Al responder, la pregunta queda fijada y se corrige en el momento.
  $(".lab-test").addEventListener("click", (event) => {
    const notes = event.target.closest(".lab-notes");
    if (notes) {
      const item = session.items[Number(notes.dataset.index)];
      openNotes(test, questionOf(item.qid), Number(notes.dataset.index) + 1);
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
function explanationHtml(text) {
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

function notesButton(question, index) {
  if (!question.a || !data?.notes || !ctx?.openNotes) return "";
  return `<button class="btn ghost small review-temario lab-notes" type="button"
      data-index="${index}" title="${esc(question.a.t)}">
      Ver en los apuntes · p. ${question.a.p}
    </button>`;
}

function openNotes(test, question, number) {
  ctx.openNotes({
    decks: [data.notes],
    suggestions: [{ deck: data.notes.id, page: question.a.p, title: question.a.t }],
    title: "Apuntes del laboratorio de Sistemas Distribuidos",
    sub: `Pregunta ${number} · ${test.title}`,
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
          <div class="review-explanation"><h3>Explicación</h3>${explanationHtml(question.e)}${notesButton(question, index)}</div>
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

  $$("#lab-again, #lab-again-bottom").forEach((button) => button.addEventListener("click", restart));
  $$(".lab-notes").forEach((button) =>
    button.addEventListener("click", () => {
      const detail = result.details[Number(button.dataset.index)];
      openNotes(test, detail.question, Number(button.dataset.index) + 1);
    })
  );
  $$(".lab-jump").forEach((link) =>
    link.addEventListener("click", (event) => {
      event.preventDefault(); // el hash cambiaría de vista: se desplaza sin tocarlo
      $(`#lab-q-${link.dataset.jump}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    })
  );
}
