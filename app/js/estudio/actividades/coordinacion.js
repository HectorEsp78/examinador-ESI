/* Exclusión mutua, elecciones, multicast, bizantinos, consistencia y quórum. */
import { bullyElection, byzantine, consistency, multicastOrder, mutexWorld, pick, quorum, ringElection, rnd, shuffle } from "../logica.js";
import { arrowDefs, btn, chips, circle, fly, h, s, slider, stepper, trim, verdict } from "../ui.js";
import { challenge } from "../practica.js";

const P = (i) => `P${i + 1}`;
const NODE = { RELEASED: "#94a3b8", WANTED: "#d97706", HELD: "#15803d" };
const node = ([x, y], text, { fill = "#475569", sub = "", r = 26, cls = "", onclick = null, label = "" } = {}) =>
  s("g", { class: `nd ${cls}`, transform: `translate(${x} ${y})`, ...(onclick ? { role: "button", tabindex: 0, "aria-label": label || text, onclick, onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onclick()) } : {}) }, s("circle", { r, fill }), s("text", { y: 5 }, text), sub ? s("text", { y: r + 17, class: "sub" }, sub) : null);

const mutex = {
  id: "mutex", title: "Sección crítica", desc: "Entrega tú los mensajes de cuatro algoritmos e intenta que se crucen.", icon: "lock", units: ["t7"],
  mount(root, ctx, opt = "ricart") {
    let kind = opt; let w; let busy = false; let deadlockDemo = false;
    const stage = h("div.es-stage.night");
    const net = h("div.es-net");
    const log = h("ol.es-log", { "aria-live": "polite" });
    const out = h("div");
    const info = {
      central: "2 mensajes para entrar y 1 para salir. No cumple ordering.", ring: "De 0 a n mensajes para entrar. El token gira aunque nadie quiera.",
      ricart: "2(N − 1) mensajes para entrar. Cumple safety, liveness y ordering.", maekawa: "2√N para entrar y √N para salir. Puede bloquearse.",
    };
    const SETS = [[0, 1], [1, 2], [2, 0]];
    const SAFE = [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]];
    let pos = [];
    const spot = (id) => (id === "S" ? [260, 60] : pos[id]);
    function fresh() {
      const n = kind === "maekawa" ? (deadlockDemo ? 3 : 4) : kind === "ricart" ? 3 : 4;
      w = mutexWorld(kind, n, kind === "maekawa" ? (deadlockDemo ? SETS : SAFE) : null);
      pos = kind === "central" ? Array.from({ length: n }, (_, i) => [75 + i * 123, 240]) : circle(n, 260, 160, 110);
      paint();
    }
    const sub = (i) => (kind === "ricart" ? `L=${w.L[i]}${w.T[i] !== null ? ` · pide (${w.T[i]},${i + 1})` : ""}` : kind === "maekawa" ? `voto: ${w.voted[i] === null ? "libre" : P(w.voted[i])}` : "");
    let svg;
    function paint() {
      svg = s("svg", { viewBox: "0 0 520 320", role: "img", "aria-label": `${kind}: ${w.state.map((x, i) => `${P(i)} ${x}`).join(", ")}` }, arrowDefs("mx", "#8fa3c8"));
      if (kind === "central") pos.forEach((p) => { const [a, b] = trim([260, 60], p, 32, 30); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "lnk" })); });
      else pos.forEach((p, i) => pos.forEach((q, j) => { if (kind === "ring" ? j === (i + 1) % pos.length : j > i) { const [a, b] = trim(p, q, 30); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "lnk", ...(kind === "ring" ? { "marker-end": "url(#mx)" } : {}) })); } }));
      if (kind === "central") svg.append(node([260, 60], "S", { fill: "#6d28d9", r: 30, sub: "" }), s("text", { x: 305, y: 64, class: "sub", style: "text-anchor:start" }, `cola: ${w.queue.map(P).join(", ") || "vacía"}`));
      pos.forEach((p, i) => svg.append(node(p, P(i), { fill: NODE[w.state[i]], sub: sub(i), cls: w.state[i] === "HELD" ? "held" : "", onclick: () => toggle(i), label: `${P(i)}, ${w.state[i]}. Pulsa para ${w.state[i] === "HELD" ? "salir" : "pedir entrar"}` })));
      stage.replaceChildren(svg);
      net.replaceChildren(h("h4", {}, `En la red (${w.net.length}) · enviados ${w.sent}`), ...w.net.map((m) => h("button.es-msg", { type: "button", onclick: () => deliver(m.id), "aria-label": `Entregar ${m.type}` }, `${m.from === "S" ? "S" : P(m.from)} → ${m.to === "S" ? "S" : P(m.to)}`, h("b", {}, m.type + (m.value !== undefined ? ` ⟨${m.value},${m.from + 1}⟩` : "")))), w.net.length ? null : h("em", {}, "Vacía. Toca un proceso para que pida entrar."));
      log.replaceChildren(...w.log.slice(-6).map((t) => h("li", {}, t)));
      log.lastChild?.classList.add("new");
      const inside = w.state.filter((x) => x === "HELD").length;
      if (w.deadlock()) verdict(out, false, "<strong>Interbloqueo.</strong> No queda ningún mensaje y los que quieren entrar esperan un voto que tiene otro. Sanders lo evita atendiendo las peticiones por orden happened-before.");
      else verdict(out, null, `${info[kind]} ${inside ? `<strong>${P(w.state.indexOf("HELD"))} está en la sección crítica</strong>: toca su círculo para que salga.` : ""}`);
    }
    function toggle(i) { if (busy) return; if (w.state[i] === "HELD") w.release(i); else if (!w.request(i)) return; paint(); }
    async function deliver(id) {
      const m = w.net.find((x) => x.id === id);
      if (busy || !m) return;
      busy = true;
      await fly(svg, spot(m.from), spot(m.to), { ms: 420, color: { request: "#fbbf24", reply: "#4ade80", grant: "#4ade80", vote: "#4ade80", token: "#f472b6", release: "#93c5fd" }[m.type], text: m.type });
      busy = false;
      if (!root.isConnected) return;
      w.deliver(id); paint();
    }
    const demo = h("div.es-row", { hidden: kind !== "maekawa" }, chips([[false, "4 procesos"], [true, "3 procesos: provoca el interbloqueo"]], false, (v) => { deadlockDemo = v; fresh(); if (v) { [0, 1, 2].forEach((i) => w.request(i)); paint(); verdict(out, null, "Los tres han pedido entrar. Entrega primero el mensaje que cada uno se envía a sí mismo."); } }, "Conjuntos"));
    root.append(h("div.es-bar-tools", {}, chips([["ricart", "Ricart-Agrawala"], ["maekawa", "Maekawa"], ["central", "Servidor central"], ["ring", "Anillo"]], kind, (k) => { kind = k; demo.hidden = k !== "maekawa"; deadlockDemo = false; demo.replaceChildren(demo.firstChild); fresh(); }, "Algoritmo")), demo,
      h("div.es-two.wide", {}, stage, net), h("div.es-legend", { html: `<span style="--c:${NODE.RELEASED}">RELEASED</span><span style="--c:${NODE.WANTED}">WANTED</span><span style="--c:${NODE.HELD}">HELD</span>` }), out, log,
      h("div.es-row", {}, btn("Que quieran entrar todos", () => { w.state.forEach((_, i) => w.request(i)); paint(); }), btn("Entregar uno al azar", () => { if (w.net.length) deliver(pick(w.net).id); }), btn("Reiniciar", fresh)));
    fresh();
    challenge(root, "mutex", () => pick([
      () => { const n = 4 + rnd(12); return { q: `Ricart y Agrawala con **${n} procesos**: ¿cuántos mensajes hacen falta para entrar?`, o: [2 * (n - 1), 2 * n, n - 1, 3 * n].map(String), why: `2(N − 1) = 2 × ${n - 1} = ${2 * (n - 1)}: una petición y una respuesta por cada uno de los demás.` }; },
      () => { const k = 3 + rnd(5); return { q: `Maekawa con **${k * k} procesos** y conjuntos óptimos: ¿cuántos mensajes en total, entre entrar y salir?`, o: [3 * k, 2 * k, 2 * (k * k - 1), k].map(String), why: `√${k * k} = ${k}. Entrar cuesta 2 × ${k} y salir ${k}: ${3 * k}.` }; },
      () => { const a = 5 + rnd(20); const b = rnd(2) ? a : a + 3 - rnd(6); const [i, j] = shuffle([1, 2, 3]); const mine = a < b || (a === b && i < j); return { q: `P${i} está en WANTED con marca ⟨${a}, ${i}⟩ y recibe la petición ⟨${b}, ${j}⟩. ¿Qué hace en Ricart-Agrawala?`, o: ["Difiere la respuesta", "Responde enseguida"], ok: mine ? 0 : 1, keep: true, why: `${mine ? `⟨${a},${i}⟩ < ⟨${b},${j}⟩: la suya va primero` : `⟨${b},${j}⟩ < ⟨${a},${i}⟩: la otra va primero`}${a === b ? "; con marcas iguales desempata el identificador" : ""}.` }; },
      () => ({ q: "¿Qué algoritmo cumple **ordering** sin modificaciones?", o: ["Ricart y Agrawala", "Servidor central", "Anillo con token", "Maekawa"], why: "Ordena las peticiones con relojes de Lamport e identificador. Los demás dependen de la llegada, la posición o los votos." }),
      () => { const n = 5 + rnd(6); return { q: `Anillo con token y **${n} procesos**. Pido entrar justo después de pasar el token. ¿Cuántos mensajes tarda en volver?`, o: [String(n), "0", String(n - 1), String(2 * n)], why: `Tiene que dar la vuelta completa: ${n}. Si lo tuvieras en ese momento, serían 0.` }; },
    ])(), { title: "Cuenta mensajes y decide" });
  },
};

