/* Pestaña Estudio: portada, navegación, filtro y reparto a cada sección. */
import { ACTS, mount, resolve } from "./actividades/index.js";
import * as aventura from "./aventura.js";
import * as consulta from "./consulta.js";
import * as guias from "./guias.js";
import * as lecciones from "./lecciones.js";
import * as mapa from "./mapa.js";
import { draw, runQuiz } from "./practica.js";
import * as store from "./store.js";
import * as tarjetas from "./tarjetas.js";
import { BLOCKS, buildCatalog, UNITS } from "./temas.js";
import { btn, chips, confetti, h, icon, plural, ring, s } from "./ui.js";

const NAV = [["", "Inicio", "home"], ["aventura", "Aventura", "crown"], ["actividades", "Actividades", "puzzle"], ["tarjetas", "Tarjetas", "cards"], ["preguntas", "Preguntas", "quiz"], ["mapa", "Mapa", "graph"], ["consulta", "Consulta", "search"], ["guias", "Guías", "route"], ["documentos", "Documentos", "file"]];
let data = null;       // catálogo ya cruzado con las preguntas
let cleaners = [];
let token = 0;
let simCode = null;

function cleanup() { cleaners.forEach((f) => { try { f?.(); } catch { /* ya desmontado */ } }); cleaners = []; }
export function closeEstudio() { token++; cleanup(); document.body.classList.remove("in-estudio"); }

async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); }

export async function openEstudio(root, path, app) {
  const mine = ++token;
  document.body.classList.add("in-estudio");
  document.title = "Estudio · Sistemas Distribuidos";
  if (!data) {
    root.innerHTML = '<div class="es-loading" role="status"><i></i><i></i><i></i><span>Preparando el material…</span></div>';
    try {
      const lessons = await json("data/estudio/lecciones.json");
      data = { units: buildCatalog(lessons, app.sources()), repaso: lessons.repaso };
    } catch (error) {
      console.error(error);
      if (mine === token) root.innerHTML = '<div class="empty-state" style="margin-top:2rem"><strong>No se pudo cargar el material de estudio.</strong><br>Comprueba la conexión y recarga la página.</div>';
      return;
    }
    if (mine !== token) return;
  }
  cleanup();
  store.load();
  store.listen(notify);
  const parts = path.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const [area = "", a, b] = parts;
  const f = store.get().filter;
  const ctx = {
    ...app, store, units: data.units, repaso: data.repaso,
    match: (u) => (f.block === "all" || u.block === f.block) && (f.parcial === "all" || u.parcial === f.parcial),
    onClean: (fn) => cleaners.push(fn),
    simCode: () => (simCode ||= json("data/sim_code.json").catch((e) => { simCode = null; throw e; })),
    go: (to, replace) => { if (replace) history.replaceState(null, "", `#/estudio/${to}`); else location.hash = `#/estudio/${to}`; },
    refresh: () => openEstudio(root, path, app),
  };
  const main = h("div.es-main");
  const shell = h("div.es", {}, h("div.es-nav-wrap", {}, h("nav.es-nav", { "aria-label": "Secciones de Estudio" }, NAV.map(([to, text, ic]) => { const on = area === to || (area === "tema" && to === ""); return h("a", { href: `#/estudio${to ? `/${to}` : ""}`, "aria-current": on ? "page" : null, html: `${icon(ic)}<span>${text}</span>` }); })), status()),
    area === "tema" || (["aventura", "actividades"].includes(area) && a) ? null : filterBar(ctx), main);
  root.replaceChildren(shell);
  const views = {
    "": () => home(main, ctx), tema: () => lecciones.view(main, ctx, a, b), aventura: () => aventura.view(main, ctx, a), actividades: () => activities(main, ctx, a), tarjetas: () => tarjetas.view(main, ctx, data.units.has(a) ? a : null),
    preguntas: () => questions(main, ctx, a), mapa: () => mapa.view(main, ctx, a), consulta: () => consulta.view(main, ctx, a, b), guias: () => guias.view(main, ctx), documentos: () => guias.docs(main, ctx),
  };
  (views[area] || views[""])();
  shell.querySelector(".es-nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
}

/* Puntos y racha en la barra */
function status() {
  const r = store.rank(); const n = store.streak();
  return h("a.es-status", { href: "#/estudio/aventura", "aria-label": `Rango ${r.name}, ${store.get().xp} puntos, racha de ${n} días`, html: `${ring(r.pct, 34, r.n)}<span><b data-xp>${store.get().xp} XP</b><small>${icon("flame", n ? "on" : "")}<i data-streak>${n}</i></small></span>` });
}
let toastTimer = null;
function notify({ points, why, up, badge }) {
  document.querySelectorAll(".es [data-xp]").forEach((x) => (x.textContent = `${store.get().xp} XP`));
  document.querySelectorAll(".es [data-streak]").forEach((x) => (x.textContent = store.streak()));
  const node = document.querySelector(".es .es-status .es-ring"); if (node) node.outerHTML = ring(store.rank().pct, 34, store.rank().n);
  if (up) confetti(80);
  let box = document.querySelector(".es-gain"); if (!box) { box = h("div.es-gain", { role: "status" }); document.body.append(box); }
  const line = h("p", { class: up || badge ? "big" : "", html: badge ? `${icon("trophy")} Insignia: <strong>${badge}</strong>` : up ? `${icon("crown")} Nuevo rango: <strong>${up.name}</strong>` : `<strong>+${points} XP</strong> ${why}` });
  if (!badge && !up) box.querySelectorAll("p:not(.big)").forEach((p) => p.remove());
  box.append(line); setTimeout(() => line.remove(), up || badge ? 4200 : 1500);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => box.remove(), 4800);
}

