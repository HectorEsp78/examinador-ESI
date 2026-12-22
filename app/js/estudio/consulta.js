/* Consulta rápida: buscador, comparativas, repaso de laboratorio, glosario, chuletas y radar. */
import { ACTS } from "./actividades/index.js";
import { GLOSARIO } from "./contenido/glosario.js";
import { blockHtml, inline, parse, tableHtml } from "./md.js";
import { CARDS } from "./tarjetas.js";
import { BLOCKS, radar, UNITS, unitById } from "./temas.js";
import { btn, chips, esc, fold, h, icon, plural } from "./ui.js";

const TABS = [["buscar", "Buscar"], ["comparativas", "Comparativas"], ["laboratorio", "Tablas de laboratorio"], ["glosario", "Glosario"], ["chuletas", "Chuletas"], ["radar", "Qué cae más"]];

export function view(root, ctx, tab = "buscar", arg = "") {
  if (!TABS.some(([t]) => t === tab)) tab = "buscar";
  root.append(h("header.es-head", {}, h("h1", {}, "Consulta"), h("p", {}, "Todo lo que se consulta en segundos: tablas, definiciones y resúmenes para imprimir.")), h("nav.es-tabs", { "aria-label": "Apartados de consulta" }, TABS.map(([t, n]) => h("a", { href: `#/estudio/consulta/${t}`, "aria-current": t === tab ? "page" : null }, n))));
  const body = h("div"); root.append(body);
  ({ buscar, comparativas, laboratorio, glosario, chuletas, radar: radarView })[tab](body, ctx, arg);
}

