/* Guías con pasos, plan por fechas y biblioteca de documentos. */
import { GUIAS, TECNICAS } from "./contenido/guias.js";
import * as store from "./store.js";
import { cardIds } from "./tarjetas.js";
import { btn, h, icon, plural } from "./ui.js";

const link = (to) => (to === "repaso" ? "#/repaso" : to.startsWith("test/") ? `#/${to}` : to.startsWith("sim/") ? `#/simulador/${to.slice(4)}` : `#/estudio/${to}`);
const parse = (d) => { const [y, m, x] = d.split("-").map(Number); return new Date(y, m - 1, x); };
export const daysLeft = (d) => Math.round((parse(d) - parse(store.day())) / 864e5);
const nice = (d) => parse(d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });

/* Reparte los temas pendientes del parcial entre los días que quedan */
export function plan(ctx, parcial, date) {
  const left = daysLeft(date); if (left < 1) return [];
  const units = [...ctx.units.values()].filter((u) => u.parcial === parcial).map((u) => ({ u, m: store.mastery(u, cardIds(u.id)) })).filter((x) => x.m < 85);
  const review = left >= 6 ? 2 : left >= 3 ? 1 : 0; const work = left - review; const days = Array.from({ length: left }, (_, i) => ({ date: store.addDays(i), units: [], review: i >= work }));
  const total = units.reduce((a, x) => a + (100 - x.m), 0); let acc = 0;
  units.forEach((x) => { const mid = acc + (100 - x.m) / 2; acc += 100 - x.m; days[Math.min(work - 1, Math.floor((mid / total) * work))].units.push(x.u); });
  return days;
}

export function view(root, ctx) {
  const data = store.get(); const zone = h("div"); let parcial = data.filter.parcial === "all" ? 1 : data.filter.parcial;
  function paint() {
    const date = data.exam[parcial] || ""; const left = date ? daysLeft(date) : null; const days = date ? plan(ctx, parcial, date) : [];
    zone.replaceChildren(h("div.es-plan-h", {}, h("div", {}, h("h2", {}, "Plan hasta el examen"), h("p", {}, date ? (left > 0 ? `Quedan ${plural(left, "día", "días")}. Se recalcula con lo que ya dominas.` : left === 0 ? "Es hoy. ¡Suerte!" : "Esa fecha ya ha pasado.") : "Pon la fecha y se reparten los temas que te faltan.")), h("label", {}, "Parcial", h("select", { onchange: (e) => { parcial = +e.target.value; paint(); } }, [1, 2].map((p) => h("option", { value: p, selected: p === parcial }, `Parcial ${p}`)))), h("label", {}, "Fecha del examen", h("input", { type: "date", value: date, min: store.day(), onchange: (e) => { if (e.target.value) data.exam[parcial] = e.target.value; else delete data.exam[parcial]; store.save(); paint(); } }))),
      days.length ? h("ol.es-days", {}, days.slice(0, 28).map((d, i) => h("li", { class: `${i === 0 ? "today" : ""} ${d.review ? "review" : ""}` }, h("b", {}, i === 0 ? "Hoy" : nice(d.date)), ...d.units.map((u) => h("a", { href: `#/estudio/tema/${u.id}`, style: { "--c": u.color } }, u.name)), d.review ? h("span", {}, "Repaso y un examen completo") : !d.units.length ? h("span", {}, "Tarjetas y preguntas mezcladas") : null))) : "");
  }
  const guides = GUIAS.filter((g) => (g.block === "all" || data.filter.block === "all" || g.block === data.filter.block) && (g.parcial === "all" || data.filter.parcial === "all" || g.parcial === data.filter.parcial));
  root.append(h("header.es-head", {}, h("h1", {}, "Guías de estudio"), h("p", {}, "Qué hacer, en qué orden y dónde se suele fallar.")), h("section.es-panel", {}, zone),
    h("div.es-guides", {}, guides.map((g) => {
      const key = (i) => `guia/${g.id}/${i}`; const count = h("small"); const bar = h("i");
      const upd = () => { const n = g.steps.filter((_, i) => data.done[key(i)]).length; count.textContent = `${n} de ${g.steps.length} pasos · ${g.time}`; bar.style.width = `${(n / g.steps.length) * 100}%`; }; upd();
      return h("details.es-guide", { class: g.block }, h("summary", {}, h("span.es-tile-i", { html: icon(g.icon) }), h("div", {}, h("strong", {}, g.title), count, h("span.es-bar", {}, bar))), h("p", {}, g.intro),
        h("ol", {}, g.steps.map(([t, to], i) => h("li", {}, h("input", { type: "checkbox", checked: Boolean(data.done[key(i)]), "aria-label": `Hecho: ${t}`, onchange: (e) => { if (e.target.checked) data.done[key(i)] = 1; else delete data.done[key(i)]; store.save(); upd(); } }), h("a", { href: link(to) }, t)))),
        h("h4", {}, "Donde se suele fallar"), h("ul.es-traps", {}, g.traps.map((t) => h("li", {}, t)))); })),
    h("h2", {}, "Cómo estudiar mejor"), h("div.es-tiles", {}, TECNICAS.map(([t, x, ic]) => h("div.es-tile.flat", { style: { "--c": "#b45309" } }, h("span.es-tile-i", { html: icon(ic) }), h("strong", {}, t), h("small", {}, x)))));
  paint();
}

