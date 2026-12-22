"""Anexo de los apuntes del laboratorio: el código que responde a cada pregunta.

Sale de los bancos (tools/lab_tests/*.json) y de los fragmentos ya extraídos
(tools/lab_fragmentos.json). Por cada ejercicio se listan los trozos de código, ordenados
por fichero y línea, y debajo de cada uno las preguntas que responde. Los trozos del mismo
fichero que se solapan se juntan en uno solo para no repetir código.

Lo usan tools/apuntes_lab/build.py (maquetación) y tools/lab_apuntes.py (títulos).
"""
import html
import json
import re

import lab_codigo
import lab_enunciados

TITLE = "Anexo: el código de cada pregunta"
# (banco, ejercicio, número del apartado, título)
PARTS = [
    ("parcial1", 1, "1", "Código del proyecto base y del ejercicio 1"),
    ("parcial1", 2, "2", "Código del ejercicio 2"),
    ("parcial2", 3, "3", "Código del ejercicio 3"),
    ("parcial2", 4, "4", "Código del ejercicio 4"),
    ("parcial2", 5, "5", "Código del ejercicio 5"),
    ("parcial2", 6, "6", "Código del ejercicio 6"),
    ("problemas", None, "7", "Código de IceGrid y del ejercicio 7"),
]
STATEMENT_TITLES = {
    "1": "Preguntas del enunciado: proyecto base y ejercicio 1",
    **{str(n): f"Preguntas del enunciado: ejercicio {n}" for n in range(2, 7)},
    "7": "Preguntas del enunciado: despliegue y ejercicio 7",
}
MAX_BLOCK = 34   # líneas de un trozo juntado: cabe en media página

INTRO = (
    "Aquí está el código real que responde a cada pregunta de los tests, ejercicio por "
    "ejercicio. Cada trozo lleva su número, su fichero y sus líneas; <b>en amarillo</b>, las "
    "que dan alguna respuesta. Debajo están las preguntas que contesta, con la respuesta "
    "correcta, el porqué y las líneas en las que hay que fijarse. Si una pregunta necesita "
    "más de un trozo, se indica cuál es el otro. Al final de cada ejercicio están las "
    "preguntas que salen de su enunciado, con la página que las responde."
)


def titles():
    return [TITLE] + [t for *_, number, title in PARTS for t in (title, STATEMENT_TITLES[number])]


def _indent(line):
    return len(line) - len(line.lstrip())


def _lines(snippet):
    return {snippet["n"] + i: t for i, t in enumerate(snippet["t"].split("\n"))}


def _merge(a, b):
    """Une dos trozos {línea: texto} que se solapan; cada uno tiene su propio sangrado."""
    common = [n for n in a if n in b and a[n]]
    if not common:
        return None
    shift = _indent(a[common[0]]) - _indent(b[common[0]])
    pad_a, pad_b = " " * max(0, -shift), " " * max(0, shift)
    out = {n: pad_b + t if t else t for n, t in b.items()}
    out.update({n: pad_a + t if t else t for n, t in a.items()})
    if any(a[n].strip() != b[n].strip() for n in common):
        raise SystemExit("Fragmentos incoherentes: ejecuta python3 tools/lab_codigo.py")
    return dict(sorted(out.items()))


def _ranges(numbers):
    runs = []
    for n in sorted(numbers):
        if runs and runs[-1][1] == n - 1:
            runs[-1][1] = n
        else:
            runs.append([n, n])
    text = [str(a) if a == b else f"{a}-{b}" for a, b in runs]
    text = ", ".join(text[:-1]) + " y " + text[-1] if len(text) > 1 else text[0]
    return ("línea " if len(numbers) == 1 else "líneas ") + text


def blocks(questions, stored):
    """[{alias, f, w, lines, hits, uses: [(pregunta, líneas, es_principal)]}]"""
    refs = []
    for i, q in enumerate(questions, 1):
        for k, ref in enumerate(q["c"]):
            key, alias, first, last, marked = lab_codigo.parse(ref)
            text = _lines(stored[key])
            refs.append((alias, first, last, key, [n for n in marked if text[n]], i, k == 0))
    order = list(lab_codigo.FILES)
    refs.sort(key=lambda r: (order.index(r[0]), r[1], r[2], r[5]))
    out = []
    for alias, _first, _last, key, marked, i, main in refs:
        lines = _lines(stored[key])
        cur = out[-1] if out and out[-1]["alias"] == alias else None
        merged = _merge(cur["lines"], lines) if cur else None
        if merged and len(merged) <= MAX_BLOCK:
            cur["lines"] = merged
        else:
            cur = {"alias": alias, "f": stored[key]["f"], "w": stored[key]["w"],
                   "lines": lines, "hits": set(), "uses": []}
            out.append(cur)
        cur["hits"].update(marked)
        cur["uses"].append((i, marked, main))
    return out


