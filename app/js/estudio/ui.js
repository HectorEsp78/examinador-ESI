/* Piezas de interfaz que comparten las secciones y las actividades. */
import { highlight } from "../code.js";

export const esc = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export const fold = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function apply(node, attrs, kids) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) node.style.setProperty(p, x);
    else if (["value", "checked", "disabled", "selected"].includes(k)) node[k] = v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid);
  return node;
}
export const h = (tag, attrs, ...kids) => {
  const [name, ...cls] = tag.split(".");
  const node = document.createElement(name || "div");
  if (cls.length) node.className = cls.join(" ");
  if (attrs && "class" in attrs) { node.classList.add(...String(attrs.class || "").split(" ").filter(Boolean)); attrs = { ...attrs, class: null }; }
  return apply(node, attrs, kids);
};
export const s = (tag, attrs, ...kids) => apply(document.createElementNS("http://www.w3.org/2000/svg", tag), attrs, kids);

/* Iconos de trazo, 24×24 */
const I = {
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  binary: "M5 4h4v6H5zM15 14h4v6h-4zM16 4h2v6M6 14h2v6",
  swap: "M4 8h14l-4-4M20 16H6l4 4",
  broadcast: "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2M8 16a6 6 0 0 1 0-8M16 8a6 6 0 0 1 0 8M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2",
  crown: "M4 18h16M4 15l-1-8 5 4 4-6 4 6 5-4-1 8z",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-7 12-7 12 0M16 5.500a3 3 0 0 1 0 5.500M17.5 14c2.5.6 3.5 2.5 3.5 5",
  copies: "M8 8h12v12H8zM4 16V4h12",
  cube: "M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9",
  disc: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4M6.5 12A5.5 5.5 0 0 1 12 6.5",
  history: "M4 5v5h5M4.5 10a8 8 0 1 1-.5 4M12 8v4l3 2",
  list: "M4 6h10M4 11h10M4 16h6M18 9v8M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 9l3 1.5",
  key: "M8 16a4 4 0 1 1 3.5-6L20 10v3h-2v2h-3v-2h-3.500A4 4 0 0 1 8 16M8 12h.01",
  hourglass: "M7 3h10M7 21h10M8 3c0 6 8 6 8 12v6M16 3c0 6-8 6-8 12v6",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.500L20 20",
  book: "M12 6c-3-2-6-2-8-1v14c2-1 5-1 8 1 3-2 6-2 8-1V5c-2-1-5-1-8 1zM12 6v14",
  server: "M4 4h16v6H4zM4 14h16v6H4zM7.5 7h.01M7.5 17h.01M12 7h5M12 17h5",
  xml: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  balance: "M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z",
  heart: "M3 12h4l2-5 4 10 2-5h6",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z",
  cards: "M8 4h11v14H8zM5 7v14h11",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 12h.01",
  star: "M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.300L12 17.1 6.4 20.200l1.2-6.300L3 9.600l6.3-.8z",
  tool: "M14 6a4 4 0 0 1 5-1l-2.5 2.5 2 2L21 7a4 4 0 0 1-6 5l-7 7-3-3 7-7a4 4 0 0 1 2-3",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v4M8 20h8",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  map: "M9 5L3 7v13l6-2 6 2 6-2V5l-6 2zM9 5v13M15 7v13",
  quiz: "M5 4h14v16H5zM9 9l1.5 1.500L13 8M9 15l1.5 1.500L13 14M15.5 10H17M15.5 16H17",
  graph: "M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 6.500l8 1M7 8l2 8M16.5 9.500L10.5 16.5",
  table: "M4 5h16v14H4zM4 10h16M10 5v14",
  route: "M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4M18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  play: "M7 4l13 8-13 8z", pause: "M8 5v14M16 5v14", prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", check: "M5 12.500l4.5 4.500L19 7", x: "M6 6l12 12M18 6L6 18",
  bug: "M8 9h8v6a4 4 0 0 1-8 0zM9 9a3 3 0 0 1 6 0M8 12H4M20 12h-4M8 16l-3 3M16 16l3 3M8 9L5 6M16 9l3-3",
  puzzle: "M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z", talk: "M4 5h16v11H11l-5 4v-4H4z", order: "M5 6h14M5 12h14M5 18h14M8 4v4M14 10v4M10 16v4", print: "M7 9V4h10v5M5 9h14v7H5zM8 14h8v6H8z", spark: "M12 3v6M12 15v6M3 12h6M15 12h6",
};
export const icon = (name, cls = "") => `<svg class="es-i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[name] || I.spark}"/></svg>`;
export const iconPath = (name) => I[name] || I.spark;

export const btn = (label, onclick, cls = "", attrs = {}) => h("button", { type: "button", class: `es-btn ${cls}`, onclick, ...attrs, html: label });
export const chips = (options, current, onpick, label = "") =>
  h("div.es-chips", { role: "group", "aria-label": label }, options.map(([id, text]) =>
    h("button", { type: "button", "aria-pressed": String(id === current), onclick: (e) => {
      e.currentTarget.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
      onpick(id);
    } }, text)));
