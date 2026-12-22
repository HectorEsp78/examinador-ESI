/* Glosario y mapa de conceptos: término | lección | definición | términos relacionados */
const TEXTO = `
Sistema distribuido | t1 | Componentes en ordenadores conectados en red que se comunican y coordinan solo con mensajes. | Middleware; Paso de mensajes; Fallo parcial; Transparencia
Paso de mensajes | t1 | Forma básica de comunicación entre procesos sin memoria común: enviar y recibir. | Sistema distribuido; Protocolo; Petición-respuesta
Middleware | t1 | Capa entre las aplicaciones y la plataforma que oculta la heterogeneidad y da un modelo de programación común. | Sistema distribuido; RPC; RMI; Heterogeneidad
Transparencia | t1 | Ocultar que el sistema está formado por partes separadas. Hay ocho tipos: acceso, ubicación, concurrencia, replicación, fallo, movilidad, rendimiento y escalabilidad. | Sistema distribuido; Binder; Replicación; Stub
Heterogeneidad | t1 | Diversidad de redes, hardware, sistemas operativos, lenguajes y personas. | Middleware; Marshalling; IDL
Escalabilidad | t1 | Capacidad de seguir siendo eficaz al crecer. Con n usuarios, los recursos deben crecer como O(n). | Replicación; Broker; Sistema distribuido
Fallo parcial | t1 | Falla un componente mientras los demás siguen funcionando. | Sistema distribuido; Tolerancia a fallos; Timeout
Tolerancia a fallos | t1 | Detectar o enmascarar fallos, aislarlos y recuperarse de ellos. | Fallo parcial; Replicación; Semántica de invocación
Servidor | t1 | Proceso que acepta peticiones y responde. Es un papel, no una máquina. | Cliente; Servicio; Petición-respuesta
Cliente | t1 | Proceso que inicia la comunicación e invoca operaciones de un servicio. | Servidor; Proxy; Servicio
Servicio | t1 | Componente que gestiona recursos relacionados y ofrece un conjunto cerrado de operaciones. | Servidor; Cliente; IDL
Protocolo | t2 | Reglas de comunicación entre entidades. Se define con sintaxis, semántica y sincronización. | TFTP; Marshalling; Paso de mensajes
TFTP | t2 | Protocolo sencillo de transferencia de ficheros sobre UDP, fiable gracias a un ACK por bloque de 512 bytes. | Protocolo; Timeout
Marshalling | t2 | Convertir estructuras de datos en una secuencia de bytes que se pueda transmitir. | Protocol Buffers; Stub; Heterogeneidad
Protocol Buffers | t2 | Formato binario con especificación .proto. Los campos se identifican por número, lo que da compatibilidad entre versiones. | Marshalling; gRPC; IDL
Petición-respuesta | t3 | Intercambio de dos mensajes entre cliente y servidor. Sus estilos son R, RR y RRA. | RPC; Semántica de invocación; Historial
Historial | t3 | Respuestas ya enviadas que el servidor guarda para reenviarlas sin ejecutar otra vez. | Petición-respuesta; Semántica de invocación; Idempotente
Timeout | t3 | Plazo tras el que se da por perdida una respuesta. No distingue un fallo de un simple retraso. | Semántica de invocación; Bully; Heartbeat; Fallo parcial
Idempotente | t3 | Operación que, repetida con los mismos argumentos, deja el mismo estado en el servidor que hecha una vez. | Semántica de invocación; Historial; REST; ZeroC Ice
Semántica de invocación | t3 | Cuántas veces puede ejecutarse una operación remota: maybe, at-least-once, at-most-once o exactly-once. | Idempotente; Timeout; Historial; RPC
RPC | t3 | Invocación de procedimientos de otro proceso como si fueran locales. | RMI; Stub; ONC RPC; gRPC; Semántica de invocación
RMI | t3 | Invocación de métodos sobre objetos remotos. Añade referencias a objetos, herencia de interfaces y excepciones. | RPC; Proxy; Sirviente; Adaptador de objetos; ZeroC Ice
Stub | t3 | Código generado que empaqueta y desempaqueta los datos de una invocación. | RPC; Marshalling; Proxy; IDL
IDL | t3 | Lenguaje para describir interfaces, independiente del lenguaje de programación. | Slice; Stub; Protocol Buffers; Servicio
ONC RPC | t3 | RPC de Sun: interfaces XDR, compilador rpcgen y rpcbind en el puerto 111. Semántica at-least-once. | RPC; Binder; gRPC
gRPC | t3 | RPC de Google sobre HTTP/2 con Protocol Buffers. Semántica at-most-once y cuatro modos de llamada. | RPC; Protocol Buffers; ONC RPC
REST | t3 | Estilo de arquitectura basado en recursos con URI, interfaz uniforme y ausencia de estado. | Idempotente; RPC
Binder | t3 | Servicio que traduce un nombre estable a un endpoint. | Locator; ONC RPC; Transparencia
AMI | t3 | Invocación asíncrona: el cliente no se bloquea y recoge el resultado en un futuro. | AMD; ZeroC Ice
AMD | t3 | Despacho asíncrono: el servidor libera el hilo y responde cuando el resultado está listo. | AMI; ZeroC Ice
Capacidad | t3 | Referencia que no se puede falsificar y que, además de designar un objeto, da permiso para usarlo. | Proxy; Sesión
Comunicación indirecta | t4 | Comunicación a través de un intermediario, sin que emisor y receptor se conozcan. | Desacoplamiento; Publicación/suscripción; Cola de mensajes; Multicast
Desacoplamiento | t4 | En espacio: no conocer al otro. En tiempo: no necesitar coincidir vivos. | Comunicación indirecta; Cola de mensajes; IceStorm
Publicación/suscripción | t4 | Un broker reparte cada evento a todos los suscriptores interesados. | Broker; Filtro; IceStorm; Comunicación indirecta
Broker | t4 | Intermediario que recibe eventos y los reparte. Puede ser único o una red. | Publicación/suscripción; RabbitMQ; Kafka; Escalabilidad
Filtro | t4 | Lo que indica un suscriptor para elegir eventos: canal, tema, contenido o tipo. | Publicación/suscripción; Broker
Cola de mensajes | t4 | Comunicación uno a uno: el mensaje espera hasta que un único consumidor lo retira. | RabbitMQ; Desacoplamiento; Comunicación indirecta
RabbitMQ | t4 | Broker AMQP. Los productores envían a un exchange, que encamina hacia las colas. | Cola de mensajes; Broker; Kafka
Kafka | t4 | Registro replicado de eventos repartido en particiones. Lo leído no se borra: cada consumidor recuerda su offset. | Broker; RabbitMQ
IceStorm | t4 | Servicio de eventos de ZeroC Ice. Publicar es invocar una operación en el proxy del publicador. | Topic; Publicación/suscripción; Desacoplamiento; ZeroC Ice
Skew | t5 | Diferencia entre dos relojes en un instante concreto. | Drift; Algoritmo de Cristian; Algoritmo de Berkeley
Drift | t5 | Diferencia de frecuencia entre dos relojes: el ritmo al que se separan. | Skew; UTC
UTC | t5 | Estándar internacional de hora: tiempo atómico corregido con segundos intercalares. | Drift; Algoritmo de Cristian
Algoritmo de Cristian | t5 | Sincronización externa: se pregunta la hora a un servidor y se le suma la mitad del tiempo de ida y vuelta. | Algoritmo de Berkeley; UTC; Skew
Algoritmo de Berkeley | t5 | Sincronización interna: un maestro calcula la media de los desfases y envía a cada uno su corrección. | Algoritmo de Cristian; Skew
Happened-before | t5 | Orden causal potencial: mismo proceso, envío antes que recepción y transitividad. | Reloj de Lamport; Reloj vectorial; Concurrentes; Corte consistente
Concurrentes | t5 | Eventos sin relación happened-before en ningún sentido. | Happened-before; Reloj vectorial
Reloj de Lamport | t5 | Contador que crece con cada evento y con cada mensaje recibido. Si e → e', L(e) < L(e'), pero no al revés. | Happened-before; Reloj vectorial; Ricart y Agrawala
Reloj vectorial | t5 | Vector con un contador por proceso. Detecta exactamente la causalidad y la concurrencia. | Happened-before; Reloj de Lamport; Corte consistente; Concurrentes
Corte consistente | t6 | Prefijos de las historias que, para cada evento, incluyen también todas sus causas. | Snapshot; Happened-before; Retículo; Estado global
Estado global | t6 | Unión de los estados de los procesos y de los canales. | Corte consistente; Snapshot; Predicado global
Snapshot | t6 | Captura de un estado global consistente con el algoritmo de Chandy y Lamport, sin parar el sistema. | Marca; Corte consistente; Estado global
Marca | t6 | Mensaje especial que separa lo anterior y lo posterior a la captura en cada canal FIFO. | Snapshot
Linealización | t6 | Orden total de los eventos que respeta happened-before. | Retículo; Happened-before; Consistencia fuerte
Retículo | t6 | Grafo con todos los estados globales consistentes. Cada camino completo es una linealización. | Linealización; Predicado global; Corte consistente
Predicado global | t6 | Condición sobre el estado global. Se evalúa con possibly (alguna vez) y definitely (en toda ejecución). | Retículo; Estado global; Liveness; Safety
Safety | t7 | Garantía de que nunca ocurre algo malo. | Liveness; Exclusión mutua; Elección; Consenso
Liveness | t7 | Garantía de que algo bueno acaba ocurriendo. | Safety; Exclusión mutua; Elección
Exclusión mutua | t7 | Como mucho un proceso ejecuta la sección crítica a la vez. | Ricart y Agrawala; Maekawa; Safety; Interbloqueo
Ricart y Agrawala | t7 | Exclusión mutua pidiendo permiso a todos y ordenando con relojes de Lamport. Cuesta 2(N − 1) mensajes. | Exclusión mutua; Reloj de Lamport; Maekawa
Maekawa | t7 | Exclusión mutua por votación en conjuntos de tamaño √N que se cruzan. Puede bloquearse. | Exclusión mutua; Quórum; Interbloqueo
Interbloqueo | t7 | Procesos que se esperan unos a otros en ciclo y no avanzan. | Maekawa; RLock; Predicado global
Elección | t8 | Escoger un único coordinador: el proceso vivo de mayor identificador. | Bully; Elección en anillo; Safety; Líder
Elección en anillo | t8 | Chang y Roberts: el id mayor da la vuelta al anillo. Hasta 3n − 1 mensajes y sin tolerar caídas. | Elección; Bully
Bully | t8 | Elección en sistemas síncronos: se convoca a los de mayor id y gana quien no recibe respuesta. | Elección; Elección en anillo; Timeout
Multicast | t9 | Envío de un mensaje a todos los miembros de un grupo. | Entrega; Orden total; Orden causal; Comunicación indirecta
Entrega | t9 | Paso del mensaje a la aplicación. Puede ser posterior a la recepción. | Multicast; Orden causal; Orden total
Orden causal | t9 | Si un envío ocurrió antes que otro, se entrega antes. Implica el orden FIFO. | Happened-before; Multicast; Consistencia causal
Orden total | t9 | Todos los procesos entregan los mensajes en la misma secuencia. | Multicast; Orden causal; Consistencia secuencial
Consenso | t9 | Todos los procesos correctos deciden el mismo valor tras proponer cada uno el suyo. | Generales bizantinos; Safety; Quórum
Generales bizantinos | t9 | Acuerdo sobre la orden de un comandante con traidores que mienten. Exige N ≥ 3f + 1. | Consenso; Fallo bizantino
Fallo bizantino | t9 | Comportamiento arbitrario de un proceso: puede mentir y decir cosas distintas a cada uno. | Generales bizantinos; Tolerancia a fallos
Replicación | t10 | Mantener copias consistentes de datos o servicios en varios nodos. | Primary-backup; Líder; Quórum; Teorema CAP; Grupo de réplica
Primary-backup | t10 | Un primario activo y réplicas pasivas que toman el relevo si cae. | Heartbeat; Replicación; Líder
Heartbeat | t10 | Mensaje periódico para indicar que un proceso sigue vivo. | Primary-backup; Timeout; Lease
Líder | t10 | Única réplica que acepta escrituras y las propaga a los seguidores. | Replicación; Elección; Ventana de inconsistencia
Ventana de inconsistencia | t10 | Periodo en que las réplicas pueden no coincidir y se puede leer un dato obsoleto. | Líder; Consistencia eventual; Teorema CAP
Teorema CAP | t10 | No se pueden garantizar a la vez consistencia, disponibilidad y tolerancia a particiones. | Replicación; Consistencia fuerte; Consistencia eventual
Consistencia fuerte | t10 | Las operaciones parecen atómicas y respetan el tiempo real. También se llama linealizabilidad. | Consistencia secuencial; Teorema CAP; Quórum
Consistencia secuencial | t10 | Todos ven el mismo orden, que respeta el programa de cada proceso, aunque no el tiempo real. | Consistencia fuerte; Consistencia causal
Consistencia causal | t10 | Todos ven en el mismo orden las escrituras relacionadas causalmente. | Consistencia secuencial; Happened-before; Consistencia eventual
Consistencia eventual | t10 | Sin escrituras nuevas, las réplicas acaban coincidiendo. | Ventana de inconsistencia; Garantías de sesión; Teorema CAP
Garantías de sesión | t10 | Promesas a un solo cliente: read-your-writes, monotonic reads, monotonic writes y writes-follow-reads. | Consistencia eventual
Quórum | t10 | Subconjunto de réplicas necesario para operar. Se exige W > N/2 y R + W > N. | Consistencia fuerte; Maekawa; Replicación
ZeroC Ice | l0 | Middleware orientado a objetos usado en el laboratorio. | Slice; Proxy; Adaptador de objetos; IceGrid; IceStorm
Slice | l0 | IDL de ZeroC Ice. Define interfaces, excepciones, estructuras y clases. | IDL; ZeroC Ice; Excepción de usuario
Proxy | l0 | Referencia a un objeto remoto con la que se invocan sus operaciones. Puede ser directo, indirecto o bien conocido. | Identidad; Endpoint; checkedCast; Locator; Capacidad
Endpoint | l0 | Dónde escucha un adaptador: protocolo, host y puerto. | Proxy; Adaptador de objetos; Locator
Identidad | l0 | Nombre (y categoría opcional) de un objeto dentro de su adaptador. | Proxy; Adaptador de objetos; Grupo de réplica
Adaptador de objetos | l0 | Escucha en unos endpoints y entrega cada petición al sirviente de la identidad indicada. | Sirviente; Endpoint; Identidad; Current
Sirviente | l0 | Objeto del lenguaje que implementa una interfaz Slice. | Adaptador de objetos; Current; Identidad
Current | l0 | Datos de la invocación en curso: identidad, adaptador y contexto. No existe en hilos propios. | Sirviente; Generación; Adaptador de objetos
Excepción de usuario | l0 | Excepción definida en el Slice y declarada en el throws de la operación. | Excepción local; Slice
Excepción local | l0 | Excepción del runtime de Ice. Solo tres viajan tal cual al cliente. | Excepción de usuario; ZeroC Ice
checkedCast | l0 | Conversión de un proxy que pregunta el tipo al servidor. uncheckedCast no pregunta. | Proxy; IceStorm
MediaProvider | l1 | Servidor de contenido de Spotifice: catálogo y flujo de audio. | MediaRender; Flujo; Playlist; Sesión
MediaRender | l1 | Reproductor de Spotifice: recibe órdenes del control y pide bloques al provider. | MediaProvider; GstPlayer; MediaControl
MediaControl | l1 | Cliente de Spotifice: vincula provider y render y da las órdenes. | MediaRender; Callback; Directorio
Flujo | l1 | Lectura abierta de una pista. En el proyecto base se guarda por identidad de render; en el ejercicio 3, por sesión. | MediaProvider; GstPlayer; Sesión
GstPlayer | l1 | Reproductor con hilo propio. Pide bloques y avisa del fin de pista desde otro hilo. | MediaRender; Generación; Flujo
Generación | l2 | Número de la reproducción actual. Permite ignorar avisos de fin que llegan tarde. | GstPlayer; Current; RLock
RLock | l2 | Cerrojo reentrante: el mismo hilo puede tomarlo varias veces. | Generación; Interbloqueo
Playlist | l3 | Lista ordenada de pistas que el provider lee de un fichero .playlist. | MediaProvider; MediaRender
Sesión | l4 | Objeto remoto creado al autenticarse, con identidad UUID. Quien tiene su proxy puede abrir flujos. | Factoría; Capacidad; Lease; Flujo
Factoría | l4 | Operación que crea un objeto remoto nuevo y devuelve su proxy. | Sesión; Adaptador de objetos
Lease | l5 | Concesión por un plazo que hay que renovar. Libera recursos sin detectar caídas. | Sesión; Heartbeat; Revisor
Revisor | l5 | Hilo del provider que destruye las sesiones caducadas aunque nadie las invoque. | Lease; RLock
Topic | l6 | Canal de IceStorm con su publicador y sus suscriptores. | IceStorm; Callback; Anunciador
Callback | l6 | Pasar un proxy a un objeto propio para que el otro lo invoque después. | Topic; MediaControl; Adaptador de objetos
Directorio | l7 | Servicio que mantiene el inventario de providers y renders a partir de sus anuncios. | Anunciador; MediaControl; Binder
Anunciador | l7 | Hilo que publica server_up periódicamente y server_down al terminar. | Directorio; Topic; Heartbeat
IceGrid | g1 | Servicio de Ice para desplegar, arrancar, localizar y supervisar aplicaciones distribuidas. | Registry; Nodo de IceGrid; Descriptor; ZeroC Ice
Registry | g1 | Componente central de IceGrid: guarda las aplicaciones y hace de locator. | Locator; IceGrid; Nodo de IceGrid
Locator | g1 | Servicio que resuelve proxies indirectos y bien conocidos a endpoints. | Registry; Proxy; Binder; Endpoint
Nodo de IceGrid | g1 | Proceso que arranca y vigila los servidores de una máquina. | Registry; Activación; IceGrid
Descriptor | g2 | Fichero XML que describe nodos, servidores, adaptadores, plantillas y grupos de réplica. | Activación; Plantilla; IceGrid
Activación | g2 | Cuándo arranca un servidor: always, on-demand, manual o session. | Descriptor; Nodo de IceGrid
Plantilla | g2 | Servidor con parámetros que se instancia varias veces en el descriptor. | Descriptor; Grupo de réplica
Grupo de réplica | g3 | Conjunto de adaptadores con los mismos objetos. El locator reparte entre ellos. | Balanceo de carga; Replicación; Identidad; Plantilla
Balanceo de carga | g3 | Reparto de clientes entre réplicas: random, ordered, round-robin o adaptive. | Grupo de réplica; Escalabilidad
`;
export const GLOSARIO = TEXTO.trim().split("\n").map((line) => {
  const [term, unit, def, rel] = line.split(" | ");
  return { term, unit, def, rel: rel.split("; ") };
});
