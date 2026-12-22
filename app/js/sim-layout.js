/* Tamaños del simulador a gusto de cada uno: separadores entre paneles y tarjetas que se
 * mueven y se estiran con el ratón. Se guarda en localStorage.
 *
 * Mientras no se toca nada, manda la rejilla de CSS. Al mover la primera tarjeta de un
 * ejercicio se anota el sitio de todas y pasan a posición absoluta, en fracciones de la
 * escena: así las demás no se recolocan solas y el dibujo se adapta si cambia el hueco.
 */
const KEY = "examinador:v1:sim-layout";
const EDGE = 9; // píxeles del borde que sirven para estirar
const MIN = { w: 96, h: 44 };
const clamp = (v, min, max) => Math.max(min, Math.min(Math.max(min, max), v));

// Separadores: variable de CSS, lado hacia el que crece y límites
const SPLITS = {
  left: { axis: "x", dir: 1, min: 215, panel: ".sim-menu", label: "Ancho del menú" },
  right: { axis: "x", dir: -1, min: 220, panel: ".sim-side", label: "Ancho de mensajes y código" },
  caption: { axis: "y", dir: -1, min: 56, panel: ".sim-caption", label: "Alto de la explicación" },
  code: { axis: "y", dir: -1, min: 90, panel: ".sim-code", label: "Alto del código" },
};

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return { panels: saved?.panels || {}, cards: saved?.cards || {} };
  } catch {
    return { panels: {}, cards: {} };
  }
}

export const splitter = (id) =>
  `<div class="sim-split ${SPLITS[id].axis}" data-split="${id}" role="separator" tabindex="0" aria-orientation="${SPLITS[id].axis === "x" ? "vertical" : "horizontal"}" aria-label="${SPLITS[id].label}" title="Arrastra para cambiar el tamaño. Doble clic para volver al original"></div>`;

