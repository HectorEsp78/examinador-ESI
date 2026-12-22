#!/usr/bin/env python3
"""Código que enseña el simulador junto a cada paso.

Los modelos de app/js/sim citan funciones de las soluciones: ["r", "MediaRenderI.play",
"texto de la línea destacada", ...]. Este script pregunta con node qué funciones se usan en
algún caso, las copia de recursos/ a app/data/sim_code.json y comprueba que los textos
destacados existen. Hay que repetirlo si cambia un modelo o una solución:

    python3 tools/sim_codigo.py
"""
import ast
import json
import subprocess
import sys
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "recursos"
OUT = ROOT / "app" / "data" / "sim_code.json"


def functions(path):
    text = path.read_text(encoding="utf-8")
    if path.suffix != ".py":
        return {path.name: (1, text.rstrip("\n"))}
    lines, found = text.splitlines(), {}

    def visit(node, prefix):
        for child in ast.iter_child_nodes(node):
            if isinstance(child, ast.ClassDef):
                visit(child, f"{child.name}.")
            elif isinstance(child, ast.FunctionDef):
                first = min([child.lineno, *(d.lineno for d in child.decorator_list)])
                found[prefix + child.name] = (first, textwrap.dedent("\n".join(lines[first - 1:child.end_lineno])))

    visit(ast.parse(text), "")
    return found


def main():
    used = json.loads(subprocess.check_output(["node", str(ROOT / "tools/sim_trazas.mjs"), "codigo"]))
    out, errors = {}, []
    for ex, info in used.items():
        known = {alias: functions(SRC / path) for alias, path in info["files"].items()}
        out[ex] = {}
        for alias, name, *marks in info["refs"]:
            if name not in known[alias]:
                errors.append(f"{ex} {alias}: no existe {name}")
                continue
            first, text = known[alias][name]
            errors += [f"{ex} {alias} {name}: no aparece «{m}»" for m in marks if m not in text]
            path = Path(info["files"][alias])
            out[ex][f"{alias}:{name}"] = {"f": path.name, "n": first, "l": "py" if path.suffix == ".py" else "xml", "t": text}
    print("\n".join(sorted(set(errors))))
    if errors:
        sys.exit(1)
    text = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    assert "/home/" not in text
    OUT.write_text(text + "\n", encoding="utf-8")
    print(f"{sum(map(len, out.values()))} funciones, {len(text) // 1024} KB → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
