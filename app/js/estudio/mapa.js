/* Mapa conceptual: explorador de un concepto y grafo completo. */
import { GLOSARIO } from "./contenido/glosario.js";
import { btn, chips, circle, fold, h, icon, s, trim } from "./ui.js";
import { BLOCKS, unitById } from "./temas.js";

const byTerm = new Map(GLOSARIO.map((g) => [g.term, g]));
const links = [...new Set(GLOSARIO.flatMap((g) => g.rel.map((r) => [g.term, r].sort().join("|"))))].map((x) => x.split("|"));
const near = new Map(GLOSARIO.map((g) => [g.term, new Set()]));
links.forEach(([a, b]) => { near.get(a).add(b); near.get(b).add(a); });
const color = (t) => BLOCKS[unitById.get(byTerm.get(t).unit).block].color;

let layout = null;
function forces() {   // colocación por fuerzas, una sola vez y siempre igual
  if (layout) return layout;
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const anchors = { teoria: [430, 330], lab: [860, 250], icegrid: [900, 520] };
  const N = GLOSARIO.map((g) => { const u = unitById.get(g.unit); const [x, y] = anchors[u.block]; return { t: g.term, x: x + (r() - 0.5) * 400, y: y + (r() - 0.5) * 400, u }; });
  const at = new Map(N.map((n) => [n.t, n])); const L = links.map(([a, b]) => [at.get(a), at.get(b)]);
  for (let k = 0; k < 420; k++) {
    const heat = 14 * (1 - k / 420) + 0.4; N.forEach((n) => { n.dx = (anchors[n.u.block][0] - n.x) * 0.012; n.dy = (anchors[n.u.block][1] - n.y) * 0.02; });
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = N[i]; const b = N[j]; const dx = a.x - b.x; const dy = (a.y - b.y) * 1.7; const d2 = dx * dx + dy * dy + 40; const f = 5200 / d2; a.dx += dx * f * 0.06; a.dy += dy * f * 0.06; b.dx -= dx * f * 0.06; b.dy -= dy * f * 0.06; }
    for (const [a, b] of L) { const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; const f = (d - 62) * 0.045; a.dx += (dx / d) * f; a.dy += (dy / d) * f; b.dx -= (dx / d) * f; b.dy -= (dy / d) * f; }
    N.forEach((n) => { const l = Math.hypot(n.dx, n.dy) || 1; n.x += (n.dx / l) * Math.min(l, heat); n.y += (n.dy / l) * Math.min(l, heat); });
  }
  const xs = N.map((n) => n.x); const ys = N.map((n) => n.y); const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  N.forEach((n) => { n.x = 70 + ((n.x - x0) / (x1 - x0)) * 1260; n.y = 40 + ((n.y - y0) / (y1 - y0)) * 820; });
  return (layout = { N, L });
}
const wrap = (t) => { const w = t.split(" "); const out = [""]; for (const x of w) { if ((out.at(-1) + " " + x).trim().length > 15 && out.at(-1)) out.push(x); else out[out.length - 1] = `${out.at(-1)} ${x}`.trim(); } return out; };

