/* Algoritmos de la pestaña Estudio, sin nada de pantalla.
 * Se comprueban con `node tools/estudio_prueba.mjs` contra los ejemplos de los apuntes.
 */

export const rnd = (n) => Math.floor(Math.random() * n);
export const pick = (list) => list[rnd(list.length)];
export function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* --------------------------------------------------------------------------
   Diagramas espacio-tiempo: events = [{id, p, x}], messages = [[idEnvío, idRecepción]]
   -------------------------------------------------------------------------- */

export function clocks(n, events, messages) {
  const list = [...events].sort((a, b) => a.x - b.x || a.p - b.p);
  const sentBy = new Map(messages.map(([s, r]) => [r, s]));
  const sends = new Set(messages.map(([s]) => s));
  const L = Array(n).fill(0);
  const V = Array.from({ length: n }, () => Array(n).fill(0));
  const count = Array(n).fill(0);
  const out = new Map();
  for (const e of list) {
    const from = sentBy.get(e.id);
    const src = from === undefined ? null : out.get(from);
    if (from !== undefined && !src) throw new Error("mensaje recibido antes de enviarse");
    if (src) {
      L[e.p] = Math.max(L[e.p], src.L);
      V[e.p] = V[e.p].map((v, k) => Math.max(v, src.V[k]));
    }
    L[e.p] += 1;
    V[e.p][e.p] += 1;
    count[e.p] += 1;
    out.set(e.id, { L: L[e.p], V: [...V[e.p]], k: count[e.p], from: from ?? null, kind: src ? "recv" : sends.has(e.id) ? "send" : "local" });
  }
  return out;
}

export const vecLess = (a, b) => a.every((v, i) => v <= b[i]) && a.some((v, i) => v < b[i]);
export const relation = (a, b) => (vecLess(a, b) ? "->" : vecLess(b, a) ? "<-" : "||");

// Un corte es el número de eventos que incluye de cada proceso.
export function cutProblems(cut, events, messages, info) {
  const inside = (id) => info.get(id).k <= cut[events.find((e) => e.id === id).p];
  return {
    bad: messages.filter(([s, r]) => inside(r) && !inside(s)),
    transit: messages.filter(([s, r]) => inside(s) && !inside(r)),
  };
}

export function lattice(n, events, messages, info) {
  const totals = Array(n).fill(0);
  events.forEach((e) => (totals[e.p] += 1));
  const levels = [[Array(n).fill(0)]];
  const edges = [];
  const size = events.length;
  for (let level = 0; level < size; level++) {
    const next = new Map();
    for (const state of levels[level]) {
      for (let p = 0; p < n; p++) {
        if (state[p] >= totals[p]) continue;
        const to = state.map((v, i) => v + (i === p));
        if (cutProblems(to, events, messages, info).bad.length) continue;
        next.set(to.join(), to);
        edges.push([state.join(), to.join()]);
      }
    }
    levels.push([...next.values()]);
  }
  const paths = new Map([[levels[0][0].join(), 1]]);
  for (const [from, to] of edges) paths.set(to, (paths.get(to) || 0) + paths.get(from));
  return { levels, edges, runs: paths.get(totals.join()) || 0 };
}

export function randomDiagram(n, perProcess, wanted) {
  for (;;) {
    const events = [];
    let id = 0;
    const slots = perProcess * n;
    const order = shuffle(Array.from({ length: slots }, (_, i) => i % n));
    order.forEach((p, i) => events.push({ id: id++, p, x: (i + 1) / (slots + 1) }));
    const messages = [];
    const used = new Set();
    for (const s of shuffle(events)) {
      if (messages.length === wanted) break;
      const targets = events.filter((r) => r.p !== s.p && r.x > s.x && r.x - s.x < 0.5 && !used.has(r.id));
      if (used.has(s.id) || !targets.length) continue;
      const r = pick(targets);
      used.add(s.id).add(r.id);
      messages.push([s.id, r.id]);
    }
    if (messages.length === wanted) return { n, events, messages };
  }
}

/* --------------------------------------------------------------------------
   Sincronización física
   -------------------------------------------------------------------------- */

export function cristian({ tc1, ts, tc2, proc = 0, min = 0 }) {
  const rtt = tc2 - tc1;
  const half = (rtt - proc) / 2;
  return { rtt, time: ts + half, precision: half - min, offset: ts + half - tc2 };
}

export function berkeley(clocksList) {
  const master = clocksList[0];
  const offsets = clocksList.map((c) => c - master);
  const mean = offsets.reduce((a, b) => a + b, 0) / offsets.length;
  return { offsets, mean, fixes: offsets.map((o) => mean - o), final: master + mean };
}

