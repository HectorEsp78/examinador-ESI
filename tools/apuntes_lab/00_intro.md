# Cómo usar estos apuntes

El profesorado ha avisado de que en las pruebas «se preguntan cosas específicas de la implementación o variaciones» de los ejercicios. Por eso estos apuntes no repiten el enunciado: explican **cómo está hecha la solución** y **qué pasaría si se cambiara algo**, que es lo que piden las preguntas tipo test.

## Los seis tipos de pregunta

Casi todas las preguntas de los tests encajan en uno de estos tipos. Conviene reconocerlos, porque cada uno se resuelve de una forma distinta.

| Tipo | Qué te piden | Cómo se resuelve |
|---|---|---|
| Orden de las comprobaciones | Qué excepción sale cuando fallan dos cosas a la vez | Recordar qué línea va primero en el método |
| Mensajes y tipos de excepción | Qué excepción exacta (y con qué texto) recibe el cliente | Saber qué se lanza, qué se traduce y qué llega como «Unknown...» |
| Trazas | Estado final tras una secuencia de operaciones | Simular paso a paso el estado (pista, histórico, índice, sesión...) |
| Hilos y cerrojos | Por qué hay un `RLock`, un hilo propio, un `Event`... | Ver qué hilos tocan el mismo estado y quién llama a quién |
| Propiedades y valores por defecto | Qué pasa si falta o cambia una propiedad | Saber qué se lee con valor por defecto y qué no |
| Variaciones | «Si se cambia X por Y, ¿qué ocurre?» | Aplicar todo lo anterior al código modificado |

## Cómo leer cada capítulo

Cada capítulo sigue el mismo esquema: qué añade el ejercicio, cómo lo implementa la solución (con el código importante) y qué detalles se preguntan. Verás recuadros de colores:

> [CLAVE]
> La idea que tienes que llevarte sí o sí.

> [TRAMPA]
> Un detalle en el que es fácil equivocarse: la opción que parece correcta y no lo es.

> [EJEMPLO]
> Una traza o un caso resuelto paso a paso.

> [PREGUNTA]
> Cómo aparece ese contenido en una pregunta, con la respuesta y el motivo.

Al final hay un **anexo con el código de cada pregunta**: los trozos reales que responden a las 910 preguntas de los tests, con las líneas importantes marcadas. Úsalo para repasar un ejercicio mirando el código.

## Un consejo para las preguntas tipo test

En las opciones, la respuesta correcta **no** es necesariamente la más larga ni la más detallada. Desconfía de opciones que «suenan bien» porque añaden una justificación plausible («porque Ice lo hace automáticamente», «porque el registry lo guarda»): muchas veces esa justificación es precisamente lo que está mal. Busca el detalle concreto del código.

Recuerda también la corrección: cada acierto suma 1, cada 3 fallos restan 1 y las preguntas en blanco no cuentan. Si dudas entre dos opciones y puedes descartar las otras dos, responder compensa.
