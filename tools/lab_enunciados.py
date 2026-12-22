"""Preguntas basadas en los enunciados de los ejercicios (tools/lab_tests/enunciados/*.txt).

Formato: «@ documento página», «? pregunta», «+ correcta», tres «- incorrecta», «= por qué» y
«x por qué no las otras». Se añaden al final del banco de su ejercicio, para no cambiar los
identificadores de las demás, con «s»: [documento, página] del enunciado que las justifica.
"""
import re
import subprocess
from pathlib import Path

PUBLISHED = Path(__file__).resolve().parent.parent / "app" / "temario" / "lab"
SRC = Path(__file__).resolve().parent / "lab_tests" / "enunciados"
PDFS = {   # documento: (fichero que publica la app, título)
    "base": ("enunciado_base.pdf", "Proyecto base"),
    **{f"e{n}": (f"enunciado_e{n}.pdf", f"Ejercicio {n}") for n in range(1, 8)},
    "despliegue": ("enunciado_despliegue.pdf", "Despliegue con IceGrid"),
}
FILES = {   # banco y ejercicio: fichero de preguntas
    ("parcial1", 1): "e1", ("parcial1", 2): "e2", ("parcial2", 3): "e3", ("parcial2", 4): "e4",
    ("parcial2", 5): "e5", ("parcial2", 6): "e6", ("problemas", None): "ig",
}


def load(bank, ex):
    name = FILES.get((bank, ex))
    if not name:
        return []
    out = []
    for block in (SRC / f"{name}.txt").read_text(encoding="utf-8").strip().split("\n\n"):
        q = {"o": [], "c": []}
        wrong = why = None
        for line in block.split("\n"):
            mark, text = line[0], line[2:].strip()
            if mark == "@":
                doc, page = text.split()
                if doc not in PDFS:
                    raise SystemExit(f"{name}: documento desconocido {doc}")
                q["s"] = [doc, int(page)]
            elif mark == "?":
                q["q"] = text
            elif mark == "+":
                q["o"].insert(0, text)
            elif mark == "-":
                q["o"].append(text)
            elif mark == "=":
                why = text
            elif mark == "x":
                wrong = text
            else:
                raise SystemExit(f"{name}: línea sin marca: {line}")
        if len(q["o"]) != 4 or not (why and wrong and q.get("q") and q.get("s")):
            raise SystemExit(f"{name}: pregunta incompleta: {q.get('q')}")
        q["e"] = f"{why}\nPor qué no las otras: {wrong}"
        if ex is not None:
            q["ex"] = ex
        out.append(q)
    return out


def decks():
    """Los PDF de los enunciados con el formato del visor: {documento: {id, title, file, pages…}}."""
    out = {}
    for doc, (name, title) in PDFS.items():
        info = subprocess.run(["pdfinfo", PUBLISHED / name], capture_output=True, text=True, check=True)
        pages = int(re.search(r"Pages:\s+(\d+)", info.stdout)[1])
        out[doc] = {"id": f"enunciado-{doc}", "kind": "notes", "title": f"Enunciado: {title}", "file": f"temario/lab/{name}",
                    "pages": pages, "slides": [{"page": n, "title": f"Página {n}"} for n in range(1, pages + 1)]}
    used = [(doc, page) for bank, ex in FILES for doc, page in (q["s"] for q in load(bank, ex))]
    bad = [(d, n) for d, n in used if not 1 <= n <= out[d]["pages"]]
    if bad:
        raise SystemExit(f"Páginas de enunciado que no existen: {bad}")
    return out


def of_bank(bank):
    return [q for b, ex in FILES if b == bank for q in load(b, ex)]


if __name__ == "__main__":
    for key in FILES:
        qs = load(*key)
        big = sum(len(q["o"][0]) == max(map(len, q["o"])) for q in qs)
        small = sum(len(q["o"][0]) == min(map(len, q["o"])) for q in qs)
        print(key, len(qs), "correcta más larga", big, "más corta", small)
        if small > 9:
            for q in qs:
                if len(q["o"][0]) == min(map(len, q["o"])):
                    print("   ", [len(o) for o in q["o"]], q["q"][:80], "→", q["o"][0])
