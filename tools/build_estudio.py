#!/usr/bin/env python3
"""Genera app/data/estudio/lecciones.json: las lecciones de la pestaña Estudio.

- Teoría (t1…t10): tools/estudio/*.md. Cada sección indica entre llaves el documento y las
  páginas de las que sale; así la app sabe qué preguntas de examen le corresponden.
- Laboratorio e IceGrid (l0…l7, g1…g3): los mismos textos que los apuntes en PDF
  (tools/apuntes_lab/*.md), repartidos por ejercicio.
- Repaso (tablas del último día) para la sección Consulta.

También copia a app/temario/lab los enunciados que se enlazan en Documentos, si existe la
carpeta recursos/ (no está en el repositorio).

Valida que cada comprobación tenga una sola correcta, que las actividades incrustadas
existan y que toda pregunta de examen con página caiga en alguna sección.
"""
import json
import re
import shutil
from pathlib import Path

import lab_apuntes

ROOT = Path(__file__).resolve().parent.parent
THEORY = ROOT / "tools/estudio"
LAB = ROOT / "tools/apuntes_lab"
OUT = ROOT / "app/data/estudio/lecciones.json"
DATA = ROOT / "app/data"
DECKS = {"intro", "protocol-design", "remote-invocation", "indirect", "apuntes"}

# Títulos de los apuntes del laboratorio que forman cada lección. «## x» toma el apartado
# con todo lo que cuelga de él; «### x», solo ese subapartado.
MORE = "## Más casos del banco de preguntas"
LAB_UNITS = {
    "l0": ("01_ice.md", "Fundamentos de ZeroC Ice", "Proxies, excepciones, hilos y propiedades: lo que hay debajo de todos los ejercicios.", None),
    "l1": ("02_base_e1.md", "El proyecto base", "Tres programas, un flujo de audio por bloques y un reproductor con hilo propio.",
           ["## El proyecto base en una página", "## El reproductor (`GstPlayer`)", "### Proyecto base: pistas, transcoder y reproductor", "### Ice en el proyecto base"]),
    "l2": ("02_base_e1.md", "Ejercicio 1: estados e histórico", "Pausa, repetición y vuelta atrás sin que un aviso tardío lo estropee.",
           ["## Ejercicio 1: estados, pausa, repetición e histórico", "### Ejercicio 1: casos de estado", "### Ejercicio 1: hilos, generación y reintentos"]),
    "l3": ("03_e2.md", "Ejercicio 2: playlists", "Validar primero, tocar después: listas que se cargan de ficheros y se recorren.", None),
    "l4": ("04_e3.md", "Ejercicio 3: autenticación y sesiones", "Un objeto remoto por sesión, creado por una factoría.", None),
    "l5": ("05_e4.md", "Ejercicio 4: caducidad de sesiones", "El patrón lease: lo que no se renueva se libera solo.", None),
    "l6": ("06_e5.md", "Ejercicio 5: búsqueda con IceStorm", "Preguntar a todos los providers y recibir la respuesta por callback.", None),
    "l7": ("07_e6.md", "Ejercicio 6: servicio de directorio", "Los servidores se anuncian y el control solo necesita conocer un proxy.", None),
    "g1": ("08_icegrid.md", "Registry, nodos y locator", "Quién arranca los servidores y quién sabe dónde están.",
           ["## Las piezas de IceGrid", "### Configuración del registry y los nodos"]),
    "g2": ("08_icegrid.md", "El descriptor", "El XML que describe el despliegue y los detalles que lo hacen fallar.",
           ["## El descriptor: lo que se pregunta", "### El descriptor y la ejecución"]),
    "g3": ("08_icegrid.md", "Ejercicio 7: réplicas", "Varios providers con la misma identidad y un locator que reparte.",
           ["## Ejercicio 7: replicar el MediaProvider", "### Ejercicio 7: grupos de réplica"]),
}
DOCS = {**{f"e{i}_es.pdf": f"enunciado_e{i}.pdf" for i in range(1, 8)},
        "lab_ord_es.pdf": "enunciado_base.pdf", "deploy_es.pdf": "enunciado_despliegue.pdf",
        "apuntes/Apuntes_Spotifice.pdf": "apuntes_spotifice.pdf"}
