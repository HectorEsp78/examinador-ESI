/* Juegos con el contenido escrito y con el código real de la solución. */
import { ABIERTAS } from "../contenido/abiertas.js";
import { FALLOS, HUECOS, ORDENAR, PAREJAS, PASOS } from "../contenido/codigo.js";
import { VF } from "../contenido/vf.js";
import { shuffle } from "../logica.js";
import { inline } from "../md.js";
import * as store from "../store.js";
import { unitById } from "../temas.js";
import { btn, confetti, esc, h, icon, verdict } from "../ui.js";
import { highlight } from "../../code.js";

const picker = (label, options, value, onpick) => { const e = h("select", { "aria-label": label, onchange: () => onpick(e.value) }, options.map(([v, t]) => h("option", { value: v }, t))); e.value = value; return h("label.es-pick", {}, h("span", {}, label), e); };
const EX = { e0: "Proyecto base", e1: "Ejercicio 1", e2: "Ejercicio 2", e3: "Ejercicio 3", e4: "Ejercicio 4", e5: "Ejercicio 5", e6: "Ejercicio 6", e7: "Ejercicio 7" };
const FILES = { p: "media_provider.py", r: "media_render.py", c: "media_control.py", d: "discovery.py", m: "media_directory.py", x: "" };
const fnName = (key) => `${key.slice(2)}${FILES[key[0]] ? ` · ${FILES[key[0]]}` : ""}`;
const loading = (root) => { const p = h("p.es-hint", {}, "Cargando el código…"); root.append(p); return p; };

const parejas = {
  id: "parejas", title: "Parejas", desc: "Une cada concepto con lo que significa.", icon: "puzzle", units: ["t1", "t2", "t3", "t4", "t7", "t10", "l0", "l7", "g2", "g3"], opts: Object.keys(PAREJAS),
  mount(root, ctx, opt) {
    let id = PAREJAS[opt] ? opt : Object.keys(PAREJAS)[0];
    const board = h("div.es-pairs"); const out = h("div");
    function play() {
      const { pairs } = PAREJAS[id]; let sel = null; let miss = 0; let left = pairs.length;
      const make = (side, i, text) => h("button.es-pair", { type: "button", "aria-pressed": "false", onclick: (e) => tap(side, i, e.currentTarget), html: inline(text) });
      function tap(side, i, el) {
        if (sel && sel.side === side) { sel.el.setAttribute("aria-pressed", "false"); if (sel.el === el) { sel = null; return; } sel = null; }
        if (!sel) { sel = { side, i, el }; el.setAttribute("aria-pressed", "true"); return; }
        const ok = sel.i === i; const other = sel.el; sel = null;
        other.setAttribute("aria-pressed", "false");
        if (ok) {
          [el, other].forEach((x) => { x.classList.add("done"); x.disabled = true; x.style.setProperty("--k", `${(i * 137) % 360}`); });
          if (--left) verdict(out, true, `<strong>${inline(pairs[i][0])}</strong>: ${inline(pairs[i][1])}.`);
          else { const pct = Math.max(0, Math.round(100 - (miss / pairs.length) * 60)); store.scoreActivity(`parejas-${id}`, pct, 10); verdict(out, true, `<strong>Completado</strong> con ${miss} ${miss === 1 ? "fallo" : "fallos"}.`); if (!miss) confetti(50); }
        } else { miss++; [el, other].forEach((x) => { x.classList.add("shake"); setTimeout(() => x.classList.remove("shake"), 450); }); verdict(out, false, "No van juntas. Prueba otra."); }
      }
      board.replaceChildren(h("div", {}, shuffle(pairs.map((p, i) => [p, i])).map(([p, i]) => make("a", i, p[0]))), h("div", {}, shuffle(pairs.map((p, i) => [p, i])).map(([p, i]) => make("b", i, p[1]))));
      verdict(out, null, "Toca un elemento de cada columna.");
    }
    root.append(h("div.es-row", {}, picker("Tema", Object.entries(PAREJAS).map(([k, p]) => [k, p.title]), id, (v) => { id = v; play(); }), btn("Barajar", play)), board, out);
    play();
  },
};