const eleccion = {
  id: "eleccion", title: "Noche electoral", desc: "Tumba procesos, elige quién convoca y sigue cada mensaje.", icon: "crown", units: ["t8"],
  mount(root, ctx, opt = "bully") {
    let kind = opt === "anillo" ? "anillo" : "bully";
    let ring = [3, 17, 24, 1, 28, 15, 9, 4]; let start = 1;
    let up = new Set([1, 2, 3, 4, 5]); let starter = 2; let step = null;
    const stage = h("div.es-stage.night"); const out = h("div"); const bar = h("div"); const tools = h("div.es-row");
    function build() {
      step?.stop();
      const ringy = kind === "anillo";
      const r = ringy ? ringElection(ring, start) : bullyElection(5, up, starter);
      const pos = ringy ? circle(ring.length, 260, 175, 130) : circle(5, 260, 170, 125);
      const show = (i) => {
        const st = r.steps[i];
        const svg = s("svg", { viewBox: "0 0 520 350", role: "img", "aria-label": st?.text || "Estado inicial" }, arrowDefs("el", "#fbbf24"), arrowDefs("el2", "#4ade80"));
        const n = pos.length;
        if (ringy) pos.forEach((p, k) => { const [a, b] = trim(p, pos[(k + 1) % n], 28); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "lnk" })); });
        const coord = i >= 0 && (ringy ? st.type === "elected" : st.type === "coordinator") ? r.leader : null;
        pos.forEach((p, k) => {
          const id = ringy ? ring[k] : k + 1;
          const dead = !ringy && !up.has(id);
          const part = ringy ? (i < 0 ? k === start : st.part[k]) : false;
          svg.append(node(p, ringy ? String(id) : `P${id}`, { fill: dead ? "#334155" : coord === id ? "#ca8a04" : part ? "#be185d" : "#475569", cls: dead ? "dead" : "", sub: dead ? "caído" : coord === id ? "coordinador" : (ringy ? k === start : id === starter) ? "convoca" : "", onclick: () => { if (ringy) { start = k; build(); } else if (id === starter) return; else { if (up.has(id)) up.delete(id); else up.add(id); build(); } }, label: ringy ? `Proceso ${id}: que convoque` : `P${id}: tumbar o levantar` }));
        });
        if (st) {
          const [a, b] = trim(pos[ringy ? st.from : st.from - 1], pos[ringy ? st.to : st.to - 1], 30);
          const good = st.type !== "election";
          svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: `hot ${st.lost ? "lost" : ""} ${good ? "good" : ""}`, "marker-end": `url(#${good ? "el2" : "el"})` }), s("text", { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 9, class: "tag" }, ringy ? `${st.type}(${st.value})` : st.type));
        }
        stage.replaceChildren(svg);
        verdict(out, i === r.steps.length - 1 ? true : null, i < 0 ? (ringy ? `Convoca P${ring[start]}. Toca otro proceso para cambiarlo.` : `Convoca P${starter}. Toca un proceso para tumbarlo o levantarlo.`) : st.text + (i === r.steps.length - 1 ? (ringy ? ` <strong>Total: ${r.total} mensajes</strong> (${r.electionMsgs} election + ${ring.length} elected). Peor caso con ${ring.length}: ${3 * ring.length - 1}.` : ` <strong>Total: ${r.total} mensajes.</strong>`) : ""));
      };
      step = stepper(r.steps.length, show, { speed: 1000, label: "mensaje" });
      bar.replaceChildren(step.node);
    }
    function setTools() {
      if (kind === "anillo") tools.replaceChildren(btn("Peor caso", () => { start = (ring.indexOf(Math.max(...ring)) + 1) % ring.length; build(); }), btn("Mejor caso", () => { start = ring.indexOf(Math.max(...ring)); build(); }), btn("Otro anillo", () => { ring = shuffle(Array.from({ length: 30 }, (_, i) => i + 1)).slice(0, 5 + rnd(4)); start = rnd(ring.length); build(); }));
      else tools.replaceChildren(h("span", {}, "Convoca:"), chips([1, 2, 3, 4].map((i) => [i, `P${i}`]), starter, (v) => { starter = v; up.add(v); build(); }, "Quién convoca"), btn("Tumbar al coordinador", () => { up = new Set([1, 2, 3, 4]); if (!up.has(starter)) starter = 2; build(); }));
    }
    root.append(chips([["anillo", "Anillo (Chang y Roberts)"], ["bully", "Bully"]], kind, (k) => { kind = k; setTools(); build(); }, "Algoritmo"), stage, bar, out, tools);
    setTools(); build();
    challenge(root, "eleccion", () => {
      if (rnd(2)) {
        const r = shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, 5); const st = rnd(5); const res = ringElection(r, st);
        const o = [...new Set([res.total, 3 * r.length - 1, 2 * r.length, res.total + 1, res.electionMsgs, res.total - 2])].filter((x) => x > 0).slice(0, 4);
        if (!o.includes(res.total)) o[0] = res.total;
        return { q: `Anillo ${r.join(" → ")} → vuelta a ${r[0]}. Convoca **P${r[st]}**. ¿Cuántos mensajes se envían en total?`, o: [res.total, ...o.filter((x) => x !== res.total)].map(String), why: `El id ${Math.max(...r)} necesita ${res.electionMsgs} mensajes election hasta volver a su dueño, más ${r.length} elected: ${res.total}.` };
      }
      const alive = new Set([1, 2, 3, 4, 5].filter((i) => i === 1 || rnd(3))); alive.delete(5); if (alive.size < 2) alive.add(3);
      const who = pick([...alive].slice(0, -1)); const res = bullyElection(5, alive, who);
      const first = Array.from({ length: 5 - who }, (_, k) => who + k + 1);
      return rnd(2) ? { q: `Bully con P1…P5. Están vivos ${[...alive].map((i) => `P${i}`).join(", ")}. ¿Quién acaba siendo coordinador?`, o: [res.leader, ...[1, 2, 3, 4, 5].filter((i) => i !== res.leader)].slice(0, 4).map((i) => `P${i}`), why: `El vivo de mayor identificador: P${res.leader}.` }
        : { q: `Bully con P1…P5. P5 ha caído y convoca **P${who}**. ¿A quién envía election?`, o: [...new Set([first.map((i) => `P${i}`).join(", "), Array.from({ length: Math.max(1, who - 1) }, (_, k) => `P${k + 1}`).join(", "), "A todos los demás", `Solo a P${Math.min(5, who + 1)}`])], why: `A todos los de id mayor, también a los caídos: P${who} todavía no sabe quién está vivo.` };
    }, { title: "Pronostica el resultado" });
  },
};

