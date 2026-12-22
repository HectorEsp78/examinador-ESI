/* Tarjetas con repaso espaciado (cinco cajas). */
import { TARJETAS } from "./contenido/tarjetas.js";
import { shuffle } from "./logica.js";
import { inline } from "./md.js";
import * as store from "./store.js";
import { btn, confetti, h, icon, plural } from "./ui.js";
import { UNITS, unitById } from "./temas.js";

const hash = (t) => { let x = 5381; for (const c of t) x = ((x * 33) ^ c.codePointAt(0)) >>> 0; return x.toString(36); };
export const CARDS = Object.entries(TARJETAS).flatMap(([unit, text]) => text.trim().split("\n").map((line) => { const [q, a] = line.split(" :: "); return { id: `${unit}-${hash(q)}`, unit, q, a }; }));
const byUnit = new Map(UNITS.map((u) => [u.id, CARDS.filter((c) => c.unit === u.id)]));
export const cardsOf = (unit) => byUnit.get(unit) || [];
export const cardIds = (unit) => cardsOf(unit).map((c) => c.id);
export const dueCards = (match) => CARDS.filter((c) => match(unitById.get(c.unit)) && store.isDue(c.id));
export const newCards = (match) => CARDS.filter((c) => match(unitById.get(c.unit)) && !store.cardState(c.id));

/* Sesión de repaso. onDone(vistas) al acabar; devuelve limpieza. */
export function session(root, cards, { onDone } = {}) {
  const queue = [...cards]; const total = cards.length; const again = new Set(); let done = 0; let open = false;
  const bar = h("div.es-bar", {}, h("i")); const stage = h("div.es-flash-stage"); const btns = h("div.es-rate"); const left = h("span.es-hint");
  root.replaceChildren(h("div.es-quiz-top", {}, bar, left), stage, btns);
  let card = null;
  const flip = () => { if (!card) return; open = !open; card.classList.toggle("open", open); card.setAttribute("aria-pressed", String(open)); card.querySelector(".back").setAttribute("aria-hidden", String(!open)); btns.hidden = !open; };
  function rate(g) {
    if (!open || !queue.length) return;
    const c = queue.shift(); store.rateCard(c.id, g);
    if (g === 0) { again.add(c.id); queue.splice(Math.min(3, queue.length), 0, c); } else done++;
    card.classList.add(g === 0 ? "out-l" : "out-r"); setTimeout(show, 180);
  }
  const labels = [["Otra vez", "no", "hoy"], ["Difícil", "warn", ""], ["Bien", "ok", ""], ["Fácil", "info", ""]];
  function show() {
    if (!root.isConnected) return clean();
    bar.firstChild.style.width = `${(done / total) * 100}%`; left.textContent = `${done} de ${total}`;
    if (!queue.length) { clean(); if (onDone) onDone(total, again.size); else finish(); return; }
    const c = queue[0]; const u = unitById.get(c.unit); open = false; btns.hidden = true;
    const box = store.cardState(c.id)?.[0] || 0;
    card = h("button.es-flash", { type: "button", "aria-pressed": "false", style: { "--c": u.color }, onclick: flip },
      h("span.front", {}, h("small", {}, `${u.name}${box ? ` · caja ${box}` : " · nueva"}`), h("span.txt", { html: inline(c.q) }), h("em", {}, "Piensa la respuesta y toca para girar")),
      h("span.back", { "aria-hidden": "true" }, h("small", {}, u.name), h("span.txt", { html: inline(c.a) })));
    stage.replaceChildren(card);
    const next = [0, Math.max(1, box), Math.min(5, box + 1), Math.min(5, Math.max(box + 2, 3))];
    btns.replaceChildren(...labels.map(([t, cls], g) => btn(`${t}<small>${g ? plural(store.BOX_DAYS[next[g]], "día", "días") : "enseguida"}</small>`, () => rate(g), cls)));
  }
  function finish() {
    if (total >= 10) confetti(50);
    root.replaceChildren(h("div.es-result", {}, h("p.es-result-n", {}, String(total)), h("p", {}, `${total === 1 ? "tarjeta repasada" : "tarjetas repasadas"}${again.size ? `; ${again.size === 1 ? "una te ha costado y volverá pronto" : `${again.size} te han costado y volverán pronto`}` : ". Todas a la primera"}.`), h("div.es-row", {}, h("a.es-btn.primary", { href: "#/estudio/tarjetas" }, "Volver a las tarjetas"))));
  }
  const onkey = (e) => {
    if (!root.isConnected) return clean();
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector(".modal-backdrop")) return;
    if (e.key === " " || e.key === "Enter") { if (e.target.tagName === "A" || (e.target.tagName === "BUTTON" && e.target !== card)) return; e.preventDefault(); flip(); } else if (/^[1-4]$/.test(e.key)) rate(+e.key - 1);
  };
  const clean = () => document.removeEventListener("keydown", onkey);
  document.addEventListener("keydown", onkey);
  show();
  return clean;
}

