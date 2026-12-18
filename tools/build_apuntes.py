"""Enlaza las preguntas de SSDD con la página de los apuntes que las explica.

Los apuntes («Apuntes SSDD — Tiempo, Coordinación y Replicación») cubren los temas
de tiempo y estados globales, coordinación y acuerdo, y replicación. Cada pregunta
se asigna con reglas escritas a mano a partir del índice de los apuntes: la
primera regla que encaja con el enunciado y la respuesta correcta decide la
página. Las reglas que llevan página None marcan temas que los apuntes no tratan
(transacciones, votación dinámica, cálculo de fiabilidad…), para no enlazar a una
página que no los explica.

Uso:
    python3 tools/build_apuntes.py [ruta/a/los/apuntes.pdf]

Copia el PDF a app/temario/ssdd/apuntes.pdf (si se indica) y escribe
app/data/ssdd_apuntes.json.
"""

import json
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "app/temario/ssdd/apuntes.pdf"
OUT = ROOT / "app/data/ssdd_apuntes.json"

DECK = {
    "id": "apuntes",
    "title": "Apuntes: tiempo, coordinación y replicación",
    "file": "temario/ssdd/apuntes.pdf",
}

# (regex sobre el texto sin tildes y en minúsculas, página, título de la sección)
# Gana la primera que encaja: van de lo más concreto a lo más general.
RULES = [
    # Comunicación indirecta y temas que los apuntes no tratan: sin enlace.
    (r"suscri|subscri|publica(dor|cion)|publish|broker|rabbitmq|\bexchange|mqtt|mosquitto|"
     r"amqp|icestorm|colas? de (mensajes|trabajo)|working queue|comunicacion indirecta|"
     r"comunicacion de grupos|desacopl|callback|propagacion de eventos|concepto de .?evento", None, ""),
    # Replicación líder/seguidores antes que la regla de transacciones, porque
    # sus respuestas hablan de ACID y de consistencia débil.
    (r"tolerante a fallos", 39, "Replicación: por qué replicar"),
    (r"seguidores|followers?|replicacion (sincrona|asincrona)|esquema de replicacion asincrona",
     42, "Protocolo líder/seguidores"),
    (r"transacci|two.?phase|\b2pc\b|tpcp|\bacid\b|atomicidad|aislamiento|durabilidad|"
     r"bloqueo (estricto )?en dos fases|bloqueo todo|two.phase locking|"
     r"control (optimista|de concurrencia)|recovery|shadow|logging|actualizacion perdida|"
     r"lectura sucia|abortlist|operaciones no conflictiva", None, ""),
    (r"votacion (dinamica|jerarquica)|\bnv\b|coste medio|componentes en (serie|paralelo)|"
     r"sistema serie|q\(t\)|disponibilidad (de (un|este) servidor|de sistemas)|"
     r"disponibilidad es inversamente|fallo-error|tipo de fallo|tipos de fallos|"
     r"detectores de fallos|log de replicacion|data y sync|la fiabilidad de un sistema|"
     r"modelo de interaccion sincrono", None, ""),
    # Tema 2 — Algoritmos con nombre propio (antes que los conceptos de tiempo).
    (r"chandy|algoritmo de la instantanea|snapshot|captura su estado|capturados como estado|"
     r"canales utiliza", 16, "Snapshot de Chandy y Lamport"),
    (r"marzullo", 20, "Algoritmo de Marzullo y Neiger"),
    (r"maekawa|subconjuntos de votacion", 26, "Algoritmo de Maekawa"),
    (r"ricart|agrawala|primitivas multicast", 25, "Algoritmo de Ricart y Agrawala"),
    (r"\bchang\b|roberts", 30, "Elección en anillo (Chang y Roberts)"),
    (r"garcia.?molina|abuson|bully", 31, "Algoritmo del abusón (bully)"),
    # Tema 1 — Tiempo.
    (r"cristian", 6, "Algoritmo de Cristian"),
    (r"berkeley", 7, "Algoritmo de Berkeley"),
    (r"\bntp\b|estrato", 7, "NTP"),
    (r"\butc\b|\btai\b", 5, "Estándares de tiempo"),
    (r"sincronizacion (externa|interna)|sincronizacion de relojes fisicos|"
     r"sincronizar tiempo fisico", 6, "Sincronización externa e interna"),
    (r"\bsesgo|\bskew|\bderiva\b|\bdrift|oscilador", 4, "Skew y drift"),
    (r"herzio|hercio|resolucion\.?$|debido a su resolucion", 3, "Resolución del reloj"),
    (r"reloj(es)? (software|hardware)|\bc\(t\)", 3, "Reloj hardware y reloj software"),
    (r"vectorial|\brv\(|\brv[ab]\b", 12, "Relojes vectoriales"),
    (r"lamport de|\brl\(|\brl[ab]\b", 9, "Relojes de Lamport"),
    (r"reloj(es)? logicos?|reloj fisico y el logico", 9, "Relojes lógicos de Lamport"),
    # Multicast ordenado y fiable (antes que «causalidad»).
    (r"grupo (cerrado|abierto)|tipo de grupo", 34, "Comunicación de grupo"),
    (r"(multicast|multidifusion|mcast).*(fifo|causal|total|orden)|"
     r"(fifo|causal|total|orden).*(multicast|multidifusion|mcast)|secuenciador|"
     r"difusiones relacionadas|orden causal|orden total", 35, "Multicast ordenado"),
    (r"multicast fiable|multidifusion (fiable|confiable)|r-mcast|"
     r"(multicast|multidifusion).*(integridad|validez|acuerdo|safety)", 34, "Multicast fiable"),
    (r"reloj(es)? fisicos?|reloj global", 8, "Problema de los relojes físicos"),
    (r"causalidad|causal(es)? entre eventos|relacion causal|happened", 8,
     "La relación happened-before"),
    (r"eventos concurrentes|son concurrentes", 9, "Eventos concurrentes"),
    # Estados globales.
    (r"cuantos cortes", 19, "El retículo de estados globales"),
    (r"recolector de basura|deteccion de terminacion|por que se requiere obtener estados|"
     r"aplicacion del algoritmo", 15, "Para qué sirven los estados globales"),
    (r"posiblemente|definitivamente|possibly|definitely|predicado (global|p\b)|"
     r"evalua un cierto predicado", 20, "Predicados possibly y definitely"),
    (r"basura", 20, "Predicados sobre estados globales"),
    (r"\bcortes?\b|prefijos? de historia|frontera", 15, "Cortes consistentes"),
    (r"estados? globa|\bs\d{2,3}\b|diagrama de transicion|posible ejecucion|"
     r"valores de a, b y c|valores toman a, b y c|cuantos procesos", 19,
     "Estados globales y retículo"),
    # Tema 2 — Exclusión mutua, elecciones y acuerdo.
    (r"cuello de botella|servidor central|exclusion mutua (con servidor central|centralizada)|"
     r"algoritmo centralizado|coordinador priorizase", 23, "Algoritmo del servidor central"),
    (r"(\beleccion|algoritmo de eleccion).*anillo|anillo.*\beleccion", 30,
     "Elección en anillo (Chang y Roberts)"),
    (r"anillo|testigo|\btoken\b|consume ancho de banda", 24, "Algoritmo basado en anillo"),
    (r"(liveness|pervivencia).*\beleccion|\beleccion.*(liveness|pervivencia)", 29, "Elecciones"),
    (r"\beleccion|\belecciones|elegir un proceso|elegir un coordinador", 29, "Elecciones"),
    (r"exclusion mutua|seccion critica|safety|liveness", 22, "Exclusión mutua distribuida"),
    (r"bizantin|traidor|generales", 37, "Generales bizantinos"),
    (r"consistencia interactiva|vector de decision", 38, "Consistencia interactiva"),
    (r"consenso|propone el valor", 36, "Consenso"),
    # Tema 3 — Replicación.
    (r"dynamo", 49, "Consistencia eventual"),
    (r"monotonic|monotonica|read.your|writes.follow|session guarantees|centrados en el cliente",
     50, "Garantías de sesión"),
    (r"rowa", 53, "Ensamblaje de quórum (ROWA)"),
    (r"quorum|ensamblaje|\br ?= ?\d|lectura \d|escritura \d", 52, "Ensamblaje de quórum"),
    (r"\bcap\b|particiones de red", 44, "Teorema CAP"),
    (r"ventana de inconsistencia|lectura obsoleta|stale", 43, "Ventana de inconsistencia"),
    (r"multi.?master|multi.?lider|multi.?escritor|sin lider", 43,
     "Estrategias líder/seguidores"),
    (r"single writer|multiple readers?|\b1w", 41, "Single writer / multiple reader"),
    (r"balanceo de carga", 41, "Balanceo de carga sin estado"),
    (r"primary backup|primario|copia primaria|failover", 39, "Primary backup"),
    (r"consistencia (estricta|fuerte|lineal|secuencial)|\bestricta\b|linealizab|"
     r"(metodos|esquema) (optimista|pesimista)", 46, "Modelos de consistencia"),
    (r"consistencia (causal|fifo|eventual)", 47, "Modelos de consistencia"),
    (r"tolerante a fallos|replicacion|replicas?\b", 39, "Replicación: por qué replicar"),
    (r"modelos? de consistencia", 45, "Modelo de consistencia"),
]

