/* Aventura: cinco mundos y 21 niveles, cada uno con sus recursos y un jefe final. */
import { resolve } from "./actividades/index.js";
import { draw, runQuiz } from "./practica.js";
import * as store from "./store.js";
import { cardIds, cardsOf } from "./tarjetas.js";
import { LEVELS, WORLDS } from "./temas.js";
import { btn, calm, confetti, h, icon, iconPath, plural, s } from "./ui.js";

const worldOf = (unit) => WORLDS.find((w) => w.units.includes(unit));
export function unlocked(unit) {
  if (store.get().open) return true;
  const w = worldOf(unit); const i = w.units.indexOf(unit);
  return i === 0 || Boolean(store.get().stars[w.units[i - 1]]) || Boolean(store.get().stars[unit]);
}
const starRow = (n) => h("span.es-stars", { "aria-label": plural(n, "estrella", "estrellas"), html: [0, 1, 2].map((i) => icon("star", i < n ? "on" : "")).join("") });

/* Un bicho por mundo, dibujado con formas sencillas */
const eye = (x, y, r = 7) => [s("circle", { cx: x, cy: y, r, fill: "#fff" }), s("circle", { cx: x + 1.5, cy: y + 1, r: r / 2, fill: "#111827", class: "pupil" })];
const BEASTS = {
  puerto: () => [s("path", { d: "M30 128q-14-26 6-30M50 132q-8-22 0-34M100 132q8-22 0-34M120 128q14-26-6-30M75 134v-30", stroke: "#7c3aed", "stroke-width": 11, fill: "none", "stroke-linecap": "round", class: "limb" }), s("path", { d: "M28 78a47 50 0 0 1 94 0q0 34-47 34T28 78z", fill: "#8b5cf6" }), ...eye(58, 72, 10), ...eye(94, 72, 10), s("path", { d: "M62 94q13 10 27 0", stroke: "#2e1065", "stroke-width": 4, fill: "none" })],
  taller: () => [s("circle", { cx: 75, cy: 78, r: 50, fill: "#111827" }), s("circle", { cx: 75, cy: 78, r: 40, fill: "none", stroke: "#374151" }), s("circle", { cx: 75, cy: 78, r: 30, fill: "none", stroke: "#374151" }), s("circle", { cx: 75, cy: 78, r: 20, fill: "#f59e0b" }), ...eye(68, 74, 6), ...eye(84, 74, 6), s("path", { d: "M68 87h15", stroke: "#111827", "stroke-width": 3 }), s("path", { d: "M25 72a50 50 0 0 1 100 0", stroke: "#0f766e", "stroke-width": 8, fill: "none" }), s("rect", { x: 14, y: 66, width: 18, height: 32, rx: 8, fill: "#0f766e" }), s("rect", { x: 118, y: 66, width: 18, height: 32, rx: 8, fill: "#0f766e" })],
  observatorio: () => [s("path", { d: "M35 130q0-44 40-44t40 44z", fill: "#7f1d1d" }), s("circle", { cx: 75, cy: 70, r: 28, fill: "#fcd9bd" }), s("path", { d: "M42 62q33-34 66 0l-6-24q-27-16-54 0z", fill: "#7f1d1d" }), s("path", { d: "M75 34l4 8 9 1-6 6 1 9-8-4-8 4 1-9-6-6 9-1z", fill: "#fbbf24" }), ...eye(65, 70, 6), ...eye(87, 70, 6), s("path", { d: "M58 84q8-6 17 0 9-6 17 0", stroke: "#3f1d0b", "stroke-width": 6, fill: "none", "stroke-linecap": "round" })],
  ciudad: () => [s("path", { d: "M32 130V72a43 44 0 0 1 86 0v58l-14-12-14 12-15-12-14 12-15-12z", fill: "#e0f2fe", opacity: 0.92 }), ...eye(60, 74, 10), ...eye(94, 74, 10), s("ellipse", { cx: 76, cy: 98, rx: 8, ry: 10, fill: "#0c4a6e" }), s("path", { d: "M104 40a9 9 0 1 1 8 13v18m0-8h8", stroke: "#fbbf24", "stroke-width": 5, fill: "none" })],
  glaciar: () => [s("path", { d: "M75 22l44 34-8 60-36 18-36-18-8-60z", fill: "#93c5fd" }), s("path", { d: "M75 22l0 112M31 56l44 24 44-24", stroke: "#dbeafe", "stroke-width": 2, fill: "none" }), ...eye(58, 72, 9), ...eye(94, 72, 9), s("path", { d: "M56 100l8-7 8 7 8-7 8 7 8-7", stroke: "#1e3a8a", "stroke-width": 4, fill: "none" })],
};
export const beast = (world, cls = "") => s("svg", { viewBox: "0 0 150 145", class: `es-beast ${cls}`, "aria-hidden": "true" }, ...BEASTS[world]());