const ordenar = {
  id: "ordenar", title: "Pon orden", desc: "Coloca en su sitio los pasos de un algoritmo o las líneas de una función.", icon: "order", units: ["t1", "t2", "t3", "t5", "t6", "t7", "t8", "t10", "l2", "l3", "l4", "l5", "l6", "l7", "g1"],
  opts: PASOS.map((p) => p.id),
  mount(root, ctx, opt) {
    const all = [...PASOS.map((p) => ({ ...p, code: false })), ...ORDENAR.map(([unit, e, key]) => ({ id: `${e}-${key}`, unit, title: `${EX[e]}: ${fnName(key)}`, code: true, e, key }))];
    let cur = all.find((x) => x.id === opt) || all[0];
    const src = h("div.es-lines"); const dst = h("div.es-lines.target"); const out = h("div"); const head = h("div");
    async function play() {
      let steps = cur.steps; let fixed = null;
      if (cur.code) {
        const mine = cur;
        let code; try { code = await ctx.simCode(); } catch { return verdict(out, false, "No se pudo cargar el código."); }
        if (mine !== cur || !root.isConnected) return;
        const lines = code[cur.e][cur.key].t.split("\n").filter((l) => l.trim() && !/^\s*#/.test(l));
        fixed = lines.shift(); steps = lines;
      }
      const pool = shuffle(steps.map((t, i) => ({ t, i }))); const chosen = [];
      const cell = (x, on) => h(`button.es-line${cur.code ? ".code" : ""}`, { type: "button", onclick: on, html: cur.code ? highlight(x.t, "py").join("") : inline(x.t) });
      const paint = () => {
        src.replaceChildren(...pool.filter((x) => !chosen.includes(x)).map((x) => cell(x, () => { chosen.push(x); paint(); })));
        dst.replaceChildren(...(fixed ? [h("div.es-line.code.fixed", { html: highlight(fixed, "py").join("") })] : []), ...chosen.map((x) => cell(x, () => { chosen.splice(chosen.indexOf(x), 1); paint(); })));
        if (!chosen.length) dst.append(h("p.es-hint", {}, "Toca los elementos en el orden correcto. Si te equivocas, tócalos otra vez para devolverlos."));
        if (chosen.length === steps.length) check();
      };
      let tries = 0;
      function check() {
        const bad = chosen.filter((x, k) => x.t !== steps[k]).length; const cells = [...dst.querySelectorAll("button")];
        cells.forEach((c, k) => c.classList.add(chosen[k].t === steps[k] ? "ok" : "no"));
        tries++;
        if (bad) verdict(out, false, `Hay <strong>${bad}</strong> fuera de sitio. Toca las rojas para devolverlas.`);
        else { store.scoreActivity(`ordenar-${cur.id}`, Math.max(40, 100 - (tries - 1) * 20), 12); verdict(out, true, `<strong>Orden correcto</strong>${tries > 1 ? ` al intento ${tries}` : " a la primera"}.`); if (tries === 1) confetti(50); }
      }
      out.replaceChildren(); paint();
    }
    head.append(h("div.es-row", {}, picker("Ejercicio", all.map((x) => [x.id, x.title]), cur.id, (v) => { cur = all.find((x) => x.id === v); play(); }), btn("Empezar de nuevo", play)));
    root.append(head, h("div.es-two", {}, h("div", {}, h("h4", {}, "Desordenado"), src), h("div", {}, h("h4", {}, "Tu orden"), dst)), out);
    play();
  },
};

const huecos = {
  id: "huecos", title: "Código con huecos", desc: "Completa funciones reales de la solución con las piezas que faltan.", icon: "puzzle", units: ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "g3"], opts: ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "g3"],
  async mount(root, ctx, opt) {
    let i = Math.max(0, HUECOS.findIndex((x) => x[0] === opt)); const wait = loading(root);
    let code; try { code = await ctx.simCode(); } catch { wait.textContent = "No se pudo cargar el código."; return; }
    wait.remove();
    const pre = h("pre.es-code.es-gaps"); const bank = h("div.es-row.bank"); const out = h("div");
    function play() {
      const [, e, key, tokens, extra] = HUECOS[i]; const { t, l } = code[e][key];
      const clean = tokens.map((x) => x.split("\n")[0].replace(/:$/, "")); const filled = Array(tokens.length).fill(null); let active = 0; let tries = 0;
      const parts = []; let p = 0;
      tokens.forEach((x, k) => { const at = t.indexOf(x, p); parts.push(t.slice(p, at)); p = at + clean[k].length; }); parts.push(t.slice(p));
      const pool = shuffle([...clean, ...extra]);
      const paint = () => {
        pre.replaceChildren();
        parts.forEach((txt, k) => { pre.append(h("span", { html: highlight(txt, l).join("\n") })); if (k < tokens.length) pre.append(h("button.gap", { type: "button", class: `${k === active ? "on" : ""} ${filled[k] === null ? "" : "full"}`, "aria-label": `Hueco ${k + 1}: ${filled[k] === null ? "vacío" : pool[filled[k]]}`, onclick: () => { if (filled[k] !== null) filled[k] = null; active = k; paint(); } }, filled[k] === null ? String(k + 1) : pool[filled[k]])); });
        bank.replaceChildren(...pool.map((x, k) => btn(esc(x), () => { filled[active] = k; const n = filled.indexOf(null); active = n; paint(); if (n < 0) check(); }, "small code", { disabled: filled.includes(k) || active < 0 })));
      };
      function check() {
        const ok = filled.map((f, k) => pool[f] === clean[k]); tries++;
        pre.querySelectorAll(".gap").forEach((g, k) => g.classList.add(ok[k] ? "ok" : "no"));
        if (ok.every(Boolean)) { store.scoreActivity(`huecos-${e}-${key}`, Math.max(40, 120 - tries * 20), 12); verdict(out, true, `<strong>Completo</strong>${tries === 1 ? " a la primera" : ""}. Así está en la solución.`); if (tries === 1) confetti(50); }
        else verdict(out, false, `${ok.filter((x) => !x).length === 1 ? "Un hueco está mal" : `${ok.filter((x) => !x).length} huecos están mal`}. Tócalos para vaciarlos.`);
      }
      out.replaceChildren(); paint();
    }
    root.append(h("div.es-row", {}, picker("Función", HUECOS.map(([, e, key], k) => [k, `${EX[e]}: ${fnName(key)}`]), i, (v) => { i = +v; play(); }), btn("Otra", () => { i = (i + 1) % HUECOS.length; root.querySelector("select").value = i; play(); })), pre, bank, out);
    play();
  },
};