/* --------------------------------------------------------------------------
   Elecciones: devuelven pasos {from, to, type, text, ...}
   -------------------------------------------------------------------------- */

export function ringElection(ring, start) {
  const n = ring.length;
  const part = Array(n).fill(false);
  const steps = [];
  const at = (i) => ring[i % n];
  let i = start;
  let msg = ring[start];
  part[start] = true;
  for (;;) {
    const to = (i + 1) % n;
    const text = (extra) => `P${at(i)} envía election(${msg}) a P${ring[to]}. ${extra}`;
    const mine = ring[to];
    if (msg === mine) {
      steps.push({ from: i, to, type: "election", value: msg, part: [...part], text: text(`El id coincide con el suyo: ha dado la vuelta entera, así que P${mine} es el coordinador.`) });
      i = to;
      break;
    }
    const bigger = msg > mine;
    const old = msg;
    if (!bigger) msg = mine;
    part[to] = true;
    steps.push({ from: i, to, type: "election", value: old, part: [...part], text: `P${at(i)} envía election(${old}) a P${mine}. ` + (bigger ? `${old} > ${mine}: lo reenvía tal cual y se marca participante.` : `${old} < ${mine}: sustituye el id por el suyo y se marca participante.`) });
    i = to;
  }
  const leader = ring[i];
  const electionMsgs = steps.length;
  const known = Array(n).fill(null);
  known[i] = leader;
  part[i] = false;
  for (let k = 0; k < n; k++) {
    const to = (i + 1) % n;
    part[to] = false;
    known[to] = leader;
    steps.push({ from: i, to, type: "elected", value: leader, part: [...part], known: [...known], text: k === n - 1 ? `El mensaje elected(${leader}) vuelve a P${leader}: fin.` : `P${ring[i]} envía elected(${leader}) a P${ring[to]}, que anota el coordinador y deja de ser participante.` });
    i = to;
  }
  return { steps, leader, electionMsgs, total: steps.length };
}

// Bully por rondas. ids 1..n; up = conjunto de procesos vivos.
export function bullyElection(n, up, starter) {
  const steps = [];
  const started = new Set();
  let wave = [starter];
  let leader = null;
  while (wave.length) {
    const next = new Set();
    for (const p of wave) {
      if (started.has(p)) continue;
      started.add(p);
      const higher = Array.from({ length: n - p }, (_, k) => p + k + 1);
      higher.forEach((h) => steps.push({ from: p, to: h, type: "election", lost: !up.has(h), text: `P${p} envía election a P${h}` + (up.has(h) ? "." : ", que está caído: no habrá respuesta.") }));
      const alive = higher.filter((h) => up.has(h));
      alive.forEach((h) => {
        steps.push({ from: h, to: p, type: "answer", text: `P${h} contesta answer a P${p}: está vivo y tiene más id, así que se encarga.` });
        next.add(h);
      });
      if (!alive.length) leader = p;
    }
    wave = [...next].sort((a, b) => a - b);
  }
  for (let p = leader - 1; p >= 1; p--) steps.push({ from: leader, to: p, type: "coordinator", lost: !up.has(p), leader, text: `P${leader} no recibió ningún answer en el plazo T: envía coordinator a P${p}.` });
  return { steps, leader, total: steps.length };
}

/* --------------------------------------------------------------------------
   Exclusión mutua. World con mensajes en tránsito que el usuario entrega.
   -------------------------------------------------------------------------- */