const strip = (md) => md.replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*/g, "")).replace(/^[?+\-=@>|#]+ ?/gm, "").replace(/[*`|]/g, " ").replace(/\s+/g, " ");
let index = null;
function buildIndex(ctx) {
  if (index) return index;
  index = [];
  for (const u of ctx.units.values()) for (const x of u.sections) index.push({ kind: "Lección", title: x.title, sub: u.name, text: strip(x.md), href: `#/estudio/tema/${u.id}/${x.id}`, icon: u.icon, color: u.color });
  GLOSARIO.forEach((g) => index.push({ kind: "Concepto", title: g.term, sub: unitById.get(g.unit).name, text: g.def, href: `#/estudio/mapa/${encodeURIComponent(g.term)}`, icon: "graph", color: unitById.get(g.unit).color }));
  CARDS.forEach((c) => index.push({ kind: "Tarjeta", title: strip(c.q), sub: unitById.get(c.unit).name, text: strip(c.a), href: `#/estudio/tarjetas/${c.unit}`, icon: "cards", color: unitById.get(c.unit).color }));
  ACTS.forEach((a) => index.push({ kind: "Actividad", title: a.title, sub: "Actividad", text: a.desc, href: `#/estudio/actividades/${a.id}`, icon: a.icon, color: "#b45309" }));
  index.forEach((x) => { x.ft = fold(x.title); x.fx = fold(x.text); });
  return index;
}
export function find(ctx, query, max = 40) {
  const words = fold(query).split(/\s+/).filter((w) => w.length > 1); if (!words.length) return [];
  return buildIndex(ctx).map((x) => { let sc = 0; for (const w of words) { const t = x.ft.includes(w); const b = x.fx.includes(w); if (!t && !b) return null; sc += (t ? 10 : 0) + (x.ft.startsWith(w) ? 5 : 0) + (b ? 1 : 0); } return { x, sc: sc + ({ Concepto: 3, Lección: 2, Actividad: 1 }[x.kind] || 0) }; }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, max).map((r) => r.x);
}
function excerpt(x, query) {
  const w = fold(query).split(/\s+/).find((q) => q.length > 1 && x.fx.includes(q)); const at = w ? x.fx.indexOf(w) : 0; const a = Math.max(0, at - 50); const t = x.text.slice(a, a + 170);
  const k = at - a; return w && x.fx.length === x.text.length ? `${a ? "…" : ""}${esc(t.slice(0, k))}<mark>${esc(t.slice(k, k + w.length))}</mark>${esc(t.slice(k + w.length))}…` : `${esc(t)}…`;
}
function buscar(body, ctx, arg) {
  const out = h("div.es-found", { "aria-live": "polite" });
  const input = h("input.es-big", { type: "search", placeholder: "Por ejemplo: quórum, ObjectNotExist, marca, idempotente…", "aria-label": "Buscar en Estudio", oninput: () => run() });
  const run = () => { const q = input.value.trim(); const r = find(ctx, q); out.replaceChildren(...(q.length < 2 ? [h("p.es-hint", {}, "Escribe al menos dos letras. Busca en lecciones, conceptos, tarjetas y actividades.")] : r.length ? r.map((x) => h("a.es-hit", { href: x.href, style: { "--c": x.color } }, h("span", { html: icon(x.icon) }), h("div", {}, h("strong", {}, x.title), h("small", {}, `${x.kind} · ${x.sub}`), h("p", { html: excerpt(x, q) })))) : [h("p.es-empty", {}, `Nada con «${q}». Prueba con una palabra más corta.`)])); };
  input.value = arg; body.append(input, out); run(); if (innerWidth > 760) input.focus({ preventScroll: true });
}

function hidden(tables) {
  const box = h("div"); let on = false;
  const toggle = btn("Tapar celdas para practicar", () => { on = !on; box.classList.toggle("quiz", on); box.querySelectorAll("td.seen").forEach((c) => c.classList.remove("seen")); toggle.textContent = on ? "Destapar todo" : "Tapar celdas para practicar"; box.querySelectorAll("td:not(:first-child)").forEach((c) => { if (on) { c.tabIndex = 0; c.setAttribute("role", "button"); c.setAttribute("aria-label", "Celda tapada, pulsa para verla"); } else ["tabindex", "role", "aria-label"].forEach((a) => c.removeAttribute(a)); }); }, "primary");
  const show = (e) => { const c = e.target.closest("td:not(:first-child)"); if (on && c) { c.classList.toggle("seen"); if (c.classList.contains("seen")) c.removeAttribute("aria-label"); } };
  box.addEventListener("click", show); box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { if (on && e.target.tagName === "TD") { e.preventDefault(); show(e); } } });
  tables.forEach((t) => box.append(h("section.es-cmp", {}, h("h3", {}, t.title), t.unit ? h("a", { href: `#/estudio/tema/${t.unit.id}/${t.sec}` }, t.unit.name) : null, h("div", { html: t.html }))));
  return h("div", {}, h("div.es-row", {}, toggle, h("span.es-hint", {}, "Con las celdas tapadas, intenta decirlas y toca para comprobar.")), box);
}
function tables(ctx, all) {
  const out = [];
  for (const u of ctx.units.values()) if (ctx.match(u)) for (const x of u.sections) for (const b of parse(x.md)) if (b.k === "table" && (b.title || all)) out.push({ title: b.title || x.title, unit: u, sec: x.id, html: tableHtml(b.rows) });
  return out;
}
function comparativas(body, ctx) { const t = tables(ctx, false); body.append(t.length ? hidden(t) : h("p.es-empty", {}, "Las comparativas son de teoría. Cambia el filtro a «Todo» o «Teoría», o mira las tablas de laboratorio.")); }
function laboratorio(body, ctx) { body.append(hidden(ctx.repaso.flatMap((r) => parse(r.md).filter((b) => b.k === "table").map((b) => ({ title: b.title || r.t, html: tableHtml(b.rows) }))))); }

