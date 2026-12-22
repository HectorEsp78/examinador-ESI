#!/usr/bin/env python3
"""Contrasta el simulador con las soluciones reales de los ejercicios.

El simulador (app/js/sim) reproduce en JavaScript la lógica de los sirvientes. Este script
repite las mismas acciones sobre los sirvientes de verdad, con ZeroC Ice, y compara el
resultado de cada una (valor o excepción) y el estado en que queda todo:

    python3 tools/sim_contraste.py e1        # un ejercicio (e0 a e6)
    python3 tools/sim_contraste.py           # todos, en varios procesos (un minuto)

Solo se sustituyen el audio (GstPlayer y StreamedFile), que aquí son tres bloques por
pista, y el reloj de los hilos periódicos, para no esperar de verdad.
Necesita recursos/, que no se sube al repositorio. IceGrid se probó aparte, en vivo.
"""
import importlib
import json
import logging
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "recursos"
DIRS = {"e0": SRC / "icegrid/spotifice", **{f"e{n}": SRC / f"soluciones/e{n}" for n in range(1, 7)}}
BAD = set()
RID = "mediaRender0"


class Clock:
    """Reloj falso: los hilos periódicos despiertan de uno en uno, en orden de creación."""

    def __init__(self):
        self.now = 0
        self.cond = threading.Condition()
        self.parked = {}

    def reset(self):
        with self.cond:
            self.now = 0
            self.parked.clear()
            self.cond.notify_all()

    def monotonic(self):
        return self.now

    def advance(self, secs, settle=0):
        with self.cond:
            self.now += secs
            for event in list(self.parked):
                if self.parked[event] <= self.now:
                    self.parked[event] = None
                    self.cond.notify_all()
                    self.cond.wait_for(lambda: event.done or (self.parked[event] or 0) > self.now, 5)
                    if settle:
                        self.cond.release()
                        time.sleep(settle)
                        self.cond.acquire()


CLOCK = Clock()


class FakeEvent:
    def __init__(self):
        self.done = False

    def wait(self, period):
        with CLOCK.cond:
            CLOCK.parked[self] = CLOCK.now + period
            CLOCK.cond.notify_all()
            # Si la prueba ha terminado, su reloj se vació y el hilo tiene que acabar
            CLOCK.cond.wait_for(lambda: self.done or CLOCK.parked.get(self) is None)
            return self.done or self not in CLOCK.parked

    def set(self):
        with CLOCK.cond:
            self.done = True
            CLOCK.parked.pop(self, None)
            CLOCK.cond.notify_all()


def fake_threading():
    return SimpleNamespace(**{**vars(threading), "Event": FakeEvent})


class FakePlayer:
    """Mismo contrato que GstPlayer, sin GStreamer."""

    def __init__(self):
        self.pipeline = None
        self.mute = False
        self.ok = False

    def play(self, read_chunk, on_track_exhausted=None):
        self.read_chunk, self.exhausted = read_chunk, on_track_exhausted or (lambda: None)
        self.ok = not self.mute
        if self.ok:
            self.pipeline = "PLAYING"

    def confirm_play_starts(self):
        return self.ok

    def is_playing(self):
        return self.pipeline is not None

    def stop(self):
        if not self.mute:
            self.pipeline = None
        return not self.mute

    def _set(self, state):
        if self.mute or not self.pipeline:
            return False
        self.pipeline = state
        return True

    def pause(self):
        return self._set("PAUSED")

    def resume(self):
        return self._set("PLAYING")

    def chunk(self):
        if self.pipeline != "PLAYING":
            return "nada"
        data = self.read_chunk(4096)
        if data is None:
            self.pipeline = None
            return "abortado"
        if not data:
            self.pipeline = None
            t = threading.Thread(target=self.exhausted)
            t.start()
            t.join()
            return "fin"
        return "bloque"


