# Examinador · Exámenes UCLM

Aplicación web estática para practicar los exámenes de **Redes I**, **Redes II** y
**Sistemas Distribuidos** de la Escuela Superior de Informática de la UCLM.

Muestra el PDF original y permite responder haciendo clic directamente sobre los
cuadros de las opciones. Al terminar, el botón **Corregir** indica qué respuestas
son correctas, cuáles fallaste y la puntuación obtenida.

> Herramienta de práctica no oficial. Los PDFs pertenecen a sus autores y a la
> UCLM; se incluyen únicamente con fines educativos.

## Características

- **180 exámenes** de las tres asignaturas, organizados en cursos desplegables y ordenados por prueba (P1, P2, recuperaciones y extraordinarias).
- **162 exámenes corregibles** con un total de **2.867 preguntas tipo test**.
- 18 exámenes en **modo lectura** (PDFs escaneados o sin solución reconocible).
- Respuesta haciendo clic en el propio PDF o desde la hoja de respuestas lateral.
- En móvil, las casillas del PDF se ocultan y la línea completa de cada respuesta
  actúa como zona táctil; al seleccionarla se resalta el texto sin taparlo.
- Zoom del PDF para leer mejor en pantallas pequeñas.
- Corrección con respuesta marcada, respuesta correcta y puntuación.
- Soporte de preguntas de **opción múltiple**.
- Penalizaciones leídas del enunciado: sin penalización, cada N fallos, por fallo
  o fracción de la nota de la pregunta.
- **Historial de intentos**: cada vez que corriges un examen se guarda un intento
  nuevo; al reiniciar el examen se borran las respuestas actuales, pero no el
  historial.
- **Progreso por asignatura** en la portada: porcentaje de exámenes aprobados
  (mejor intento ≥ 50 %) sobre exámenes resueltos, número de intentos y mejor
  resultado de cada examen.
- **Temario de Sistemas Distribuidos**: cada pregunta de SSDD puede abrir las
  diapositivas relacionadas del temario, con un visor PDF y un explorador por
  tema y página.
- **Repaso de preguntas falladas**: desde la portada se responden en orden aleatorio
  las preguntas falladas, con corrección inmediata y resumen final.
- **Filtro por estado**: sin resolver, resueltos, aprobados o suspendidos (mejor
  intento ≥ 50 %), combinable con la asignatura y la búsqueda. Los exámenes de solo
  lectura solo aparecen en «Todos».
- **Explicación sobre el PDF**: con el examen corregido, cada pregunta muestra un
  botón «?» que abre tu respuesta, la correcta y la explicación disponible.
- **Estudio** (pestaña «Estudio»): lecciones, 27 actividades interactivas, aventura por
  niveles, tarjetas con repaso espaciado, mapa conceptual, comparativas, guías y todos los
  documentos de Sistemas Distribuidos, filtrables por bloque y por parcial.
- **Simulador de Spotifice** (pestaña «Simulador»): ejecución paso a paso del proyecto
  base, los seis ejercicios y el despliegue con IceGrid, con todos los objetos, mensajes y
  fallos en una sola pantalla.
- **Preguntas teóricas de la Prueba 2** (pestaña «Sistemas Distribuidos», o `#/teoria`):
  tarjetas de una en una en tandas de 10, con la corrección y una explicación breve al
  momento y la puntuación al final. Sin problemas ni comunicación indirecta.
- **Tarjetas del parcial 2 de laboratorio** (pestaña «Laboratorio y casos», o
  `#/tarjetas-laboratorio`): lo mismo con las 640 preguntas de los ejercicios 3 a 6, con el
  código que responde a cada una. Se puede elegir entre las del enunciado y las del código.
- **Tests de laboratorio y Problemas y Casos** (pestaña «Laboratorio y casos»): tests
  de 30 preguntas de Sistemas Distribuidos, elegidas al azar de bancos más grandes y
  con las opciones barajadas: parcial 1 completo (15 preguntas de cada parte),
  parcial 2 completo (7 u 8 preguntas de cada ejercicio, del 3 al 6), un test por cada
  ejercicio de los dos parciales y el trabajo de IceGrid. Cada ejercicio tiene un banco
  de 160 preguntas (130 sobre el código y 30 sobre el enunciado), y se puede elegir si
  salen mitad y mitad o solo de un tipo. Cada pregunta corregida tiene un botón «Ver en los apuntes» que
  abre los apuntes del laboratorio en la página que la explica, y muestra el trozo de
  código real que da la respuesta. Una pompa de jabón
  flotante muestra la nota hasta el momento sobre el total del test (lo pendiente cuenta
  como en blanco); al pulsarla se ve el detalle, y se arrastra adonde se quiera. Al terminar se muestra la nota y todas las
  preguntas corregidas con una explicación.
