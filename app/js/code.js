/*
 * Fragmentos de código que acompañan a la explicación de una pregunta del laboratorio.
 * Cada pregunta trae [[clave, líneas destacadas], ...]; el texto está en data.code[clave]:
 * f (fichero), w (de dónde sale), n (número de la primera línea), l (lenguaje) y t (texto).
 */

const PY =
  "and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|finally|for|from|if|import|in|is|lambda|match|None|not|or|pass|raise|return|self|True|False|try|while|with|yield";
const ICE =
  "bool|byte|class|enum|exception|extends|idempotent|int|interface|long|module|optional|sequence|string|struct|throws|void";
const STRING = `[rbf]{0,2}"(?:\\\\.|[^"\\\\\\n])*"|[rbf]{0,2}'(?:\\\\.|[^'\\\\\\n])*'`;

// Orden de los grupos: comentario, cadena, palabra clave.
const GRAMMARS = {
  py: new RegExp(`(#[^\\n]*)|("""[\\s\\S]*?(?:"""|$)|\\b${STRING}|${STRING})|\\b(${PY})\\b`, "g"),
  ice: new RegExp(`(//[^\\n]*)|(${STRING})|\\b(${ICE})\\b`, "g"),
  xml: /(<!--[\s\S]*?(?:-->|$))|("[^"]*")|(<\/?[\w-]+|\/?>)/g,
  json: /(?!)()|("(?:\\.|[^"\\\n])*")|\b(true|false|null)\b/g,
  conf: new RegExp(`((?:^|(?<=\\s))#[^\\n]*)|(${STRING})|(^[ \\t]*(?:- )?[\\w.-]+(?=\\s*[:=]))`, "gm"),
};
const CLASSES = ["com", "str", "key"];

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Devuelve el código coloreado línea a línea (un comentario puede ocupar varias).
export function highlight(text, lang) {
  const grammar = GRAMMARS[lang];
  if (!grammar) return text.split("\n").map(esc);
  let html = "";
  let last = 0;
  for (const match of text.matchAll(grammar)) {
    if (!match[0]) continue;
    const cls = CLASSES[match.slice(1).findIndex((group) => group !== undefined)];
    html += esc(text.slice(last, match.index));
    html += match[0]
      .split("\n")
      .map((part) => `<i class="tk-${cls}">${esc(part)}</i>`)
      .join("\n");
    last = match.index + match[0].length;
  }
  return (html + esc(text.slice(last))).split("\n");
}

export function snippetHtml(snippet, marked) {
  const lines = highlight(snippet.t, snippet.l)
    .map((line, i) => {
      const number = snippet.n + i;
      const hit = marked.includes(number) ? " hit" : "";
      return `<span class="code-line${hit}"><span class="code-n" aria-hidden="true">${number}</span><span class="code-t">${line || " "}</span></span>`;
    })
    .join("");
  return `
    <figure class="code-snippet">
      <figcaption><strong>${esc(snippet.f)}</strong><span>${esc(snippet.w)}</span></figcaption>
      <pre tabindex="0" aria-label="Código de ${esc(snippet.f)}, desde la línea ${snippet.n}"><code>${lines}</code></pre>
    </figure>`;
}

export function codeHtml(refs, code) {
  const blocks = (refs || [])
    .filter(([key]) => code?.[key])
    .map(([key, marked]) => snippetHtml(code[key], marked));
  if (!blocks.length) return "";
  return `
    <div class="code-answer">
      <h3>El código que lo responde</h3>
      <p class="code-hint">Las líneas resaltadas son las que dan la respuesta.</p>
      ${blocks.join("")}
    </div>`;
}
