/* Preguntas con respuesta inmediata: práctica por tema, jefes y retos generados. */
import { codeHtml } from "../code.js";
import { btn, esc, h, icon, verdict } from "./ui.js";
import { inline } from "./md.js";
import { shuffle } from "./logica.js";
import * as store from "./store.js";

const LETTERS = "abcdefghij";
// En los exámenes hay fórmulas y nombres con * que no son cursiva: solo se escapan
const plain = (t) => esc(t).replace(/\n/g, "<br>");

/* Una pregunta. onAnswer(ok) se llama una vez. */
export function questionCard(q, ctx, { onAnswer, number = "", silent = false } = {}) {
  const multi = q.options.filter((o) => o.ok).length > 1;
  const options = q.fixed ? q.options : shuffle(q.options);
  const chosen = new Set();
  const out = h("div.es-verdict", { hidden: true });
  const more = h("div.es-why", { hidden: true });
  const buttons = options.map((o, i) =>
    h("button.es-q-opt", { type: "button", "aria-pressed": "false", onclick: () => {
      if (!multi) { chosen.clear(); chosen.add(o); return finish(); }
      if (chosen.has(o)) chosen.delete(o); else chosen.add(o);
      buttons[i].setAttribute("aria-pressed", String(chosen.has(o)));
      send.disabled = !chosen.size;
    } }, h("b", {}, LETTERS[i]), h("span", { html: q.src === "exam" ? plain(o.text) : inline(o.text) })));
  const send = multi ? btn("Comprobar", () => finish(), "primary", { disabled: true }) : null;

  function finish() {
    const ok = options.every((o) => o.ok === chosen.has(o));
    buttons.forEach((b, i) => {
      b.disabled = true;
      if (options[i].ok) b.classList.add("ok");
      else if (chosen.has(options[i])) b.classList.add("no");
    });
    if (send) send.hidden = true;
    out.hidden = false;
    verdict(out, ok, ok ? `${icon("check")} <strong>Correcto</strong>` : `${icon("x")} <strong>Incorrecto.</strong> ${multi ? "Las correctas están en verde." : `La correcta es la ${LETTERS[options.findIndex((o) => o.ok)]}.`}`);
    more.hidden = false;
    more.innerHTML = q.why ? q.why.split("\n").map((p) => `<p>${q.src === "exam" ? plain(p) : inline(p)}</p>`).join("") : "<p>No hay explicación escrita para esta pregunta.</p>";
    const links = h("div.es-row");
    if (q.ref) links.append(btn(`${icon("book")} Ver en el temario, p. ${q.ref.page}`, () => ctx.openPage(q.ref.deck, q.ref.page), "small"));
    if (q.exam) links.append(h("a.es-btn.small", { href: `#/exam/${encodeURIComponent(q.exam)}`, html: `${icon("file")} Abrir el examen` }));
    more.append(links);
    const code = codeHtml(q.code, ctx.code);
    if (code) more.append(h("details.es-det", {}, h("summary", {}, "Ver el código que lo responde"), h("div", { html: code })));
    if (!silent && q.unit) store.answer(q.unit, ok);
    onAnswer?.(ok);
  }
  return h("article.es-q", {},
    h("p.es-q-tag", {}, number ? h("b", {}, number) : null, q.label || "", multi ? h("em", {}, "Varias correctas") : null),
    h("p.es-q-text", { html: q.src === "exam" ? plain(q.text) : inline(q.text) }),
    h("div.es-q-opts", {}, buttons), send, out, more);
}

/* Serie de preguntas con barra de progreso. onDone({ok,total,wrong}) al acabar. */
export function runQuiz(root, questions, ctx, { onDone, lives = 0, onProgress, again = null, silent = false } = {}) {
  let i = 0;
  let ok = 0;
  let left = lives;
  const wrong = [];
  const bar = h("div.es-bar", { role: "progressbar", "aria-label": "Progreso", "aria-valuemin": 0, "aria-valuemax": questions.length }, h("i"));
  const body = h("div");
  const hearts = h("span.es-hearts", { "aria-live": "polite" });
  root.replaceChildren(h("div.es-quiz-top", {}, bar, lives ? hearts : null), body);
  const paint = () => {
    bar.firstChild.style.width = `${(i / questions.length) * 100}%`;
    bar.setAttribute("aria-valuenow", i);
    if (lives) { hearts.innerHTML = Array.from({ length: lives }, (_, k) => icon("heart", k < left ? "on" : "off")).join(""); hearts.setAttribute("aria-label", `Te quedan ${left} vidas`); }
  };
  const end = () => { paint(); const res = { ok, total: questions.length, wrong, dead: lives > 0 && left <= 0 }; if (onDone) onDone(res, body); else summary(body, res, ctx, again); };
  function show() {
    paint();
    const q = questions[i];
    const next = btn(i + 1 < questions.length ? "Siguiente" : "Ver resultado", () => { i++; if (i < questions.length && !(lives && left <= 0)) show(); else end(); }, "primary", { hidden: true });
    const card = questionCard(q, ctx, { number: `${i + 1} de ${questions.length}`, silent, onAnswer: (good) => {
      if (good) ok++; else { wrong.push(q); left--; }
      if (lives && left <= 0) next.textContent = "Ver resultado";
      next.hidden = false;
      next.focus({ preventScroll: true });
      onProgress?.(good, { i: i + 1, ok, left });
      paint();
    } });
    body.replaceChildren(card, h("div.es-row.end", {}, next));
  }
  if (!questions.length) { body.append(h("p.es-empty", {}, "No hay preguntas con ese filtro.")); return; }
  show();
}