export function slider(label, { min, max, step = 1, value, format = (v) => v }, oninput) {
  const out = h("output", {}, String(format(value)));
  const input = h("input", { type: "range", min, max, step, "aria-label": label, oninput: () => { out.textContent = format(+input.value); oninput(+input.value); } });
  input.value = value;
  return h("label.es-slider", {}, h("span", {}, label, out), input);
}
export const code = (text, lang = "py") => `<pre class="es-code"><code>${highlight(text, lang).join("\n")}</code></pre>`;
export const ring = (pct, size = 44, inner = "") => {
  const r = 19;
  const c = 2 * Math.PI * r;
  return `<span class="es-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="${r}"/><circle class="v" cx="22" cy="22" r="${r}" stroke-dasharray="${(c * pct) / 100} ${c}"/></svg><b>${inner}</b></span>`;
};

/* Mensaje de resultado bajo un ejercicio */
export function verdict(node, ok, html) {
  node.className = `es-verdict ${ok === null ? "info" : ok ? "ok" : "no"}`;
  node.innerHTML = html;
  node.setAttribute("role", "status");
}

/* Reproductor paso a paso. show(i) pinta el paso i; -1 es el estado inicial. */
export function stepper(total, show, { speed = 1100, label = "paso" } = {}) {
  let i = -1;
  let timer = null;
  const count = h("span.es-step-n");
  const stop = () => { clearInterval(timer); timer = null; play.innerHTML = icon("play"); play.setAttribute("aria-label", "Reproducir"); };
  const go = (k) => {
    i = Math.max(-1, Math.min(total - 1, k));
    count.textContent = `${label} ${i + 1} de ${total}`;
    prev.disabled = i < 0;
    next.disabled = i >= total - 1;
    show(i);
    if (i >= total - 1) stop();
  };
  const prev = btn(icon("prev"), () => { stop(); go(i - 1); }, "round", { "aria-label": "Paso anterior" });
  const next = btn(icon("next"), () => { stop(); go(i + 1); }, "round", { "aria-label": "Paso siguiente" });
  const play = btn(icon("play"), () => {
    if (timer) return stop();
    if (i >= total - 1) go(-1);
    play.innerHTML = icon("pause");
    play.setAttribute("aria-label", "Pausar");
    timer = setInterval(() => go(i + 1), speed);
  }, "round primary", { "aria-label": "Reproducir" });
  const node = h("div.es-stepper", {}, prev, play, next, count);
  go(-1);
  return { node, go, stop, get i() { return i; } };
}

/* Confeti ligero sobre toda la pantalla */
export function confetti(n = 90) {
  if (calm()) return;
  const box = h("div.es-confetti", { "aria-hidden": "true" });
  const colors = ["#8b1e3f", "#f2b84b", "#0f766e", "#1d4ed8", "#e25d7a", "#5fd0c5"];
  for (let i = 0; i < n; i++) box.append(h("i", { style: { left: `${Math.random() * 100}%`, background: colors[i % 6], "--x": `${(Math.random() - 0.5) * 240}px`, "--r": `${Math.random() * 900}deg`, "animation-delay": `${Math.random() * 0.4}s`, "animation-duration": `${1.8 + Math.random() * 1.6}s` } }));
  document.body.append(box);
  setTimeout(() => box.remove(), 4200);
}

/* Punto que viaja entre dos coordenadas de un SVG */
export function fly(svg, from, to, { color = "#f2b84b", ms = 700, text = "", lost = false } = {}) {
  if (calm()) return Promise.resolve();
  const g = s("g", { class: "es-fly" }, s("circle", { r: 7, fill: color }), text ? s("text", { y: -12, "text-anchor": "middle" }, text) : null);
  svg.append(g);
  return new Promise((done) => {
    const t0 = performance.now();
    const end = lost ? 0.55 : 1;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) * end;
      g.setAttribute("transform", `translate(${from[0] + (to[0] - from[0]) * e} ${from[1] + (to[1] - from[1]) * e})`);
      if (lost) g.style.opacity = 1 - k * 0.8;
      if (k < 1 && g.isConnected) requestAnimationFrame(tick);
      else { g.remove(); done(); }
    };
    requestAnimationFrame(tick);
    setTimeout(() => { if (g.isConnected) { g.remove(); done(); } }, ms + 600);   // pestaña en segundo plano
  });
}

export const arrowDefs = (id = "es-arr", color = "currentColor") => s("defs", {}, s("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, s("path", { d: "M0 0L10 5L0 10z", fill: color })));

/* Posiciones en círculo */
export const circle = (n, cx, cy, r, from = -Math.PI / 2) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(from + (2 * Math.PI * i) / n), cy + r * Math.sin(from + (2 * Math.PI * i) / n)]);
// Acorta un segmento para que no pise los nodos
export function trim([x1, y1], [x2, y2], a, b = a) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d];
  return [[x1 + ux * a, y1 + uy * a], [x2 - ux * b, y2 - uy * b]];
}
