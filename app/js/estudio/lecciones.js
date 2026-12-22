/* Lección: índice de secciones, texto, comprobaciones y preguntas de examen de cada sección. */
import { embed, resolve } from "./actividades/index.js";
import { render } from "./md.js";
import { draw, runQuiz } from "./practica.js";
import * as store from "./store.js";
import { cardIds, cardsOf } from "./tarjetas.js";
import { BLOCKS, UNITS } from "./temas.js";
import { btn, confetti, h, icon, plural, ring } from "./ui.js";

const DECKS = { intro: "Introducción", "protocol-design": "Diseño de protocolos", "remote-invocation": "Invocación remota", indirect: "Comunicación indirecta", apuntes: "Apuntes SSDD", lab: "Apuntes del laboratorio" };

export function view(root, ctx, id, sectionId) {
  const u = ctx.units.get(id);
  if (!u) { root.append(h("p.es-empty", {}, "Ese tema no existe. ", h("a", { href: "#/estudio" }, "Volver al inicio de Estudio"))); return; }
  const list = u.sections;
  let i = list.findIndex((x) => x.id === sectionId);
  if (i < 0) { i = sectionId ? 0 : list.findIndex((x) => !store.isRead(id, x.id)); if (i < 0) i = 0; }
  const sec = list[i]; const n = UNITS.findIndex((x) => x.id === id); const prevU = UNITS[n - 1]; const nextU = UNITS[n + 1];
  const href = (k) => `#/estudio/tema/${id}/${list[k].id}`;
  document.title = `${sec.title} · Estudio`;

  const toc = h("nav.es-toc", { "aria-label": "Secciones del tema" });
  const paintToc = () => {
    const pct = store.mastery(u, cardIds(id));
    toc.replaceChildren(h("div.es-toc-h", { html: `${ring(pct, 46, `${pct}`)}<span>Dominio<small>${store.readCount(u)} de ${list.length} secciones leídas</small></span>` }),
      h("ol", {}, list.map((s, k) => h("li", {}, h("a", { href: href(k), "aria-current": k === i ? "page" : null, class: store.isRead(id, s.id) ? "read" : "" }, h("i", { html: store.isRead(id, s.id) ? icon("check") : String(k + 1) }), h("span", {}, s.title))))));
  };
  paintToc();

  const body = h("div.es-prose"); render(body, sec.md, { key: `${id}/${sec.id}`, embed: (ref, slot) => embed(ref, slot, ctx) });

  const qs = sec.questions.filter((q) => q.playable); const zone = h("div");
  const exam = qs.length ? h("section.es-examq", {}, h("div", {}, h("strong", {}, `${plural(sec.questions.length, "pregunta", "preguntas")} ${u.block === "teoria" ? "de examen salen" : "de test salen"} de esta sección`), h("small", {}, u.block === "teoria" ? `Años: ${[...new Set(sec.questions.map((q) => q.year))].sort().join(", ")}` : "Del banco de preguntas de laboratorio")),
    btn(`Responder ${Math.min(5, qs.length)}`, () => runQuiz(zone, draw(qs, 5), ctx, {}), "primary")) : null;

  const last = i === list.length - 1;
  const done = btn(last ? `${icon("check")} Terminar el tema` : `${icon("check")} Leída, siguiente`, () => {
    store.markRead(id, sec.id); paintToc();
    if (last) { if (store.readCount(u) === list.length) confetti(); ctx.go(`tema/${id}/${sec.id}`, true); paintEnd(); } else location.hash = href(i + 1);
  }, "primary big");
  const end = h("div");
  const paintEnd = () => end.replaceChildren(resources(u));
  if (last) paintEnd();

  root.append(
    h("header.es-lesson-head", { style: { "--c": u.color } }, h("p.es-kicker", {}, `${BLOCKS[u.block].name} · Parcial ${u.parcial}`), h("h1", {}, u.title), h("p", {}, u.lead), h("span.es-lesson-i", { html: icon(u.icon), "aria-hidden": "true" })),
    h("div.es-lesson", { style: { "--c": u.color } }, h("details.es-toc-m", {}, h("summary", {}, `Sección ${i + 1} de ${list.length}: ${sec.title}`), h("ol", {}, list.map((s, k) => h("li", {}, h("a", { href: href(k) }, s.title))))), toc,
      h("article.es-sheet", {}, h("p.es-kicker", {}, `Sección ${i + 1} de ${list.length}`), h("h2", {}, sec.title), body,
        h("div.es-row.src", {}, btn(`${icon("book")} ${DECKS[sec.deck]}, p. ${sec.p[0]}${sec.p[1] !== sec.p[0] ? `–${sec.p[1]}` : ""}`, () => ctx.openPage(sec.deck, sec.p[0]), "small")), exam, zone,
        h("div.es-row.end.nav", {}, i ? h("a.es-btn", { href: href(i - 1), html: `${icon("prev")} Anterior` }) : null, store.isRead(id, sec.id) ? btn("Marcar como no leída", () => { store.markRead(id, sec.id, false); ctx.refresh(); }, "small") : null, done), end)),
    h("nav.es-between", { "aria-label": "Otros temas" }, prevU ? h("a", { href: `#/estudio/tema/${prevU.id}` }, h("small", {}, "Tema anterior"), prevU.name) : h("span"), nextU ? h("a", { href: `#/estudio/tema/${nextU.id}` }, h("small", {}, "Tema siguiente"), nextU.name) : h("span")));

  function resources(unit) {
    const pct = store.mastery(unit, cardIds(id));
    return h("section.es-res", {}, h("h3", {}, `Sigue con ${unit.name}`), h("p.es-hint", {}, `Dominio: ${pct} de 100. Cuenta lo leído, lo que aciertas y las tarjetas que ya van solas.`),
      h("div.es-tiles", {}, [...unit.acts.map((a) => { const r = resolve(a); return h("a.es-tile", { href: `#/estudio/actividades/${a}`, style: { "--c": unit.color } }, h("span.es-tile-i", { html: icon(r.act.icon) }), h("strong", {}, r.title), h("small", {}, r.act.desc)); }),
        h("a.es-tile", { href: `#/estudio/tarjetas/${id}`, style: { "--c": unit.color } }, h("span.es-tile-i", { html: icon("cards") }), h("strong", {}, "Tarjetas"), h("small", {}, `${cardsOf(id).length} para memorizar`)),
        h("a.es-tile", { href: `#/estudio/preguntas/${id}`, style: { "--c": unit.color } }, h("span.es-tile-i", { html: icon("quiz") }), h("strong", {}, "Preguntas"), h("small", {}, `${unit.questions.filter((q) => q.playable).length} con respuesta explicada`)),
        h("a.es-tile", { href: `#/estudio/aventura/${id}`, style: { "--c": unit.color } }, h("span.es-tile-i", { html: icon("crown") }), h("strong", {}, "Jefe del nivel"), h("small", {}, "Ocho preguntas y tres vidas")),
        unit.sim ? h("a.es-tile", { href: `#/simulador/${unit.sim}`, style: { "--c": unit.color } }, h("span.es-tile-i", { html: icon("play") }), h("strong", {}, "Simulador"), h("small", {}, "Ejecuta el ejercicio y sigue los mensajes")) : null].filter(Boolean)));
  }
}
