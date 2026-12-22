import tiempo from "./tiempo.js";
import coordinacion from "./coordinacion.js";
import comunicacion from "./comunicacion.js";
import sistemas from "./sistemas.js";
import juegos from "./juegos.js";
import { btn, h, icon } from "../ui.js";
import { PAREJAS, PASOS } from "../contenido/codigo.js";
import { unitById } from "../temas.js";

export const ACTS = [...comunicacion, ...tiempo, ...coordinacion, ...sistemas, ...juegos];
export const actById = new Map(ACTS.map((a) => [a.id, a]));

// «mutex:ricart» → actividad y opción
export function resolve(ref) {
  const [id, opt] = ref.split(":");
  const act = actById.get(id);
  if (!act) return null;
  const title = id === "parejas" && PAREJAS[opt] ? PAREJAS[opt].title : id === "ordenar" && PASOS.some((p) => p.id === opt) ? PASOS.find((p) => p.id === opt).title : ["bugs", "huecos", "vf", "explicalo"].includes(id) && unitById.has(opt) ? `${act.title}: ${unitById.get(opt).name}` : act.title;
  return { act, opt, title };
}

/* Monta una actividad en root. Devuelve una función de limpieza. */
export function mount(root, ref, ctx) {
  const r = resolve(ref);
  if (!r) { root.append(h("p.es-empty", {}, "Esa actividad no existe.")); return () => {}; }
  const box = h(`div.es-act.es-act-${r.act.id}`);
  root.append(box);
  const clean = r.act.mount(box, ctx, r.opt);
  return () => { if (typeof clean === "function") clean(); };
}

/* Dentro de una lección, la actividad se abre a petición para no cargar la página. */
export function embed(ref, slot, ctx) {
  const r = resolve(ref);
  if (!r) return;
  const body = h("div", { hidden: true });
  let clean = null;
  const toggle = btn("Abrir", () => {
    const open = body.hidden;
    body.hidden = !open;
    toggle.textContent = open ? "Cerrar" : "Abrir";
    toggle.setAttribute("aria-expanded", String(open));
    if (open) { clean = mount(body, ref, ctx); ctx.onClean(clean); } else { clean?.(); body.replaceChildren(); }
  }, "primary", { "aria-expanded": "false" });
  slot.append(h("div.es-embed-h", {}, h("span.es-embed-i", { html: icon(r.act.icon) }), h("div", {}, h("strong", {}, r.title), h("small", {}, r.act.desc)), toggle), body);
}
