/* Semánticas de RPC, bytes en el cable, eventos, viajes de red, proxies y excepciones. */
import { arrives, hex, pack, parseProxy, pick, protobufPerson, rnd, routed, rpc, semantics, shuffle, size, tftp, topicMatch, varint } from "../logica.js";
import { arrowDefs, btn, chips, esc, fly, h, icon, s, slider, trim, verdict } from "../ui.js";
import { challenge } from "../practica.js";

const semantica = {
  id: "semantica", title: "Red traicionera", desc: "Pierde mensajes a propósito y cuenta cuántas veces se ejecuta la operación.", icon: "swap", units: ["t3"],
  mount(root) {
    const cfg = { retry: true, filter: false, history: false };
    const net = ["rep", "ok", "ok", "ok"];
    const stage = h("div.es-stage.paper"); const out = h("div"); const fates = h("div.es-row"); const sw = h("div.es-row");
    const FATE = { ok: "Llega", req: "Se pierde la petición", rep: "Se pierde la respuesta" };
    function paint() {
      const r = rpc(cfg, net);
      let y = 46; const svg = s("svg", { class: "es-dia", role: "img", "aria-label": "Intercambio de mensajes" }, arrowDefs("rp", "#475569"), arrowDefs("rpx", "#c62828"));
      const items = [];
      for (const st of r.steps) {
        if (st.dir) {
          const [x1, x2] = st.dir === "req" ? [170, 550] : [550, 170];
          const end = st.lost ? x1 + (x2 - x1) * 0.55 : x2;
          items.push(s("line", { x1, y1: y, x2: end, y2: y + (st.lost ? 12 : 22), class: `msg ${st.lost ? "bad" : ""}`, "marker-end": `url(#${st.lost ? "rpx" : "rp"})` }), s("text", { x: 360, y: y - 2, class: "eclock" }, `${st.dir === "req" ? (st.again ? "petición (reintento)" : "petición") : "respuesta"}${st.lost ? " ✗ perdida" : ""}`));
          y += 40;
        } else { const server = st.side === "s"; items.push(s("text", { x: server ? 540 : 180, y: y + 2, class: `note ${st.run ? "run" : ""}`, "text-anchor": server ? "end" : "start" }, st.note)); y += 28; }
      }
      svg.setAttribute("viewBox", `0 0 720 ${y + 10}`);
      svg.append(s("text", { x: 170, y: 22, class: "pname", "text-anchor": "middle" }, "Cliente"), s("text", { x: 550, y: 22, class: "pname", "text-anchor": "middle" }, "Servidor"), s("line", { x1: 170, x2: 170, y1: 30, y2: y, class: "axis" }), s("line", { x1: 550, x2: 550, y1: 30, y2: y, class: "axis" }), ...items);
      stage.replaceChildren(svg);
      const name = semantics(cfg);
      verdict(out, r.runs <= 1 && r.reply, `Semántica: <strong>${name === "incompleta" ? "a medias (filtras, pero no puedes reenviar la respuesta)" : name}</strong>. La operación se ha ejecutado <strong>${r.runs} ${r.runs === 1 ? "vez" : "veces"}</strong> y el cliente ${r.reply ? "tiene respuesta" : "se queda sin respuesta"}. ${r.runs > 1 ? "Si no es idempotente (cobrar, añadir), el estado queda mal." : ""}`);
      sw.replaceChildren(...[["retry", "Reintentar la petición"], ["filter", "Filtrar duplicados"], ["history", "Guardar y reenviar la respuesta"]].map(([k, t]) => h("label.es-switch", {}, h("input", { type: "checkbox", checked: cfg[k], disabled: k === "filter" ? !cfg.retry : k === "history" ? !cfg.filter : false, onchange: (e) => { cfg[k] = e.target.checked; if (!cfg.retry) cfg.filter = false; if (!cfg.filter) cfg.history = false; paint(); } }), h("span", {}, t))));
      fates.replaceChildren(...net.slice(0, cfg.retry ? 4 : 1).map((f, i) => btn(`Intento ${i + 1}: ${FATE[f]}`, () => { net[i] = { ok: "req", req: "rep", rep: "ok" }[f]; paint(); }, `small fate-${f}`)));
    }
    root.append(sw, fates, stage, out);
    paint();
    challenge(root, "semantica", () => {
      const c = pick([{ retry: false }, { retry: true }, { retry: true, filter: true, history: true }]);
      const fails = [pick(["rep", "req"]), pick(["rep", "req", "ok"])]; const r = rpc(c, fails);
      const words = (l) => l.map((f, i) => `en el intento ${i + 1} ${f === "rep" ? "se pierde la respuesta" : f === "req" ? "se pierde la petición" : "todo llega"}`).join("; ");
      const shown = c.retry ? (fails[1] === "ok" ? fails : [...fails, "ok"]) : fails.slice(0, 1);
      return { q: `Semántica **${semantics(c)}**. ${words(shown)[0].toUpperCase()}${words(shown).slice(1)}. ¿Cuántas veces se ejecuta la operación?`, o: ["0", "1", "2", "3"], ok: r.runs, keep: true, why: c.retry ? (c.filter ? "El servidor reconoce el duplicado y reenvía la respuesta guardada." : "Sin filtro, cada petición que llega se ejecuta otra vez.") : `Sin reintentos: ${r.runs ? "la petición llegó y se ejecutó, aunque el cliente no lo sepa" : "la petición se perdió y nadie la repite"}.` };
    }, { title: "¿Cuántas ejecuciones?" });
  },
};