- Progreso guardado en `localStorage`: puedes cerrar y volver más tarde.
- No necesita backend: todo se sirve como archivos estáticos desde el mismo sitio.
- Preparada para publicarse gratis con **GitHub Pages**.

## Estructura

```
.
├── app/                      # Aplicación que se publica
│   ├── index.html
│   ├── styles.css
│   ├── js/app.js             # Catálogo, visor PDF.js, respuestas y corrección
│   ├── js/lab-tests.js       # Tests de laboratorio y Problemas y Casos
│   ├── js/teoria.js          # Tarjetas: teoría de la Prueba 2 y parcial 2 de laboratorio (estilos en teoria.css)
│   ├── js/bubble.js          # Pompa de jabón de la nota (WebGL y física de muelles)
│   ├── js/code.js            # Código que responde a cada pregunta de laboratorio
│   ├── data/lab_tests.json   # Bancos de preguntas de esos tests (generado)
│   ├── data/exams.json       # Catálogo, preguntas, opciones y soluciones
│   ├── data/ssdd_temario.json# Índice de diapositivas y sugerencias por pregunta
│   ├── data/ssdd_explicaciones.json # Explicaciones de SSDD para el repaso
│   ├── pdfs/                 # Copias de los PDFs que muestra la app
│   ├── temario/ssdd/         # Copia de las diapositivas de SSDD
│   └── vendor/pdfjs/         # PDF.js, cmaps y fuentes estándar
├── temario/ssdd/             # PDFs originales del temario de SSDD
├── tools/build_exams.py      # Genera data/exams.json y copia los PDFs
├── tools/build_temario.py    # Genera ssdd_temario.json y copia las diapositivas
├── tools/build_explanations.py # Genera ssdd_explicaciones.json para el repaso
├── tools/ssdd_explicaciones_redactadas.json # Textos de las explicaciones de SSDD
├── tools/lab_tests/          # Bancos fuente: parcial1, parcial2 y problemas (IceGrid)
├── app/js/simulator.js       # Pantalla del simulador (estilos en app/simulador.css)
├── app/js/sim/               # Modelo de cada ejercicio, sin nada del navegador
├── tools/sim_*.{py,mjs}      # Código que enseña el simulador y contraste con el real
├── tools/build_lab_tests.py  # Valida los bancos y genera data/lab_tests.json
├── tools/lab_enunciados.py   # Preguntas basadas en los enunciados (lab_tests/enunciados/)
├── tools/build_teoria.py     # Genera data/teoria_p2.json (exámenes y tools/teoria_p2.txt)
├── tools/marcar_version.py  # Marca la versión de js y css al publicar (lo usa el workflow)
├── tools/lab_codigo.py       # Extrae el código que responde a cada pregunta
├── tools/lab_anexo.py        # Anexo de los apuntes: el código de cada pregunta
├── tools/lab_fragmentos.json # Fragmentos de código extraídos (generado)
├── past-exams/               # Clon original de UCLM-ESI/past-exams (no se sube)
├── .github/workflows/pages.yml
├── LICENSE
└── README.md
```

`past-exams/` y `recursos/` están en `.gitignore`: el primero es un repositorio
anidado y el segundo contiene los materiales del laboratorio (enunciados, proyecto,
música y el despliegue de IceGrid), que ocupan casi 2 GB. La app es
autocontenida: los PDFs y las diapositivas que necesita ya están copiados dentro
de `app/`.

## Ver la app en local

No abras `app/index.html` con `file://`: el navegador bloqueará `fetch()` y el
worker de PDF.js. Sirve la carpeta con cualquier servidor estático:

```bash
python3 -m http.server 8000 --directory app
```

Abre <http://localhost:8000>.

También puedes usar:

