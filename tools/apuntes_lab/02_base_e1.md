# Proyecto base y ejercicio 1

## El proyecto base en una página

Spotifice tiene tres programas. Cada uno es un proceso Ice con su fichero de configuración:

| Componente | Papel | Identidad y endpoint por defecto |
|---|---|---|
| `media_provider.py` | Servidor de contenido: catálogo de pistas y flujo de audio | `mediaProvider0`, `tcp -p 10000` |
| `media_render.py` | Altavoz: reproduce con GStreamer lo que le pide el control | `mediaRender0`, `tcp -p 10001` |
| `media_control.py` | Cliente: vincula render y provider, y manda órdenes | No es servidor (hasta el ejercicio 5) |

El flujo normal es: el control hace `render.bind_media_provider(provider)`, luego `load_track(id)` y `play()`. Al hacer `play()`, el render llama a `provider.open_stream(su_identidad, track_id)` y su reproductor va pidiendo bloques con `get_chunk(su_identidad, tamaño)`.

### El provider: cómo carga las pistas

```python
for filepath in sorted(Path(self.media_dir).iterdir()):
    if not filepath.is_file() or filepath.suffix.lower() != ".mp3":
        continue
    try:
        info = self.track_info(filepath)      # id = metadata.identify(fichero)
    except metadata.UnreadableFile:
        ...                                   # se salta con un aviso
```

- Solo entran los **ficheros regulares** con extensión `.mp3`, también `.MP3` (por el `lower()`).
- `iterdir()` **no es recursivo**: los subdirectorios se ignoran.
- El id de pista se calcula a partir del contenido del `.mp3`, así que es el mismo en cualquier provider que tenga ese fichero (importante en el ejercicio 7).

### El provider: el flujo, indexado por render

```python
def open_stream(self, render_id, track_id, current=None):
    str_render_id = id2str(render_id)
    track = self.get_track(track_id)                       # 1.º TrackError
    if not render_id.name:
        raise Spotifice.BadIdentity(str_render_id, "Invalid render identity")   # 2.º
    self.close_stream(render_id, current)                  # cierra el anterior
    self.active_streams[str_render_id] = StreamedFile(track.info, track.path)

def get_chunk(self, render_id, chunk_size, current=None):
    try:
        streamed_file = self.active_streams[id2str(render_id)]
    except KeyError:
        raise Spotifice.StreamError(str_render_id, "No open stream for render")
    data = streamed_file.read(chunk_size)
    if not data:
        self.close_stream(render_id, current)              # fin de pista: se cierra solo
    return data
```

> [CLAVE] Tres consecuencias que se preguntan mucho
> 1. **El orden de las comprobaciones** decide la excepción. Con identidad vacía y pista inexistente, sale `TrackError`, porque `get_track()` va primero.
> 2. **El flujo se cierra solo al agotarse.** El `get_chunk` que devuelve `b''` hace `close_stream`. Otro `get_chunk` después da `StreamError("No open stream for render")`.
> 3. **El flujo se indexa por `id2str(render_id)`.** Dos renders con la misma identidad comparten **un único flujo**: cada uno recibe bloques alternos de la misma pista.

> [PREGUNTA]
> «Se quita `Spotifice.MediaProvider.Identity` de `provider.config`. ¿Qué le pasa a un control que usa `mediaProvider0:tcp -p 10000`?». Respuesta: `ObjectNotExistException`. La identidad se lee con `getPropertyWithDefault(..., str(uuid.uuid1()))`, así que cada arranque usa un UUID distinto: hay conexión, pero no hay ningún sirviente `mediaProvider0`.

## El reproductor (`GstPlayer`)

El render no reproduce él mismo: usa `GstPlayer`, que tiene **su propio hilo**. El render le pasa una función que lee bloques (`read_chunk`) y una función que avisa del fin de pista (`on_track_exhausted`).