const PAL = ["#f8b4c4", "#a7e3d6", "#b9cdfb", "#fbd49a", "#d9c2f5", "#c9e6a4", "#f5b9e0"];
function hexView(fields) {
  let offset = 0;
  const detail = h("p.es-hint", {}, "Toca un campo para ver qué es.");
  const cells = fields.map((f, i) => { const at = offset; offset += f.bytes.length; return h("button.es-hex", { type: "button", style: { "--c": PAL[i % PAL.length] }, onclick: (e) => { e.currentTarget.parentNode.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); e.currentTarget.classList.add("on"); detail.innerHTML = `<strong>${esc(f.name)}</strong> · desde el byte ${at}, ocupa ${f.bytes.length} · ${esc(f.why)}`; } }, h("span", {}, f.bytes.map(hex).join(" ") || "∅"), h("small", {}, f.name)); });
  return h("div", {}, h("div.es-hexes", {}, cells), detail, h("p.es-hint", { html: `Total: <strong>${size(fields)} bytes</strong> · <code>${fields.map((f) => f.bytes.map(hex).join(" ")).join(" ")}</code>` }));
}
const bytes = {
  id: "bytes", title: "Bytes en el cable", desc: "Monta mensajes TFTP, struct y Protocol Buffers y mira cada byte.", icon: "binary", units: ["t2"],
  mount(root) {
    const view = h("div.es-stage.paper.pad"); const form = h("div.es-form");
    const field = (label, value, oninput, attrs = {}) => { const i = h("input", { type: "text", maxlength: 40, ...attrs, oninput: () => oninput(i.value) }); i.value = value; return h("label", {}, h("span", {}, label), i); };
    const st = { kind: "WRQ", file: "notas.txt", mode: "octet", block: 1, data: "hola", err: 1, msg: "File not found", order: ">", num: 1024, txt: "ab", name: "Martin", fav: 1337, i1: "daydreaming", i2: "hacking" };
    const clamp = (v, max) => Math.max(0, Math.min(max, Math.trunc(+v) || 0));
    const modes = {
      tftp() {
        const p = () => { const k = st.kind; view.replaceChildren(hexView(k === "RRQ" || k === "WRQ" ? tftp(k, st.file, st.mode) : k === "DATA" ? tftp(k, clamp(st.block, 65535), st.data) : k === "ACK" ? tftp(k, clamp(st.block, 65535)) : tftp(k, clamp(st.err, 65535), st.msg))); };
        const inputs = h("div.es-form");
        const draw = () => { const k = st.kind; inputs.replaceChildren(...(k === "RRQ" || k === "WRQ" ? [field("Fichero", st.file, (v) => { st.file = v; p(); }), chips([["octet", "octet"], ["netascii", "netascii"]], st.mode, (v) => { st.mode = v; p(); }, "Modo")] : k === "DATA" ? [field("Bloque", st.block, (v) => { st.block = v; p(); }, { inputmode: "numeric" }), field("Datos", st.data, (v) => { st.data = v; p(); })] : k === "ACK" ? [field("Bloque", st.block, (v) => { st.block = v; p(); }, { inputmode: "numeric" })] : [field("Código", st.err, (v) => { st.err = v; p(); }, { inputmode: "numeric" }), field("Texto", st.msg, (v) => { st.msg = v; p(); })])); p(); };
        form.replaceChildren(chips(["RRQ", "WRQ", "DATA", "ACK", "ERROR"].map((k) => [k, k]), st.kind, (k) => { st.kind = k; draw(); }, "Mensaje"), inputs); draw();
      },
      struct() {
        const p = () => view.replaceChildren(h("p.es-hint", { html: `<code>struct.pack("${st.order}Hi${new TextEncoder().encode(st.txt).length}s", ${clamp(st.num, 65535)}, ${clamp(st.num, 65535)}, b"${esc(st.txt)}")</code>` }), hexView(pack(st.order, [["H", clamp(st.num, 65535)], ["i", clamp(st.num, 65535)], ["s", st.txt]])));
        form.replaceChildren(chips([[">", "Big endian (red)"], ["<", "Little endian"]], st.order, (v) => { st.order = v; p(); }, "Orden de bytes"), field("Número (0 a 65535)", st.num, (v) => { st.num = v; p(); }, { inputmode: "numeric" }), field("Cadena", st.txt, (v) => { st.txt = v; p(); })); p();
      },
      protobuf() {
        const p = () => { const f = protobufPerson(st.name, clamp(st.fav, 2 ** 31), [st.i1, st.i2]); const json = JSON.stringify({ userName: st.name, favouriteNumber: clamp(st.fav, 2 ** 31), interests: [st.i1, st.i2].filter(Boolean) }); view.replaceChildren(hexView(f), h("p.es-hint", { html: `En JSON serían <strong>${new TextEncoder().encode(json).length} bytes</strong>: <code>${esc(json)}</code>. El nombre de los campos no viaja en Protocol Buffers, solo su número.` })); };
        form.replaceChildren(field("user_name = 1", st.name, (v) => { st.name = v; p(); }), field("favourite_number = 2", st.fav, (v) => { st.fav = v; p(); }, { inputmode: "numeric" }), field("interests = 3", st.i1, (v) => { st.i1 = v; p(); }), field("interests = 3 (otro)", st.i2, (v) => { st.i2 = v; p(); })); p();
      },
    };
    root.append(chips([["tftp", "TFTP"], ["struct", "struct de Python"], ["protobuf", "Protocol Buffers"]], "tftp", (m) => modes[m](), "Formato"), form, view);
    modes.tftp();
    challenge(root, "bytes", () => pick([
      () => { const k = pick(["RRQ", "WRQ", "DATA", "ACK", "ERROR"]); const f = k === "RRQ" || k === "WRQ" ? tftp(k, "a.txt", "octet") : k === "DATA" ? tftp(k, 1 + rnd(9), "hey") : k === "ACK" ? tftp(k, rnd(9)) : tftp(k, 1, "no"); return { q: `¿Qué mensaje TFTP es? \`${f.flatMap((x) => x.bytes).map(hex).join(" ")}\``, o: ["RRQ", "WRQ", "DATA", "ACK", "ERROR"], ok: ["RRQ", "WRQ", "DATA", "ACK", "ERROR"].indexOf(k), keep: true, why: `Los dos primeros bytes son el opcode: ${f[0].bytes.map(hex).join(" ")} = ${k}.` }; },
      () => { const n = 1 + rnd(5); const extra = pick([0, 100, 511]); const len = n * 512 + extra; const total = n + 1; return { q: `¿Cuántos mensajes DATA hacen falta para transferir **${len} bytes** por TFTP?`, o: [...new Set([total, n, total + 1, n + 3])].map(String), why: `${n} bloques de 512 y uno final de ${extra} bytes, que al ser menor de 512 señala el fin: ${total}.` }; },
      () => { const v = 256 * (1 + rnd(9)) + rnd(250); const b = pack(">", [["H", v]])[0].bytes.map(hex); const l = [...b].reverse(); return { q: `\`struct.pack("!H", ${v})\`. ¿Qué bytes salen? (${v} = 0x${v.toString(16).padStart(4, "0")})`, o: [...new Set([b.join(" "), l.join(" "), `00 00 ${b.join(" ")}`, `${l.join(" ")} 00 00`])], why: `«!» es orden de red, big endian: el byte más significativo primero, ${b.join(" ")}. H son 2 bytes.` }; },
      () => { const v = pick([1, 100, 127, 128, 300, 1337, 16383, 16384]); const b = varint(v); return { q: `¿Cuántos bytes ocupa el valor **${v}** codificado como varint?`, o: ["1", "2", "3", "4"], ok: b.length - 1, keep: true, why: `Cada byte lleva 7 bits: ${v} cabe en ${b.length} (${b.map(hex).join(" ")}).` }; },
      () => { const f = 1 + rnd(9); const t = pick([[0, "varint"], [2, "con longitud"]]); const v = (f << 3) | t[0]; return { q: `Un campo de Protocol Buffers empieza por el byte \`0x${hex(v)}\`. ¿Qué campo es?`, o: [...new Set([`Campo ${f}, tipo ${t[1]}`, `Campo ${f + 1}, tipo ${t[1]}`, `Campo ${f}, tipo ${t[0] ? "varint" : "con longitud"}`, `Campo ${v}, tipo varint`])], why: `Número de campo = byte >> 3 = ${f}; tipo = 3 bits bajos = ${t[0]} (${t[1]}).` }; },
    ])(), { title: "Lee el volcado", rounds: 6 });
  },
};