```bash
npx serve app
# o
cd app && php -S localhost:8000
```

## Regenerar el catálogo y los datos

Solo es necesario si añades, quitas o cambias exámenes en `past-exams/`.

Requisitos:

- Python 3.9 o superior.
- `pdftohtml` y `pdftotext` de **poppler-utils**.
  - Debian/Ubuntu: `sudo apt install poppler-utils`
  - macOS: `brew install poppler`
  - Windows: instala Poppler y añade su carpeta `bin` al `PATH`.

```bash
python3 tools/build_exams.py
```

El script:

1. Empareja cada PDF sin corregir con su versión `.solved.pdf`.
2. Usa el PDF corregido como documento visible y oculta los cuadros marcados.
3. Extrae coordenadas de preguntas, opciones y marcas de solución, y el texto
   completo de enunciados y opciones (varias líneas, listados y opciones en bloque).
4. Reparte los puntos de bloques y subapartados.
5. Detecta la penalización en el enunciado.
6. Copia los PDFs a `app/pdfs/` y escribe `app/data/exams.json`.

Los PDFs de `past-exams/` que no empiezan por `redes1_`, `redes2_` o `ssdd_` se
ignoran. Los duplicados exactos también se descartan.

## Publicar en GitHub Pages

Esta carpeta ya está inicializada como repositorio Git y tiene un commit inicial.
Solo falta asociarla a tu repositorio de GitHub:

1. Crea un repositorio vacío en GitHub (por ejemplo, `examinador`).
2. Desde la raíz de este proyecto:

   ```bash
   git remote add origin git@github.com:TU_USUARIO/examinador.git
   git push -u origin main
   ```

   Si prefieres empezar de cero:

   ```bash
   git init -b main
   git add .
   git commit -m "Examinador: app de práctica de exámenes"
   git remote add origin git@github.com:TU_USUARIO/examinador.git
   git push -u origin main
   ```

3. En GitHub, entra en **Settings → Pages**.
4. En **Build and deployment → Source**, elige **GitHub Actions**.
5. El workflow `.github/workflows/pages.yml` se ejecutará al hacer push a `main`.
6. Cuando termine, la app estará en:

   ```
   https://TU_USUARIO.github.io/examinador/
   ```

No hace falta configurar nada más: todas las rutas de la app son relativas, así
que funciona tanto en la raíz de un dominio como en un subdirectorio de proyecto.

### Tamaño del repositorio

La app ocupa unos **67 MB**, principalmente por los PDFs de examen (55 MB), las
diapositivas de SSDD (3,7 MB) y PDF.js (4,1 MB). Ningún archivo supera los
100 MB, el límite de GitHub. El repositorio queda muy por debajo del límite
blando de 1 GB.

## Cómo se calcula la nota

- Cada pregunta correcta suma sus puntos.
- Las preguntas en blanco no suman ni restan.
- Las incorrectas aplican la penalización indicada en el PDF:
  - `Cada 3 fallos restan 1 punto` (solo preguntas con 4 opciones o menos, si así
    lo indica el enunciado).
  - `Cada fallo resta X puntos`.
  - `Cada fallo resta 1/N de la nota de la pregunta`.
  - `Las respuestas incorrectas no restan`.
- La nota se muestra sobre los puntos de las preguntas tipo test corregibles.
  Si el examen completo incluye problemas o partes no tipo test, se indica el
  total oficial del examen en el resultado.
- Algunos PDFs antiguos tienen erratas en los puntos por pregunta (por ejemplo,
  marcan `(5p)` en un test de 8 puntos). En esos casos la puntuación se normaliza
  al total declarado en el enunciado.

### Preguntas que no cuentan

En el curso 2026/27, **Comunicación indirecta** entra en la Prueba 1 de Sistemas
Distribuidos y no en la Prueba 2. Por eso, en todas las pruebas 2 de SSDD
(ordinarias y extraordinarias) esas preguntas están bloqueadas: no se pueden
responder, no suman, no restan y sus puntos salen del total. Al corregir se sigue
viendo su respuesta correcta y su explicación. El aprobado sigue siendo el 50 %
de los puntos que cuentan.

La lista está en `app/js/no-puntuan.js` y es manual. Los intentos guardados se
recalculan con sus respuestas al abrir la app. Si cambian los PDFs de esas pruebas,
revisa que los identificadores sigan siendo los mismos.