errors = []


def split(text, level):
    """[(título con almohadillas, cuerpo)] cortando en los títulos de nivel <= level."""
    out, code = [["", []]], False
    for line in text.splitlines():
        if line.strip().startswith("```"):
            code = not code
        m = None if code else re.match(r"^(#{1,6}) (.+)$", line)
        if m and len(m.group(1)) <= level:
            out.append([line.strip(), []])
        else:
            out[-1][1].append(line)
    return [(t, "\n".join(b).strip()) for t, b in out if t or "".join(b).strip()]


def check_md(where, md):
    lines = md.splitlines()
    for i, line in enumerate(lines):
        if not line.startswith("? "):
            continue
        block = []
        for later in lines[i + 1:]:
            if later[:2] not in ("+ ", "- ", "= "):
                break
            block.append(later[0])
        if block.count("+") != 1 or block.count("-") < 2 or block.count("=") != 1:
            errors.append(f"{where}: comprobación mal formada: {line}")
    if md.count("```") % 2:
        errors.append(f"{where}: bloque de código sin cerrar")


def theory_unit(path):
    text = path.read_text(encoding="utf-8")
    parts = split(text, 2)
    title, head = parts[0]
    unit = {"id": path.stem, "title": title[2:], "lead": head.lstrip("> ").strip(), "sections": []}
    for heading, body in parts[1:]:
        m = re.match(r"^## (.+?) \{([\w-]+) (\d+)(?:-(\d+))?\}$", heading)
        if not m or m.group(2) not in DECKS:
            errors.append(f"{path.name}: falta la referencia en «{heading}»")
            continue
        a = int(m.group(3))
        unit["sections"].append({"t": m.group(1), "deck": m.group(2), "p": [a, int(m.group(4) or a)], "md": body})
        check_md(f"{path.name} · {m.group(1)}", body)
    return unit


def lab_pages():
    """{(fichero, título): (etiqueta, página)} de cada apartado de los apuntes en PDF."""
    pages, p, out = lab_apuntes.page_texts(), 2, {}
    for f, chapter, title, _ in lab_apuntes.sections():
        key = re.sub(r"\s+", "", lab_apuntes.norm(title))
        while key not in pages[p]:
            p += 1
        out[f, title] = (chapter if title == chapter else f"{chapter} · {title}", p + 1)
    return out


def lab_unit(uid, pages):
    fname, title, lead, wanted = LAB_UNITS[uid]
    tree = []   # [(## título, [(### título, cuerpo)])]
    chapter = ""
    for heading, body in split((LAB / fname).read_text(encoding="utf-8"), 2):
        if heading.startswith("# "):
            chapter = heading[2:]
            intro = body
            continue
        tree.append((heading, split(body, 3)))
    sections = []

    def add(name, body, subs=()):
        plain = [lab_apuntes.plain(re.sub(r"^#+ ", "", n)) for n in (name, *subs)]
        heads = [pages[fname, n] for n in plain]
        if not body.strip():
            return
        sections.append({"t": re.sub(r"^#+ ", "", name), "deck": "lab", "p": [heads[0][1], heads[-1][1]],
                         "heads": [h[0] for h in heads], "md": body})
        check_md(f"{fname} · {name}", body)

    for heading, subs in tree:
        whole = wanted is None and heading != MORE or wanted and heading in wanted
        if whole:
            words = sum(len(b.split()) for _, b in subs)
            if words <= 330:
                add(heading, "\n\n".join(filter(None, (f"{t}\n{b}" if t else b for t, b in subs))), [t for t, _ in subs if t])
            else:
                for t, b in subs:
                    add(t or heading, b)
        else:
            for t, b in subs:
                if t and (wanted is None or t in wanted):
                    add(t, b)
                elif not t and wanted is None and len(b.split()) > 60:
                    add(heading, b)
    label = lab_apuntes.plain(chapter)
    if sections:   # las preguntas enlazadas al capítulo entero van a la primera sección
        sections[0]["heads"].append(label)
        if intro and (wanted is None or uid in ("l1", "g1")):
            sections[0]["md"] = intro + "\n\n" + sections[0]["md"]
    return {"id": uid, "title": title, "lead": lead, "sections": sections}


