/* Relojes lógicos, cortes, retículo, sincronización física y snapshot. */
import { berkeley, clocks, cristian, cutProblems, lattice, pick, randomDiagram, relation, rnd, snapshotWorld } from "../logica.js";
import { arrowDefs, btn, chips, h, s, slider, verdict } from "../ui.js";
import { challenge } from "../practica.js";

const COLORS = ["#8b1e3f", "#0f766e", "#1d4ed8", "#b45309"];
const W = 720;
const X0 = 60;
const X = (x) => X0 + x * (W - X0 - 30);
const Y = (p, gap = 78) => 48 + p * gap;
const letter = (events) => {
  const names = new Map();
  const counts = {};
  [...events].sort((a, b) => a.x - b.x).forEach((e) => { counts[e.p] = (counts[e.p] || 0) + 1; names.set(e.id, `${"abcdefgh"[e.p]}${counts[e.p]}`); });
  return names;
};

/* Dibuja un diagrama espacio-tiempo. label(e) devuelve el texto bajo cada evento. */
function diagram(d, { label = () => "", cut = null, marks = {}, onevent = null, bad = [], transit = [] } = {}) {
  const info = clocks(d.n, d.events, d.messages);
  const names = letter(d.events);
  const height = Y(d.n - 1) + 52;
  const svg = s("svg", { viewBox: `0 0 ${W} ${height}`, class: "es-dia", role: "img", "aria-label": `Diagrama con ${d.n} procesos, ${d.events.length} eventos y ${d.messages.length} mensajes` }, arrowDefs("dia-arr", "#667085"), arrowDefs("dia-bad", "#c62828"), arrowDefs("dia-tr", "#b45309"));
  for (let p = 0; p < d.n; p++) svg.append(s("line", { x1: X0 - 16, x2: W - 12, y1: Y(p), y2: Y(p), class: "axis" }), s("text", { x: 8, y: Y(p) + 5, class: "pname", fill: COLORS[p] }, `p${p + 1}`));
  if (cut) {
    const pts = cut.map((k, p) => {
      const mine = d.events.filter((e) => e.p === p).sort((a, b) => a.x - b.x);
      const left = k ? X(mine[k - 1].x) : X0 - 14;
      const right = k < mine.length ? X(mine[k].x) : W - 14;
      return [k === 0 ? left + 8 : (left + right) / 2, Y(p)];
    });
    svg.append(s("polygon", { class: "past", points: [`0,0`, `${pts[0][0]},0`, ...pts.map((q) => q.join()), `${pts.at(-1)[0]},${height}`, `0,${height}`].join(" ") }), s("polyline", { class: "cut", points: [`${pts[0][0]},0`, ...pts.map((q) => q.join()), `${pts.at(-1)[0]},${height}`].join(" ") }));
  }
  const at = new Map(d.events.map((e) => [e.id, [X(e.x), Y(e.p)]]));
  for (const m of d.messages) {
    const [a, b] = [at.get(m[0]), at.get(m[1])];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = (l - 10) / l;
    const cls = bad.includes(m) ? "bad" : transit.includes(m) ? "tr" : "arr";
    svg.append(s("line", { x1: a[0], y1: a[1], x2: a[0] + (b[0] - a[0]) * k, y2: a[1] + (b[1] - a[1]) * k, class: `msg ${cls}`, "marker-end": `url(#dia-${cls})` }));
  }
  for (const e of d.events) {
    const [x, y] = at.get(e.id);
    const g = s("g", { class: `ev ${marks[e.id] || ""}`, ...(onevent ? { tabindex: 0, role: "button", "aria-label": `Evento ${names.get(e.id)}`, onclick: (ev) => { ev.stopPropagation(); onevent(e); }, onkeydown: (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), onevent(e)) } : {}) },
      onevent ? s("circle", { cx: x, cy: y, r: 18, fill: "transparent" }) : null, s("circle", { cx: x, cy: y, r: 8, fill: COLORS[e.p], class: "dot" }), s("text", { x, y: y - 14, class: "ename" }, names.get(e.id)), s("text", { x, y: y + 25, class: "eclock" }, label(e, info)));
    svg.append(g);
  }
  return { svg, info, names };
}
const vec = (v) => `(${v.join(",")})`;
const BASE = { n: 3, events: [[0, 0, 0.1], [1, 0, 0.25], [2, 1, 0.38], [3, 1, 0.55], [4, 2, 0.2], [5, 2, 0.72], [6, 0, 0.85]].map(([id, p, x]) => ({ id, p, x })), messages: [[1, 2], [3, 5]] };