## Historial, intentos y tasa de aprobados

Cada vez que pulsas **Corregir** se añade un intento al historial del examen.
El historial se guarda en la misma entrada de `localStorage` que las respuestas,
así que no se pierde al cerrar el navegador. **Reiniciar** borra las respuestas
actuales y el resultado en pantalla, pero conserva los intentos anteriores.

La portada muestra tres tarjetas, una por asignatura. El porcentaje se calcula
así:

- **Numerador:** exámenes corregibles distintos cuyo mejor intento alcanza el
  50 % o más.
- **Denominador:** exámenes corregibles distintos con al menos un intento
  guardado.
- Un examen con varios intentos cuenta una sola vez; para saber si está aprobado
  se usa su mejor intento.

El histórico de un examen concreto muestra la fecha, la puntuación, el porcentaje,
la etiqueta Aprobado/Suspenso y el desglose de aciertos, fallos y preguntas en
blanco. Las correcciones antiguas guardadas antes de existir el historial se
migran como primer intento al abrir el examen.

## Repaso de preguntas falladas

Al pulsar **Corregir**, las preguntas respondidas mal se añaden a un registro en
`localStorage`; las dejadas en blanco no cuentan como fallo. La primera vez que se
abre la app con esta función también se incorporan los fallos de los intentos ya
guardados en el historial.

El botón **Responder preguntas fallidas** de la portada las presenta en orden
aleatorio. Una pregunta acertada sale del registro en ese momento, así que el
avance no se pierde si se abandona el repaso; una fallada sigue guardada. Acertar
la pregunta al repetir el examen completo no la elimina: solo el repaso lo hace.

Las explicaciones de SSDD están **redactadas con IA a partir del temario y de la
solución de cada examen**, y **no están revisadas por el profesorado**. Algunas
preguntas tratan temas que no están en las diapositivas (por ejemplo, relojes,
consenso o replicación); ahí se apoyan en conocimiento general. Si una explicación
cree que la solución es dudosa, lo indica con «Ojo». Cubren 797 de las 865 preguntas
de SSDD; el resto depende sobre todo de figuras o de datos de otra parte del examen, y
la app lo indica.
Redes I y Redes II no tienen temario en el proyecto ni explicaciones.

Los textos están en `tools/ssdd_explicaciones_redactadas.json`, indexados por una
huella de la pregunta. Tras regenerar el catálogo o el temario, ejecuta:

```bash
python3 tools/build_explanations.py
```

Una pregunta cuyo texto o solución cambie se queda sin explicación hasta que se
redacte de nuevo.

## Tests de laboratorio y Problemas y Casos

La pestaña **Laboratorio y casos** del catálogo (o `#/laboratorio`) tiene estos tests de
Sistemas Distribuidos:

| Test | Contenido | Banco |
|---|---|---|
| Laboratorio · Parcial 1 completo | Proyecto base de Spotifice con el ejercicio 1 (control de la reproducción) y ejercicio 2 (playlists), 15 preguntas de cada parte | 320 preguntas |
| Laboratorio · Parcial 1: ejercicio 1 o 2 | Una de las dos partes por separado | 160 preguntas cada uno |
| Laboratorio · Parcial 2 completo | Ejercicios 3 (autenticación), 4 (caducidad de sesiones), 5 (búsqueda con IceStorm) y 6 (directorio), 7 u 8 preguntas de cada uno | 640 preguntas |
| Laboratorio · Parcial 2: ejercicio 3, 4, 5 o 6 | Un ejercicio por separado | 160 preguntas cada uno |
| Problemas y Casos · Trabajo de IceGrid | Escenarios de despliegue (`deploy_es`) y ejercicio 7 (grupo de réplica) | 160 preguntas |

Cada intento toma **30 preguntas al azar** del banco y baraja sus opciones. Hay una
única respuesta correcta. Un acierto suma 1, una pregunta en blanco 0, y **cada 3
fallos restan 1**. La nota se da sobre 10. Al terminar se muestran la puntuación, un
acceso rápido a cada pregunta y las 30 preguntas corregidas, con tu respuesta, la
correcta y una explicación breve. El intento en curso y el historial se guardan en
`localStorage`.

