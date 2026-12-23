/* Tarjetas de una en una, en tandas de 10. Hay dos barajas (DECKS), cada una con su progreso:
 *
 * - theory: preguntas teóricas de la Prueba 2, sin problemas ni comunicación indirecta (la
 *   selección se hace en tools/build_teoria.py). Solo salen preguntas de examen, salvo que se
 *   marque la casilla de las redactadas, que van detrás.
 * - lab: parcial 2 del laboratorio, con el banco de sus tests (data/lab_tests.json). Se puede
 *   elegir si salen las del enunciado, las del código o todas.
 *
 * La primera opción de cada pregunta es la correcta; aquí se barajan. Al responder se dice en el
 * momento si está bien y por qué, y al acabar la tanda, la puntuación. Las acertadas no vuelven
 * hasta que no quedan ni sin ver ni falladas.
 */

import { codeHtml } from "./code.js";
import { explanationHtml, labCode, labTests, openLabSource } from "./lab-tests.js";

const ROUND = 10;
const LETTERS = ["a", "b", "c", "d"];
// «Ninguna de las anteriores» y similares van siempre al final
const LAST = /(otras|anteriores) respuestas|^(el resto de|ningun[oa] de|en ningun|en las dos|ambos)/i;
const LAST_SHORT = /^(tod[oa]s (los|las|son|est)|ningun[oa] (de|es|respuesta)|ambos |no hay relación)/i;

let deck = null; // baraja abierta (DECKS)
let data = null; // { topics, questions } de esa baraja
let ctx = null; // { openPage(page) }
let root = null;
let saved = null; // { own: incluir las redactadas, from: origen de las de laboratorio, last: {id: 1|0}, lap: {id: 1 si ya se acertó en esta vuelta}, seen: {id: tanda en que salió}, turn: nº de tanda, rounds: [{date, ok, total, topic}], current }

const $ = (selector) => root.querySelector(selector);
const esc = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const sourceButton = (kind, id, text) =>
  `<button type="button" class="btn ghost small" data-source="${kind}" data-id="${esc(id)}">${text}</button>`;