const relojes = {
  id: "relojes", title: "Laboratorio de relojes", desc: "Crea eventos, une mensajes y mira cómo cambian Lamport y los vectores.", icon: "clock", units: ["t5"],
  mount(root) {
    let d = structuredClone(BASE);
    let mode = "vector";
    let tool = "mirar";
    let from = null;
    let sel = [];
    const stage = h("div.es-stage.paper");
    const out = h("div.es-verdict.info", { role: "status" });
    const say = (t) => verdict(out, null, t);
    const fits = (next) => { try { clocks(next.n, next.events, next.messages); return true; } catch { return false; } };
    function paint() {
      const marks = {};
      sel.forEach((id) => (marks[id] = "sel"));
      if (from !== null) marks[from] = "sel";
      const { svg, info, names } = diagram(d, { marks, onevent: tap, label: (e, i) => (mode === "lamport" ? i.get(e.id).L : mode === "vector" ? vec(i.get(e.id).V) : "") });
      svg.addEventListener("click", (ev) => {
        if (tool !== "evento") return;
        const box = svg.getBoundingClientRect();
        const x = ((ev.clientX - box.left) / box.width) * W;
        const y = ((ev.clientY - box.top) / box.height) * svg.viewBox.baseVal.height;
        const p = Math.max(0, Math.min(d.n - 1, Math.round((y - 48) / 78)));
        const t = (x - X0) / (W - X0 - 30);
        if (t < 0 || t > 1) return;
        if (d.events.length >= 18) return say("Con 18 eventos ya no se lee. Borra alguno.");
        if (d.events.some((e) => e.p === p && Math.abs(e.x - t) < 0.05)) return say("Demasiado cerca de otro evento.");
        d.events.push({ id: Math.max(-1, ...d.events.map((e) => e.id)) + 1, p, x: t });
        paint();
      });
      stage.replaceChildren(svg);
      if (sel.length === 2) {
        const [a, b] = sel.map((id) => [names.get(id), info.get(id)]);
        const r = relation(a[1].V, b[1].V);
        const lam = a[1].L === b[1].L ? "iguales" : a[1].L < b[1].L ? `${a[1].L} < ${b[1].L}` : `${a[1].L} > ${b[1].L}`;
        say(`<strong>${a[0]} ${r === "||" ? "∥" : r === "->" ? "→" : "←"} ${b[0]}</strong>. V(${a[0]}) = ${vec(a[1].V)} y V(${b[0]}) = ${vec(b[1].V)}: ${r === "||" ? "cada uno gana en alguna casilla, así que son <strong>concurrentes</strong>" : "uno es menor o igual en todas las casillas, así que hay <strong>causalidad</strong>"}. Lamport da ${lam}${r === "||" ? ", y eso por sí solo no te habría dicho que son concurrentes" : ""}.`);
      }
    }
    function tap(e) {
      if (tool === "borrar") {
        d.events = d.events.filter((x) => x.id !== e.id);
        d.messages = d.messages.filter((m) => !m.includes(e.id));
        sel = []; from = null;
        return paint();
      }
      if (tool === "mensaje") {
        if (from === null) { from = e.id; say("Ahora toca el evento que lo recibe."); return paint(); }
        const a = d.events.find((x) => x.id === from);
        const next = { ...d, messages: [...d.messages, [from, e.id]] };
        const busy = d.messages.some((m) => m.includes(from) || m.includes(e.id));
        from = null;
        if (a.id === e.id) say("Un mensaje va de un evento a otro distinto.");
        else if (a.p === e.p) say("El mensaje tiene que ir a otro proceso.");
        else if (busy) say("Cada evento envía o recibe un solo mensaje. Usa otro evento.");
        else if (e.x <= a.x || !fits(next)) say("No se puede recibir antes de enviar: la recepción tiene que quedar a la derecha.");
        else { d = next; say("Mensaje creado: la recepción toma el máximo y suma 1."); }
        return paint();
      }
      if (tool === "evento") return say("Toca una zona libre de la línea para añadir un evento.");
      sel = sel.length === 2 ? [e.id] : sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id];
      if (sel.length === 1) say("Toca un segundo evento para compararlos.");
      paint();
    }
    const help = { mirar: "Toca dos eventos para saber si uno pudo causar el otro.", evento: "Toca una línea para añadir un evento.", mensaje: "Toca el evento que envía y después el que recibe.", borrar: "Toca un evento para borrarlo." };
    root.append(
      h("div.es-bar-tools", {}, chips([["mirar", "Comparar"], ["evento", "Añadir evento"], ["mensaje", "Añadir mensaje"], ["borrar", "Borrar"]], tool, (t) => { tool = t; from = null; sel = []; say(help[t]); paint(); }, "Herramienta"),
        chips([["vector", "Vectorial"], ["lamport", "Lamport"], ["nada", "Oculto"]], mode, (m) => { mode = m; paint(); }, "Reloj que se muestra")),
      stage, out, h("div.es-row", {}, btn("Diagrama al azar", () => { d = randomDiagram(3, 3, 3); sel = []; paint(); }), btn("Ejemplo inicial", () => { d = structuredClone(BASE); sel = []; paint(); })));
    say(help.mirar);
    paint();
    challenge(root, "relojes", () => {
      const g = randomDiagram(3, 3, 3);
      const kind = rnd(3);
      const info = clocks(g.n, g.events, g.messages);
      const names = letter(g.events);
      if (kind === 2) {
        const [a, b] = [pick(g.events), pick(g.events)].sort((x, y) => x.x - y.x);
        const [x, y] = a.id === b.id ? [g.events[0], g.events[4]] : [a, b];
        const r = relation(info.get(x.id).V, info.get(y.id).V);
        const [n1, n2] = [names.get(x.id), names.get(y.id)];
        const o = [`${n1} → ${n2}`, `${n2} → ${n1}`, `${n1} ∥ ${n2}`];
        return { q: `¿Qué relación hay entre **${n1}** y **${n2}**?`, view: diagram(g, { marks: { [x.id]: "sel", [y.id]: "sel" } }).svg, o, ok: r === "->" ? 0 : r === "<-" ? 1 : 2, keep: true, why: `V(${n1}) = ${vec(info.get(x.id).V)} y V(${n2}) = ${vec(info.get(y.id).V)}. ${r === "||" ? "No son comparables." : "El menor ocurrió antes: hay un camino de flechas."}` };
      }
      const e = pick(g.events.filter((x) => info.get(x.id).kind === "recv"));
      const i = info.get(e.id);
      const marks = { [e.id]: "sel" };
      if (kind === 0) {
        const o = [...new Set([i.L, i.L + 1, Math.max(1, i.L - 1), i.k, i.L + 2])].slice(0, 4).map(String);
        return { q: `¿Qué valor de **Lamport** tiene el evento ${names.get(e.id)}?`, view: diagram(g, { marks }).svg, o, why: `Es una recepción: máximo entre su reloj y la marca del mensaje, más 1. Sale ${i.L}.` };
      }
      const alt = (fn) => vec(i.V.map(fn));
      const o = [...new Set([vec(i.V), alt((v, k) => (k === e.p ? v - 1 : v)), alt((v, k) => (k === e.p ? v : 0)), alt((v, k) => (k === e.p ? v + 1 : v)), alt((v, k) => (k === e.p ? v : v + 1))])].slice(0, 4);
      return { q: `¿Qué **vector** tiene el evento ${names.get(e.id)}?`, view: diagram(g, { marks }).svg, o, why: `Máximo casilla a casilla con el vector del mensaje y +1 en la casilla de p${e.p + 1}: ${vec(i.V)}.` };
    }, { title: "Calcula sin ayuda" });
  },
};

