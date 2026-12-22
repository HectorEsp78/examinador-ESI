#!/usr/bin/env python3
"""Genera app/data/lab_tests.json a partir de tools/lab_tests/*.json.

En los ficheros fuente la PRIMERA opción de cada pregunta es la correcta; la app baraja
las opciones al presentarlas. Este script valida los bancos y comprueba que la respuesta
correcta no sea casi siempre la más larga (un truco para acertar sin saber).

Además enlaza cada pregunta («a»: página y título) con el apartado de los apuntes del
laboratorio que la explica (tools/lab_apuntes.py) y le adjunta el código que la responde
(«c»: fragmentos de tools/lab_fragmentos.json y sus líneas destacadas).

Detrás de las de cada banco se añaden las preguntas basadas en los enunciados
(tools/lab_enunciados.py). Esas no llevan código, sino «s»: documento y página del enunciado.
"""
import json
import sys
from pathlib import Path

import lab_apuntes
import lab_codigo
import lab_enunciados

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "lab_tests"
OUT = ROOT / "app" / "data" / "lab_tests.json"

TESTS = [
    # (fichero, sección, preguntas por examen)
    ("parcial1.json", "Laboratorio", 30),
    ("parcial2.json", "Laboratorio", 30),
    ("problemas.json", "Problemas y Casos", 30),
]
# Los bancos de los parciales marcan cada pregunta con su ejercicio ("ex"). Además del test
# completo (equilibrado: el mismo número de preguntas de cada ejercicio) se genera un test
# por ejercicio.
PARTS = {"parcial1.json": "Parcial 1", "parcial2.json": "Parcial 2"}
EXERCISES = {
    "parcial1.json": {
        1: "Proyecto base y ejercicio 1: estados, pausa, repetición e histórico",
        2: "Ejercicio 2: playlists, navegación y fin de pista",
    },
    "parcial2.json": {
        3: "Autenticación y sesiones: authenticate, SecureStreamManager y credenciales",
        4: "Caducidad de sesiones: lease, renovación y hilo revisor",
        5: "Búsqueda de pistas con IceStorm: callback y MediaFinderListener",
        6: "Servicio de directorio: anuncios server_up/server_down y MediaDirectory",
    },
}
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


def attach_code(bank, stored, used):
    """Referencias «c» de cada pregunta -> [[clave, líneas destacadas], ...]."""
    result, errors = [], []
    for i, q in enumerate(bank["questions"], 1):
        code = []
        for ref in q.get("c", []):
            try:
                key, _alias, first, _last, marked = lab_codigo.parse(ref)
            except ValueError as e:
                errors.append(f"P{i}: {e}")
                continue
            if key not in stored:
                errors.append(f"P{i}: falta «{key}»; ejecuta python3 tools/lab_codigo.py")
                continue
            lines = stored[key]["t"].split("\n")
            used[key] = stored[key]
            code.append([key, [n for n in marked if lines[n - first]]])
        if not code and not q.get("s"):
            errors.append(f"P{i}: sin fragmento de código")
        result.append(code)
    return result, errors


def main():
    tests = []
    used = {}
    stored = json.loads(lab_codigo.OUT.read_text(encoding="utf-8"))
    ok = True
    notes, link = lab_apuntes.build()
    for fname, section, per_exam in TESTS:
        bank = json.loads((SRC / fname).read_text(encoding="utf-8"))
        statement = lab_enunciados.of_bank(fname.removesuffix(".json"))
        bank["questions"] += statement
        errors, ratio = check(bank, per_exam)
        errors += [f"enunciados: {e}" for e in check({"questions": statement}, per_exam)[0]]
        code, code_errors = attach_code(bank, stored, used)
        errors += code_errors
        print(f"{bank['id']}: {len(bank['questions'])} preguntas, correcta = más larga en "
              f"{ratio[0]:.0%}, más corta en {ratio[1]:.0%}")
        for e in errors:
            print("   ERROR:", e)
        ok &= not errors
        questions = [
            {"id": f"{bank['id']}-{i:02d}", "q": q["q"], "o": q["o"], "e": q["e"],
             "a": link(fname, q.get("ex"), q), "c": code[i - 1],
             **({"s": q["s"]} if "s" in q else {}),
             **({"g": str(q["ex"])} if "ex" in q else {})}
            for i, q in enumerate(bank["questions"], 1)
        ]
        exercises = EXERCISES.get(fname)
        test = {
            "id": bank["id"],
            "section": section,
            "title": bank["title"],
            "subtitle": bank["subtitle"],
            "perExam": per_exam,
            "questions": questions,
        }
        if exercises:
            test["balanced"] = True          # la app reparte las 30 entre los ejercicios
            missing = [q["id"] for q in questions if q.get("g") not in map(str, exercises)]
            if missing:
                print("   ERROR: preguntas sin ejercicio válido:", missing)
                ok = False
        tests.append(test)
        for ex, subtitle in (exercises or {}).items():
            sub = [q for q in bank["questions"] if q.get("ex") == ex]
            sub_bank = {"questions": sub}
            sub_errors, sub_ratio = check(sub_bank, per_exam)
            sub_id = f"{bank['id']}-e{ex}"
            print(f"  {sub_id}: {len(sub)} preguntas, correcta = más larga en "
                  f"{sub_ratio[0]:.0%}, más corta en {sub_ratio[1]:.0%}")
            for e in sub_errors:
                print("     ERROR:", e)
            ok &= not sub_errors
            tests.append({
                "id": sub_id,
                "section": section,
                "title": f"{bank['title'].split('·')[0].strip()} · {PARTS[fname]}: ejercicio {ex}",
                "subtitle": subtitle,
                "perExam": per_exam,
                "questions": [q for q in questions if q.get("g") == str(ex)],
            })
    if not ok:
        sys.exit(1)
    OUT.write_text(json.dumps({"notes": notes, "statements": lab_enunciados.decks(), "code": used, "tests": tests}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("escrito", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
