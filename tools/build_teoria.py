#!/usr/bin/env python3
"""Genera app/data/teoria_p2.json: preguntas teóricas de la Prueba 2, sin problemas.

Dos orígenes:
- EXAMS: preguntas de todos los exámenes publicados (Prueba 2, y las de estos temas que salieron
  en otras pruebas). Quedan fuera las que piden calcular (relojes, mensajes, quórum) o mirar una
  figura, las repetidas y las de comunicación indirecta, que entra en la Prueba 1. Lo que ya no
  está en los apuntes (transacciones, fiabilidad) va en un tema aparte, «tx».
- tools/teoria_p2.txt: redactadas a partir de los apuntes. En la app están apagadas de inicio.

Formato de salida: {topics: [{id, title}], questions: [{id, t, q, o: [4 textos, el primero es el
correcto], e, p: página de los apuntes, x?: examen}]}.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "app" / "data"
SRC = ROOT / "tools" / "teoria_p2.txt"
OUT = DATA / "teoria_p2.json"

TOPICS = {"t5": "El tiempo", "t6": "Estados globales", "t7": "Exclusión mutua",
          "t8": "Elecciones", "t9": "Grupos y consenso", "t10": "Replicación",
          "tx": "Fuera de los apuntes"}   # transacciones, fiabilidad…: aparte, no entra en «Todos los temas»
EXTRA = {"tx"}
EXAMS = {
    "t5": "2526-p2:5 2425-p2x:9 2324-p2x:16 2324-p2x:17 2324-p2x:18 2324-p2x:20 2122-p2:6 2122-p2:10 "
          "2122-p2x:6 2122-p2x:10 2021-p2x:19 1920-p2:15 1920-p2x:6 1718-p2:7 1718-p2:8 1718-p2:9 "
          "1718-p2:10 1718-p2:11 1718-p2:12 1516-p2:12 1415-p2:6 1415-p2:9 "
          "1920-p2:16 1920-p2x:10 1516-p2:10 1415-p2:8 2122-p2:9 1415-p2:1 1718-readings:10 "
          "1718-readings:11 1718-readingsx:5 1516-extra:11 1516-p3:3 1516-p3:9 2324-p1r:10 "
          "2526-p1r:1 2122-p1r:5 2021-p1:1 2223-p1r:2 2223-p1:1 2425-p1x:5",
    "t6": "2223-p2x:11 2122-p2:8 2122-p2x:9 1920-p2:19 1920-p2:23 1718-p2x:5 1516-p2:11 1415-p2:7 "
          "1920-p2x:8 1920-p2x:9 1920-p2x:14 1516-extra:10 1516-p3:8",
    "t7": "2526-p2:12 2526-p2x-es:18 2526-p2x-es:25 2425-p2x:16 2223-p2:11 2223-p2:15 2223-p2x:15 "
          "2223-p2x:17 1920-p2x:16 2122-p2:13 2021-p2:13 2021-p2x:1 1920-p2x:7 1920-p2x:17 1920-p2x:19 "
          "1920-p2x:20 1920-p2x:25 1718-p2:15 "
          "2526-p2x-es:17 2526-p2x-es:19 2526-p2x-es:21 2526-p2x-es:23 2425-p2x:14 2324-p2:8 "
          "2324-p2:9 2122-p2:11 1415-p2:4 1516-extra:12 1516-p3:11 2425-p2:15 1718-p2:16",
    "t8": "2526-p2x-es:20 2526-p2x-es:24 2425-p2:13 2324-p2:10 2324-p2x:19 2223-p2:18 2122-p2:12 2021-p2:14 "
          "2324-p2:7 2223-p2x:13 1718-p2:13 1415-p2:3 1415-p2:14 1920-p2x:21 "
          "1516-extra:21 2324-p1r:9",
    "t9": "2526-p2:13 2526-p2x-es:22 2425-p2:17 2324-p2:6 2324-p2x:7 2324-p2x:10 2223-p2x:14 2021-p2:15 "
          "2021-p2:16 2021-p2:17 1920-p2:22 1920-p2:26 1718-p2:17 1718-p2x:12 1516-p2:2 "
          "2526-p2:16 2425-p2:16 1516-p2:3 1718-p2:18 1920-p2x:23 1920-p2x:24 1718-readings:12 "
          "1718-readings:13 1718-readingsx:2 1718-readingsx:6 1516-extra:18 2324-p1r:8",
    "t10": "2526-p2:17 2526-p2:18 2526-p2:19 2526-p2x-es:26 2526-p2x-es:27 2526-p2x-es:29 2526-p2x-es:30 "
           "2526-p2x-es:31 2425-p2:19 2425-p2:20 2425-p2x:6 2425-p2x:7 2425-p2x:8 2324-p2:11 2324-p2:12 "
           "2324-p2:13 2324-p2:14 2324-p2x:15 2223-p2:20 2223-p2:23 2223-p2x:18 2223-p2x:19 "
           "2122-p2:16 2122-p2x:16 2122-p2x:17 2021-p2x:22 "
          "2324-p2x:12 2324-p2x:13 2223-p2:21 2223-p2x:20 2021-p2x:24 1920-p2:32 1718-p2x:7 "
          "1516-p2:6 1415-p1:7 1920-p1x:4 2324-p2:15 2324-p1x:3",
    "tx": "1920-p2:27 1920-p2:28 1920-p2:29 1920-p2:30 1920-p2:31 1920-p2x:26 1920-p2x:27 "
          "1920-p2x:28 1920-p2x:29 1920-p2x:30 1920-p2x:31 1920-p2x:32 1920-p2x:33 1920-p2x:34 "
          "1920-p2x:35 1718-p2:23 1718-p2:24 1516-p3:4 1516-p3:17 1516-p3:18 1516-p3:19 1516-p3:20 "
          "1516-p3:21 1516-p3:22 1516-p3:23 1516-p3:24 1516-extra:24 1718-readingsx:1 "
          "1718-readingsx:7 2021-p2:4 2021-p2:5",
}

# Explicaciones que citan la letra de una opción: aquí se barajan, así que se redactan de otra forma
WHY = {
    "ssdd-2425-p2::q15": "El óptimo teórico de Maekawa es un tamaño de subconjunto de √N, con el que cada acceso cuesta unos 3√N mensajes.",
    "ssdd-1718-p2::q16": "Con el tamaño óptimo √N, entrar cuesta 2√N mensajes (petición y voto), y salir √N más.",
    "ssdd-1516-p3::q17": "La solución da por imprescindibles la atomicidad y la consistencia. El aislamiento y la durabilidad se pueden relajar en algunos sistemas para ganar rendimiento.",
    "ssdd-2425-p2x::q9": "La deriva (drift) es la variación sistemática de la frecuencia de un reloj respecto a una referencia. El sesgo (skew) es la diferencia instantánea entre relojes, y el jitter, la variación aleatoria.",
    "ssdd-2425-p2::q13": "Liveness significa que el algoritmo progresa y termina: todos deciden un resultado. Lo de entrar en la sección crítica es propio de la exclusión mutua.",
    "ssdd-2223-p2x::q14": "Multicast causal: si hay relación causal entre dos envíos, su entrega debe respetar ese orden. Que los mensajes de un mismo proceso lleguen en orden es FIFO.",
    "ssdd-2021-p2::q15": "FIFO garantiza que los mensajes de un mismo emisor se entregan en el orden en que los envió. Respetar las relaciones causales entre emisores distintos es el orden causal.",
}

# La extracción del PDF separa el símbolo de la raíz: opciones escritas como en el original
OPTIONS = {
    "ssdd-2425-p2::q15": ["√N", "N − 1", "2N/3", "N/2 + 1"],
    "ssdd-1718-p2::q16": ["2√N", "2(N − 1)", "N − 1"],
    "ssdd-2526-p2x-es::q21": ["La intersección entre los conjuntos de votación debe ser igual al conjunto vacío",
                              "Existen subconjuntos de votación para entrar a la sección crítica",
                              "Se requieren 3√N mensajes para entrar en la sección crítica",
                              "Este algoritmo es propenso a interbloqueos"],
}

TYPOS = {"cominicaciones": "comunicaciones", "sencuencial": "secuencial", "cuano hay": "cuando hay", "ordenes posibles": "órdenes posibles",
         "ambos deforma": "ambos de forma", "débil dónde": "débil donde", "fuerte dónde": "fuerte donde", "unica trans": "única trans",
         "minimize": "minimice", "réplicación": "replicación", "replicacion ": "replicación ", "asincrona": "asíncrona", "valvula": "válvula",
         "Cúal": "Cuál", "sincronizacion": "sincronización", "la via": "la vía", "de lider": "de líder", "?:": "?", "(RTO": " (RTO", "FIFO(FO": "FIFO (FO",
         "Causal(CO": "Causal (CO", "fases:(señale": "fases (señale",
         "asimético": "asimétrico", "llegarán a en el": "llegarán en el", "Todos las la entregas correspondiente": "Todas las entregas correspondientes",
         "instantaneas": "instantáneas", "instantanea (": "instantánea (", "implentar": "implementar", "uno exclusión": "uno de exclusión", "mas débil": "más débil", "Cual de": "Cuál de", "mútua": "mutua", "Idealemente": "Idealmente",
         "¿A qué concepto": "¿a qué concepto", "proporcinar": "proporcionar", "enviados a en": "enviados en", "de replicación, una": "de replicación una"}


def clean(text):
    for bad, good in TYPOS.items():
        text = text.replace(bad, good)
    text = re.sub(r"\s+", " ", text).strip().lstrip(".").strip()
    text = re.sub(r"\bmas\b", "más", text)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"\s+([),.:;?])", r"\1", text)
    text = re.sub(r"(?<!\.)\.$", "", text)   # unas opciones acababan en punto y otras no
    return re.sub(r"\s+\d/\d$", "", text)   # pie de página del PDF pegado a la última opción


def from_exams():
    exams = {e["id"]: e for e in json.loads((DATA / "exams.json").read_text(encoding="utf-8"))["exams"]}
    why = json.loads((DATA / "ssdd_explicaciones.json").read_text(encoding="utf-8"))
    pages = json.loads((DATA / "ssdd_apuntes.json").read_text(encoding="utf-8"))["questions"]
    skip = excluded()
    for topic, refs in EXAMS.items():
        for ref in refs.split():
            code, n = ref.split(":")
            exam, qid = f"ssdd-{code}", f"q{n}"
            if (exam, qid) in skip:
                raise SystemExit(f"{exam}::{qid} es de comunicación indirecta")
            q = next(q for q in exams[exam]["questions"] if q["id"] == qid)
            right = [o["text"] for o in q["options"] if o["correct"]]
            if q["multi"] or len(right) != 1:
                raise SystemExit(f"{exam}::{qid}: no tiene una única respuesta")
            key = f"{exam}::{qid}"
            page = pages.get(key, {}).get("page")
            reason = WHY.get(key) or why[key]["text"]
            options = OPTIONS.get(key) or [clean(o["text"]) for o in sorted(q["options"], key=lambda o: not o["correct"])]
            if len(options) != len(q["options"]):
                raise SystemExit(f"{key}: OPTIONS no tiene las mismas opciones")
            yield {"id": key, "t": topic, "q": clean(q["text"]).removesuffix("√").strip(), "o": options,
                   "e": reason, **({"p": page} if page else {}),
                   "x": f'{exams[exam]["codeLabel"]} · {exams[exam]["year"]}'}


def excluded():
    js = (ROOT / "app" / "js" / "no-puntuan.js").read_text(encoding="utf-8")
    out = set()
    for m in re.finditer(r'"(ssdd-[^"]+)": (?:range\((\d+), (\d+)\)|\[([^\]]*)\])', js):
        ids = [f"q{i}" for i in range(int(m[2]), int(m[3]) + 1)] if m[2] else re.findall(r"q\d+", m[4])
        out |= {(m[1], i) for i in ids}
    if len(out) < 80:
        raise SystemExit("No se han leído bien las preguntas excluidas de no-puntuan.js")
    return out


def written():
    text = SRC.read_text(encoding="utf-8")
    count = {}
    for block in text.strip().split("\n\n"):
        lines = [line for line in block.split("\n") if not line.startswith("#")]
        if not lines:
            continue
        q = {"o": []}
        for line in lines:
            mark, body = line[0], line[2:].strip()
            if mark == "@":
                topic, page = body.split()
            elif mark == "?":
                q["q"] = body
            elif mark == "+":
                q["o"].insert(0, body)
            elif mark == "-":
                q["o"].append(body)
            elif mark == "=":
                q["e"] = body
            else:
                raise SystemExit(f"Línea sin marca: {line}")
        count[topic] = count.get(topic, 0) + 1
        yield {"id": f"{topic}-{count[topic]:02d}", "t": topic, "q": q["q"], "o": q["o"], "e": q["e"], "p": int(page)}


def main():
    questions = list(from_exams()) + list(written())
    errors, seen = [], set()
    for q in questions:
        if re.search(r"(?i)\bopci[oó]n(es)? [a-e]\)|\b[a-e]\) y [a-e]\)|√(?!N)|compruébalo en el PDF", q["e"] + " ".join(q["o"])):
            errors.append(f'{q["id"]}: menciona la letra de una opción o tiene una fórmula rota: {q["e"]}')
        if len(q["o"]) not in (2, 3, 4) or len(set(q["o"])) != len(q["o"]) or not q["e"]:
            errors.append(f'{q["id"]}: opciones o explicación incorrectas')
        if q["t"] not in TOPICS or q["q"] in seen:
            errors.append(f'{q["id"]}: tema desconocido o pregunta repetida')
        seen.add(q["q"])
    own = [q for q in questions if "x" not in q]
    longest = sum(len(q["o"][0]) == max(map(len, q["o"])) for q in own) / len(own)
    shortest = sum(len(q["o"][0]) == min(map(len, q["o"])) for q in own) / len(own)
    for topic, title in TOPICS.items():
        mine = [q for q in questions if q["t"] == topic]
        print(f"{topic} {title}: {len(mine)} ({sum('x' in q for q in mine)} de examen)")
    print(f"{len(questions)} preguntas; en las redactadas, la correcta es la más larga en {longest:.0%} "
          f"y la más corta en {shortest:.0%}")
    if longest > 0.35 or shortest > 0.35:
        errors.append("la longitud de la opción correcta la delata")
    if errors:
        sys.exit("\n".join(errors))
    data = {"topics": [{"id": k, "title": v, **({"extra": True} if k in EXTRA else {})} for k, v in TOPICS.items()], "questions": questions}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