| `read_chunk` devuelve | Qué hace el player | ¿Llama al callback de fin? |
|---|---|---|
| Datos | Los reproduce y pide más | No |
| `b''` (bloque vacío) | Termina con **EXHAUSTED** | **Sí**, en un hilo nuevo |
| `None` (hubo un error) | Termina con **ABORTED** | **No** |

- El callback se lanza con `threading.Thread(target=self.on_track_exhausted).start()`: llega **desde otro hilo**, no desde el de Ice.
- `confirm_play_starts()` espera el resultado del comando PLAY como mucho `TIMEOUT_SECS = 2` segundos. Si no llega, devuelve `False` y el render lanza `PlayerError`.
- `is_playing()` es `True` mientras exista el pipeline, también en pausa.

> [TRAMPA] El render se queda en PLAYING sin sonar
> Si el provider lanza `StreamError` en mitad de la pista, `read_chunk` lo captura y devuelve `None`. El player aborta, pero **no avisa** al render. El estado sigue siendo `PLAYING`, aunque no suene nada.

## Ejercicio 1: estados, pausa, repetición e histórico

El ejercicio 1 (Slice v1) añade un estado (`PLAYING`, `PAUSED`, `STOPPED`), `pause()`, `set_repeat()`, `previous()` y `get_status()`. El sirviente guarda:

```python
self.state = State.STOPPED   # PLAYING / PAUSED / STOPPED
self.repeat = False          # repetir la pista actual
self.history = []            # ids cargados; el último es la pista actual
self.render_id = None        # identidad con la que se abrió el flujo
self.generation = 0          # número de la reproducción actual
self.lock = threading.RLock()
```

### `bind_media_provider`: lo que añade

```python
if media_provider is None:
    raise Spotifice.BadReference(reason="Null MediaProvider")
try:
    proxy = media_provider.ice_timeout(500)
    proxy.ice_ping()
except Ice.ConnectionRefusedException as e:
    raise Spotifice.BadReference(reason=f"MediaProvider not reachable: {e}")
with self.lock:
    self.provider = media_provider
    self.history.clear()                 # vincular vacía el histórico
```

- Comprueba `None` (en el proyecto base daba `UnknownException`).
- Hace ping con un plazo de 500 ms, usando el **proxy devuelto** por `ice_timeout`.
- Solo traduce `ConnectionRefusedException`. Un timeout da `UnknownLocalException` en el control.
- Tanto `bind` como `unbind` hacen `history.clear()`.

### `play()`: el orden de las comprobaciones

```python
self.ensure_provider_bound()                              # 1.º BadReference
if not self.current_track:
    raise Spotifice.TrackError(reason="No track loaded")  # 2.º TrackError
with self.lock:
    if self.state == State.PLAYING:
        raise Spotifice.PlayerError(reason="Already playing")   # 3.º PlayerError
    if self.state == State.PAUSED and self.player.is_playing():
        self.player.resume()                    # hay pipeline en pausa: sigue donde iba
        self.state = State.PLAYING
        return
    self.start_playback(current.id)             # STOPPED, o PAUSED sin pipeline: desde 0
```

### `pause()` y `stop()`

| Estado | `pause()` | `stop()` |
|---|---|---|
| PLAYING | Pausa el player y pasa a PAUSED | Cierra el flujo remoto, para el player y pasa a STOPPED |
| PAUSED | **No hace nada** (idempotente) | Igual: pasa a STOPPED |
| STOPPED | **`PlayerError("Cannot pause when stopped")`** | Pasa a STOPPED (sin error) |

`pause()` **no alterna**: para reanudar hay que llamar a `play()`. `stop()` **conserva la pista** y **no toca `repeat`**, así que un `play()` posterior empieza la pista desde el principio con la repetición aún activa.

### Cambiar de pista conservando el estado: `change_track`