def main():
    units = [theory_unit(THEORY / f"t{i}.md") for i in range(1, 11)]
    pages = lab_pages()
    units += [lab_unit(uid, pages) for uid in LAB_UNITS]

    # Actividades incrustadas
    known = set()
    for f in (ROOT / "app/js/estudio/actividades").glob("*.js"):
        known |= set(re.findall(r'^\s*id: "([\w-]+)"', f.read_text(encoding="utf-8"), re.M))
    for u in units:
        for s in u["sections"]:
            for name in re.findall(r"^@ ([\w-]+)", s["md"], re.M):
                if name not in known:
                    errors.append(f"{u['id']}: no existe la actividad «{name}»")

    # Cobertura: toda pregunta de teoría con página debe caer en una sección
    spans = [(s["deck"], *s["p"]) for u in units for s in u["sections"]]
    apuntes = json.loads((DATA / "ssdd_apuntes.json").read_text())["questions"]
    expl = json.loads((DATA / "ssdd_explicaciones.json").read_text())
    exams = json.loads((DATA / "exams.json").read_text())["exams"]
    inside = missing = 0
    for e in exams:
        for q in e["questions"] if e["subject"] == "ssdd" else []:
            key = f"{e['id']}::{q['id']}"
            deck, page = ("apuntes", apuntes[key]["page"]) if key in apuntes else (expl.get(key, {}).get("deck"), expl.get(key, {}).get("page"))
            if not deck or not page:
                missing += 1
            elif any(d == deck and a <= page <= b for d, a, b in spans):
                inside += 1
            else:
                errors.append(f"{key}: {deck} p. {page} no está en ninguna sección")
    heads = {h for u in units for s in u["sections"] for h in s.get("heads", [])}
    lost = {}
    for t in json.loads((DATA / "lab_tests.json").read_text())["tests"]:
        for q in t["questions"]:
            if q["a"]["t"] not in heads:
                lost[q["a"]["t"]] = lost.get(q["a"]["t"], 0) + 1
    for name, n in lost.items():
        errors.append(f"laboratorio: {n} preguntas apuntan a «{name}», que no está en ninguna lección")

    repaso = [{"t": t[3:], "md": b} for t, b in split((LAB / "09_repaso.md").read_text(encoding="utf-8"), 2) if t.startswith("## ")]

    for src, dst in DOCS.items():
        if (ROOT / "recursos" / src).exists():
            shutil.copyfile(ROOT / "recursos" / src, ROOT / "app/temario/lab" / dst)
        if not (ROOT / "app/temario/lab" / dst).exists():
            errors.append(f"falta el documento {dst}")

    OUT.write_text(json.dumps({"units": units, "repaso": repaso}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for u in units:
        words = sum(len(s["md"].split()) for s in u["sections"])
        checks = sum(len(re.findall(r"^\? ", s["md"], re.M)) for s in u["sections"])
        print(f"{u['id']:4}{len(u['sections']):3} secciones {words:6} palabras {checks:3} comprobaciones  {u['title']}")
    print(f"preguntas de examen: {inside} en alguna sección, {missing} sin página")
    for e in errors:
        print("ERROR", e)
    raise SystemExit(bool(errors))


if __name__ == "__main__":
    main()
