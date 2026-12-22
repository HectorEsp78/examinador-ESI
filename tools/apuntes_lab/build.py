#!/usr/bin/env python3
"""Convierte los .md de este directorio (en orden) a un HTML maquetado y luego a PDF.

Son los apuntes del laboratorio de Sistemas Distribuidos. Por defecto el PDF se
escribe en app/temario/lab/apuntes_laboratorio.pdf, que es el que enlazan las
preguntas de los tests de laboratorio (tools/build_lab_tests.py). Tras cambiarlos,
vuelve a ejecutar ese script para recalcular los enlaces.

Markdown mínimo: # ## ###, párrafos, listas (- y 1.), ```código```, tablas |..|,
recuadros «> [TIPO] Título» (CLAVE, TRAMPA, EJEMPLO, PREGUNTA, NOTA) y **negrita**,
*cursiva*, `código`. «---pagina---» fuerza un salto de página.

Al final se añade el anexo con el código de cada pregunta (tools/lab_anexo.py), que sale de
los bancos de preguntas, no de los .md.
"""
import html
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE.parent))
import lab_anexo  # noqa: E402

PDF = ROOT / "app/temario/lab/apuntes_laboratorio.pdf"
CHROME = Path.home() / ".cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell"

BOX = {
    "CLAVE": ("clave", "Idea clave"),
    "TRAMPA": ("trampa", "Cuidado"),
    "EJEMPLO": ("ejemplo", "Ejemplo resuelto"),
    "PREGUNTA": ("pregunta", "Así lo preguntan"),
    "NOTA": ("nota", "Nota"),
}


def inline(text):
    codes = []

    def keep(m):
        codes.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    t = re.sub(r"`([^`]+)`", keep, text)
    t = html.escape(t, quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", t)
    t = t.replace(" -> ", " → ").replace(" <- ", " ← ")
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], t)


toc = []


def slug(text, n=[0]):
    n[0] += 1
    return f"s{n[0]}"


def heading(level, title):
    sid = slug(title)
    if level <= 2:
        toc.append((level, title, sid))
    return f'<h{level} id="{sid}">{inline(title)}</h{level}>'


def convert(lines):
    out = []
    i = 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
            continue
        if s == "---pagina---":
            out.append('<div class="pb"></div>')
            i += 1
            continue
        if s.startswith("```"):
            lang = s[3:].strip()
            i += 1
            buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            out.append(f'<pre class="{lang}"><code>{html.escape(chr(10).join(buf))}</code></pre>')
            continue
        m = re.match(r"^(#{1,3})\s+(.*)$", s)
        if m:
            out.append(heading(len(m.group(1)), m.group(2)))
            i += 1
            continue
        if s.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            head = buf[0]
            m = re.match(r"^\[(\w+)\]\s*(.*)$", head)
            kind, title = ("nota", "Nota")
            if m and m.group(1) in BOX:
                kind, default = BOX[m.group(1)]
                title = m.group(2) or default
                buf = buf[1:]
            out.append(f'<div class="box {kind}"><div class="boxt">{inline(title)}</div>{convert(buf)}</div>')
            continue
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(lines[i].strip())
                i += 1
            cells = [[c.strip() for c in r.strip("|").split("|")] for r in rows]
            head, body = cells[0], [r for r in cells[1:] if not re.match(r"^:?-{2,}", r[0])]
            t = ["<table><thead><tr>"] + [f"<th>{inline(c)}</th>" for c in head] + ["</tr></thead><tbody>"]
            for r in body:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table>")
            out.append("".join(t))
            continue
        if re.match(r"^(-|\d+\.)\s", s):
            ordered = bool(re.match(r"^\d+\.", s))
            items = []
            while i < len(lines) and lines[i].strip():
                cur = lines[i]
                if re.match(r"^\s*(-|\d+\.)\s", cur) and (len(cur) - len(cur.lstrip())) < 2:
                    items.append([re.sub(r"^\s*(-|\d+\.)\s", "", cur)])
                elif re.match(r"^\s{2,}(-|\d+\.)\s", cur):
                    items[-1].append(cur[2:])
                else:
                    items[-1].append(cur.strip())
                i += 1
            tag = "ol" if ordered else "ul"
            parts = []
            for it in items:
                first = [it[0]]
                rest = it[1:]
                sub = [r for r in rest if re.match(r"^(-|\d+\.)\s", r.strip())]
                cont = [r for r in rest if r not in sub]
                body = inline(" ".join(first + cont))
                if sub:
                    body += convert(sub)
                parts.append(f"<li>{body}</li>")
            out.append(f"<{tag}>{''.join(parts)}</{tag}>")
            continue
        buf = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#|>|\||```|(-|\d+\.)\s)", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        out.append(f"<p>{inline(' '.join(buf))}</p>")
    return "".join(out)


def main():
    files = sorted(HERE.glob("[0-9]*.md"))
    body = "".join(f'<section class="chapter">{convert(f.read_text(encoding="utf-8").splitlines())}</section>'
                   for f in files)
    body += lab_anexo.build(heading)
    toc_html = "".join(
        f'<li class="l{lvl}"><a href="#{sid}">{inline(t)}</a></li>' for lvl, t, sid in toc)
    css = (HERE / "style.css").read_text(encoding="utf-8")
    cover = (HERE / "cover.html").read_text(encoding="utf-8")
    doc = f"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<title>Apuntes del laboratorio de Sistemas Distribuidos</title><style>{css}</style></head>
<body>{cover}<nav class="toc"><h1>Índice</h1><ul>{toc_html}</ul></nav>{body}</body></html>"""
    out_html = HERE / "apuntes.html"   # intermedio, ignorado por git
    out_html.write_text(doc, encoding="utf-8")
    pdf = Path(sys.argv[1]) if len(sys.argv) > 1 else PDF
    subprocess.run([str(CHROME), "--headless", "--no-sandbox", "--disable-gpu",
                    "--no-pdf-header-footer", f"--print-to-pdf={pdf}", out_html.as_uri()],
                   check=True, capture_output=True)
    print("PDF:", pdf)


if __name__ == "__main__":
    main()