```python
def change_track(self, track, current):
    saved_state = self.state
    if saved_state != State.STOPPED:
        self.stop(current)              # cierra flujo y pipeline -> STOPPED
    self.current_track = track
    if saved_state == State.PLAYING:
        self.start_playback(current.id) # la nueva empieza a sonar desde 0
    elif saved_state == State.PAUSED:
        self.state = State.PAUSED       # queda en pausa SIN pipeline
```

> [EJEMPLO] bind, load_track(A), play(), pause(), load_track(B)
> 1. Tras `pause()`: estado PAUSED con A, y el pipeline existe (en pausa).
> 2. `load_track(B)` → `change_track` guarda PAUSED, llama a `stop()` (se destruye el pipeline), pone B y vuelve a fijar PAUSED.
> 3. Estado final: **PAUSED con B y sin pipeline**. Un `play()` ve `is_playing() == False` y llama a `start_playback`: B empieza desde 0.

### El histórico y `previous()`

```python
# load_track
reloading = self.current_track is not None and self.current_track.id == track_id
self.change_track(track, current)
if not reloading:
    self.history.append(track_id)

# previous
if len(self.history) < 2:
    return                                          # no hace nada, sin excepción
track = self.provider.get_track_info(self.history[-2])
self.change_track(track, current)
self.history.pop()                                  # al final
```

- Volver a cargar **la pista actual** no añade nada. Solo compara con la actual, no con todo el histórico.
- El `pop()` va **al final**: si `get_track_info` falla con `TrackError`, el histórico queda intacto.

> [EJEMPLO] Dos trazas del histórico
> **load(A), load(B), load(A), previous()**
> - Tras las cargas: [A, B, A]. El tercer load sí añade, porque la actual era B.
> - `previous()` carga `history[-2]` = B y hace pop → pista **B**, histórico **[A, B]**.
>
> **load(A), load(A), load(B), previous(), previous()**
> - Tras las cargas: [A, B]. El segundo load no añade.
> - El primer `previous()` → A, con [A].
> - El segundo: `len < 2`, **no hace nada**. Pista final: A.

### Fin de pista y repetición: la «generación»

```python
def start_playback(self, render_id):
    try:
        self.provider.open_stream(render_id, self.current_track.id)
    except Spotifice.BadIdentity as e:
        # play() no declara BadIdentity: se traduce
        raise Spotifice.StreamError(reason="Stream setup failed")
    self.render_id = render_id
    self.generation += 1
    self.player.play(partial(self.read_chunk, self.provider, render_id),
                     on_track_exhausted=partial(self.on_track_end, self.generation))
    if not self.player.confirm_play_starts():
        raise Spotifice.PlayerError(reason="Failed to confirm playback")
    self.state = State.PLAYING

def on_track_end(self, generation):          # llega desde el hilo del player
    with self.lock:
        if generation != self.generation or self.state != State.PLAYING:
            return                           # aviso viejo: se ignora
        if self.repeat and self.provider:
            self.start_playback(self.render_id)      # ¡no hay current aquí!
            return
        self.state = State.STOPPED           # la pista sigue siendo la actual
```

- **La generación** numera cada reproducción. Si llega tarde el fin de una reproducción ya abandonada, su número no coincide y se ignora.
- **`self.render_id`**: el hilo del player no tiene `current`, así que se reutiliza la identidad guardada.
- Al terminar sin repetición, el estado pasa a STOPPED, pero la pista sigue cargada.

### Hilos y cerrojo

> [CLAVE] ¿Por qué un cerrojo, y por qué `RLock`?
> - **Hace falta cerrojo** aunque el pool de Ice tenga un solo hilo (`Ice.ThreadPool.Server.Size=1`): `on_track_end` llega desde el hilo del player y toca `state` y `current_track` a la vez.
> - **Tiene que ser `RLock`** porque las operaciones se llaman entre sí con el cerrojo tomado: `load_track → change_track → stop → with self.lock`. Con un `Lock` normal, el hilo se bloquearía esperándose a sí mismo (interbloqueo).