const cortes = {
  id: "cortes", title: "Cortes consistentes", desc: "Mueve la frontera de cada proceso y descubre cuándo aparece un efecto sin causa.", icon: "camera", units: ["t6"],
  mount(root) {
    let d = { n: 3, events: BASE.events, messages: BASE.messages };
    let cut = [1, 1, 1];
    const stage = h("div.es-stage.paper");
    const out = h("div");
    const controls = h("div.es-sliders");
    const total = (p) => d.events.filter((e) => e.p === p).length;
    function paint() {
      const info = clocks(d.n, d.events, d.messages);
      const r = cutProblems(cut, d.events, d.messages, info);
      const { svg, names } = diagram(d, { cut, bad: r.bad, transit: r.transit });
      stage.replaceChildren(svg);
      const arrow = ([a, b]) => `${names.get(a)} → ${names.get(b)}`;
      verdict(out, !r.bad.length, r.bad.length ? `<strong>Inconsistente.</strong> El corte incluye la recepción, pero no el envío de ${r.bad.map(arrow).join(", ")}: hay un efecto sin causa.` : `<strong>Consistente.</strong> ${r.transit.length ? `En tránsito: ${r.transit.map(arrow).join(", ")}. Ese mensaje forma parte del estado del canal.` : "No hay mensajes en tránsito."}`);
    }
    function sliders() {
      controls.replaceChildren(...cut.map((v, p) => slider(`Eventos de p${p + 1}`, { min: 0, max: total(p), value: v }, (x) => { cut[p] = x; paint(); })));
    }
    root.append(stage, controls, out, h("div.es-row", {}, btn("Otro diagrama", () => { d = randomDiagram(3, 3, 4); cut = [1, 2, 1]; sliders(); paint(); })));
    sliders(); paint();
    challenge(root, "cortes", () => {
      const want = rnd(2) === 0;
      let g; let c; let r;
      do { g = randomDiagram(3, 3, 4); c = [rnd(4), rnd(4), rnd(4)]; r = cutProblems(c, g.events, g.messages, clocks(g.n, g.events, g.messages)); } while (Boolean(r.bad.length) === want || c.reduce((a, b) => a + b) < 3 || c.reduce((a, b) => a + b) > 7);
      const names = letter(g.events);
      return { q: "La zona sombreada es el corte. ¿Es consistente?", view: diagram(g, { cut: c }).svg, o: ["Sí", "No"], ok: r.bad.length ? 1 : 0, keep: true, why: r.bad.length ? `Incluye la recepción ${names.get(r.bad[0][1])} sin su envío ${names.get(r.bad[0][0])}.` : `Toda recepción incluida tiene dentro su envío${r.transit.length ? `; hay ${r.transit.length} en tránsito, y eso está permitido` : ""}.` };
    }, { title: "¿Consistente o no?", rounds: 6 });
  },
};