# Índice de los apuntes para el visor: título de lo que se trata en cada página.
PAGE_TITLES = {
    1: "Portada e índice",
    2: "Modelo del sistema",
    3: "Relojes físicos y lógicos; reloj software",
    4: "Skew y drift",
    5: "Estándares de tiempo (TAI, UTC)",
    6: "Sincronización externa e interna; Cristian",
    7: "Cristian, NTP y Berkeley",
    8: "Problema de los relojes físicos; happened-before",
    9: "Orden causal y relojes de Lamport",
    10: "Lamport: piggybacking y orden total",
    11: "El problema de los relojes de Lamport",
    12: "Relojes vectoriales",
    13: "Ejemplo y comparación de relojes vectoriales",
    14: "Causalidad y concurrencia con relojes vectoriales",
    15: "Estados globales: historias y cortes",
    16: "Cortes consistentes; snapshot de Chandy y Lamport",
    17: "Snapshot: reglas de la marca",
    18: "Snapshot y cortes consistentes; linealizaciones",
    19: "Retículo de estados globales",
    20: "Predicados: possibly y definitely",
    21: "Condición CGS",
    22: "Exclusión mutua: safety",
    23: "Liveness, ordering y servidor central",
    24: "Algoritmo basado en anillo",
    25: "Ricart y Agrawala",
    26: "Ricart y Agrawala: análisis; Maekawa",
    27: "Maekawa: algoritmo",
    28: "Maekawa: interbloqueo y rendimiento",
    29: "Comparativa de exclusión mutua; elecciones",
    30: "Elección en anillo (Chang y Roberts)",
    31: "Algoritmo del abusón (bully)",
    32: "Bully: ejemplos",
    33: "Bully: análisis; comunicación de grupo",
    34: "Grupos; multicast básico y fiable",
    35: "Multicast ordenado; consenso",
    36: "Consenso; generales bizantinos",
    37: "Generales bizantinos",
    38: "Bizantinos: cota 3f+1; consistencia interactiva; replicación",
    39: "Por qué replicar; primary backup",
    40: "Primary backup: detección y designación",
    41: "Balanceo de carga; single writer / multiple reader",
    42: "Protocolo líder/seguidores",
    43: "Estrategias líder/seguidores; ventana de inconsistencia",
    44: "Teorema CAP",
    45: "CAP: productos; modelo de consistencia",
    46: "Modelos de consistencia: fuerte y secuencial",
    47: "Consistencia causal, FIFO y eventual",
    48: "Figuras: consistencia secuencial y causal",
    49: "Consistencia eventual; garantías de sesión",
    50: "Garantías de sesión",
    51: "Figuras: monotonic reads y writes",
    52: "Ensamblaje de quórum",
    53: "Quórum: casos y consistencia ajustable",
}

