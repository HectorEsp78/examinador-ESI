#!/usr/bin/env python3
"""Fragmentos de código real que acompañan a la explicación de cada pregunta.

Cada pregunta de tools/lab_tests/*.json lleva en "c" una lista de referencias escritas a
mano, «fichero inicio-fin líneas_destacadas»:

    "c": ["e1r 189-198 195-198", "gp 85-95 93-94"]

El código sale de recursos/, que no se sube al repositorio. Por eso este script copia los
trozos citados en tools/lab_fragmentos.json, que sí se sube y es lo que lee
build_lab_tests.py. Hay que volver a ejecutarlo si cambia una referencia o una solución:

    python3 tools/lab_codigo.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BANKS = ROOT / "tools" / "lab_tests"
SRC = ROOT / "recursos"
OUT = ROOT / "tools" / "lab_fragmentos.json"
MAX_LINES = 20

BASE = "Proyecto base"
GRID = "IceGrid"
E7 = "IceGrid · ejercicio 7"


def _solution(n, **files):
    return {f"e{n}{k}": (f"soluciones/e{n}/{path}", f"Ejercicio {n}") for k, path in files.items()}


# alias: (ruta dentro de recursos/, procedencia que ve el alumno)
FILES = {
    "p0": ("spotifice_v0/media_provider.py", BASE),
    "r0": ("icegrid/spotifice/media_render.py", BASE),
    "c0": ("spotifice_v0/media_control.py", BASE),
    "s0": ("spotifice_v0/spotifice_v0.ice", BASE),
    "gp": ("spotifice_v0/gst_player.py", BASE),
    "gt": ("spotifice_v0/gst_transcoder.py", BASE),
    "md": ("spotifice_v0/metadata.py", BASE),
    **_solution(1, r="media_render.py", c="media_control.py", s="spotifice_v1.ice",
                t="test/test_render_v1.py", pc="provider.config", rc="render.config", cc="control.config"),
    **_solution(2, p="media_provider.py", r="media_render.py", s="spotifice_v2.ice",
                t="test/test_playlists.py", pc="provider.config", mk="Makefile",
                pl="playlists/portal2-vol1.playlist"),
    **_solution(3, p="media_provider.py", r="media_render.py", c="media_control.py",
                s="spotifice_v3.ice", t="test/test_auth.py", tp="test/test_provider.py",
                u="users.json", pc="provider.config", cc="control.config"),
    **_solution(4, p="media_provider.py", r="media_render.py", c="media_control.py",
                s="spotifice_v4.ice", t="test/test_lease.py", pc="provider.config",
                rc="render.config"),
    **_solution(5, p="media_provider.py", r="media_render.py", c="media_control.py",
                s="spotifice_v5.ice", t="test/test_finder.py", srv="test/icestorm_server.py",
                pc="provider.config", cc="control.config", ib="icebox.config",
                **{"is": "icestorm.config"}, mk="Makefile"),
    **_solution(6, p="media_provider.py", r="media_render.py", c="media_control.py",
                m="media_directory.py", d="discovery.py", s="spotifice_v6.ice",
                t="test/test_directory.py", pc="provider.config", rc="render.config",
                cc="control.config", dc="directory.config"),
    "d1": ("icegrid/descriptores/escenario1.xml", GRID),
    "d3": ("icegrid/descriptores/escenario3.xml", GRID),
    "d4": ("icegrid/descriptores/escenario4.xml", GRID),
    "d6": ("icegrid/multimaquina/escenario6.xml", GRID),
    "d7": ("icegrid/descriptores/escenario7.xml", GRID),
    "d8": ("icegrid/descriptores/escenario8.xml", GRID),
    "ex7": ("icegrid/descriptores/ejercicio7.xml", E7),
    "n1": ("icegrid/config/node1.config", GRID),
    "n2": ("icegrid/config/node2.config", GRID),
    "rep": ("icegrid/config/replica1.config", GRID),
    "ctl": ("icegrid/config/control.config", GRID),
    "ans": ("icegrid/ansible/distribuir.yml", GRID),
    "multi": ("icegrid/spotifice/media_provider_multi.py", GRID),
    "igmk": ("icegrid/Makefile", GRID),
    "lib": ("icegrid/pruebas/lib.sh", GRID),
    "probar": ("icegrid/pruebas/probar.sh", GRID),
    "res1": ("icegrid/pruebas/resultados/escenario1.txt", "Salida real de la prueba"),
    "res3": ("icegrid/pruebas/resultados/escenario3.txt", "Salida real de la prueba"),
    "res4": ("icegrid/pruebas/resultados/escenario4.txt", "Salida real de la prueba"),
    "res7": ("icegrid/pruebas/resultados/escenario7.txt", "Salida real de la prueba"),
    "res8": ("icegrid/pruebas/resultados/escenario8.txt", "Salida real de la prueba"),
    "rese7": ("icegrid/pruebas/resultados/ejercicio7.txt", "Salida real de la prueba"),
}
LANGS = {".py": "py", ".ice": "ice", ".xml": "xml", ".config": "conf", ".yml": "conf",
         ".sh": "conf", ".json": "json", ".playlist": "json", ".txt": "out"}
REF = re.compile(r"(\w+) (\d+)-(\d+) (\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)")
# Lo que se publica no debe llevar rutas personales ni direcciones de la red de casa.
PRIVATE = re.compile(r"/home/|\b172\.\d+\.\d+\.\d+")


def parse(ref):
    """'e1r 189-198 195,197-198' -> ('e1r 189-198', 'e1r', 189, 198, [195, 197, 198])."""
    m = REF.fullmatch(ref)
    if not m:
        raise ValueError(f"referencia mal escrita: {ref!r}")
    alias, first, last = m[1], int(m[2]), int(m[3])
    marked = []
    for part in m[4].split(","):
        a, _, b = part.partition("-")
        marked += range(int(a), int(b or a) + 1)
    if alias not in FILES:
        raise ValueError(f"fichero desconocido: {ref!r}")
    if not first <= last or last - first >= MAX_LINES:
        raise ValueError(f"tramo vacío o de más de {MAX_LINES} líneas: {ref!r}")
    if marked != sorted(set(marked)) or not first <= marked[0] <= marked[-1] <= last:
        raise ValueError(f"líneas destacadas fuera del tramo: {ref!r}")
    return f"{alias} {first}-{last}", alias, first, last, marked


def extract(alias, first, last, _marked, ref):
    path, origin = FILES[alias]
    lines = (SRC / path).read_text(encoding="utf-8").splitlines()
    if last > len(lines):
        raise ValueError(f"{ref!r}: {path} solo tiene {len(lines)} líneas")
    lines = [re.sub(r"\x1b\[[\d;]*m", "", line).expandtabs(4).rstrip() for line in lines[first - 1:last]]
    if not lines[0] or not lines[-1]:
        raise ValueError(f"{ref!r}: empieza o acaba en una línea en blanco")
    if any(PRIVATE.search(line) for line in lines):
        raise ValueError(f"{ref!r}: contiene datos privados")
    indent = min(len(line) - len(line.lstrip()) for line in lines if line)
    name = Path(path).name
    return {"f": name, "w": origin, "n": first,
            "l": LANGS.get(Path(name).suffix, "conf"),
            "t": "\n".join(line[indent:] for line in lines)}


def main():
    snippets, errors = {}, []
    for bank in sorted(BANKS.glob("*.json")):
        questions = json.loads(bank.read_text(encoding="utf-8"))["questions"]
        for i, q in enumerate(questions, 1):
            for ref in q.get("c", []):
                try:
                    key, *where = parse(ref)
                    snippets[key] = extract(*where, ref)
                except (ValueError, OSError) as e:
                    errors.append(f"{bank.stem} P{i}: {e}")
    if errors:
        sys.exit("\n".join(errors))
    OUT.write_text(json.dumps(dict(sorted(snippets.items())), ensure_ascii=False, indent=1) + "\n",
                   encoding="utf-8")
    print(f"{len(snippets)} fragmentos escritos en {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
