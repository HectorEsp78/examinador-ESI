/* Pompa de jabón de la nota flotante.
 *
 * La superficie se dibuja con WebGL: interferencia de película fina (los colores cambian
 * con el grosor del jabón), borde por Fresnel y reflejos de una ventana. El movimiento es
 * una simulación de muelles: al desplazar la página, el aire arrastra la pompa, que se
 * estira, se retrasa y vuelve temblando a su sitio. Se puede arrastrar a cualquier parte
 * de la ventana, y recuerda dónde se ha dejado.
 */

const MARGIN = 1.16; // el lienzo sobra un 16 % para que el borde pueda ondular
const TONES = {
  empty: [0.55, 0.66, 0.85],
  going: [0.2, 0.42, 0.95],
  fail: [0.9, 0.2, 0.25],
  pass: [0.92, 0.55, 0.1],
  good: [0.1, 0.65, 0.35],
  top: [0.05, 0.62, 0.62],
};

const VERTEX = `
attribute vec2 a;
varying vec2 p;
void main() { p = a * ${MARGIN.toFixed(2)}; gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform float time, flow, wobble, px;
uniform vec3 tone;

float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 v) {
  vec2 i = floor(v), f = fract(v);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 v) {
  return noise(v) * 0.55 + noise(v * 2.1 + 7.3) * 0.3 + noise(v * 4.3 + 1.7) * 0.15;
}
// Ventana de cuatro cristales vista en el reflejo
float pane(vec2 q, vec2 size, float blur) {
  vec2 d = smoothstep(size + blur, size - blur, abs(q));
  vec2 bar = smoothstep(0.015, 0.015 + blur, abs(q));
  return d.x * d.y * mix(0.35, 1.0, bar.x * bar.y);
}

void main() {
  float ang = atan(p.y, p.x);
  float edge = 1.0 + wobble * (sin(ang * 2.0 + time * 2.3) * 0.5
    + sin(ang * 3.0 - time * 3.1) * 0.32 + sin(ang * 5.0 + time * 4.7) * 0.18);
  float d = length(p) / edge;
  float mask = smoothstep(1.0 + px, 1.0 - px, d);
  if (mask <= 0.0) { gl_FragColor = vec4(0.0); return; }

  vec2 n = p / edge;
  float z = sqrt(max(0.0, 1.0 - d * d));
  float fresnel = pow(1.0 - z, 2.0);

  // Grosor en nanómetros: el jabón escurre hacia abajo y forma remolinos
  vec2 bulge = n * (1.0 + 0.6 * (1.0 - z));
  vec2 warp = vec2(fbm(bulge * 0.9 + vec2(time * 0.11, flow)),
                   fbm(bulge * 0.9 + vec2(4.0, flow - time * 0.09)));
  float swirl = fbm(bulge * 0.8 + warp * 1.9 + vec2(0.0, flow * 1.4 + time * 0.05));
  float thick = 250.0 - n.y * 120.0 + swirl * 380.0;
  float cosT = sqrt(1.0 - (1.0 - z * z) / 1.77);
  vec3 phase = 3.14159 * 2.66 * thick * cosT / vec3(640.0, 540.0, 455.0);
  vec3 film = pow(sin(phase), vec3(2.0));
  film = mix(film, vec3(dot(film, vec3(0.34))) + 0.12, 0.22); // el jabón real es menos saturado
  film = mix(film, film * 0.75 + tone * 0.35, 0.25);

  float rim = smoothstep(0.86, 0.985, d);
  float a = 0.1 + 0.62 * fresnel + 0.16 * rim;
  vec3 col = mix(film, film * 0.7 + tone * 0.12, rim * 0.6);

  // Reflejos: ventana arriba a la izquierda y su imagen invertida abajo a la derecha
  vec2 q = n / (0.55 + 0.45 * z);
  float c = 0.7071;
  vec2 r = vec2(c * q.x + c * q.y, -c * q.x + c * q.y);
  float light = pane(r - vec2(0.0, 0.93), vec2(0.27, 0.15), 0.035) * 0.95;
  light += pane(r + vec2(0.0, 1.0), vec2(0.17, 0.08), 0.05) * 0.6;
  light += smoothstep(0.075, 0.0, length(n - vec2(0.45, 0.63))) * 0.9;
  // Arcos de luz pegados al borde
  float arc = smoothstep(0.9, 0.945, d) * smoothstep(0.99, 0.95, d);
  light += arc * smoothstep(0.35, 1.0, dot(normalize(p + 1e-4), vec2(-0.6, 0.8))) * 0.75;
  light += arc * smoothstep(0.6, 1.0, dot(normalize(p + 1e-4), vec2(0.6, -0.8))) * 0.6;
  light = clamp(light, 0.0, 1.0);

  col = mix(col, vec3(1.0), light);
  a = clamp(max(a, light), 0.0, 1.0) * mask;
  gl_FragColor = vec4(col * a, a);
}`;