const DECKS = {
  theory: {
    hash: "#/teoria",
    key: "examinador:v1:teoria",
    title: "Preguntas teóricas",
    badge: "Prueba 2",
    back: ["#/", "Exámenes"],
    all: "Todos los temas",
    blurb: "Preguntas de todos los exámenes, en tandas de 10 tarjetas, con la explicación al momento. Sin problemas ni comunicación indirecta.",
    lead: `Prueba 2 de Sistemas Distribuidos. ${ROUND} tarjetas por tanda: respondes, ves si has
      acertado y por qué, y pasas a la siguiente. Las preguntas salen de todos los exámenes publicados. No hay problemas de cálculo ni con figuras, y no entra
      comunicación indirecta (tema 4).`,
    async load() {
      const response = await fetch("data/teoria_p2.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    },
    // Las de examen llevan «x»; las redactadas a partir de los apuntes solo salen si se piden
    included: (q) => Boolean(q.x) || saved.own,
    explain: (q) => `<p>${esc(q.e)}</p>`,
    sources: (q) => (q.p ? sourceButton("notes", q.id, `Ver en los apuntes · p. ${q.p}`) : ""),
    open: (kind, q) => ctx.openPage(q.p),
  },
  lab: {
    hash: "#/tarjetas-laboratorio",
    key: "examinador:v1:tarjetas-lab-p2",
    title: "Tarjetas de laboratorio",
    badge: "Parcial 2",
    back: ["#/laboratorio", "Laboratorio y casos"],
    all: "Todos los ejercicios",
    blurb: "Ejercicios 3 a 6 de Spotifice, en tandas de 10 tarjetas, con la explicación y el código al momento.",
    lead: `Parcial 2 del laboratorio: ejercicios 3 a 6 de Spotifice. ${ROUND} tarjetas por tanda: respondes, ves si has
      acertado y por qué, con el código que lo demuestra, y pasas a la siguiente. Son las mismas preguntas que las de los
      tests del parcial 2: no son de examen, están redactadas a partir de los enunciados y del código.`,
    async load() {
      const test = labTests().find((item) => item.id === "lab-p2");
      if (!test) throw new Error("Faltan los tests de laboratorio");
      return {
        topics: LAB_TOPICS,
        questions: test.questions.map((q) => ({ ...q, t: q.g, x: q.s ? "Sobre el enunciado" : "Sobre el código" })),
      };
    },
    included: (q) => saved.from === "all" || (saved.from === "statement") === Boolean(q.s),
    explain: (q) => explanationHtml(q.e) + codeHtml(q.c, labCode()),
    sources: (q) =>
      (q.s ? sourceButton("statement", q.id, `Ver en el enunciado · p. ${q.s[1]}`) : "") +
      (q.a ? sourceButton("notes", q.id, `Ver en los apuntes · p. ${q.a.p}`) : ""),
    open: (kind, q) => openLabSource(kind, q, `Tarjetas del parcial 2 · ${topicName(q.t)}`),
  },
};
const LAB_TOPICS = [
  { id: "3", title: "Ejercicio 3 · Autenticación y sesiones" },
  { id: "4", title: "Ejercicio 4 · Caducidad de sesiones" },
  { id: "5", title: "Ejercicio 5 · Búsqueda con IceStorm" },
  { id: "6", title: "Ejercicio 6 · Servicio de directorio" },
];
const LAB_ORIGINS = [
  ["all", "Todas"],
  ["statement", "El enunciado"],
  ["code", "El código"],
];

function load(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key)) || {};
    // Quien ya tenía progreso empieza la vuelta con sus acertadas hechas
    const lap = stored.lap || Object.fromEntries(Object.entries(stored.last || {}).filter(([, ok]) => ok === 1));
    return { lap, own: Boolean(stored.own), from: stored.from || "all", last: stored.last || {}, seen: stored.seen || {}, turn: stored.turn || 0, rounds: stored.rounds || [], current: stored.current || null };
  } catch {
    return { lap: {}, own: false, from: "all", last: {}, seen: {}, turn: 0, rounds: [], current: null };
  }
}

function save() {
  try {
    localStorage.setItem(deck.key, JSON.stringify(saved));
  } catch {
    /* sin almacenamiento el test sigue funcionando, pero no recuerda nada */
  }
}

/* Banner de la pestaña «Sistemas Distribuidos» (theory) o «Laboratorio y casos» (lab) */
export function renderCardsBanner(id) {
  const { hash, key, title, badge, blurb } = DECKS[id];
  const { rounds, current } = load(key);
  const last = rounds.at(-1);
  const note = current
    ? "Tienes una tanda a medias."
    : last
      ? `Última tanda: ${last.ok} de ${last.total}.`
      : "";
  return `
    <a class="th-banner th-${id}" href="${hash}">
      <span class="th-banner-cards" aria-hidden="true"><i></i><i></i><i>?</i></span>
      <span class="th-banner-text">
        <strong>${title} · ${badge}</strong>
        <span>${blurb} ${note}</span>
      </span>
      <span class="btn primary">${current ? "Continuar" : "Empezar"}</span>
    </a>`;
}

export async function openCards(id, view, context) {
  const opening = DECKS[id];
  deck = opening;
  root = view;
  ctx = context;
  document.title = `${deck.title} · Examinador`;
  if (!deck.data) {
    try {
      opening.data = await opening.load();
    } catch (error) {
      console.error(error);
      if (deck === opening && isOpen()) root.innerHTML = `<div class="empty-state th"><strong>No se pudieron cargar las preguntas.</strong><br />Comprueba la conexión y recarga la página.</div>`;
      return;
    }
    if (deck !== opening || !isOpen()) return;
  }
  data = deck.data;
  saved = load(deck.key);
  const { current } = saved;
  const valid = current?.items?.length && current.items.every((item) => question(item.id));
  if (valid) showCard();
  else showStart();
}