> [PREGUNTA] La variación del hilo del player
> «En `GstPlayer` se cambia `threading.Thread(target=self.on_track_exhausted).start()` por `self.on_track_exhausted()`. ¿Qué pasa al terminar una pista con repetición?».
>
> Respuesta: la repetición **falla a los 2 s**. `on_track_end` corre ahora en el propio hilo del player y llama a `start_playback`. Este encola PLAY y espera su resultado en `confirm_play_starts`, pero el único que puede procesarlo es ese mismo hilo, que está ocupado esperando. Vence el plazo de 2 s, se lanza `PlayerError` y se registra «Repeat failed».

### `idempotent` en el Slice v1

- `pause()`, `stop()` y `set_repeat()` son `idempotent`: repetirlas deja el mismo estado.
- `play()` no lo es: repetida da «Already playing».
- `previous()` no lo es: repetida retrocede **dos** pistas.

## Más casos del banco de preguntas

Estos detalles aparecen en las preguntas nuevas del ejercicio 1 y del proyecto base. Casi todos salen de aplicar lo anterior a un caso concreto.

### Proyecto base: pistas, transcoder y reproductor

| Situación | Qué ocurre | Por qué |
|---|---|---|
| El `.mp3` no tiene etiqueta `TIT2` | El título es el **nombre del fichero sin extensión** | `metadata.title()` usa el *stem* como reserva |
| Dos copias del mismo `.mp3` con nombres distintos | `get_all_tracks()` da **una** pista | El id es un hash del audio (SHA-1 de 256 KiB tras el ID3, 16 hex): las dos tienen el mismo id y la segunda sustituye a la primera |
| Se renombra el fichero o se cambian sus etiquetas | El id **no cambia** | Solo cambia si cambia el audio |
| `GstTranscoder` no puede decodificar el fichero | `IOError(track_id, "Error opening media file: ...")` en `open_stream` | `StreamedFile` traduce cualquier excepción del transcoder |
| El transcoder falla a mitad de la pista | El render registra «Playback of track ... aborted» y el player aborta | `read_chunk` captura `IOError` y devuelve `None` |
| La fuente deja de dar datos sin llegar al final | `TranscodeError`, no `b''` | Atascarse es un error; `b''` solo significa fin de pista |
| `get_chunk` devuelve `b''` | El propio `get_chunk` cierra el flujo con `close_stream()` | El render no tiene que hacerlo |
| `appsrc` pide 0 bytes o menos | Se piden `CHUNK_SIZE = 4096` bytes | Valor por defecto de `read_chunk` |

El transcoder entrega **Ogg/Opus a 64 kbps**. El `GstPlayer` encola los comandos (PLAY, STOP, PAUSE...) para que **un único hilo** toque el pipeline; quien llama espera un `Future` con un plazo de 2 s. Si el plazo vence, `stop()` del render lanza `PlayerError("Failed to confirm stop")`.

> [TRAMPA] `is_playing()` en pausa
> `GstPlayer.is_playing()` es `self.pipeline is not None`. En pausa el pipeline existe, así que **devuelve `True`**. Solo es `False` en PAUSED si se cambió de pista estando en pausa: entonces no hay pipeline. Por eso `play()` reanuda solo si `state == PAUSED and player.is_playing()`.

Un `EXHAUSTED` tardío del flujo anterior se **ignora**: el player compara el `appsrc` del aviso con el actual.

### Ice en el proyecto base

- Un proxy sin `-h` (y sin `Ice.Default.Host`) se conecta a la **máquina local** (loopback).
- `adapter.add()` con una identidad ya registrada lanza **`AlreadyRegisteredException`**.
- `identityToString` de una identidad sin categoría devuelve solo el nombre («mediaRender0»). Con categoría, «salon/mediaRender0»: el provider base indexa el flujo con esa cadena completa.
- `get_proxy()` del control reintenta `ice_ping()` cinco veces. Si el servidor sigue apagado, el `checkedCast` falla con `ConnectionRefusedException`. `RuntimeError('Invalid proxy for ...')` solo sale si el objeto responde pero **no es del tipo pedido**.
- `PlaybackStatus.current_track` puede ser nulo porque `TrackInfo` es una **clase** de Slice.

