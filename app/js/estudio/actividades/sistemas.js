/* Laboratorio e IceGrid: trazas del render, lease, taller del descriptor y réplicas. */
import { lease, locator, pick, reaperPeriod, renderE1, renderE2, rnd, shuffle } from "../logica.js";
import { arrowDefs, btn, chips, esc, fly, h, icon, s, slider, trim, verdict } from "../ui.js";
import { challenge } from "../practica.js";

const LISTS = { P1: ["A", "B", "C"], P2: ["C", "D"] };
const OPS1 = { loadA: "load_track(A)", loadB: "load_track(B)", loadC: "load_track(C)", play: "play()", pause: "pause()", stop: "stop()", previous: "previous()", repeatOn: "set_repeat(True)", repeatOff: "set_repeat(False)", finish: "termina la pista" };
const OPS2 = { loadP1: "load_playlist(P1)", loadP2: "load_playlist(P2)", loadA: "load_track(A)", play: "play()", stop: "stop()", next: "next()", previous: "previous()", repeatOn: "set_repeat(True)", repeatOff: "set_repeat(False)", finish: "termina la pista" };

const trazas = {
  id: "trazas", title: "Entrenador de trazas", desc: "Encadena operaciones del render y predice en qué estado queda.", icon: "history", units: ["l2", "l3"],
  mount(root, ctx, opt = "e1") {
    let ex = opt; let m; const made = [];
    const deck = h("div.es-player"); const pad = h("div.es-row"); const log = h("ol.es-log.mono"); const box = h("div"); const zone = h("div");
    const make = () => (ex === "e1" ? renderE1() : renderE2(LISTS));
    const state = (x) => (ex === "e1" ? x.s.state : x.s.playing ? "PLAYING" : "STOPPED");
    function paint() {
      const st = m.s; const now = state(m);
      deck.replaceChildren(h("div.es-vinyl", { class: now.toLowerCase(), html: `<span>${st.track || "–"}</span>` }), h("div", {}, h("b.es-tag", { class: now.toLowerCase() }, now), h("p", {}, "Pista: ", h("strong", {}, st.track || "ninguna")), ex === "e1" ? h("p", {}, "Histórico: ", h("code", {}, `[${st.history.join(", ")}]`)) : h("p", {}, "Playlist: ", h("code", {}, st.list ? `${st.list} = [${LISTS[st.list].map((t, i) => (i === st.index ? `▸${t}` : t)).join(", ")}]` : "ninguna")), h("p", {}, "Repetición: ", h("strong", {}, st.repeat ? "sí" : "no"), ex === "e1" ? ` · pipeline: ${st.pipeline ? "sí" : "no"}` : "")));
      log.replaceChildren(...made.slice(-7).map(([o, r]) => h("li", { class: r === "ok" ? "" : "bad" }, o + (r === "ok" ? "" : ` → ${r}`))));
    }
    function fresh() {
      m = make(); made.length = 0;
      const ops = ex === "e1" ? OPS1 : OPS2;
      pad.replaceChildren(...Object.entries(ops).map(([k, t]) => btn(t, () => { made.push([t, m.run(k)]); paint(); }, "small code")), btn("Reiniciar", fresh, "small"));
      paint();
      zone.replaceChildren();
      reto();
    }
    function reto() {
      const kind = ex;
      challenge(zone, `trazas-${kind}`, () => {
        const ops = kind === "e1" ? OPS1 : OPS2; let seq; let x; let g = 0;
        const bag = kind === "e1" ? ["loadB", "loadC", "loadA", "pause", "previous", "previous", "play", "stop", "finish", "repeatOn"] : ["next", "next", "previous", "loadP2", "loadA", "stop", "play", "repeatOn", "finish", "finish"];
        do { seq = [kind === "e1" ? "loadA" : "loadP1", "play", ...Array.from({ length: 4 }, () => pick(bag))]; x = make(); } while (seq.map((o) => x.run(o)).some((r) => r !== "ok") && g++ < 200);
        x = kind === "e1" ? renderE1() : renderE2(LISTS); const steps = [];
        const show = (y) => (kind === "e1" ? `${y.s.state} con ${y.s.track}, histórico [${y.s.history.join(", ")}]` : `${y.s.playing ? "PLAYING" : "STOPPED"} con ${y.s.track}`);
        for (const o of seq) { x.run(o); steps.push(show(x)); }
        const right = show(x); const set = new Set([right]); let k = 0;
        while (set.size < 4 && k++ < 200) { const t = pick(["A", "B", "C"]); set.add(kind === "e1" ? `${pick(["PLAYING", "PAUSED", "STOPPED"])} con ${t}, histórico [${rnd(2) ? x.s.history.join(", ") : [...x.s.history.slice(0, -1), t].join(", ")}]` : `${pick(["PLAYING", "STOPPED"])} con ${t}`); }
        const pl = kind === "e2" ? " P1 = [A, B, C] y P2 = [C, D]." : "";
        return { q: `¿Cómo queda el render?${pl}`, view: h("ol.es-seq", {}, seq.map((o) => h("li", {}, ops[o]))), o: [...set], why: `Paso a paso: ${steps.map((t) => t.replace("histórico ", "")).join(" → ")}.` };
      }, { title: `Predice el final (ejercicio ${kind === "e1" ? 1 : 2})`, rounds: 5, points: 20 });
    }
    root.append(chips([["e1", "Ejercicio 1"], ["e2", "Ejercicio 2"]], ex, (v) => { ex = v; fresh(); }, "Ejercicio"), h("div.es-two", {}, deck, h("div", {}, h("h4", {}, "Operaciones hechas"), log)), pad, box, zone);
    fresh();
  },
};