const DOCS = [
  ["Teoría del parcial 1", "teoria", 1, [["Introducción y conceptos básicos", "temario/ssdd/intro.pdf", "intro", "Diapositivas"], ["Diseño de protocolos", "temario/ssdd/protocol-design.pdf", "protocol-design", "Diapositivas"], ["Invocación remota", "temario/ssdd/remote-invocation.pdf", "remote-invocation", "Diapositivas"], ["Comunicación indirecta", "temario/ssdd/indirect.pdf", "indirect", "Diapositivas"]]],
  ["Teoría del parcial 2", "teoria", 2, [["Apuntes de Sistemas Distribuidos", "", "apuntes", "Tiempo, estados globales, coordinación y replicación"]]],
  ["Laboratorio: apuntes", "lab", "all", [["Apuntes del laboratorio, con preguntas y código", "temario/lab/apuntes_laboratorio.pdf", "lab", "Proyecto base, ejercicios 1 a 7 e IceGrid"], ["Apuntes de Spotifice", "temario/lab/apuntes_spotifice.pdf", null, "Resumen de los ejercicios"]]],
  ["Laboratorio: enunciados del parcial 1", "lab", 1, [["Proyecto base", "temario/lab/enunciado_base.pdf", null, "Enunciado"], ["Ejercicio 1: estados e histórico", "temario/lab/enunciado_e1.pdf", null, "Enunciado"], ["Ejercicio 2: playlists", "temario/lab/enunciado_e2.pdf", null, "Enunciado"]]],
  ["Laboratorio: enunciados del parcial 2", "lab", 2, [["Ejercicio 3: autenticación", "temario/lab/enunciado_e3.pdf", null, "Enunciado"], ["Ejercicio 4: caducidad de sesiones", "temario/lab/enunciado_e4.pdf", null, "Enunciado"], ["Ejercicio 5: búsqueda de pistas", "temario/lab/enunciado_e5.pdf", null, "Enunciado"], ["Ejercicio 6: directorio", "temario/lab/enunciado_e6.pdf", null, "Enunciado"]]],
  ["Trabajo de IceGrid", "icegrid", 2, [["Despliegue con IceGrid", "temario/lab/enunciado_despliegue.pdf", null, "Enunciado"], ["Ejercicio 7: réplicas", "temario/lab/enunciado_e7.pdf", null, "Enunciado"]]],
];
export function docs(root, ctx) {
  const f = store.get().filter; const ok = (b, p) => (f.block === "all" || b === f.block) && (f.parcial === "all" || p === "all" || p === f.parcial);
  const card = ([t, file, deck, sub], b) => { const src = file || ctx.deckFile(deck); return h("div.es-doc", { class: b }, h("span.es-doc-i", { "aria-hidden": "true" }, "PDF"), h("div", {}, h("strong", {}, t), h("small", {}, sub), h("div.es-row", {}, deck ? btn("Abrir aquí", () => ctx.openPage(deck, 1), "small primary") : null, src ? h("a.es-btn.small", { href: src, target: "_blank", rel: "noopener" }, "Abrir el PDF") : null))); };
  const exams = ctx.exams.filter((e) => f.block !== "lab" && f.block !== "icegrid" && (f.parcial === "all" || e.code.startsWith(`P${f.parcial}`)));
  const years = [...new Set(exams.map((e) => e.year))].sort().reverse();
  root.append(h("header.es-head", {}, h("h1", {}, "Documentos"), h("p", {}, "Diapositivas, apuntes, enunciados y exámenes de otros años en un solo sitio.")),
    ...DOCS.filter(([, b, p]) => ok(b, p)).map(([t, b, , l]) => h("section", {}, h("h2", {}, t), h("div.es-docs", {}, l.map((x) => card(x, b))))),
    years.length ? h("section", {}, h("h2", {}, "Exámenes de teoría"), h("div.es-years", {}, years.map((y) => h("details", { open: y === years[0] }, h("summary", {}, y), h("div.es-row", {}, exams.filter((e) => e.year === y).map((e) => h("a.es-btn.small", { href: `#/exam/${encodeURIComponent(e.id)}` }, e.codeLabel))))))) : null,
    f.block === "all" || f.block !== "teoria" ? h("section", {}, h("h2", {}, "Tests de laboratorio"), h("div.es-row", {}, ctx.labTests.filter((t) => f.parcial === "all" || (t.id.startsWith("lab-p") ? t.id.startsWith(`lab-p${f.parcial}`) : f.parcial === 2)).map((t) => h("a.es-btn.small", { href: `#/test/${t.id}` }, t.title.replace(/^.*?· /, ""))))) : null);
}
