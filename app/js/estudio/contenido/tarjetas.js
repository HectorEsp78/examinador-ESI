/* Tarjetas de repaso: una línea por tarjeta, «pregunta :: respuesta». */
export const TARJETAS = {
t1: `
Tres propiedades que definen un sistema distribuido :: **Concurrencia**, **ausencia de reloj global** y **fallos independientes**.
¿Cómo se coordinan los componentes de un sistema distribuido? :: Solo mediante **paso de mensajes**.
Diferencia entre sistema distribuido y aplicación distribuida :: El sistema es la **infraestructura** (nodos, middleware, servicios); la aplicación corre **encima** y tiene un propósito concreto.
IaaS, PaaS y SaaS: ¿qué gestionas tú? :: IaaS: del sistema operativo hacia arriba. PaaS: solo tu aplicación. SaaS: nada, solo la usas.
Tres rasgos de la computación en la nube :: Bajo demanda, **elástica** y pago por uso.
Objetivo de un sistema distribuido frente a uno paralelo :: Distribuido: **compartir recursos**. Paralelo: **alto rendimiento** (speedup).
¿Cuándo es escalable un sistema con n usuarios? :: Cuando los recursos necesarios crecen como **O(n)**.
¿Qué es la tríada CIA? :: Confidencialidad, Integridad y Disponibilidad (*Availability*).
Fiabilidad frente a disponibilidad :: Fiabilidad: probabilidad de funcionar bien **durante un periodo**. Disponibilidad: **fracción del tiempo** en que se puede usar.
Transparencia de acceso :: Las **mismas operaciones** para recursos locales y remotos.
Transparencia de ubicación :: Se usa el recurso **sin saber dónde está**.
Transparencia de movilidad :: Recursos y usuarios se mueven sin que afecte a sus operaciones.
¿Dónde se sitúa el middleware? :: Entre las **aplicaciones** y la plataforma (sistema operativo y hardware).
Tres ingredientes con los que el middleware consigue homogeneidad :: Referencias universales, representación canónica y correspondencias con los lenguajes (*language bindings*).
¿De qué requisitos se ocupa idealmente la plataforma? :: De los **no funcionales**: localización, fallos, rendimiento, escalabilidad.
Orden de llamadas de un servidor TCP :: socket → bind → listen → **accept** → recv/send → close.
Papeles activo y pasivo en cliente/servidor :: El cliente es **activo** (invoca); el servidor, **pasivo** (espera).`,
t2: `
Los tres aspectos de un protocolo :: **Sintaxis**, **semántica** y **sincronización**.
¿Qué especifica la sintaxis? :: La **estructura** de los mensajes: campos, tipos y longitudes.
¿Qué especifica la semántica? :: El **significado** de los campos y sus valores permitidos.
¿Qué especifica la sincronización? :: Los intercambios válidos: orden, fases, temporizadores y estados.
Los cinco opcodes de TFTP :: 1 RRQ, 2 WRQ, 3 DATA, 4 ACK, 5 ERROR.
¿Sobre qué transporte va TFTP y cómo consigue fiabilidad? :: Sobre **UDP**, con **ACK** por bloque.
¿Qué responde un servidor TFTP a un WRQ? :: **ACK con bloque 0**.
¿Cómo se sabe que un DATA de TFTP es el último? :: Lleva **menos de 512 bytes** de datos.
¿Cuántos DATA hacen falta para un fichero de 1024 bytes en TFTP? :: **3**: 512 + 512 + 0.
¿Qué es un TID en TFTP? :: El identificador de transferencia: el **puerto UDP** que usa cada extremo. El 69 solo recibe la primera petición.
Orden para diseñar un protocolo :: Funcionalidad → semántica → sincronización → **sintaxis**.
¿Qué es marshalling? :: Convertir estructuras del lenguaje en una **secuencia de bytes** transmisible.
¿Qué viaja en Protocol Buffers para identificar un campo? :: Su **número**, no su nombre.
¿Qué cambio rompe la compatibilidad de un .proto? :: Cambiar o reutilizar el **número** de un campo. Renombrarlo no.
¿Cómo funciona un varint? :: Usa 7 bits por byte, los menos significativos primero. El **bit alto** a 1 indica que hay más bytes.
Requisitos de Google para Protocol Buffers :: Binario y pequeño, compatible hacia atrás, varios lenguajes y tipado fuerte.
¿Qué es el orden de bytes de red? :: **Big endian**: el byte más significativo primero.`,
t3: `
Diferencia entre RPC y RMI :: RPC ofrece **procedimientos**; RMI, **objetos** con interfaces cuyas referencias se pueden pasar como argumento.
R, RR y RRA: ¿qué mensajes tiene cada uno? :: R: petición. RR: petición y respuesta. RRA: petición, respuesta y ACK de la respuesta.
¿Para qué sirve el ACK en RRA? :: Para que el servidor pueda **borrar la respuesta de su historial**.
Las tres medidas contra fallos, en orden :: Reintentar la petición, filtrar duplicados y retransmitir la respuesta. Cada una necesita la anterior.
¿Qué necesita el filtrado de duplicados? :: Reintentos y un **identificador de petición**.
Definición de operación idempotente :: Ejecutarla varias veces con los mismos argumentos deja el **mismo estado en el servidor** que hacerlo una vez.
¿Es idempotente get_time()? :: **Sí**: el resultado cambia, pero el estado del servidor no.
Semántica maybe :: Sin reintentos ni filtro. Se ejecuta **0 o 1** veces y el cliente quizá no se entere.
Semántica at-least-once :: Con reintentos y sin filtro: se ejecuta **1 o más** veces.
Semántica at-most-once :: Reintentos, filtro y reenvío de la respuesta: **0 o 1** veces, y el cliente recibe respuesta o error.
¿Qué hace el stub del cliente? :: Tiene la misma firma que la operación real: **empaqueta, envía, espera y desempaqueta**.
¿De qué NO se ocupa RPC? :: Del patrón de intercambio, de las limitaciones del transporte y de localizar al servidor.
¿Qué tres números identifican un procedimiento de ONC RPC? :: **Programa, versión y procedimiento**.
Semántica de ONC RPC y de gRPC :: ONC RPC: **at-least-once**. gRPC: **at-most-once**.
¿Qué transporte usa gRPC? :: **HTTP/2** sobre TCP, con TLS opcional.
¿Qué contiene una referencia a objeto remoto? :: Un **endpoint** (host, puerto, protocolo) y un **identificador** de objeto.
Proxy, adaptador y sirviente :: Proxy: representante local en el cliente. Adaptador: despacha en el servidor. Sirviente: implementa los métodos.
¿Tiene IDL Java RMI? :: **No**: las interfaces se escriben en Java y solo sirve para Java.
¿Qué hace un binder? :: Traduce un **nombre estable** a un endpoint. Los servidores se registran y los clientes consultan.
Puertos de rpcbind y del registro de Java RMI :: rpcbind **111**; rmiregistry **1099**.
Enlace temporal frente a persistente :: Temporal: se resuelve en **cada llamada** y tolera cambios. Persistente: se reutiliza y es mejor si llamas a menudo.
AMI y AMD :: AMI: el **cliente** no se bloquea. AMD: el **servidor** libera el hilo mientras la operación espera. Son independientes.
¿Cuándo compensa AMD? :: Cuando la operación **espera** a algo (base de datos, red), no cuando es cálculo puro.
¿Qué es promise pipelining? :: Encadenar llamadas sobre resultados que aún no han llegado: **un solo** viaje de ida y vuelta.
¿Qué es una capacidad en Cap'n Proto? :: Una referencia **infalsificable** que designa el objeto y a la vez da permiso para usarlo.
Métodos HTTP idempotentes en REST :: GET, PUT y DELETE. **POST no**.
Cinco principios de REST :: Interfaz uniforme, cliente-servidor, **sin estado**, cacheable y por capas.`,
t4: `
Desacoplamiento en espacio :: Emisor y receptor **no conocen** la identidad ni la dirección del otro.
Desacoplamiento en tiempo :: Emisor y receptor **no tienen que existir a la vez**.
Las cuatro familias de comunicación indirecta :: Grupo, publicación/suscripción, colas de mensajes y memoria compartida distribuida.
Publicación/suscripción frente a cola :: Pub/sub: **todos** los suscritos reciben copia. Cola: cada mensaje lo consume **uno**.
Las tres operaciones básicas de pub/sub :: publish(e), subscribe(f) y unsubscribe(f).
Los cuatro modelos de suscripción :: Por canal, por tema, por contenido y por tipo.
Suscripción por contenido :: El filtro es una **consulta sobre los atributos** del evento. Ejemplo: DDS.
Suscripción por canal frente a por tema :: En el canal, el nombre está fuera del evento. En el tema es un **campo del evento** y puede ser jerárquico.
Desventaja principal de un broker centralizado :: Punto único de fallo y poca escalabilidad.
Inundación frente a filtrado :: Inundación: el evento va a todas partes y se descarta al final. Filtrado: solo se reenvía hacia donde hay suscriptores.
¿Qué es el rendezvous en encaminamiento por contenido? :: Se **reparte el espacio de eventos** y cada nodo se encarga de una parte.
¿Cómo se publica en IceStorm? :: **Invocando una operación** oneway en el proxy del publicador. Está orientado a invocaciones, no a datos.
¿Desacopla IceStorm en tiempo? :: **No**: quien no está suscrito al publicar se lo pierde.
Tres estilos de recepción en una cola :: Bloqueante (*pull*), no bloqueante (*polling*) y notificación (*push*).
En RabbitMQ, ¿dónde envía el productor? :: A un **exchange**, que encamina a las colas enlazadas.
direct, fanout y topic :: direct: clave exacta. fanout: a todas las colas. topic: patrones con \`*\` y \`#\`.
\`*\` y \`#\` en un exchange topic :: \`*\` es **una** palabra; \`#\`, **cero o más**.
¿Qué es el offset en Kafka? :: La posición de un evento en su **partición**. Con él, el consumidor recuerda por dónde iba.
4 particiones y 6 consumidores en un mismo grupo de Kafka :: Trabajan **4**; dos quedan ociosos.
Lambda y Kappa en Kafka :: Lambda: se arranca de vez en cuando y se procesa un lote. Kappa: se consume según llega.`,
t5: `
Skew frente a drift :: Skew: diferencia **en un instante**. Drift: diferencia de **frecuencia**.
¿Cómo se calcula el reloj software? :: C(t) = a · H(t) + b, a partir del reloj hardware.
¿Qué relación hay entre TAI y UTC? :: UTC es TAI con **segundos intercalares**. TAI va 37 s por delante.
Sincronización externa con cota D: ¿y la interna? :: Queda garantizada con cota **2D**. Al revés no se cumple.
¿Cómo se corrige un reloj adelantado? :: **Ralentizándolo**, nunca hacia atrás: hay que mantener la monotonía.
Fórmula de Cristian :: T = TS + (TC2 − TC1)/2, con precisión ±(TC2 − TC1)/2.
¿Qué supone Cristian? :: Que ida y vuelta **tardan lo mismo**.
¿Qué envía el maestro en Berkeley? :: La **corrección** de cada uno, no la hora.
Berkeley con 3:00, 3:25 y 2:50 :: Media +5. Correcciones: +5, −20, +15. Todos a **3:05**.
Las tres reglas de happened-before :: Mismo proceso, envío antes que recepción y transitividad.
¿Cuándo son concurrentes dos eventos? :: Cuando ninguno ocurrió antes que el otro: ni e → e' ni e' → e.
¿Qué orden define happened-before? :: Un orden **parcial**.
Al recibir (m, t), ¿cómo se actualiza el reloj de Lamport? :: L = **max(L, t) + 1**.
L(a) < L(b): ¿se puede concluir a → b? :: **No**. Solo se descarta b → a.
¿Cómo se consigue un orden total con Lamport? :: Desempatando por identificador de proceso: (T, i).
Al recibir un mensaje, ¿cómo se actualiza el vector? :: Máximo **casilla a casilla** y después V[i] + 1.
¿Qué cuenta V[j] en el proceso i? :: Los eventos de *j* que pueden haber **influido causalmente** en *i*.
¿Cómo se reconocen dos vectores concurrentes? :: En una casilla gana uno y en otra gana el otro. Ejemplo: (2,3,0) y (1,4,2).
Ventaja y precio de los relojes vectoriales :: Detectan causalidad y concurrencia; cuestan **n enteros** por mensaje.`,
t6: `
Tres usos de los estados globales :: Recolección de basura, detección de interbloqueos y de terminación.
¿Cuándo es consistente un corte? :: Si para cada evento que incluye, incluye también todos los que ocurrieron antes.
¿Qué hace inconsistente a un corte? :: Incluir una **recepción sin su envío**: el efecto sin la causa.
Envío dentro del corte y recepción fuera :: **Consistente**: el mensaje está en tránsito.
¿Qué canales exige Chandy-Lamport? :: Unidireccionales, **FIFO** y fiables.
Primera marca recibida por el canal c :: Graba su estado, anota c **vacío**, envía marcas y graba los demás canales.
Segunda marca, por el canal c :: Estado de c = lo recibido por c **desde que grabó su estado**.
¿Cuántas marcas circulan con N procesos conectados todos con todos? :: **N(N − 1)**, una por canal.
¿El estado de un snapshot ha existido realmente? :: **No necesariamente**, pero es consistente.
¿Para el sistema Chandy-Lamport? :: No: la aplicación sigue ejecutándose.
Run frente a linealización :: El run respeta el orden de cada proceso. La linealización, además, **happened-before**.
En el retículo, ¿qué es el nivel de S21? :: 3: la **suma** de los índices, es decir, los eventos ocurridos.
possibly φ :: Existe **algún** estado consistente alcanzable donde φ es cierto.
definitely φ :: **Toda** linealización pasa por algún estado donde φ es cierto.
¿Qué es un predicado estable? :: El que, una vez cierto, lo sigue siendo siempre. Ejemplo: ser basura.
Condición CGS :: V(si)[i] ≥ V(sj)[i] para todo par: nadie sabe más de pi que el propio pi.`,
t7: `
Tres requisitos de la exclusión mutua :: **Safety**, **liveness** y **ordering**.
Mensajes del servidor central :: 2 para entrar y 1 para salir.
¿Por qué el servidor central no cumple ordering? :: Atiende por orden de **llegada**, no de happened-before.
Mensajes para entrar en el anillo :: Entre **0 y n**. Para salir, 1.
Desventaja del anillo con token :: Consume ancho de banda **aunque nadie quiera entrar**.
¿Cuándo difiere la respuesta Ricart-Agrawala? :: Si está en **HELD**, o en **WANTED** con una petición anterior a la recibida.
Mensajes para entrar en Ricart-Agrawala :: **2(N − 1)**; con multicast por hardware, **N**.
¿Qué algoritmo cumple los tres requisitos sin modificaciones? :: **Ricart y Agrawala**.
Condición que da safety a Maekawa :: Dos conjuntos de votación cualesquiera **comparten al menos un proceso**.
Tamaño óptimo de los conjuntos de Maekawa :: **K ≈ √N** y M = K.
Mensajes de Maekawa :: 2√N para entrar + √N para salir = **3√N**.
Problema de Maekawa y su solución :: Puede haber **interbloqueo**. Sanders lo evita encolando por orden happened-before.
¿A partir de qué N gana Maekawa a Ricart-Agrawala? :: N > 4.
¿Cómo se desempatan dos peticiones con la misma marca? :: Por identificador: (T, i) < (T, j) si i < j.`,
t8: `
¿Quién gana una elección? :: El proceso **vivo** con mayor identificador.
Peor caso de la elección en anillo :: **3n − 1** mensajes.
¿Cuándo se da el peor caso del anillo? :: Cuando empieza el proceso **siguiente** al de mayor id.
En el anillo, llega un id menor y yo ya soy participante :: **No lo reenvío**: así se eliminan elecciones duplicadas.
¿Cómo sabe un proceso del anillo que ha ganado? :: Recibe un mensaje election con **su propio id**.
Los tres mensajes de bully :: election, answer y coordinator.
¿A quién se envía election en bully? :: A los procesos de id **mayor**.
¿Qué sistema supone bully? :: **Síncrono**: usa timeouts para detectar caídas.
Mejor y peor caso de bully :: Mejor: **n − 2**. Peor: **O(n²)**.
¿Qué hace en bully quien recibe un election? :: Contesta **answer** y empieza su propia elección.
¿Tolera fallos la elección en anillo? :: **No**. Bully sí.
En bully llega un answer, pero nunca un coordinator :: Al vencer el segundo plazo se **empieza otra elección**.`,
t9: `
¿Qué diferencia hay entre recibir y entregar? :: Recibir: el mensaje llega a la máquina. **Entregar**: pasa a la aplicación, quizá más tarde.
Grupo abierto y cerrado :: Abierto: puede enviar cualquiera. Cerrado: solo los miembros.
¿Cuándo falla el multicast básico? :: Cuando el **emisor cae** a mitad del envío.
Integridad en multicast fiable :: Cada mensaje se entrega **como mucho una vez**.
Acuerdo frente a acuerdo uniforme :: Acuerdo: si un proceso **correcto** entrega m, todos. Uniforme: si lo entrega **cualquiera**, aunque luego falle.
Orden FIFO en multicast :: Se respeta el orden de envío de **cada emisor**.
Orden causal en multicast :: Si un envío ocurrió antes que otro, se entrega antes. **Implica FIFO**.
Orden total en multicast :: **Todos** entregan en el mismo orden. No implica FIFO ni causal.
Requisitos del consenso :: Terminación, acuerdo e integridad.
¿Qué es un fallo bizantino? :: Un comportamiento **arbitrario**: puede mentir y decir cosas distintas a cada uno.
Cota para f procesos bizantinos :: **N ≥ 3f + 1**.
Consenso frente a generales bizantinos :: En el consenso proponen **todos**; en los generales, solo el **comandante**.
¿Qué se decide en la consistencia interactiva? :: Un **vector** con un valor por proceso.
¿Se puede con 3 generales y 1 traidor? :: **No**: hacen falta 4.`,
t10: `
Tres motivos para replicar :: Disponibilidad, escalabilidad y latencia.
Tres mecanismos de primary-backup :: Detectar el fallo, designar otro primario y **redirigir a los clientes**.
¿Por qué un timeout de heartbeat no prueba una caída? :: En un sistema **asíncrono** puede ser solo retraso.
¿Quién escribe en 1W/NR? :: Solo el **líder**. Cualquiera sirve lecturas y no hay conflictos.
Replicación síncrona frente a asíncrona :: Síncrona: el líder **espera** a los seguidores. Asíncrona: confirma sin esperar y puede haber lecturas obsoletas.
¿Qué es la ventana de inconsistencia? :: El periodo en que las réplicas pueden **no coincidir**.
Teorema CAP :: No se pueden garantizar a la vez **consistencia**, **disponibilidad** y **tolerancia a particiones**.
AP frente a CP durante una partición :: AP responde aunque sea con datos viejos. CP **rechaza** lo que no puede garantizar.
Consistencia fuerte frente a secuencial :: Las dos tienen un orden único. Solo la fuerte respeta el **tiempo real**.
Consistencia causal :: Las escrituras **relacionadas causalmente** se ven en el mismo orden. Las concurrentes, no necesariamente.
Consistencia FIFO :: Las escrituras de **un mismo proceso** se ven en orden.
Consistencia eventual :: Si cesan las escrituras, las réplicas **acaban convergiendo**.
Read-your-writes :: Un cliente siempre ve **lo que él mismo ha escrito**.
Monotonic reads :: Tras leer un valor, no se ven valores **anteriores**.
Writes-follow-reads :: Lo que escribo se aplica **después** de lo que he leído.
Las dos condiciones de quórum :: **W > N/2** y **R + W > N**.
¿Qué evita W > N/2? :: Conflictos **escritura-escritura**: dos escrituras siempre se cruzan.
¿Qué garantiza R + W > N? :: Que toda lectura toca al menos una réplica **actualizada**.
¿Qué es ROWA? :: *Read one, write all*: R = 1 y W = N.
R = 1 y W = 1 :: Máxima disponibilidad y consistencia **eventual**.`,
l0: `
Las dos familias de excepciones de Ice :: \`UserException\` (las del Slice, en el throws) y \`LocalException\` (las del runtime).
El sirviente lanza una excepción de usuario no declarada en el throws :: El cliente recibe \`UnknownUserException\`.
El sirviente lanza un KeyError de Python :: El cliente recibe \`UnknownException\`.
Las tres excepciones locales que sí viajan :: \`ObjectNotExist\`, \`OperationNotExist\` y \`FacetNotExist\`.
Hay conexión, pero no hay sirviente con esa identidad :: \`ObjectNotExistException\`.
No hay nadie escuchando en el puerto :: \`ConnectionRefusedException\`.
checkedCast frente a uncheckedCast :: checked **pregunta al servidor** (ice_isA) y da None si no coincide. unchecked es **local**.
¿Cuándo se abre la conexión de un proxy? :: En la **primera invocación**, no al crearlo.
¿Qué devuelve ice_timeout(500)? :: Un **proxy nuevo**. El original no cambia.
¿Dónde existe current? :: Solo durante una **invocación remota**. No en hilos propios.
¿Qué tres formas tiene un proxy? :: Directo (con endpoints), indirecto (\`id@adaptador\`) y bien conocido (solo identidad).
¿Cuándo reintenta Ice una operación no idempotente? :: Solo si sabe que la petición **no llegó a enviarse**.
¿Qué operaciones se pueden invocar en oneway? :: Las que son \`void\`, sin parámetros de salida **ni excepciones**.
¿Qué vale item si no se da en una excepción del Slice? :: \`Ice.Unset\`, porque es opcional.
¿Por qué except Ice.Exception va el último? :: Es la **raíz** de todas: si va antes, tapa a las demás.
getProperty con una clave que no existe :: Devuelve \`''\`.`,
l1: `
¿Cuántos programas tiene el proyecto base? :: Tres: **provider** (contenido), **render** (reproduce) y **control** (cliente).
Orden de comprobación en open_stream del provider base :: Primero la **pista** (\`TrackError\`) y después la identidad (\`BadIdentity\`).
¿Por qué clave se guarda el flujo en el provider base? :: Por \`id2str(render_id)\`: dos renders con la misma identidad **comparten flujo**.
¿Qué hace get_chunk al agotarse la pista? :: Devuelve \`b''\` y **cierra el flujo** él mismo.
get_chunk sin flujo abierto :: \`StreamError(render, "No open stream for render")\`.
read_chunk devuelve None :: El player **aborta** y no llama al callback de fin.
read_chunk devuelve b'' :: Fin de pista (**EXHAUSTED**) y se llama al callback en un hilo nuevo.
¿Por qué \`is_playing()\` es True en pausa? :: Porque mira si existe el **pipeline**, y en pausa existe.
¿Qué extensión y qué carpeta carga el provider? :: \`.mp3\` (también \`.MP3\`), sin entrar en subdirectorios.
¿De qué depende el id de una pista? :: Del **audio**: renombrar el fichero o cambiar etiquetas no lo altera.
Se quita la propiedad Identity del provider :: Usa un **UUID** nuevo en cada arranque; los proxies fijos dan \`ObjectNotExist\`.
Plazo de confirm_play_starts :: **2 segundos**; si vence, \`PlayerError\`.`,
l2: `
Los tres estados del render del ejercicio 1 :: \`PLAYING\`, \`PAUSED\` y \`STOPPED\`.
pause() estando STOPPED :: \`PlayerError("Cannot pause when stopped")\`.
pause() estando PAUSED :: **Nada**: es idempotente, no alterna.
Orden de comprobaciones de play() :: Provider (\`BadReference\`) → pista (\`TrackError\`) → estado (\`PlayerError\`).
load_track(B) estando PAUSED con A :: Queda PAUSED con B y **sin pipeline**: play() empezará desde el principio.
¿Qué hace previous() con menos de 2 elementos en el histórico? :: **Nada**, sin excepción.
load(A), load(B), load(A), previous() :: Pista **B**, histórico [A, B].
Recargar la pista actual :: **No añade** nada al histórico, pero la pista vuelve a empezar.
¿Por qué el pop() de previous() va al final? :: Si \`get_track_info\` falla, el histórico queda **intacto**.
¿Para qué sirve self.generation? :: Para **ignorar avisos de fin** de reproducciones ya abandonadas.
¿Por qué RLock y no Lock? :: Las operaciones se llaman entre sí **con el cerrojo ya tomado**.
¿Por qué se guarda self.render_id? :: Porque \`on_track_end\` corre en otro hilo **sin current**.
bind y unbind: ¿qué hacen con el histórico? :: Lo **vacían**.
¿Qué excepción traduce el bind? :: Solo \`ConnectionRefusedException\` → \`BadReference\`. Un timeout llega como \`UnknownLocalException\`.
stop(): ¿qué conserva? :: La **pista** y la **repetición**.`,
l3: `
Una playlist con fecha mal escrita :: Se descarta **esa** con un aviso; las demás se cargan.
Campos obligatorios de un .playlist :: \`id\`, \`created_at\` y \`track_ids\`.
Playlist cuyas pistas no tiene el provider :: Se registra **vacía**; \`load_playlist\` da \`PlaylistError("Empty playlist")\`.
¿Por qué load_media() va antes que load_playlists()? :: Porque las playlists se **filtran** con las pistas cargadas.
next() en la última pista sin repetición :: No hace nada.
next() en la última con repetición :: Vuelve a la **primera**.
previous() en la primera, con repetición :: **No hace nada**.
set_repeat(True) con una pista suelta en el ejercicio 2 :: Al terminar **se para**: repite la playlist, no la pista.
load_playlist inexistente mientras suena A :: \`PlaylistError\` y **A sigue sin cortes**: se valida antes de tocar.
load_track inexistente mientras suena A de una playlist :: \`TrackError\`, A **vuelve a empezar** y la playlist sigue cargada.
¿Qué hace keep_playing_state? :: Si sonaba, para, deja hacer el cambio y **vuelve a reproducir** en el finally.
load_track con playlist cargada :: **Descarta** la playlist.
¿Por qué on_track_end no usa goto()? :: Porque llamaría a \`play(current)\` y en ese hilo **no hay current**.
play() sonando, en el ejercicio 2 :: \`PlayerError("Already playing")\`.`,
l4: `
¿Qué devuelve authenticate()? :: El proxy de una **sesión nueva** (\`SecureStreamManager\`): patrón factoría.
¿Por qué authenticate() no es idempotent? :: Repetirla crearía **otra sesión** huérfana.
Digest de la contraseña :: \`MD5(contraseña + salt)\`, en ese orden.
Usuario inexistente frente a contraseña mala :: **Mismo** \`AuthError("Invalid credentials")\`, para no dar pistas.
¿Para qué sirve compare_digest? :: Compara en **tiempo constante** y no revela cuántos caracteres coinciden.
authenticate(None, usuario, contraseña mala) :: \`BadReference\`: el render se comprueba **antes** que las credenciales.
Segundo close() sobre la misma sesión :: \`ObjectNotExistException\`: ya no hay sirviente.
play() con la sesión cerrada :: \`BadReference("Session closed or expired")\`.
bind con una sesión cerrada :: \`BadReference("Session does not exist")\` y la reproducción anterior **sigue**.
¿Se puede consultar el catálogo sin autenticarse? :: **Sí**. Solo el flujo exige sesión.
¿Por qué la identidad es un UUID? :: Nadie puede adivinarla: el proxy funciona como una **capacidad**.
stop() con la sesión cerrada :: Avisa en el log y **para el player igualmente**.
¿De qué depende el flujo en el ejercicio 3? :: De la **sesión**: un único flujo por sesión, no por render.`,
l5: `
¿Qué es un lease? :: Un recurso concedido **por un plazo**: si no se renueva, se libera.
¿Qué operaciones renuevan la sesión? :: \`renew()\`, \`open_stream()\` y \`get_chunk()\`.
¿Renueva get_user_info()? :: **No**, ni tampoco \`is_alive()\`.
Los dos caminos por los que muere una sesión caducada :: El **hilo revisor** y \`touch()\` al recibir una invocación.
Periodo del revisor :: \`max(0.05, min(timeout / 4, 5.0))\`. Con 300 s son **5 s**.
¿Por qué monotonic() y no time()? :: No salta si **cambian la hora** del sistema.
¿Por qué destroy() va fuera del with del revisor? :: Vuelve a tomar \`sessions_lock\`, que **no es reentrante**: habría interbloqueo.
renew() da ObjectNotExistException :: El render se **desvincula** (\`on_session_lost\`).
renew() da ConnectionRefusedException :: Avisa y **lo vuelve a intentar**.
is_valid_session(None) :: \`BadReference("Null session")\`.
is_valid_session de una sesión cerrada :: \`False\`: nunca lanza \`ObjectNotExist\`.
is_alive() sobre una sesión ya destruida :: \`ObjectNotExistException\`.
SessionTimeoutSecs = 5m :: \`ValueError\`: el provider **no arranca**.
play() después de perder la sesión :: \`BadReference("No MediaProvider bound")\`.`,
l6: `
¿Quién publica y quién está suscrito en el ejercicio 5? :: Publica el **control**; están suscritos los **providers**.
¿Cómo llega la respuesta a find_track? :: Por **invocación directa** a \`track_found\` del listener, sin pasar por IceStorm.
¿Qué hace un provider que no tiene la pista? :: **No responde**.
¿Por qué find_track no devuelve nada? :: Se publica en un topic: hay **N destinatarios** y no hay una respuesta única.
¿Por qué el adaptador del control se activa antes de publicar? :: Una respuesta podría llegar **enseguida** y perderse.
uncheckedCast del publicador: ¿por qué? :: El publicador es un objeto de **IceStorm**, no un MediaFinder: checkedCast fallaría.
retrieve da NoSuchTopic :: Se hace \`create\`; si da \`TopicExists\`, otra vez \`retrieve\`.
Provider sin IceStorm.TopicManager.Proxy :: Arranca con la **búsqueda desactivada**; catálogo y flujo funcionan.
¿Por qué Lock y Event en el listener? :: \`track_found\` llega en **otros hilos** y quizá varias veces.
Plazo de espera del control :: **3 s** para la primera respuesta, más 0,2 s de margen.
¿Cómo obtiene el provider su propio proxy? :: \`current.adapter.createProxy(current.id)\`.
¿Qué guarda la base de datos de IceStorm? :: **Topics y suscripciones**, no eventos.`,
l7: `
¿Quién publica y quién está suscrito en el ejercicio 6? :: Publican **providers y renders**; solo está suscrito el **directorio**.
¿Qué necesita conocer el control del ejercicio 6? :: Solo el proxy del **directorio**.
¿Por qué server_down va después del join? :: Para que no se cuele un \`server_up\` tardío que **resucite** al servidor.
¿Por qué stopped.wait(interval) y no sleep()? :: El apagado despierta al hilo **al instante**.
Provider muerto con kill -9 :: **Sigue** en el directorio: no envió server_down y no hay caducidad.
Un provider se anuncia 100 veces :: Aparece **una vez**: la clave es su identidad.
¿Cómo sabe el directorio el tipo de un Object*? :: Con \`ice_isA\`, primero MediaProvider y después MediaRender.
¿Por qué get_media_providers devuelve list(...)? :: Es una **copia** hecha con el cerrojo: los anuncios llegan en otros hilos.
¿Por qué el Announcer arranca después de activate()? :: El directorio hace \`ice_isA\` al recibir el anuncio: el adaptador debe **atender ya**.
Reintentos del control si la lista está vacía :: Cada 1 s hasta **20 s**; luego «Giving up».
Intervalo de anuncio por defecto :: **15 s**. El primero sale al arrancar.
Provider y render con la misma identidad, llega server_down del render :: Se borra el **provider**: el \`or\` hace primero su pop.`,
g1: `
Las tres piezas de IceGrid :: **Registry**, **nodos** y **descriptor**. Se administran con \`icegridadmin\`.
¿Qué hace el registry? :: Guarda las aplicaciones y actúa de **locator**.
¿Qué hace un nodo de IceGrid? :: **Arranca y vigila** los servidores de su máquina.
Identidad del locator :: \`<InstanceName>/Locator\`, por ejemplo \`Spotifice/Locator\`.
Proxy indirecto frente a bien conocido :: Indirecto: \`objeto@adaptador\`. Bien conocido: solo \`objeto\`, que debe estar declarado con \`<object>\`.
¿Quién debe configurar Ice.Default.Locator a mano? :: Los **clientes de fuera** de IceGrid. Los servidores lo reciben del nodo.
Registry replicado: ¿qué debe llevar el proxy del locator? :: Los endpoints del **master y de las réplicas**.
¿Qué no puede hacer una réplica esclava del registry? :: Aceptar **cambios** en las aplicaciones.
Reiniciar el nodo que aloja el registry :: La aplicación **persiste** en LMDB.
IceGrid.Node.Output con ruta relativa :: Los servidores fallan con \`Ice.FileException\`: debe ser **absoluta**.
¿Cómo poner dos nodos en la misma máquina? :: Con **nombre, directorio de datos y endpoints** propios.`,
g2: `
¿Con qué debe coincidir el name de un adapter? :: Con el nombre usado en \`createObjectAdapter()\`.
activation="always" :: Arranca al desplegar y se **reactiva** si muere.
activation="on-demand" :: Arranca cuando un cliente **resuelve su adaptador**.
activation="manual" :: Solo con \`server start\`. Es el **valor por defecto**.
Resolver un servidor manual parado :: \`NoEndpointException\`.
¿Respecto a qué se resuelven las rutas relativas? :: Al \`pwd\` del servidor.
Endpoint tcp sin puerto bajo IceGrid :: El sistema elige uno y se **registra** en el registry.
Id de adaptador por defecto :: \`servidor.nombreDelAdaptador\`.
Dos servidores con el mismo id :: El despliegue se **rechaza**.
application update que cambia un parámetro :: Solo reinicia los servidores **afectados**.
¿Para qué sirve server disable? :: Impide que el nodo o el locator **arranquen** ese servidor.
Lanzar el control con --Spotifice.MediaProvider.Proxy=… :: **Se ignora**: solo se leen los prefijos reservados de Ice.
¿Con qué señal para un servidor el nodo? :: **SIGTERM**: el servidor puede cerrar con orden.`,
g3: `
¿Qué es un grupo de réplica? :: Varios adaptadores que ofrecen **los mismos objetos con la misma identidad**.
¿Qué controla n-replicas? :: Cuántas réplicas incluye **la respuesta del locator**.
Las cuatro políticas de balanceo :: \`random\`, \`ordered\`, \`round-robin\` y \`adaptive\`.
Cada réplica con su propia identidad :: Solo funciona la que coincide; las demás dan \`ObjectNotExistException\`.
¿Por qué funciona el flujo sin tocar el código? :: Por la **caché del locator** y la **conexión reutilizada**.
Se mata la réplica que sirve el flujo :: El render acaba en otra **sin flujo**: \`StreamError\` y la pista se corta.
¿Van a la misma réplica control y render? :: **No necesariamente**: cada uno resuelve por su cuenta.
¿Qué viaja en bind_media_provider con réplicas? :: El proxy **replicado**, no los endpoints.
LocatorCacheTimeout=0 en el control :: Afecta **solo al control**: esos ajustes no viajan con el proxy.
¿Tiene sentido replicar el MediaRender? :: **No**: tiene estado y suena en una máquina concreta.
ordered con n-replicas=2 y prioridades 1, 2 y 3 :: Atienden la 1 y la 2, **nunca la 3**.
Falta un .mp3 en la réplica del render :: \`load_track\` falla con \`TrackError\`.
¿Por qué los ids de pista coinciden entre réplicas? :: \`identify()\` es un hash del **audio**.`,
};
