/* Comprueba los algoritmos de la pestaña Estudio contra los ejemplos de los apuntes y
 * contra los modelos del simulador:  node tools/estudio_prueba.mjs */
import assert from "node:assert/strict";
import * as L from "../app/js/estudio/logica.js";
const t = (name, fn) => { fn(); console.log("ok ", name); };

t("relojes: ejemplo de los apuntes (concurrencia (2,3,0) y (1,4,2))", () => {
  assert.equal(L.relation([2, 3, 0], [1, 4, 2]), "||");
  assert.equal(L.relation([1, 0, 0], [2, 1, 0]), "->");
});
t("relojes: V(e)<V(e') equivale a que haya camino", () => {
  for (let k = 0; k < 300; k++) {
    const d = L.randomDiagram(3, 4, 4);
    const c = L.clocks(3, d.events, d.messages);
    const next = new Map(d.events.map((e) => [e.id, []]));
    d.messages.forEach(([a, b]) => next.get(a).push(b));
    d.events.forEach((a) => { const f = d.events.filter((b) => b.p === a.p && b.x > a.x).sort((x, y) => x.x - y.x)[0]; if (f) next.get(a.id).push(f.id); });
    const reach = (a) => { const s = new Set(); const st = [a]; while (st.length) for (const n of next.get(st.pop())) if (!s.has(n)) { s.add(n); st.push(n); } return s; };
    for (const a of d.events) { const r = reach(a.id); for (const b of d.events) if (a !== b) {
      assert.equal(r.has(b.id), L.relation(c.get(a.id).V, c.get(b.id).V) === "->");
      if (r.has(b.id)) assert.ok(c.get(a.id).L < c.get(b.id).L);
    } }
    // Corte consistente (mensajes) equivale a la condición CGS
    const cut = [0, 1, 2].map(() => L.rnd(5));
    const bad = L.cutProblems(cut, d.events, d.messages, c).bad.length;
    const last = cut.map((n, p) => (n ? c.get(d.events.filter((e) => e.p === p).sort((x, y) => x.x - y.x)[n - 1].id).V : [0, 0, 0]));
    assert.equal(!bad, last.every((Vj) => Vj.every((v, i) => last[i][i] >= v)));
  }
});
t("retículo: 2 procesos independientes de 2 eventos = 9 estados, 6 linealizaciones", () => {
  const ev = [0, 1, 2, 3].map((id) => ({ id, p: id >> 1, x: id }));
  const l = L.lattice(2, ev, [], L.clocks(2, ev, []));
  assert.equal(l.levels.flat().length, 9);
  assert.equal(l.runs, 6);
});
t("Cristian y Berkeley (3:00, 3:25, 2:50 → +5, −20, +15)", () => {
  assert.deepEqual(L.berkeley([180, 205, 170]).fixes, [5, -20, 15]);
  assert.equal(L.berkeley([180, 205, 170]).final, 185);
  assert.deepEqual(L.cristian({ tc1: 100, ts: 150, tc2: 120 }), { rtt: 20, time: 160, precision: 10, offset: 40 });
});
t("anillo: peor caso 3n−1 y ejemplo P1→P4", () => {
  for (let n = 3; n < 9; n++) {
    const ring = Array.from({ length: n }, (_, i) => i + 1);
    const r = L.ringElection(ring, 0); // arranca el vecino posterior al mayor
    assert.equal(r.total, 3 * n - 1); assert.equal(r.leader, n);
    assert.equal(L.ringElection(ring, n - 1).total, 2 * n);
    for (let k = 0; k < 20; k++) { const x = L.ringElection(L.shuffle(ring), L.rnd(n)); assert.equal(x.leader, n); assert.ok(x.total <= 3 * n - 1); }
  }
});
t("bully: ejemplo 0–7 y mejor caso n−2", () => {
  const e = L.bullyElection(8, new Set([1, 2, 3, 4, 5, 6, 7]), 5);
  assert.equal(e.leader, 7);
  const best = L.bullyElection(6, new Set([1, 2, 3, 4, 5]), 5);
  assert.equal(best.steps.filter((s) => s.type === "coordinator").length, 4);
});
t("exclusión mutua: safety, vivacidad y mensajes por entrada", () => {
  const sets9 = [[1,2,3,4,7],[2,1,3,5,8],[3,1,2,6,9],[4,5,6,1,7],[5,4,6,2,8],[6,4,5,3,9],[7,4,1,8,9],[8,7,9,5,2],[9,7,8,6,3]].map((s) => s.map((x) => x - 1));
  const solo = (kind, n, sets) => { const w = L.mutexWorld(kind, n, sets); w.request(1); while (w.state[1] !== "HELD") w.deliver(w.net[0].id); const enter = w.sent; w.release(1); while (w.net.length) w.deliver(w.net[0].id); return [enter, w.sent - enter]; };
  assert.deepEqual(solo("central", 4), [2, 1]);
  assert.deepEqual(solo("ricart", 5), [8, 0]);
  assert.deepEqual(solo("maekawa", 9, sets9), [10, 5]);
  for (const kind of ["central", "ricart", "ring"]) for (let k = 0; k < 200; k++) {
    const w = L.mutexWorld(kind, 4); let entries = 0; const want = [0, 1, 2, 3];
    for (let i = 0; i < 4000 && entries < 4; i++) {
      if (want.length && L.rnd(3) === 0) w.request(want.pop());
      else if (w.net.length) w.deliver(w.net[L.rnd(w.net.length)].id);
      assert.ok(w.state.filter((s) => s === "HELD").length <= 1);
      const h = w.state.indexOf("HELD"); if (h >= 0 && L.rnd(2)) { w.release(h); entries++; }
    }
    assert.equal(entries, 4, kind);
  }
  const d = L.mutexWorld("maekawa", 3, [[0, 1], [1, 2], [2, 0]]);
  [0, 1, 2].forEach((p) => d.request(p));
  for (const [f, to] of [[0, 0], [1, 1], [2, 2]]) d.deliver(d.net.find((m) => m.from === f && m.to === to && m.type === "request").id);
  while (d.net.length) d.deliver(d.net[0].id);
  assert.ok(d.deadlock());
});
t("snapshot: siempre conserva el dinero", () => {
  for (let k = 0; k < 500; k++) {
    const w = L.snapshotWorld([100, 50, 80]); let started = false;
    for (let i = 0; i < 400 && !w.done(); i++) {
      const a = L.rnd(3);
      if (!started && L.rnd(10) === 0) started = w.start(a);
      else if (L.rnd(2)) w.transfer(a, (a + 1 + L.rnd(2)) % 3, 10);
      else w.deliver(L.pick(Object.keys(w.chan)));
    }
    assert.ok(w.done()); assert.equal(w.total(), 230); assert.equal(w.markers, 6);
  }
});
t("bizantinos: 4 con 1 traidor siempre llegan; 3 con 1 no siempre", () => {
  const V = ["A", "R", "W"]; let fail3 = 0;
  for (let k = 0; k < 2000; k++) {
    const o4 = [0, 0, 0, 0].map(() => L.pick(V)); const r = L.byzantine(o4, L.rnd(4), L.rnd(9));
    assert.ok(r.agree && r.integrity);
    const r3 = L.byzantine([0, 0, 0].map(() => L.pick(V)), L.rnd(3), L.rnd(9)); if (!r3.agree || !r3.integrity) fail3++;
  }
  assert.ok(fail3 > 0);
});
const W = (x, v, t) => ({ op: "W", x, v, t }), R = (x, v, t) => ({ op: "R", x, v, t });
t("consistencia: jerarquía fuerte ⊂ secuencial ⊂ causal ⊂ FIFO y casos de los apuntes", () => {
  const c = (h) => { const r = L.consistency(h); return [r.strong, r.sequential, r.causal, r.fifo].map(Number).join(""); };
  assert.equal(c([[W("x", "a", 1)], [R("x", "a", 2)]]), "1111");
  assert.equal(c([[W("x", "a", 1)], [R("x", null, 2), R("x", "a", 3)]]), "0111");
  assert.equal(c([[W("x", "a", 1)], [W("x", "b", 1)], [R("x", "a", 2), R("x", "b", 3)], [R("x", "b", 2), R("x", "a", 3)]]), "0011");
  assert.equal(c([[W("x", "a", 1)], [R("x", "a", 2), W("x", "b", 3)], [R("x", "b", 4), R("x", "a", 5)], [R("x", "a", 4), R("x", "b", 5)]]), "0001");
  assert.equal(c([[W("x", "a", 1), W("x", "b", 2)], [R("x", "b", 3), R("x", "a", 4)]]), "0000");
  for (let k = 0; k < 1500; k++) {
    let v = 0, time = 1; const h = [[], [], []]; const vals = [null];
    for (let i = 0; i < 6; i++) { const p = L.rnd(3); if (L.rnd(2)) { h[p].push(W("x", "abcdef"[v], time++)); vals.push("abcdef"[v++]); } else h[p].push(R("x", L.pick(vals), time++)); }
    const r = L.consistency(h);
    assert.ok((!r.strong || r.sequential) && (!r.sequential || r.causal) && (!r.causal || r.fifo));
  }
});
t("multicast: causal implica FIFO; total no implica ninguno", () => {
  const m = [{ id: "a", p: 0, after: [] }, { id: "b", p: 0, after: [] }, { id: "c", p: 1, after: ["a"] }];
  const f = (d) => { const r = L.multicastOrder(m, d); return [r.fifo, r.causal, r.total].map(Number).join(""); };
  assert.equal(f([["a", "b", "c"], ["a", "c", "b"], ["a", "b", "c"]]), "110");
  assert.equal(f([["b", "a", "c"], ["b", "a", "c"], ["b", "a", "c"]]), "001");
  assert.equal(f([["a", "b", "c"], ["c", "a", "b"], ["a", "b", "c"]]), "100");
});
t("quórum: los tres casos de la diapositiva", () => {
  assert.ok(L.quorum(12, 3, 10).strong); assert.ok(!L.quorum(12, 7, 6).ww); assert.ok(L.quorum(12, 1, 12).strong);
});
t("semántica de invocación", () => {
  const all = { retry: true, filter: true, history: true };
  assert.equal(L.rpc({ retry: true }, ["rep", "ok"]).runs, 2);
  assert.deepEqual([L.rpc(all, ["rep", "ok"]).runs, L.rpc(all, ["rep", "ok"]).reply], [1, true]);
  assert.equal(L.rpc({}, ["req"]).runs, 0);
  assert.equal(L.semantics(all), "at-most-once");
});
t("bytes: capturas de las diapositivas", () => {
  const flat = (f) => f.flatMap((x) => x.bytes).map(L.hex).join("");
  assert.equal(flat(L.pack("!", [["H", 8], ["B", 2], ["f", 16.3], ["B", 3], ["s", "bar"]])), "0008024182666603626172");
  assert.equal(flat(L.protobufPerson("Martin", 1337, ["daydreaming", "hacking"])), "0a064d617274696e10b90a1a0b646179647265616d696e671a076861636b696e67");
  assert.equal(L.size(L.protobufPerson("Martin", 1337, ["daydreaming", "hacking"])), 33);
  assert.equal(flat(L.tftp("ACK", 0)), "00040000");
});
t("exchanges y proxies", () => {
  assert.ok(L.topicMatch("*.orange.*", "quick.orange.rabbit")); assert.ok(L.topicMatch("lazy.#", "lazy")); assert.ok(!L.topicMatch("lazy.*", "lazy.a.b"));
  assert.equal(L.parseProxy("printer1 -t -e 1.1:tcp -h 192.168.8.120 -p 7070 -t 60000").kind, "directo");
  assert.equal(L.parseProxy("Spotifice/Locator:tcp -h 127.0.0.1 -p 4061").category, "Spotifice");
  assert.equal(L.parseProxy("provider1@provider1.Adapter").kind, "indirecto"); assert.equal(L.parseProxy("mediaProvider").kind, "bien conocido");
  assert.ok(L.parseProxy("a@b:tcp -p 1").error);
});
t("lease: ejemplos de los apuntes", () => {
  assert.deepEqual([300, 1, 0.1].map(L.reaperPeriod), [5, 0.25, 0.05]);
  assert.equal(L.lease({ timeout: 300, renew: 400, horizon: 1000 }).expires, 300);
  assert.equal(L.lease({ timeout: 300, renew: 60, horizon: 1000 }).expires, null);
  assert.equal(L.lease({ timeout: 300, renew: 60, dies: 100, horizon: 1000 }).expires, 360);
});
// Los modelos ligeros de los ejercicios 1 y 2 tienen que coincidir con los del simulador
const sim = async (id) => (await import(`../app/js/sim/${id}.js`)).default;
const e1 = await sim("e1"), e2 = await sim("e2");
const run = (w, by, id) => { const r = w.act(() => by[id].run(w)); return r.ok ? "ok" : r.exc; };
t("trazas del ejercicio 1 iguales a las del simulador (3000 secuencias)", () => {
  const by = Object.fromEntries(e1.actions.map((a) => [a.id, a])); const ops = ["loadA", "loadB", "loadC", "play", "pause", "stop", "previous", "repeatOn", "repeatOff", "finish"];
  for (let k = 0; k < 3000; k++) { const w = e1.world(); run(w, by, "bind"); const m = L.renderE1(); const seq = [];
    for (let i = 0; i < 9; i++) { let op = L.pick(ops); if (op === "finish" && m.s.state !== "PLAYING") op = "play"; seq.push(op); const a = m.run(op), b = run(w, by, op); const r = w.s.render;
      assert.equal(a, op === "finish" ? a : b, seq.join()); assert.deepEqual([m.s.state, m.s.track, m.s.history, m.s.repeat], [r.state, r.track, [...r.history], r.repeat], seq.join()); } }
});
t("trazas del ejercicio 2 iguales a las del simulador (3000 secuencias)", () => {
  const by = Object.fromEntries(e2.actions.map((a) => [a.id, a])); const w0 = e2.world(); run(w0, by, "bind"); const lists = {};
  for (const p of ["P1"]) { run(w0, by, "load" + p); lists[p] = [...w0.s.render.ids]; }
  console.log("     listas", JSON.stringify(lists)); const ops = ["loadP1", "loadP1", "loadA", "play", "stop", "next", "previous", "repeatOn", "repeatOff", "finish"];
  for (let k = 0; k < 3000; k++) { const w = e2.world(); run(w, by, "bind"); const m = L.renderE2(lists); const seq = [];
    for (let i = 0; i < 9; i++) { let op = L.pick(ops); if (op === "finish" && !m.s.playing) op = "next"; seq.push(op); const a = m.run(op), b = run(w, by, op); const r = w.s.render;
      if (op !== "finish") assert.equal(a, b, seq.join()); assert.deepEqual([m.s.track, m.s.list, m.s.playing], [r.track, r.playlist, w.s.player.pipeline !== null && w.s.player.pipeline !== undefined && w.s.player.pipeline !== false], seq.join()); if (m.s.list) assert.equal(m.s.index, r.index); } }
});