function filterBar(ctx) {
  const f = store.get().filter; const set = (k, v) => { f[k] = v; store.save(); ctx.refresh(); };
  return h("div.es-filter", {}, chips([["all", "Todo"], ...Object.entries(BLOCKS).map(([k, b]) => [k, b.name])], f.block, (v) => set("block", v), "Bloque"), chips([["all", "Los dos parciales"], [1, "Parcial 1"], [2, "Parcial 2"]], f.parcial, (v) => set("parcial", v), "Parcial"));
}

/* ---------------------------------------------------------------- Portada */

function metro(ctx) {
  const W = 1240; const H = 520; const Y = { teoria: 120, lab: 270, icegrid: 420 }; const SPLIT = 560;
  const lines = Object.keys(BLOCKS).map((b) => { const us = UNITS.filter((u) => u.block === b); const p1 = us.filter((u) => u.parcial === 1); const p2 = us.filter((u) => u.parcial === 2); const put = (l, x0, x1) => l.map((u, i) => [u, l.length === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (l.length - 1)]); return [b, [...put(p1, 190, 490), ...put(p2, b === "icegrid" ? 760 : 640, b === "icegrid" ? 1060 : 1170)]]; });
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, s("line", { x1: SPLIT, x2: SPLIT, y1: 40, y2: H - 30, class: "split" }), s("text", { x: 340, y: 38, class: "zone" }, "PARCIAL 1"), s("text", { x: 900, y: 38, class: "zone" }, "PARCIAL 2"));
  const box = h("div.es-metro", {}, svg);
  lines.forEach(([b, st], k) => {
    const y = Y[b]; const last = st.at(-1)[1]; const d = b === "teoria" ? `M70 270V${y + 40}Q70 ${y} 110 ${y}H${last}` : b === "lab" ? `M70 ${y}H${last}` : `M70 270V${y - 40}Q70 ${y} 110 ${y}H${last}`;
    svg.append(s("path", { d, class: "rail", stroke: BLOCKS[b].color }), s("path", { d, class: "shine" }));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) for (let i = 0; i < 2; i++) svg.append(s("circle", { r: 5, class: "packet" }, s("animateMotion", { path: d, dur: `${15 + k * 3}s`, begin: `${-i * 7 - k * 2}s`, repeatCount: "indefinite" })));
    svg.append(s("text", { x: 104, y: y - 16, class: "lname" }, BLOCKS[b].name));
    st.forEach(([u, x], i) => { const m = store.mastery(ctx.units.get(u.id), tarjetas.cardIds(u.id)); box.append(h("a.es-stop", { href: `#/estudio/tema/${u.id}`, class: `${ctx.match(u) ? "" : "dim"} ${m >= 80 ? "full" : ""}`, style: { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, "--c": u.color, "--d": `${(i + k) * 0.05}s` }, "aria-label": `${u.name}, dominio ${m} por ciento`, html: `${ring(m, 58)}<span class="ic">${icon(u.icon)}</span><b>${u.name}</b><small>${m} %</small>` })); });
  });
  svg.append(s("circle", { cx: 70, cy: 270, r: 17, class: "hub" }), s("circle", { cx: 70, cy: 270, r: 7, fill: "#fff" }));
  return box;
}