const multicast = {
  id: "multicast", title: "¿En qué orden se entrega?", desc: "Reordena las entregas y descubre qué garantías rompes.", icon: "people", units: ["t9"],
  mount(root) {
    const MSGS = [{ id: "m1", p: 0, after: [] }, { id: "m2", p: 0, after: [] }, { id: "m3", p: 1, after: ["m1"] }, { id: "m4", p: 2, after: [] }];
    let del = [["m1", "m2", "m3", "m4"], ["m1", "m2", "m3", "m4"], ["m1", "m2", "m3", "m4"]];
    const view = h("div.es-lanes"); const out = h("div.es-grid3");
    const color = { m1: "#8b1e3f", m2: "#be4d6d", m3: "#0f766e", m4: "#1d4ed8" };
    const card = (name, ok, text) => h("div.es-stat", { class: ok ? "ok" : "no" }, h("b", {}, name), h("strong", {}, ok ? "Se cumple" : "Se rompe"), h("small", {}, text));
    function paint(focus = null) {
      const r = multicastOrder(MSGS, del);
      view.replaceChildren(...del.map((list, p) => h("div.es-lane", {}, h("b", {}, P(p)), list.map((id, i) => h("span.es-chip-m", { style: { "--c": color[id] } }, h("button", { type: "button", disabled: i === 0, "aria-label": `Entregar ${id} antes en ${P(p)}`, onclick: () => move(p, i, -1) }, "‹"), id, h("button", { type: "button", disabled: i === 3, "aria-label": `Entregar ${id} después en ${P(p)}`, onclick: () => move(p, i, 1) }, "›"))))));
      const list = (l) => l.map(([a, b]) => `${a} antes que ${b}`).join(", ");
      out.replaceChildren(card("FIFO", r.fifo, r.fifo ? "P1 envió m1 y luego m2, y todos los entregan así." : `Debería ir ${list(r.fifoBad)}.`), card("Causal", r.causal, r.causal ? "m3 se envió después de entregar m1, y así se ve en todos." : `Debería ir ${list(r.causalBad)}.`), card("Total", r.total, r.total ? "Los tres entregan en la misma secuencia." : `No coinciden en ${r.totalBad.map((x) => x.join(" y ")).join("; ")}.`));
      focus?.();
    }
    const move = (p, i, d) => { const l = del[p]; [l[i], l[i + d]] = [l[i + d], l[i]]; paint(); };
    const presets = { "Todo en orden": [[1, 2, 3, 4], [1, 2, 3, 4], [1, 2, 3, 4]], "Causal sin total": [[1, 2, 3, 4], [4, 1, 2, 3], [1, 3, 2, 4]], "Total sin causal": [[3, 1, 2, 4], [3, 1, 2, 4], [3, 1, 2, 4]], "FIFO sin causal": [[1, 2, 3, 4], [3, 1, 2, 4], [1, 2, 3, 4]], "Total sin FIFO": [[2, 1, 3, 4], [2, 1, 3, 4], [2, 1, 3, 4]] };
    root.append(h("p.es-lead", {}, "P1 envía m1 y después m2. P2 envía m3 tras entregar m1. P3 envía m4 por su cuenta."), view, out, h("div.es-row", {}, Object.entries(presets).map(([name, l]) => btn(name, () => { del = l.map((x) => x.map((i) => `m${i}`)); paint(); }))));
    paint();
    challenge(root, "multicast", () => {
      const goal = pick(["fifo", "causal", "total"]);
      let d; let r;
      const want = rnd(2) === 0;
      let guard = 0;
      do { const base = shuffle(MSGS.map((m) => m.id)); d = [0, 1, 2].map(() => (rnd(3) ? [...base] : shuffle(base))); if (rnd(2)) d = d.map(() => ["m1", ...shuffle(["m2", "m3", "m4"])]); r = multicastOrder(MSGS, d); } while (r[goal] !== want && guard++ < 500);
      const name = { fifo: "FIFO", causal: "causal", total: "total" }[goal];
      const badList = r[`${goal}Bad`];
      return { q: `m1 y m2 son de P1 (en ese orden); m3 lo envió P2 tras entregar m1; m4 es independiente. ¿Se cumple el orden **${name}**?`, view: h("div.es-lanes", {}, d.map((l, p) => h("div.es-lane", {}, h("b", {}, P(p)), l.map((id) => h("span.es-chip-m", { style: { "--c": color[id] } }, id))))), o: ["Sí", "No"], ok: r[goal] ? 0 : 1, keep: true, why: r[goal] ? (goal === "total" ? "Los tres entregan la misma secuencia." : "Todos respetan los pares relacionados.") : goal === "total" ? `No coinciden en ${badList[0].join(" y ")}.` : `En algún proceso ${badList[0][0]} no se entrega antes que ${badList[0][1]}.` };
    }, { title: "Inspector de entregas", rounds: 6 });
  },
};

