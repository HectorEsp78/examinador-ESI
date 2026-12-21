#!/usr/bin/env python3
"""Genera app/data/lab_tests.json a partir de tools/lab_tests/*.json.

En los ficheros fuente la PRIMERA opción de cada pregunta es la correcta; la app baraja
las opciones al presentarlas. Este script valida los bancos y comprueba que la respuesta
correcta no sea casi siempre la más larga (un truco para acertar sin saber).
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "lab_tests"
OUT = ROOT / "app" / "data" / "lab_tests.json"

TESTS = [
    # (fichero, sección, preguntas por examen)
    ("parcial1.json", "Laboratorio", 30),
    ("parcial2.json", "Laboratorio", 30),
    ("problemas.json", "Problemas y Casos", 30),
]
MAX_LONGEST = 0.30   # como mucho un 30 % de preguntas con la correcta como la más larga
MAX_SHORTEST = 0.35  # ...y tampoco vale el sesgo contrario: la correcta casi siempre la más corta


def check(bank, per_exam):
    errors = []
    qs = bank["questions"]
    if len(qs) < per_exam:
        errors.append(f"solo {len(qs)} preguntas (< {per_exam})")
    seen = set()
    longest = shortest = 0
    for i, q in enumerate(qs, 1):
        opts = q["o"]
        if len(opts) != 4:
            errors.append(f"P{i}: {len(opts)} opciones")
        if len(set(opts)) != len(opts):
            errors.append(f"P{i}: opciones repetidas")
        if not q.get("e"):
            errors.append(f"P{i}: sin explicación")
        if q["q"] in seen:
            errors.append(f"P{i}: enunciado repetido")
        seen.add(q["q"])
        if len(opts[0]) == max(len(o) for o in opts) and len(opts[0]) > 12:
            longest += 1
        if len(opts[0]) == min(len(o) for o in opts) and len(opts[0]) > 12:
            shortest += 1
    ratio = longest / len(qs)
    if ratio > MAX_LONGEST:
        errors.append(f"la correcta es la más larga en el {ratio:.0%} de las preguntas")
    short = shortest / len(qs)
    if short > MAX_SHORTEST:
        errors.append(f"la correcta es la más corta en el {short:.0%} de las preguntas")
    return errors, (ratio, short)


def main():
    tests = []
    ok = True
    for fname, section, per_exam in TESTS:
        bank = json.loads((SRC / fname).read_text(encoding="utf-8"))
        errors, ratio = check(bank, per_exam)
        print(f"{bank['id']}: {len(bank['questions'])} preguntas, correcta = más larga en "
              f"{ratio[0]:.0%}, más corta en {ratio[1]:.0%}")
        for e in errors:
            print("   ERROR:", e)
        ok &= not errors
        tests.append({
            "id": bank["id"],
            "section": section,
            "title": bank["title"],
            "subtitle": bank["subtitle"],
            "perExam": per_exam,
            "questions": [
                {"id": f"{bank['id']}-{i:02d}", "q": q["q"], "o": q["o"], "e": q["e"]}
                for i, q in enumerate(bank["questions"], 1)
            ],
        })
    if not ok:
        sys.exit(1)
    OUT.write_text(json.dumps({"tests": tests}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("escrito", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
