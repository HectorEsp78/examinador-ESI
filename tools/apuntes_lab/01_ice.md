# Fundamentos de ZeroC Ice

Antes de entrar en Spotifice conviene tener claras tres piezas de Ice que aparecen en todos los ejercicios: **las excepciones**, **los proxies** y **los adaptadores**. La mitad de las preguntas de «variaciones» se resuelven sabiendo qué hace Ice con ellas.

## Las piezas: communicator, adaptador, sirviente y proxy

- El **communicator** (`Ice.initialize(sys.argv)`) es el punto de entrada del runtime: lee las propiedades y crea adaptadores y proxies. Con `with ... as ic` se destruye al salir del bloque.
- Un **sirviente** es el objeto Python que implementa una interfaz Slice (`class MediaProviderI(Spotifice.MediaProvider)`).
- El **adaptador de objetos** (`ic.createObjectAdapter('Spotifice.MediaProviderAdapter')`) escucha en unos endpoints y reparte las peticiones entre sus sirvientes según la **identidad** del objeto. Lee sus endpoints de la propiedad `<nombre>.Endpoints`.
- Un **proxy** es una referencia a un objeto remoto: lo que usa el cliente para invocarlo.

```python
# lee la propiedad Spotifice.MediaProviderAdapter.Endpoints
adapter = ic.createObjectAdapter('Spotifice.MediaProviderAdapter')
proxy = adapter.add(servant, ic.stringToIdentity('mediaProvider0'))   # identidad fija
proxy = adapter.addWithUUID(servant)                                  # identidad aleatoria
adapter.activate()                  # empieza a atender peticiones
adapter.remove(identity)            # el objeto deja de existir
```

> [CLAVE] Identidad frente a endpoint
> El endpoint (`tcp -h ... -p 10000`) dice **dónde** escucha el adaptador. La identidad (`mediaProvider0`) dice **qué objeto** de ese adaptador se quiere. Un proxy necesita las dos cosas, y cada una falla de forma distinta (ver la tabla de errores más abajo).

### Endpoints sin host

Si un adaptador usa `tcp -p 10000` sin `-h`, **escucha en todas las interfaces** y publica sus direcciones en los proxies que crea. Para fijar la dirección que se publica (importante con varias máquinas) se usa `-h <ip>` o la propiedad `Ice.Default.Host`. Con `tcp` sin puerto, el sistema elige un puerto libre: es lo que se hace bajo IceGrid y en el adaptador del control del ejercicio 5.

### `current`: la invocación en curso

Cada operación del sirviente recibe `current`, que describe la invocación que se está atendiendo:

- `current.id`: identidad del objeto invocado. El render la usa como `render_id`; el provider del ejercicio 5 la usa para crear su propio proxy.
- `current.adapter`: el adaptador que recibió la petición (`current.adapter.remove(current.id)`, `current.adapter.createProxy(current.id)`).

> [TRAMPA]
> `current` **solo existe durante una invocación remota**. El código que se ejecuta en otro hilo (el callback de fin de pista del player, el hilo revisor de sesiones, el renovador del render) no tiene `current`. Por eso la solución guarda antes lo que necesita: `self.render_id` en el ejercicio 1, `servant.adapter` y `servant.identity` en el ejercicio 4.

## Excepciones

### Dos familias

Todas las excepciones de Ice derivan de `Ice.Exception`, que tiene dos ramas:

| Familia | Qué son | Ejemplos | ¿Se declaran en el Slice? |
|---|---|---|---|
| `Ice.UserException` | Las que defines en el Slice | `Spotifice.TrackError`, `BadReference`, `AuthError` | Sí, en el `throws` de cada operación |
| `Ice.LocalException` | Las del propio runtime | `ConnectionRefusedException`, `ObjectNotExistException`, `TimeoutException` | No: cualquier invocación puede lanzarlas |

### Cómo se definen y se elevan

```slice
exception Error {
    optional(1) string item;
    string reason;
};
exception TrackError extends Error {};
```

En Python, cada excepción Slice es una **clase que hereda de `Ice.UserException`**, y la herencia Slice se conserva: `TrackError` es subclase de `Spotifice.Error`. Se elevan con un `raise` normal dentro del sirviente; Ice las serializa y el cliente recibe **una excepción del mismo tipo**, que se captura con `try/except`:

```python
raise Spotifice.TrackError(track_id, "Track not found")   # posicional: item, reason
raise Spotifice.TrackError(reason="No track loaded")      # sin item
```

- El constructor recibe los miembros **en el orden del Slice**: primero `item`, después `reason`.
- `item` es `optional`: si no se da, vale **`Ice.Unset`** (no `None` ni `''`).
- Capturar la base (`except Spotifice.Error`) captura **todas las derivadas**.

### Qué recibe el cliente