const bugs = {
  id: "bugs", title: "Caza el fallo", desc: "Una línea de la solución está cambiada. Encuéntrala y di por qué falla.", icon: "bug", units: ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "g2", "g3"], opts: ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "g2", "g3"],
  async mount(root, ctx, opt) {
    let unit = FALLOS.some((x) => x[0] === opt) ? opt : "all"; const wait = loading(root);
    let code; try { code = await ctx.simCode(); } catch { wait.textContent = "No se pudo cargar el código."; return; }
    wait.remove();
    const body = h("div"); let list; let k; let found;
    const units = [...new Set(FALLOS.map((x) => x[0]))];
    const start = () => { list = shuffle(FALLOS.filter((x) => unit === "all" || x[0] === unit)); k = 0; found = 0; show(); };
    function show() {
      if (k >= list.length) {
        const pct = Math.round((found / list.length) * 100); store.scoreActivity(`bugs-${unit}`, pct, 20);
        if (pct === 100) confetti(70);
        return body.replaceChildren(h("div.es-result", {}, h("p.es-result-n", {}, `${found}/${list.length}`), h("p", {}, "fallos cazados a la primera"), h("div.es-row", {}, btn("Otra ronda", start, "primary"))));
      }
      const [, e, key, good, bad, why] = list[k]; const src = code[e][key]; const text = src.t.replace(good, () => bad); const at = src.t.slice(0, src.t.indexOf(good)).split("\n").length - 1;
      const out = h("div"); let tries = 0; const next = btn(k + 1 < list.length ? "Siguiente" : "Terminar", () => { k++; show(); }, "primary", { hidden: true });
      const lines = highlight(text, src.l).map((html, n) => h("button.es-codeline", { type: "button", disabled: !text.split("\n")[n].trim(), "aria-label": `Línea ${n + 1}: ${text.split("\n")[n].trim()}`, onclick: (ev) => {
        tries++;
        if (n === at) reveal(tries === 1);
        else if (tries < 3) { ev.currentTarget.classList.add("no"); verdict(out, false, `Esa línea está bien. ${tries === 1 ? "Te quedan dos intentos." : "Último intento."}`); } else reveal(false);
      }, html: `<i>${n + 1}</i><span>${html || " "}</span>` }));
      function reveal(first) { if (first) found++; lines.forEach((x) => (x.disabled = true)); lines[at].classList.add("ok"); lines[at].scrollIntoView({ block: "nearest" }); verdict(out, tries <= 3 && first ? true : null, `<strong>${first ? "Cazado a la primera." : `Era la línea ${at + 1}.`}</strong> ${inline(why)}<br>En la solución: <code>${esc(src.t.split("\n")[at].trim())}</code>`); next.hidden = false; }
      body.replaceChildren(h("p.es-q-tag", {}, h("b", {}, `${k + 1} de ${list.length}`), `${EX[e]} · ${fnName(key)}`), h("p.es-hint", {}, "Toca la línea que está mal."), h("div.es-code.es-hunt", {}, lines), out, h("div.es-row.end", {}, next));
    }
    root.append(picker("Ejercicio", [["all", "Todos mezclados"], ...units.map((u) => [u, unitById.get(u).name])], unit, (v) => { unit = v; start(); }), body);
    start();
  },
};