function home(root, ctx) {
  const d = store.get(); const due = tarjetas.dueCards(ctx.match).length; const mine = UNITS.filter(ctx.match).map((u) => ctx.units.get(u.id));
  const score = new Map(mine.map((u) => [u.id, store.mastery(u, tarjetas.cardIds(u.id))])); const avg = mine.length ? Math.round([...score.values()].reduce((a, b) => a + b, 0) / mine.length) : 0;
  const started = mine.filter((u) => store.readCount(u) && store.readCount(u) < u.sections.length); const next = started[0] || mine.find((u) => !store.readCount(u)); const sec = next?.sections.find((x) => !store.isRead(next.id, x.id));
  const tried = mine.filter((u) => (d.quiz[u.id]?.[1] || 0) >= 5).sort((a, b) => d.quiz[a.id][0] / d.quiz[a.id][1] - d.quiz[b.id][0] / d.quiz[b.id][1]); const weak = tried[0];
  const exam = [1, 2].map((p) => [p, d.exam[p]]).filter(([, x]) => x && guias.daysLeft(x) >= 0).sort((a, b) => (a[1] < b[1] ? -1 : 1))[0];
  const todo = [
    sec ? [next.icon, next.color, store.readCount(next) ? "Sigue por donde ibas" : "Empieza por aquí", `${next.name}: ${sec.title}`, `#/estudio/tema/${next.id}/${sec.id}`] : null,
    due ? ["cards", "#b45309", `${plural(due, "tarjeta pendiente", "tarjetas pendientes")}`, "Cinco minutos y no se te olvidan", "#/estudio/tarjetas"] : ["cards", "#b45309", "Aprende 12 tarjetas", "Las de hoy volverán mañana para fijarlas", "#/estudio/tarjetas"],
    weak ? ["target", "#8b1e3f", `Refuerza ${weak.name}`, `Aciertas ${d.quiz[weak.id][0]} de ${d.quiz[weak.id][1]}: es tu punto débil`, `#/estudio/preguntas/${weak.id}`] : ["bolt", "#8b1e3f", "Calienta en 60 segundos", "Verdadero o falso contrarreloj", "#/estudio/actividades/vf"],
    exam ? ["route", "#1d4ed8", `Parcial ${exam[0]}: ${guias.daysLeft(exam[1]) === 0 ? "es hoy" : `en ${plural(guias.daysLeft(exam[1]), "día", "días")}`}`, "Mira qué toca hoy en tu plan", "#/estudio/guias"] : ["route", "#1d4ed8", "Pon la fecha del examen", "Y te reparto los temas por días", "#/estudio/guias"],
  ].filter(Boolean);
  const nq = mine.reduce((a, u) => a + u.questions.filter((q) => q.playable).length, 0);
  root.append(
    h("section.es-hero", {}, h("div.es-hero-h", {}, h("div", {}, h("p.es-kicker", {}, "Sistemas Distribuidos"), h("h1", {}, "Todo el temario, estación a estación"), h("p", {}, "Tres líneas, dos parciales y 21 temas. Cada parada tiene su lección, sus actividades, sus tarjetas y sus preguntas.")), h("div.es-hero-r", { html: `${ring(avg, 96, `${avg}<i>%</i>`)}<span>Dominio${d.filter.block !== "all" || d.filter.parcial !== "all" ? " de lo filtrado" : " total"}</span>` })), metro(ctx),
      h("ul.es-metro-m", {}, Object.entries(BLOCKS).map(([b, info]) => { const us = mine.filter((u) => u.block === b); return us.length ? h("li", { style: { "--c": info.color } }, h("h2", {}, info.name), h("ol", {}, us.map((u) => h("li", {}, h("a", { href: `#/estudio/tema/${u.id}`, html: `${ring(score.get(u.id), 40)}<span class="ic">${icon(u.icon)}</span><b>${u.name}<small>Parcial ${u.parcial} · ${store.readCount(u)}/${u.sections.length} secciones</small></b>` }))))) : null; }))),
    h("section", {}, h("h2", {}, "Qué hacer hoy"), h("div.es-today", {}, todo.map(([ic, c, t, x, to]) => h("a", { href: to, style: { "--c": c } }, h("span", { html: icon(ic) }), h("div", {}, h("strong", {}, t), h("small", {}, x)), h("i", { html: icon("next") }))))),
    h("section", {}, h("h2", {}, "Explora"), h("div.es-explore", {}, [
      ["aventura", "crown", "Aventura", "Cinco mundos, 21 niveles y un jefe en cada uno", "x-aventura"], ["actividades", "puzzle", "Actividades", `${ACTS.length} laboratorios y juegos: relojes, bizantinos, descriptores…`, "x-act"], ["tarjetas", "cards", "Tarjetas", `${tarjetas.CARDS.length} con repaso espaciado`, "x-cards"], ["preguntas", "quiz", "Preguntas", `${nq} con respuesta y explicación`, "x-quiz"], ["mapa", "graph", "Mapa conceptual", "120 conceptos conectados", "x-map"], ["consulta/comparativas", "table", "Comparativas", "Tablas con celdas que se tapan", "x-table"], ["consulta/radar", "target", "Qué cae más", "Lo más preguntado en otros años", "x-radar"], ["consulta/chuletas", "print", "Chuletas", "Resúmenes listos para imprimir", "x-print"], ["guias", "route", "Guías y plan", "Qué hacer y en qué orden", "x-guide"], ["documentos", "file", "Documentos", "Diapositivas, enunciados y exámenes", "x-doc"],
    ].map(([to, ic, t, x, cls]) => h("a", { href: `#/estudio/${to}`, class: cls }, h("span", { html: icon(ic) }), h("strong", {}, t), h("small", {}, x))))),
    heat(d), h("p.es-hint", {}, "El progreso se guarda solo en este navegador. ", btn("Borrar mi progreso de Estudio", () => ctx.confirm({ title: "¿Borrar el progreso de Estudio?", message: "Se pierden puntos, tarjetas, estrellas y secciones leídas. Tus exámenes y tests no se tocan.", confirmLabel: "Borrar", onConfirm: () => { store.reset(); ctx.refresh(); } }), "link")));
}
function heat(d) {   // últimas 18 semanas
  const cells = []; const today = new Date(); const back = 17 * 7 + ((today.getDay() + 6) % 7);
  for (let i = back; i >= 0; i--) { const k = store.addDays(-i); const x = d.days[k] || 0; cells.push(h("i", { class: `l${x ? (x < 20 ? 1 : x < 60 ? 2 : x < 150 ? 3 : 4) : 0}`, title: `${k}: ${x} XP` })); }
  return h("section.es-heat", {}, h("h2", {}, "Tu constancia"), h("div.es-heat-g", { role: "img", "aria-label": `${Object.keys(d.days).length} días de estudio registrados` }, cells), h("p.es-hint", {}, `Racha actual: ${plural(store.streak(), "día", "días")}. Cada cuadro es un día; cuanto más oscuro, más puntos.`));
}

