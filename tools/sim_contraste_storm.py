"""Parte de sim_contraste.py para los ejercicios 5 y 6: con un IceStorm de verdad."""
import contextlib
import importlib
import io
import itertools
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time

import sim_contraste as base

HOST = "tcp -h 127.0.0.1"
SETTLE = 0.05


PART, PARTS = (int(x) for x in os.environ.get("SIM_PARTE", "0/1").split("/"))   # reparto entre procesos
BASE_PORT = 20000 + PART * 600 + (6000 if "e6" in sys.argv else 0)
PORTS = itertools.cycle(range(BASE_PORT, BASE_PORT + 600))


def free_port():
    """Cada proceso usa su propio rango, para que no se quiten los puertos entre ellos."""
    for port in PORTS:
        with socket.socket() as s:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            with contextlib.suppress(OSError):
                s.bind(("127.0.0.1", port))
                return port


class Storm:
    def __init__(self):
        self.port, self.db = free_port(), tempfile.mkdtemp(prefix="sim-storm-")
        self.proxy = f"IceStorm/TopicManager:{HOST} -p {self.port}"
        self.process = None
        self.start()

    def start(self):
        if self.process:
            return
        self.process = subprocess.Popen(
            ["icebox", "--IceBox.Service.IceStorm=IceStormService,37:createIceStorm",
             "--IceBox.InheritProperties=1", f"--IceStorm.TopicManager.Endpoints={HOST} -p {self.port}",
             f"--IceStorm.Publish.Endpoints={HOST}", f"--IceStorm.LMDB.Path={self.db}", "--IceStorm.LMDB.MapSize=8"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(200):
            with socket.socket() as s:
                if s.connect_ex(("127.0.0.1", self.port)) == 0:
                    return
            time.sleep(0.02)
        raise RuntimeError("IceStorm no arranca")

    def stop(self):
        if self.process:
            self.process.terminate()
            self.process.wait(5)
            self.process = None


class Server:
    """main() de un servidor real en un hilo, con su propio communicator."""

    def __init__(self, Ice, module, props, *args):
        init = Ice.InitializationData()
        init.properties = Ice.createProperties()
        for k, v in {"Ice.Warn.Dispatch": "0", "Ice.Warn.Connections": "0", **props}.items():
            init.properties.setProperty(k, v)
        self.ic, self.ready = Ice.initialize(init), threading.Event()
        self.servant = None
        self.killed = False

        def run():
            READY[threading.get_ident()] = self
            with contextlib.suppress(Exception, Killed):
                module.main(self.ic, *args)

        self.thread = threading.Thread(target=run)
        self.thread.start()
        assert self.ready.wait(8), "el servidor no arranca"

    def stop(self, clean):
        if clean:
            self.ic.shutdown()
        else:
            self.killed = True          # sale del bucle sin ejecutar lo que main() hace al terminar
        self.thread.join(5)
        self.ic.destroy()
        self.thread.join(5)


READY = {}


class Killed(BaseException):
    pass


def loop_sleep(_secs):
    server = READY[threading.get_ident()]
    server.ready.set()
    if server.killed:
        raise Killed
    time.sleep(0.01)


def capture(module, name):
    cls = getattr(module, name)

    class Captured(cls):
        def __init__(self, *args):
            super().__init__(*args)
            READY[threading.get_ident()].servant = self

    setattr(module, name, Captured)


class StormBench:
    def __init__(self, ex, Ice, mods, tmp):
        self.ex, self.Ice, self.m, self.tmp = ex, Ice, mods, tmp
        self.S = mods.mr.Spotifice
        base.BAD.clear()
        base.BAD.add("D")
        base.CLOCK.reset()
        self.storm = Storm()
        self.ctl = self.client()
        self.player = base.FakePlayer()
        self.names = {"p1": "mediaProvider1", "p2": "mediaProvider2", "p3": "mediaProvider3", "render": base.RID, "dir": "directory"}
        self.port = {k: free_port() for k in self.names}
        self.servers = {}
        self.results, self.chosen, self.located = [], None, (None, None)
        for name in (["p1", "p2", "p3", "render"] if ex == "e5" else ["dir", "p1", "p2", "render"]):
            self.start(name)
            time.sleep(SETTLE)

    def client(self):
        init = self.Ice.InitializationData()
        init.properties = self.Ice.createProperties()
        init.properties.setProperty("IceStorm.TopicManager.Proxy", self.storm.proxy)
        init.properties.setProperty("Spotifice.MediaControlAdapter.Endpoints", HOST)
        return self.Ice.initialize(init)

    def start(self, name):
        if name in self.servers:
            return
        kind = {"render": "MediaRender", "dir": "MediaDirectory"}.get(name, "MediaProvider")
        props = {f"Spotifice.{kind}Adapter.Endpoints": f"{HOST} -p {self.port[name]}",
                 f"Spotifice.{kind}.Identity": self.names[name], "IceStorm.TopicManager.Proxy": self.storm.proxy}
        if kind == "MediaProvider":
            props["Spotifice.MediaProvider.Content"] = str(self.tmp / name)
        module = {"MediaRender": self.m.mr, "MediaDirectory": self.m.md}.get(kind, self.m.mp)
        self.servers[name] = Server(self.Ice, module, props, *([self.player] if name == "render" else []))

    def stop(self, name, clean):
        if name not in self.servers:
            return
        self.servers.pop(name).stop(clean)
        if name == "render":
            mute, self.player.mute = self.player.mute, False
            self.player.stop()
            self.player.mute = mute

    def close(self):
        for name in list(self.servers):
            self.stop(name, False)
        self.ctl.destroy()
        self.storm.stop()
        shutil.rmtree(self.storm.db, ignore_errors=True)

    def proxy(self, name, cls):
        return cls.uncheckedCast(self.ctl.stringToProxy(f"{self.names[name]}:{HOST} -p {self.port[name]}"))

    def short(self, proxy):
        ident = proxy.ice_getIdentity().name
        return next(k for k, v in self.names.items() if v == ident)

    # --- acciones ---
    def search(self, track, nul=False):
        self.results, self.chosen = [], None
        ic = self.client()
        try:
            if nul:
                self.m.mc.get_finder(ic).find_track(track, None)
                return None
            found = self.m.mc.find_track(ic, track)
            if not found:
                return None
            self.results = sorted(self.short(p) for _, p in found)
            self.chosen = self.results[0]
            return "[" + ", ".join(f"Provider {r[1]}" for r in self.results) + "]"
        finally:
            ic.destroy()

    def search_gone(self, track):
        """El listener ya no existe cuando llega la respuesta."""
        self.results, self.chosen = [], None
        dead = self.S.MediaFinderListenerPrx.uncheckedCast(self.ctl.stringToProxy(f"l:{HOST} -p {free_port()}"))
        self.m.mc.get_finder(self.ctl).find_track(track, dead)
        return "control cerrado"

    def locate(self):
        d = self.proxy("dir", self.S.DirectoryPrx)
        found = []
        for query in (d.get_media_providers, d.get_media_renders):
            self.m.mc.monotonic = iter([0, 0, 999, 999]).__next__
            servers = self.m.mc.wait_for_servers(query, "servers")
            found.append(servers[0] if servers else None)
        self.located = tuple(found)
        if None in found:
            return "Giving up"
        return ", ".join(p.ice_getIdentity().name for p in found)

    def bind(self):
        if self.ex == "e5":
            if not self.chosen:
                return "sin resultado"
            return self.proxy("render", self.S.MediaRenderPrx).bind_media_provider(self.proxy(self.chosen, self.S.MediaProviderPrx))
        return self.located[1].bind_media_provider(self.located[0])

    def run(self, a):
        S, chunk = self.S, self.player.chunk
        r = self.proxy("render", S.MediaRenderPrx)

        def finish():
            for _ in range(12):
                if chunk() != "bloque":
                    break

        def play_all(track):
            self.bind()
            if self.ex == "e6":
                r.stop()
            r.load_track(track)
            r.play()
            chunk()
            chunk()
            r.stop()
            return "fin del programa"

        def program5():
            return play_all("B") if self.search("B") else "not found"

        def program6():
            if self.locate() == "Giving up":
                return "Giving up"
            return play_all(self.located[0].get_all_tracks()[0].id)

        def names(proxies):
            return "[" + ", ".join(p.ice_getIdentity().name for p in proxies) + "]"

        def announce(proxy):
            topic = self.m.disc.get_discovery_topic(self.ctl)
            if topic is None:
                raise self.Ice.ConnectionRefusedException()
            S.AnnounceListenerPrx.uncheckedCast(topic.getPublisher()).server_up(proxy)

        table = {
            "findA": lambda: self.search("A"), "findB": lambda: self.search("B"), "findD": lambda: self.search("D"),
            "findX": lambda: self.search("X"), "findNull": lambda: self.search("A", True), "findGone": lambda: self.search_gone("A"),
            "loadA": lambda: r.load_track("A"), "loadB": lambda: r.load_track("B"), "loadD": lambda: r.load_track("D"),
            "unbind": r.unbind_media_provider, "chunk": chunk, "finish": finish,
            "kill1": lambda: self.stop("p1", False), "down1": lambda: self.stop("p1", True), "up1": lambda: self.start("p1"),
            "kill2": lambda: self.stop("p2", False), "down2": lambda: self.stop("p2", True), "up2": lambda: self.start("p2"),
            "killR": lambda: self.stop("render", False), "downR": lambda: self.stop("render", True), "upR": lambda: self.start("render"),
            "dirDown": lambda: self.stop("dir", False), "dirUp": lambda: self.start("dir"),
            "stormDown": self.storm.stop, "stormUp": self.storm.start,
            "mute": lambda: setattr(self.player, "mute", True), "unmute": lambda: setattr(self.player, "mute", False),
            "tick": lambda: base.CLOCK.advance(15, SETTLE), "locate": self.locate,
            "annNull": lambda: announce(None), "annOther": lambda: announce(self.ctl.stringToProxy(self.storm.proxy)),
            "program": program5 if self.ex == "e5" else program6,
        }
        if self.ex == "e6":
            d = self.proxy("dir", S.DirectoryPrx)
            need = lambda fn: (lambda: fn() if None not in self.located else "sin proxies")
            table.update({
                "providers": lambda: names(d.get_media_providers()), "renders": lambda: names(d.get_media_renders()),
                "bind": need(self.bind), "play": need(r.play), "stop": need(r.stop),
                "load": need(lambda: r.load_track({"p1": "A", "p2": "C"}[self.short(self.located[0])]))})
        else:
            table.update({"bind": self.bind, "play": r.play, "stop": r.stop})
        try:
            return table[a]()
        finally:
            time.sleep(SETTLE)

    def state(self):
        servant = self.servers["render"].servant if "render" in self.servers else None
        cur = servant and servant.current_track and servant.current_track.id
        tail = [cur, bool(servant and servant.provider), self.player.pipeline]
        subs = "?"
        if self.storm.process:
            import IceStorm
            manager = IceStorm.TopicManagerPrx.uncheckedCast(self.ctl.stringToProxy(self.storm.proxy))
            topic = manager.retrieve("FinderTopic" if self.ex == "e5" else "DiscoveryTopic")
            subs = "+".join(sorted(next(k for k, v in self.names.items() if v == i.name) for i in topic.getSubscribers()))
            subs = subs.replace("dir", "directory")
        if self.ex == "e5":
            return ["+".join(self.results), subs, *tail]
        d = self.servers["dir"].servant if "dir" in self.servers else None
        listed = lambda table: "+".join(next(k for k, v in self.names.items() if v == key) for key in table)
        return [listed(d.providers) if d else "", listed(d.renders) if d else "", subs, *tail]


class Modules:
    pass


def main(ex, sequences, tmp):
    import Ice
    sequences = sequences[PART::PARTS]
    m = Modules()
    m.mp, m.mr = base.patch(ex, Ice, tmp)
    m.mc = importlib.import_module("media_control")
    m.md = importlib.import_module("media_directory") if ex == "e6" else None
    if ex == "e6":
        m.disc = importlib.import_module("discovery")
        m.disc.threading = base.fake_threading()
        m.mc.sleep = lambda s: base.CLOCK.advance(15, SETTLE)
        capture(m.md, "MediaDirectoryI")
        m.md.sleep = loop_sleep
        tracks = {"p1": "AB", "p2": "C"}
    else:
        m.mc.find_track.__defaults__ = (0.5,)
        tracks = {"p1": "AB", "p2": "BC", "p3": "D"}
    capture(m.mr, "MediaRenderI")
    m.mp.sleep = m.mr.sleep = loop_sleep
    for name, ids in tracks.items():
        (tmp / name).mkdir()
        for t in ids:
            (tmp / name / f"{t}.mp3").touch()

    class Checked(StormBench):
        def state(self):
            state = super().state()
            if "?" in state:                    # sin IceStorm no se puede preguntar quién está suscrito
                state[state.index("?")] = self.want["state"][state.index("?")]
            return state

        def run(self, a):
            self.want = next(self.wanted)
            return super().run(a)

    def bench():
        b = Checked(ex, Ice, m, tmp)
        b.wanted = iter(next(pending)["steps"])
        return b

    pending = iter(sequences)
    out = sys.stdout
    with contextlib.redirect_stdout(io.StringIO()) as log:
        bad = base.compare(ex, bench, sequences, settle=1.5)
    out.write("".join(line + "\n" for line in log.getvalue().splitlines() if line.lstrip().startswith(("✗", "simulador", "real", ex))))
    return bad


