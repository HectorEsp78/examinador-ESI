# IceGrid: despliegue y ejercicio 7

## Las piezas de IceGrid

| Pieza | Qué hace |
|---|---|
| **Registry** | Guarda las aplicaciones desplegadas (en LMDB) y hace de **locator**: traduce proxies indirectos y bien conocidos a endpoints |
| **Nodo** (`icegridnode`) | Arranca y vigila los servidores de su máquina. Puede alojar el registry (`IceGrid.Node.CollocateRegistry = 1`) |
| **Descriptor** (XML) | Describe la aplicación: nodos, servidores, adaptadores, objetos, plantillas y grupos de réplica |
| **`icegridadmin`** | Herramienta de administración: `application add/update`, `server state/start/stop/disable`, `adapter endpoints`... |

### El locator

```
Ice.Default.Locator = Spotifice/Locator:tcp -h 127.0.0.1 -p 4061
```

- `Spotifice` es el **`IceGrid.InstanceName`** del registry: la identidad del locator es `<InstanceName>/Locator`. Si el registry usara otro nombre, el cliente no lo encontraría.
- Los servidores que arranca un nodo **reciben `Ice.Default.Locator` automáticamente** en su configuración generada. Los clientes de fuera de IceGrid tienen que ponerlo en su fichero.
- Con el registry replicado, el proxy del locator debe tener **los endpoints del master y de las réplicas** (`...:tcp -p 4061:tcp -p 4062`). Si solo nombra el master y este cae, el cliente no tiene a quién preguntar.

### Tipos de proxy bajo IceGrid

| Proxy | Ejemplo | Qué necesita |
|---|---|---|
| Directo | `provider1:tcp -h 127.0.0.1 -p 41815` | Nada; pero el puerto cambia en cada arranque si es aleatorio |
| Indirecto | `provider1@provider1.Adapter` | Locator; nombra **el adaptador** |
| Bien conocido | `provider1` | Locator y que el objeto esté **declarado** (`<object identity=...>`) para que el registry sepa en qué adaptador está |

## El descriptor: lo que se pregunta

```xml
<variable name="root" value="."/>
<node name="node1">
  <server id="provider1" exe="python3" pwd="${root}" activation="always">
    <option>media_provider.py</option>
    <adapter name="Spotifice.MediaProviderAdapter" endpoints="tcp -h 127.0.0.1"
             id="provider1.Adapter">
      <object identity="provider1" type="::Spotifice::MediaProvider"/>
    </adapter>
    <property name="Spotifice.MediaProvider.Identity" value="provider1"/>
    <property name="Spotifice.MediaProvider.Content" value="media"/>
  </server>
</node>
```

> [CLAVE] Seis detalles del descriptor
> 1. **El nombre del adaptador** (`name=`) debe ser **el mismo que el de `createObjectAdapter()`**. IceGrid genera `<nombre>.Endpoints` y `<nombre>.AdapterId` en la configuración del servidor. Si los nombres no coinciden, el adaptador del proceso **no encuentra sus propiedades** y no se registra en el locator.
> 2. **`exe` + `option`**: el nodo ejecuta `python3 media_provider.py --Ice.Config=<config generada>`. Por eso funciona el `main()` que exige un argumento.
> 3. **`pwd`**: las rutas relativas (`Content = media`) se resuelven respecto al `pwd` del servidor, no al directorio desde el que se lanzó el nodo. Con `application add app.xml root=/opt/spotifice`, el provider busca en **`/opt/spotifice/media`**: la variable dada en la orden sustituye al valor por defecto.
> 4. **`endpoints="tcp"` sin puerto**: el sistema elige un puerto y el nodo lo registra en el registry. Los clientes usan proxies indirectos o bien conocidos.
> 5. **Ids únicos**: los ids de servidor, adaptador y objeto deben ser únicos en la aplicación. Dos instancias de plantilla con el mismo `name` hacen que **el despliegue se rechace**.
> 6. **Id de adaptador por defecto**: si no se indica `id`, IceGrid usa `${server}.${nombre del adaptador}`, por ejemplo `MediaProvider-1.Spotifice.MediaProviderAdapter`.

### Modos de activación