/* ------------------------------------------------------------ Actividades */

const GROUPS = [["Laboratorios de algoritmos", ["relojes", "cortes", "reticulo", "fisico", "snapshot", "mutex", "eleccion", "multicast", "bizantinos", "consistencia", "quorum"]], ["Comunicación y protocolos", ["semantica", "bytes", "eventos", "viajes", "proxies", "excepciones"]], ["Spotifice e IceGrid", ["trazas", "lease", "taller", "replicas", "bugs", "huecos"]], ["Juegos de repaso", ["vf", "parejas", "ordenar", "explicalo"]]];
function activities(root, ctx, ref) {
  if (ref) {
    const r = resolve(ref); const back = h("a.es-back", { href: "#/estudio/actividades", html: `${icon("prev")} Actividades` });
    if (!r) return root.append(back, h("p.es-empty", {}, "Esa actividad no existe."));
    document.title = `${r.title} · Estudio`; const units = r.act.units.map((u) => ctx.units.get(u)); const body = h("div.es-panel");
    root.append(back, h("header.es-act-head", {}, h("span", { html: icon(r.act.icon) }), h("div", {}, h("h1", {}, r.act.title), h("p", {}, r.act.desc), h("div.es-row", {}, units.slice(0, 6).map((u) => h("a.es-tag-u", { href: `#/estudio/tema/${u.id}`, style: { "--c": u.color } }, u.name))))), body);
    ctx.onClean(mount(body, ref, ctx)); return;
  }
  const acts = store.get().acts; const best = (id) => { const l = Object.entries(acts).filter(([k]) => k === id || k.startsWith(`${id}-`)).map(([, v]) => v); return l.length ? Math.max(...l) : null; };
  root.append(h("header.es-head", {}, h("h1", {}, "Actividades"), h("p", {}, "Toca, rompe y comprueba. Casi todas tienen un reto que genera preguntas nuevas cada vez.")),
    ...GROUPS.map(([name, ids]) => { const list = ids.map((id) => resolve(id).act).filter((a) => a.units.some((u) => ctx.match(ctx.units.get(u)))); return list.length ? h("section", {}, h("h2", {}, name), h("div.es-tiles.acts", {}, list.map((a) => { const u = ctx.units.get(a.units.find((x) => ctx.match(ctx.units.get(x)))); const b = best(a.id); return h("a.es-tile", { href: `#/estudio/actividades/${a.id}`, style: { "--c": u.color } }, h("span.es-tile-i", { html: icon(a.icon) }), h("strong", {}, a.title), h("small", {}, a.desc), b === null ? null : h("em", {}, `mejor marca ${b} %`)); }))) : null; }));
}