export function view(root, ctx, start) {
  let cur = byTerm.has(start) ? start : "Sistema distribuido"; const trail = []; let mode = "foco";
  const stage = h("div.es-stage.night.map"); const card = h("aside.es-concept"); const crumbs = h("div.es-crumbs");
  const list = h("datalist", { id: "es-terms" }, GLOSARIO.map((g) => h("option", { value: g.term })));
  const search = h("input", { type: "search", list: "es-terms", placeholder: "Buscar un concepto…", "aria-label": "Buscar un concepto", oninput: () => { const g = GLOSARIO.find((x) => fold(x.term) === fold(search.value.trim())); if (g) { go(g.term); search.value = ""; } } });
  const go = (t) => { if (t !== cur) { trail.push(cur); if (trail.length > 6) trail.shift(); } cur = t; paint(); };
  const tapable = (t) => ({ role: "button", tabindex: 0, "aria-label": t, onclick: () => go(t), onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go(t)) });
  function paint() {
    if (mode === "foco") {
      const around = [...near.get(cur)].sort((a, b) => unitById.get(byTerm.get(a).unit).n - unitById.get(byTerm.get(b).unit).n); const narrow = innerWidth < 700;
      const [W, H, rx, ry] = narrow ? [420, 540, 142, 205] : [900, 520, 330, 195]; const c = [W / 2, H / 2]; const pos = circle(around.length, 0, 0, 1).map(([x, y]) => [c[0] + x * rx, c[1] + y * ry]);
      const node = ([x, y], t, big) => { const l = wrap(t); const w = Math.max(...l.map((z) => z.length)) * (big ? 10.5 : 8) + 30; const hh = l.length * (big ? 21 : 17) + 20; return s("g", { class: `cn ${big ? "big" : ""}`, transform: `translate(${x} ${y})`, ...(big ? {} : tapable(t)) }, s("rect", { x: -w / 2, y: -hh / 2, width: w, height: hh, rx: 14, fill: color(t) }), ...l.map((z, k) => s("text", { y: (k - (l.length - 1) / 2) * (big ? 21 : 17) + 5 }, z))); };
      const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "focus" }); const second = new Set(around);
      around.forEach((t, i) => { svg.append(s("line", { x1: c[0], y1: c[1], x2: pos[i][0], y2: pos[i][1], class: "cl main" })); around.slice(i + 1).forEach((o, k) => { if (near.get(t).has(o) && second.has(o)) { const [a, b] = trim(pos[i], pos[i + 1 + k], 10); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "cl" })); } }); });
      around.forEach((t, i) => svg.append(node(pos[i], t, false))); svg.append(node(c, cur, true)); stage.replaceChildren(svg);
    } else {
      const { N, L } = forces(); const svg = s("svg", { viewBox: "0 0 1400 900", class: "graph" }); const on = near.get(cur);
      L.forEach(([a, b]) => svg.append(s("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `cl ${a.t === cur || b.t === cur ? "main" : ""}` })));
      N.forEach((n) => { const hot = n.t === cur || on.has(n.t); const dim = !ctx.match(n.u); svg.append(s("g", { class: `gn ${hot ? "hot" : ""} ${dim ? "dim" : ""}`, transform: `translate(${n.x} ${n.y})`, ...tapable(n.t) }, s("circle", { r: n.t === cur ? 13 : 5 + Math.min(6, near.get(n.t).size * 0.8), fill: BLOCKS[n.u.block].color }), s("text", { y: -13 }, n.t))); });
      stage.replaceChildren(h("div.es-graph-scroll", { tabindex: 0, role: "region", "aria-label": "Grafo de conceptos" }, svg));
      if (stage.clientWidth < 900) { const n = N.find((x) => x.t === cur); const sc = stage.firstChild; sc.scrollTo(n.x * (svg.getBoundingClientRect().width / 1400) - sc.clientWidth / 2, 0); }
    }
    const g = byTerm.get(cur); const u = unitById.get(g.unit);
    card.replaceChildren(h("p.es-kicker", { style: { color: u.color } }, `${BLOCKS[u.block].name} · ${u.name}`), h("h2", {}, g.term), h("p", {}, g.def), h("h4", {}, "Se relaciona con"), h("div.es-row", {}, [...near.get(cur)].map((t) => btn(t, () => go(t), "small"))), h("a.es-btn.primary", { href: `#/estudio/tema/${u.id}`, html: `${icon("book")} Ir a la lección` }));
    crumbs.replaceChildren(...trail.map((t) => btn(t, () => { trail.splice(trail.lastIndexOf(t)); cur = t; paint(); }, "small")), h("b", {}, cur));
  }
  root.append(h("header.es-head", {}, h("h1", {}, "Mapa conceptual"), h("p", {}, `${GLOSARIO.length} conceptos y ${links.length} relaciones. Toca uno para ponerlo en el centro e ir saltando.`)),
    h("div.es-bar-tools", {}, chips([["foco", "Explorar"], ["todo", "Grafo completo"]], mode, (m) => { mode = m; paint(); }, "Vista"), search, list, btn("Sorpréndeme", () => go(GLOSARIO[Math.floor(Math.random() * GLOSARIO.length)].term))), crumbs, h("div.es-map-wrap", {}, stage, card),
    h("div.es-legend", { html: Object.values(BLOCKS).map((b) => `<span style="--c:${b.color}">${b.name}</span>`).join("") }));
  paint();
}