| `activation` | Cuándo arranca | Si muere |
|---|---|---|
| `always` | Al desplegar o al arrancar el nodo | El nodo **lo reactiva** (otro pid y, con `tcp` sin puerto, otro puerto; el proxy indirecto se resuelve a los endpoints nuevos) |
| `on-demand` | Cuando **un cliente resuelve su adaptador** a través del locator. Hasta entonces, `server state` dice `inactive (enabled)` | Se reactiva cuando alguien vuelva a resolverlo |
| `manual` | Solo con `server start` | No se reactiva. Mientras tanto, resolverlo falla con **`NoEndpointException`** |

- `server disable X` impide que el nodo lo arranque (aunque sea `always`) y que el locator lo active. Se usa antes de pararlo para probar el reparto entre réplicas.
- El nodo para los servidores con **SIGTERM**. El provider del ejercicio 5 llama a `ic.shutdown()`, sale del bucle y **se da de baja del topic**. Con SIGKILL no hay baja.

### Comportamientos observados en las pruebas

| Escenario | Resultado |
|---|---|
| Reiniciar el nodo que aloja el registry | La aplicación **persiste** (LMDB) y los servidores `always` vuelven a arrancar |
| `application update` que cambia solo el parámetro de los providers | **Solo se reinician los servidores cuyo descriptor cambia** (los providers) |
| `IceGrid.Node.Output = db/out` (relativa) | Los servidores **fallan con `Ice.FileException`**: debe ser una ruta **absoluta** |
| Lanzar el control con `--Spotifice.MediaProvider.Proxy=provider2` | **Se ignora**: `Ice.initialize` solo lee de `argv` los prefijos reservados. Se usa el valor de `control.config` |
| Dos nodos en la misma máquina | Necesitan **nombre, directorio de datos y endpoints propios**, con el mismo `Ice.Default.Locator` |
| Varios sirvientes en un mismo proceso y `kill -9` | **Caen todos a la vez**; el nodo reinicia el proceso en un puerto nuevo |
| Endpoints `tcp -h 127.0.0.1` y un cliente en otra máquina | No puede conectar. Solución: `tcp -h ${ip}` con una **variable por nodo**, o `Ice.Default.Host` |
| Copiar con ansible un `.mp3` nuevo solo al nodo de provider2 | Solo afecta a quien usa ese fichero, y el provider **debe reiniciarse** para verlo (carga el contenido al arrancar) |
| Matar el registry master con una réplica en marcha | `icegridadmin` avisa «using slave Replica1» y los clientes **siguen resolviendo**. Las réplicas **no aceptan cambios** en las aplicaciones |

### Los ejercicios anteriores bajo IceGrid

- **Ejercicio 3**: con `AdapterId`, `authenticate()` devuelve un proxy **indirecto** `uuid@adapterId`. Si el provider se reinicia, el adaptador vuelve a existir, pero el sirviente de la sesión no: **`ObjectNotExistException`**.
- **Ejercicio 4**: si un provider `on-demand` se detiene, **se pierden las sesiones** (estaban en memoria). Al renovar, el render recibe `ObjectNotExist` (o un fallo de conexión) y `on_session_lost` lo desvincula.
- **Ejercicio 5 en varias máquinas**: hay que comprobar que el proxy que cada provider envía en `track_found()` **sea utilizable desde otras máquinas**, no de loopback.
- **IceStorm como servidor de la aplicación** (plantilla de `/usr/share/ice/templates.xml`): los providers lo localizan como **objeto bien conocido** (`TopicManager`) a través del locator.

## Ejercicio 7: replicar el MediaProvider

```xml
<replica-group id="Spotifice.MediaProviderGroup">
  <load-balancing type="round-robin" n-replicas="1"/>
  <object identity="mediaProvider" type="::Spotifice::MediaProvider"/>
</replica-group>
<server-template id="MediaProviderTemplate">
  <parameter name="index"/>
  <server id="MediaProvider-${index}" exe="./media_provider.py"
          activation="always" pwd="/tmp/spotifice">
    <property name="Spotifice.MediaProvider.Identity" value="mediaProvider"/>
    <adapter name="Spotifice.MediaProviderAdapter"
             replica-group="Spotifice.MediaProviderGroup"/>
  </server>
</server-template>
```