Esta tabla resuelve muchísimas preguntas. Mira **qué se eleva en el sirviente** y busca qué llega al cliente:

| Lo que ocurre en el sirviente | Lo que recibe el cliente |
|---|---|
| Excepción de usuario **declarada** en el `throws` de la operación | Esa misma excepción, con su `item` y su `reason` |
| Excepción de usuario **no declarada** en esa operación | `Ice.UnknownUserException` |
| `ObjectNotExistException`, `OperationNotExistException` o `FacetNotExistException` | Esa misma excepción: estas tres sí viajan |
| Cualquier otra excepción local de Ice (timeout, conexión rechazada...) | `Ice.UnknownLocalException` |
| Una excepción de Python que no es de Ice (`KeyError`, `AttributeError`...) | `Ice.UnknownException` |

> [EJEMPLO] Por qué la solución traduce excepciones
> - `play()` no declara `BadIdentity`. Por eso `start_playback` captura el `BadIdentity` de `open_stream` y lanza `StreamError("Stream setup failed")`, que sí está en el `throws` de `play()`. Si lo dejara pasar, el control recibiría `UnknownUserException`.
> - `get_track()` convierte el `KeyError` del diccionario en `TrackError(track_id, "Track not found")`. Sin esa traducción, el cliente recibiría `UnknownException`.
> - En el proyecto base, `bind_media_provider(None)` hace `None.ice_timeout(...)`: es un `AttributeError` de Python y llega como `UnknownException`. El ejercicio 1 añade la comprobación y lanza `BadReference("Null MediaProvider")`.
> - El render del ejercicio 1 solo captura `ConnectionRefusedException` en el ping. Si el ping falla por **timeout**, esa excepción local escapa del sirviente y el control recibe `UnknownLocalException`, no `BadReference`.

> [CLAVE] `ObjectNotExistException` se puede lanzar a mano
> En el ejercicio 4, `touch()` hace `raise Ice.ObjectNotExistException()` dentro del sirviente cuando la sesión ha caducado. Como es una de las tres excepciones locales que viajan, el render la recibe tal cual: ve lo mismo que si la sesión ya se hubiera quitado del adaptador.

### El orden de los `except`

Python prueba las ramas en orden y entra en la primera que coincide. Como `Ice.Exception` es la raíz de todas, debe ir **la última**:

```python
try:
    return provider.get_chunk(render_id, chunk_size)
except Spotifice.IOError as e:      # 1.º lo más concreto
    ...
except Spotifice.StreamError as e:
    ...
except Ice.Exception as e:          # al final lo más general
    logger.critical(e)
```

Si `except Ice.Exception` fuera la primera, las ramas de `IOError` y `StreamError` no se ejecutarían nunca.

## Proxies

### Tres formas de proxy

| Proxy | Ejemplo | Qué contiene | Cómo se resuelve |
|---|---|---|---|
| Directo | `mediaProvider0:tcp -h 10.0.0.5 -p 10000` | Identidad y endpoints | Se conecta directamente |
| Indirecto | `provider1@provider1.Adapter` | Identidad y id del adaptador | El locator (registry de IceGrid) da los endpoints |
| Bien conocido | `provider1` | Solo la identidad | El registry sabe en qué adaptador está ese objeto |

Los dos últimos necesitan un **locator** (`Ice.Default.Locator`). Se ven en el capítulo de IceGrid.

### Los proxies no se modifican

Los métodos `ice_*` (`ice_timeout`, `ice_oneway`...) **devuelven un proxy nuevo**; el original no cambia.

```python
media_provider.ice_timeout(500)          # ¡no sirve de nada: se descarta el resultado!
proxy = media_provider.ice_timeout(500)  # correcto: se usa el proxy devuelto
proxy.ice_ping()
```

### La conexión es perezosa

Crear un proxy (`stringToProxy`, `propertyToProxy`) **no abre ninguna conexión**. El error de un servidor apagado aparece en la **primera invocación** (por ejemplo `ice_ping()`), como `ConnectionRefusedException`. Por eso el `get_proxy` de los controles reintenta el ping varias veces.

### `checkedCast` frente a `uncheckedCast`

| | `checkedCast` | `uncheckedCast` |
|---|---|---|
| ¿Comunica con el servidor? | Sí: hace una invocación `ice_isA` | No: es una operación local |
| Si el objeto no es de ese tipo | Devuelve `None` | Devuelve el proxy igualmente |
| Cuándo aparece el error | Enseguida | Más tarde: `OperationNotExistException` al invocar una operación que el objeto no tiene |

Se usa `uncheckedCast` cuando el tipo ya se conoce o ya se ha comprobado:

- el publicador de un topic (`topic.getPublisher()`), que es un objeto de IceStorm y no un `MediaFinder` real;
- el proxy de un sirviente que acabamos de registrar (`addWithUUID`);
- después de un `ice_isA` que ya ha dado `True` (directorio del ejercicio 6).