const vf = {
  id: "vf", title: "Verdadero o falso", desc: "Sesenta segundos, afirmaciones con trampa y racha de aciertos.", icon: "bolt", units: [...new Set(VF.map((x) => x.unit))], opts: [...new Set(VF.map((x) => x.unit))],
  mount(root, ctx, opt) {
    let unit = VF.some((x) => x.unit === opt) ? opt : "all"; const body = h("div"); let timer = null; let onkey = null;
    const clean = () => { clearInterval(timer); if (onkey) document.removeEventListener("keydown", onkey); onkey = null; };
    const list = () => VF.filter((x) => (unit === "all" ? ctx.match(unitById.get(x.unit)) : x.unit === unit));
    function intro() { clean(); const n = list().length; body.replaceChildren(h("div.es-vf-card.start", {}, h("p", {}, `${n} afirmaciones. Tienes 60 segundos; cada fallo te quita 3.`), btn(`${icon("bolt")} Empezar`, play, "primary big"), btn("Sin reloj, con explicaciones", study))); }
    const paintCard = (q) => h("div.es-vf-card", {}, h("small", {}, unitById.get(q.unit).name), h("p", { html: inline(q.q) }));
    function play() {
      const qs = shuffle(list()); let i = 0; let left = 60; let ok = 0; let row = 0; let bestRow = 0; const wrong = [];
      const clock = h("b.es-clock", {}, "60"); const score = h("b", {}, "0"); const combo = h("span.es-combo"); const slot = h("div");
      const end = () => { clean(); const pct = Math.min(100, Math.round((ok / Math.min(20, qs.length)) * 100)); store.scoreActivity(`vf-${unit}`, pct, 15); if (ok >= 15) confetti(60); body.replaceChildren(h("div.es-result", {}, h("p.es-result-n", {}, String(ok)), h("p", {}, `aciertos · mejor racha ${bestRow} · ${wrong.length} ${wrong.length === 1 ? "fallo" : "fallos"}`), wrong.length ? h("ul.es-wrong", {}, wrong.map((q) => h("li", { html: `<strong>${q.ok ? "Verdadero" : "Falso"}:</strong> ${inline(q.q)}<br><span>${inline(q.why)}</span>` }))) : null, h("div.es-row", {}, btn("Otra vez", play, "primary"), btn("Cambiar de modo", intro)))); };
      const say = (v) => {
        const q = qs[i]; const good = v === q.ok;
        if (good) { ok++; row++; bestRow = Math.max(bestRow, row); } else { row = 0; left -= 3; wrong.push(q); }
        score.textContent = ok; combo.textContent = row >= 3 ? `racha ×${row}` : "";
        slot.classList.remove("good", "bad"); void slot.offsetWidth; slot.classList.add(good ? "good" : "bad");
        if (++i >= qs.length || left <= 0) return end();
        slot.replaceChildren(paintCard(qs[i]));
      };
      slot.append(paintCard(qs[0]));
      body.replaceChildren(h("div.es-vf-top", {}, clock, h("span", {}, "Aciertos: ", score), combo), slot, h("div.es-vf-btns", {}, btn(`${icon("x")} Falso`, () => say(false), "no big"), btn(`${icon("check")} Verdadero`, () => say(true), "ok big")), h("p.es-hint", {}, "También con las flechas: ← falso, → verdadero."));
      clean();
      onkey = (e) => { if (!root.isConnected) return clean(); if (e.key === "ArrowLeft") say(false); if (e.key === "ArrowRight") say(true); };
      document.addEventListener("keydown", onkey);
      timer = setInterval(() => { if (!root.isConnected) return clean(); left--; clock.textContent = Math.max(0, left); clock.classList.toggle("low", left <= 10); if (left <= 0) end(); }, 1000);
    }
    function study() {
      clean(); const qs = shuffle(list()); let i = 0;
      const show = () => { if (i >= qs.length) return intro(); const q = qs[i]; const out = h("div"); const next = btn("Siguiente", () => { i++; show(); }, "primary", { hidden: true }); const ans = (v) => { bs.forEach((b) => (b.disabled = true)); verdict(out, v === q.ok, `<strong>${v === q.ok ? "Bien." : "No."} Es ${q.ok ? "verdadero" : "falso"}.</strong> ${inline(q.why)}`); next.hidden = false; }; const bs = [btn("Falso", () => ans(false), "no big"), btn("Verdadero", () => ans(true), "ok big")]; body.replaceChildren(h("p.es-q-tag", {}, h("b", {}, `${i + 1} de ${qs.length}`)), paintCard(q), h("div.es-vf-btns", {}, bs), out, h("div.es-row.end", {}, next)); };
      show();
    }
    root.append(picker("Tema", [["all", "Todos (según el filtro)"], ...vf.units.map((u) => [u, unitById.get(u).name])], unit, (v) => { unit = v; intro(); }), body);
    intro();
    return clean;
  },
};