Las preguntas buscan ser difíciles: casos concretos, secuencias de operaciones y
distractores plausibles.

A la derecha del test hay un índice con los números de las preguntas (en el móvil, en
horizontal bajo la barra de progreso): marca las acertadas y las falladas y sirve para
saltar de una a otra.

Para que la longitud no delate la respuesta, `tools/build_lab_tests.py` rechaza un banco si la correcta es la opción más larga en
más del 30 % de las preguntas, o la más corta en más del 35 %:

```bash
python3 tools/build_lab_tests.py
```

En los ficheros fuente de `tools/lab_tests/`, la primera opción de cada pregunta es la
correcta. En `parcial1.json` y `parcial2.json` cada pregunta lleva además `"ex"` (1 o 2,
y 3, 4, 5 o 6; el 1 incluye el proyecto base): el script
genera con ellas un test por ejercicio, comprueba que cada uno tenga al menos 30
preguntas sin sesgo de longitud, y marca el test completo para que la app reparta
las 30 preguntas a partes iguales entre los ejercicios. La app nunca la muestra en esa posición fija.

### Preguntas sobre los enunciados

De cada banco, 30 preguntas por ejercicio salen de lo que pide el enunciado y no de la
implementación. Están en `tools/lab_tests/enunciados/*.txt`, con este formato:

```
@ e5 2                 (documento y página del enunciado)
? Pregunta
+ Opción correcta
- Opción incorrecta    (tres)
= Por qué
x Por qué no las otras
```

No llevan código: al corregirlas aparece el botón «Ver en el enunciado», que abre el PDF
en esa página. Se añaden detrás de las demás para no cambiar los identificadores guardados.

### El código que responde a cada pregunta

Al responder, bien o mal, y también en la corrección final, la explicación va acompañada
del **trozo de código real que da la respuesta**, con su fichero, sus números de línea y
las líneas decisivas resaltadas (`app/js/code.js`). Sale del proyecto base, de las
soluciones de los ejercicios, de sus pruebas, de los descriptores de IceGrid o de la
salida de las pruebas de despliegue. Las preguntas conceptuales, o las que plantean una
variación, muestran el código original más cercano.

Cada pregunta lo indica en `"c"` con referencias escritas a mano, «fichero
inicio-fin líneas_destacadas» (los alias están en `tools/lab_codigo.py`):

```json
"c": ["e1r 189-198 195-198", "gp 85-95 93-94"]
```

El código original está en `recursos/`, que no se publica. Al cambiar una referencia o
una solución hay que volver a extraer los fragmentos y generar los datos:

```bash
python3 tools/lab_codigo.py
python3 tools/build_lab_tests.py
```

El generador rechaza una pregunta sin código (salvo las de enunciado) o con una referencia que no exista.

### Apuntes del laboratorio

Los apuntes del laboratorio (por tipos de pregunta, con un capítulo por ejercicio) se
escriben en Markdown en `tools/apuntes_lab/` y se maquetan como PDF en
`app/temario/lab/apuntes_laboratorio.pdf` con Chromium sin interfaz:

```bash
python3 tools/apuntes_lab/build.py
python3 tools/build_lab_tests.py
```

El segundo paso recalcula los enlaces: `tools/lab_apuntes.py` compara cada pregunta
(enunciado, respuesta correcta y explicación) con los apartados de los capítulos de su
ejercicio y guarda en `"a"` la página y el título del apartado más parecido. Las páginas
salen de buscar cada título en el texto del PDF, así que hay que regenerar los enlaces
siempre que cambien los apuntes.

Al final va un anexo con **el código que responde a cada pregunta** (`tools/lab_anexo.py`),
que sale de los bancos y de `tools/lab_fragmentos.json`: por cada ejercicio, cada trozo de
código con las preguntas que contesta. Si cambian las preguntas o sus referencias hay que
volver a generar el PDF.

Como el profesorado ha avisado de que en las pruebas se pregunta por detalles concretos
de la implementación y por variaciones de los ejercicios, las preguntas del laboratorio
salen del código de las soluciones (orden de las comprobaciones, mensajes de cada
excepción, cerrojos, hilos, propiedades y sus valores por defecto) y plantean cambios
del tipo «¿qué pasa si…?». Los enunciados pueden incluir fragmentos de código en varias
líneas.