### Ejercicio 1: casos de estado

| Situación | Resultado |
|---|---|
| Render recién arrancado, `get_status()` | STOPPED, `current_track` nulo, `is_repeating = False` |
| `stop()` en STOPPED | Nada: es idempotente |
| `pause()` en STOPPED | `PlayerError("Cannot pause when stopped")` |
| `pause()` en PAUSED (con o sin pipeline) | Nada |
| `stop()` en PAUSED sin pipeline | STOPPED con la misma pista, sin error |
| `player.pause()` devuelve `False` | Sigue en PLAYING; `PlayerError("Failed to pause playback")` |
| `play()` con provider y sin pista | `TrackError("No track loaded")` |
| `load_track` sin provider | `BadReference("No MediaProvider bound")` |
| `play(), pause(), play()` | La pista **sigue desde donde se pausó** |
| `load_track(A)` mientras suena A | A **vuelve a empezar**; el histórico no cambia |
| `load_track('no-existe')` mientras suena A | `TrackError`; A sigue sonando; histórico igual |
| `load_track(B)` con el `.mp3` de B corrupto, sonando A | `IOError`; STOPPED con **B** como pista actual y B **fuera** del histórico |
| `previous()` sonando B (histórico [A, B]) | Suena A desde el principio; sigue en PLAYING |
| `previous()` y el provider ya no tiene A | `TrackError`; B sigue sonando; histórico [A, B] |
| Termina la pista sin repetición | STOPPED con la misma pista; `play()` la reproduce desde el principio |
| Termina con repetición | `start_playback(self.render_id)`; sigue en PLAYING |
| Aviso de fin tardío tras un `stop()` | Nada: el estado ya no es PLAYING (y la generación no coincide) |
| `unbind` mientras suena | Parada, sin provider, histórico vacío; `current_track` **se conserva** |
| `bind(P2)` mientras suena desde P1 | Sigue sonando **desde P1**: el lector de bloques quedó ligado a P1 |
| `bind` con repetición activa | La repetición **no** se desactiva; solo se vacía el histórico |

> [EJEMPLO] Trazas del histórico (están en el enunciado)
> - `load_track(A), load_track(B), previous(), load_track(C), previous()` → **A**.
> - `load_track(A), load_track(B), load_track(C), previous(), previous()` → **A**.
> - `load_track(A), load_track(B), load_track(B), previous()` → **A**: recargar la misma pista no la añade dos veces.

> [EJEMPLO] Cambiar de pista en pausa (es el ejemplo del enunciado)
> `bind, load_track(t1), play(), load_track(t2), pause(), previous()` → **PAUSED con t1**. Si después se invoca `play()`, t1 suena **desde el principio**: tras cambiar de pista en pausa no queda pipeline que reanudar.

### Ejercicio 1: hilos, generación y reintentos

- `start_playback` incrementa `self.generation` **antes** de `player.play()`: el callback de esa reproducción lleva su número y los avisos viejos no coinciden.
- `on_track_end` usa `self.render_id` porque no hay `current` en el hilo del player.
- Con `Ice.ThreadPool.Server.Size = 4`, dos invocaciones a la vez (`play()` y `load_track(B)`) se serializan gracias al **`RLock`** del sirviente.
- Si `pause()` se reintenta porque se cayó la conexión, la segunda llegada encuentra PAUSED y **no hace nada**: por eso puede ser `idempotent`.
- El enunciado prohíbe cambiar las funciones `main()` y los **nombres de las propiedades**: las pruebas automáticas dependen de ellos.