def _code(block, label):
    pad = min(_indent(t) for t in block["lines"].values() if t)
    rows = "".join(
        f'<span class="ln{" hit" if n in block["hits"] else ""}"><i>{n}</i>'
        f'<b>{html.escape(t[pad:]) or " "}</b></span>'
        for n, t in block["lines"].items())
    return (f'<div class="cap"><b>Código {label}</b> <span>{html.escape(block["f"])}</span>'
            f'<em>{html.escape(block["w"])}</em></div><div class="src">{rows}</div>')


def _reason(text):
    return re.split(r"\s*Por qué no las otras:", text)[0].strip()


def part_html(questions, number, stored):
    bl = blocks(questions, stored)
    where = {}
    for b, block in enumerate(bl, 1):
        for i, marked, main in block["uses"]:
            where.setdefault(i, []).append((not main, f"{number}.{b}", marked))
    out, shown = [], set()
    for b, block in enumerate(bl, 1):
        label = f"{number}.{b}"
        items, helps = [], []
        for i, marked, main in block["uses"]:
            if not main:
                helps.append((i, marked))
                continue
            q = questions[i - 1]
            shown.add(i)
            others = [f"código {o} ({_ranges(m)})" for sec, o, m in sorted(where[i]) if sec]
            look = _ranges(marked).capitalize() + ("; además, " + " y ".join(others) if others else "")
            reason = "<br>".join(html.escape(p) for p in _reason(q["e"]).split("\n") if p.strip())
            items.append(
                f'<div class="qa"><p class="q"><span>{number}-{i}</span> {html.escape(q["q"])}</p>'
                f'<p class="a"><b>Respuesta:</b> {html.escape(q["o"][0])}</p>'
                f'<p class="r">{reason}</p><p class="l">{look}</p></div>')
        if helps:
            text = "; ".join(f"{number}-{i} ({_ranges(m)})" for i, m in helps)
            items.append(f'<p class="helps">Completa la respuesta de: {text}.</p>')
        # el código no se separa de la primera pregunta
        out.append(f'<div class="frag"><div class="keep">{_code(block, label)}{items[0]}</div>'
                   f'{"".join(items[1:])}</div>')
    if len(shown) != len(questions):
        raise SystemExit(f"Anexo {number}: faltan preguntas")
    return "".join(out), len(bl)


def statement_html(questions, number, start):
    """Preguntas del enunciado, por documento y página, numeradas a continuación de las otras."""
    docs = list(lab_enunciados.PDFS)
    order = sorted(enumerate(questions, start), key=lambda iq: (docs.index(iq[1]["s"][0]), iq[1]["s"][1], iq[0]))
    out, last = [], None
    for i, q in order:
        doc, page = q["s"]
        cap = ""
        if (doc, page) != last:
            last = (doc, page)
            cap = (f'<div class="cap"><b>{html.escape(lab_enunciados.PDFS[doc][1])}</b> '
                   f'<span>enunciado, página {page}</span></div>')
        out.append(
            f'<div class="qa">{cap}<p class="q"><span>{number}-{i}</span> {html.escape(q["q"])}</p>'
            f'<p class="a"><b>Respuesta:</b> {html.escape(q["o"][0])}</p>'
            f'<p class="r">{html.escape(_reason(q["e"]))}</p></div>')
    return f'<div class="frag">{"".join(out)}</div>'


def build(heading):
    """HTML del anexo; heading(nivel, título) devuelve el título ya enlazado al índice."""
    stored = json.loads(lab_codigo.OUT.read_text(encoding="utf-8"))
    out = [heading(1, TITLE), f"<p>{INTRO}</p>"]
    total = 0
    for bank, ex, number, title in PARTS:
        qs = json.loads((lab_codigo.BANKS / f"{bank}.json").read_text(encoding="utf-8"))["questions"]
        qs = [q for q in qs if q.get("ex") == ex]
        body, n = part_html(qs, number, stored)
        total += len(qs)
        print(f"  {title}: {len(qs)} preguntas, {n} trozos de código")
        out.append(f'<div class="part">{heading(2, title)}{body}</div>')
        extra = lab_enunciados.load(bank, ex)
        total += len(extra)
        out.append(f'<div class="part">{heading(2, STATEMENT_TITLES[number])}'
                   f'{statement_html(extra, number, len(qs) + 1)}</div>')
    print(f"  Anexo: {total} preguntas")
    return f'<section class="chapter anexo">{"".join(out)}</section>'