export function summary(body, { ok, total, wrong }, ctx, again) {
  const pct = Math.round((ok / total) * 100);
  body.replaceChildren(h("div.es-result", {},
    h("p.es-result-n", {}, `${ok}/${total}`),
    h("p", {}, pct >= 80 ? "Muy bien: este tema lo tienes." : pct >= 50 ? "Vas por buen camino. Repasa las que has fallado." : "Conviene volver a la lección antes de repetir."),
    wrong.length ? h("details.es-det", {}, h("summary", {}, `Repasar ${wrong.length === 1 ? "la fallada" : `las ${wrong.length} falladas`}`), h("ul", {}, wrong.map((q) => h("li", {}, h("span", { html: q.src === "exam" ? plain(q.text) : inline(q.text) }), h("br"), h("strong", {}, "Correcta: "), h("span", { html: q.options.filter((o) => o.ok).map((o) => (q.src === "exam" ? plain(o.text) : inline(o.text))).join(" · ") }), q.ref ? btn(`p. ${q.ref.page}`, () => ctx.openPage(q.ref.deck, q.ref.page), "small") : null)))) : null,
    again ? h("div.es-row", {}, btn("Otra ronda", again, "primary")) : null));
}

export const draw = (questions, n, filter = () => true) => shuffle(questions.filter((q) => q.playable && filter(q))).slice(0, n);

/* Reto generado: make() devuelve {q, view?, o:[textos], ok:índice, why}. Guarda la mejor marca. */
export function challenge(root, id, make, { rounds = 5, points = 15, title = "Reto" } = {}) {
  const box = h("section.es-reto");
  root.append(box);
  const best = () => store.get().acts[id];
  function intro() {
    box.replaceChildren(h("div.es-reto-h", { html: `${icon("target")}<strong>${title}</strong><span>${rounds} preguntas generadas${best() === undefined ? "" : ` · tu mejor marca: ${best()} %`}</span>` }), btn(best() === undefined ? "Empezar el reto" : "Repetir el reto", () => play(0, 0), "primary"));
  }
  function play(i, ok) {
    if (i === rounds) {
      const pct = Math.round((ok / rounds) * 100);
      store.scoreActivity(id, pct, points);
      box.replaceChildren(h("div.es-result", {}, h("p.es-result-n", {}, `${ok}/${rounds}`), h("p", {}, pct === 100 ? "Pleno. Dominas este mecanismo." : pct >= 60 ? "Bien. Con otra ronda lo cierras." : "Vuelve a jugar con el simulador de arriba y repite."), h("div.es-row", {}, btn("Otra ronda", () => play(0, 0), "primary"))));
      return;
    }
    const m = make(i);
    const right = m.o[m.ok ?? 0];
    const out = h("div.es-verdict", { hidden: true });
    const next = btn(i + 1 < rounds ? "Siguiente" : "Terminar", () => play(i + 1, ok), "primary", { hidden: true });
    const texts = m.keep ? m.o : shuffle(m.o);
    const list = texts.map((o) => btn(inline(String(o)), (e) => {
      const good = o === right;
      if (good) ok++;
      list.forEach((b, k) => { b.disabled = true; if (texts[k] === right) b.classList.add("ok"); });
      if (!good) e.currentTarget.classList.add("no");
      out.hidden = false;
      verdict(out, good, `<strong>${good ? "Correcto." : "No."}</strong> ${inline(m.why)}`);
      next.hidden = false;
    }, "opt"));
    box.replaceChildren(h("p.es-q-tag", {}, h("b", {}, `${i + 1} de ${rounds}`)), h("p.es-q-text", { html: inline(m.q) }), m.view || "", h("div.es-opts", {}, list), out, h("div.es-row.end", {}, next));
  }
  intro();
  return box;
}
