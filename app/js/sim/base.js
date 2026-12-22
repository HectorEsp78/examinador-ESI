/* Render del proyecto base: lo usan tal cual los ejercicios 5 y 6 y el despliegue de IceGrid. */
import { raise } from "./engine.js";
import { TRACKS, closeStream, finish, getTrackInfo, openStream, player, readChunk } from "./comun.js";

export const T_LOAD = ["BadReference", "IOError", "PlayerError", "StreamError", "TrackError"];
const R = (name, ...hl) => ["r", `MediaRenderI.${name}`, ...hl];

export const newRender = (where = "mediaRender0:tcp -p 10001") => ({ name: "MediaRender", where, up: true, provider: null, track: null });

/* resolve(w, proxy): objeto que atiende de verdad (con IceGrid lo decide el locator).
 * chunkFn: función del render que lee los bloques. before(w): localizar al render. */
export function baseRender({ resolve = (w, proxy) => proxy, chunkFn = "read_chunk", before = () => {} } = {}) {
  const invoke = (w, op, args, throws, text, fn, back) => {
    before(w);
    return w.call("control", "render", op, { args, throws, text, back, code: R(op, `def ${op}`) }, fn);
  };

  const ensureBound = (w) => {
    if (w.s.render.provider) return;
    w.at("render", "self.provider es None: no hay provider vinculado.", R("ensure_provider_bound", "raise"));
    raise("BadReference", "No MediaProvider bound");
  };

  function stopImpl(w) {
    if (w.s.render.provider) closeStream(w, resolve(w, w.s.render.provider));
    if (!player.stop(w)) raise("PlayerError", "Failed to confirm stop");
    w.log("render", "INFO", "Stopped");
  }

  function playImpl(w) {
    const r = w.s.render;
    ensureBound(w);
    if (!r.track) {
      w.at("render", "No hay ninguna pista cargada.", R("play", "No track loaded"));
      raise("TrackError", "No track loaded");
    }
    if (player.isPlaying(w)) {
      w.at("render", "El player ya tiene un pipeline: hay algo sonando.", R("ensure_player_stopped", "raise"));
      raise("PlayerError", "Already playing");
    }
    openStream(w, resolve(w, r.provider), r.track, "play");
    w.s.player.source = r.provider; // read_chunk queda ligado al proxy con el que se empezó
    if (!player.play(w, r.track)) raise("PlayerError", "Failed to confirm playback");
  }

  const ops = {
    bind: (pid, shown) => (w) => {
      const label = shown || (pid && w.s[pid]?.id) || "mediaProvider0";
      return invoke(w, "bind_media_provider", [pid === null ? null : label], ["BadReference"], "El control entrega al render el proxy del provider.", () => {
        if (pid === null) {
          w.at("render", "El código base no comprueba None: None.ice_timeout(500) falla con AttributeError.", R("bind_media_provider", "ice_timeout"));
          raise("AttributeError", "'NoneType' object has no attribute 'ice_timeout'");
        }
        try {
          const target = resolve(w, pid);
          w.call("render", target, "ice_ping", { text: "El render comprueba que el provider responde, con un plazo de 500 ms.", code: R("bind_media_provider", "ice_timeout(500)", "ice_ping") }, () => {});
        } catch (e) {
          if (e.type !== "ConnectionRefusedException") throw e;
          raise("BadReference", "MediaProvider not reachable");
        }
        w.s.render.provider = pid;
        w.at("render", "Guarda el proxy del provider.", R("bind_media_provider", "self.provider = media_provider"));
        w.log("render", "INFO", `Bound to MediaProvider '${label}'`);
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
      w.at("render", "provider = None. La pista actual se conserva.", R("unbind_media_provider", "self.provider = None"));
    }),
    load: (id) => (w) => invoke(w, "load_track", [id], T_LOAD, `El control pide cargar la pista ${id}.`, () => {
      ensureBound(w);
      const playing = player.isPlaying(w);
      w.at("render", playing ? "keep_playing_state(): está sonando, así que para primero y reproducirá al final." : "keep_playing_state(): no suena nada, solo cambiará la pista.", R("keep_playing_state", "playing = self.player.is_playing()"));
      if (playing) stopImpl(w);
      try {
        getTrackInfo(w, resolve(w, w.s.render.provider), id);
        w.s.render.track = id;
        w.at("render", `La pista actual pasa a ser ${id}.`, R("load_track", "self.current_track ="));
      } finally {
        if (playing) {
          w.at("render", `El bloque finally vuelve a reproducir ${w.s.render.track}, también si la carga ha fallado.`, R("keep_playing_state", "finally", "self.play(current)"));
          playImpl(w);
        }
      }
      w.log("render", "INFO", `Current track set to: ${TRACKS[id] || id}`);
    }),
    current: (w) => invoke(w, "get_current_track", [], [], "El control consulta la pista actual.", () => w.s.render.track, "Devuelve un TrackInfo, o None si no hay pista."),
    play: (w) => invoke(w, "play", [], T_LOAD, "El control pide reproducir.", () => playImpl(w)),
    stop: (w) => invoke(w, "stop", [], ["PlayerError"], "El control pide parar.", () => stopImpl(w)),
    chunk: (w) => player.needData(w, () => readChunk(w, () => resolve(w, w.s.player.source), chunkFn), null),
    finish: (w) => finish(w, ops.chunk),
  };
  return ops;
}

export const renderCard = (s, extra = []) => ({
  id: "render", icon: "render", title: "MediaRender", sub: s.render.where, up: s.render.up, code: "MediaRenderI",
  badge: s.player.pipeline ? "SONANDO" : "PARADO",
  rows: [["current_track", s.render.track || "None"], ["provider", s.render.provider ? s[s.render.provider]?.where.split(":")[0] || "mediaProvider" : "None"], ...extra],
});