/* Decorado de cada mundo: textura SVG de fondo */
const rand = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function scenery(id, w = 1200, hh = 330) {
  const r = rand(id.length * 977 + 13); const out = [];
  if (id === "puerto") { for (let k = 0; k < 5; k++) { const y = 150 + k * 40; let d = `M-60 ${y}`; for (let x = -60; x < w + 60; x += 60) d += `q15 -16 30 0t30 0`; out.push(s("path", { d, class: "wave", style: `animation-delay:${-k * 1.3}s`, stroke: "#7dd3fc", "stroke-opacity": 0.12 + k * 0.05, fill: "none", "stroke-width": 3 })); } out.push(s("path", { class: "boat", d: "M640 92h90l-16 28h-58zM682 88V40l34 40z", fill: "#fef3c7", opacity: 0.7 })); }
  if (id === "taller") { for (let k = 0; k < 40; k++) { const v = 20 + r() * 90; out.push(s("rect", { class: "eq", style: `animation-delay:${-r() * 2}s`, x: 12 + k * 30, y: hh - v, width: 18, height: v, rx: 4, fill: "#5eead4", opacity: 0.14 })); } for (const [x, y, q] of [[760, 90, 62], [150, 250, 44]]) for (let c = q; c > 8; c -= 9) out.push(s("circle", { cx: x, cy: y, r: c, fill: "none", stroke: "#99f6e4", "stroke-opacity": 0.22 })); }
  if (id === "observatorio") { const pts = Array.from({ length: 70 }, () => [r() * w, r() * hh]); pts.forEach(([x, y], k) => out.push(s("circle", { class: k % 5 ? "" : "twinkle", style: `animation-delay:${-r() * 3}s`, cx: x, cy: y, r: 0.8 + r() * 1.8, fill: "#fef9c3", opacity: 0.75 }))); for (let k = 0; k < 14; k++) { const a = pts[k * 4]; const near = pts.filter((p) => p !== a).sort((p, q) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(q[0] - a[0], q[1] - a[1]))[1]; out.push(s("line", { x1: a[0], y1: a[1], x2: near[0], y2: near[1], stroke: "#fde68a", "stroke-opacity": 0.28 })); } out.push(s("circle", { cx: 760, cy: 70, r: 34, fill: "#fef3c7", opacity: 0.85 }), s("circle", { cx: 774, cy: 62, r: 30, fill: "#2a1140" })); }
  if (id === "ciudad") { let x = 0; while (x < w) { const bw = 40 + r() * 50; const bh = 60 + r() * 150; out.push(s("rect", { x, y: hh - bh, width: bw - 6, height: bh, fill: "#0b1b33", opacity: 0.55 })); for (let a = 8; a < bw - 16; a += 13) for (let b = 12; b < bh - 10; b += 18) if (r() > 0.55) out.push(s("rect", { class: r() > 0.9 ? "twinkle" : "", x: x + a, y: hh - bh + b, width: 6, height: 8, fill: "#fcd34d", opacity: 0.5 })); x += bw; } }
  if (id === "glaciar") { for (let k = 0; k < 9; k++) { const x = k * 150 - 40; const t = 70 + r() * 110; out.push(s("path", { d: `M${x} ${hh}L${x + 95} ${t}L${x + 210} ${hh}z`, fill: "#e0f2fe", opacity: 0.1 }), s("path", { d: `M${x + 95} ${t}l-22 40 16-8 10 14 12-14 14 6z`, fill: "#fff", opacity: 0.45 })); } for (let k = 0; k < 36; k++) out.push(s("circle", { class: "snow", style: `animation-delay:${-r() * 9}s;animation-duration:${6 + r() * 6}s`, cx: r() * w, cy: -8, r: 1.2 + r() * 2.2, fill: "#fff", opacity: 0.7 })); }
  return s("svg", { viewBox: `0 0 ${w} ${hh}`, preserveAspectRatio: "xMidYMax slice", class: "es-scene", "aria-hidden": "true" }, ...out);
}

