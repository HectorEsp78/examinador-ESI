/* Los 21 temas de la asignatura: a qué bloque y parcial pertenecen y qué recursos tienen. */

export const BLOCKS = {
  teoria: { name: "Teoría", color: "#8b1e3f" },
  lab: { name: "Laboratorio", color: "#0f766e" },
  icegrid: { name: "IceGrid", color: "#1d4ed8" },
};

// [id, bloque, parcial, título corto, icono, actividades, test, simulador]
const RAW = [
  ["t1", "teoria", 1, "Qué es un SD", "globe", ["parejas:transparencias", "ordenar:tcp"]],
  ["t2", "teoria", 1, "Protocolos", "binary", ["bytes", "parejas:tftp", "ordenar:tftp"]],
  ["t3", "teoria", 1, "Invocación remota", "swap", ["semantica", "viajes", "ordenar:rpc"]],
  ["t4", "teoria", 1, "Comunicación indirecta", "broadcast", ["eventos", "parejas:suscripcion"]],
  ["t5", "teoria", 2, "El tiempo", "clock", ["relojes", "fisico"]],
  ["t6", "teoria", 2, "Estados globales", "camera", ["cortes", "snapshot", "reticulo"]],
  ["t7", "teoria", 2, "Exclusión mutua", "lock", ["mutex", "parejas:mutex", "ordenar:ricart"]],
  ["t8", "teoria", 2, "Elecciones", "crown", ["eleccion", "ordenar:bully"]],
  ["t9", "teoria", 2, "Grupos y consenso", "people", ["multicast", "bizantinos"]],
  ["t10", "teoria", 2, "Replicación", "copies", ["consistencia", "quorum", "parejas:consistencia"]],
  ["l0", "lab", 1, "ZeroC Ice", "cube", ["proxies", "excepciones", "parejas:excepciones"], "lab-p1", "e0"],
  ["l1", "lab", 1, "Proyecto base", "disc", ["huecos:l1", "bugs:l1"], "lab-p1-e1", "e0"],
  ["l2", "lab", 1, "Ej. 1 · Histórico", "history", ["trazas:e1", "bugs:l2", "huecos:l2"], "lab-p1-e1", "e1"],
  ["l3", "lab", 1, "Ej. 2 · Playlists", "list", ["trazas:e2", "bugs:l3", "huecos:l3"], "lab-p1-e2", "e2"],
  ["l4", "lab", 2, "Ej. 3 · Sesiones", "key", ["ordenar:sesion", "bugs:l4", "huecos:l4"], "lab-p2-e3", "e3"],
  ["l5", "lab", 2, "Ej. 4 · Lease", "hourglass", ["lease", "bugs:l5", "huecos:l5"], "lab-p2-e4", "e4"],
  ["l6", "lab", 2, "Ej. 5 · Búsqueda", "search", ["ordenar:busqueda", "bugs:l6", "huecos:l6"], "lab-p2-e5", "e5"],
  ["l7", "lab", 2, "Ej. 6 · Directorio", "book", ["bugs:l7", "huecos:l7", "parejas:spotifice"], "lab-p2-e6", "e6"],
  ["g1", "icegrid", 2, "Registry y locator", "server", ["ordenar:locator", "proxies"], "problemas-icegrid", "e7"],
  ["g2", "icegrid", 2, "El descriptor", "xml", ["taller", "parejas:icegridadmin", "bugs:g2"], "problemas-icegrid", "e7"],
  ["g3", "icegrid", 2, "Ej. 7 · Réplicas", "balance", ["replicas", "parejas:balanceo", "bugs:g3"], "problemas-icegrid", "e7"],
];

export const UNITS = RAW.map(([id, block, parcial, name, icon, acts, test = null, sim = null], i) => ({
  id, block, parcial, name, icon, acts, test, sim, n: i + 1, code: id.toUpperCase(), color: BLOCKS[block].color,
}));
export const unitById = new Map(UNITS.map((u) => [u.id, u]));