`ice_isA('::Spotifice::MusicLibrary')` sobre un `MediaProvider` devuelve `True`, porque acepta **cualquier tipo de la jerarquía** (`MediaProvider extends MusicLibrary, StreamManager`). En cambio `ice_id()` devuelve solo el más derivado.

### Errores típicos al invocar un proxy

| Situación | Excepción |
|---|---|
| Nadie escucha en ese puerto (servidor apagado) | `ConnectionRefusedException` |
| La máquina no contesta y vence el plazo | `TimeoutException` (o `ConnectTimeoutException`) |
| El adaptador responde, pero no tiene un sirviente con esa identidad | `ObjectNotExistException` |
| El objeto existe, pero no tiene esa operación (cast equivocado) | `OperationNotExistException` |
| Proxy indirecto o bien conocido que el locator no puede resolver | `NoEndpointException` (o `NotRegisteredException`) |

> [PREGUNTA]
> «`ice_ping()` sobre `mediaRender9:tcp -p 10001`, con el render escuchando en 10001 pero con identidad `mediaRender0`». Respuesta: `ObjectNotExistException`, porque hay conexión pero no existe ese sirviente. `ConnectionRefused` querría decir que no hay nadie en el puerto.

### Proxies como parámetro

Cuando un proxy viaja como parámetro (`bind_media_provider(provider)`, `find_track(id, listener)`), lo que se envía es **la referencia**: identidad, modo y endpoints (o id de adaptador). El receptor obtiene un proxy equivalente y **abre su propia conexión**. Los ajustes locales del emisor, como `LocatorCacheTimeout` o `ConnectionCached`, no viajan.

Después de `adapter.remove(identidad)`, los proxies que otros tengan **siguen existiendo** como referencias, pero invocarlos da `ObjectNotExistException`.

## Semántica de las invocaciones

### `idempotent` y los reintentos

Si se pierde la conexión, Ice puede **reintentar automáticamente** la invocación. Para no ejecutar algo dos veces, aplica la semántica «como mucho una vez»:

- Una operación **`idempotent`** se reintenta aunque no se sepa si llegó a ejecutarse.
- Una operación **no idempotente** solo se reintenta si Ice sabe que la petición **no llegó a enviarse**.

Por eso se marca `idempotent` lo que da el mismo resultado si se repite (`open_stream`, `stop`, `pause`, `bind_media_provider`, `renew`...) y no lo que cambia según cuántas veces se ejecute: `play()` (repetido da `Already playing`), `previous()` (retrocedería dos pistas), `authenticate()` (crearía dos sesiones), `get_chunk()` (avanzaría el flujo).

### Invocaciones oneway

Con `proxy.ice_oneway()` la invocación no espera respuesta. Por eso solo vale para operaciones que **devuelven `void`, sin parámetros de salida ni excepciones**. Invocar así una operación con resultado (por ejemplo `get_chunk`) lanza `TwowayOnlyException`. `find_track` del ejercicio 5 sí cumple las condiciones.

## Propiedades

- `props.getPropertyWithDefault('Clave', 'defecto')` devuelve el valor por defecto si la propiedad no está.
- `props.getProperty('Clave')` devuelve `''` si no está: es la forma de comprobar si se ha configurado algo.
- `Ice.initialize(sys.argv)` solo procesa de la línea de órdenes las opciones con **prefijos reservados de Ice** (`--Ice.*`, `--IceGrid.*`...). Una opción `--Spotifice.MediaProvider.Proxy=...` **se ignora**: hay que ponerla en el fichero de configuración.
- Las propiedades se leen siempre como texto. La solución convierte con `float(...)` las numéricas; un valor como `5m` hace fallar `main()` con `ValueError`.

## El `main()` de los componentes

```python
def main(ic):
    shutdown_on_interrupt(ic)              # SIGINT y SIGTERM -> ic.shutdown()
    ...
    adapter.activate()
    while not ic.isShutdown():             # el hilo principal sigue vivo y atiende señales
        sleep(0.5)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("Usage: media_provider.py --Ice.Config=<config-file>")
    with Ice.initialize(sys.argv) as communicator:
        main(communicator)
```

- Los manejadores de señales de Python solo se ejecutan en el **hilo principal**. Con `sleep(0.5)` en bucle, ese hilo vuelve a Python a menudo y atiende `SIGINT`/`SIGTERM`, que llaman a `ic.shutdown()`.
- Lo que va **después** del bucle se ejecuta al terminar de forma ordenada: darse de baja de un topic, enviar `server_down`, parar hilos propios. Con `kill -9` no se ejecuta nada de eso.
- La comprobación de `len(sys.argv) < 2` exige al menos un argumento. Bajo IceGrid funciona porque el nodo añade `--Ice.Config=<config generada>`.
