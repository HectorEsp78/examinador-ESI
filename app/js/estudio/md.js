/* Convierte el texto de las lecciones (tools/estudio y tools/apuntes_lab) en HTML. */
import { btn, code, esc, h, icon, verdict } from "./ui.js";
import { shuffle } from "./logica.js";
import * as store from "./store.js";

export function inline(text) {
  const kept = [];
  const keep = (html) => `\u0001${kept.push(html) - 1}\u0001`;
  let out = text.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  out = esc(out)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(«¿])\*([^*\s][^*]*?)\*(?=$|[\s).,;:»?])/g, "$1<em>$2</em>");
  return out.replace(/\u0001(\d+)\u0001/g, (_, i) => kept[i]);
}
const cells = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|(?![^`]*`(?:[^`]*`[^`]*`)*[^`]*$)/).map((c) => c.trim().replace(/\\\|/g, "|"));
const KINDS = { CLAVE: ["star", "Idea clave"], TRAMPA: ["bolt", "Cuidado"], EJEMPLO: ["play", "Ejemplo"], PREGUNTA: ["talk", "Piénsalo"] };

export function tableHtml(lines) {
  const [head, , ...rows] = lines.map(cells);
  return `<div class="es-table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => `<td data-h="${esc(head[i] || "")}">${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

export function parse(md) {
  const lines = md.split("\n");
  const out = [];
  let i = 0;
  let title = "";
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^\s*```/.test(line)) {
      const lang = line.trim().slice(3).trim();
      const body = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) body.push(lines[i]);
      i++;
      out.push({ k: "code", lang, text: body.join("\n") });
    } else if (/^#{2,6} /.test(line)) {
      out.push({ k: "h", text: line.replace(/^#+ /, "") }); i++;
    } else if (/^Tabla: /.test(line)) { title = line.slice(7); i++; }
    else if (/^\s*\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      out.push({ k: "table", title, rows }); title = "";
    } else if (/^>/.test(line)) {
      const body = [];
      while (i < lines.length && /^>/.test(lines[i])) body.push(lines[i++].replace(/^> ?/, ""));
      const m = body[0].match(/^\[(\w+)\]\s*(.*)$/);
      out.push({ k: "note", kind: m?.[1] || "", title: m?.[2] || "", body: (m ? body.slice(1) : body).join("\n") });
    } else if (line.startsWith("? ")) {
      const q = { k: "check", q: line.slice(2), o: [], why: "" };
      for (i++; i < lines.length && /^[+\-=] /.test(lines[i]); i++) {
        if (lines[i][0] === "=") q.why = lines[i].slice(2);
        else q.o.push({ text: lines[i].slice(2), ok: lines[i][0] === "+" });
      }
      out.push(q);
    } else if (line.startsWith("@ ")) { out.push({ k: "embed", id: line.slice(2).trim() }); i++; }
    else if (/^\s*([-*]|\d+\.) /.test(line)) {
      const items = [];
      const ordered = /^\s*\d/.test(line);
      while (i < lines.length && (/^\s*([-*]|\d+\.) /.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
        if (/^\s*([-*]|\d+\.) /.test(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.) /, ""));
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      out.push({ k: "list", ordered, items });
    } else {
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(\s*```|#{2,6} |\s*\||>|\? |@ |\s*([-*]|\d+\.) |Tabla: )/.test(lines[i])) para.push(lines[i++].trim());
      if (!para.length) para.push(lines[i++]);
      out.push({ k: "p", text: para.join(" ") });
    }
  }
  return out;
}

export function blockHtml(b) {
  if (b.k === "h") return `<h3>${inline(b.text)}</h3>`;
  if (b.k === "p") return `<p>${inline(b.text)}</p>`;
  if (b.k === "code") return code(b.text, b.lang === "slice" ? "ice" : b.lang === "python" ? "py" : b.lang || "");
  if (b.k === "table") return (b.title ? `<p class="es-cap">${inline(b.title)}</p>` : "") + tableHtml(b.rows);
  if (b.k === "list") return `<${b.ordered ? "ol" : "ul"}>${b.items.map((x) => `<li>${inline(x)}</li>`).join("")}</${b.ordered ? "ol" : "ul"}>`;
  if (b.k === "note") {
    const [ic, name] = KINDS[b.kind] || ["star", ""];
    return `<aside class="es-note ${b.kind.toLowerCase()}"><p class="es-note-h">${icon(ic)}<span>${name}</span>${b.title ? `<strong>${inline(b.title)}</strong>` : ""}</p>${parse(b.body).map(blockHtml).join("")}</aside>`;
  }
  return "";
}

/* Pinta un texto en root. key identifica las comprobaciones; embed(id, nodo) monta actividades. */
export function render(root, md, { key = "", embed = null } = {}) {
  let n = 0;
  for (const b of parse(md)) {
    if (b.k === "check") root.append(check(b, `${key}#${n++}`));
    else if (b.k === "embed") {
      const slot = h("div.es-embed");
      root.append(slot);
      embed?.(b.id, slot);
    } else root.insertAdjacentHTML("beforeend", blockHtml(b));
  }
}

function check(b, key) {
  const out = h("div.es-verdict", { hidden: true });
  const node = h("section.es-check", {}, h("p.es-check-q", { html: `${icon("talk")}<span>${inline(b.q)}</span>` }));
  const options = shuffle(b.o).map((o) => btn(inline(o.text), (e) => {
    const me = e.currentTarget;
    me.classList.add(o.ok ? "ok" : "no");
    out.hidden = false;
    verdict(out, o.ok, `<strong>${o.ok ? "Correcto." : "No es esa."}</strong> ${o.ok ? inline(b.why) : "Prueba otra."}`);
    if (o.ok) { node.querySelectorAll("button").forEach((x) => (x.disabled = true)); store.check(key, true); } else me.disabled = true;
  }, "opt"));
  node.append(h("div.es-opts", {}, options), out);
  return node;
}
