/* Simulador de los ejercicios de laboratorio: pantalla.
 * Los modelos están en js/sim: cada acción produce pasos y cada paso guarda el estado
 * completo, así que avanzar, retroceder o saltar es solo pintar otro paso.
 */
import { snippetHtml } from "./code.js";
import { createLayout, splitter } from "./sim-layout.js";
import { INTERFACES, dock } from "./sim/interfaz.js";

const EXERCISES = [
  ["e0", "Base", "Proyecto base"],
  ["e1", "1", "Control de la reproducción"],
  ["e2", "2", "Listas de reproducción"],
  ["e3", "3", "Autenticación y sesiones"],
  ["e4", "4", "Caducidad de sesiones"],
  ["e5", "5", "Búsqueda con IceStorm"],
  ["e6", "6", "Directorio y descubrimiento"],
  ["e7", "IceGrid", "Despliegue con IceGrid"],
];
const SPEEDS = [0.5, 1, 2, 4];
const KIND = {
  do: ["Dentro del objeto", "do"],
  call: ["Invocación", "call"],
  cmd: ["Mensaje interno", "cmd"],
  return: ["Respuesta", "return"],
  throw: ["Excepción", "throw"],
  fail: ["Falla", "throw"],
};
const ICONS = {
  control: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
  render: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="m10 8.5 5 2.5-5 2.5zM8 20h8"/>',
  player: '<path d="M4 10v4h4l5 4V6l-5 4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>',
  provider: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 7h.01M7 17h.01"/>',
  files: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  session: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8-8M16 6l3 3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  storm: '<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',
  listener: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  directory: '<path d="M5 3h14v18H5zM9 3v18M12 8h4M12 12h4"/>',
  registry: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  node: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M12 17h.01"/>',
};

const esc = (value) =>
  String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><path class="slash" d="M4 20 20 4"/></svg>';

let sim = null; // simulador abierto
let codeCache = null;
let pane = "app"; // pestaña del menú: se conserva al cambiar de ejercicio
let autoAudio = true;
let faded = false; // mensajes atenuados para ver lo que tapan
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function closeSimulator() {
  if (!sim) return;
  clearTimeout(sim.timer);
  sim.observer?.disconnect();
  sim.layout?.destroy();
  document.removeEventListener("keydown", onKey);
  document.body.classList.remove("sim-open");
  sim = null;
}

