"""Enlaza cada pregunta de los tests de laboratorio con el apartado de los apuntes que la explica.

Los apuntes (tools/apuntes_lab/*.md, maquetados en app/temario/lab/apuntes_laboratorio.pdf)
se dividen en apartados por sus títulos (#, ## y ###). Cada pregunta se compara, por su
enunciado, su respuesta correcta y su explicación, con el texto de los apartados de los
capítulos de su ejercicio (BM25). Los fundamentos de Ice (01_ice.md) también cuentan, con
menos peso. La página de cada apartado sale de buscar su título en el texto del PDF.
"""

import math
import re
import subprocess
import unicodedata
from collections import Counter
from pathlib import Path

import lab_anexo

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools/apuntes_lab"
PDF = ROOT / "app/temario/lab/apuntes_laboratorio.pdf"
FILE = "temario/lab/apuntes_laboratorio.pdf"

# capítulos principales de cada banco y ejercicio; 01_ice.md entra siempre como secundario
CHAPTERS = {
    ("parcial1.json", 1): ["02_base_e1.md"],
    ("parcial1.json", 2): ["03_e2.md"],
    ("parcial2.json", 3): ["04_e3.md"],
    ("parcial2.json", 4): ["05_e4.md"],
    ("parcial2.json", 5): ["06_e5.md"],
    ("parcial2.json", 6): ["07_e6.md"],
    ("problemas.json", None): ["08_icegrid.md"],
}
SECONDARY = "01_ice.md"
SECONDARY_WEIGHT = 0.7

STOP = set("""
el la los las un una unos unas de del al a en y o u e que se su sus con por para como
mas pero sin sobre entre cuando donde quien cual cuales este esta estos estas ese esa
eso esto lo le les ya no si es son ser sera fue hay ha han tiene tienen hace hacer
puede pueden debe deben qué cómo cuál otro otra otros otras todo toda todos todas cada
mismo misma solo tambien aunque porque ejercicio ejercicios pregunta ocurre pasa recibe
caso tras antes despues luego entonces siempre nunca nada algo
""".split())


def norm(text):
    text = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in text if unicodedata.category(c) != "Mn")


def tokens(text):
    return [t.strip(".") for t in re.findall(r"[a-z_][a-z0-9_.]{2,}", norm(text))
            if t.strip(".") not in STOP]


def plain(title):
    return re.sub(r"[`*]", "", title).strip()


def sections():
    """[(fichero, capítulo, título, texto)] en el orden del PDF."""
    out = []
    for f in sorted(SRC.glob("[0-9]*.md")):
        chapter, cur, buf, in_code = None, None, [], False
        for line in f.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("```"):
                in_code = not in_code
            m = None if in_code else re.match(r"^(#{1,3})\s+(.*)$", line)
            if m:
                if cur is not None:
                    out.append((f.name, chapter, cur, "\n".join(buf)))
                cur, buf = plain(m.group(2)), [plain(m.group(2))]
                if len(m.group(1)) == 1:
                    chapter = cur
            else:
                buf.append(line)
        if cur is not None:
            out.append((f.name, chapter, cur, "\n".join(buf)))
    return out


def page_texts():
    text = subprocess.run(["pdftotext", str(PDF), "-"],
                          capture_output=True, text=True, check=True).stdout
    pages = []
    for t in text.split("\f")[:-1]:   # pdftotext acaba cada página con un salto de página
        # cada página como lista de líneas sin espacios: un título ocupa su propia línea
        # (o dos, si es largo), así no se confunde con una mención en el texto
        lines = [re.sub(r"\s+", "", norm(line)) for line in t.splitlines()]
        lines = [line for line in lines if line]
        pages.append(set(lines) | {a + b for a, b in zip(lines, lines[1:])})
    return pages


def build():
    """Devuelve (deck, enlazar) donde enlazar(fname, ex, q) -> {"p": página, "t": título}."""
    secs = sections()
    theory = len(secs)
    # el anexo da título a sus páginas, pero las preguntas enlazan con la explicación
    secs += [("anexo", lab_anexo.TITLE, title, "") for title in lab_anexo.titles()]
    pages = page_texts()
    # índice en la página 2: los títulos se buscan desde la 3, siempre hacia delante
    page_of, p = [], 2
    for _, _, title, _ in secs:
        key = re.sub(r"\s+", "", norm(title))
        q = p
        while q < len(pages) and key not in pages[q]:
            q += 1
        if q == len(pages):
            raise SystemExit(f"No encuentro el apartado «{title}» en el PDF")
        p = q
        page_of.append(p + 1)

    docs = [Counter(tokens(text)) for *_, text in secs[:theory]]
    avg = sum(sum(d.values()) for d in docs) / len(docs)
    df = Counter(t for d in docs for t in d)
    idf = {t: math.log(1 + (len(docs) - n + 0.5) / (n + 0.5)) for t, n in df.items()}

    def bm25(query, d, k=1.4, b=0.6):
        size = sum(d.values())
        return sum(idf[t] * d[t] * (k + 1) / (d[t] + k * (1 - b + b * size / avg))
                   for t in query if t in d)

    def label(i):
        f, chapter, title, _ = secs[i]
        return chapter if title == chapter else f"{chapter} · {title}"

    def link(fname, ex, q):
        main = CHAPTERS[(fname, ex)]
        query = set(tokens(" ".join([q["q"], q["o"][0], q["e"]])))
        best, best_score = None, -1.0
        for i, (f, *_rest) in enumerate(secs[:theory]):
            if f in main:
                w = 1.0
            elif f == SECONDARY:
                w = SECONDARY_WEIGHT
            else:
                continue
            s = w * bm25(query, docs[i])
            if s > best_score:
                best, best_score = i, s
        return {"p": page_of[best], "t": label(best)}

    slides, last = [], None
    for page in range(1, len(pages) + 1):
        starting = [i for i, pg in enumerate(page_of) if pg == page]
        if starting:
            last = starting[0]
        title = "Portada" if page == 1 else "Índice" if page == 2 else label(last)
        slides.append({"page": page, "title": title})
    deck = {"id": "lab", "kind": "notes", "title": "Apuntes del laboratorio",
            "file": FILE, "pages": len(pages), "slides": slides}
    return deck, link