COMPILED = [(re.compile(pattern), page, title) for pattern, page, title in RULES]


def fold(text):
    text = unicodedata.normalize("NFD", text or "").lower()
    return "".join(ch for ch in text if unicodedata.category(ch) != "Mn")


def locate(question):
    correct = " ".join(o.get("text", "") for o in question["options"] if o.get("correct"))
    text = fold(f"{question['text']} {correct}")
    for pattern, page, title in COMPILED:
        if pattern.search(text):
            return (page, title) if page else None
    return None


def main():
    if len(sys.argv) > 1:
        PDF.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(sys.argv[1], PDF)
    if not PDF.exists():
        sys.exit(f"Falta {PDF}: pasa la ruta de los apuntes como argumento.")
    info = subprocess.run(["pdfinfo", str(PDF)], capture_output=True, text=True, check=True)
    pages = int(re.search(r"^Pages:\s+(\d+)", info.stdout, re.M).group(1))

    catalog = json.loads((ROOT / "app/data/exams.json").read_text(encoding="utf-8"))
    questions = {}
    total = 0
    for exam in catalog["exams"]:
        if exam.get("subject") != "ssdd" or not exam.get("interactive"):
            continue
        for question in exam["questions"]:
            total += 1
            found = locate(question)
            if found:
                questions[f"{exam['id']}::{question['id']}"] = {"page": found[0], "title": found[1]}

    OUT.write_text(
        json.dumps({"deck": {**DECK, "pages": pages, "slides": [
            {"page": page, "title": PAGE_TITLES.get(page, f"Página {page}")}
            for page in range(1, pages + 1)
        ]}, "questions": questions},
                   ensure_ascii=False, indent=1),
        encoding="utf-8",
    )
    print(f"Apuntes: {len(questions)} de {total} preguntas de SSDD enlazadas → {OUT}")


if __name__ == "__main__":
    main()