export const MUTEX = {
  central: {
    name: "Servidor central",
    init: (s) => { s.queue = []; s.holder = null; },
    request(s, p) { s.state[p] = "WANTED"; s.send(p, "S", "request"); },
    release(s, p) { s.state[p] = "RELEASED"; s.send(p, "S", "release"); },
    receive(s, m) {
      if (m.type === "grant") { s.state[m.to] = "HELD"; return `P${m.to + 1} recibe el token y entra en la sección crítica.`; }
      if (m.type === "request") {
        if (s.holder === null) { s.holder = m.from; s.send("S", m.from, "grant"); return `Nadie tiene el token: el servidor se lo concede a P${m.from + 1}.`; }
        s.queue.push(m.from);
        return `El token está ocupado: el servidor encola a P${m.from + 1} y no responde.`;
      }
      s.holder = null;
      if (!s.queue.length) return "El servidor recupera el token. No hay nadie en la cola.";
      s.holder = s.queue.shift();
      s.send("S", s.holder, "grant");
      return `El servidor concede el token a P${s.holder + 1}, el más antiguo de la cola.`;
    },
  },
  ricart: {
    name: "Ricart y Agrawala",
    init(s) { s.L = s.state.map(() => 0); s.T = s.state.map(() => null); s.got = s.state.map(() => 0); s.deferred = s.state.map(() => []); },
    request(s, p) {
      s.state[p] = "WANTED"; s.L[p] += 1; s.T[p] = s.L[p]; s.got[p] = 0;
      s.state.forEach((_, q) => q !== p && s.send(p, q, "request", s.T[p]));
    },
    release(s, p) {
      s.state[p] = "RELEASED"; s.T[p] = null;
      s.deferred[p].forEach((q) => s.send(p, q, "reply"));
      s.deferred[p] = [];
    },
    receive(s, m) {
      const me = m.to;
      if (m.type === "reply") {
        s.got[me] += 1;
        const need = s.state.length - 1;
        if (s.got[me] === need) { s.state[me] = "HELD"; return `P${me + 1} reúne las ${need} respuestas: entra en la sección crítica.`; }
        return `P${me + 1} lleva ${s.got[me]} de ${need} respuestas.`;
      }
      s.L[me] = Math.max(s.L[me], m.value) + 1;
      const mine = s.T[me];
      const first = mine !== null && (mine < m.value || (mine === m.value && me < m.from));
      if (s.state[me] === "HELD" || (s.state[me] === "WANTED" && first)) {
        s.deferred[me].push(m.from);
        return s.state[me] === "HELD"
          ? `P${me + 1} está en la sección crítica: difiere la respuesta a P${m.from + 1}.`
          : `P${me + 1} también quiere entrar y su petición (${mine}, ${me + 1}) va antes que (${m.value}, ${m.from + 1}): difiere la respuesta.`;
      }
      s.send(me, m.from, "reply");
      return s.state[me] === "WANTED"
        ? `P${me + 1} quiere entrar, pero (${m.value}, ${m.from + 1}) va antes que la suya (${mine}, ${me + 1}): responde ya.`
        : `P${me + 1} está fuera (RELEASED): responde inmediatamente a P${m.from + 1}.`;
    },
  },
  ring: {
    name: "Anillo con token",
    init(s) { s.token = 0; s.want = s.state.map(() => false); s.send(s.state.length - 1, 0, "token"); s.count = 0; },
    request(s, p) { s.state[p] = "WANTED"; },
    release(s, p) { s.state[p] = "RELEASED"; s.send(p, (p + 1) % s.state.length, "token"); },
    receive(s, m) {
      if (s.state[m.to] === "WANTED") { s.state[m.to] = "HELD"; return `P${m.to + 1} quería entrar: retiene el token y entra en la sección crítica.`; }
      s.send(m.to, (m.to + 1) % s.state.length, "token");
      return `P${m.to + 1} no lo necesita: pasa el token al siguiente (y gasta ancho de banda aunque nadie quiera entrar).`;
    },
  },
  maekawa: {
    name: "Votación de Maekawa",
    init(s) { s.voted = s.state.map(() => null); s.got = s.state.map(() => 0); s.queue = s.state.map(() => []); },
    request(s, p) { s.state[p] = "WANTED"; s.got[p] = 0; s.sets[p].forEach((q) => s.send(p, q, "request")); },
    release(s, p) { s.state[p] = "RELEASED"; s.sets[p].forEach((q) => s.send(p, q, "release")); },
    receive(s, m) {
      const me = m.to;
      if (m.type === "vote") {
        s.got[me] += 1;
        const k = s.sets[me].length;
        if (s.got[me] === k) { s.state[me] = "HELD"; return `P${me + 1} reúne los ${k} votos de su conjunto: entra.`; }
        return `P${me + 1} lleva ${s.got[me]} de ${k} votos.`;
      }
      if (m.type === "request") {
        if (s.voted[me] !== null) { s.queue[me].push(m.from); return `P${me + 1} ya ha votado a P${s.voted[me] + 1}: encola a P${m.from + 1}.`; }
        s.voted[me] = m.from;
        s.send(me, m.from, "vote");
        return `P${me + 1} da su voto a P${m.from + 1} y no votará a nadie más por ahora.`;
      }
      if (s.queue[me].length) {
        s.voted[me] = s.queue[me].shift();
        s.send(me, s.voted[me], "vote");
        return `P${me + 1} recupera su voto y se lo da a P${s.voted[me] + 1}, que esperaba en su cola.`;
      }
      s.voted[me] = null;
      return `P${me + 1} recupera su voto. Cola vacía.`;
    },
  },
};