export async function openSimulator(root, id) {
  const chosen = EXERCISES.find(([key]) => key === id) ? id : "e1";
  const token = { root, id: chosen };
  sim = token;
  root.innerHTML = '<p class="sim-loading">Cargando el simulador…</p>';
  try {
    const [module, code] = await Promise.all([
      import(`./sim/${chosen}.js`),
      codeCache || fetch("data/sim_code.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ]);
    codeCache = code;
    if (sim !== token) return; // se ha cambiado de vista mientras cargaba
    start(module.default);
  } catch (error) {
    console.error(error);
    if (sim === token) root.innerHTML = '<div class="empty-state"><strong>No se pudo cargar el simulador.</strong><br />Recarga la página para volver a intentarlo.</div>';
  }
}

/* ---------- Montaje ---------- */

const $ = (selector) => sim.root.querySelector(selector);

function start(ex) {
  Object.assign(sim, {
    ex,
    actions: Object.fromEntries(ex.actions.map((a) => [a.id, a])),
    code: codeCache[ex.id] || {},
    speed: 1,
    playing: false,
    pos: -1,
    ui: INTERFACES[ex.id],
    picks: {},
    drawn: {},
  });
  document.title = `Simulador · ${ex.title}`;
  document.body.classList.add("sim-open");
  const groups = [...new Set(ex.actions.map((a) => a.group))];
  const combos = ex.situations.length * ex.actions.length;
  sim.root.innerHTML = `
  <section class="sim" aria-labelledby="sim-title">
    <header class="sim-head">
      <h1 id="sim-title">${ex.num.length > 2 ? "" : `Ejercicio ${esc(ex.num)}: `}${esc(ex.title)}</h1>
      <button type="button" class="sim-reset" id="sim-reset" hidden title="Vuelve a los tamaños y posiciones originales">Restablecer la vista</button>
      <nav class="sim-tabs" aria-label="Ejercicios">
        ${EXERCISES.map(([id, num, title]) => `<a href="#/simulador/${id}" title="${esc(title)}" ${id === ex.id ? 'class="active" aria-current="page"' : ""}>${num.length > 2 ? num : `Ej. ${num}`}</a>`).join("")}
      </nav>
    </header>
    <div class="sim-grid">
      <aside class="sim-menu" aria-label="Qué ejecutar">
        <div class="sim-switch" role="tablist">
          <button type="button" role="tab" data-pane="app" title="Usa la aplicación tú">Interfaz</button>
          <button type="button" role="tab" data-pane="cases" title="Ejecuciones completas que se reproducen solas">Demos</button>
          <button type="button" role="tab" data-pane="free" title="Todas las operaciones y averías">A mano</button>
          <button type="button" role="tab" data-pane="all" title="Tabla con todas las combinaciones">Todo</button>
        </div>
        <div class="sim-app" data-body="app">
          <div class="app-top"></div>
          <div class="app-body"></div>
          <div class="app-extra">
            <details><summary>Provocar una avería</summary><div class="sim-group env">${ex.actions.filter((a) => a.env).map((a) => `<button type="button" data-act="${a.id}">${esc(a.label)}</button>`).join("")}</div></details>
          </div>
          <div class="app-toast" role="status"></div>
          <div class="app-dock"></div>
        </div>
        <div class="sim-pane" data-body="cases" hidden>
          ${ex.cases.map((c, i) => `<button type="button" class="sim-case" data-case="${i}"><strong>${esc(c.t)}</strong><span>${esc(c.d)}</span></button>`).join("")}
        </div>
        <div class="sim-pane" data-body="free" hidden>
          <label class="sim-field">Partir de
            <select id="sim-from">${ex.situations.map((s, i) => `<option value="${i}">${esc(s.label)}</option>`).join("")}</select>
          </label>
          ${groups.map((g) => `<fieldset class="sim-group${g === "Averías" ? " env" : ""}"><legend>${esc(g)}</legend>${ex.actions.filter((a) => a.group === g).map((a) => `<button type="button" data-act="${a.id}">${esc(a.label)}</button>`).join("")}</fieldset>`).join("")}
        </div>
        <div class="sim-pane" data-body="all" hidden>
          <p>Cada operación y cada avería, probada desde cada situación posible: <strong>${combos} combinaciones</strong>. Elige una casilla para ver su ejecución.</p>
          <button type="button" class="btn primary" id="sim-open-matrix">Ver la tabla</button>
        </div>
      </aside>

      <div class="sim-center">
        ${splitter("left")}
        <div class="sim-stage" id="sim-stage" data-rows="${ex.areas.length}" ${ex.areas[0].split(/\s+/).length > 3 ? "data-dense" : ""} style="--cols:${ex.areas[0].split(/\s+/).length};--rows:${ex.areas.length}">
          <svg class="sim-wires" aria-hidden="true"></svg>
          <div class="sim-cards"></div>
          <div class="sim-token" hidden><span></span><button type="button" data-eye>${EYE}</button></div>
        </div>
        ${splitter("caption")}
        <div class="sim-caption" aria-live="polite"></div>
        <div class="sim-bar">
          <button type="button" data-go="first" aria-label="Ir al principio" title="Ir al principio">⏮</button>
          <button type="button" data-go="prev" aria-label="Paso anterior" title="Paso anterior (←)">◀</button>
          <button type="button" data-go="play" class="main" aria-label="Reproducir" title="Reproducir o pausar (espacio)">▶</button>
          <button type="button" data-go="next" aria-label="Paso siguiente" title="Paso siguiente (→)">▶|</button>
          <button type="button" data-go="last" aria-label="Ir al final" title="Ir al final">⏭</button>
          <input type="range" min="0" value="0" id="sim-pos" aria-label="Paso" />
          <output id="sim-count"></output>
          <button type="button" data-go="speed" aria-label="Velocidad" title="Velocidad">1×</button>
        </div>
      </div>

      <aside class="sim-side">
        ${splitter("right")}
        <section class="sim-log" aria-label="Mensajes"><h2>Mensajes</h2><ol id="sim-log"></ol></section>
        ${splitter("code")}
        <section class="sim-code" aria-label="Código"><h2>Código que se ejecuta</h2><div id="sim-code"></div></section>
      </aside>
    </div>
    <dialog class="sim-matrix" aria-label="Todas las combinaciones"></dialog>
  </section>`;

  const cards = $(".sim-cards");
  cards.style.setProperty("--areas", ex.areas.map((row) => `"${row}"`).join(" "));
  sim.root.onclick = onClick;
  $("#sim-pos").addEventListener("input", (event) => {
    pause();
    show(Number(event.target.value));
  });
  $("#sim-from").addEventListener("change", (event) => runFrom(ex.situations[Number(event.target.value)]));
  $(".sim-app").addEventListener("change", (event) => {
    if (event.target.dataset.pick) sim.picks[event.target.dataset.pick] = event.target.value;
    if (event.target.id === "app-auto") autoAudio = event.target.checked;
    drawApp();
  });
  document.addEventListener("keydown", onKey);
  $(".sim-token").addEventListener("pointerdown", dragToken);
  sim.layout = createLayout($(".sim"), ex.id, redraw);
  sim.observer = new ResizeObserver(() => {
    sim.layout.fit();
    redraw();
  });
  sim.observer.observe($("#sim-stage"));
  sim.observer.observe($(".sim-side"));
  openPane(pane);
  if (pane === "cases") runCase(0, false);
  else runFrom(ex.situations[0]);
}

function openPane(name) {
  pane = name;
  sim.root.querySelectorAll("[data-pane]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.pane === name)));
  sim.root.querySelectorAll("[data-body]").forEach((b) => (b.hidden = b.dataset.body !== name));
}

function onClick(event) {
  const button = event.target.closest("button");
  if (!button || !sim?.ex) return;
  const { pane: tab, case: index, act, go, combo, test, app, send } = button.dataset;
  if (tab) {
    openPane(tab);
    drawApp();
  } else if (test !== undefined) runTest(Number(test));
  else if (button.dataset.eye !== undefined) {
    faded = !faded;
    drawEye();
  } else if (app) appCommand(app);
  else if (send) addAction(sim.root.querySelector(`[data-pick="${send}"]`).value);
  else if (index !== undefined) runCase(Number(index), true);
  else if (act) addAction(act);
  else if (go) transport(go);
  else if (button.id === "sim-open-matrix") openMatrix();
  else if (combo) {
    const [s, a] = combo.split(",").map(Number);
    $(".sim-matrix").close();
    $("#sim-from").value = String(s);
    begin(`${sim.ex.situations[s].label} → ${sim.ex.actions[a].label}`, sim.ex.situations[s].pre);
    addAction(sim.ex.actions[a].id);
  } else if (button.dataset.close !== undefined) $(".sim-matrix").close();
  else if (button.dataset.step) {
    pause();
    show(Number(button.dataset.step));
  }
}

function onKey(event) {
  if (!sim?.ex || event.ctrlKey || event.metaKey || event.altKey || $(".sim-matrix").open) return;
  if (event.target.closest?.("input, select, textarea, .sim-split")) return;
  const go = { ArrowRight: "next", ArrowLeft: "prev", " ": "play" }[event.key];
  if (!go || (event.key === " " && event.target.closest?.("button, a"))) return;
  event.preventDefault();
  transport(go);
}

/* ---------- Ejecución ---------- */

// Prepara un mundo nuevo y lo lleva en silencio hasta la situación de partida
function begin(title, pre = []) {
  pause();
  const world = sim.ex.world();
  world.quiet = true;
  for (const id of pre) world.act(() => sim.actions[id].run(world));
  world.quiet = false;
  world.last = null;
  Object.assign(sim, { world, title, runs: [], base: structuredClone(world.s), pos: -1, pre, test: null, done: 0, moved: null });
  sim.root.querySelectorAll("[data-case]").forEach((b) => b.classList.remove("active"));
}

function perform(id) {
  const { world } = sim;
  const first = world.steps.length;
  const result = world.act(() => sim.actions[id].run(world));
  if (world.steps.length === first) return;
  sim.runs.push({ id, label: sim.actions[id].label, env: sim.actions[id].env, first, last: world.steps.length - 1, result });
}

function runCase(index, autoplay) {
  const c = sim.ex.cases[index];
  begin(c.t, c.pre);
  c.run.forEach(perform);
  sim.root.querySelector(`[data-case="${index}"]`).classList.add("active");
  drawLog();
  show(-1);
  if (autoplay) play();
}

function runFrom(situation) {
  begin(situation.label, situation.pre);
  drawLog();
  show(-1);
}

// Caso preparado: el sistema queda en ese punto y las pulsaciones las da el usuario
function runTest(index) {
  const test = sim.ui.tests[index];
  begin(test.t, test.pre);
  Object.assign(sim, { test, listing: false });
  drawLog();
  show(-1);
}

function appCommand(command) {
  if (command === "list") sim.listing = !sim.listing;
  else if (command === "reset") {
    sim.listing = false;
    if (sim.test) return runTest(sim.ui.tests.indexOf(sim.test));
    return runFrom(sim.ex.situations[0]);
  } else if (command === "leave") {
    sim.listing = false;
    return runFrom(sim.ex.situations[0]);
  }
  drawApp();
}

/* En la interfaz, mientras suena una canción el player pide el siguiente bloque él solo,
 * como en la realidad. El límite evita que una repetición no acabe nunca. */
const AUTO_BLOCKS = 12;
const canContinue = () => pane === "app" && autoAudio && sim.runs.length > 0 && sim.autoLeft > 0 && sim.world.s.player.pipeline === "PLAYING";

function nextBlock() {
  const first = sim.world.steps.length;
  sim.autoLeft -= 1;
  perform("chunk");
  if (sim.test?.run[sim.done] === "chunk") sim.done += 1;
  drawLog();
  return sim.world.steps.length > first;
}

function addAction(id) {
  pause();
  const first = sim.world.steps.length;
  perform(id);
  sim.autoLeft = AUTO_BLOCKS;
  if (sim.test?.run[sim.done] === id) sim.done += 1;
  drawLog();
  if (sim.world.steps.length > first) {
    show(first);
    play();
  }
}

/* ---------- Transporte ---------- */

const last = () => sim.world.steps.length - 1;

function transport(go) {
  if (go === "speed") {
    sim.speed = SPEEDS[(SPEEDS.indexOf(sim.speed) + 1) % SPEEDS.length];
    $('[data-go="speed"]').textContent = `${String(sim.speed).replace(".", ",")}×`;
    return;
  }
  if (go === "play") return sim.playing ? pause() : play();
  pause();
  show({ first: -1, prev: Math.max(-1, sim.pos - 1), next: Math.min(last(), sim.pos + 1), last: last() }[go]);
}

function play() {
  if (sim.pos >= last()) {
    if (last() < 0) return;
    show(-1);
  }
  sim.playing = true;
  playButton();
  schedule(sim.pos < 0 ? 250 : undefined);
}

function pause() {
  if (!sim.playing) return;
  sim.playing = false;
  clearTimeout(sim.timer);
  playButton();
  drawApp();
}

function playButton() {
  const button = $('[data-go="play"]');
  button.textContent = sim.playing ? "⏸" : "▶";
  button.setAttribute("aria-label", sim.playing ? "Pausar" : "Reproducir");
}

// El tiempo de cada paso depende de lo que hay que leer
function duration() {
  const step = sim.world.steps[sim.pos];
  return (1100 + Math.min(4200, (step?.text.length || 0) * 24)) / sim.speed;
}

function schedule(delay = duration()) {
  clearTimeout(sim.timer);
  sim.timer = setTimeout(() => {
    if (sim.pos >= last() && !(canContinue() && nextBlock())) return pause();
    show(sim.pos + 1);
    if (sim.pos >= last() && !canContinue()) pause();
    else schedule();
  }, delay);
}

/* ---------- Interfaz tipo aplicación ---------- */

// Solo se toca lo que cambia: así no se pierde un clic, el foco ni el desplazamiento
function paint(selector, html) {
  if (sim.drawn[selector] === html) return;
  sim.drawn[selector] = html;
  const target = $(selector);
  const focused = target.contains(document.activeElement) ? document.activeElement : null;
  const same = focused && ["act", "send", "pick", "app"].map((k) => focused.dataset[k] && `[data-${k}="${focused.dataset[k]}"]`).find(Boolean);
  const scroll = target.scrollTop;
  target.innerHTML = html;
  target.scrollTop = scroll;
  if (same) target.querySelector(same)?.focus({ preventScroll: true });
}

function drawApp() {
  if (!sim?.world || pane !== "app") return;
  const state = sim.pos >= 0 ? sim.world.steps[sim.pos].snap : sim.base;
  const { test, ui } = sim;
  $(".sim-app").classList.toggle("listing", !!sim.listing);
  paint(".app-top", topHtml(test, ui));
  if (sim.listing) return;

  const next = test?.run[sim.done];
  const hint = (act) => (act === next ? " hint" : "");
  const visible = (i) => !i.only || test?.show?.includes(i.act);
  const press = (i, cls, body) => `<button type="button" class="${cls}${i.on ? " on" : ""}${hint(i.act)}" data-act="${i.act}" title="${esc(sim.actions[i.act].label)}">${body}</button>`;
  paint(".app-body", ui.view(state).map((b) => {
    if (b.kind === "facts") return `<dl class="app-facts">${b.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
    if (b.kind === "pick") {
      const wanted = b.options.some(([act]) => act === next);
      const value = wanted ? next : sim.picks[b.id] || b.options[0][0];
      return `<section><h3>${esc(b.title)}</h3><div class="app-pick"><select data-pick="${b.id}" aria-label="${esc(b.title)}">${b.options.map(([act, text]) => `<option value="${act}"${act === value ? " selected" : ""}>${esc(text)}</option>`).join("")}</select><button type="button" class="app-btn${wanted ? " hint" : ""}" data-send="${b.id}">${esc(b.button)}</button></div></section>`;
    }
    const items = b.items.filter(visible);
    if (!items.length) return "";
    const html = b.kind === "list"
      ? `<div class="app-list">${items.map((i) => press(i, "app-row", `<strong>${esc(i.t)}</strong><small>${esc(i.d)}</small>`)).join("")}</div>`
      : `<div class="app-btns">${items.map((i) => press(i, "app-btn", esc(i.t))).join("")}</div>`;
    return `<section><h3>${esc(b.title)}</h3>${html}</section>`;
  }).join(""));

  if (next && sim.hinted !== `${test.t}/${sim.done}`) {
    sim.hinted = `${test.t}/${sim.done}`;
    const body = $(".app-body");
    const target = body.querySelector(".hint");
    if (target) body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 2 + 16;
  }

  const d = dock(state, sim.ex);
  const waiting = sim.playing && canContinue();
  paint(".app-dock", `
    <div class="app-now"><strong>${esc(d.title)}</strong><span class="${d.playing ? "playing" : ""}">${esc(d.state)}</span></div>
    <div class="app-progress" aria-hidden="true"><i style="width:${Math.round(d.progress * 100)}%"></i></div>
    ${d.note ? `<p class="app-note">${esc(d.note)}</p>` : ""}
    <div class="app-keys">${d.buttons.map(([act, icon, label]) => `<button type="button" class="${act === "play" ? "main" : ""}${hint(act)}" data-act="${act}" aria-label="${label}" title="${label}: ${esc(sim.actions[act].label)}">${icon}</button>`).join("")}
      ${d.repeat === undefined ? "" : `<button type="button" class="${d.repeat ? "on" : ""}" data-act="${d.repeat ? "repeatOff" : "repeatOn"}" aria-pressed="${d.repeat}" aria-label="Repetir" title="Repetir">🔁</button>`}</div>
    <div class="app-audio"><label><input type="checkbox" id="app-auto"${autoAudio ? " checked" : ""} /> El audio avanza solo</label>
      ${d.playing && !waiting ? `<span><button type="button" class="${hint("chunk")}" data-act="chunk" title="El player pide el siguiente bloque">Que siga</button><button type="button" class="${hint("finish")}" data-act="finish" title="Pedir bloques hasta que acabe la canción">Hasta el final</button></span>` : ""}</div>`);

  // Respuesta que recibe la aplicación. Mientras la invocación no vuelve, está esperando
  const own = (r) => r && !r.env && !["chunk", "finish"].includes(r.id);
  const current = sim.pos >= 0 ? runAt(sim.pos) : null;
  const run = own(current) ? current : sim.runs.filter((r) => own(r) && r.last <= sim.pos).pop();
  paint(".app-toast", !run ? "" : sim.pos < run.last
    ? `<p class="wait"><b>${esc(run.label)}</b> esperando respuesta…</p>`
    : `<p class="${run.result.ok ? "ok" : "bad"}"><b>${esc(run.label)}</b> ${resultText(run.result)}</p>`);
}

function topHtml(test, ui) {
  const bar = `<div class="app-bar"><button type="button" class="app-btn" data-app="list" aria-expanded="${!!sim.listing}">${sim.listing ? "← Volver a la app" : `Casos preparados (${ui.tests.length})`}</button>${sim.listing ? "" : '<button type="button" class="app-btn" data-app="reset" title="Dejarlo todo como al empezar">↺ Reiniciar</button>'}</div>`;
  if (sim.listing) {
    return `${bar}<p class="app-lead">Te dejo el sistema en ese punto. Los botones los pulsas tú.</p>
      ${ui.tests.map((t, i) => `<button type="button" class="sim-case${t === test ? " active" : ""}" data-test="${i}"><strong>${esc(t.t)}</strong><span>${esc(t.d)}</span></button>`).join("")}`;
  }
  if (!test) return bar;
  const over = sim.done >= test.run.length && sim.pos >= last();
  return `${bar}<div class="app-test"><p><strong>${esc(test.t)}</strong> ${esc(test.d)}</p>
    <ol>${test.run.map((id, i) => `<li class="${i < sim.done ? "done" : i === sim.done ? "next" : ""}">${esc(tryLabel(id))}</li>`).join("")}</ol>
    <details${over ? " open" : ""}><summary>Qué ocurre y por qué</summary><p>${esc(test.r)}</p></details>
    <button type="button" class="app-link" data-app="leave">Salir del caso</button></div>`;
}

const tryLabel = (id) => ({ chunk: "Que siga sonando", finish: "Que suene hasta el final", swap: "Cambiar de sesión" })[id] || sim.actions[id].label;

/* ---------- Pintar un paso ---------- */

function show(pos) {
  sim.pos = pos;
  const step = sim.world.steps[pos] || null;
  const state = step ? step.snap : sim.base;
  const before = pos > 0 ? sim.world.steps[pos - 1].snap : sim.base;
  drawCards(state, before, step);
  drawWires(step);
  drawCaption(step);
  drawCode(step);
  if (step) fly(step);
  else $(".sim-token").hidden = true;
  const range = $("#sim-pos");
  range.min = -1;
  range.max = last();
  range.value = pos;
  $("#sim-count").textContent = `${pos + 1} / ${last() + 1}`;
  drawApp();
  markLog(pos);
}

function drawCards(state, before, step) {
  const old = Object.fromEntries(sim.ex.cards(before).map((c) => [c.id, c]));
  const html = sim.ex.cards(state).map((card) => {
    const prev = Object.fromEntries((old[card.id]?.rows || []).map(([k, v]) => [k, v]));
    const active = step && (step.from === card.id || step.to === card.id);
    const locked = card.rows.some(([k, v]) => k === "lock" && v !== "libre");
    return `
      <article class="sim-card k-${card.icon}${card.up ? "" : " off"}${card.ghost ? " ghost" : ""}${active ? " active" : ""}${active && step.type === "do" ? " pulse" : ""}${locked ? " locked" : ""}" data-card="${card.id}" style="grid-area:${card.id}">
        <header>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[card.icon]}</svg>
          <div><h3>${esc(card.title)}</h3><small>${esc(card.sub || "")}</small></div>
          ${card.badge ? `<span class="sim-badge b-${esc(card.badge.toLowerCase())}">${esc(card.badge)}</span>` : !card.up && !card.ghost ? '<span class="sim-badge b-off">APAGADO</span>' : ""}
        </header>
        ${card.player ? equalizer(card.player) : ""}
        <dl>${card.rows.map(([k, v]) => `<div class="${prev[k] !== undefined && prev[k] !== v ? "changed" : ""}"><dt>${esc(k)}</dt><dd title="${esc(v)}">${esc(v)}</dd></div>`).join("")}</dl>
      </article>`;
  });
  $(".sim-cards").innerHTML = html.join("");
  sim.layout.place();
}

const equalizer = ({ state }) =>
  `<div class="sim-eq ${state ? state.toLowerCase() : "stopped"}" aria-hidden="true">${"<i></i>".repeat(14)}</div>`;

/* ---------- Cables y mensajes ---------- */

function box(id) {
  const stage = $("#sim-stage").getBoundingClientRect();
  const card = sim.root.querySelector(`[data-card="${id}"]`)?.getBoundingClientRect();
  if (!card) return null;
  return { x: card.left - stage.left, y: card.top - stage.top, w: card.width, h: card.height };
}

// Recta entre dos tarjetas, recortada en sus bordes. shift separa la ida de la vuelta.
function segment(a, b, shift = 0) {
  const A = box(a);
  const B = box(b);
  if (!A || !B) return null;
  const ca = { x: A.x + A.w / 2, y: A.y + A.h / 2 };
  const cb = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
  // Tarjetas en la misma fila o columna: recta limpia por la zona que comparten
  const top = Math.max(A.y, B.y);
  const bottom = Math.min(A.y + A.h, B.y + B.h);
  const left = Math.max(A.x, B.x);
  const right = Math.min(A.x + A.w, B.x + B.w);
  if (bottom - top > 24) ca.y = cb.y = (top + bottom) / 2 + shift;
  else if (right - left > 24) ca.x = cb.x = (left + right) / 2 + shift;
  const dx = cb.x - ca.x;
  const dy = cb.y - ca.y;
  const edge = (r, c, ux, uy) => {
    const tx = ux ? ((ux > 0 ? r.x + r.w : r.x) - c.x) / ux : Infinity;
    const ty = uy ? ((uy > 0 ? r.y + r.h : r.y) - c.y) / uy : Infinity;
    const t = Math.min(tx, ty);
    return { x: c.x + ux * t, y: c.y + uy * t };
  };
  const length = Math.hypot(dx, dy) || 1;
  return { p: edge(A, ca, dx / length, dy / length), q: edge(B, cb, -dx / length, -dy / length) };
}

function drawWires(step = sim?.world?.steps[sim.pos]) {
  if (!sim?.world || !$(".sim-wires")) return;
  const state = step ? step.snap : sim.base;
  const svg = $(".sim-wires");
  const stage = $("#sim-stage");
  svg.setAttribute("viewBox", `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
  const line = (a, b, cls, extra = "") => {
    const s = segment(a, b);
    return s ? `<line class="${cls}" x1="${s.p.x}" y1="${s.p.y}" x2="${s.q.x}" y2="${s.q.y}" ${extra}/>` : "";
  };
  const links = [...sim.ex.links, ...(sim.ex.dynamicLinks?.(state) || [])];
  const flow = sim.ex.flow(state);
  let html = '<defs><marker id="sim-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z"/></marker></defs>';
  html += links.map(([a, b]) => line(a, b, "wire")).join("");
  if (flow && state.player.pipeline === "PLAYING") html += flow.slice(1).map((id, i) => line(flow[i], id, "flow")).join("");
  if (step && step.from !== step.to) html += line(step.from, step.to, `msg ${KIND[step.type][1]}`, 'marker-end="url(#sim-arrow)"');
  svg.innerHTML = html;
}

function drawEye() {
  $(".sim-token").classList.toggle("faded", faded);
  const eye = $("[data-eye]");
  eye.setAttribute("aria-pressed", String(faded));
  eye.title = faded ? "Mostrar los mensajes" : "Atenuar los mensajes para ver lo que hay detrás";
  eye.setAttribute("aria-label", eye.title);
}

// Apartar un mensaje con el ratón. La reproducción se pausa para que no lo sustituya otro
function dragToken(event) {
  if (event.button !== 0 || event.target.closest("button")) return;
  const token = event.currentTarget;
  const stage = $("#sim-stage");
  const base = stage.getBoundingClientRect();
  const r = token.getBoundingClientRect();
  const dx = r.left + r.width / 2 - base.left - event.clientX;
  const dy = r.top + r.height / 2 - base.top - event.clientY;
  event.preventDefault();
  pause();
  token.setPointerCapture(event.pointerId);
  const move = (e) => {
    sim.moved = { pos: sim.pos, x: e.clientX + dx, y: e.clientY + dy };
    fly(sim.world.steps[sim.pos], true);
  };
  const stop = () => {
    token.removeEventListener("pointermove", move);
    token.removeEventListener("lostpointercapture", stop);
  };
  token.addEventListener("pointermove", move);
  token.addEventListener("lostpointercapture", stop);
}

// Al cambiar tamaños se recolocan los cables y el mensaje, sin repetir su animación
function redraw() {
  if (!sim?.world) return;
  drawWires();
  const step = sim.world.steps[sim.pos];
  if (step) fly(step, true);
}

function fly(step, still = false) {
  const token = $(".sim-token");
  token.getAnimations().forEach((a) => a.cancel());
  if (step.from === step.to) {
    token.hidden = true;
    return;
  }
  const s = segment(step.from, step.to);
  if (!s) return;
  token.hidden = false;
  token.className = `sim-token ${KIND[step.type][1]}${step.chunk ? " chunk" : ""}`;
  drawEye();
  token.firstElementChild.textContent = (step.type === "fail" ? "✗ " : step.type === "throw" ? "⚠ " : step.chunk ? "♪ " : "") + step.label;
  const stage = $("#sim-stage");
  const half = { w: token.offsetWidth / 2 + 4, h: token.offsetHeight / 2 + 4 };
  const at = (t) => ({
    x: Math.min(stage.clientWidth - half.w, Math.max(half.w, s.p.x + (s.q.x - s.p.x) * t)),
    y: Math.min(stage.clientHeight - half.h, Math.max(half.h, s.p.y + (s.q.y - s.p.y) * t)),
  });
  const css = ({ x, y }) => `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  // Acaba en medio del cable. Si no cabe entre las dos tarjetas, justo debajo de ellas
  const end = at(0.5);
  if (Math.abs(s.p.y - s.q.y) < 4 && Math.abs(s.p.x - s.q.x) < half.w * 2) {
    const [a, b] = [box(step.from), box(step.to)];
    end.y = Math.min(stage.clientHeight - half.h, Math.max(a.y + a.h, b.y + b.h) + half.h + 2);
  }
  // Si el usuario lo ha apartado en este paso, se queda donde lo dejó
  if (sim.moved?.pos === sim.pos) {
    end.x = Math.min(stage.clientWidth - half.w, Math.max(half.w, sim.moved.x));
    end.y = Math.min(stage.clientHeight - half.h, Math.max(half.h, sim.moved.y));
  }
  token.style.transform = css(end);
  if (still || reduced()) return;
  const time = Math.min(900, duration() * 0.6);
  const frames = step.type === "fail"
    ? [{ transform: css(at(0)) }, { transform: css(at(0.7)), offset: 0.6 }, { transform: css(end) }]
    : [{ transform: css(at(0)) }, { transform: css(at(0.95)), offset: 0.65 }, { transform: css(end) }];
  token.animate(frames, { duration: time, easing: "ease-in-out" });
}

/* ---------- Explicación, registro y código ---------- */

const nameOf = (id, step) => sim.ex.cards(step.snap).find((c) => c.id === id)?.title || id;
const runAt = (pos) => sim.runs.find((r) => pos >= r.first && pos <= r.last);

function drawCaption(step) {
  const box = $(".sim-caption");
  if (!step) {
    box.innerHTML = `<p class="sim-now"><strong>${esc(sim.title)}</strong></p>
      <p>${sim.pre.length ? `Antes de empezar ya se ha ejecutado: ${sim.pre.map((id) => esc(sim.actions[id].label)).join(" · ")}.` : "Todo está recién arrancado."} ${last() >= 0 ? "Pulsa ▶ para verlo o avanza paso a paso." : "Elige una acción."}</p>`;
    return;
  }
  const [kind, cls] = KIND[step.type];
  const run = runAt(sim.pos);
  const done = run && sim.pos === run.last;
  box.innerHTML = `
    <p class="sim-now"><span class="sim-kind ${cls}">${kind}</span>
      <strong>${step.from === step.to ? esc(nameOf(step.from, step)) : `${esc(nameOf(step.from, step))} → ${esc(nameOf(step.to, step))}`}</strong>
      ${step.label ? `<code>${esc(step.label)}</code>` : ""}
      ${step.th ? `<span class="sim-thread" title="Hilo que lo ejecuta">${esc(step.th)}</span>` : ""}</p>
    <p>${esc(step.text)}</p>
    ${step.logs.map((l) => `<p class="sim-print ${l.level.toLowerCase()}">${esc(l.level)}: ${esc(l.message)}</p>`).join("")}
    ${done && !run.env ? `<p class="sim-result ${run.result.ok ? "ok" : "bad"}"><b>${esc(run.label)}</b> ${resultText(run.result)}</p>` : ""}`;
}

function resultText(result) {
  if (!result.ok) return `acaba en ${esc(result.exc)}${result.reason ? `: «${esc(result.reason)}»` : ""}`;
  return result.value ? `acaba bien: ${esc(result.value)}` : "acaba bien";
}

function drawLog() {
  const { steps } = sim.world;
  $("#sim-log").innerHTML = sim.runs
    .map((run) => {
      const rows = [];
      for (let i = run.first; i <= run.last; i += 1) {
        const s = steps[i];
        const cls = KIND[s.type][1];
        const what = s.type === "do" ? s.text : `${nameOf(s.from, s)} → ${nameOf(s.to, s)}`;
        rows.push(`<li style="--d:${Math.min(5, s.depth)}"><button type="button" data-step="${i}" class="${cls}"><span>${esc(what)}</span>${s.label ? `<code>${esc(s.label)}</code>` : ""}</button></li>`);
      }
      return `<li class="sim-run ${run.env ? "env" : run.result.ok ? "ok" : "bad"}"><b>${esc(run.label)}</b>${run.env ? "" : `<em>${run.result.ok ? esc(run.result.value || "ok") : esc(run.result.exc)}</em>`}</li>${rows.join("")}`;
    })
    .join("") || '<li class="sim-empty">Todavía no hay mensajes.</li>';
}

function markLog(pos) {
  const list = $("#sim-log");
  list.querySelector("[aria-current]")?.removeAttribute("aria-current");
  const current = list.querySelector(`[data-step="${pos}"]`);
  list.querySelectorAll("[data-step]").forEach((b) => b.classList.toggle("future", Number(b.dataset.step) > pos));
  if (!current) {
    list.scrollTop = 0;
    return;
  }
  current.setAttribute("aria-current", "step");
  const top = current.offsetTop - list.offsetTop;
  if (top < list.scrollTop + 30 || top > list.scrollTop + list.clientHeight - 70) list.scrollTop = top - list.clientHeight / 2;
}

function drawCode(step) {
  const target = $("#sim-code");
  // Si el paso no cita código, se deja el último que sí lo hacía
  let source = step;
  for (let i = sim.pos; i >= 0 && !source?.code; i -= 1) source = sim.world.steps[i];
  if (!source?.code) {
    target.innerHTML = '<p class="sim-empty">Aquí aparece el código real de cada paso, con la línea que se ejecuta resaltada.</p>';
    sim.shownCode = null;
    return;
  }
  const [alias, name, ...marks] = source.code;
  const key = JSON.stringify(source.code);
  if (sim.shownCode === key) return;
  sim.shownCode = key;
  const fn = sim.code[`${alias}:${name}`];
  if (!fn) {
    target.innerHTML = `<p class="sim-empty">${esc(name)}</p>`;
    return;
  }
  const hits = fn.t.split("\n").flatMap((line, i) => (marks.some((m) => line.includes(m)) ? [fn.n + i] : []));
  target.innerHTML = snippetHtml({ ...fn, w: name }, hits);
  const hit = target.querySelector(".hit");
  const scroller = target.querySelector("pre");
  if (hit && scroller) {
    const offset = hit.getBoundingClientRect().top - target.getBoundingClientRect().top;
    target.scrollTop = Math.max(0, offset - target.clientHeight / 2);
  }
}

/* ---------- Todas las combinaciones ---------- */

const short = (type) => type.replace(/Exception$/, "");

function outcomes() {
  const { ex, actions } = sim;
  return ex.situations.map((situation) =>
    ex.actions.map((action) => {
      const world = ex.world();
      world.quiet = true;
      for (const id of situation.pre) world.act(() => actions[id].run(world));
      const before = JSON.stringify(ex.summary(world.s));
      const result = world.act(() => action.run(world));
      return { ...result, same: before === JSON.stringify(ex.summary(world.s)) };
    })
  );
}

function openMatrix() {
  pause();
  const { ex } = sim;
  const dialog = $(".sim-matrix");
  const table = outcomes();
  const all = table.flat();
  dialog.innerHTML = `
    <header><div><h2>Todas las combinaciones</h2>
      <p><span class="ok">Cambia el estado</span> ${all.filter((r) => r.ok && !r.same).length} · <span class="same">No cambia el estado</span> ${all.filter((r) => r.ok && r.same).length} · <span class="bad">Excepción</span> ${all.filter((r) => !r.ok).length}</p></div>
      <button type="button" class="btn ghost" data-close>Cerrar</button></header>
    <div class="sim-scroll"><table>
      <thead><tr><th scope="col">Situación</th>${ex.actions.map((a) => `<th scope="col" class="${a.env ? "env" : ""}"><span>${esc(a.label)}</span></th>`).join("")}</tr></thead>
      <tbody>${ex.situations.map((s, i) => `<tr><th scope="row">${esc(s.label)}</th>${table[i].map((r, j) => {
        const text = r.ok ? r.value || (r.same ? "sin cambios" : "ok") : short(r.exc);
        const title = `${s.label} → ${ex.actions[j].label}: ${r.ok ? r.value || "acaba bien" : `${r.exc}${r.reason ? ` «${r.reason}»` : ""}`}`;
        return `<td><button type="button" data-combo="${i},${j}" class="${r.ok ? (r.same ? "same" : "ok") : "bad"}" title="${esc(title)}">${esc(text)}</button></td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  dialog.showModal();
}
