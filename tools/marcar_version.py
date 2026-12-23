#!/usr/bin/env python3
"""Añade ?v=<versión> a los módulos y hojas de estilo propios. Lo usa el workflow al publicar.

    python3 tools/marcar_version.py <carpeta de la app> <versión>

Modifica los archivos de esa carpeta: en local, úsalo solo sobre una copia.
"""
import re
import sys
from pathlib import Path

app, version = Path(sys.argv[1]), sys.argv[2]
# import ... from "./x.js", import "./x.js" e import("./x.js"). Todas las importaciones deben
# llevar la misma versión: con dos direcciones distintas el navegador cargaría el módulo dos veces.
IMPORT = re.compile(r"""((?:\bfrom\s*|\bimport\s*\(?\s*)["'`])(\.{1,2}/[^"'`?]+\.js)(["'`])""")
LINK = re.compile(r"""((?:href|src)=")((?!https?:|/|data:)[^"?]+\.(?:css|js))(")""")

total = 0
for path in [app / "index.html", *sorted((app / "js").rglob("*.js"))]:
    pattern = LINK if path.suffix == ".html" else IMPORT
    text, count = pattern.subn(rf"\g<1>\g<2>?v={version}\g<3>", path.read_text(encoding="utf-8"))
    if count:
        path.write_text(text, encoding="utf-8")
        total += count
if not total:
    sys.exit("No se ha marcado ningún archivo")
print(f"{total} direcciones marcadas con la versión {version}")