Las preguntas de Problemas y Casos se basan en un despliegue real con IceGrid
3.7.10: los 8 escenarios del enunciado y el ejercicio 7, montados y medidos en
`recursos/icegrid/`, una carpeta local que no se publica (descriptores, configuración,
`Makefile`, `pruebas/probar.sh` y las transcripciones de cada prueba).

Las preguntas y explicaciones están **redactadas con IA a partir de los enunciados, los
apuntes y las soluciones del laboratorio y esas pruebas**, y **no están revisadas por el profesorado**.

## Simulador de Spotifice

`#/simulador/e0` … `e7` (proyecto base, ejercicios 1 a 6 e IceGrid). El menú tiene cuatro
pestañas:

- **Interfaz:** una aplicación de música sencilla, con los botones y listas de cada
  ejercicio. Incluye casos preparados: dejan el sistema en un punto difícil de alcanzar
  (un servidor caído, una sesión caducada…) y las pulsaciones las da el usuario. Las
  pantallas y los casos están en `app/js/sim/interfaz.js`.
- **Demos:** ejecuciones completas que se reproducen solas.
- **A mano:** todas las operaciones y averías, desde cualquier situación.
- **Todo:** la tabla con todas las acciones desde todas las situaciones.

Cada paso guarda una copia del estado, por eso se puede avanzar y retroceder. En pantallas
grandes los paneles se redimensionan arrastrando sus bordes, y las tarjetas se mueven y se
estiran (`app/js/sim-layout.js`, guardado en `localStorage`). Los mensajes se pueden
apartar, o atenuar con el botón del ojo.

Los modelos de `app/js/sim` repiten en JavaScript la lógica de las soluciones. Para saber
que no mienten, se ejecutan las mismas acciones sobre los sirvientes reales con ZeroC Ice
e IceStorm y se comparan resultado y estado:

```bash
python3 tools/sim_contraste.py    # ejercicios base a 6; necesita recursos/ e Ice instalado
node tools/sim_trazas.mjs codigo > /dev/null  # comprueba también los casos de la interfaz
python3 tools/sim_codigo.py       # copia a app/data/sim_code.json el código que se enseña
```

El audio se simplifica a tres bloques por pista y el tiempo es simulado. El modelo de
IceGrid se comprobó aparte con un despliegue de verdad, solo en sus comportamientos
principales (reparto, réplicas caídas o deshabilitadas, activación bajo demanda y registry
parado).

## Preguntas teóricas de la Prueba 2

`tools/build_teoria.py` junta 197 preguntas de todos los exámenes publicados, elegidas a mano
(`EXAMS`): las de la Prueba 2 y las de estos temas que salieron en otras pruebas. Quedan fuera
las repetidas, las que piden calcular o mirar una figura y las de comunicación indirecta. Las
de transacciones, fiabilidad y otros asuntos que no están en los apuntes forman un tema aparte,
que no entra en «Todos los temas». Las 62 redactadas a partir de los apuntes
(`tools/teoria_p2.txt`) solo salen si se marca la casilla. Cada tanda mezcla al azar
las que no se han visto y las falladas. Las acertadas no vuelven hasta que no queda ninguna
pendiente; entonces empieza otra vuelta con todas. Si quedan menos de 10, la tanda es más corta.

```bash
python3 tools/build_teoria.py
```

## Estudio de Sistemas Distribuidos

Ruta `#/estudio`. El código está en `app/js/estudio/` y los estilos en `app/estudio.css`:

| Pieza | Dónde |
|---|---|
| Lecciones (fuente en Markdown) | `tools/estudio/t1.md` … `t10.md`, y los apuntes de `tools/apuntes_lab/` |
| Temas, parciales y mundos | `app/js/estudio/temas.js` |
| Tarjetas, glosario, verdadero o falso, huecos, guías | `app/js/estudio/contenido/` |
| Actividades | `app/js/estudio/actividades/` (algoritmos en `logica.js`) |
| Progreso, puntos y racha | `store.js`, clave `examinador:v1:estudio` del navegador |

Tras tocar una lección o los apuntes del laboratorio:

```bash
python3 tools/build_estudio.py    # genera app/data/estudio/lecciones.json
node tools/estudio_prueba.mjs     # comprueba los algoritmos y las trazas
```