export function mutexWorld(kind, n, sets = null) {
  const algo = MUTEX[kind];
  const s = { kind, state: Array(n).fill("RELEASED"), net: [], sent: 0, log: [], next: 1, sets };
  s.send = (from, to, type, value) => { s.net.push({ id: s.next++, from, to, type, value }); s.sent += 1; };
  algo.init(s);
  s.sent = 0;
  return Object.assign(s, {
    request(p) { if (s.state[p] !== "RELEASED") return false; s.log.push(`P${p + 1} quiere entrar en la sección crítica.`); algo.request(s, p); return true; },
    release(p) { if (s.state[p] !== "HELD") return false; s.log.push(`P${p + 1} sale de la sección crítica.`); algo.release(s, p); return true; },
    deliver(id) {
      const i = s.net.findIndex((m) => m.id === id);
      if (i < 0) return null;
      const [m] = s.net.splice(i, 1);
      const text = algo.receive(s, m);
      s.log.push(text);
      return text;
    },
    deadlock: () => !s.net.length && !s.state.includes("HELD") && s.state.includes("WANTED"),
  });
}

/* --------------------------------------------------------------------------
   Snapshot de Chandy y Lamport
   -------------------------------------------------------------------------- */

export function snapshotWorld(money) {
  const n = money.length;
  const s = { money: [...money], chan: {}, saved: Array(n).fill(null), chSaved: {}, rec: {}, log: [], markers: 0, initial: money.reduce((a, b) => a + b, 0) };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { s.chan[`${i}${j}`] = []; s.chSaved[`${i}${j}`] = null; s.rec[`${i}${j}`] = null; }
  const ins = (p) => Object.keys(s.chan).filter((k) => +k[1] === p);
  const outs = (p) => Object.keys(s.chan).filter((k) => +k[0] === p);
  function record(p, via) {
    s.saved[p] = s.money[p];
    ins(p).forEach((k) => { if (k === via) s.chSaved[k] = []; else s.rec[k] = []; });
    outs(p).forEach((k) => { s.chan[k].push("M"); s.markers += 1; });
  }
  return Object.assign(s, {
    transfer(i, j, amount) {
      if (s.money[i] < amount) return false;
      s.money[i] -= amount;
      s.chan[`${i}${j}`].push(amount);
      s.log.push(`P${i + 1} envía ${amount} € a P${j + 1}.`);
      return true;
    },
    start(p) {
      if (s.saved.some((v) => v !== null)) return false;
      record(p, null);
      s.log.push(`P${p + 1} inicia la captura: graba su estado (${s.saved[p]} €) y manda una marca por cada canal de salida.`);
      return true;
    },
    deliver(k) {
      const m = s.chan[k].shift();
      if (m === undefined) return false;
      const [i, j] = [+k[0], +k[1]];
      if (m !== "M") {
        s.money[j] += m;
        if (s.rec[k]) { s.rec[k].push(m); s.log.push(`P${j + 1} recibe ${m} € de P${i + 1} con su estado ya grabado: el mensaje queda en el estado del canal.`); }
        else s.log.push(`P${j + 1} recibe ${m} € de P${i + 1}.`);
      } else if (s.saved[j] === null) {
        record(j, k);
        s.log.push(`Primera marca que recibe P${j + 1}: graba ${s.saved[j]} €, deja vacío el canal P${i + 1}→P${j + 1} y reenvía marcas.`);
      } else {
        s.chSaved[k] = s.rec[k] || [];
        s.rec[k] = null;
        s.log.push(`Marca de P${i + 1} en P${j + 1}, que ya había grabado: cierra el canal con ${s.chSaved[k].length ? s.chSaved[k].map((v) => v + " €").join(" + ") : "∅"}.`);
      }
      return true;
    },
    done: () => s.saved.every((v) => v !== null) && Object.values(s.chSaved).every((v) => v !== null),
    total: () => s.saved.reduce((a, b) => a + b, 0) + Object.values(s.chSaved).flat().reduce((a, b) => a + b, 0),
  });
}

/* --------------------------------------------------------------------------
   Generales bizantinos con dos rondas de mensajes orales
   -------------------------------------------------------------------------- */