const reticulo = {
  id: "reticulo", title: "Retículo de estados", desc: "Marca dónde se cumple φ y comprueba possibly y definitely.", icon: "graph", units: ["t6"],
  mount(root) {
    let d; let L; let info;
    let phi = new Set();
    const stage = h("div.es-stage.night");
    const left = h("div.es-stage.paper");
    const out = h("div");
    const avoid = () => {   // ¿hay un camino del inicio al final que nunca pase por φ?
      const last = L.levels.at(-1)[0].join();
      const ok = new Set(phi.has(L.levels[0][0].join()) ? [] : [L.levels[0][0].join()]);
      for (const [a, b] of L.edges) if (ok.has(a) && !phi.has(b)) ok.add(b);
      return ok.has(last) ? ok : null;
    };
    function paint() {
      const H = 46 * L.levels.length + 30;
      const pos = new Map();
      L.levels.forEach((row, i) => row.forEach((st, k) => pos.set(st.join(), [260 + (k - (row.length - 1) / 2) * 92, 30 + i * 46])));
      const free = phi.size ? avoid() : null;
      const svg = s("svg", { viewBox: `0 0 520 ${H}`, class: "es-ret" });
      for (const [a, b] of L.edges) svg.append(s("line", { x1: pos.get(a)[0], y1: pos.get(a)[1], x2: pos.get(b)[0], y2: pos.get(b)[1], class: free?.has(a) && free.has(b) ? "free" : "" }));
      for (const [k, [x, y]] of pos) svg.append(s("g", { class: `st ${phi.has(k) ? "phi" : ""}`, tabindex: 0, role: "button", "aria-pressed": String(phi.has(k)), "aria-label": `Estado S${k.replace(",", "")}`, onclick: () => flip(k), onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), flip(k)) }, s("rect", { x: x - 26, y: y - 15, width: 52, height: 30, rx: 15 }), s("text", { x, y: y + 5 }, `S${k.replace(",", "")}`)));
      stage.replaceChildren(svg);
      left.replaceChildren(diagram(d).svg);
      const n = pos.size;
      if (!phi.size) verdict(out, null, `Hay <strong>${n}</strong> estados globales consistentes y <strong>${L.runs}</strong> linealizaciones. Toca los estados donde quieras que φ sea cierto.`);
      else verdict(out, !free, `<strong>possibly φ</strong>: sí, hay ${phi.size === 1 ? "un estado alcanzable" : `${phi.size} estados alcanzables`} donde se cumple. <strong>definitely φ</strong>: ${free ? "no; el camino claro llega al final sin pasar por φ" : "sí; toda ejecución pasa por algún estado con φ"}.`);
    }
    const flip = (k) => { if (phi.has(k)) phi.delete(k); else phi.add(k); paint(); };
    function fresh() { d = randomDiagram(2, 3, 2); info = clocks(2, d.events, d.messages); L = lattice(2, d.events, d.messages, info); phi = new Set(); paint(); }
    root.append(h("div.es-two", {}, left, stage), out, h("div.es-row", {}, btn("Otra ejecución", fresh), btn("Borrar φ", () => { phi.clear(); paint(); })));
    fresh();
    challenge(root, "reticulo", () => {
      const g = randomDiagram(2, 3, 2);
      const i = clocks(2, g.events, g.messages);
      const all = [];
      for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) all.push([a, b]);
      const bad = all.filter((c) => cutProblems(c, g.events, g.messages, i).bad.length);
      const good = all.filter((c) => !cutProblems(c, g.events, g.messages, i).bad.length && c[0] + c[1] > 0 && c[0] + c[1] < 6);
      const name = (c) => `S${c.join("")}`;
      const opts = [bad[rnd(bad.length)]];
      while (opts.length < 4) { const c = pick(good); if (!opts.includes(c)) opts.push(c); }
      return { q: "¿Qué estado **no** aparece en el retículo de esta ejecución?", view: diagram(g).svg, o: opts.map(name), why: `En ${name(opts[0])} habría una recepción sin su envío: el corte (${opts[0].join(" eventos de p1, ")} de p2) es inconsistente.` };
    }, { title: "Encuentra el estado imposible" });
  },
};