/* -------------------------------------------------------------- Preguntas */

function questions(root, ctx, unit) {
  const body = h("div"); const one = data.units.get(unit); const units = one ? [one] : [...ctx.units.values()].filter(ctx.match); const pool = units.flatMap((u) => u.questions).filter((q) => q.playable);
  const start = (list) => { const box = h("div.es-panel.es-narrow"); body.replaceChildren(btn(`${icon("prev")} Elegir otras`, () => ctx.refresh(), "small"), box); runQuiz(box, list, ctx, { again: () => start(draw(list.length < pool.length ? pool : list, list.length)) }); window.scrollTo({ top: 0, behavior: "instant" }); };
  const q = store.get().quiz; const weak = [...units].filter((u) => q[u.id]?.[1]).sort((a, b) => q[a.id][0] / q[a.id][1] - q[b.id][0] / q[b.id][1]).slice(0, 3);
  body.append(h("div.es-row.center", {}, [10, 20, 30].map((n) => btn(`${n} mezcladas`, () => start(draw(pool, n)), n === 10 ? "primary big" : "big", { disabled: !pool.length })), weak.length ? btn("Mis puntos débiles", () => start(draw(weak.flatMap((u) => u.questions), 15)), "big") : null, h("a.es-btn.big", { href: "#/teoria" }, "Teoría de la Prueba 2, de 10 en 10")),
    one ? h("section", {}, h("h2", {}, "Por sección"), h("div.es-secs", {}, one.sections.filter((x) => x.questions.some((y) => y.playable)).map((x) => h("button", { type: "button", onclick: () => start(draw(x.questions, 10)) }, h("span", {}, x.title), h("b", {}, String(x.questions.filter((y) => y.playable).length)))))) :
      h("section", {}, h("h2", {}, "Por tema"), h("div.es-tiles", {}, units.map((u) => { const n = u.questions.filter((x) => x.playable).length; const r = q[u.id]; return h("a.es-tile", { href: `#/estudio/preguntas/${u.id}`, style: { "--c": u.color } }, h("span.es-tile-i", { html: icon(u.icon) }), h("strong", {}, u.name), h("small", {}, `${n} preguntas${r ? ` · aciertas ${Math.round((r[0] / r[1]) * 100)} % de ${r[1]}` : ""}`)); }))));
  root.append(h("header.es-head", {}, h("h1", {}, one ? `Preguntas: ${one.name}` : "Preguntas"), h("p", {}, `${pool.length} preguntas ${units.every((u) => u.block === "teoria") ? "de exámenes reales" : "de exámenes y de los tests de laboratorio"}. Respondes, ves el porqué y saltas a la página que lo explica.`)), body);
}