function worldBand(w, ctx) {
  const n = w.units.length; const wide = innerWidth >= 760; const [W, H] = wide ? [1000, 210] : [340, 118 * n];
  const pos = w.units.map((_, i) => (wide ? [90 + (820 * i) / Math.max(1, n - 1), i % 2 ? 66 : 138] : [i % 2 ? 232 : 108, 56 + i * 118]));
  const d = pos.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = pos[i - 1]; return wide ? `C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x} ${y}` : `C${a} ${(b + y) / 2} ${x} ${(b + y) / 2} ${x} ${y}`; }).join("");
  const reach = w.units.filter((u) => unlocked(u)).length;
  const map = h("div.es-path", { style: { "aspect-ratio": `${W}/${H}` } }, s("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, s("path", { d, class: "road" }), s("path", { d, class: "done", pathLength: 100, "stroke-dasharray": `${n > 1 ? ((reach - 1) / (n - 1)) * 100 : 100} 100` })));
  w.units.forEach((id, i) => {
    const u = ctx.units.get(id); const open = unlocked(id); const st = store.get().stars[id] || 0; const boss = i === n - 1;
    map.append(h("a.es-level", { href: `#/estudio/aventura/${id}`, class: `${open ? "" : "locked"} ${st ? "won" : ""} ${boss ? "boss" : ""} ${open && !st ? "now" : ""}`, style: { left: `${(pos[i][0] / W) * 100}%`, top: `${(pos[i][1] / H) * 100}%` }, "aria-label": `Nivel ${u.n}: ${u.name}. ${open ? plural(st, "estrella", "estrellas") : "Bloqueado"}` },
      h("span.es-level-b", { html: `<svg viewBox="0 0 24 24"><path d="${iconPath(open ? u.icon : "lock")}"/></svg>` }), h("b", {}, u.name), starRow(st)));
  });
  const stars = w.units.reduce((a, u) => a + (store.get().stars[u] || 0), 0);
  return h("section.es-world", { class: `w-${w.id}` }, scenery(w.id), h("div.es-world-in", {}, h("header", {}, h("div", {}, h("p.es-kicker", {}, `Mundo ${WORLDS.indexOf(w) + 1} · Parcial ${w.parcial}`), h("h2", {}, w.name), h("p", {}, w.text)), h("div.es-world-boss", {}, beast(w.id), h("small", {}, w.boss), h("b", { html: `${icon("star", "on")} ${stars}/${n * 3}` }))), map));
}

export function view(root, ctx, unit) {
  if (unit) return level(root, ctx, unit);
  const data = store.get(); const rk = store.rank(); const earned = store.BADGES.filter(([id]) => data.badges[id]).length;
  const worlds = WORLDS.filter((w) => w.units.some((u) => ctx.match(ctx.units.get(u))));
  const next = LEVELS.map((l) => ctx.units.get(l.unit)).find((u) => ctx.match(u) && unlocked(u.id) && !data.stars[u.id]);
  root.append(
    h("header.es-quest", {}, h("div.es-rank", {}, h("span.es-rank-n", {}, String(rk.n)), h("div", {}, h("p.es-kicker", {}, "Tu rango"), h("h1", {}, rk.name), h("span.es-bar", {}, h("i", { style: { width: `${rk.pct}%` } })), h("small", {}, rk.to ? `${data.xp} XP · faltan ${rk.to - data.xp} para «${rk.next}»` : `${data.xp} XP · rango máximo`))),
      h("dl", {}, h("div", {}, h("dt", {}, "Estrellas"), h("dd", {}, `${Object.values(data.stars).reduce((a, b) => a + b, 0)}/63`)), h("div", {}, h("dt", {}, "Racha"), h("dd", {}, plural(store.streak(), "día", "días"))), h("div", {}, h("dt", {}, "Insignias"), h("dd", {}, `${earned}/${store.BADGES.length}`))),
      next ? h("a.es-btn.primary.big", { href: `#/estudio/aventura/${next.id}`, html: `${icon("play")} Jugar: ${next.name}` }) : null),
    ...worlds.map((w) => worldBand(w, ctx)),
    h("div.es-row", {}, h("label.es-switch", {}, h("input", { type: "checkbox", checked: data.open, onchange: (e) => { data.open = e.target.checked; store.save(); ctx.refresh(); } }), h("span", {}, "Abrir todos los niveles sin ir en orden"))),
    h("h2", {}, "Insignias"),
    h("div.es-badges", {}, store.BADGES.map(([id, name, text, ic]) => h("div.es-badge", { class: data.badges[id] ? "on" : "" }, h("span", { html: icon(data.badges[id] ? ic : "lock") }), h("strong", {}, name), h("small", {}, text)))));
}

function level(root, ctx, id) {
  const u = ctx.units.get(id);
  if (!u) return root.append(h("p.es-empty", {}, "Ese nivel no existe."));
  const w = worldOf(id); const data = store.get(); const open = unlocked(id); const st = data.stars[id] || 0; const boss = w.units.at(-1) === id;
  const read = store.readCount(u); const seen = cardIds(id).filter((c) => store.cardState(c)).length;
  const step = (n, done, title, text, href, ic) => h("a.es-step", { href, class: done ? "done" : "" }, h("i", { html: done ? icon("check") : String(n) }), h("span", { html: icon(ic) }), h("div", {}, h("strong", {}, title), h("small", {}, text)));
  const arena = h("div");
  document.title = `Nivel ${u.n}: ${u.name} · Estudio`;
  root.append(h("a.es-back", { href: "#/estudio/aventura", html: `${icon("prev")} Mapa de la aventura` }),
    h("section.es-world.level", { class: `w-${w.id}` }, scenery(w.id), h("div.es-world-in", {}, h("header", {}, h("div", {}, h("p.es-kicker", {}, `${w.name} · nivel ${u.n} de 21`), h("h1", {}, u.name), h("p", {}, u.lead), starRow(st)), h("div.es-world-boss", {}, beast(w.id))))));
  if (!open) { root.append(h("div.es-panel", {}, h("p", {}, "Este nivel se abre al ganar al menos una estrella en el anterior."), h("div.es-row", {}, h("a.es-btn.primary", { href: `#/estudio/aventura/${w.units[w.units.indexOf(id) - 1]}` }, "Ir al nivel anterior"), btn("Abrir todos los niveles", () => { data.open = true; store.save(); ctx.refresh(); })))); return; }
  const acts = u.acts.map((a) => [a, resolve(a)]);
  root.append(h("div.es-quest-steps", {},
    step(1, read === u.sections.length, "Aprende", `Lección: ${read} de ${u.sections.length} secciones leídas`, `#/estudio/tema/${id}`, "book"),
    ...acts.slice(0, 3).map(([a, r], k) => step(k + 2, false, r.title, r.act.desc, `#/estudio/actividades/${a}`, r.act.icon)),
    step(acts.slice(0, 3).length + 2, seen >= cardsOf(id).length, "Memoriza", `${seen} de ${cardsOf(id).length} tarjetas vistas`, `#/estudio/tarjetas/${id}`, "cards"),
    u.sim ? step(acts.slice(0, 3).length + 3, false, "Ejecuta", "Míralo funcionar en el simulador", `#/simulador/${u.sim}`, "play") : null), arena);

  const pool = (boss ? w.units : [id]).flatMap((x) => ctx.units.get(x).questions);
  const N = Math.min(8, pool.filter((q) => q.playable).length);
  const name = boss ? w.boss : `Guardián de ${u.name}`;
  function lobby() {
    arena.replaceChildren(h("section.es-arena", { class: `w-${w.id}` }, beast(w.id, "idle"), h("div", {}, h("p.es-kicker", {}, boss ? "Jefe del mundo" : "Jefe del nivel"), h("h2", {}, name), h("p", {}, `${N} preguntas${boss ? " de todo el mundo" : ""} y 3 vidas. Sin fallos, tres estrellas; con uno, dos; con dos, una.`), btn(`${icon("bolt")} Combatir`, fight, "primary big"))));
  }
  function fight() {
    const b = beast(w.id, "idle"); const hp = h("span.es-hp", {}, h("i")); const box = h("div.es-panel");
    arena.replaceChildren(h("section.es-arena.fight", { class: `w-${w.id}` }, b, h("div", {}, h("strong", {}, name), hp)), box);
    arena.scrollIntoView({ block: "start", behavior: calm() ? "instant" : "smooth" });
    runQuiz(box, draw(pool, N), ctx, { lives: 3, onProgress: (ok, { ok: hits }) => { hp.firstChild.style.width = `${100 - (hits / N) * 100}%`; b.setAttribute("class", "es-beast"); void b.getBoundingClientRect(); b.setAttribute("class", `es-beast ${ok ? "hit" : "attack"}`); }, onDone: ({ dead, wrong }) => {
      const got = dead ? 0 : 3 - wrong.length;
      if (got) { store.setStars(id, got); confetti(got * 50); b.setAttribute("class", "es-beast dead"); }
      const k = w.units.indexOf(id); const nx = w.units[k + 1] || WORLDS[WORLDS.indexOf(w) + 1]?.units[0];
      box.replaceChildren(h("div.es-result", {}, got ? starRow(got) : null, h("h3", {}, got ? "¡Has ganado!" : "Te has quedado sin vidas"), h("p", {}, got ? `${N - wrong.length} de ${N} aciertos.` : "Repasa las falladas y vuelve a intentarlo: las preguntas cambian."),
        wrong.length ? h("ul.es-wrong", {}, wrong.map((q) => h("li", {}, q.text, h("br"), h("strong", {}, "Correcta: "), q.options.filter((o) => o.ok).map((o) => o.text).join(" · "), " ", q.ref ? btn(`Ver p. ${q.ref.page}`, () => ctx.openPage(q.ref.deck, q.ref.page), "small") : null))) : null,
        h("div.es-row.center", {}, btn(got ? "Mejorar" : "Revancha", fight, got ? "" : "primary"), got && nx ? h("a.es-btn.primary", { href: `#/estudio/aventura/${nx}` }, "Siguiente nivel") : null, h("a.es-btn", { href: "#/estudio/aventura" }, "Ver el mapa"))));
    } });
  }
  lobby();
}