/* Mundos de la aventura */
export const WORLDS = [
  { id: "puerto", name: "Puerto de los Mensajes", block: "teoria", parcial: 1, text: "Barcos que van y vienen: procesos que solo se conocen por lo que se envían.", units: ["t1", "t2", "t3", "t4"], boss: "El Kraken Asíncrono" },
  { id: "taller", name: "Taller Spotifice", block: "lab", parcial: 1, text: "Vinilos, cerrojos y un hilo que avisa tarde. Aquí se programa.", units: ["l0", "l1", "l2", "l3"], boss: "El DJ Interbloqueo" },
  { id: "observatorio", name: "Observatorio del Tiempo", block: "teoria", parcial: 2, text: "Sin reloj global, el orden se dibuja uniendo estrellas.", units: ["t5", "t6", "t7", "t8", "t9", "t10"], boss: "El General Traidor" },
  { id: "ciudad", name: "Ciudad de las Sesiones", block: "lab", parcial: 2, text: "Credenciales, alquileres y anuncios por megafonía.", units: ["l4", "l5", "l6", "l7"], boss: "La Sesión Fantasma" },
  { id: "glaciar", name: "Glaciar IceGrid", block: "icegrid", parcial: 2, text: "Nodos bajo el hielo, un registry que todo lo sabe y réplicas idénticas.", units: ["g1", "g2", "g3"], boss: "El Nodo Congelado" },
];
export const LEVELS = WORLDS.flatMap((w) => w.units.map((u) => ({ unit: u, world: w.id })));

const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* Junta lecciones y preguntas: cada pregunta de examen acaba en la sección que la explica. */
export function buildCatalog(lessons, { exams, labTests, apuntes, explanations, topics, skip }) {
  const units = new Map();
  for (const l of lessons.units) {
    const meta = unitById.get(l.id);
    units.set(l.id, { ...meta, title: l.title, lead: l.lead, questions: [], sections: l.sections.map((s) => ({ ...s, id: slug(s.t), title: s.t.replace(/`/g, ""), questions: [] })) });
  }
  const theory = [...units.values()].filter((u) => u.block === "teoria");
  const byTopic = { intro: "t1", "protocol-design": "t2", "remote-invocation": "t3", indirect: "t4" };

  for (const exam of exams) {
    for (const q of exam.questions) {
      const key = `${exam.id}::${q.id}`;
      const ex = explanations[key];
      const ref = apuntes[key] ? { deck: "apuntes", page: apuntes[key].page } : ex?.page ? { deck: ex.deck, page: ex.page } : null;
      let section = null;
      let unit = null;
      if (ref) {
        const hits = theory.flatMap((u) => u.sections.filter((s) => s.deck === ref.deck && s.p[0] <= ref.page && ref.page <= s.p[1]).map((s) => [u, s]));
        hits.sort((a, b) => (a[1].p[1] - a[1].p[0]) - (b[1].p[1] - b[1].p[0]));
        if (hits.length) [unit, section] = hits[0];
      } else if (byTopic[topics[key]?.topic]) unit = units.get(byTopic[topics[key].topic]);
      if (!unit) continue;
      const right = q.answer || [];
      const item = {
        key, src: "exam", exam: exam.id, year: exam.year, label: `${exam.codeLabel} · ${exam.year} · pregunta ${q.number}`,
        text: q.text, options: q.options.map((o) => ({ text: o.text, ok: right.includes(o.letter) })), fixed: true,
        why: ex?.text || "", ref, unit: unit.id, playable: !skip(q) && right.length > 0,
      };
      unit.questions.push(item);
      section?.questions.push(item);
    }
  }

  const heads = new Map();
  for (const u of units.values()) for (const s of u.sections) for (const h of s.heads || []) heads.set(h, [u, s]);
  const seen = new Set();
  for (const test of labTests) {
    for (const q of test.questions) {
      if (seen.has(q.id) || !heads.has(q.a?.t)) continue;
      seen.add(q.id);
      const [unit, section] = heads.get(q.a.t);
      const item = {
        key: q.id, src: "lab", label: test.title, text: q.q, options: q.o.map((text, i) => ({ text, ok: i === 0 })), fixed: false,
        why: q.e, ref: { deck: "lab", page: q.a.p }, code: q.c, unit: unit.id, playable: true,
      };
      unit.questions.push(item);
      section.questions.push(item);
    }
  }
  return units;
}

// Cuántos exámenes distintos preguntan por cada sección
export function radar(units) {
  const out = [];
  for (const u of units.values()) {
    if (u.block !== "teoria") continue;
    for (const s of u.sections) {
      const exams = new Set(s.questions.map((q) => q.exam));
      const years = [...new Set(s.questions.map((q) => q.year))].sort();
      if (s.questions.length) out.push({ unit: u, section: s, n: s.questions.length, exams: exams.size, years });
    }
  }
  return out.sort((a, b) => b.n - a.n);
}
