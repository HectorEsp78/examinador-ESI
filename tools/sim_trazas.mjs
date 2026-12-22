/* Ejecuta el simulador sin navegador.
 *   node tools/sim_trazas.mjs esperado e1   → resultado de cada caso y de cada combinación
 *   node tools/sim_trazas.mjs codigo        → referencias al código que usan los pasos
 */
const load = async (id) => (await import(new URL(`../app/js/sim/${id}.js`, import.meta.url))).default;
const [mode, ...ids] = process.argv.slice(2);
const ALL = ["e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7"];

function sequences(ex) {
  const list = ex.cases.map((c) => ({ name: c.t, run: [...(c.pre || []), ...c.run] }));
  for (const s of ex.situations) for (const a of ex.actions) list.push({ name: `${s.id} × ${a.id}`, run: [...s.pre, a.id] });
  return list;
}

const out = {};
for (const id of ids.length ? ids : ALL) {
  const ex = await load(id);
  const by = Object.fromEntries(ex.actions.map((a) => [a.id, a]));
  const refs = new Map();
  const cards = new Set(ex.areas.join(" ").split(/\s+/));
  out[id] = sequences(ex).map(({ name, run }) => {
    const w = ex.world();
    const steps = run.map((action) => {
      if (!by[action]) throw new Error(`${id} «${name}»: no existe la acción ${action}`);
      const result = w.act(() => by[action].run(w));
      return { action, ...result, state: ex.summary(w.s) };
    });
    for (const step of w.steps) {
      for (const end of [step.from, step.to]) if (!cards.has(end)) throw new Error(`${id} «${name}»: ${end} no está en la pantalla`);
      if (!step.text) throw new Error(`${id} «${name}»: paso sin explicación (${step.label})`);
      if (step.code) refs.set(JSON.stringify(step.code), step.code);
    }
    for (const card of ex.cards(w.s)) if (!cards.has(card.id)) throw new Error(`${id}: tarjeta ${card.id} sin sitio`);
    return { name, steps };
  });
  if (mode === "codigo") out[id] = { files: ex.files, refs: [...refs.values()] };
}
process.stdout.write(JSON.stringify(out));