const bizantinos = {
  id: "bizantinos", title: "El general traidor", desc: "Coloca a un traidor y mira si los leales se ponen de acuerdo.", icon: "people", units: ["t9"],
  mount(root) {
    let n = 4; let traitor = 2; let seed = 0; let who = 0; let round = 2;
    const NAME = { A: "Atacar", R: "Retirarse", W: "Esperar", "?": "sin mayoría" };
    const COL = { A: "#dc2626", R: "#2563eb", W: "#d97706", "?": "#64748b" };
    const OBS = ["A", "R", "A", "W", "A", "R", "A"];
    const stage = h("div.es-stage.night"); const table = h("div"); const out = h("div");
    const chip = (v) => h("span.es-val", { style: { "--c": COL[v] } }, v);
    function paint() {
      if (traitor >= n) traitor = n - 1;
      if (who === traitor || who >= n) who = [...Array(n).keys()].find((i) => i !== traitor);
      const r = byzantine(OBS.slice(0, n), traitor, seed);
      const pos = circle(n, 260, 160, 115);
      const svg = s("svg", { viewBox: "0 0 520 330", role: "img", "aria-label": `${n} generales; el traidor es G${traitor + 1}` }, arrowDefs("bz", "#fbbf24"));
      pos.forEach((p, i) => pos.forEach((q, j) => i < j && svg.append(s("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: "lnk" }))));
      pos.forEach((p, i) => { if (i === who) return; const [a, b] = trim(p, pos[who], 30); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "hot", "marker-end": "url(#bz)" }), s("text", { x: a[0] * 0.6 + b[0] * 0.4, y: a[1] * 0.6 + b[1] * 0.4 - 6, class: "tag" }, r.said[who][i])); });
      pos.forEach((p, i) => svg.append(node(p, `G${i + 1}`, { fill: i === traitor ? "#7f1d1d" : COL[OBS[i]], cls: i === who ? "held" : "", sub: i === traitor ? "traidor" : `ve ${NAME[OBS[i]].toLowerCase()}`, onclick: () => { if (i !== traitor) { who = i; paint(); } }, label: `General ${i + 1}` })));
      stage.replaceChildren(svg);
      const head = h("tr", {}, h("th", {}, `Lo que oye G${who + 1}`), OBS.slice(0, n).map((_, i) => h("th", {}, `sobre G${i + 1}`)));
      const rows = [h("tr", {}, h("th", {}, "Ronda 1: directo"), OBS.slice(0, n).map((_, i) => h("td", {}, chip(r.said[who][i]))))];
      if (round === 2) {
        for (let k = 0; k < n; k++) if (k !== who) rows.push(h("tr", {}, h("th", {}, `Ronda 2: según G${k + 1}`), OBS.slice(0, n).map((_, i) => h("td", {}, i === k || i === who ? "–" : chip(r.relay[who][k][i])))));
        rows.push(h("tr.sum", {}, h("th", {}, "Mayoría"), OBS.slice(0, n).map((_, i) => h("td", {}, chip(r.vectors[who][i])))));
      }
      table.replaceChildren(h("div.es-table", {}, h("table", {}, h("thead", {}, head), h("tbody", {}, rows))));
      const need = 4;
      verdict(out, r.agree && r.integrity && n >= need, n < need ? `<strong>Con ${n} generales y 1 traidor no hay solución.</strong> Hacen falta N ≥ 3f + 1 = 4. ${r.agree && r.integrity ? "Si aquí parece funcionar, es por suerte: prueba a cambiar las mentiras." : "Los leales no pueden saber quién miente."}` : `<strong>Los leales ${r.agree ? "acaban con el mismo vector" : "no coinciden"}</strong> ${r.integrity ? "y los valores de los leales son correctos" : ""}: ${n} ≥ 3 · 1 + 1. Lo que digan sobre el traidor da igual mientras sea lo mismo para todos.`);
    }
    root.append(stage, h("div.es-sliders", {}, slider("Generales", { min: 3, max: 7, value: n }, (v) => { n = v; paint(); }), slider("Traidor", { min: 1, max: 7, value: traitor + 1, format: (v) => `G${v}` }, (v) => { traitor = Math.min(v, n) - 1; paint(); })), h("div.es-row", {}, chips([[1, "Solo ronda 1"], [2, "Rondas 1 y 2"]], 2, (v) => { round = v; paint(); }, "Rondas"), btn("Cambiar las mentiras", () => { seed = (seed + 1) % 6; paint(); })), out, h("p.es-hint", {}, "Toca un general leal para ver la votación desde su punto de vista."), table);
    paint();
    challenge(root, "bizantinos", () => { const f = 1 + rnd(4); const n2 = 4 + rnd(12); const max = Math.floor((n2 - 1) / 3); return rnd(2) ? { q: `¿Cuántos procesos hacen falta para tolerar **${f}** ${f === 1 ? "bizantino" : "bizantinos"}?`, o: [3 * f + 1, 2 * f + 1, 3 * f, f + 1].map(String), why: `N ≥ 3f + 1 = ${3 * f + 1}.` } : { q: `Con **${n2}** procesos, ¿cuántos bizantinos se toleran como máximo?`, o: [...new Set([max, max + 1, Math.floor((n2 - 1) / 2) + 1, n2 - 1])].map(String), why: `3f + 1 ≤ ${n2} da f ≤ ${max}.` }; }, { title: "Cuenta traidores" });
  },
};

const consistencia = {
  id: "consistencia", title: "Juez de consistencia", desc: "Cambia lo que lee cada proceso y mira qué modelos lo permiten.", icon: "copies", units: ["t10"],
  mount(root) {
    const PRE = {
      "Fuerte": [[["W", "x", "a", 0.05]], [["R", "x", "a", 0.3], ["R", "x", "a", 0.6]], [["R", "x", "a", 0.45], ["R", "x", "a", 0.8]]],
      "Solo secuencial": [[["W", "x", "a", 0.05]], [["W", "x", "b", 0.3]], [["R", "x", "b", 0.5], ["R", "x", "a", 0.75]], [["R", "x", "b", 0.6], ["R", "x", "a", 0.88]]],
      "Solo causal": [[["W", "x", "a", 0.05]], [["W", "x", "b", 0.15]], [["R", "x", "b", 0.4], ["R", "x", "a", 0.7]], [["R", "x", "a", 0.5], ["R", "x", "b", 0.85]]],
      "Solo FIFO": [[["W", "x", "a", 0.05]], [["R", "x", "a", 0.2], ["W", "x", "b", 0.38]], [["R", "x", "b", 0.55], ["R", "x", "a", 0.8]], [["R", "x", "a", 0.6], ["R", "x", "b", 0.88]]],
      "Ninguno": [[["W", "x", "a", 0.05], ["W", "x", "b", 0.25]], [["R", "x", "b", 0.5], ["R", "x", "a", 0.8]], [["R", "x", "a", 0.6], ["R", "x", "b", 0.9]]],
    };
    const make = (p) => PRE[p].map((l) => l.map(([op, x, v, t]) => ({ op, x, v, t })));
    let hist = make("Solo secuencial");
    const MODELS = [["strong", "Fuerte", "Orden único y tiempo real"], ["sequential", "Secuencial", "Orden único, sin mirar el reloj"], ["causal", "Causal", "Solo ordena lo que pudo influir"], ["fifo", "FIFO", "Ordena lo de cada proceso"]];
    const draw = (hh, onread) => {
      const H = 40 + hh.length * 62;
      const svg = s("svg", { viewBox: `0 0 720 ${H}`, class: "es-dia", role: "img", "aria-label": "Historia de lecturas y escrituras" });
      hh.forEach((l, p) => {
        const y = 40 + p * 62;
        svg.append(s("line", { x1: 50, x2: 710, y1: y, y2: y, class: "axis" }), s("text", { x: 8, y: y + 5, class: "pname" }, P(p)));
        l.forEach((o) => { const x = 60 + o.t * 640; const rd = o.op === "R"; svg.append(s("g", { class: `op ${rd ? "rd" : "wr"}`, transform: `translate(${x} ${y})`, ...(rd && onread ? { role: "button", tabindex: 0, "aria-label": `Lectura de ${o.v ?? "NIL"} en ${P(p)}: cambiar`, onclick: () => onread(o), onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onread(o)) } : {}) }, s("rect", { x: -38, y: -16, width: 76, height: 32, rx: 8 }), s("text", { y: 5 }, `${o.op}(${o.x})${o.v ?? "NIL"}`))); });
      });
      return svg;
    };
    const stage = h("div.es-stage.paper"); const out = h("div.es-grid4");
    function paint() {
      stage.replaceChildren(draw(hist, (o) => { const vals = [null, ...new Set(hist.flat().filter((x) => x.op === "W").map((x) => x.v))]; o.v = vals[(vals.indexOf(o.v) + 1) % vals.length]; paint(); }));
      const r = consistency(hist);
      out.replaceChildren(...MODELS.map(([k, name, text]) => h("div.es-stat", { class: r[k] ? "ok" : "no" }, h("b", {}, name), h("strong", {}, r[k] ? "Lo permite" : "Lo prohíbe"), h("small", {}, text))));
    }
    root.append(h("p.es-lead", {}, "El tiempo va de izquierda a derecha. Toca una lectura para cambiar el valor que devuelve."), stage, out, h("div.es-row", {}, Object.keys(PRE).map((k) => btn(k, () => { hist = make(k); paint(); }))));
    paint();
    challenge(root, "consistencia", () => {
      let hh; let r; let guard = 0; const goal = rnd(5);
      const level = (x) => (x.strong ? 0 : x.sequential ? 1 : x.causal ? 2 : x.fifo ? 3 : 4);
      do { hh = make(pick(Object.keys(PRE))); hh.flat().filter((o) => o.op === "R").forEach((o) => { if (rnd(2)) o.v = pick(hh.flat().filter((w) => w.op === "W")).v; }); r = consistency(hh); } while (level(r) !== goal && guard++ < 300);
      const names = ["Fuerte", "Secuencial", "Causal", "FIFO", "Ninguno de los cuatro"];
      const l = level(r);
      return { q: "¿Cuál es el modelo **más estricto** que permite esta historia?", view: draw(hh), o: names, ok: l, keep: true, why: ["Hay un orden único que además respeta el tiempo real.", "Hay un orden único válido para todos, pero alguna lectura llega «tarde» respecto al tiempo real.", "Los procesos no coinciden en el orden, aunque solo discrepan en escrituras concurrentes.", "Se ve al revés un par relacionado causalmente, pero no uno del mismo proceso.", "Alguien ve al revés dos escrituras del mismo proceso, o una lectura no encaja en ningún orden."][l] };
    }, { title: "Dicta sentencia" });
  },
};