const leaseAct = {
  id: "lease", title: "La sesión que caduca", desc: "Mata al render y descubre quién destruye la sesión y cuándo.", icon: "hourglass", units: ["l5"],
  mount(root) {
    let timeout = 20; let renew = 6; let dies = 40; let play = 0; let never = false; const H = 100;
    const stage = h("div.es-stage.paper"); const out = h("div"); const sl = h("div.es-sliders");
    function paint() {
      const r = lease({ timeout, renew, dies: never ? null : dies, playUntil: play, horizon: H });
      const x = (t) => 90 + (t / H) * 600;
      const svg = s("svg", { viewBox: "0 0 720 200", class: "es-dia", role: "img", "aria-label": "Línea de tiempo de la sesión" });
      const end = r.expires ?? H;
      for (let t = 0; t <= H; t += 10) svg.append(s("line", { x1: x(t), x2: x(t), y1: 26, y2: 172, class: "grid" }), s("text", { x: x(t), y: 190, class: "eclock" }, `${t}`));
      const lane = (y, name) => svg.append(s("text", { x: 6, y: y + 5, class: "pname sm" }, name), s("line", { x1: 86, x2: 700, y1: y, y2: y, class: "axis" }));
      lane(50, "Render"); lane(100, "Sesión"); lane(150, "Revisor");
      svg.append(s("rect", { x: x(0), y: 90, width: x(Math.min(end, r.reaped ?? H)) - x(0), height: 20, rx: 6, fill: "#0f766e", opacity: 0.25 }));
      if (r.reaped) svg.append(s("rect", { x: x(end), y: 90, width: Math.max(2, x(Math.min(H, r.reaped)) - x(end)), height: 20, fill: "#d97706", opacity: 0.6 }));
      if (play) svg.append(s("rect", { x: x(0), y: 42, width: x(Math.min(play, never ? play : dies)) - x(0), height: 16, rx: 5, fill: "#8b1e3f", opacity: 0.25 }));
      r.beats.forEach((b) => svg.append(s("circle", { cx: x(b), cy: 50, r: 5, fill: "#8b1e3f" }), s("line", { x1: x(b), x2: x(b), y1: 55, y2: 90, class: "msg" })));
      for (let t = r.period; t <= H; t += r.period) svg.append(s("rect", { x: x(t) - 1.5, y: 142, width: 3, height: 16, fill: r.reaped && Math.abs(t - r.reaped) < 1e-6 ? "#c62828" : "#94a3b8" }));
      if (!never) svg.append(s("text", { x: x(dies), y: 56, class: "cross" }, "✕"));
      stage.replaceChildren(svg);
      verdict(out, r.expires === null ? true : null, r.expires === null ? `La sesión sigue viva en t = ${H}. ${renew < timeout ? `Se renueva cada ${renew} s, antes de que venzan los ${timeout} s.` : ""}` : `Última renovación en t = ${r.last}. Vence en <strong>t = ${r.expires}</strong> y el revisor, que pasa cada ${r.period} s, la destruye en <strong>t ≈ ${Math.round(r.reaped * 100) / 100}</strong>. En la franja naranja, la sesión sigue registrada, pero <code>touch()</code> la destruiría si alguien la invocara. ${r.late ? `La renovación de t = ${r.late} llega tarde: recibe <code>ObjectNotExistException</code> y el render se desvincula.` : ""}`);
    }
    sl.append(slider("SessionTimeoutSecs", { min: 4, max: 40, value: timeout, format: (v) => `${v} s` }, (v) => { timeout = v; paint(); }), slider("SessionRenewSecs", { min: 2, max: 45, value: renew, format: (v) => `${v} s` }, (v) => { renew = v; paint(); }), slider("El render muere en", { min: 1, max: 95, value: dies, format: (v) => `t = ${v}` }, (v) => { dies = v; paint(); }), slider("Reproduce hasta", { min: 0, max: 95, value: play, format: (v) => (v ? `t = ${v}` : "no suena") }, (v) => { play = v; paint(); }));
    root.append(stage, sl, h("div.es-row", {}, chips([[false, "El render muere"], [true, "No muere"]], never, (v) => { never = v; paint(); }, "Fallo")), out);
    paint();
    challenge(root, "lease", () => pick([
      () => { const t = pick([1, 2, 4, 8, 12, 16, 40, 300]); const p = reaperPeriod(t); return { q: `Con SessionTimeoutSecs = **${t}**, ¿cada cuánto pasa el hilo revisor?`, o: [...new Set([p, t, t / 2, 5, t / 10])].slice(0, 4).map((v) => `${v} s`), why: `max(0,05; min(${t}/4; 5)) = ${p} s.` }; },
      () => { const T = 10 + rnd(20); const R = 3 + rnd(4); const k = 2 + rnd(4); const die = R * k + 1; const v = R * k + T; return { q: `Plazo ${T} s, renovación cada ${R} s desde t = 0, sin reproducir nada. El render muere en t = ${die}. ¿Cuándo vence la sesión?`, o: [...new Set([v, die + T, R * (k + 1) + T, T])].map((x) => `t = ${x}`), why: `La última renovación fue en t = ${R * k}; vence ${T} s después.` }; },
      () => { const f = pick([["renew()", 1], ["get_chunk()", 1], ["open_stream()", 1], ["get_user_info()", 0], ["is_alive()", 0], ["close_stream()", null]].filter((x) => x[1] !== null)); return { q: `¿Invocar \`${f[0]}\` alarga la vida de la sesión?`, o: ["Sí", "No"], ok: f[1] ? 0 : 1, keep: true, why: f[1] ? "Llama a touch(), que actualiza la hora de último uso." : "No llama a touch(): solo consulta." }; },
      () => { const e = pick([["ObjectNotExistException", "Se desvincula: la sesión ya no existe"], ["ConnectionRefusedException", "Avisa en el log y lo vuelve a intentar"], ["TimeoutException", "Avisa en el log y lo vuelve a intentar"]]); return { q: `renew() lanza \`${e[0]}\`. ¿Qué hace el hilo renovador del render?`, o: ["Se desvincula: la sesión ya no existe", "Avisa en el log y lo vuelve a intentar", "Termina el proceso", "Se vuelve a autenticar"], ok: ["Se desvincula: la sesión ya no existe", "Avisa en el log y lo vuelve a intentar"].indexOf(e[1]), keep: true, why: e[0].startsWith("Object") ? "Es la prueba de que el servidor la destruyó." : "Puede ser un corte pasajero: la sesión quizá siga viva." }; },
    ])(), { title: "Plazos y renovaciones", rounds: 6 });
  },
};