const fisico = {
  id: "fisico", title: "Cristian y Berkeley", desc: "Cambia los retardos y mira cuánto te puedes equivocar al poner la hora.", icon: "clock", units: ["t5"],
  mount(root) {
    const box = h("div");
    const hm = (m) => { const t = ((m % 720) + 720) % 720; return `${Math.floor(t / 60) || 12}:${String(Math.round(t % 60)).padStart(2, "0")}`; };
    function cris() {
      let go = 6; let back = 14; const server = 100; let skew = -25;
      const view = h("div.es-stage.paper");
      const out = h("div");
      const paint = () => {
        // hora real t; el cliente marca t + skew
        const tc1 = 80 + skew; const ts = 80 + go; const tc2 = 80 + go + back + skew;
        const r = cristian({ tc1, ts, tc2 });
        const real = 80 + go + back;
        const x = (t) => 70 + ((t - 70) / 80) * 580;
        view.replaceChildren(s("svg", { viewBox: "0 0 720 210", class: "es-dia" }, arrowDefs("cr", "#667085"),
          s("line", { x1: 60, x2: 700, y1: 50, y2: 50, class: "axis" }), s("line", { x1: 60, x2: 700, y1: 150, y2: 150, class: "axis" }),
          s("text", { x: 4, y: 45, class: "pname", fill: COLORS[1] }, "Servidor"), s("text", { x: 4, y: 172, class: "pname", fill: COLORS[0] }, "Cliente"),
          s("line", { x1: x(80), y1: 150, x2: x(80 + go), y2: 57, class: "msg", "marker-end": "url(#cr)" }), s("line", { x1: x(80 + go), y1: 50, x2: x(real), y2: 143, class: "msg", "marker-end": "url(#cr)" }),
          s("text", { x: x(80), y: 190, class: "eclock" }, `TC1 = ${tc1}`), s("text", { x: x(80 + go), y: 34, class: "eclock" }, `TS = ${ts}`), s("text", { x: x(real), y: 190, class: "eclock" }, `TC2 = ${tc2}`)));
        const err = r.time - real;
        verdict(out, Math.abs(err) < 0.01, `T = TS + (TC2 − TC1)/2 = ${ts} + ${r.rtt / 2} = <strong>${r.time}</strong> ± ${r.precision}. La hora real es <strong>${real}</strong>: error de ${Math.abs(err)}. ${Math.abs(err) < 0.01 ? "Ida y vuelta tardan lo mismo, que es justo lo que supone Cristian." : "La ida y la vuelta no tardan igual, pero el error nunca supera la precisión."}`);
      };
      box.replaceChildren(view, h("div.es-sliders", {}, slider("Retardo de ida", { min: 1, max: 30, value: go, format: (v) => `${v} ms` }, (v) => { go = v; paint(); }), slider("Retardo de vuelta", { min: 1, max: 30, value: back, format: (v) => `${v} ms` }, (v) => { back = v; paint(); }), slider("Desfase inicial del cliente", { min: -40, max: 40, value: skew, format: (v) => `${v} ms` }, (v) => { skew = v; paint(); })), out);
      void server; paint();
    }
    function berk() {
      const c = [180, 205, 170];
      const view = h("div.es-clocks");
      const out = h("div");
      const face = (m, label) => { const a = (((m % 720) / 720) * 360); const b = (m % 60) * 6; return s("svg", { viewBox: "0 0 120 146" }, s("circle", { cx: 60, cy: 60, r: 52, class: "face" }), ...Array.from({ length: 12 }, (_, i) => s("line", { x1: 60, y1: 12, x2: 60, y2: 18, transform: `rotate(${i * 30} 60 60)`, class: "tick" })), s("line", { x1: 60, y1: 60, x2: 60, y2: 34, class: "hh", transform: `rotate(${a} 60 60)` }), s("line", { x1: 60, y1: 60, x2: 60, y2: 20, class: "mm", transform: `rotate(${b} 60 60)` }), s("text", { x: 60, y: 138, "text-anchor": "middle" }, label)); };
      const paint = () => {
        const r = berkeley(c);
        const sign = (v) => `${v > 0 ? "+" : ""}${Math.round(v * 10) / 10}`;
        view.replaceChildren(...c.map((m, i) => h("figure", {}, face(m, `${hm(m)}`), h("figcaption", {}, i ? `Esclavo ${i}` : "Maestro", h("small", {}, `desfase ${sign(r.offsets[i])} → corrección ${sign(r.fixes[i])}`)))));
        verdict(out, null, `Media de los desfases: (${r.offsets.map(sign).join(" ")}) / ${c.length} = <strong>${sign(r.mean)}</strong> min. Todos acaban en <strong>${hm(r.final)}</strong>. El maestro envía la corrección, no la hora, para que el retardo de la red no influya.`);
      };
      box.replaceChildren(view, h("div.es-sliders", {}, c.map((m, i) => slider(i ? `Esclavo ${i}` : "Maestro", { min: 150, max: 240, step: 5, value: m, format: hm }, (v) => { c[i] = v; paint(); }))), out);
      paint();
    }
    root.append(chips([["c", "Cristian"], ["b", "Berkeley"]], "c", (v) => (v === "c" ? cris() : berk()), "Algoritmo"), box);
    cris();
    challenge(root, "fisico", () => {
      if (rnd(2)) {
        const tc1 = 100 + rnd(50); const half = 5 + rnd(12); const ts = 200 + rnd(80);
        const r = cristian({ tc1, ts, tc2: tc1 + 2 * half });
        return { q: `Cristian: TC1 = ${tc1}, TS = ${ts}, TC2 = ${tc1 + 2 * half}. ¿A qué valor se pone el reloj del cliente?`, o: [`${r.time} ± ${half}`, `${ts + 2 * half} ± ${half}`, `${ts} ± ${half}`, `${r.time} ± ${2 * half}`], why: `Ida y vuelta: ${2 * half}. TS + mitad = ${ts} + ${half} = ${r.time}, con precisión ± ${half}.` };
      }
      let c; let r;
      do { c = [0, 1, 2].map(() => 180 + 5 * (rnd(13) - 6)); r = berkeley(c); } while (r.mean % 1 || new Set(c).size < 3 || r.mean === 0);
      const f = (v) => `${v > 0 ? "+" : ""}${v}`;
      const o = [r.fixes, r.offsets.map((v) => -v), r.offsets, r.fixes.map((v) => -v)].map((l) => l.map(f).join(", "));
      return { q: `Berkeley: maestro ${hm(c[0])}, esclavos ${hm(c[1])} y ${hm(c[2])}. ¿Qué correcciones salen, en minutos y en ese orden?`, o: [...new Set(o)], why: `Desfases ${r.offsets.map(f).join(", ")}; media ${f(r.mean)}. Corrección = media − desfase: ${o[0]}. Todos quedan en ${hm(r.final)}.` };
    }, { title: "Haz las cuentas" });
  },
};