- Un **grupo de réplica** ofrece **los mismos objetos con las mismas identidades** en varios adaptadores. Todas las réplicas usan `Identity = mediaProvider`.
- Si cada réplica tuviera su propia identidad (`mp1`, `mp2`...), el proxy `mediaProvider@grupo` llegaría a adaptadores sin ese sirviente: **solo funcionaría la réplica cuya identidad coincidiera**, y las demás darían `ObjectNotExist`.
- **`n-replicas`** fija cuántas réplicas incluye la respuesta del locator. El cliente **elige uno de esos endpoints** según `Ice.Default.EndpointSelection` (Random por defecto) y mantiene la conexión.

### Por qué el streaming funciona sin cambiar el código

`open_stream` y `get_chunk` tienen que llegar a **la misma réplica**, porque el flujo vive en su memoria. Funciona por dos propiedades **del runtime, no del diseño**:

1. **La caché del locator**: el render resuelve el proxy una vez y guarda el resultado.
2. **La conexión reutilizada**: el render sigue usando la conexión abierta mientras siga viva.

### Experimentos del ejercicio 7

| Experimento | Qué se observó | Por qué |
|---|---|---|
| Round-robin, `n-replicas = 1` | El control fue a **MP-1** y el render a **MP-2** | Lo que viaja en `bind_media_provider` es `mediaProvider@grupo`, no los endpoints. El render lo resuelve por su cuenta y round-robin le da otra réplica |
| Volver a lanzar el control | El control fue a **MP-3**; el render **siguió en MP-2** | El control es un proceso nuevo, sin caché. El render tiene la resolución en caché y la conexión abierta |
| SIGKILL a la réplica que sirve el flujo | El nodo **la reactivó** (otro pid). El render registró `StreamError` y **la pista se cortó** | La nueva conexión llega a una réplica **sin ese flujo**: `get_chunk` da `StreamError("No open stream for render")`. Con el render base, cae en el `except Ice.Exception` (log CRITICAL), `read_chunk` devuelve `None` y el player termina con ABORTED |
| Una réplica con otro `Content` sin algunos `.mp3` | **`load_track` del render da `TrackError`** si su réplica no tiene la pista | Los ids son deterministas. El control obtuvo la lista de una réplica, pero el render pide `get_track_info` a la suya |
| `LocatorCacheTimeout=0` y `ConnectionCached=0` en el control | Cada invocación del control fue a **una réplica distinta**; el render no cambió | Son propiedades **locales** del proxy del control y **no viajan**. Si el render se comportara así, `get_chunk` podría llegar a una réplica sin flujo |
| ¿Replicar el MediaRender? | **No tiene sentido** | Cada render es un dispositivo concreto: el audio suena donde corre, y su estado es suyo. El control no sabría qué altavoz recibe `play()` |

> [EJEMPLO] Escenario 8: `ordered` con `n-replicas = 2` y prioridades 1, 2 y 3
> El locator devuelve los endpoints de **las 2 primeras por prioridad**. El cliente elige entre ellas al azar (`EndpointSelection = Random` por defecto): atienden **la 1 y la 2, nunca la 3**. Con `EndpointSelection = Ordered` iría siempre a la 1.

### Depurar: las trazas

El enunciado propone `IceGrid.Registry.Trace.Locator`, `Ice.Trace.Locator` e `Ice.Trace.Network`:

- Las del **locator** muestran cuándo se resuelve un proxy y qué réplica da.
- Las de **red** muestran cuándo se abre cada conexión.
- La salida de cada servidor va al directorio de **`IceGrid.Node.Output`**.

## Más casos del banco de preguntas

### Configuración del registry y los nodos

| Propiedad | Para qué sirve |
|---|---|
| `IceGrid.InstanceName = Spotifice` | Da la categoría de los objetos del registry: el locator es `Spotifice/Locator` |
| `IceGrid.Registry.Client.Endpoints` (`tcp -p 4061`) | Por donde clientes y nodos llegan al locator |
| `IceGrid.Registry.Server` / `Internal.Endpoints` | Para servidores y nodos, no para clientes |
| `IceGrid.Registry.LMDB.Path` | Base de datos del registry: aplicaciones, adaptadores y objetos |
| `IceGrid.Node.CollocateRegistry = 1` | El nodo aloja también el registry |
| `IceGrid.Node.Output` | `.out` y `.err` de cada servidor. Debe ser **absoluta**, porque se abren desde el `pwd` de cada servidor |