export function createLayout(root, exercise, onChange) {
  const data = read();
  const $ = (selector) => root.querySelector(selector);
  const grid = $(".sim-grid");
  const stage = $(".sim-stage");
  const holder = $(".sim-cards");
  const reset = $("#sim-reset");
  const wide = matchMedia("(min-width: 1100px) and (min-height: 620px)");
  const narrow = matchMedia("(max-width: 720px)"); // en el móvil las tarjetas van en dos columnas
  const listeners = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: listeners.signal });
  let drag = null;

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch { /* sin almacenamiento solo dura esta visita */ }
    reset.hidden = !Object.keys(data.panels).length && !data.cards[exercise];
  }

  /* ---- Paneles ---- */

  const sizeOf = (id) => {
    const r = $(SPLITS[id].panel).getBoundingClientRect();
    return SPLITS[id].axis === "x" ? r.width : r.height;
  };

  function limit(id, value) {
    const { min } = SPLITS[id];
    if (id === "left") return clamp(value, min, grid.clientWidth - sizeOf("right") - 320);
    if (id === "right") return clamp(value, min, grid.clientWidth - sizeOf("left") - 320);
    if (id === "caption") return clamp(value, min, $(".sim-center").clientHeight - 230);
    return clamp(value, min, $(".sim-side").clientHeight - 110);
  }

  function panels() {
    for (const id of Object.keys(SPLITS)) {
      const value = data.panels[id];
      if (value && wide.matches) grid.style.setProperty(`--${id}`, `${Math.round(limit(id, value))}px`);
      else grid.style.removeProperty(`--${id}`);
      grid.toggleAttribute(`data-${id}`, !!value);
    }
  }

  function setPanel(id, value) {
    data.panels[id] = Math.round(limit(id, value));
    panels();
    onChange();
  }

  /* ---- Tarjetas ---- */

  function place() {
    const spots = narrow.matches ? null : data.cards[exercise];
    holder.classList.toggle("free", !!spots);
    if (!spots) return;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    for (const card of holder.children) {
      const spot = spots[card.dataset.card];
      if (!spot) continue;
      const w = clamp(spot.w * W, MIN.w, W - 4);
      card.classList.toggle("sized", !!spot.sized);
      card.classList.toggle("top", spots.top === card.dataset.card);
      card.style.width = `${w}px`;
      card.style.height = spot.h ? `${clamp(spot.h * H, MIN.h, H - 4)}px` : "";
      card.style.left = `${clamp(spot.x * W, 2, W - w - 2)}px`;
      card.style.top = `${clamp(spot.y * H, 2, H - card.offsetHeight - 2)}px`;
    }
  }

  function freeze() {
    if (data.cards[exercise]) return;
    const base = stage.getBoundingClientRect();
    const spots = {};
    for (const card of holder.children) {
      const r = card.getBoundingClientRect();
      spots[card.dataset.card] = { x: (r.left - base.left) / base.width, y: (r.top - base.top) / base.height, w: r.width / base.width };
    }
    data.cards[exercise] = spots;
  }

  const edges = (card, event) => {
    const r = card.getBoundingClientRect();
    return {
      n: event.clientY - r.top < EDGE, s: r.bottom - event.clientY < EDGE,
      w: event.clientX - r.left < EDGE, e: r.right - event.clientX < EDGE,
    };
  };

  function cursor({ n, s, w, e }) {
    if ((n && w) || (s && e)) return "nwse-resize";
    if ((n && e) || (s && w)) return "nesw-resize";
    if (n || s) return "ns-resize";
    return w || e ? "ew-resize" : "grab";
  }

  function moveCard(event) {
    const { id, side, from } = drag;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return; // un clic no descoloca nada
      drag.moved = true;
      freeze();
      data.cards[exercise].top = id;
    }
    const spot = data.cards[exercise][id];
    const resize = side.n || side.s || side.w || side.e;
    if (!resize) {
      spot.x = clamp(from.x + dx, 2, W - from.w - 2) / W;
      spot.y = clamp(from.y + dy, 2, H - from.h - 2) / H;
    } else {
      spot.sized = true;
      if (side.e) spot.w = clamp(from.w + dx, MIN.w, W - from.x - 2) / W;
      if (side.w) {
        const w = clamp(from.w - dx, MIN.w, from.x + from.w - 2);
        spot.w = w / W;
        spot.x = (from.x + from.w - w) / W;
      }
      if (side.s) spot.h = clamp(from.h + dy, MIN.h, H - from.y - 2) / H;
      if (side.n) {
        const h = clamp(from.h - dy, MIN.h, from.y + from.h - 2);
        spot.h = h / H;
        spot.y = (from.y + from.h - h) / H;
      }
    }
    place();
    onChange();
  }

  /* ---- Ratón y teclado ---- */

  // Las tarjetas se vuelven a crear en cada paso, por eso se escucha en la escena
  on(stage, "pointermove", (event) => {
    if (drag || narrow.matches) return;
    const card = event.target.closest(".sim-card");
    if (card) card.style.cursor = cursor(edges(card, event));
  });

  on(root, "pointerdown", (event) => {
    if (event.button !== 0 || drag) return;
    const split = event.target.closest(".sim-split");
    const card = event.target.closest(".sim-card");
    if (split) {
      const id = split.dataset.split;
      drag = { pointer: event.pointerId, split: id, x: event.clientX, y: event.clientY, size: sizeOf(id) };
      split.classList.add("active");
    } else if (card && !narrow.matches) {
      const r = card.getBoundingClientRect();
      const base = stage.getBoundingClientRect();
      const side = edges(card, event);
      drag = { pointer: event.pointerId, id: card.dataset.card, side, x: event.clientX, y: event.clientY, from: { x: r.left - base.left - stage.clientLeft, y: r.top - base.top - stage.clientTop, w: r.width, h: r.height } };
    } else return;
    event.preventDefault();
    if (split) split.focus({ preventScroll: true });
    document.documentElement.style.cursor = split ? (SPLITS[drag.split].axis === "x" ? "col-resize" : "row-resize") : cursor(drag.side).replace("grab", "grabbing");
    root.classList.add("dragging");
  });

  on(window, "pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.split) return moveCard(event);
    const { axis, dir } = SPLITS[drag.split];
    const delta = axis === "x" ? event.clientX - drag.x : event.clientY - drag.y;
    if (delta || drag.moved) {
      drag.moved = true;
      setPanel(drag.split, drag.size + delta * dir);
    }
  });

  const drop = (event) => {
    if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointer)) return;
    const { moved } = drag;
    drag = null;
    root.classList.remove("dragging");
    root.querySelector(".sim-split.active")?.classList.remove("active");
    document.documentElement.style.cursor = "";
    if (moved) save();
  };
  on(window, "pointerup", drop);
  on(window, "pointercancel", drop);
  on(window, "blur", drop);

  on(root, "dblclick", (event) => {
    const split = event.target.closest(".sim-split");
    if (!split) return;
    delete data.panels[split.dataset.split];
    panels();
    save();
    onChange();
  });

  on(root, "keydown", (event) => {
    const split = event.target.closest?.(".sim-split");
    if (!split) return;
    const id = split.dataset.split;
    const { axis, dir } = SPLITS[id];
    const step = (axis === "x" ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 })[event.key];
    if (!step) return;
    event.preventDefault();
    setPanel(id, sizeOf(id) + step * dir * 16);
    save();
  });

  on(reset, "click", () => {
    data.panels = {};
    delete data.cards[exercise];
    for (const card of holder.children) {
      card.classList.remove("sized", "top");
      for (const p of ["width", "height", "left", "top"]) card.style[p] = "";
    }
    panels();
    place();
    save();
    onChange();
  });

  panels();
  reset.hidden = !Object.keys(data.panels).length && !data.cards[exercise];
  return {
    place,
    fit() {
      panels();
      place();
    },
    destroy() {
      listeners.abort();
      document.documentElement.style.cursor = "";
    },
  };
}