const snapshot = {
  id: "snapshot", title: "Banco con Chandy-Lamport", desc: "Haz transferencias, lanza la captura y comprueba que no se pierde ni un euro.", icon: "camera", units: ["t6"],
  mount(root) {
    let w; let from = 0; let to = 1;
    const view = h("div.es-bank");
    const log = h("ol.es-log", { "aria-live": "polite" });
    const out = h("div");
    const P = (i) => `P${i + 1}`;
    const again = () => { w = snapshotWorld([100, 100, 100]); w.transfer(0, 1, 30); paint(); };
    function paint() {
      view.replaceChildren(
        h("div.es-bank-p", {}, w.money.map((m, i) => h("div.es-acc", { class: w.saved[i] !== null ? "saved" : "", style: { "--c": COLORS[i] } }, h("b", {}, P(i)), h("strong", {}, `${m} €`), h("small", {}, w.saved[i] !== null ? `Grabado: ${w.saved[i]} €` : "Sin grabar"), btn("Iniciar captura", () => { w.start(i); paint(); }, "small", { disabled: w.saved.some((v) => v !== null) })))),
        h("div.es-chans", {}, Object.keys(w.chan).map((k) => h("div.es-chan", { class: w.rec[k] ? "rec" : "" }, h("span", {}, `${P(+k[0])} → ${P(+k[1])}`), h("div.es-pipe", {}, w.chan[k].length ? w.chan[k].map((m) => h(m === "M" ? "i.mark" : "i", {}, m === "M" ? "marca" : `${m} €`)) : h("em", {}, "vacío")), btn("Entregar", () => { w.deliver(k); paint(); }, "small", { disabled: !w.chan[k].length, "aria-label": `Entregar el primer mensaje del canal ${P(+k[0])} a ${P(+k[1])}` }), h("small", {}, w.chSaved[k] ? `Grabado: ${w.chSaved[k].length ? w.chSaved[k].map((x) => `${x} €`).join(" + ") : "∅"}` : w.rec[k] ? "Grabando…" : "")))));
      log.replaceChildren(...w.log.slice(-7).map((t) => h("li", {}, t)));
      log.lastChild?.classList.add("new");
      if (w.done()) {
        const t = w.total();
        verdict(out, t === w.initial, `<strong>Captura terminada con ${w.markers} marcas.</strong> Cuentas ${w.saved.join(" + ")} y canales ${Object.values(w.chSaved).flat().reduce((a, b) => a + b, 0)}: suman <strong>${t} €</strong>, lo mismo que había al empezar. Quizá ese estado no existió en ningún instante, pero es consistente.`);
      } else verdict(out, null, w.saved.every((v) => v === null) ? "Haz transferencias, deja alguna a medio camino e inicia la captura en cualquier proceso." : "Entrega los mensajes en el orden que quieras. Cada canal es FIFO.");
    }
    const sel = (value, set) => { const e = h("select", { "aria-label": "Proceso", onchange: () => set(+e.value) }, [0, 1, 2].map((i) => h("option", { value: i }, P(i)))); e.value = value; return e; };
    let amount = 20;
    root.append(h("div.es-bar-tools", {}, h("span", {}, "Transferir de"), sel(0, (v) => (from = v)), h("span", {}, "a"), sel(1, (v) => (to = v)), chips([[10, "10 €"], [20, "20 €"], [50, "50 €"]], amount, (v) => (amount = v), "Cantidad"), btn("Enviar", () => { if (from === to) return verdict(out, false, "Elige dos procesos distintos."); if (!w.transfer(from, to, amount)) return verdict(out, false, "No hay saldo suficiente."); paint(); }, "primary")), view, out, h("div.es-two", {}, h("div", {}, h("h4", {}, "Qué ha pasado"), log), h("div", {}, h("h4", {}, "Atajos"), h("div.es-row", {}, btn("Entregar uno al azar", () => { const k = Object.keys(w.chan).filter((c) => w.chan[c].length); if (k.length) { w.deliver(pick(k)); paint(); } }), btn("Terminar la captura", () => { if (w.saved.every((v) => v === null)) w.start(rnd(3)); for (let i = 0; i < 400 && !w.done(); i++) { const k = Object.keys(w.chan).filter((c) => w.chan[c].length); if (!k.length) break; w.deliver(pick(k)); } paint(); }), btn("Reiniciar", again)))));
    again();
    challenge(root, "snapshot", () => {
      const n = 3 + rnd(4);
      const m = [10, 20, 30, 40][rnd(4)];
      return pick([
        () => ({ q: `En un sistema con ${n} procesos conectados todos con todos, ¿cuántas marcas circulan en una captura?`, o: [`${n * (n - 1)}`, `${n}`, `${n - 1}`, `${n * n}`], why: `Una por canal unidireccional: ${n} × ${n - 1}.` }),
        () => ({ q: `P2 ya grabó su estado. Después recibe ${m} € de P1 y, a continuación, la marca de P1. ¿Qué queda grabado para el canal P1 → P2?`, o: [`${m} €`, "Vacío", "Solo la marca", "Nada: ese dinero se pierde"], why: "Lo que llega entre su grabación y la marca de ese canal estaba en tránsito." }),
        () => ({ q: `P2 no ha grabado nada. Recibe ${m} € de P1 y después la marca de P1. ¿Qué queda grabado para el canal P1 → P2?`, o: ["Vacío", `${m} €`, "La marca", `−${m} €`], why: `Es la primera marca que recibe: graba su estado, que ya incluye los ${m} €, y deja ese canal vacío.` }),
        () => ({ q: "¿Qué pasaría si los canales no fueran FIFO?", o: ["Un mensaje enviado tras la marca podría adelantarla y colarse en la captura", "Harían falta el doble de marcas", "Los procesos tendrían que pararse", "Nada: el algoritmo no depende del orden"], why: "Se contaría una recepción cuyo envío no está en la captura: corte inconsistente." }),
      ])();
    }, { title: "Reglas de las marcas", rounds: 4 });
  },
};

export default [relojes, cortes, reticulo, fisico, snapshot];
