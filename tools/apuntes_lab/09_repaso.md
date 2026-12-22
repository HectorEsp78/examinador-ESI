# Repaso final: tablas para el último día

Estas tablas reúnen lo que más se pregunta. Úsalas para repasar justo antes del examen: si una fila no te suena, vuelve al capítulo del ejercicio.

## Excepciones y mensajes exactos

| Dónde | Situación | Excepción y mensaje |
|---|---|---|
| Provider base | Pista inexistente | `TrackError(track_id, "Track not found")` |
| Provider base | Identidad de render vacía (con pista válida) | `BadIdentity(id, "Invalid render identity")` |
| Provider base | `get_chunk` sin flujo | `StreamError(render, "No open stream for render")` |
| Render ej. 1 | `bind(None)` | `BadReference("Null MediaProvider")` |
| Render ej. 1 | Provider apagado en el bind | `BadReference("MediaProvider not reachable: ...")` |
| Render ej. 1 | Provider que no contesta (timeout) en el bind | `UnknownLocalException` en el control |
| Render ej. 1 y 2 | `play()` sin provider | `BadReference("No MediaProvider bound")` |
| Render ej. 1 y 2 | `play()` sin pista | `TrackError("No track loaded")` |
| Render ej. 1 y 2 | `play()` sonando | `PlayerError("Already playing")` |
| Render ej. 1 | `pause()` en STOPPED | `PlayerError("Cannot pause when stopped")` |
| Render ej. 1 | `open_stream` da `BadIdentity` | `StreamError("Stream setup failed")` |
| Render ej. 1 | No se confirma PLAY en 2 s | `PlayerError("Failed to confirm playback")` |
| Render ej. 2 | Playlist vacía | `PlaylistError(id, "Empty playlist")` |
| Provider ej. 3 | `authenticate(None, ...)` | `BadReference("Invalid MediaRender reference")` |
| Provider ej. 3 | Usuario o contraseña malos | `AuthError(user, "Invalid credentials")` |
| Sesión ej. 3 | `get_chunk` sin flujo | `StreamError(username, "No open stream for session")` |
| Sesión ej. 3 | Segundo `close()` | `ObjectNotExistException` |
| Render ej. 3 | Bind con una sesión cerrada | `BadReference("Session does not exist")` |
| Render ej. 3 | `play()` con la sesión cerrada | `BadReference("Session closed or expired")` |
| Sesión ej. 4 | Invocación tras caducar | `ObjectNotExistException` (desde `touch()`) |
| Provider ej. 4 | `is_valid_session(None)` | `BadReference("Null session")` |
| IceGrid | Servidor `manual` sin arrancar | `NoEndpointException` |
| Ej. 7 | Réplica reiniciada en mitad de un flujo | `StreamError("No open stream for render")` |

## Qué llega al cliente

| En el sirviente | En el cliente |
|---|---|
| Excepción de usuario declarada | La misma |
| Excepción de usuario **no** declarada | `UnknownUserException` |
| `ObjectNotExist`, `OperationNotExist`, `FacetNotExist` | La misma |
| Otra excepción local de Ice | `UnknownLocalException` |
| Excepción de Python | `UnknownException` |

## Propiedades y valores por defecto

| Propiedad | Por defecto | Si falta o está mal |
|---|---|---|
| `Spotifice.MediaProvider.Identity` | UUID aleatorio | Los proxies fijos dan `ObjectNotExist` |
| `Spotifice.MediaRender.Identity` | UUID aleatorio | Igual |
| `Spotifice.MediaProvider.Playlists` (ej. 2) | — | Si el directorio no existe: sin playlists, con un aviso |
| `Spotifice.MediaProvider.UsersFile` (ej. 3) | — | Si no existe: sin usuarios; todo da `AuthError` |
| `Spotifice.User.Name` / `.Password` (control ej. 3) | `user` / `secret` | — |
| `Spotifice.MediaProvider.SessionTimeoutSecs` (ej. 4) | 300 | `5m` → `ValueError`: no arranca |
| `Spotifice.MediaRender.SessionRenewSecs` (ej. 4) | 60 | Mayor que el plazo → la sesión caduca si el render está parado |
| `IceStorm.TopicManager.Proxy` (ej. 5 y 6) | — (`getProperty`) | Provider sin búsqueda: «track search disabled» |
| `Spotifice.Finder.TopicName` (ej. 5) | `FinderTopic` | — |
| `Spotifice.Discovery.TopicName` (ej. 6) | `DiscoveryTopic` | — |
| `Spotifice.Discovery.AnnounceIntervalSecs` (ej. 6) | 15 | — |
| `Spotifice.MediaDirectoryAdapter.Endpoints` (ej. 6) | `tcp -p 10002` (con `setProperty`) | — |

## Tiempos que conviene recordar

| Valor | Dónde |
|---|---|
| 500 ms | `ice_timeout` del ping en `bind_media_provider` (ej. 1 y 3) |
| 2 s | `TIMEOUT_SECS` del GstPlayer (`confirm_play_starts`); también el `join(2)` de los hilos al parar |
| 1000 ms | `ice_timeout` del listener (ej. 5) y del `ice_isA` del directorio (ej. 6) |
| 3 s + 0,2 s | Espera de la primera respuesta en el control del ej. 5, más el margen |
| `max(0,05, min(T/4, 5))` | Periodo del revisor de sesiones (ej. 4) |
| 5 × 0,5 s | Reintentos de `ice_ping` en `get_proxy` de los controles |
| 20 s, cada 1 s | `wait_for_servers` del control del ej. 6 |

## Hilos que no son de Ice

| Hilo | Ejercicio | Qué implica |
|---|---|---|
| Hilo del GstPlayer y callback de fin de pista | 1, 2 | Hace falta cerrojo (`RLock`) y no hay `current`: se guarda `self.render_id` |
| Revisor de sesiones del provider | 4 | No hay `current`: la sesión guarda adaptador e identidad; `destroy()` fuera del `with` |
| Renovador del render | 4 | `on_session_lost` no puede usar `stop(current)` |
| Hilos del adaptador del control (`track_found`) | 5 | `Lock` para la lista y `Event` para despertar al hilo principal |
| Anunciador | 6 | `Event.wait(intervalo)` para parar al instante; `server_down` después del `join` |
| Hilos del adaptador del directorio | 6 | Anuncios y consultas a la vez: cerrojo y copia de la lista |

## Orden de las comprobaciones

| Operación | Orden |
|---|---|
| `open_stream` (base) | Pista (`TrackError`) → identidad (`BadIdentity`) |
| `play()` (ej. 1) | Provider (`BadReference`) → pista (`TrackError`) → estado (`PlayerError`) |
| `previous()` (ej. 1) | `len < 2` (no hace nada) → provider → `get_track_info` → cambio → `pop()` |
| `load_playlist` (ej. 2) | Playlist (`PlaylistError`) → vacía (`PlaylistError`) → `goto` |
| `goto` (ej. 2) | `get_track_info` **antes** de `keep_playing_state` |
| `authenticate` (ej. 3) | Render `None` (`BadReference`) → credenciales (`AuthError`) |
| `touch()` (ej. 4) | ¿Caducada? → `destroy()` + `ObjectNotExist`; si no, renueva |
| `find_track` (ej. 5) | ¿Tiene la pista? → listener `None` → `ice_isA` → `track_found` |
| `server_up` (ej. 6) | Proxy `None` → `ice_isA` provider → `ice_isA` render → guardar |