const abiertas = {
  id: "explicalo", title: "Explícalo tú", desc: "Escribe la respuesta con tus palabras y compárala con las ideas clave.", icon: "talk", units: [...new Set(ABIERTAS.map((x) => x.unit))], opts: [...new Set(ABIERTAS.map((x) => x.unit))],
  mount(root, ctx, opt) {
    let unit = ABIERTAS.some((x) => x.unit === opt) ? opt : "all"; const body = h("div"); let list; let i;
    const start = () => { list = shuffle(ABIERTAS.filter((x) => (unit === "all" ? ctx.match(unitById.get(x.unit)) : x.unit === unit))); i = 0; show(); };
    function show() {
      if (!list.length) return body.replaceChildren(h("p.es-empty", {}, "No hay preguntas con ese filtro."));
      const q = list[i % list.length]; const area = h("textarea", { rows: 5, "aria-label": "Tu respuesta", placeholder: "Explícalo como si se lo contaras a alguien de clase…" }); const rest = h("div", { hidden: true });
      const see = btn("Comparar con las ideas clave", () => {
        see.hidden = true; rest.hidden = false; const marks = q.ideas.map(() => false); const res = h("p.es-hint");
        const upd = () => { const n = marks.filter(Boolean).length; res.textContent = `Has cubierto ${n} de ${marks.length} ideas.`; };
        rest.replaceChildren(h("h4", {}, "¿Qué ideas has incluido?"), ...q.ideas.map((t, k) => h("label.es-switch", {}, h("input", { type: "checkbox", onchange: (e) => { marks[k] = e.target.checked; upd(); } }), h("span", { html: inline(t) }))), res, h("aside.es-note.ejemplo", { html: `<p class="es-note-h">${icon("star")}<span>Respuesta modelo</span></p><p>${inline(q.model)}</p>` }), h("div.es-row.end", {}, btn("Guardar y siguiente", () => { store.scoreActivity(`explicalo-${q.unit}-${ABIERTAS.indexOf(q)}`, (marks.filter(Boolean).length / marks.length) * 100, 6); i++; show(); }, "primary")));
        upd();
      }, "primary");
      body.replaceChildren(h("p.es-q-tag", {}, h("b", {}, `${(i % list.length) + 1} de ${list.length}`), unitById.get(q.unit).name), h("p.es-q-text", { html: inline(q.q) }), area, h("div.es-row", {}, see, btn("Saltar", () => { i++; show(); })), rest);
    }
    root.append(picker("Tema", [["all", "Todos (según el filtro)"], ...abiertas.units.map((u) => [u, unitById.get(u).name])], unit, (v) => { unit = v; start(); }), body);
    start();
  },
};

export default [parejas, ordenar, huecos, bugs, vf, abiertas];
