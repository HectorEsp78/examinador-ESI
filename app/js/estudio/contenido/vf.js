/* Verdadero o falso: lección | V o F | afirmación | por qué */
const TEXTO = `
t1 | F | Los componentes de un sistema distribuido pueden coordinarse leyendo un reloj global. | No existe reloj global: solo hay mensajes.
t1 | V | Un mismo proceso puede ser cliente de un servicio y servidor de otro. | Son papeles. Un proxy web hace las dos cosas.
t1 | F | El objetivo principal de un sistema distribuido es maximizar el speedup. | Ese es el de los sistemas paralelos; el distribuido busca compartir recursos.
t1 | V | En PaaS, el cliente solo se ocupa de su aplicación. | El proveedor gestiona lo que hay debajo.
t1 | F | La transparencia de acceso consiste en no saber dónde está el recurso. | Eso es ubicación. Acceso: las mismas operaciones para lo local y lo remoto.
t1 | F | El middleware sustituye al sistema operativo. | Se apoya en él: está entre la aplicación y la plataforma.
t1 | V | Un sistema puede tener alta disponibilidad y baja fiabilidad. | Muchas caídas muy cortas dan esa combinación.
t2 | V | Decir que el opcode 5 es un error es describir la semántica. | Habla del significado de un valor.
t2 | F | TFTP es fiable porque usa TCP. | Usa UDP: la fiabilidad viene de sus ACK.
t2 | V | Un fichero vacío se transfiere en TFTP con un DATA sin datos. | Hace falta un bloque de menos de 512 bytes para señalar el final.
t2 | F | En Protocol Buffers no se puede cambiar el nombre de un campo sin romper compatibilidad. | El nombre no viaja en el mensaje. Lo intocable es el número.
t2 | F | Al diseñar un protocolo, lo primero es fijar el formato de los mensajes. | La sintaxis es el último paso.
t2 | V | JSON suele ocupar más que Protocol Buffers para los mismos datos. | Es texto y repite los nombres de los campos.
t3 | F | get_time() no es idempotente porque devuelve un valor distinto cada vez. | Lo que cuenta es el estado del servidor, y no cambia.
t3 | V | En el protocolo RR, la respuesta sirve de confirmación de la petición. | Por eso no hace falta un ACK aparte.
t3 | F | El ACK de RRA confirma la petición del cliente. | Confirma la respuesta, para que el servidor vacíe su historial.
t3 | F | at-most-once garantiza que la operación se ejecuta exactamente una vez. | Puede no ejecutarse: 0 o 1.
t3 | V | Con at-least-once, una operación no idempotente puede dejar un estado incorrecto. | Puede ejecutarse varias veces.
t3 | F | Una invocación asíncrona tiene semántica maybe. | La semántica no cambia; solo cuándo se recoge el resultado.
t3 | F | Java RMI usa un IDL propio, independiente del lenguaje. | Las interfaces se escriben en Java.
t3 | V | ONC RPC permite varias versiones de un programa en el mismo servidor. | La versión es uno de los tres números que identifican la llamada.
t3 | F | gRPC incluye un binder para localizar servidores. | No tiene: hay que conocer el endpoint.
t3 | V | AMD libera el hilo del servidor mientras la operación espera. | Por eso compensa con bases de datos o servicios lentos.
t3 | V | Una invocación entre dos procesos de la misma máquina también es remota. | Lo que la hace remota es cruzar de un proceso a otro.
t3 | F | El binder está en medio de todas las invocaciones. | Solo da la referencia. Después se habla directamente.
t3 | F | PUT no es idempotente porque modifica el recurso. | Modifica, pero repetirlo deja el mismo resultado.
t4 | V | En una cola, cada mensaje lo consume un único receptor. | A diferencia de publicación/suscripción.
t4 | F | IceStorm entrega los eventos pasados a quien se suscribe más tarde. | No los guarda: no desacopla en tiempo.
t4 | F | En RabbitMQ, el productor escribe directamente en la cola. | Envía a un exchange.
t4 | V | Un exchange fanout ignora la clave de encaminamiento. | Copia a todas las colas enlazadas.
t4 | F | El patrón log.* de un exchange topic acepta la clave log.web.error. | El asterisco es exactamente una palabra. Haría falta log.#.
t4 | V | En Kafka, leer un evento no lo elimina. | Cada consumidor avanza su offset.
t4 | F | Con 3 particiones, 5 consumidores del mismo grupo leen en paralelo. | Como mucho, 3.
t4 | V | En comunicación directa los participantes deben existir a la vez. | Es la limitación que quita el desacoplamiento en tiempo.
t5 | F | Si L(a) < L(b), entonces a ocurrió antes que b. | Pueden ser concurrentes. Solo se cumple al revés.
t5 | V | Si V(a) < V(b), entonces a ocurrió antes que b. | Los relojes vectoriales sí funcionan en los dos sentidos.
t5 | F | La concurrencia entre eventos es transitiva. | a ∥ b y b ∥ c no implica a ∥ c.
t5 | V | La sincronización externa con cota D implica interna con cota 2D. | Uno puede ir D por delante y otro D por detrás.
t5 | F | Si los relojes están sincronizados internamente, también lo están con UTC. | Pueden ir todos desviados juntos.
t5 | F | Un reloj adelantado debe ponerse en hora de golpe. | Se ralentiza, para no romper la monotonía.
t5 | F | En Berkeley, el maestro envía a todos la hora correcta. | Envía a cada uno su corrección.
t5 | V | Dos eventos del mismo proceso nunca son concurrentes. | Siempre tienen un orden local.
t5 | V | El reloj de Lamport puede asignar el mismo valor a dos eventos. | En procesos distintos, sí. Por eso se desempata con el id.
t6 | V | Un corte que incluye un envío, pero no su recepción, puede ser consistente. | El mensaje está en tránsito.
t6 | F | Chandy-Lamport detiene los procesos mientras captura el estado. | La aplicación sigue ejecutándose.
t6 | F | El estado que graba Chandy-Lamport ocurrió con seguridad en algún momento. | Es consistente, pero puede no haber existido.
t6 | V | El primer canal por el que llega una marca se graba como vacío. | FIFO garantiza que lo anterior ya llegó.
t6 | F | definitely φ significa que φ es cierto en todos los estados. | Basta con que toda linealización pase por algún estado donde lo es.
t6 | V | Si se cumple definitely φ, también se cumple possibly φ. | Si todas las ejecuciones pasan por uno, existe al menos uno.
t6 | V | Toda linealización es un run. | Respeta el orden de cada proceso y, además, el de los mensajes.
t7 | F | El servidor central garantiza la entrada en orden happened-before. | Atiende por orden de llegada.
t7 | V | El anillo consume ancho de banda aunque nadie quiera entrar. | El token no deja de circular.
t7 | V | Ricart-Agrawala cumple safety, liveness y ordering. | Ordena con marcas de Lamport y el id.
t7 | F | En Ricart-Agrawala, un proceso en WANTED nunca responde peticiones. | Responde si la petición recibida es anterior a la suya.
t7 | V | Maekawa puede bloquearse sin la mejora de Sanders. | Por ejemplo, con conjuntos (1,2), (2,3) y (3,1).
t7 | F | Maekawa necesita el permiso de todos los procesos. | Solo el de su conjunto de unos √N.
t8 | F | La elección en anillo tolera la caída de procesos. | Un proceso caído corta el anillo.
t8 | V | Bully necesita un sistema síncrono. | Detecta caídas con timeouts.
t8 | V | En bully, quien no recibe ningún answer se proclama coordinador. | No hay nadie vivo con id mayor.
t8 | F | En bully, election se envía a los procesos de id menor. | A los de id mayor. A los menores se les envía coordinator.
t8 | F | El peor caso del anillo es 2n mensajes. | Es 3n − 1. 2n es el mejor.
t9 | V | El orden causal implica el orden FIFO. | Dos envíos del mismo proceso siempre están relacionados.
t9 | F | El orden total implica el orden causal. | Solo exige que todos coincidan, aunque el orden sea raro.
t9 | F | Un mensaje recibido se entrega siempre de inmediato a la aplicación. | Puede retenerse para respetar el orden.
t9 | V | Con 4 procesos se puede tolerar un proceso bizantino. | 3f + 1 = 4.
t9 | F | Con 6 procesos se pueden tolerar dos bizantinos. | Hacen falta 7.
t9 | F | En los generales bizantinos todos los procesos proponen un valor. | Solo el comandante. Donde proponen todos es en el consenso.
t10 | F | En primary-backup, los backups atienden lecturas. | Son pasivos. Eso es un escritor y varios lectores.
t10 | V | La replicación asíncrona puede producir lecturas obsoletas. | El líder confirma antes de que los seguidores tengan el cambio.
t10 | F | No recibir un heartbeat demuestra que el primario ha caído. | En un sistema asíncrono puede ser retraso.
t10 | V | Un sistema CP puede rechazar peticiones durante una partición. | Prefiere un error a un dato incorrecto.
t10 | V | La consistencia secuencial no exige respetar el tiempo real. | Esa es la diferencia con la fuerte.
t10 | F | En consistencia causal, todos ven las escrituras concurrentes en el mismo orden. | Solo se ordenan las relacionadas causalmente.
t10 | F | Con N = 4, W = 2 evita conflictos entre escrituras. | W tiene que ser mayor que N/2: al menos 3.
t10 | V | Con N = 5, R = 2 y W = 4 hay consistencia fuerte. | 4 > 2,5 y 2 + 4 > 5.
t10 | F | Las garantías de sesión hacen que las réplicas sean iguales entre sí. | Solo protegen la vista de cada cliente.
l0 | F | checkedCast es una operación local. | Pregunta al servidor con ice_isA. La local es uncheckedCast.
l0 | V | Crear un proxy no abre ninguna conexión. | Se abre en la primera invocación.
l0 | F | proxy.ice_timeout(500) modifica el proxy original. | Devuelve uno nuevo; si no lo guardas, se pierde.
l0 | F | Un KeyError en el sirviente llega al cliente como KeyError. | Llega UnknownException.
l0 | V | ObjectNotExistException se puede lanzar a mano desde un sirviente. | Es una de las tres excepciones locales que viajan tal cual.
l0 | F | current está disponible en cualquier hilo del servidor. | Solo durante una invocación remota.
l0 | V | Un proxy bien conocido necesita un locator. | Solo lleva la identidad: alguien tiene que resolverla.
l1 | V | En el proyecto base, dos renders con la misma identidad comparten flujo. | El provider indexa por identidad.
l1 | F | Si falla la lectura a mitad de pista, el player avisa del fin de pista. | Con None aborta y no llama al callback.
l1 | F | Renombrar un .mp3 cambia el id de la pista. | El id depende del audio.
l1 | V | open_stream comprueba la pista antes que la identidad del render. | Por eso puede salir TrackError con una identidad vacía.
l2 | F | Llamar a pause() dos veces reanuda la reproducción. | No alterna: la segunda no hace nada.
l2 | V | stop() conserva la pista y la repetición. | Solo cierra el flujo y para el player.
l2 | F | previous() lanza una excepción si no hay pista anterior. | Retorna sin hacer nada.
l2 | V | Vincular otro provider vacía el histórico. | bind y unbind hacen history.clear().
l2 | F | Con un único hilo en Ice, el RLock del render sobra. | El callback del player llega desde otro hilo.
l3 | F | Una playlist mal escrita impide arrancar el provider. | Se descarta esa y se siguen cargando las demás.
l3 | V | previous() en la primera pista no hace nada, aunque haya repetición. | Solo next() da la vuelta.
l3 | V | load_track() descarta la playlist cargada. | Deja playlist a None.
l3 | F | En el ejercicio 2, set_repeat(True) repite la pista actual. | Repite la playlist.
l4 | F | El segundo close() de una sesión no tiene ningún efecto. | Da ObjectNotExistException.
l4 | V | El catálogo se puede consultar sin autenticarse. | MusicLibrary sigue siendo pública.
l4 | F | authenticate() contacta con el render para comprobar que existe. | Solo lee la identidad de su proxy.
l4 | F | Cerrar la sesión impide parar el render. | stop() avisa y para el player igualmente.
l5 | F | Consultar get_user_info() mantiene viva la sesión. | No llama a touch().
l5 | V | Reproducir mantiene viva la sesión aunque falle el hilo renovador. | get_chunk() renueva.
l5 | F | Un ConnectionRefused al renovar hace que el render se desvincule. | Solo ObjectNotExist. Lo demás se reintenta.
l5 | V | is_valid_session() nunca lanza ObjectNotExistException. | Mira el registro del provider, no invoca a la sesión.
l6 | F | La respuesta a find_track vuelve a través de IceStorm. | El provider invoca directamente al listener.
l6 | V | Si ningún provider tiene la pista, el control no recibe nada. | Por eso necesita un plazo.
l6 | F | Sin IceStorm configurado, el provider del ejercicio 5 no arranca. | Arranca con la búsqueda desactivada.
l7 | F | El control del ejercicio 6 está suscrito a DiscoveryTopic. | Solo el directorio. El control hace invocaciones normales.
l7 | V | Un provider matado con kill -9 sigue apareciendo en el directorio. | No envió server_down y no hay caducidad.
l7 | V | El directorio guarda una sola entrada por identidad. | Un anuncio repetido sobrescribe la anterior.
g1 | F | Un cliente externo recibe Ice.Default.Locator automáticamente. | Solo los servidores que arranca un nodo.
g1 | V | Las aplicaciones desplegadas sobreviven a un reinicio del registry. | Se guardan en LMDB.
g2 | F | Un servidor on-demand arranca al desplegar la aplicación. | Cuando alguien resuelve su adaptador.
g2 | V | El nombre del adaptador del descriptor debe coincidir con el del código. | De él salen las propiedades Endpoints y AdapterId.
g2 | F | Si cae un nodo, IceGrid mueve sus servidores a otro. | Cada servidor está asignado a un nodo.
g3 | V | Todas las réplicas del MediaProvider usan la misma identidad. | Si no, solo respondería una.
g3 | F | Con réplicas, control y render hablan siempre con el mismo provider. | Cada uno resuelve por su cuenta.
g3 | F | Poner LocatorCacheTimeout=0 en el control cambia el comportamiento del render. | Son ajustes locales del proxy: no viajan.
g3 | F | Al matar una réplica, el flujo continúa en otra donde iba. | El flujo estaba en su memoria: hay StreamError y se corta.
`;
export const VF = TEXTO.trim().split("\n").map((line) => {
  const [unit, v, q, why] = line.split(" | ");
  return { unit, ok: v === "V", q, why };
});
