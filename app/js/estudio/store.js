/* Progreso de la pestaña Estudio, guardado solo en este navegador. */
import { UNITS, WORLDS } from "./temas.js";

const KEY = "examinador:v1:estudio";
const EMPTY = () => ({ xp: 0, days: {}, read: {}, cards: {}, acts: {}, stars: {}, quiz: {}, checks: {}, done: {}, badges: {}, open: false, exam: {}, filter: { block: "all", parcial: "all" } });
let data = EMPTY();
let onGain = () => {};

export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return day(d); };

export function load() {
  data = EMPTY();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(data)) {
        if (raw[k] === undefined || typeof raw[k] !== typeof v || raw[k] === null) continue;
        data[k] = typeof v === "object" ? { ...v, ...raw[k] } : raw[k];
      }
      if (!Number.isFinite(data.xp)) data.xp = 0;
    }
  } catch { /* sin almacenamiento o dañado: se empieza de cero */ }
  return data;
}
export const get = () => data;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* modo privado */ }
}
export function reset() { data = EMPTY(); save(); }
export const listen = (fn) => { onGain = fn; };

/* Rangos */
export const RANKS = [
  [0, "Proceso novato"], [150, "Cliente ligero"], [400, "Servidor iterativo"], [800, "Hilo concurrente"], [1400, "Broker de eventos"],
  [2200, "Reloj vectorial"], [3200, "Coordinador electo"], [4500, "Quórum andante"], [6000, "Registry maestro"], [8000, "Arquitecto distribuido"],
];
export function rank(xp = data.xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const from = RANKS[i][0];
  const to = RANKS[i + 1]?.[0] ?? null;
  return { n: i + 1, name: RANKS[i][1], from, to, next: RANKS[i + 1]?.[1] || null, pct: to ? ((xp - from) / (to - from)) * 100 : 100 };
}

export function gain(points, why = "") {
  if (points > 0) {
    const before = rank().n;
    data.xp += points;
    data.days[day()] = (data.days[day()] || 0) + points;
    const after = rank();
    save();
    onGain({ points, why, up: after.n > before ? after : null });
  } else save();
  checkBadges();
}

export function streak() {
  let n = 0;
  const d = new Date();
  if (!data.days[day(d)]) d.setDate(d.getDate() - 1);
  while (data.days[day(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* Lecciones */
export const isRead = (unit, section) => Boolean(data.read[unit]?.[section]);
export function markRead(unit, section, value = true) {
  const was = isRead(unit, section);
  data.read[unit] = { ...data.read[unit] };
  if (value) data.read[unit][section] = 1; else delete data.read[unit][section];
  // Los puntos se dan una vez por sección, aunque se desmarque y se vuelva a marcar
  const key = `${unit}/${section}`;
  const first = value && !was && !data.done[key];
  if (first) data.done[key] = 1;
  gain(first ? 10 : 0, "Sección leída");
}
export const readCount = (u) => u.sections.filter((s) => isRead(u.id, s.id)).length;

/* Preguntas: aciertos por tema */
export function answer(unit, ok) {
  const q = data.quiz[unit] || [0, 0];
  data.quiz[unit] = [q[0] + (ok ? 1 : 0), q[1] + 1];
  gain(ok ? 2 : 0, "Acierto");
}
// Comprobaciones dentro de las lecciones: puntúan solo la primera vez
export function check(key, ok) {
  if (ok && !data.checks[key]) { data.checks[key] = 1; gain(3, "Comprobación superada"); }
}

/* Tarjetas: cinco cajas de Leitner */
export const BOX_DAYS = [0, 1, 3, 7, 16, 35];
export const cardState = (id) => data.cards[id] || null;
export const isDue = (id) => { const c = data.cards[id]; return Boolean(c) && c[1] <= day(); };
export function rateCard(id, grade) {
  const box = data.cards[id]?.[0] || 0;
  const next = grade === 0 ? 1 : grade === 1 ? Math.max(1, box) : grade === 2 ? Math.min(5, box + 1) : Math.min(5, Math.max(box + 2, 3));
  data.cards[id] = [next, grade === 0 ? day() : addDays(BOX_DAYS[next])];
  gain(grade ? 1 : 0, "Tarjeta");
  return next;
}

/* Actividades: mejor marca de 0 a 100 */
export function scoreActivity(id, pct, points = 15) {
  const best = data.acts[id];
  data.acts[id] = Math.max(best ?? 0, Math.round(pct));
  const extra = Math.max(0, pct - (best ?? 0)) / 100;
  gain(Math.round(points * extra), "Reto");
}

/* Aventura */
export function setStars(unit, n) {
  const before = data.stars[unit] || 0;
  if (n > before) { data.stars[unit] = n; gain((n - before) * 25, "Estrellas"); } else gain(0);
}

/* Dominio de un tema de 0 a 100: leer (40), acertar (40) y tarjetas (20) */
export function mastery(u, cardIds = []) {
  const read = u.sections.length ? readCount(u) / u.sections.length : 0;
  const [ok, total] = data.quiz[u.id] || [0, 0];
  const quiz = total ? (ok / total) * Math.min(1, total / 12) : 0;
  const cards = cardIds.length ? cardIds.reduce((s, id) => s + Math.min(1, (data.cards[id]?.[0] || 0) / 3), 0) / cardIds.length : 0;
  return Math.round(read * 40 + quiz * 40 + cards * 20);
}

/* Insignias */
export const BADGES = [
  ["primer", "Primer mensaje", "Lee tu primera sección", "swap", () => Object.values(data.read).some((r) => Object.keys(r).length)],
  ["racha3", "Latido constante", "Estudia 3 días seguidos", "heart", () => streak() >= 3],
  ["racha7", "Heartbeat de hierro", "Estudia 7 días seguidos", "flame", () => streak() >= 7],
  ["tarjetas50", "Memoria caché", "Pasa 50 tarjetas distintas", "cards", () => Object.keys(data.cards).length >= 50],
  ["caja5", "Replicada en frío", "Lleva 25 tarjetas a la última caja", "copies", () => Object.values(data.cards).filter((c) => c[0] === 5).length >= 25],
  ["cien", "At-most-once", "Acierta 100 preguntas", "target", () => Object.values(data.quiz).reduce((s, q) => s + q[0], 0) >= 100],
  ["perfecto", "Consistencia fuerte", "Tres estrellas en un nivel", "star", () => Object.values(data.stars).some((n) => n === 3)],
  ["manitas", "Manos a la obra", "Prueba 10 retos de actividades", "tool", () => Object.keys(data.acts).length >= 10],
  ["pleno", "Quórum total", "100 % en 5 actividades", "trophy", () => Object.values(data.acts).filter((n) => n === 100).length >= 5],
  ...WORLDS.map((w) => [`mundo-${w.id}`, w.name, `Vence a todos los jefes: ${w.name}`, "crown", () => w.units.every((u) => data.stars[u])]),
  ["todo", "Sistema convergente", "Completa los 21 niveles", "globe", () => UNITS.every((u) => data.stars[u.id])],
];
function checkBadges() {
  for (const [id, name, , , ok] of BADGES) {
    if (data.badges[id] || !ok()) continue;
    data.badges[id] = day();
    save();
    onGain({ badge: name });
  }
}