function createSurface(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = Object.fromEntries(
    ["time", "flow", "wobble", "px", "tone"].map((n) => [n, gl.getUniformLocation(program, n)])
  );
  return {
    draw({ time, flow, wobble, tone }) {
      const size = Math.round(canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1));
      if (!size) return;
      if (canvas.width !== size) {
        canvas.width = size;
        canvas.height = size;
        gl.viewport(0, 0, size, size);
      }
      gl.uniform1f(uniform.time, time);
      gl.uniform1f(uniform.flow, flow);
      gl.uniform1f(uniform.wobble, wobble);
      gl.uniform1f(uniform.px, (2 * MARGIN) / size);
      gl.uniform3fv(uniform.tone, tone);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const random = (min, max) => min + Math.random() * (max - min);

const PLACE_KEY = "examinador:v1:bubble"; // {x, y}: fracción del hueco libre de la ventana
const EDGE = 8;
const DRAG_START = 5; // px: menos que eso es un clic, que abre el detalle

function savedPlace() {
  try {
    const { x, y } = JSON.parse(localStorage.getItem(PLACE_KEY));
    if (Number.isFinite(x) && Number.isFinite(y)) return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
  } catch {
    /* sin posición guardada: se queda en su sitio */
  }
  return null;
}

/* Arrastre con ratón, dedo o lápiz. onMove(dx, dy) recibe cada desplazamiento. */
function makeDraggable(root, orb, onMove) {
  const panel = root.querySelector(".note-panel");
  let spot = savedPlace();
  let grab = null;
  let dragged = false;

  const free = () => ({
    w: Math.max(1, document.documentElement.clientWidth - root.offsetWidth - EDGE * 2),
    h: Math.max(1, window.innerHeight - root.offsetHeight - EDGE * 2),
  });

  // El detalle se abre hacia el lado en el que cabe; si no cabe en ninguno, encima o debajo
  function placePanel() {
    if (panel.hidden) return;
    const box = root.getBoundingClientRect();
    const w = panel.offsetWidth;
    const h = panel.offsetHeight;
    const gap = 16;
    const maxX = document.documentElement.clientWidth - w - EDGE;
    const maxY = window.innerHeight - h - EDGE;
    let x = box.right + gap;
    let y = box.top + (box.height - h) / 2;
    if (x > maxX) x = box.left - gap - w;
    if (x < EDGE) {
      x = box.left + (box.width - w) / 2;
      y = box.bottom + gap > maxY ? box.top - gap - h : box.bottom + gap;
    }
    panel.style.left = `${clamp(x, EDGE, Math.max(EDGE, maxX)) - box.left}px`;
    panel.style.top = `${clamp(y, EDGE, Math.max(EDGE, maxY)) - box.top}px`;
  }

  function apply() {
    if (spot) {
      const { w, h } = free();
      root.style.left = `${EDGE + spot.x * w}px`;
      root.style.top = `${EDGE + spot.y * h}px`;
      root.classList.toggle("near-top", spot.y * h < 40);
    }
    placePanel();
  }

  orb.addEventListener("pointerdown", (event) => {
    dragged = false;
    if (event.button !== 0 || !event.isPrimary) return;
    // Captura inmediata: con un tirón rápido el ratón ya está fuera en el primer movimiento
    orb.setPointerCapture(event.pointerId);
    const box = root.getBoundingClientRect();
    grab = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: event.clientX - box.left,
      dy: event.clientY - box.top,
      x: event.clientX,
      y: event.clientY,
    };
  });
  orb.addEventListener("pointermove", (event) => {
    if (!grab || event.pointerId !== grab.id) return;
    if (!dragged) {
      if (Math.hypot(event.clientX - grab.startX, event.clientY - grab.startY) < DRAG_START) return;
      dragged = true;
      root.classList.add("dragging");
    }
    const { w, h } = free();
    spot = {
      x: clamp((event.clientX - grab.dx - EDGE) / w, 0, 1),
      y: clamp((event.clientY - grab.dy - EDGE) / h, 0, 1),
    };
    apply();
    onMove(event.clientX - grab.x, event.clientY - grab.y);
    grab.x = event.clientX;
    grab.y = event.clientY;
  });
  const release = (event) => {
    if (!grab || event.pointerId !== grab.id) return;
    grab = null;
    root.classList.remove("dragging");
    if (!dragged) return;
    try {
      localStorage.setItem(PLACE_KEY, JSON.stringify(spot));
    } catch {
      /* sin almacenamiento: vale para esta visita */
    }
  };
  orb.addEventListener("pointerup", release);
  orb.addEventListener("pointercancel", release);
  // Soltar tras arrastrar no debe abrir el detalle
  root.addEventListener(
    "click",
    (event) => {
      if (!dragged || event.detail === 0) return; // detail 0: teclado
      dragged = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true
  );
  orb.addEventListener("click", placePanel);

  const onResize = () => {
    if (root.isConnected) apply();
    else window.removeEventListener("resize", onResize);
  };
  window.addEventListener("resize", onResize);
  apply();
}

/* root: .note-bubble. Devuelve las reacciones que dispara el test. */
export function createBubble(root) {
  const orb = root.querySelector(".note-orb");
  const skin = root.querySelector(".note-skin");
  const shadow = root.querySelector(".note-shadow");
  const canvas = root.querySelector(".note-film");
  const surface = createSurface(canvas);
  root.classList.toggle("no-film", !surface);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tone = [...TONES.empty];
  let targetTone = TONES.empty;
  const paint = (time, flow, wobble) => surface?.draw({ time, flow, wobble, tone });

  if (still) {
    makeDraggable(root, orb, () => {});
    const setTone = (tier) => {
      tone.splice(0, 3, ...(TONES[tier] || TONES.empty));
      paint(3, 0, 0);
    };
    return { setTone, hit() {}, miss() {}, pop() {} };
  }

  const s = {
    x: 0, vx: 0, y: 0, vy: 0, // posición respecto a su sitio
    q: 0, vq: 0, // estiramiento: + alargada, − achatada
    g: 0.15, vg: 0, // tamaño (se infla al nacer)
    energy: 1, // temblor del borde
    flow: 0, vflow: 0, // remolinos del jabón
    popped: 0, // segundos que faltan para volver a inflarse
  };
  let time = random(0, 50);
  let last = performance.now();
  let lastScroll = window.scrollY;
  let travelled = 0;
  let nextIdle = random(2, 4);
  let skip = false;

  function step(dt) {
    s.vx += (-95 * s.x - 7 * s.vx) * dt;
    s.vy += (-95 * s.y - 7.5 * s.vy) * dt;
    s.x = clamp(s.x + s.vx * dt, root.style.left ? -45 : -12, 60);
    s.y = clamp(s.y + s.vy * dt, -120, 120);
    // El estiramiento sigue a la velocidad y rebota por su cuenta, como una gelatina
    const pull = clamp(Math.abs(s.vy) / 1500, 0, 0.3) - clamp(Math.abs(s.vx) / 2200, 0, 0.16);
    s.vq += (520 * (pull - s.q) - 8 * s.vq) * dt;
    s.q = clamp(s.q + s.vq * dt, -0.3, 0.36);
    if (s.popped > 0) {
      s.popped -= dt;
      if (s.popped <= 0) {
        s.g = 0.12;
        s.vg = 0;
        s.energy = 1;
        root.classList.remove("popped");
      }
    } else {
      s.vg += (130 * (1 - s.g) - 11 * s.vg) * dt;
      s.g += s.vg * dt;
    }
    s.energy *= Math.exp(-1.5 * dt);
    s.vflow *= Math.exp(-1.8 * dt);
    s.flow += s.vflow * dt;
  }

  function place() {
    // Deriva en reposo: la pompa nunca está del todo quieta
    const fx = Math.sin(time * 0.7) * 3 + Math.sin(time * 1.13) * 1.6;
    const fy = Math.sin(time * 0.9 + 1) * 4.5 + Math.sin(time * 1.7) * 1.4;
    const breath = Math.sin(time * 1.9) * 0.012;
    const stretch = 1 + s.q + breath;
    const tilt = clamp(s.vx / 30, -14, 14) + Math.sin(time * 0.6) * 2;
    orb.style.transform = `translate3d(${(s.x + fx).toFixed(2)}px, ${(s.y + fy).toFixed(2)}px, 0)`;
    skin.style.transform = `rotate(${tilt.toFixed(2)}deg) scale(${(s.g / Math.sqrt(stretch)).toFixed(4)}, ${(s.g * Math.sqrt(stretch)).toFixed(4)})`;
    // Cuanto más alta, más pequeña y tenue la sombra
    const height = clamp(-(s.y + fy) / 110, -0.2, 1);
    shadow.style.transform = `translateX(${(s.x + fx).toFixed(2)}px) scale(${(s.g * (1 - height * 0.45)).toFixed(3)})`;
    shadow.style.opacity = s.popped > 0 ? 0 : (0.85 - height * 0.55).toFixed(3);
  }

  function frame(now) {
    if (!root.isConnected) {
      window.removeEventListener("scroll", onScroll);
      surface?.free();
      return;
    }
    requestAnimationFrame(frame);
    // En reposo basta la mitad de fotogramas
    const calm = Math.abs(s.vy) + Math.abs(s.vx) + Math.abs(s.vq) * 50 < 3 && s.energy < 0.05;
    skip = calm && !skip;
    if (skip) return;
    const elapsed = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    time += elapsed;
    const parts = Math.max(1, Math.ceil(elapsed * 120));
    for (let i = 0; i < parts; i += 1) step(elapsed / parts);
    for (let i = 0; i < 3; i += 1) tone[i] += (targetTone[i] - tone[i]) * Math.min(1, elapsed * 4);
    nextIdle -= elapsed;
    if (nextIdle <= 0) {
      nextIdle = random(3.5, 7);
      if (s.popped <= 0) spawn(1);
    }
    place();
    paint(time, s.flow, 0.012 + 0.05 * s.energy);
  }

  // El contenido sube al bajar por la página, y la corriente se lleva la pompa con él.
  function onScroll() {
    const delta = clamp(window.scrollY - lastScroll, -400, 400);
    lastScroll = window.scrollY;
    if (!delta) return;
    s.vy = clamp(s.vy - delta * 4.2, -1000, 1000);
    s.vx += Math.sin(time * 5) * Math.abs(delta) * 0.7;
    s.vflow = clamp(s.vflow - delta * 0.012, -2.2, 2.2);
    s.energy = Math.min(1, s.energy + Math.abs(delta) / 500);
    travelled += Math.abs(delta);
    if (travelled > 260) {
      travelled = 0;
      spawn(2, delta > 0 ? -1 : 1);
    }
  }

  // Pompas pequeñas que se sueltan, suben haciendo eses y estallan
  function spawn(count, push = 0) {
    const room = 14 - root.querySelectorAll(".note-mini").length;
    const radius = orb.offsetWidth / 2;
    for (let i = 0; i < Math.min(count, room); i += 1) {
      const mini = document.createElement("span");
      mini.className = "note-mini";
      mini.setAttribute("aria-hidden", "true");
      const size = random(7, 20);
      const angle = random(0, Math.PI * 2);
      const x = Math.cos(angle) * radius * 0.85 + s.x;
      const y = Math.sin(angle) * radius * 0.85 + s.y;
      const rise = random(90, 190);
      const sway = random(8, 20) * (Math.random() < 0.5 ? -1 : 1);
      mini.style.cssText = `width:${size}px;height:${size}px;right:${radius - size / 2}px;bottom:${radius - size / 2}px`;
      root.append(mini);
      const at = (dx, dy, scale) => `translate(${x + dx}px, ${y + dy}px) scale(${scale})`;
      const kick = push * random(15, 45);
      mini.animate(
        [
          { transform: at(0, 0, 0.2), opacity: 0 },
          { transform: at(sway, kick - rise * 0.2, 1), opacity: 1, offset: 0.2 },
          { transform: at(-sway * 0.7, kick * 0.5 - rise * 0.55, 1.04), opacity: 1, offset: 0.55 },
          { transform: at(sway * 0.8, -rise, 1), opacity: 0.95, offset: 0.94 },
          { transform: at(sway * 0.8, -rise, 1.7), opacity: 0 },
        ],
        { duration: random(1700, 3200), easing: "ease-out", fill: "both" }
      ).onfinish = () => mini.remove();
    }
  }

  // Gotas de jabón al reventar
  function splash() {
    const radius = orb.offsetWidth / 2;
    for (let i = 0; i < 18; i += 1) {
      const drop = document.createElement("span");
      drop.className = "note-drop";
      drop.setAttribute("aria-hidden", "true");
      const size = random(3, 7);
      const angle = (i / 18) * Math.PI * 2 + random(-0.15, 0.15);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const far = radius + random(14, 50);
      drop.style.cssText = `width:${size}px;height:${size}px;right:${radius - size / 2}px;bottom:${radius - size / 2}px`;
      root.append(drop);
      const at = (dist, fall, scale) =>
        `translate(${s.x + dx * dist}px, ${s.y + dy * dist + fall}px) scale(${scale})`;
      drop.animate(
        [
          { transform: at(radius * 0.9, 0, 1), opacity: 1 },
          { transform: at(far, 8, 0.8), opacity: 0.9, offset: 0.45 },
          { transform: at(far + 6, 46, 0.2), opacity: 0 },
        ],
        { duration: random(480, 800), easing: "cubic-bezier(0.15, 0.7, 0.4, 1)", fill: "both" }
      ).onfinish = () => drop.remove();
    }
  }

  // Al tocarla con el puntero, se hunde y se aparta
  orb.addEventListener("pointerenter", (event) => {
    if (root.classList.contains("dragging")) return;
    const box = orb.getBoundingClientRect();
    s.vx += clamp((box.left + box.width / 2 - event.clientX) * 3, -160, 160);
    s.vy += clamp((box.top + box.height / 2 - event.clientY) * 3, -160, 160);
    s.vq -= 2.5;
    s.energy = Math.min(1, s.energy + 0.5);
  });
  orb.addEventListener("pointerdown", () => {
    s.vq -= 6;
    s.energy = 1;
  });
  // Al arrastrarla se queda un poco atrás, se estira y deja burbujitas por el camino
  makeDraggable(root, orb, (dx, dy) => {
    s.vx = clamp(s.vx - dx * 7, -650, 650);
    s.vy = clamp(s.vy - dy * 7, -650, 650);
    s.vflow = clamp(s.vflow - dy * 0.012, -2.2, 2.2);
    s.energy = Math.min(1, s.energy + Math.hypot(dx, dy) / 300);
    travelled += Math.hypot(dx, dy);
    if (travelled > 220) {
      travelled = 0;
      spawn(1);
    }
  });
  window.addEventListener("scroll", onScroll, { passive: true });

  place();
  requestAnimationFrame(frame);

  return {
    setTone(tier) {
      targetTone = TONES[tier] || TONES.empty;
    },
    hit() {
      s.vy -= 420;
      s.vg += 3.2;
      s.energy = 1;
      s.vflow += 1.2;
      spawn(7);
    },
    miss() {
      s.vx += 620;
      s.vq -= 5;
      s.energy = 1;
    },
    pop() {
      root.classList.add("popped");
      s.popped = 0.42;
      splash();
    },
  };
}