const taller = {
  id: "taller", title: "Taller del descriptor", desc: "Completa el XML, despliega y corrige lo que falle.", icon: "xml", units: ["g2", "g3"],
  mount(root, ctx) {
    const F = {
      app: { good: "Spotifice.MediaProviderAdapter", o: ["Spotifice.MediaProviderAdapter", "MediaProviderAdapter", "Spotifice.ProviderAdapter"] },
      act: { good: "always", o: ["manual", "on-demand", "always"] },
      ident: { good: "mediaProvider", o: ["mp${index}", "mediaProvider", "MediaProvider"] },
      group: { good: "Spotifice.MediaProviderGroup", o: ["(ninguno)", "Spotifice.MediaProviderGroup", "Spotifice.Providers"] },
      sid: { good: "MediaProvider-${index}", o: ["MediaProvider", "MediaProvider-${index}"] },
      pwd: { good: "/tmp/spotifice", o: ["(sin pwd)", "/tmp/spotifice"] },
      nrep: { good: "1", o: ["1", "0", "2"] },
    };
    const v = { app: "MediaProviderAdapter", act: "manual", ident: "mp${index}", group: "(ninguno)", sid: "MediaProvider", pwd: "(sin pwd)", nrep: "1" };
    const pre = h("pre.es-code.es-xml"); const out = h("ul.es-deploy", { "aria-live": "polite" }); const sum = h("div");
    const slot = (k) => { const e = h("select", { "aria-label": k, onchange: () => { v[k] = e.value; out.replaceChildren(); sum.replaceChildren(); } }, F[k].o.map((x) => h("option", { value: x }, x))); e.value = v[k]; return e; };
    const line = (...p) => h("div", {}, p.map((x) => (typeof x === "string" ? h("span", { html: esc(x).replace(/(&lt;\/?[\w-]+|\/?&gt;)/g, "<i class=\"tk-key\">$1</i>") }) : x)));
    pre.append(
      line('<replica-group id="Spotifice.MediaProviderGroup">'), line('  <load-balancing type="round-robin" n-replicas="', slot("nrep"), '"/>'), line('  <object identity="mediaProvider" type="::Spotifice::MediaProvider"/>'), line("</replica-group>"),
      line('<server-template id="MediaProviderTemplate">'), line('  <parameter name="index"/>'), line('  <server id="', slot("sid"), '" exe="./media_provider.py"'), line('          activation="', slot("act"), '" pwd="', slot("pwd"), '">'),
      line('    <property name="Spotifice.MediaProvider.Identity" value="', slot("ident"), '"/>'), line('    <adapter name="', slot("app"), '"'), line('             replica-group="', slot("group"), '"/>'), line("  </server>"), line("</server-template>"),
      line('<node name="node1"><server-instance template="MediaProviderTemplate" index="1"/></node>'), line('<node name="node2"><server-instance template="MediaProviderTemplate" index="2"/></node>'));
    function deploy() {
      const L = []; const add = (ok, t) => L.push([ok, t]);
      if (v.sid === "MediaProvider") add(false, "<strong>application add rechazado</strong>: hay dos servidores con el mismo id, «MediaProvider». El id tiene que depender de ${index}.");
      else if (v.group === "Spotifice.Providers") add(false, "<strong>application add rechazado</strong>: el grupo de réplica «Spotifice.Providers» no está definido.");
      else {
        add(true, "Aplicación desplegada: MediaProvider-1 en node1 y MediaProvider-2 en node2.");
        if (v.act === "manual") add(false, "Los servidores están parados. Con <code>manual</code> solo arrancan con <code>server start</code>, y resolver su adaptador da <code>NoEndpointException</code>.");
        else if (v.act === "on-demand") add(true, "Los servidores están <code>inactive (enabled)</code>: arrancarán cuando alguien resuelva su adaptador.");
        if (v.act !== "manual") {
          if (v.pwd === "(sin pwd)") add(false, "No se encuentra <code>./media_provider.py</code>: las rutas relativas se resuelven respecto a <code>pwd</code>, y no lo has puesto.");
          else {
            if (v.app !== F.app.good) add(false, `El proceso crea <code>Spotifice.MediaProviderAdapter</code>, pero las propiedades generadas son de <code>${esc(v.app)}</code>: el adaptador no se registra y los proxies no se resuelven.`);
            else if (v.group === "(ninguno)") add(false, "Los adaptadores no pertenecen al grupo: el proxy <code>mediaProvider</code> no llega a nadie y no hay reparto.");
            else {
              add(true, `El locator resuelve <code>mediaProvider</code> y devuelve ${v.nrep === "0" ? "todas las réplicas" : v.nrep === "1" ? "una réplica cada vez, por turno" : "dos réplicas"}.`);
              if (v.ident === "mp${index}") add(false, "<code>ObjectNotExistException</code>: el cliente pide <code>mediaProvider</code>, pero los sirvientes se llaman <code>mp1</code> y <code>mp2</code>. Todas las réplicas deben usar la misma identidad.");
              else if (v.ident === "MediaProvider") add(false, "<code>ObjectNotExistException</code>: las identidades distinguen mayúsculas. El objeto del grupo es <code>mediaProvider</code>.");
              else add(true, "<code>get_all_tracks()</code> responde. ¡El catálogo está servido!");
            }
          }
        }
      }
      out.replaceChildren(...L.map(([ok, t], i) => h("li", { class: ok ? "ok" : "no", style: { "animation-delay": `${i * 0.25}s` }, html: `${icon(ok ? "check" : "x")}<span>${t}</span>` })));
      const good = L.every(([ok]) => ok);
      verdict(sum, good, good ? "<strong>Despliegue correcto.</strong> Prueba ahora a romper una sola cosa y predice el error antes de pulsar." : "Corrige el XML y vuelve a desplegar.");
      if (good) ctxDone();
    }
    let done = false;
    const ctxDone = () => { if (!done) { done = true; ctx.store.scoreActivity("taller-xml", 100, 20); } };
    root.append(h("p.es-lead", {}, "El descriptor tiene varios fallos. Elige los valores y despliega."), pre, h("div.es-row", {}, btn("application add", deploy, "primary")), out, sum);
    const Q = shuffle([
      ["Quieres que un servidor arranque solo cuando alguien lo necesite. ¿Qué `activation` pones?", ["on-demand", "always", "manual", "session"], "on-demand lo arranca al resolver su adaptador."],
      ["Matas con kill -9 un servidor `always`. ¿Qué dice `server state` poco después?", ["active, con otro pid", "inactive", "active, con el mismo pid", "disabled"], "El nodo lo reactiva: es otro proceso."],
      ["`IceGrid.Node.Output = db/out`. ¿Qué pasa al arrancar los servidores?", ["Fallan con Ice.FileException", "Escriben en el pwd del servidor", "No se guarda la salida", "Se crea la carpeta sola"], "La ruta tiene que ser absoluta."],
      ["Cambias solo un parámetro de los providers y haces `application update`. ¿Qué se reinicia?", ["Solo los providers", "Toda la aplicación", "Nada", "Los nodos"], "Solo los servidores cuyo descriptor cambia."],
      ["El control se lanza fuera de IceGrid. ¿Qué necesita para usar proxies indirectos?", ["Ice.Default.Locator en su configuración", "Un nodo en su máquina", "Estar en el descriptor", "Nada: lo descubre solo"], "Los servidores lo reciben del nodo; los clientes de fuera, no."],
      ["Endpoint `tcp` sin puerto en un adaptador desplegado. ¿Cómo lo encuentran los clientes?", ["El adaptador registra el puerto elegido y el locator lo da", "Usan el 10000", "No pueden", "Preguntan al nodo por ssh"], "Al activarse, el adaptador registra sus endpoints en el registry."],
      ["Lanzas `./media_control.py --Spotifice.MediaProvider.Proxy=provider2`. ¿Qué proxy usa?", ["El de control.config: esa opción se ignora", "provider2", "Los dos, por turno", "Ninguno: termina con error"], "Ice.initialize solo lee de argv los prefijos reservados (Ice, IceGrid…)."],
      ["Dos nodos en la misma máquina. ¿Qué debe ser distinto?", ["Nombre, directorio de datos y endpoints", "Solo el nombre", "El Ice.Default.Locator", "El usuario del sistema"], "El locator es el mismo; lo demás, propio de cada nodo."],
      ["Muere el registry master con una réplica en marcha. ¿Qué deja de funcionar?", ["Cambiar las aplicaciones", "Resolver proxies", "Los servidores ya arrancados", "Todo"], "La esclava sigue resolviendo, pero no acepta cambios."],
      ["`server disable MediaProvider-1` y después lo paras. ¿Qué pasa si es `always`?", ["No vuelve a arrancar hasta habilitarlo", "El nodo lo reactiva", "Se borra del descriptor", "Pasa a otro nodo"], "disable impide que lo arranquen el nodo y el locator."],
    ]);
    challenge(root, "taller", (i) => ({ q: Q[i % Q.length][0], o: Q[i % Q.length][1], why: Q[i % Q.length][2] }), { title: "Situaciones de despliegue", rounds: 6 });
  },
};