const quorumAct = {
  id: "quorum", title: "Mezclador de quórums", desc: "Ajusta N, R y W y comprueba qué garantizas y qué fallos aguantas.", icon: "balance", units: ["t10"],
  mount(root) {
    let n = 5; let r = 3; let w = 3;
    const view = h("div.es-reps"); const out = h("div.es-grid3"); const sl = h("div.es-sliders");
    function paint() {
      const q = quorum(n, r, w);
      view.replaceChildren(...Array.from({ length: n }, (_, i) => h("div.es-rep", { class: `${i < w ? "w" : ""} ${i >= n - r ? "r" : ""}` }, h("b", {}, `R${i + 1}`), h("small", {}, [i < w ? "escribe" : "", i >= n - r ? "lee" : ""].filter(Boolean).join(" + ") || "libre"))));
      out.replaceChildren(
        h("div.es-stat", { class: q.ww ? "ok" : "no" }, h("b", {}, "W > N/2"), h("strong", {}, `${w} ${q.ww ? ">" : "≤"} ${n / 2}`), h("small", {}, q.ww ? "Dos escrituras siempre comparten réplica." : "Dos escrituras a la vez podrían no cruzarse.")),
        h("div.es-stat", { class: q.rw ? "ok" : "no" }, h("b", {}, "R + W > N"), h("strong", {}, `${r + w} ${q.rw ? ">" : "≤"} ${n}`), h("small", {}, q.rw ? `Lectura y escritura se cruzan en al menos ${q.overlap}.` : "Una lectura puede no tocar ninguna réplica al día.")),
        h("div.es-stat.info", {}, h("b", {}, "Fallos que aguanta"), h("strong", {}, `${q.readFaults} / ${q.writeFaults}`), h("small", {}, `Puede leer con ${q.readFaults} caídas y escribir con ${q.writeFaults}. ${q.strong ? "Consistencia fuerte." : "Consistencia eventual."}`)));
    }
    function sliders() { sl.replaceChildren(slider("N: réplicas", { min: 3, max: 9, value: n }, (v) => { n = v; r = Math.min(r, n); w = Math.min(w, n); sliders(); paint(); }), slider("R: lectura", { min: 1, max: n, value: r }, (v) => { r = v; paint(); }), slider("W: escritura", { min: 1, max: n, value: w }, (v) => { w = v; paint(); })); }
    root.append(sl, view, h("p.es-hint", {}, "El peor caso: la escritura usa las primeras W réplicas y la lectura, las últimas R."), out, h("div.es-row", {}, btn("Mayoría", () => { r = w = Math.floor(n / 2) + 1; sliders(); paint(); }), btn("ROWA", () => { r = 1; w = n; sliders(); paint(); }), btn("Máxima disponibilidad", () => { r = w = 1; sliders(); paint(); })));
    sliders(); paint();
    challenge(root, "quorum", () => {
      const N = 3 + rnd(7);
      if (rnd(2)) { const W = Math.floor(N / 2) + 1 + rnd(N - Math.floor(N / 2)); return { q: `Con **N = ${N}** y **W = ${W}**, ¿cuál es la R mínima para tener consistencia fuerte?`, o: [...new Set([N - W + 1, N - W + 2, Math.max(1, N - W), Math.floor(N / 2) + 1, N])].slice(0, 4).map(String), why: `R + W > N, así que R > ${N - W}: R = ${N - W + 1}.` }; }
      let R; let W; let q; const want = rnd(2) === 0; let g = 0;
      do { R = 1 + rnd(N); W = 1 + rnd(N); q = quorum(N, R, W); } while (q.strong !== want && g++ < 200);
      return { q: `N = ${N}, R = ${R}, W = ${W}. ¿Garantiza consistencia fuerte?`, o: ["Sí", "No"], ok: q.strong ? 0 : 1, keep: true, why: `W ${q.ww ? ">" : "≤"} ${N / 2} y R + W = ${R + W} ${q.rw ? ">" : "≤"} ${N}. ${q.strong ? "Se cumplen las dos." : "Hacen falta las dos condiciones."}` };
    }, { title: "Cálculo rápido", rounds: 6 });
  },
};

export default [mutex, eleccion, multicast, bizantinos, consistencia, quorumAct];