const isOpen = () => Boolean(deck) && location.hash.startsWith(deck.hash);
const question = (id) => data.questions.find((q) => q.id === id);
const topicName = (id) => data.topics.find((t) => t.id === id)?.title || deck.all;
const isExtra = (id) => Boolean(data.topics.find((t) => t.id === id)?.extra);
const inTopic = (topic) =>
  data.questions.filter((q) => deck.included(q) && (topic === "all" ? !isExtra(q.t) : q.t === topic));

/* Cuántas se han respondido alguna vez, del total que puede salir */
function totals() {
  const list = data.questions.filter(deck.included);
  const ok = list.filter((q) => saved.last[q.id] === 1).length;
  const bad = list.filter((q) => saved.last[q.id] === 0).length;
  const pct = (n) => (n / list.length) * 100;
  return `<section class="th-total">
      <p><strong>${ok + bad}</strong> de ${list.length} preguntas respondidas</p>
      <div class="th-total-bar" aria-hidden="true"><i class="ok" style="width:${pct(ok)}%"></i><i class="bad" style="width:${pct(bad)}%"></i></div>
      <p class="th-total-note">${ok} ${ok === 1 ? "acertada" : "acertadas"} · ${bad} ${bad === 1 ? "fallada" : "falladas"} · ${list.length - ok - bad} sin ver</p>
      ${ok || bad ? `<div class="th-total-links">
        ${ok ? `<button type="button" class="btn ghost small" data-list="1">Ver ${ok === 1 ? "la acertada" : `las ${ok} acertadas`}</button>` : ""}
        ${bad ? `<button type="button" class="btn ghost small" data-list="0">Ver ${bad === 1 ? "la fallada" : `las ${bad} falladas`}</button>` : ""}
      </div>` : ""}
    </section>`;
}

function wireTotals() {
  root.querySelectorAll("[data-list]").forEach((button) =>
    button.addEventListener("click", () => showList(Number(button.dataset.list))),
  );
}

/* Botones que abren los apuntes o el enunciado por la página de la pregunta */
function wireSources(parent) {
  parent.querySelectorAll("[data-source]").forEach((button) =>
    button.addEventListener("click", () => deck.open(button.dataset.source, question(button.dataset.id))),
  );
}