const VAL = ["A", "R", "W"];
export function byzantine(obs, traitor, seed = 0) {
  const n = obs.length;
  const lie = (i, k) => VAL[(i * 2 + k + seed) % 3];
  // Ronda 1: said[j][i] = lo que i dice de sí mismo a j
  const said = obs.map((_, j) => obs.map((o, i) => (i === traitor && j !== i ? lie(i, j) : o)));
  // Ronda 2: relay[j][k][i] = lo que k le cuenta a j sobre i
  const relay = obs.map((_, j) => obs.map((_, k) => obs.map((_, i) => (k === traitor && j !== k ? lie(k + i, j) : said[k][i]))));
  const vectors = obs.map((_, j) =>
    obs.map((_, i) => {
      if (i === j) return obs[j];
      const votes = [said[j][i]];
      for (let k = 0; k < n; k++) if (k !== i && k !== j) votes.push(relay[j][k][i]);
      const top = VAL.map((v) => [votes.filter((x) => x === v).length, v]).sort((a, b) => b[0] - a[0])[0];
      return top[0] > votes.length / 2 ? top[1] : "?";
    })
  );
  const loyal = obs.map((_, i) => i).filter((i) => i !== traitor);
  const same = (a, b) => a.every((v, i) => v === b[i]);
  const agree = loyal.every((i) => same(vectors[i], vectors[loyal[0]]));
  const integrity = loyal.every((j) => loyal.every((i) => vectors[j][i] === obs[i]));
  return { said, relay, vectors, agree, integrity };
}

/* --------------------------------------------------------------------------
   Modelos de consistencia. history = [[{op:"W"|"R", x, v, t}], ...]; v null = NIL.
   Los valores escritos son distintos, así que cada lectura identifica su escritura.
   -------------------------------------------------------------------------- */

function serializable(ops, before) {
  // ¿Hay un orden total de ops que respete before(a,b) y en el que cada lectura vea la última escritura?
  const n = ops.length;
  const preds = ops.map((b) => ops.reduce((m, a, i) => (a !== b && before(a, b) ? m | (1 << i) : m), 0));
  const seen = new Set();
  const go = (mask, mem) => {
    if (mask === (1 << n) - 1) return true;
    const key = mask + "|" + JSON.stringify(mem);
    if (seen.has(key)) return false;
    seen.add(key);
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) || (preds[i] & mask) !== preds[i]) continue;
      const o = ops[i];
      if (o.op === "R" && (mem[o.x] ?? null) !== o.v) continue;
      if (go(mask | (1 << i), o.op === "W" ? { ...mem, [o.x]: o.v } : mem)) return true;
    }
    return false;
  };
  return go(0, {});
}

export function consistency(history) {
  const ops = history.flatMap((list, p) => list.map((o, k) => ({ ...o, p, k })));
  const po = (a, b) => a.p === b.p && a.k < b.k;
  const n = ops.length;
  const causal = ops.map((a) => ops.map((b) => po(a, b) || (a.op === "W" && b.op === "R" && a.x === b.x && a.v === b.v)));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (causal[i][k]) for (let j = 0; j < n; j++) if (causal[k][j]) causal[i][j] = true;
  const idx = new Map(ops.map((o, i) => [o, i]));
  const co = (a, b) => causal[idx.get(a)][idx.get(b)];
  const view = (p) => ops.filter((o) => o.p === p || o.op === "W");
  return {
    strong: serializable(ops, (a, b) => a.t < b.t || po(a, b)),
    sequential: serializable(ops, po),
    causal: history.every((_, p) => serializable(view(p), co)),
    fifo: history.every((_, p) => serializable(view(p), po)),
  };
}

/* --------------------------------------------------------------------------
   Multicast: ¿la entrega respeta FIFO, causal y total?
   msgs = [{id, p, after:[ids que el emisor había entregado]}]; delivered[p] = [ids]
   -------------------------------------------------------------------------- */

export function multicastOrder(msgs, delivered) {
  const pos = delivered.map((l) => new Map(l.map((id, i) => [id, i])));
  const ordered = (a, b) => pos.every((m) => m.get(a) < m.get(b));
  const fifoPairs = [];
  msgs.forEach((a, i) => msgs.forEach((b, j) => i < j && a.p === b.p && fifoPairs.push([a.id, b.id])));
  const cause = new Map(msgs.map((m) => [m.id, new Set(m.after)]));
  fifoPairs.forEach(([a, b]) => cause.get(b).add(a));
  for (let k = 0; k < msgs.length; k++) for (const set of cause.values()) for (const id of [...set]) cause.get(id).forEach((x) => set.add(x));
  const causalPairs = [...cause].flatMap(([b, set]) => [...set].map((a) => [a, b]));
  const bad = (pairs) => pairs.filter(([a, b]) => !ordered(a, b));
  const fifoBad = bad(fifoPairs);
  const causalBad = bad(causalPairs);
  const totalBad = [];
  msgs.forEach((a, i) => msgs.forEach((b, j) => {
    if (i < j && new Set(pos.map((m) => m.get(a.id) < m.get(b.id))).size > 1) totalBad.push([a.id, b.id]);
  }));
  return { fifo: !fifoBad.length, causal: !causalBad.length, total: !totalBad.length, fifoBad, causalBad, totalBad, causalPairs };
}