class Bench:
    """Un despliegue real (control, render y provider) para una secuencia de acciones."""

    def __init__(self, ex, Ice, mp, mr, tmp):
        self.ex, self.Ice, self.mp, self.mr, self.tmp = ex, Ice, mp, mr, tmp
        self.S = mr.Spotifice
        BAD.clear()
        BAD.add("D")
        CLOCK.reset()
        self.ctl = Ice.initialize()
        self.player = FakePlayer()
        self.pic = self.ric = None
        self.port, self.adapters = {}, {}
        self.sessions, self.session = {}, None
        self.start_provider()
        self.start_render()

    def proxy(self, name, cls):
        return cls.uncheckedCast(self.ctl.stringToProxy(f"{name}:tcp -h 127.0.0.1 -p {self.port[name]} -t 3000"))

    def serve(self, name, servant):
        ic = self.Ice.initialize(["x", "--Ice.Warn.Dispatch=0"])
        endpoint = f"tcp -h 127.0.0.1 -p {self.port.get(name, 0)}"
        adapter = ic.createObjectAdapterWithEndpoints(name, endpoint)
        adapter.add(servant, ic.stringToIdentity(name))
        adapter.activate()
        self.adapters[name] = adapter
        if name not in self.port:
            self.port[name] = adapter.getEndpoints()[0].getInfo().port
        return ic

    def start_provider(self):
        if self.pic:
            return
        media = self.tmp / "media"
        args = [self.tmp / "playlists"] if self.ex == "e2" else ["users.json"] if self.ex in ("e3", "e4") else []
        self.provider = self.mp.MediaProviderI(media, *args)
        self.pic = self.serve("mediaProvider0", self.provider)

    def stop_provider(self):
        if self.pic:
            self.pic.destroy()
            self.pic = None
            if self.ex == "e4":
                self.provider.shutdown()

    def start_render(self):
        if self.ric:
            return
        self.render = self.mr.MediaRenderI(self.player)
        self.ric = self.serve(RID, self.render)

    def stop_render(self):
        self.ric.destroy()
        self.ric = None
        mute, self.player.mute = self.player.mute, False
        self.player.stop()
        self.player.mute = mute
        self.render.shutdown()

    def close(self):
        self.stop_provider()
        if self.ric:
            self.ric.destroy()
            if self.ex == "e4":
                self.render.shutdown()
        self.ctl.destroy()

    # --- acciones ---
    def run(self, a):
        S = self.S
        r, p = self.proxy(RID, S.MediaRenderPrx), self.proxy("mediaProvider0", S.MediaProviderPrx)
        secure = self.ex in ("e3", "e4")

        def finish():
            gen = getattr(self.render, "generation", None)
            for _ in range(12):
                if self.player.chunk() != "bloque" or (self.ex == "e2" and self.render.generation != gen):
                    break

        def auth(user, password, render=r):
            s = p.authenticate(render, user, password)
            free = [f"s{i}" for i in (1, 2, 3)]
            slot = next((x for x in free if x not in self.sessions), None)
            if slot is None:
                held = [self.session, self.render.session]
                slot = next(x for x in free if self.sessions[x] not in held and not p.is_valid_session(self.sessions[x]))
            self.sessions[slot] = self.session = s
            return slot.upper()

        def with_session(fn):
            return fn(self.session) if self.session else "sin sesión"

        def swap():
            if not self.session:
                return "sin sesión"
            keys = sorted(self.sessions)
            here = next(k for k in keys if self.sessions[k] == self.session)
            key = keys[(keys.index(here) + 1) % len(keys)]
            self.session = self.sessions[key]
            return key.upper()

        def wait(secs):
            for _ in range(secs // 5):
                CLOCK.advance(5)

        def status():
            s = r.get_status()
            return f"{s.state}, {s.current_track.id if s.current_track else None}, repeat={s.is_repeating}"

        def track():
            t = r.get_current_track()
            return t and t.id

        table = {
            "bind": lambda: r.bind_media_provider(p, self.session) if secure else r.bind_media_provider(p),
            "bindNull": lambda: r.bind_media_provider(p, None) if secure else r.bind_media_provider(None),
            "unbind": r.unbind_media_provider, "play": r.play, "stop": r.stop,
            "pause": lambda: r.pause(), "previous": lambda: r.previous(), "next": lambda: r.next(),
            "repeatOn": lambda: r.set_repeat(True), "repeatOff": lambda: r.set_repeat(False),
            "status": status, "current": track,
            "tracks": lambda: "[" + ", ".join(t.id for t in p.get_all_tracks()) + "]",
            "all": lambda: "[" + ", ".join(sorted(x.id for x in p.get_all_playlists())) + "]",
            "chunk": self.player.chunk, "finish": finish,
            "kill": self.stop_provider, "revive": self.start_provider,
            "renderDown": lambda: self.stop_render() if self.ric else None, "renderUp": self.start_render,
            "breakA": lambda: BAD.add("A"),
            "mute": lambda: setattr(self.player, "mute", True), "unmute": lambda: setattr(self.player, "mute", False),
            "auth": lambda: auth("user", "secret"), "auth2": lambda: auth("jdoe", "jdoe123"),
            "authBad": lambda: auth("user", "mala"), "authNo": lambda: auth("nadie", "secret"),
            "authNull": lambda: auth("user", "secret", None), "swap": swap,
            "info": lambda: with_session(lambda s: s.get_user_info().fullname),
            "close": lambda: with_session(lambda s: s.close()),
            "alive": lambda: with_session(lambda s: s.is_alive()),
            "renew": lambda: with_session(lambda s: s.renew()),
            "steal": lambda: with_session(lambda s: len(s.get_chunk(4096))),
            "valid": lambda: p.is_valid_session(self.session), "validNull": lambda: p.is_valid_session(None),
            "wait60": lambda: wait(60), "wait310": lambda: wait(310),
        }
        if a in table:
            return table[a]()
        if a.startswith("loadP"):
            return r.load_playlist(a[4:])
        assert a.startswith("load"), a
        return r.load_track(a[4:])

    def state(self):
        r, p, pl = self.render, self.provider, self.player.pipeline
        cur = r.current_track and r.current_track.id
        if self.ex in ("e3", "e4"):
            if not self.ric:
                cur, bound, held = None, False, None
            else:
                bound, held = bool(r.provider), r.session
            name = lambda s: next((k for k, v in self.sessions.items() if s and v.ice_getIdentity() == s.ice_getIdentity()), None)
            parts = []
            for k in ("s1", "s2", "s3"):
                servant = None
                if k in self.sessions and self.pic:
                    servant = self.find_session(self.sessions[k])
                parts.append(f"{k}:{servant.user.username}:{servant.stream.track.id if servant.stream else '-'}" if servant else "")
            return [cur, bound, name(held), pl, name(self.session), "|".join(parts)]
        stream = p.active_streams.get(RID) if self.pic else None
        stream = stream and stream.track.id
        if self.ex == "e0":
            return [cur, bool(r.provider), pl, stream]
        if self.ex == "e1":
            return [str(r.state), cur, "".join(r.history), r.repeat, bool(r.provider), pl, stream]
        return [cur, r.playlist and r.playlist.id, r.index if r.playlist else None, r.repeat, bool(r.provider), pl, stream]

    def find_session(self, proxy):
        return self.adapters["mediaProvider0"].find(proxy.ice_getIdentity())


def patch(ex, Ice, tmp):
    mp, mr = importlib.import_module("media_provider"), importlib.import_module("media_render")
    S = mr.Spotifice

    class Stream:
        def __init__(self, info, path):
            if info.id in BAD:
                raise S.IOError(info.id, "Error opening media file: roto")
            self.track, self.left = info, 3

        def read(self, size):
            self.left -= 1
            return b"x" * size if self.left >= 0 else b""

        def close(self):
            pass

    mp.StreamedFile = Stream
    mp.metadata.identify = lambda path: Path(path).stem
    mp.metadata.title = lambda path: Path(path).stem
    if ex == "e4":
        for mod in (mp, mr):
            mod.threading = fake_threading()
        mp.monotonic = CLOCK.monotonic
    (tmp / "media").mkdir()
    for t in "ABCD":
        (tmp / "media" / f"{t}.mp3").touch()
    lists = tmp / "playlists"
    lists.mkdir()
    for name, pid, ids in (("1", "P1", "ABC"), ("2", "P2", "BZDC"), ("3", "P3", "YZ"), ("5", "P5", "A")):
        date = "2025/01/01" if name == "5" else "01-02-2025"
        (lists / f"{name}.playlist").write_text(json.dumps({"id": pid, "track_ids": list(ids), "created_at": date}))
    (lists / "4.playlist").write_text("{rota")
    return mp, mr


def shown(value):
    return "" if value is None else str(value)


def outcome(Ice, fn):
    try:
        return {"ok": True, "value": shown(fn())}
    except Ice.UserException as e:
        return {"ok": False, "exc": type(e).__name__, "reason": getattr(e, "reason", "")}
    except Ice.LocalException as e:
        return {"ok": False, "exc": type(e).__name__, "reason": ""}


def same(want, got):
    if want["ok"] != got["ok"]:
        return False
    if want["ok"]:
        return want["value"] == got["value"] or (want["value"] == "None" and got["value"] == "")
    if want["exc"] != got["exc"]:
        return False
    return want["exc"].startswith("Unknown") or got["reason"].startswith(want["reason"])


def compare(ex, bench, sequences, settle=0):
    import Ice
    bad = checked = 0
    for seq in sequences:
        b = bench()
        try:
            for i, want in enumerate(seq["steps"]):
                got = outcome(Ice, lambda: b.run(want["action"]))
                state = b.state()
                limit = time.monotonic() + settle
                while state != want["state"] and time.monotonic() < limit:
                    time.sleep(0.03)
                    state = b.state()
                checked += 1
                if not same(want, got) or state != want["state"]:
                    bad += 1
                    print(f"  ✗ {ex} «{seq['name']}» paso {i + 1} ({want['action']})\n"
                          f"      simulador: { {k: v for k, v in want.items() if k not in ('action', 'state')} } {want['state']}\n"
                          f"      real:      {got} {state}")
                    break
        finally:
            b.close()
    print(f"{ex}: {len(sequences)} secuencias, {checked} acciones contrastadas, {bad} diferencias", flush=True)
    return bad


def main(ex):
    logging.disable(logging.CRITICAL)
    expected = json.loads(subprocess.check_output(["node", str(ROOT / "tools/sim_trazas.mjs"), "esperado", ex]))[ex]
    os.chdir(DIRS[ex])
    sys.path.insert(0, ".")
    import Ice
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        if ex in ("e5", "e6"):
            import sim_contraste_storm as storm
            return storm.main(ex, expected, tmp)
        mp, mr = patch(ex, Ice, tmp)
        return compare(ex, lambda: Bench(ex, Ice, mp, mr, tmp), expected)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        sys.exit(1 if main(sys.argv[1]) else 0)
    # e5 y e6 esperan mucho a IceStorm: se reparten entre varios procesos
    parts = [(ex, None) for ex in DIRS if ex < "e5"] + [(ex, f"{i}/8") for ex in ("e5", "e6") for i in range(8)]
    jobs = [subprocess.Popen([sys.executable, __file__, ex], env={**os.environ, **({"SIM_PARTE": p} if p else {})}) for ex, p in parts]
    sys.exit(max([j.wait() for j in jobs]))