const eventos = {
  id: "eventos", title: "Central de eventos", desc: "Publica en un topic, en una cola o en un exchange y mira quién recibe.", icon: "broadcast", units: ["t4"],
  mount(root) {
    const stage = h("div.es-stage.night"); const out = h("div"); const tools = h("div.es-form"); const extra = h("div");
    const NAMES = ["Ana", "Leo", "Mar"];
    let alive = true;
    const box = ([x, y], text, sub, cls = "") => s("g", { class: `bx ${cls}`, transform: `translate(${x} ${y})` }, s("rect", { x: -62, y: -22, width: 124, height: 44, rx: 10 }), s("text", { y: sub ? -1 : 5 }, text), sub ? s("text", { y: 14, class: "sub" }, sub) : null);
    const PUB = [80, 150]; const MID = [270, 150]; const REC = [[470, 60], [470, 150], [470, 240]];
    const link = (svg, a, b) => { const [p, q] = trim(a, b, 66, 66); svg.append(s("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: "lnk", "marker-end": "url(#evq)" })); };
    const base = (mid, subs, midsub = "") => { const svg = s("svg", { viewBox: "0 0 560 300", role: "img", "aria-label": mid }, arrowDefs("evq", "#8fa3c8")); link(svg, PUB, MID); REC.forEach((r) => link(svg, MID, r)); svg.append(box(PUB, "Emisor", ""), box(MID, mid, midsub, "mid"), ...REC.map((r, i) => box(r, NAMES[i], subs[i].text, subs[i].on ? "" : "off"))); stage.replaceChildren(svg); return svg; };
    async function send(svg, to, text) { await fly(svg, PUB, MID, { ms: 450, text }); if (!alive) return; await Promise.all(to.map((i) => fly(svg, MID, REC[i], { ms: 500, text, color: "#4ade80" }))); }
    const modes = {
      topic() {
        const on = [true, true, false]; const count = [0, 0, 0];
        const paint = () => base("Topic IceStorm", on.map((o, i) => ({ on: o, text: `${o ? "suscrito" : "no suscrito"} · ${count[i]}` })));
        let svg = paint();
        const sw = () => tools.replaceChildren(...on.map((o, i) => btn(`${NAMES[i]}: ${o ? "darse de baja" : "suscribirse"}`, () => { on[i] = !on[i]; svg = paint(); sw(); verdict(out, null, on[i] ? `${NAMES[i]} recibirá lo que se publique <strong>desde ahora</strong>. Lo anterior no: el topic no guarda eventos.` : `${NAMES[i]} deja de recibir. El emisor ni se entera: desacoplamiento en espacio.`); })), btn("Publicar evento", async () => { const to = [0, 1, 2].filter((i) => on[i]); await send(svg, to, "evento"); if (!alive) return; to.forEach((i) => count[i]++); svg = paint(); verdict(out, to.length > 0, to.length ? `Una publicación, <strong>${to.length} ${to.length === 1 ? "copia" : "copias"}</strong>: ${to.map((i) => NAMES[i]).join(", ")}.` : "Nadie estaba suscrito: el evento se ha perdido."); }, "primary"));
        sw(); verdict(out, null, "Cada suscriptor recibe su copia. Da de alta a alguien después de publicar y mira qué pasa.");
      },
      cola() {
        let q = []; let n = 0; let turn = 0; const count = [0, 0, 0]; const on = [true, true, true];
        const paint = () => base("Cola", on.map((o, i) => ({ on: o, text: `${o ? "libre" : "parado"} · ${count[i]}` })), `${q.length} en espera`);
        let svg = paint();
        const drain = async () => { while (q.length && on.some(Boolean) && alive && mode === "cola") { while (!on[turn % 3]) turn++; const i = turn++ % 3; const m = q.shift(); await fly(svg, MID, REC[i], { ms: 450, text: `m${m}`, color: "#4ade80" }); if (!alive || mode !== "cola") return; count[i]++; svg = paint(); } };
        const sw = () => tools.replaceChildren(...on.map((o, i) => btn(`${o ? "Parar" : "Arrancar"} a ${NAMES[i]}`, async () => { on[i] = !on[i]; svg = paint(); sw(); if (on[i]) await drain(); })), btn("Enviar mensaje", async () => { const m = ++n; await fly(svg, PUB, MID, { ms: 380, text: `m${m}` }); if (!alive || mode !== "cola") return; q.push(m); svg = paint(); verdict(out, null, on.some(Boolean) ? `m${m} lo consumirá <strong>uno solo</strong> de los receptores.` : `No hay nadie activo: m${m} <strong>espera en la cola</strong>. Eso es desacoplar en tiempo.`); await drain(); }, "primary"));
        sw(); verdict(out, null, "Cada mensaje lo recibe un solo consumidor. Para a los tres, envía y vuelve a arrancar uno.");
      },
      exchange() {
        let kind = "topic"; let key = "kern.critical"; const pats = ["kern.*", "*.critical", "#"];
        let svg;
        const paint = () => { const hit = pats.map((p) => routed(kind, p, key)); svg = base(`Exchange ${kind}`, pats.map((p, i) => ({ on: hit[i], text: kind === "fanout" ? "(se ignora)" : p })), key); verdict(out, null, `Clave <strong>${esc(key)}</strong>: llega a ${hit.map((x, i) => (x ? NAMES[i] : null)).filter(Boolean).join(", ") || "nadie"}. ${{ topic: "<code>*</code> es una palabra y <code>#</code>, cero o más.", direct: "La clave tiene que ser idéntica a la del enlace.", fanout: "Copia a todas las colas sin mirar la clave." }[kind]}`); };
        const input = (label, v, set) => { const i = h("input", { type: "text", maxlength: 30, spellcheck: "false", oninput: () => { set(i.value.trim()); paint(); } }); i.value = v; return h("label", {}, h("span", {}, label), i); };
        tools.replaceChildren(chips([["direct", "direct"], ["fanout", "fanout"], ["topic", "topic"]], kind, (k) => { kind = k; paint(); }, "Tipo de exchange"), input("Clave del mensaje", key, (v) => (key = v)), ...pats.map((p, i) => input(`Enlace de ${NAMES[i]}`, p, (v) => (pats[i] = v))), btn("Enviar", async () => { await send(svg, [0, 1, 2].filter((i) => routed(kind, pats[i], key)), "msg"); }, "primary")); paint();
      },
      suscripcion() {
        const EVS = [{ canal: "noticias", tema: "deportes/tenis", tipo: "ResultEvent", size: 3 }, { canal: "sensores", tema: "casa/temperatura", tipo: "TempEvent", size: 9 }, { canal: "sensores", tema: "casa/ruido", tipo: "NoiseEvent", size: 12 }];
        const SUB = [["Por canal", "getChannel(\"sensores\").subscribe(cb)", (e) => e.canal === "sensores"], ["Por tema", "subscribe(\"casa/*\", cb)", (e) => e.tema.startsWith("casa/")], ["Por contenido", "subscribe(\"size > 8\", cb)", (e) => e.size > 8], ["Por tipo", "subscribe(NoiseEvent, cb)", (e) => e.tipo === "NoiseEvent"]];
        let cur = 1;
        const paint = () => { const e = EVS[cur]; stage.replaceChildren(h("div.es-event", {}, h("b", {}, "Evento publicado"), h("code", { html: Object.entries(e).map(([k, v]) => `${k}: ${typeof v === "string" ? `"${v}"` : v}`).join("<br>") })), h("div.es-subs", {}, SUB.map(([n, c, f]) => h("div", { class: f(e) ? "ok" : "no" }, h("b", {}, n), h("code", {}, c), h("span", { html: f(e) ? `${icon("check")} Recibe` : `${icon("x")} No coincide` }))))); verdict(out, null, "Por contenido mira los atributos; por tipo, la clase del evento; por tema, un campo jerárquico; por canal, un nombre que está fuera del evento."); };
        tools.replaceChildren(chips(EVS.map((e, i) => [i, e.tipo]), cur, (i) => { cur = i; paint(); }, "Evento")); paint();
      },
    };
    let mode = "topic";
    root.append(chips([["topic", "Topic"], ["cola", "Cola"], ["exchange", "RabbitMQ"], ["suscripcion", "Modelos de suscripción"]], mode, (m) => { mode = m; modes[m](); }, "Modelo"), tools, stage, extra, out);
    modes.topic();
    challenge(root, "eventos", () => pick([
      () => { const words = ["log", "web", "error", "disco", "info"]; const k = shuffle(words).slice(0, 1 + rnd(4)).join("."); const p = pick([k.split(".").map((w) => (rnd(2) ? "*" : w)).join("."), `${k.split(".")[0]}.*`, `${k.split(".")[0]}.#`, "*.*", "#.error", "#"]); const ok = topicMatch(p, k); return { q: `Exchange **topic**: ¿el patrón \`${p}\` acepta la clave \`${k}\`?`, o: ["Sí", "No"], ok: ok ? 0 : 1, keep: true, why: "Recuerda: * es exactamente una palabra y # son cero o más." }; },
      () => { const part = 2 + rnd(6); const c = 1 + rnd(9); return { q: `Kafka: un topic con **${part} particiones** y un grupo de **${c} consumidores**. ¿Cuántos trabajan?`, o: [...new Set([Math.min(part, c), Math.max(part, c), part * c, 1])].map(String), why: `Cada partición la lee un solo consumidor del grupo: como mucho ${Math.min(part, c)}.` }; },
      () => { const m = 2 + rnd(5); const n = 2 + rnd(4); return rnd(2) ? { q: `Se publican **${m} eventos** en un topic con **${n} suscriptores**. ¿Cuántas entregas hay en total?`, o: [...new Set([m * n, m, n, m + n])].map(String), why: `Cada suscriptor recibe todos: ${m} × ${n}.` } : { q: `Se envían **${m} mensajes** a una cola con **${n} consumidores**. ¿Cuántas entregas hay en total?`, o: [...new Set([m, m * n, n, m + n])].map(String), why: `Cada mensaje lo consume uno: ${m}.` }; },
    ])(), { title: "¿Quién lo recibe?", rounds: 6 });
  },
};

const viajes = {
  id: "viajes", title: "Carrera de invocaciones", desc: "Compara llamadas síncronas, asíncronas y encadenadas con la misma latencia.", icon: "bolt", units: ["t3"],
  mount(root) {
    let rtt = 100; let proc = 20; let n = 3; let dep = false;
    const view = h("div.es-race"); const out = h("div");
    const times = () => ({ sync: n * (rtt + proc), ami: dep ? n * (rtt + proc) : rtt + n * proc, pipe: rtt + n * proc });
    function paint(run = false) {
      const t = times(); const max = t.sync;
      const rows = [["Síncrona", t.sync, "Espera cada respuesta antes de seguir"], ["Asíncrona (AMI)", t.ami, dep ? "Cada llamada necesita el resultado anterior: no gana nada" : "Lanza todas y recoge los futuros"], ["Promise pipelining", t.pipe, "Encadena sobre resultados que aún no han llegado"]];
      view.replaceChildren(...rows.map(([a, v, d], i) => h("div.es-race-row", {}, h("b", {}, a), h("div.es-race-track", {}, h("i", { class: run ? "run" : "", style: { width: `${(v / max) * 100}%`, "--d": `${(v / max) * 2.4}s`, "--c": ["#8b1e3f", "#0f766e", "#1d4ed8"][i] } })), h("strong", {}, `${v} ms`), h("small", {}, d))));
      verdict(out, null, `Con ${n} llamadas ${dep ? "<strong>encadenadas</strong>" : "<strong>independientes</strong>"}: ${dep ? `solo el pipelining evita pagar ${n} viajes; ahorra ${t.sync - t.pipe} ms.` : `AMI y pipelining pagan un único viaje de ${rtt} ms.`} Se supone un servidor que procesa las llamadas de una en una.`);
    }
    root.append(h("div.es-sliders", {}, slider("Ida y vuelta", { min: 10, max: 300, step: 10, value: rtt, format: (v) => `${v} ms` }, (v) => { rtt = v; paint(); }), slider("Trabajo por llamada", { min: 0, max: 100, step: 5, value: proc, format: (v) => `${v} ms` }, (v) => { proc = v; paint(); }), slider("Llamadas", { min: 1, max: 8, value: n }, (v) => { n = v; paint(); })), h("div.es-row", {}, chips([[false, "Independientes"], [true, "Cada una usa el resultado anterior"]], dep, (v) => { dep = v; paint(); }, "Dependencia"), btn(`${icon("play")} Correr`, () => paint(true), "primary")), view, out);
    paint();
    challenge(root, "viajes", () => { const N = 2 + rnd(5); const R = 50 * (1 + rnd(4)); const d = rnd(2) === 1; const how = pick(["llamadas síncronas", "AMI", "promise pipelining"]); const one = how === "promise pipelining" || (how === "AMI" && !d); const v = one ? R : N * R; return { q: `${N} invocaciones ${d ? "donde cada una usa el resultado de la anterior" : "independientes"}, con ida y vuelta de ${R} ms y trabajo despreciable. ¿Cuánto tardan con **${how}**?`, o: [...new Set([v, one ? N * R : R, (N - 1) * R, (N + 1) * R])].map((x) => `${x} ms`), why: one ? "Todas viajan a la vez: un solo viaje." : how === "AMI" ? "AMI no ayuda si hay que esperar el resultado anterior para lanzar la siguiente." : `Se espera cada respuesta: ${N} × ${R}.` }; }, { title: "Cronometra de cabeza" });
  },
};

const proxies = {
  id: "proxies", title: "Descifra el proxy", desc: "Escribe un proxy de Ice y mira de qué tipo es y cómo se resuelve.", icon: "cube", units: ["l0", "g1"],
  mount(root) {
    const EX = ["mediaProvider1 -t -e 1.1:tcp -h 192.168.1.10 -p 10000 -t 60000", "provider1@provider1.Spotifice.MediaProviderAdapter", "mediaProvider", "Spotifice/Locator -t:tcp -h 127.0.0.1 -p 4061", "IceStorm/TopicManager:tcp -p 10010:udp -p 10010", "render -o:udp -h 10.0.0.2 -p 9000"];
    const FLAG = { t: "twoway: espera respuesta", o: "oneway: no espera respuesta", O: "batch oneway", d: "datagram (UDP)", D: "batch datagram", e: "versión de la codificación", p: "versión del protocolo", s: "seguro", f: "faceta" };
    const input = h("input.es-big", { type: "text", spellcheck: "false", "aria-label": "Proxy en texto", maxlength: 200, oninput: () => paint() });
    const out = h("div.es-proxy");
    function paint() {
      const r = parseProxy(input.value);
      if (r.error) return out.replaceChildren(h("div.es-verdict.no", {}, r.error));
      const row = (k, v, d) => h("div", {}, h("b", {}, k), h("code", {}, v), h("small", {}, d));
      const kind = { directo: ["Directo", "Lleva los endpoints: conecta sin preguntar a nadie. Si el servidor cambia de puerto, deja de valer."], indirecto: ["Indirecto", `Pregunta al locator dónde está el adaptador «${r.adapter}». Aguanta cambios de máquina y de puerto.`], "bien conocido": ["Bien conocido", "Solo lleva la identidad. El locator tiene que conocer ese objeto (declarado con <object> en el descriptor)."] }[r.kind];
      out.replaceChildren(h("div.es-kind", { class: r.kind === "directo" ? "k1" : r.kind === "indirecto" ? "k2" : "k3" }, h("strong", {}, `Proxy ${kind[0].toLowerCase()}`), h("p", {}, kind[1])), h("div.es-parts", {}, row("Identidad", (r.category ? `${r.category}/` : "") + r.name, r.category ? `categoría «${r.category}», nombre «${r.name}»` : "sin categoría"), ...r.flags.map(([f, v]) => row("Opción", `-${f}${v ? ` ${v}` : ""}`, FLAG[f] || "")), r.adapter ? row("Adaptador", r.adapter, "lo resuelve el locator") : null, ...r.endpoints.map((e, i) => row(`Endpoint ${i + 1}`, `${e.proto} -h ${e.host || "(todas)"} -p ${e.port || "(cualquiera)"}`, `${e.host ? "" : "sin host: en un proxy usa la propia máquina. "}${e.timeout ? `plazo de ${e.timeout} ms. ` : ""}${r.endpoints.length > 1 ? "Ice elige uno y, si falla, prueba otro" : ""}`))));
    }
    input.value = EX[0];
    root.append(input, h("div.es-row", {}, EX.map((e, i) => btn(["Directo", "Indirecto", "Bien conocido", "Con categoría", "Dos endpoints", "Oneway"][i], () => { input.value = e; paint(); }, "small"))), out);
    paint();
    challenge(root, "proxies", () => { const id = pick(["mediaProvider1", "render0", "Spotifice/Locator", "directory"]); const p = pick([`${id}:tcp -h 10.0.0.${1 + rnd(9)} -p ${10000 + rnd(90)}`, `${id}@server${1 + rnd(3)}.Adapter`, `${id}`, `${id} -t:tcp -p 4061:tcp -p 14061`]); const r = parseProxy(p); const K = ["directo", "indirecto", "bien conocido"]; return rnd(2) ? { q: `¿Qué tipo de proxy es? \`${p}\``, o: K, ok: K.indexOf(r.kind), keep: true, why: r.kind === "directo" ? "Lleva endpoints." : r.kind === "indirecto" ? "Lleva @adaptador y ningún endpoint." : "Solo lleva identidad." } : { q: `¿Necesita un locator para resolverse? \`${p}\``, o: ["Sí", "No"], ok: r.kind === "directo" ? 1 : 0, keep: true, why: r.kind === "directo" ? "Ya sabe a qué dirección conectar." : "No dice ninguna dirección: hay que preguntar." }; }, { title: "Clasifica proxies", rounds: 6 });
  },
};

const excepciones = {
  id: "excepciones", title: "Aduana de excepciones", desc: "Lanza algo en el sirviente y mira en qué se convierte al cruzar la red.", icon: "bolt", units: ["l0"],
  mount(root) {
    const CASES = [["raise Spotifice.TrackError(…)", { kind: "user", name: "TrackError", declared: true }, "está en el throws"], ["raise Spotifice.TrackError(…)", { kind: "user", name: "TrackError", declared: false }, "no está en el throws"], ["raise KeyError('id')", { kind: "python", name: "KeyError" }, "excepción de Python"], ["raise Ice.ObjectNotExistException()", { kind: "local", name: "ObjectNotExistException" }, "excepción local de Ice"], ["raise Ice.OperationNotExistException()", { kind: "local", name: "OperationNotExistException" }, "excepción local de Ice"], ["raise Ice.TimeoutException()", { kind: "local", name: "TimeoutException" }, "excepción local de Ice"], ["raise Ice.ConnectionRefusedException()", { kind: "local", name: "ConnectionRefusedException" }, "excepción local de Ice"], ["return 1 / 0", { kind: "python", name: "ZeroDivisionError" }, "excepción de Python"]];
    const stage = h("div.es-stage.night"); const out = h("div");
    const why = (c) => (c.kind === "user" ? (c.declared ? "Es de usuario y está declarada: viaja con todos sus campos." : "Es de usuario, pero la operación no la declara: el cliente solo sabe que hubo una de usuario desconocida.") : c.kind === "local" ? (arrives(c) === c.name ? "Es una de las tres locales que viajan tal cual: ObjectNotExist, OperationNotExist y FacetNotExist." : "Las demás excepciones locales no viajan tal cual.") : "El runtime no sabe representar excepciones del lenguaje.");
    async function send([text, c, note]) {
      const svg = s("svg", { viewBox: "0 0 620 170", role: "img", "aria-label": text }, s("rect", { x: 14, y: 40, width: 210, height: 90, rx: 14, class: "zone" }), s("rect", { x: 396, y: 40, width: 210, height: 90, rx: 14, class: "zone" }), s("line", { x1: 310, y1: 16, x2: 310, y2: 154, class: "border" }), s("text", { x: 119, y: 28, class: "sub" }, "Sirviente"), s("text", { x: 501, y: 28, class: "sub" }, "Cliente"), s("text", { x: 119, y: 82, class: "mono" }, c.name), s("text", { x: 119, y: 104, class: "sub" }, note));
      stage.replaceChildren(svg); out.replaceChildren();
      await fly(svg, [225, 85], [394, 85], { ms: 800, color: "#fbbf24" });
      if (!svg.isConnected) return;
      const got = arrives(c); const same = got === c.name;
      svg.append(s("text", { x: 501, y: 90, class: `mono ${same ? "good" : "bad"}` }, got));
      verdict(out, same, `<code>${esc(text)}</code> (${note}) → el cliente recibe <strong>${got}</strong>. ${why(c)}`);
    }
    root.append(h("div.es-row", {}, CASES.map((c) => btn(`${esc(c[1].name)}<small> ${c[2]}</small>`, () => send(c), "small"))), stage, out);
    send(CASES[0]);
    const bag = [];
    challenge(root, "excepciones", () => { if (!bag.length) bag.push(...shuffle(CASES)); const [t, c, note] = bag.pop(); const got = arrives(c); return { q: `El sirviente ejecuta \`${t}\` (${note}). ¿Qué recibe el cliente?`, o: [...new Set([got, c.name, "UnknownUserException", "UnknownLocalException", "UnknownException"])].slice(0, 5), why: why(c) }; }, { title: "Control de fronteras", rounds: 6 });
  },
};

export default [semantica, bytes, eventos, viajes, proxies, excepciones];