`build_estudio.py` también copia a `app/temario/lab/` los enunciados que haya en `recursos/`.
Las preguntas de cada sección se enlazan por la página de los apuntes que las explica.

## Temario de Sistemas Distribuidos

La app incluye cuatro temas de SSDD en `app/temario/ssdd/`:

- Introducción y conceptos básicos.
- Comunicación indirecta.
- Diseño de protocolos.
- Invocación remota.

Cada pregunta de SSDD muestra un botón **Temario** en la hoja de respuestas. Al
pulsarlo se abre un visor con hasta tres diapositivas sugeridas y un explorador
para cambiar de tema o de página. Las sugerencias se generan con un mapeo
heurístico bilingüe (español/inglés) a partir del texto de la pregunta y de la
respuesta correcta. No es una correspondencia manual: puede haber preguntas sin
sugerencias claras (por ejemplo, temas que no están en estos cuatro temas) y
alguna sugerencia aproximada. En esos casos se puede explorar el temario completo
desde el selector.

Para regenerar el índice y copiar las diapositivas a la app:

```bash
python3 tools/build_temario.py
```

El script necesita los PDFs originales en `temario/ssdd/` y las herramientas
`pdfinfo` y `pdftotext` de poppler-utils. Escribe
`app/data/ssdd_temario.json` y copia los PDFs a `app/temario/ssdd/`. Si añades o
cambias diapositivas, actualiza la lista `DECKS` del script y vuelve a ejecutarlo.

### Apuntes de tiempo, coordinación y replicación

Las preguntas de SSDD sobre tiempo, estados globales, coordinación, elecciones,
consenso y replicación enlazan con la página de los apuntes
(`app/temario/ssdd/apuntes.pdf`) que las explica. El botón **Temario** y el botón
**Ver en los apuntes** de cada explicación abren el visor por esa página.

El enlace se decide con reglas escritas a mano en `tools/build_apuntes.py`: la
primera que encaja con el enunciado y la respuesta correcta fija la página. Los
temas que los apuntes no tratan (comunicación indirecta, transacciones, votación
dinámica, cálculo de fiabilidad…) se quedan sin enlace. Para actualizar los apuntes
o el catálogo:

```bash
python3 tools/build_apuntes.py "ruta/a/Apuntes SSDD.pdf"
```

## Añadir nuevos exámenes

1. Coloca el PDF en `past-exams/` con el nombre `asignatura_CURSO_CODIGO.pdf`
   (por ejemplo, `redes2_2627_P1.pdf`).
2. Si tienes la versión corregida, guárdala como
   `redes2_2627_P1.solved.pdf`. La app usará la versión corregida y ocultará las
   marcas.
3. Ejecuta `python3 tools/build_exams.py`.
4. Revisa el resultado en local.
5. Haz commit de `app/data/exams.json` y de los PDFs nuevos de `app/pdfs/`.

## Créditos y licencia

- Código de la aplicación: licencia MIT (ver `LICENSE`).
- PDFs: recopilación del repositorio
  [UCLM-ESI/past-exams](https://github.com/UCLM-ESI/past-exams). Los derechos
  pertenecen a sus autores y a la Universidad de Castilla-La Mancha.
- [PDF.js](https://mozilla.github.io/pdf.js/) (Mozilla, Apache 2.0) incluido en
  `app/vendor/pdfjs/`.

## Problemas frecuentes

**No carga el catálogo o el PDF.** Estás abriendo la app con `file://`. Usa un
servidor local o GitHub Pages.

**El PDF se ve pero las opciones no están alineadas.** El generador usa las
coordenadas del texto del PDF. Si el PDF es una imagen escaneada sin capa de
texto, aparecerá en modo lectura. Para PDFs nuevos, comprueba que `pdftotext`
extrae texto.

**Una pregunta no se corrige.** El generador solo incluye preguntas con al menos
dos opciones y una marca de solución reconocible. Las preguntas sin marca se
omiten de la corrección, aunque siguen visibles en el PDF.

**La puntuación no coincide con el examen.** Revisa la nota que aparece en el
resultado: puede que el examen tenga partes no tipo test o una errata en los
puntos por pregunta. El detalle pregunta a pregunta está siempre disponible.