const replicas = {
  id: "replicas", title: "Reparto entre réplicas", desc: "Resuelve, reproduce y tumba réplicas para ver dónde se rompe el flujo.", icon: "balance", units: ["g3"],
  mount(root) {
    let policy = "round-robin"; let nrep = 1; let turn = 0; let cache = true; let busy = false;
    let reps; let cli; const log = h("ol.es-log", { "aria-live": "polite" }); const L = [];
    const stage = h("div.es-stage.night"); const out = h("div");
    const POS = { control: [80, 90], render: [80, 240], loc: [260, 40], 0: [450, 60], 1: [450, 165], 2: [450, 270] };
    const say = (t) => { L.push(t); log.replaceChildren(...L.slice(-7).map((x) => h("li", {}, x))); log.lastChild.classList.add("new"); };
    const fresh = () => { reps = [0, 1, 2].map((i) => ({ i, up: true, priority: i + 1, load: [0.7, 0.2, 0.5][i], pid: 100 + i, stream: false })); cli = { control: null, render: null }; turn = 0; L.length = 0; paint(); verdict(out, null, "Pulsa «Control: vincular y pedir catálogo» y después «Render: reproducir»."); log.replaceChildren(); };
    let svg;
    function paint() {
      svg = s("svg", { viewBox: "0 0 540 330", role: "img", "aria-label": "Control, render, locator y tres réplicas" }, arrowDefs("rpq", "#4ade80"));
      const bx = (p, t, sub, cls = "") => s("g", { class: `bx ${cls}`, transform: `translate(${p[0]} ${p[1]})` }, s("rect", { x: -66, y: -24, width: 132, height: 48, rx: 10 }), s("text", { y: -2 }, t), s("text", { y: 14, class: "sub" }, sub));
      for (const c of ["control", "render"]) if (cli[c] !== null && reps[cli[c].i].pid === cli[c].pid) { const [a, b] = trim(POS[c], POS[cli[c].i], 70, 72); svg.append(s("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "hot good", "marker-end": "url(#rpq)" })); }
      svg.append(bx(POS.loc, "Locator", policy, "mid"), bx(POS.control, "Control", cli.control ? `conectado a MP-${cli.control.i + 1}` : "sin conexión"), bx(POS.render, "Render", cli.render ? `conectado a MP-${cli.render.i + 1}` : "sin conexión"), ...reps.map((r) => bx(POS[r.i], `MP-${r.i + 1}`, r.up ? `pid ${r.pid}${r.stream ? " · flujo abierto" : policy === "ordered" ? ` · prio ${r.priority}` : policy === "adaptive" ? ` · carga ${r.load}` : ""}` : "caída", r.up ? "" : "off")));
      stage.replaceChildren(svg);
    }
    async function use(c, force = false) {   // devuelve la réplica a la que llega la invocación
      const conn = cli[c];
      if (!force && conn && reps[conn.i].up && reps[conn.i].pid === conn.pid) { await fly(svg, POS[c], POS[conn.i], { ms: 420 }); return reps[conn.i]; }
      await fly(svg, POS[c], POS.loc, { ms: 380, text: "¿dónde?" });
      const eps = locator({ policy, nReplicas: nrep, replicas: reps, turn: turn++ });
      if (!eps.length) { say(`${c}: el locator no tiene ninguna réplica activa → NoEndpointException.`); cli[c] = null; paint(); return null; }
      const r = pick(eps);
      say(`${c === "control" ? "Control" : "Render"}: el locator da ${eps.map((e) => `MP-${e.i + 1}`).join(" y ")}; conecta con MP-${r.i + 1}.`);
      cli[c] = { i: r.i, pid: r.pid }; paint();
      await fly(svg, POS[c], POS[r.i], { ms: 420 });
      return r;
    }
    const guard = (fn) => async () => { if (busy) return; busy = true; try { await fn(); } finally { busy = false; if (root.isConnected) paint(); } };
    const doControl = guard(async () => { const r = await use("control", !cache); if (r) verdict(out, null, `El control pide el catálogo a <strong>MP-${r.i + 1}</strong>. ${cache ? "Mientras viva la conexión, seguirá ahí." : "Sin caché, cada invocación puede ir a otra réplica."} Al render le envía el proxy <code>mediaProvider</code> del grupo, no estos endpoints.`); });
    const doPlay = guard(async () => { const r = await use("render"); if (!r) return; reps.forEach((x) => (x.stream = false)); r.stream = true; say(`Render: open_stream() en MP-${r.i + 1}. El flujo vive en su memoria.`); verdict(out, true, `Suena. El flujo está en <strong>MP-${r.i + 1}</strong>${cli.control ? ` y el control habla con MP-${cli.control.i + 1}: ${cli.control.i === r.i ? "esta vez coinciden, pero nadie lo garantiza" : "no coinciden, y es normal"}` : ""}.`); });
    const doChunk = guard(async () => { if (!cli.render) return verdict(out, false, "Primero pulsa «Render: reproducir»."); const r = await use("render"); if (!r) return; if (r.stream) verdict(out, true, `get_chunk() llega a MP-${r.i + 1}, que tiene el flujo. Funciona por la conexión reutilizada y la caché, no por diseño.`); else { say(`Render: get_chunk() en MP-${r.i + 1} → StreamError.`); verdict(out, false, `<strong>StreamError</strong>: MP-${r.i + 1} no tiene ese flujo abierto. La pista se corta.`); } });
    const kill = (i) => guard(async () => { const r = reps[i]; if (r.up) { r.pid += 10; r.stream = false; say(`SIGKILL a MP-${i + 1}. Es always: el nodo la reactiva con pid ${r.pid}, pero sin flujos en memoria.`); verdict(out, null, "Pide ahora otro bloque de audio desde el render."); } });
    const down = (i) => guard(async () => { const r = reps[i]; r.up = !r.up; if (!r.up) { r.stream = false; r.pid += 10; } say(r.up ? `server enable y start: vuelve MP-${i + 1}.` : `server disable y stop: MP-${i + 1} queda fuera del reparto.`); });
    root.append(h("div.es-bar-tools", {}, chips([["round-robin", "round-robin"], ["random", "random"], ["ordered", "ordered"], ["adaptive", "adaptive"]], policy, (p) => { policy = p; paint(); }, "Política"), chips([[1, "n-replicas 1"], [2, "2"], [0, "0 (todas)"]], nrep, (v) => { nrep = v; }, "n-replicas"), h("label.es-switch", {}, h("input", { type: "checkbox", checked: true, onchange: (e) => (cache = e.target.checked) }), h("span", {}, "El control guarda conexión y caché"))),
      h("div.es-row", {}, btn("Control: vincular y pedir catálogo", doControl, "primary"), btn("Render: reproducir", doPlay, "primary"), btn("Render: pedir otro bloque", doChunk), btn("Reiniciar", () => !busy && fresh())), stage,
      h("div.es-row", {}, [0, 1, 2].map((i) => [btn(`SIGKILL a MP-${i + 1}`, kill(i), "small"), btn(`Quitar o poner MP-${i + 1}`, down(i), "small")])), out, log);
    fresh();
    challenge(root, "replicas", () => pick([
      () => { const n = 1 + rnd(3); const pr = shuffle([1, 2, 3]); const eps = pr.map((p, i) => [p, i + 1]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => `MP-${x[1]}`).sort(); const all = ["MP-1", "MP-2", "MP-3"]; const o = new Set([eps.join(" y ") || "ninguna"]); for (const x of [["MP-1"], ["MP-2"], ["MP-3"], ["MP-1", "MP-2"], ["MP-1", "MP-3"], ["MP-2", "MP-3"], all]) if (x.length === n) o.add(x.join(" y ")); if (o.size < 3) o.add("MP-1").add("Solo la de menor carga"); return { q: `Política **ordered**, n-replicas = **${n}**. Prioridades: MP-1 → ${pr[0]}, MP-2 → ${pr[1]}, MP-3 → ${pr[2]}. ¿Qué réplicas pueden atender?`, o: [...o], why: `El locator devuelve las ${n} primeras por prioridad (menor número antes): ${eps.join(" y ")}.` }; },
      () => ({ q: "El control pone `LocatorCacheTimeout=0`. ¿Cambia el reparto del **render**?", o: ["No: son ajustes locales del proxy y no viajan", "Sí: viajan con bind_media_provider", "Sí, si usan el mismo locator", "Solo con round-robin"], why: "Lo que viaja es la referencia, no la configuración local." }),
      () => ({ q: "Tres réplicas con identidades mp1, mp2 y mp3. ¿Qué ocurre al usar `mediaProvider@grupo`?", o: ["ObjectNotExistException en todas", "Funciona con reparto", "NoEndpointException", "Solo funciona mp1"], why: "Se llega a un adaptador vivo, pero ninguno tiene un sirviente llamado mediaProvider." }),
      () => ({ q: "Se mata la réplica que sirve el flujo y el nodo la reactiva. ¿Qué pasa con la canción?", o: ["Se corta: el flujo estaba en la memoria del proceso muerto", "Sigue: el nodo restaura el flujo", "Vuelve a empezar sola", "Sigue en otra réplica por el mismo punto"], why: "get_chunk() llega a un proceso sin ese flujo: StreamError." }),
      () => ({ q: "¿Qué archivo falta si `load_track()` da TrackError, pero la pista aparece en la lista del control?", o: ["El .mp3 en la réplica a la que llega el render", "El .playlist del control", "La base de datos del registry", "El descriptor de la plantilla"], why: "El control listó desde una réplica y el render preguntó a otra sin ese fichero." }),
    ])(), { title: "Réplicas en apuros" });
  },
};

export default [trazas, leaseAct, taller, replicas];
