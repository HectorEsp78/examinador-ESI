/* Ejercicios 3 (sesiones autenticadas) y 4 (sesiones con alquiler): comparten el modelo. */
import { World, raise } from "./engine.js";
import { ACT, BLOCKS, ENV, TRACKS, breakFile, finish, getTrackInfo, newPlayer, newProvider, player, playerCard, providerCard, setMute } from "./comun.js";

const T_LOAD = ["BadReference", "IOError", "PlayerError", "StreamError", "TrackError"];
const R = (name, ...hl) => ["r", `MediaRenderI.${name}`, ...hl];
const P = (name, ...hl) => ["p", `MediaProviderI.${name}`, ...hl];
const S = (name, ...hl) => ["p", `SecureStreamManagerI.${name}`, ...hl];

const USERS = { user: "secret", jdoe: "jdoe123" };
const FULL = { user: "Testing User", jdoe: "John Doe" };
const SLOTS = ["s1", "s2", "s3"];
export const TIMEOUT = 300;
export const RENEW = 60;
const REAP = 5;

const emptySlot = () => ({ name: "sesión", used: false, alive: false, user: null, stream: null, last: 0 });

export function sessionExercise(lease) {
  const newRender = (start = 0) => ({ name: "MediaRender", up: true, provider: null, session: null, track: null, start });

  function world() {
    const w = new World({
      control: { name: "MediaControl", session: null },
      render: newRender(),
      player: newPlayer(),
      provider: newProvider("MediaProvider", "mediaProvider0:tcp -p 10000", ["A", "B", "C", "D"], ["D"]),
      users: { name: "users.json" },
      s1: emptySlot(), s2: emptySlot(), s3: emptySlot(),
      ...(lease ? { clock: { t: 0 } } : {}),
    });
    w.reach = (from, to) => {
      if (to === "render") return w.s.render.up ? null : "ConnectionRefusedException";
      if (to === "provider" || SLOTS.includes(to)) {
        if (!w.s.provider.up) return "ConnectionRefusedException";
        if (SLOTS.includes(to) && !w.s[to].alive) return "ObjectNotExistException";
      }
      return null;
    };
    return w;
  }

  const now = (w) => (lease ? w.s.clock.t : 0);
  const expired = (w, sid) => !w.s[sid].alive || (lease && now(w) - w.s[sid].last > TIMEOUT);

  /* ---------- Sirviente de sesión ---------- */

  function destroy(w, sid) {
    Object.assign(w.s[sid], { alive: false, stream: null });
    w.at(sid, "Cierra el flujo y se retira del adaptador: desde ahora, invocarla da ObjectNotExistException.", S(lease ? "destroy" : "close", "adapter.remove"));
    w.log("provider", "INFO", `Session closed for user '${w.s[sid].user}'`);
  }

  function touch(w, sid) {
    if (!lease) return;
    if (expired(w, sid)) {
      w.at(sid, "El alquiler ya había vencido y el provider aún no lo había revisado: la propia sesión se destruye.", S("touch", "if self.expired()", "self.destroy()", "raise"));
      destroy(w, sid);
      raise("ObjectNotExistException");
    }
    w.s[sid].last = now(w);
    w.at(sid, `touch(): el alquiler se renueva y vence dentro de ${TIMEOUT} s.`, S("touch", "self.last_renewal = monotonic()"));
  }

  const session = {
    open: (w, sid, id, from = "render", code = R("play", "open_stream")) =>
      w.call(from, sid, "open_stream", { args: [id], throws: ["IOError", "TrackError"], text: "Se abre el flujo en la sesión. Ya no viaja la identidad del render: el objeto invocado identifica al usuario.", code, back: "El flujo queda guardado dentro de la sesión." }, () => {
        touch(w, sid);
        const s = w.s[sid];
        if (!w.s.provider.tracks.includes(id)) raise("TrackError", "Track not found", id);
        s.stream = null;
        if (w.s.provider.bad.includes(id)) {
          w.at(sid, "El fichero no se puede leer: StreamedFile lanza IOError.", ["p", "StreamedFile.__init__", "raise"]);
          raise("IOError", "Error opening media file", id);
        }
        s.stream = { track: id, left: BLOCKS };
        w.at(sid, `self.stream = flujo de ${id}.`, S("open_stream", "self.stream = StreamedFile"));
        w.log("provider", "INFO", `Open stream for track '${TRACKS[id]}' (user '${s.user}')`);
      }),
    closeStream: (w, sid) =>
      w.call("render", sid, "close_stream", { text: "Cierra el flujo de la sesión.", code: R("stop", "close_stream") }, () => {
        const had = w.s[sid].stream;
        w.s[sid].stream = null;
        w.at(sid, had ? "Cierra el flujo. La sesión sigue abierta." : "No había flujo abierto: no pasa nada.", S("close_stream", "if self.stream"));
      }),
    chunk: (w, sid, from = "render", code = R("read_chunk", "get_chunk")) =>
      w.call(from, sid, "get_chunk", { args: [4096], throws: ["IOError", "StreamError"], text: "Pide el siguiente bloque a la sesión.", code, back: "Responde con los datos del bloque." }, () => {
        touch(w, sid);
        const s = w.s[sid];
        if (!s.stream) {
          w.at(sid, "La sesión no tiene ningún flujo abierto.", S("get_chunk", "self.stream is None", "StreamError"));
          raise("StreamError", "No open stream for session", s.user);
        }
        if (s.stream.left === 0) {
          s.stream = null;
          w.at(sid, "Pista agotada: cierra el flujo y devuelve una secuencia vacía.", S("get_chunk", "if not data", "close_stream"));
          return 0;
        }
        s.stream.left -= 1;
        return 4096;
      }),
  };

  /* ---------- Render ---------- */

  const invoke = (w, op, args, throws, text, fn, back) =>
    w.call("control", "render", op, { args, throws, text, back, code: R(op, `def ${op}`) }, fn);

  function ensureBound(w) {
    if (w.s.render.provider) return;
    w.at("render", "self.provider es None: no hay provider vinculado.", R("ensure_provider_bound", "raise"));
    raise("BadReference", "No MediaProvider bound");
  }

  function stopImpl(w) {
    const sid = w.s.render.session;
    if (sid) {
      try {
        session.closeStream(w, sid);
      } catch (e) {
        if (!e.local) throw e;
        const gone = e.type === "ObjectNotExistException";
        w.at("render", gone ? "La sesión ya no existe: solo se avisa y se sigue parando." : "No se puede cerrar el flujo: solo se avisa y se sigue parando.", R("stop", gone ? "except Ice.ObjectNotExistException" : "except Ice.LocalException", gone ? "Session no longer exists" : "Could not close stream"));
        w.log("render", "WARNING", gone ? "Session no longer exists" : "Could not close stream");
      }
    }
    if (!player.stop(w)) raise("PlayerError", "Failed to confirm stop");
    w.log("render", "INFO", "Stopped");
  }

  function sessionLost(w, sid) {
    if (w.s.render.session !== sid) return;
    w.s.render.session = null;
    w.s.render.provider = null;
    w.at("render", "on_session_lost(): el render se desvincula solo. Primero olvida la sesión para que stop() no intente usarla.", R("on_session_lost", "self.session = None", "self.provider = None"));
    w.log("render", "WARNING", "Session expired: unbinding MediaProvider");
    player.stop(w);
  }

  function playImpl(w) {
    const r = w.s.render;
    ensureBound(w);
    if (!r.track) {
      w.at("render", "No hay ninguna pista cargada.", R("play", "No track loaded"));
      raise("TrackError", "No track loaded");
    }
    if (player.isPlaying(w)) {
      w.at("render", "El player ya tiene un pipeline.", R("ensure_player_stopped", "raise"));
      raise("PlayerError", "Already playing");
    }
    try {
      session.open(w, r.session, r.track);
    } catch (e) {
      if (e.type !== "ObjectNotExistException") throw e;
      if (lease) sessionLost(w, r.session);
      w.at("render", "La sesión ya no existe: se traduce a una excepción de usuario que el control entiende.", R("play", "except Ice.ObjectNotExistException", "Session closed or expired"));
      raise("BadReference", "Session closed or expired");
    }
    w.s.player.source = r.session; // read_chunk queda ligado a la sesión con la que se empezó
    if (!player.play(w, r.track)) raise("PlayerError", "Failed to confirm playback");
  }

  const ops = {
    auth: (user, pass, { nul = false } = {}) => (w) => {
      const value = w.call("control", "provider", "authenticate", {
        args: [nul ? null : "mediaRender0", user, pass], throws: ["AuthError", "BadReference"],
        text: "El control pide una sesión para ese usuario. La contraseña viaja en claro: haría falta SSL.",
        code: P("authenticate", "def authenticate"), back: "Devuelve el proxy de la sesión recién creada.",
      }, () => {
        if (nul) {
          w.at("provider", "Falta la referencia al render.", P("authenticate", "media_render is None", "Invalid MediaRender"));
          raise("BadReference", "Invalid MediaRender reference");
        }
        w.push({ type: "cmd", from: "provider", to: "users", label: `md5(contraseña + salt) == digest?`, text: `Busca a ${user} entre los usuarios cargados y compara el resumen de la contraseña con el guardado.`, code: P("check_credentials", "verify_password") });
        if (USERS[user] !== pass) {
          w.at("provider", "No coincide. El mensaje es el mismo si el usuario no existe o si la contraseña es mala, para no dar pistas.", P("check_credentials", "user is None", "Invalid credentials"));
          raise("AuthError", "Invalid credentials", user);
        }
        const sid = SLOTS.find((id) => !w.s[id].used) || SLOTS.find((id) => !w.s[id].alive && w.s.render.session !== id && w.s.control.session !== id);
        if (!sid) {
          w.at("provider", "El provider crearía otra sesión más, pero esta pantalla solo muestra tres. Cierra alguna para seguir.");
          return "sin hueco";
        }
        w.s[sid] = { name: `sesión ${sid.toUpperCase()}`, used: true, alive: true, user, stream: null, last: now(w) };
        w.at(sid, `Factoría: el provider crea un sirviente nuevo y lo añade al adaptador con una identidad UUID. Es la sesión ${sid.toUpperCase()}.`, P("authenticate", "SecureStreamManagerI(", "addWithUUID"));
        w.log("provider", "INFO", `User '${user}' authenticated for render 'mediaRender0'`);
        return sid.toUpperCase();
      });
      if (value !== "sin hueco") {
        w.s.control.session = value.toLowerCase();
        w.at("control", `El control se queda con el proxy de ${value}.`);
      }
      return value;
    },
    bind: ({ nul = false } = {}) => (w) => {
      const sid = nul ? null : w.s.control.session;
      return invoke(w, "bind_media_provider", ["mediaProvider0", sid ? sid.toUpperCase() : null], ["BadReference"], "El control entrega al render dos proxies: el provider y la sesión.", () => {
        if (!sid) {
          w.at("render", "Falta uno de los dos proxies.", R("bind_media_provider", "is None or", "Null MediaProvider or"));
          raise("BadReference", "Null MediaProvider or SecureStreamManager");
        }
        for (const [target, name] of [["provider", "MediaProvider"], [sid, "Session"]]) {
          try {
            w.call("render", target, "ice_ping", { text: `Comprueba que ${name === "Session" ? "la sesión" : "el provider"} responde.`, code: R("bind_media_provider", "ice_ping") }, () => {});
          } catch (e) {
            if (!e.local) throw e;
            raise("BadReference", e.type === "ObjectNotExistException" ? `${name} does not exist` : `${name} not reachable`);
          }
        }
        if (player.isPlaying(w)) {
          w.at("render", "Estaba sonando: para antes de cambiar de sesión, para no mezclar flujos.", R("bind_media_provider", "if self.player.is_playing()", "self.stop(current)"));
          stopImpl(w);
        }
        w.s.render.provider = "mediaProvider0";
        w.s.render.session = sid;
        w.at("render", `Guarda el provider y la sesión ${sid.toUpperCase()}.`, R("bind_media_provider", "self.provider = provider", "self.session = secure_stream_manager"));
      });
    },
    unbind: (w) => invoke(w, "unbind_media_provider", [], [], "El control desvincula el provider.", () => {
      try {
        stopImpl(w);
      } catch (e) {
        if (e.type !== "PlayerError") throw e;
        w.at("render", "La parada falla, pero la desvinculación sigue adelante.", R("unbind_media_provider", "except", "logger.error"));
      }
      w.s.render.provider = null;
      w.s.render.session = null;
      w.at("render", "provider = None y session = None. La sesión sigue viva en el provider: la cierra quien la creó.", R("unbind_media_provider", "self.provider = None", "self.session = None"));
    }),
    load: (id) => (w) => invoke(w, "load_track", [id], T_LOAD, `El control pide cargar la pista ${id}.`, () => {
      ensureBound(w);
      const playing = player.isPlaying(w);
      w.at("render", playing ? "keep_playing_state(): está sonando, así que para primero y reproducirá al final." : "keep_playing_state(): no suena nada, solo cambiará la pista.", R("keep_playing_state", "playing = self.player.is_playing()"));
      if (playing) stopImpl(w);
      try {
        getTrackInfo(w, "provider", id);
        w.s.render.track = id;
        w.at("render", `La pista actual pasa a ser ${id}. El catálogo es público: no hace falta la sesión.`, R("load_track", "self.current_track ="));
      } finally {
        if (playing) {
          w.at("render", `El bloque finally vuelve a reproducir ${w.s.render.track}.`, R("keep_playing_state", "finally", "self.play(current)"));
          playImpl(w);
        }
      }
    }),
    play: (w) => invoke(w, "play", [], T_LOAD, "El control pide reproducir.", () => playImpl(w)),
    stop: (w) => invoke(w, "stop", [], ["PlayerError"], "El control pide parar.", () => stopImpl(w)),
    chunk: (w) => {
      const sid = w.s.player.source;
      return player.needData(w, () => {
        try {
          return session.chunk(w, sid);
        } catch (e) {
          if (!["IOError", "StreamError"].includes(e.type) && !e.local) throw e;
          w.at("render", `read_chunk captura ${e.type}, lo registra y devuelve None.${lease ? " Aquí no se desvincula: eso lo hará play() o el hilo de renovación." : ""}`, R("read_chunk", "except"));
          w.log("render", e.local ? "CRITICAL" : "INFO", e.local ? e.type : `Stream closed while reading: ${e.reason}`);
          return null;
        }
      }, null);
    },

    /* ---------- El control usa la sesión directamente ---------- */
    withSession: (op, text, back, fn, throws = []) => (w) => {
      const sid = w.s.control.session;
      if (!sid) {
        w.at("control", "El control todavía no tiene ninguna sesión: antes hay que llamar a authenticate().");
        return "sin sesión";
      }
      return w.call("control", sid, op, { throws, text, back, code: S(op, `def ${op}`) }, () => fn(w, sid));
    },
    steal: (w) => {
      const sid = w.s.control.session;
      if (!sid) {
        w.at("control", "El control todavía no tiene ninguna sesión.");
        return "sin sesión";
      }
      return session.chunk(w, sid, "control", S("get_chunk", "def get_chunk"));
    },
    swap: (w) => {
      const alive = SLOTS.filter((id) => w.s[id].used);
      if (!alive.length) {
        w.at("control", "No hay ninguna sesión.");
        return "sin sesión";
      }
      w.s.control.session = alive[(alive.indexOf(w.s.control.session) + 1) % alive.length];
      w.at("control", `El control pasa a usar el proxy de ${w.s.control.session.toUpperCase()}. Es solo una variable suya: el render no se entera hasta el siguiente bind.`);
      return w.s.control.session.toUpperCase();
    },
    down: (w) => {
      if (!w.s.provider.up) return void w.at("provider", "Ya estaba apagado.");
      w.s.provider.up = false;
      SLOTS.forEach((id) => Object.assign(w.s[id], { alive: false, stream: null }));
      w.at("provider", "El proceso termina: se pierden todas las sesiones, que solo estaban en memoria.");
    },
    up: (w) => {
      if (w.s.provider.up) return void w.at("provider", "Ya estaba en marcha: no cambia nada.");
      w.s.provider.up = true;
      w.at("provider", "Arranca con la misma identidad y el mismo puerto, pero sin ninguna sesión: los proxies antiguos apuntan a objetos que ya no existen.");
    },
  };
  const { withSession } = ops;
  ops.info = withSession("get_user_info", "Pregunta a la sesión de quién es.", `Devuelve un UserInfo.${lease ? " Consultar no renueva el alquiler." : ""}`, (w, sid) => FULL[w.s[sid].user]);
  ops.close = withSession("close", "El control termina la sesión.", "", (w, sid) => destroy(w, sid));

  /* ---------- Ejercicio 4: el tiempo ---------- */
  ops.alive = withSession("is_alive", "Pregunta si la sesión sigue viva.", "Consultar no renueva el alquiler.", (w, sid) => !expired(w, sid));
  ops.renew = withSession("renew", "El control renueva el alquiler a mano.", "", (w, sid) => touch(w, sid));
  ops.valid = (nul) => (w) => {
    const sid = nul ? null : w.s.control.session;
    return w.call("control", "provider", "is_valid_session", { args: [sid ? sid.toUpperCase() : null], throws: ["BadReference"], text: "Pregunta al provider, no a la sesión: así no hay que capturar ObjectNotExistException.", code: P("is_valid_session", "def is_valid_session"), back: "Responde mirando su registro de sesiones." }, () => {
      if (!sid) raise("BadReference", "Null session");
      return w.s[sid].alive && !expired(w, sid);
    });
  };
  ops.wait = (secs) => (w) => {
    const clock = w.s.clock;
    const start = clock.t;
    w.at("control", `Pasan ${secs} s. Cada ${RENEW} s despierta el hilo de renovación del render y cada ${REAP} s el de revisión del provider.`);
    while (clock.t < start + secs) {
      clock.t += REAP;
      if ((clock.t - w.s.render.start) % RENEW === 0) renewTick(w);
      if (w.s.provider.up) reapTick(w);
    }
    w.at("control", `Han pasado ${secs} s (t = ${clock.t} s).`);
  };
  function renewTick(w) {
    const r = w.s.render;
    if (!r.up || !r.session) return;
    const sid = r.session;
    w.thread("Hilo de renovación del render", () => {
      try {
        w.call("render", sid, "renew", { text: `t = ${w.s.clock.t} s: el render renueva el alquiler de su sesión.`, code: R("renew_session_loop", "session.renew()") }, () => touch(w, sid));
      } catch (e) {
        if (!e.local) throw e;
        if (e.type === "ObjectNotExistException") {
          w.at("render", "La sesión ya no existe.", R("renew_session_loop", "except Ice.ObjectNotExistException", "on_session_lost"));
          sessionLost(w, sid);
        } else {
          w.at("render", "No se ha podido renovar: solo se avisa y se volverá a intentar dentro de 60 s.", R("renew_session_loop", "except Ice.LocalException", "Could not renew"));
          w.log("render", "WARNING", "Could not renew session");
        }
      }
    });
  }
  function reapTick(w) {
    for (const sid of SLOTS)
      if (w.s[sid].alive && expired(w, sid))
        w.thread("Hilo de revisión del provider", () => {
          w.at("provider", `t = ${w.s.clock.t} s: la sesión ${sid.toUpperCase()} lleva más de ${TIMEOUT} s sin renovarse. La cierra el provider, sin que nadie lo invoque.`, P("reap_sessions", "s.expired()", "session.destroy()"));
          w.log("provider", "INFO", `Session expired for user '${w.s[sid].user}'`);
          destroy(w, sid);
        });
  }
  ops.renderDown = (w) => {
    if (!w.s.render.up) return void w.at("render", "Ya estaba apagado.");
    Object.assign(w.s.render, newRender(), { up: false });
    Object.assign(w.s.player, newPlayer(), { mute: w.s.player.mute });
    w.at("render", "El render muere sin avisar. Nadie renovará su sesión: para esto sirve el alquiler.");
  };
  ops.renderUp = (w) => {
    if (w.s.render.up) return void w.at("render", "Ya estaba en marcha: no cambia nada.");
    w.s.render = newRender(w.s.clock.t);
    w.at("render", "El render arranca de cero: sin provider, sin sesión y sin pista.");
  };

  const sessionCard = (id, s, state) => ({
    id, icon: "session", title: s.used ? `Sesión ${id.toUpperCase()}` : "(sin sesión)", sub: s.used ? "SecureStreamManager · identidad UUID" : "se crea con authenticate()",
    up: s.alive, ghost: !s.used, badge: s.used ? (s.alive ? "ABIERTA" : "CERRADA") : null, code: "SecureStreamManagerI",
    rows: s.used ? [["user", s.user], ["stream", s.stream ? `${s.stream.track} · quedan ${s.stream.left}` : "None"], ...(lease ? [["alquiler", s.alive ? `vence en ${Math.max(0, TIMEOUT - (state.clock.t - s.last))} s` : "—"]] : [])] : [],
  });

  const actions = [
    ACT("auth", "authenticate(user, secret)", "Sesión", ops.auth("user", "secret")),
    ACT("auth2", "authenticate(jdoe, jdoe123)", "Sesión", ops.auth("jdoe", "jdoe123")),
    ACT("authBad", "authenticate(user, mala)", "Sesión", ops.auth("user", "mala")),
    ACT("authNo", "authenticate(nadie, …)", "Sesión", ops.auth("nadie", "secret")),
    ACT("authNull", "authenticate(None, …)", "Sesión", ops.auth("user", "secret", { nul: true })),
    ACT("info", "sesión.get_user_info()", "Sesión", ops.info),
    ...(lease ? [
      ACT("alive", "sesión.is_alive()", "Sesión", ops.alive),
      ACT("renew", "sesión.renew()", "Sesión", ops.renew),
      ACT("valid", "is_valid_session(sesión)", "Sesión", ops.valid(false)),
      ACT("validNull", "is_valid_session(None)", "Sesión", ops.valid(true)),
    ] : []),
    ACT("steal", "sesión.get_chunk() desde el control", "Sesión", ops.steal),
    ACT("swap", "Usar otra sesión", "Sesión", ops.swap),
    ACT("close", "sesión.close()", "Sesión", ops.close),
    ACT("bind", "bind(provider, sesión)", "Conexión", ops.bind()),
    ACT("bindNull", "bind(provider, None)", "Conexión", ops.bind({ nul: true })),
    ACT("unbind", "unbind()", "Conexión", ops.unbind),
    ACT("loadA", "load_track(A)", "Reproducción", ops.load("A")),
    ACT("loadB", "load_track(B)", "Reproducción", ops.load("B")),
    ACT("loadD", "load_track(D) dañada", "Reproducción", ops.load("D")),
    ACT("loadX", "load_track(X) no existe", "Reproducción", ops.load("X")),
    ACT("play", "play()", "Reproducción", ops.play),
    ACT("stop", "stop()", "Reproducción", ops.stop),
    ACT("chunk", "Pedir un bloque", "Audio", ops.chunk),
    ACT("finish", "Hasta el final de la pista", "Audio", (w) => finish(w, ops.chunk)),
    ...(lease ? [
      ACT("wait60", "Esperar 60 s", "Tiempo", ops.wait(60)),
      ACT("wait310", "Esperar 310 s", "Tiempo", ops.wait(310)),
      ENV("renderDown", "El render muere", ops.renderDown),
      ENV("renderUp", "Arrancar el render", ops.renderUp),
    ] : []),
    ENV("kill", "Apagar el provider", ops.down),
    ENV("revive", "Arrancar el provider", ops.up),
    ENV("breakA", "Se estropea el fichero de A", breakFile("provider", "A")),
    ENV("mute", "El player no confirma", setMute(true)),
    ENV("unmute", "El player se recupera", setMute(false)),
  ];

  const n = lease ? "4" : "3";
  return {
    id: `e${n}`, num: n, files: { r: `soluciones/e${n}/media_render.py`, p: `soluciones/e${n}/media_provider.py`, g: "spotifice_v0/gst_player.py" },
    world, actions,
    areas: lease ? ["control render player clock", "users provider provider provider", "s1 s2 s3 s3"] : ["users control render player", "provider s1 s2 s3"],
    links: [["control", "render"], ["control", "provider"], ["render", "provider"], ["render", "player"], ["provider", "users"], ...SLOTS.map((s) => ["provider", s])],
    dynamicLinks: (s) => [...(s.render.session ? [["render", s.render.session]] : []), ...(s.control.session ? [["control", s.control.session]] : [])],
    flow: (s) => (s.render.session && s[s.render.session].stream && s.player.pipeline ? [s.render.session, "render", "player"] : null),
    cards: (s) => [
      { id: "control", icon: "control", title: "MediaControl", sub: "cliente", up: true, rows: [["sesión", s.control.session ? s.control.session.toUpperCase() : "None"]] },
      { id: "render", icon: "render", title: "MediaRender", sub: "mediaRender0:tcp -p 10001", up: s.render.up, code: "MediaRenderI", badge: s.player.pipeline ? "SONANDO" : "PARADO",
        rows: [["current_track", s.render.track || "None"], ["provider", s.render.provider || "None"], ["session", s.render.session ? s.render.session.toUpperCase() : "None"], ...(lease ? [["renovación", s.render.up ? `cada ${RENEW} s` : "—"]] : [])] },
      playerCard(s.player),
      (() => {
        const card = providerCard("provider", s.provider);
        card.rows.pop();
        const open = SLOTS.filter((id) => s[id].alive).map((id) => id.toUpperCase());
        card.rows.push(["sesiones", open.length ? open.join(" ") : "ninguna"]);
        if (lease) card.rows.push(["revisión", `cada ${REAP} s`]);
        return card;
      })(),
      { id: "users", icon: "files", title: "users.json", sub: "usuario → salt y digest", up: true, rows: Object.keys(USERS).map((u) => [u, "salt · md5"]) },
      ...SLOTS.map((id) => sessionCard(id, s[id], s)),
      ...(lease ? [{ id: "clock", icon: "clock", title: "Tiempo", sub: "reloj de la simulación", up: true, rows: [["t", `${s.clock.t} s`], ["timeout", `${TIMEOUT} s`]] }] : []),
    ],
    summary: (s) => [s.render.track, !!s.render.provider, s.render.session, s.player.pipeline, s.control.session, SLOTS.map((id) => (s[id].alive ? `${id}:${s[id].user}:${s[id].stream?.track || "-"}` : "")).join("|")],
  };
}