Un segundo nodo en la misma máquina necesita **otro nombre, otro directorio de datos y otros endpoints**. Con el registry replicado, `Ice.Default.Locator` debe listar los endpoints del master **y** de la réplica.

### El descriptor y la ejecución

- Si el nombre del adaptador del descriptor no coincide con el de `createObjectAdapter()`, el servidor crea un adaptador que IceGrid no conoce y los proxies indirectos **no se resuelven**.
- Modos de activación: `manual` (el valor por defecto, como el `MediaControl` del ejercicio 7), `on-demand` (se arranca al resolver su adaptador, como el `MediaRender`), `always` (se reactiva si muere) y `session`.
- Un servidor **nunca** se mueve a otro nodo: cada uno está asignado a un nodo en el descriptor. La disponibilidad viene de tener réplicas en varios nodos.
- `<object identity="mediaRender0" property="Spotifice.MediaRender.Identity"/>` fija esa propiedad del servidor con la identidad, para que el código y el objeto bien conocido coincidan.
- `objeto@adaptador` y la identidad sola son **los dos indirectos**. La identidad sola exige un objeto bien conocido.
- Los servidores que arranca un nodo reciben `Ice.Default.Locator` automáticamente. Un control fuera de IceGrid necesita `Ice.Default.Locator` y proxies indirectos o bien conocidos.
- `application update` actualiza en caliente y reinicia solo los servidores afectados.
- Órdenes útiles: `adapter endpoints Spotifice.MediaProviderGroup`, `object find ::Spotifice::MediaProvider`, `server show id stderr`, `server state`.
- Endpoints con `127.0.0.1` no se alcanzan desde otra máquina: el registry no traduce direcciones.
- Sesiones del ejercicio 3 bajo IceGrid: con `AdapterId`, `addWithUUID` da proxies **indirectos** (`uuid@adaptador`). Si el nodo detiene un provider on-demand, las sesiones en memoria **se pierden**.
- IceStorm puede desplegarse como servidor IceBox con la plantilla de `/usr/share/ice/templates.xml`.

### Ejercicio 7: grupos de réplica

| Pregunta | Respuesta |
|---|---|
| Políticas de balanceo | `random` (al azar), `ordered` (por `priority`), `round-robin` (la menos usada recientemente), `adaptive` (el nodo con menos carga) |
| `n-replicas` | Cuántas réplicas incluye la respuesta del Locator |
| Política del descriptor | `round-robin` con `n-replicas="1"` |
| Dónde se declara `mediaProvider` | En el **grupo de réplica**, no en los adaptadores |
| Id del adaptador de `MediaProvider-2` | `MediaProvider-2.Spotifice.MediaProviderAdapter` (servidor + adaptador) |
| Identidad del sirviente en cada réplica | `mediaProvider`, la misma |
| Si cada réplica tuviera su identidad | Solo funcionaría la que coincide; las demás darían `ObjectNotExistException` |
| Por qué coinciden los ids de pista | `identify()` es un hash del audio |
| Qué estado tiene el provider | El de `StreamManager`: el flujo está en la réplica que atendió `open_stream` |
| Qué viaja en `bind_media_provider` | El proxy **replicado**: el render lo resuelve por su cuenta |
| ¿Control y render en la misma réplica? | No necesariamente |
| Falta un `.mp3` en una réplica | `load_track` del render falla con `TrackError` |
| `LocatorCacheTimeout=0` en el control | Consulta al registry en cada resolución; **no** afecta al render |
| Si el render no cacheara | `get_chunk` podría llegar a una réplica sin el flujo |
| ¿Replicar el render? | No: tiene estado y el audio suena en una máquina concreta |
| Parar un nodo completo | Sus servidores ya no se reactivan |

El ejercicio 7 **no cambia el código**: todo está en el descriptor, la configuración y los experimentos. `/tmp/spotifice` es un enlace al proyecto, con el directorio `media`. En el descriptor, el MediaRender está en node1 con MediaProvider-1, y el MediaControl en node3, con `Spotifice.MediaProvider.Proxy = mediaProvider`.