export function view(root, ctx, unit) {
  const match = unit ? (u) => u.id === unit : ctx.match;
  const pool = CARDS.filter((c) => match(unitById.get(c.unit)));
  const start = (cards) => { const box = h("div.es-narrow"); root.replaceChildren(box); ctx.onClean(session(box, cards)); window.scrollTo({ top: 0, behavior: "instant" }); };
  const due = dueCards(match); const fresh = newCards(match);
  const boxes = [0, 0, 0, 0, 0, 0]; pool.forEach((c) => boxes[store.cardState(c.id)?.[0] || 0]++);
  const names = ["Nuevas", "Caja 1", "Caja 2", "Caja 3", "Caja 4", "Caja 5"];
  root.append(
    h("header.es-head", {}, h("h1", {}, unit ? `Tarjetas: ${unitById.get(unit).name}` : "Tarjetas"), h("p", {}, "Piensa la respuesta antes de girar. Según lo que te cueste, cada tarjeta vuelve antes o después.")),
    h("div.es-boxes", {}, boxes.map((n, i) => h("div.es-box", { style: { "--h": Math.min(1, n / Math.max(1, pool.length) + (n ? 0.12 : 0)) } }, h("span.pile", { "aria-hidden": "true" }, h("i"), h("i"), h("i")), h("strong", {}, String(n)), h("small", {}, names[i]), h("em", {}, i ? `cada ${plural(store.BOX_DAYS[i], "día", "días")}` : "sin ver")))),
    h("div.es-row.center", {},
      btn(`${icon("cards")} ${due.length ? `Repasar las ${due.length} pendientes` : "Sin pendientes hoy"}`, () => start(shuffle(due).slice(0, 30)), "primary big", { disabled: !due.length }),
      btn(`Aprender ${Math.min(12, fresh.length)} nuevas`, () => start(fresh.slice(0, 12)), "big", { disabled: !fresh.length }),
      btn("Mezcla libre de 15", () => start(shuffle(pool).slice(0, 15)), "big", { disabled: !pool.length })),
    h("h2", {}, "Por tema"),
    h("div.es-tiles", {}, UNITS.filter(match).map((u) => { const cs = cardsOf(u.id); const known = cs.filter((c) => (store.cardState(c.id)?.[0] || 0) >= 3).length; const d = cs.filter((c) => store.isDue(c.id)).length; return h("button.es-tile", { type: "button", style: { "--c": u.color }, onclick: () => start([...cs.filter((c) => store.isDue(c.id)), ...cs.filter((c) => !store.cardState(c.id)), ...cs.filter((c) => store.cardState(c.id) && !store.isDue(c.id))].slice(0, 15)) }, h("span.es-tile-i", { html: icon(u.icon) }), h("strong", {}, u.name), h("small", {}, `${cs.length} tarjetas · ${known} dominadas${d ? ` · ${d} pendientes` : ""}`), h("span.es-bar", {}, h("i", { style: { width: `${(known / cs.length) * 100}%` } }))); })),
    h("p.es-hint", {}, "Con teclado: espacio para girar y 1, 2, 3 o 4 para valorar."));
}