function glosario(body, ctx) {
  const out = h("dl.es-gloss"); const input = h("input.es-big", { type: "search", placeholder: "Filtrar por nombre o definición", "aria-label": "Filtrar glosario", oninput: () => run() });
  const run = () => { const q = fold(input.value.trim()); const l = GLOSARIO.filter((g) => ctx.match(unitById.get(g.unit)) && fold(`${g.term} ${g.def}`).includes(q)).sort((a, b) => a.term.localeCompare(b.term, "es")); out.replaceChildren(...l.map((g) => h("div", { style: { "--c": unitById.get(g.unit).color } }, h("dt", {}, h("a", { href: `#/estudio/mapa/${encodeURIComponent(g.term)}` }, g.term)), h("dd", {}, g.def, h("small", {}, unitById.get(g.unit).name))))); if (!l.length) out.append(h("p.es-empty", {}, "Ningún término coincide.")); };
  body.append(input, out); run();
}

function chuletas(body, ctx) {
  let pick = UNITS.filter((u) => ctx.match(u)).map((u) => u.id); const sheet = h("div.es-cheat");
  const paint = () => {
    sheet.replaceChildren(...pick.map((id) => { const u = ctx.units.get(id); const cards = CARDS.filter((c) => c.unit === id);
      const notes = u.sections.flatMap((x) => parse(x.md).filter((b) => b.k === "note" && (b.kind === "CLAVE" || b.kind === "TRAMPA")));
      return h("section", { style: { "--c": u.color } }, h("h2", {}, u.title), h("ul", {}, notes.map((b) => h("li", { class: b.kind === "TRAMPA" ? "trap" : "", html: `${b.title ? `<strong>${inline(b.title)}.</strong> ` : ""}${parse(b.body).map((x) => (x.k === "p" ? inline(x.text) : blockHtml(x))).join(" ")}` }))), h("h3", {}, "En una línea"), h("dl", {}, cards.map((c) => h("div", {}, h("dt", { html: inline(c.q) }), h("dd", { html: inline(c.a) }))))); }));
  };
  body.append(h("div.es-row.noprint", {}, chips([["f", "Todo lo filtrado"], ...UNITS.filter((u) => ctx.match(u)).map((u) => [u.id, u.name])], "f", (v) => { pick = v === "f" ? UNITS.filter((u) => ctx.match(u)).map((u) => u.id) : [v]; paint(); }, "Tema"), btn(`${icon("print")} Imprimir o guardar en PDF`, () => window.print(), "primary")), sheet);
  paint();
}

function radarView(body, ctx) {
  const rows = radar(ctx.units).filter((r) => ctx.match(r.unit)); const max = rows[0]?.n || 1; const by = new Map();
  rows.forEach((r) => { const e = by.get(r.unit.id) || { u: r.unit, n: 0 }; e.n += r.n; by.set(r.unit.id, e); });
  if (!rows.length) return body.append(h("p.es-empty", {}, "El radar usa los exámenes de teoría de otros años. Cambia el filtro a «Todo» o «Teoría»."));
  const units = [...by.values()].sort((a, b) => b.n - a.n); const um = units[0].n;
  body.append(h("p.es-lead", {}, `Cuenta ${rows.reduce((a, r) => a + r.n, 0)} preguntas de exámenes reales enlazadas con la página que las explica. Es lo que ha caído, no una garantía de lo que caerá.`),
    h("h3", {}, "Por tema"), h("div.es-hbars", {}, units.map((e) => h("a", { href: `#/estudio/tema/${e.u.id}`, style: { "--c": BLOCKS.teoria.color } }, h("span", {}, e.u.name), h("i", {}, h("b", { style: { width: `${(e.n / um) * 100}%` } })), h("em", {}, String(e.n))))),
    h("h3", {}, "Las 25 secciones más preguntadas"), h("ol.es-radar", {}, rows.slice(0, 25).map((r, i) => h("li", {}, h("a", { href: `#/estudio/tema/${r.unit.id}/${r.section.id}` }, h("b", {}, String(i + 1)), h("div", {}, h("strong", {}, r.section.title), h("small", {}, `${r.unit.name} · ${plural(r.exams, "examen", "exámenes")}, el último de ${r.years.at(-1)}`), h("span.es-bar", {}, h("i", { style: { width: `${(r.n / max) * 100}%` } }))), h("em", {}, String(r.n)))))));
}