/* --------------------------------------------------------------------------
   Quórum
   -------------------------------------------------------------------------- */

export function quorum(n, r, w) {
  const ww = 2 * w > n;
  const rw = r + w > n;
  return { ww, rw, strong: ww && rw, readFaults: n - r, writeFaults: n - w, overlap: Math.max(0, r + w - n) };
}

/* --------------------------------------------------------------------------
   Semántica de invocación: qué pasa con cada pérdida
   net = lista de "ok" | "req" (se pierde la petición) | "rep" (se pierde la respuesta) por intento
   -------------------------------------------------------------------------- */

export function rpc({ retry, filter, history }, net, max = 4) {
  const steps = [];
  let runs = 0;
  let stored = false;
  const attempts = retry ? max : 1;
  for (let i = 0; i < attempts; i++) {
    const fate = net[i] || "ok";
    steps.push({ dir: "req", lost: fate === "req", again: i > 0 });
    if (fate === "req") { steps.push({ note: retry ? "timeout: el cliente reintenta" : "el cliente no sabe qué ha pasado", side: "c" }); continue; }
    if (stored && filter && history) steps.push({ note: "petición duplicada: no se ejecuta, se reenvía la respuesta guardada", side: "s" });
    else if (stored && filter) { steps.push({ note: "petición duplicada: se descarta", side: "s" }); steps.push({ note: "sin historial no hay respuesta que reenviar", side: "c" }); continue; }
    else { runs += 1; stored = true; steps.push({ note: `ejecuta la operación (vez ${runs})`, side: "s", run: true }); }
    steps.push({ dir: "rep", lost: fate === "rep" });
    if (fate === "ok") return { steps, runs, reply: true };
    steps.push({ note: retry ? "timeout: el cliente reintenta" : "el cliente no recibe nada", side: "c" });
  }
  return { steps, runs, reply: false };
}
export const semantics = ({ retry, filter, history }) =>
  !retry ? "maybe" : filter && history ? "at-most-once" : filter ? "incompleta" : "at-least-once";

/* --------------------------------------------------------------------------
   Bytes: TFTP, struct de Python y Protocol Buffers. Cada campo = {name, bytes, why}
   -------------------------------------------------------------------------- */

const utf8 = (s) => [...new TextEncoder().encode(s)];
export const be16 = (v) => [(v >> 8) & 255, v & 255];

export function tftp(kind, a, b) {
  const op = { RRQ: 1, WRQ: 2, DATA: 3, ACK: 4, ERROR: 5 }[kind];
  const out = [{ name: "Opcode", bytes: be16(op), why: `${op} = ${kind}, 2 bytes en orden de red` }];
  if (op < 3) out.push({ name: "Filename", bytes: utf8(a), why: "texto ASCII" }, { name: "0", bytes: [0], why: "fin de la cadena" }, { name: "Mode", bytes: utf8(b), why: "octet o netascii" }, { name: "0", bytes: [0], why: "fin de la cadena" });
  else if (op === 3) out.push({ name: "Block #", bytes: be16(+a), why: "número de bloque, empieza en 1" }, { name: "Data", bytes: utf8(b), why: "0 a 512 bytes; menos de 512 = último bloque" });
  else if (op === 4) out.push({ name: "Block #", bytes: be16(+a), why: "bloque que se confirma (0 si responde a un WRQ)" });
  else out.push({ name: "ErrorCode", bytes: be16(+a), why: "código de error" }, { name: "ErrMsg", bytes: utf8(b), why: "texto para la persona" }, { name: "0", bytes: [0], why: "fin de la cadena" });
  return out;
}

const SIZES = { b: 1, B: 1, h: 2, H: 2, i: 4, I: 4, q: 8, Q: 8, f: 4, d: 8 };
export function pack(order, items) {
  const little = order === "<";
  return items.map(([code, value]) => {
    if (code === "s") return { name: `${utf8(value).length}s`, bytes: utf8(value), why: "cadena: no le afecta el orden de bytes" };
    const size = SIZES[code];
    const view = new DataView(new ArrayBuffer(size));
    if (code === "f") view.setFloat32(0, +value, little);
    else if (code === "d") view.setFloat64(0, +value, little);
    else if (size === 8) view.setBigInt64(0, BigInt(Math.trunc(+value)), little);
    else if (size === 4) view.setUint32(0, +value >>> 0, little);
    else if (size === 2) view.setUint16(0, +value & 0xffff, little);
    else view.setUint8(0, +value & 255);
    return { name: code, bytes: [...new Uint8Array(view.buffer)], why: `${size} byte${size > 1 ? "s" : ""}${size > 1 ? (little ? ", el menos significativo primero" : ", el más significativo primero") : ""}` };
  });
}