/* Lista de todas las acertadas (1) o falladas (0) según la última respuesta, por temas */
function showList(state) {
  const list = data.questions.filter((q) => deck.included(q) && saved.last[q.id] === state);
  const groups = data.topics
    .map((topic) => [topic, list.filter((q) => q.t === topic.id)])
    .filter(([, mine]) => mine.length);
  root.innerHTML = `
    <div class="th ${deck === DECKS.lab ? "th-lab" : ""}">
      <button type="button" class="back-link th-quit">← ${deck === DECKS.lab ? "Ejercicios" : "Temas"}</button>
      <h1 tabindex="-1">${state ? "Acertadas" : "Falladas"} (${list.length})</h1>
      <p class="th-lead">Según la última vez que respondiste a cada una. Pulsa una pregunta para ver la respuesta correcta y por qué.</p>
      ${groups
        .map(([topic, mine]) => `<section class="th-list"><h2>${esc(topic.title)} <small>${mine.length}</small></h2>${mine
          .map((q) => `<details class="${state ? "ok" : "bad"}" data-id="${esc(q.id)}"><summary>${esc(q.q)}</summary></details>`)
          .join("")}</section>`)
        .join("")}
    </div>`;
  $(".th-quit").addEventListener("click", showStart);
  // La explicación se pinta al abrir cada una: pueden ser cientos, con su código
  root.querySelectorAll("details").forEach((details) =>
    details.addEventListener("toggle", () => {
      const q = question(details.dataset.id);
      details.insertAdjacentHTML("beforeend", `<div>
          <p class="ok"><b>Correcta</b> ${esc(q.o[0])}</p>
          ${deck.explain(q)}
          ${q.x ? `<p class="th-list-exam">${esc(q.x)}</p>` : ""}
          <div class="th-sources">${deck.sources(q)}</div>
        </div>`);
      wireSources(details);
    }, { once: true }),
  );
  $("h1").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

/* ------------------------------------------------------------------ Inicio */

function showStart() {
  const topics = [{ id: "all", title: deck.all }, ...data.topics];
  const chips = topics
    .map((topic) => {
      const list = inTopic(topic.id);
      const left = pendingIn(topic.id).length;
      const known = list.filter((q) => saved.last[q.id] === 1).length;
      return `<button type="button" class="th-topic ${topic.id === "all" ? "all" : isExtra(topic.id) ? "extra" : ""}" data-topic="${topic.id}">
          <strong>${esc(topic.title)}</strong>
          ${isExtra(topic.id) ? "<span>Transacciones, fiabilidad y otros. No entra en «Todos los temas».</span>" : ""}
          <span>${known} de ${list.length} acertadas${left && left < list.length ? ` · ${left === 1 ? "queda 1" : `quedan ${left}`}` : ""}</span>
          <i style="--done:${(known / list.length) * 100}%"></i>
        </button>`;
    })
    .join("");
  const pending = saved.current;
  const done = pending ? pending.items.filter((item) => item.next).length : 0;
  const rounds = saved.rounds.slice(-12);
  const history = rounds.length
    ? `<div class="th-history"><h2>Tus últimas tandas</h2><ol>${rounds
        .map((r) => `<li class="${r.ok / r.total >= 0.5 ? "ok" : "bad"}" title="${esc(topicName(r.topic))}">${r.ok}<small>/${r.total}</small></li>`)
        .join("")}</ol></div>`
    : "";
  root.innerHTML = `
    <div class="th ${deck === DECKS.lab ? "th-lab" : ""}">
      <a class="back-link" href="${deck.back[0]}" data-back>← ${deck.back[1]}</a>
      <h1>${deck.title}</h1>
      <p class="th-lead">${deck.lead}</p>
      ${totals()}
      ${pending ? `<p class="th-resume"><button type="button" class="btn primary">Continuar la tanda, pregunta ${done + 1} de ${pending.items.length}</button></p>` : ""}
      <div class="th-topics">${chips}</div>
      ${deck === DECKS.lab
        ? `<div class="lab-origin" role="group" aria-label="De dónde salen las preguntas"><span>Preguntas sobre</span>${LAB_ORIGINS
            .map(([id, label]) => `<button type="button" data-from="${id}" aria-pressed="${saved.from === id}">${label}</button>`)
            .join("")}</div>`
        : `<label class="th-own"><input type="checkbox" ${saved.own ? "checked" : ""} /> <span>Incluir también ${data.questions.filter((q) => !q.x).length} preguntas que no son de examen, redactadas a partir de los apuntes</span></label>`}
      ${history}
    </div>`;
  wireTotals();
  root.querySelectorAll("[data-from]").forEach((button) =>
    button.addEventListener("click", () => {
      saved.from = button.dataset.from;
      save();
      showStart();
      $(`[data-from="${saved.from}"]`).focus();
    }),
  );
  $(".th-own input")?.addEventListener("change", (event) => {
    saved.own = event.target.checked;
    save();
    showStart();
    $(".th-own input").focus();
  });
  $(".th-resume button")?.addEventListener("click", showCard);
  root.querySelectorAll("[data-topic]").forEach((button) =>
    button.addEventListener("click", () => startRound(button.dataset.topic)),
  );
}

/* ------------------------------------------------------------------- Tanda */

/* Pendientes: las que no se han visto y las que se fallaron, mezcladas al azar. Las acertadas no
 * vuelven hasta que no queda ninguna pendiente; entonces empieza otra vuelta con todas. Si quedan
 * menos de 10, la tanda es más corta. Lo que salió en las dos últimas tandas va detrás, para no
 * repetir en tandas seguidas, y las redactadas, detrás de las de examen. */
const pendingIn = (topic) => inTopic(topic).filter((q) => !saved.lap[q.id]);

function draw(topic) {
  if (!pendingIn(topic).length) inTopic(topic).forEach((q) => delete saved.lap[q.id]);
  const recent = (q) => saved.seen[q.id] > 0 && saved.seen[q.id] >= saved.turn - 1;
  const rank = (q) => (recent(q) ? 2 : 0) + (q.x ? 0 : 1);
  return shuffle(shuffle(pendingIn(topic)).sort((a, b) => rank(a) - rank(b)).slice(0, ROUND)); // sort es estable
}

function startRound(topic, questions = draw(topic)) {
  saved.turn += 1;
  saved.current = {
    topic,
    items: questions.map((q) => {
      const order = shuffle(q.o.map((_, i) => i));
      const last = order.filter((i) => LAST.test(q.o[i]) || (q.o[i].length < 45 && LAST_SHORT.test(q.o[i])));
      return { id: q.id, order: [...order.filter((i) => !last.includes(i)), ...last], pick: null, known: saved.last[q.id] === 1 };
    }),
  };
  save();
  showCard();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showCard() {
  const { items, topic } = saved.current;
  const index = items.findIndex((item) => item.pick === null || !item.next);
  if (index < 0) {
    showResult();
    return;
  }
  const item = items[index];
  const q = question(item.id);
  const left = items.length - index - 1;
  root.innerHTML = `
    <div class="th ${deck === DECKS.lab ? "th-lab" : ""}">
      <div class="th-top">
        <button type="button" class="back-link th-quit">← ${deck === DECKS.lab ? "Ejercicios" : "Temas"}</button>
        <span>${esc(topicName(topic))}</span>
      </div>
      <ol class="th-dots" aria-label="Progreso de la tanda">${dots(index)}</ol>
      <div class="th-deck" data-left="${Math.min(left, 2)}">
        <article class="th-card" aria-labelledby="th-q">
          <p class="th-tag"><b>${index + 1} de ${items.length}</b>${esc(topicName(q.t))}${q.x ? ` · ${esc(q.x)}` : ""}</p>
          ${item.known ? `<p class="th-known"><span aria-hidden="true">✓</span> Repetida: la última vez la acertaste</p>` : ""}
          <h1 id="th-q" tabindex="-1">${esc(q.q)}</h1>
          <div class="th-options">${item.order
            .map((opt, pos) => `<button type="button" class="th-option" data-opt="${opt}">
                <b>${LETTERS[pos]}</b><span>${esc(q.o[opt])}</span></button>`)
            .join("")}</div>
          <div class="th-feedback" role="status"></div>
        </article>
      </div>
    </div>`;
  $(".th-quit").addEventListener("click", showStart);
  $("#th-q").focus({ preventScroll: true });
  $(".th-options").addEventListener("click", (event) => {
    const button = event.target.closest(".th-option");
    if (button && item.pick === null) answer(item, q, index, Number(button.dataset.opt));
  });
  if (item.pick !== null) reveal(item, q, index); // se recargó con la respuesta a la vista
}

function dots(index) {
  return saved.current.items
    .map((item, i) => {
      const state = item.pick === null ? "" : item.pick === 0 ? "ok" : "bad";
      const text = state === "ok" ? "acertada" : state === "bad" ? "fallada" : "pendiente";
      return `<li class="${state} ${i === index ? "now" : ""}"><span class="th-sr">Pregunta ${i + 1}, ${text}</span></li>`;
    })
    .join("");
}

function answer(item, q, index, opt) {
  item.pick = opt;
  saved.last[q.id] = opt === 0 ? 1 : 0;
  saved.seen[q.id] = saved.turn;
  if (opt === 0) saved.lap[q.id] = 1;
  else delete saved.lap[q.id];
  save();
  reveal(item, q, index);
}

function reveal(item, q, index) {
  const ok = item.pick === 0;
  root.querySelectorAll(".th-option").forEach((button) => {
    const opt = Number(button.dataset.opt);
    button.disabled = true;
    if (opt === 0) button.classList.add("ok");
    else if (opt === item.pick) button.classList.add("bad");
  });
  $(".th-dots").innerHTML = dots(index);
  $(".th-card").classList.add(ok ? "is-ok" : "is-bad");
  const final = index + 1 === saved.current.items.length;
  $(".th-feedback").innerHTML = `
    <p class="th-verdict">${ok ? "¡Correcto!" : `Incorrecto. La correcta es la ${LETTERS[item.order.indexOf(0)]}.`}</p>
    ${deck.explain(q)}
    <div class="th-actions">
      ${deck.sources(q)}
      <button type="button" class="btn primary th-next">${final ? "Ver puntuación" : "Siguiente"}</button>
    </div>`;
  wireSources(root);
  $(".th-next").addEventListener("click", () => next(item));
  $(".th-next").focus({ preventScroll: true });
  $(".th-next").scrollIntoView({ block: "nearest" });
}

function next(item) {
  if (item.next) return; // doble clic durante la animación
  item.next = true;
  save();
  const go = () => {
    if (!isOpen()) return;
    showCard();
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) go();
  else {
    $(".th-card").classList.add("leave");
    setTimeout(go, 240);
  }
}

/* -------------------------------------------------------------- Puntuación */

function showResult() {
  const { items, topic } = saved.current;
  const ok = items.filter((item) => item.pick === 0).length;
  const total = items.length;
  const wrong = items.filter((item) => item.pick !== 0).map((item) => [item, question(item.id)]);
  saved.rounds = [...saved.rounds, { date: new Date().toISOString(), ok, total, topic }].slice(-60);
  saved.current = null;
  save();
  const pct = ok / total;
  const text = pct === 1 ? "Pleno. Esto lo tienes." : pct >= 0.8 ? "Muy bien." : pct >= 0.5 ? "Aprobado. Repasa las falladas." : "Toca repasar antes de la siguiente tanda.";
  root.innerHTML = `
    <div class="th ${deck === DECKS.lab ? "th-lab" : ""}">
      <section class="th-result ${pct >= 0.5 ? "ok" : "bad"}">
        <p class="th-score"><strong>${ok}</strong><span>de ${total}</span></p>
        <h1 tabindex="-1">${text}</h1>
        <p>${esc(topicName(topic))} · ${ok} ${ok === 1 ? "acierto" : "aciertos"} y ${wrong.length} ${wrong.length === 1 ? "fallo" : "fallos"}</p>
        ${pendingIn(topic).length ? "" : `<p><strong>No te queda ninguna pendiente.</strong> La próxima tanda empieza otra vuelta con todas, al azar.</p>`}
        <div class="th-actions">
          <button type="button" class="btn primary" data-do="again">${pendingIn(topic).length ? "Otra tanda" : "Empezar otra vuelta"}</button>
          ${wrong.length ? `<button type="button" class="btn ghost" data-do="wrong">Repetir ${wrong.length === 1 ? "la fallada" : `las ${wrong.length} falladas`}</button>` : ""}
          <button type="button" class="btn ghost" data-do="topics">${deck === DECKS.lab ? "Cambiar de ejercicio" : "Cambiar de tema"}</button>
        </div>
      </section>
      ${totals()}
      ${wrong.length ? `<section class="th-review"><h2>Para repasar</h2>${wrong
        .map(([item, q]) => `<article>
            <h3>${esc(q.q)}</h3>
            <p class="bad"><b>Tu respuesta</b> ${esc(q.o[item.pick])}</p>
            <p class="ok"><b>Correcta</b> ${esc(q.o[0])}</p>
            ${deck.explain(q)}
            <div class="th-sources">${deck.sources(q)}</div>
          </article>`)
        .join("")}</section>` : ""}
    </div>`;
  $("h1").focus({ preventScroll: true });
  wireTotals();
  $('[data-do="again"]').addEventListener("click", () => startRound(topic));
  $('[data-do="wrong"]')?.addEventListener("click", () => startRound(topic, shuffle(wrong.map(([, q]) => q))));
  $('[data-do="topics"]').addEventListener("click", showStart);
  wireSources(root);
}

/* Teclado: a-d o 1-4 para responder. Intro pulsa «Siguiente», que recibe el foco. */
document.addEventListener("keydown", (event) => {
  if (!isOpen() || event.ctrlKey || event.metaKey || event.altKey || document.querySelector(".modal-backdrop")) return;
  const key = event.key.toLowerCase();
  const pos = LETTERS.includes(key) ? LETTERS.indexOf(key) : Number(key) - 1;
  const button = document.querySelectorAll(".th-option")[pos];
  if (button && !button.disabled) button.click();
});