export function varint(value) {
  let v = BigInt(value);
  const out = [];
  do { const low = Number(v & 127n); v >>= 7n; out.push(v ? low | 128 : low); } while (v);
  return out;
}
export function protobufPerson(name, number, interests) {
  const out = [];
  const text = (field, label, value) => {
    const data = utf8(value);
    out.push({ name: `campo ${field}`, bytes: [(field << 3) | 2], why: `(${field} << 3) | 2: campo ${field}, tipo «con longitud»` }, { name: "longitud", bytes: varint(data.length), why: `${data.length} bytes` }, { name: label, bytes: data, why: "UTF-8" });
  };
  if (name) text(1, "user_name", name);
  if (+number) out.push({ name: "campo 2", bytes: [(2 << 3) | 0], why: "(2 << 3) | 0: campo 2, tipo varint" }, { name: "favourite_number", bytes: varint(number), why: "varint: 7 bits por byte, el bit alto dice si sigue" });
  interests.filter(Boolean).forEach((i) => text(3, "interests", i));
  return out;
}
export const hex = (b) => b.toString(16).padStart(2, "0");
export const size = (fields) => fields.reduce((s, f) => s + f.bytes.length, 0);

/* --------------------------------------------------------------------------
   Publicación/suscripción y exchanges de RabbitMQ
   -------------------------------------------------------------------------- */

export function topicMatch(pattern, key) {
  const p = pattern.split(".");
  const k = key.split(".");
  const go = (i, j) => {
    if (i === p.length) return j === k.length;
    if (p[i] === "#") return go(i + 1, j) || (j < k.length && go(i, j + 1));
    return j < k.length && (p[i] === "*" || p[i] === k[j]) && go(i + 1, j + 1);
  };
  return go(0, 0);
}
export const routed = (kind, pattern, key) => (kind === "fanout" ? true : kind === "direct" ? pattern === key : topicMatch(pattern, key));

/* --------------------------------------------------------------------------
   Proxies de Ice en texto
   -------------------------------------------------------------------------- */

export function parseProxy(text) {
  const src = text.trim();
  if (!src) return { error: "Escribe un proxy." };
  const [head, ...eps] = src.split(":");
  const m = head.trim().match(/^("[^"]+"|[^\s@]+)((?:\s+-[a-zA-Z](?:\s+[\d.]+)?)*)\s*(?:@\s*(\S+))?$/);
  if (!m) return { error: "No se entiende: el formato es identidad [opciones] [@adaptador] [:endpoint…]." };
  const id = m[1].replaceAll('"', "");
  if (m[3] && eps.length) return { error: "Un proxy lleva @adaptador o endpoints, pero no las dos cosas." };
  const slash = id.lastIndexOf("/");
  const flags = [...m[2].matchAll(/-([a-zA-Z])(?:\s+([\d.]+))?/g)].map((f) => [f[1], f[2] || ""]);
  const endpoints = [];
  for (const ep of eps) {
    const words = ep.trim().split(/\s+/);
    const proto = words.shift();
    if (!/^(tcp|udp|ssl|ws|wss|default)$/.test(proto)) return { error: `«${proto || "(vacío)"}» no es un protocolo de endpoint válido.` };
    const e = { proto };
    for (let i = 0; i < words.length; i++) {
      if (words[i] === "-h") e.host = words[++i];
      else if (words[i] === "-p") e.port = words[++i];
      else if (words[i] === "-t") e.timeout = words[++i];
      else if (words[i] === "-z") e.compress = true;
      else return { error: `Opción de endpoint desconocida: ${words[i]}` };
    }
    endpoints.push(e);
  }
  return {
    category: slash > 0 ? id.slice(0, slash) : "",
    name: slash > 0 ? id.slice(slash + 1) : id,
    flags, adapter: m[3] || "", endpoints,
    kind: endpoints.length ? "directo" : m[3] ? "indirecto" : "bien conocido",
  };
}

/* --------------------------------------------------------------------------
   Qué excepción llega al cliente
   -------------------------------------------------------------------------- */

export function arrives({ kind, name, declared }) {
  if (kind === "user") return declared ? name : "UnknownUserException";
  if (kind === "local") return ["ObjectNotExistException", "OperationNotExistException", "FacetNotExistException"].includes(name) ? name : "UnknownLocalException";
  return "UnknownException";
}

/* --------------------------------------------------------------------------
   Modelos del render de los ejercicios 1 y 2 para el entrenador de trazas
   -------------------------------------------------------------------------- */

const TITLES = { A: "A", B: "B", C: "C" };
export function renderE1() {
  const s = { state: "STOPPED", track: null, history: [], repeat: false, pipeline: false };
  const change = (t) => {
    const saved = s.state;
    if (saved !== "STOPPED") { s.state = "STOPPED"; s.pipeline = false; }
    s.track = t;
    if (saved === "PLAYING") { s.state = "PLAYING"; s.pipeline = true; }
    else if (saved === "PAUSED") s.state = "PAUSED";
  };
  const ops = {
    load(t) { const same = s.track === t; change(t); if (!same) s.history.push(t); },
    play() {
      if (!s.track) return "TrackError";
      if (s.state === "PLAYING") return "PlayerError";
      s.state = "PLAYING"; s.pipeline = true;
    },
    pause() { if (s.state === "STOPPED") return "PlayerError"; s.state = "PAUSED"; },
    stop() { s.state = "STOPPED"; s.pipeline = false; },
    previous() { if (s.history.length < 2) return; change(s.history.at(-2)); s.history.pop(); },
    repeatOn() { s.repeat = true; },
    repeatOff() { s.repeat = false; },
    finish() { if (s.state !== "PLAYING") return; if (!s.repeat) { s.state = "STOPPED"; s.pipeline = false; } },
  };
  return { s, run: (op) => (op.startsWith("load") ? ops.load(TITLES[op.slice(4)]) : ops[op]()) || "ok" };
}

export function renderE2(lists) {
  const s = { track: null, list: null, index: 0, repeat: false, playing: false };
  const next = () => (s.list === null ? null : s.index + 1 < lists[s.list].length ? s.index + 1 : s.repeat ? 0 : null);
  const go = (l, i) => { s.list = l; s.index = i; s.track = lists[l][i]; };
  const ops = {
    play() { if (!s.track) return "TrackError"; if (s.playing) return "PlayerError"; s.playing = true; },
    stop() { s.playing = false; },
    next() { const i = next(); if (i !== null) go(s.list, i); },
    previous() { if (s.list !== null && s.index > 0) go(s.list, s.index - 1); },
    repeatOn() { s.repeat = true; },
    repeatOff() { s.repeat = false; },
    finish() { if (!s.playing) return; const i = next(); if (i === null) s.playing = false; else go(s.list, i); },
  };
  return {
    s,
    run(op) {
      if (op.startsWith("loadP")) { go(op.slice(4), 0); return "ok"; }
      if (op.startsWith("load")) { s.track = op.slice(4); s.list = null; return "ok"; }
      return ops[op]() || "ok";
    },
  };
}

/* --------------------------------------------------------------------------
   Lease del ejercicio 4
   -------------------------------------------------------------------------- */

export const reaperPeriod = (timeout) => Math.max(0.05, Math.min(timeout / 4, 5));
// El render renueva cada `renew` s desde 0 y muere en `dies` (null = nunca). Mientras suena, get_chunk renueva.
export function lease({ timeout, renew, dies = null, playUntil = 0, horizon }) {
  const beats = [];
  for (let t = renew; t <= horizon; t += renew) if (dies === null || t < dies) beats.push(t);
  let last = 0;
  let expires = null;
  const alive = (t) => (dies === null ? t : Math.min(t, dies));
  const playEnd = alive(playUntil);
  last = Math.max(last, playEnd);
  for (const b of beats) {
    if (b <= last) continue;
    if (b - last > timeout) break;
    last = b;
  }
  if (last + timeout < horizon) expires = last + timeout;
  const period = reaperPeriod(timeout);
  const reaped = expires === null ? null : (Math.floor(expires / period + 1e-9) + 1) * period;
  return { beats: beats.filter((b) => expires === null || b <= expires), late: expires === null ? null : beats.find((b) => b > expires) ?? null, last, expires, reaped, period };
}

/* --------------------------------------------------------------------------
   Grupo de réplica de IceGrid
   -------------------------------------------------------------------------- */

export function locator({ policy, nReplicas, replicas, turn = 0 }) {
  const up = replicas.filter((r) => r.up);
  let order = up;
  if (policy === "ordered") order = [...up].sort((a, b) => a.priority - b.priority);
  else if (policy === "random") order = shuffle(up);
  else if (policy === "adaptive") order = [...up].sort((a, b) => a.load - b.load);
  else if (up.length) order = up.map((_, i) => up[(i + turn) % up.length]);
  return nReplicas === 0 ? order : order.slice(0, nReplicas);
}
