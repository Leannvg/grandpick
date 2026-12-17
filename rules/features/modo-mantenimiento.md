# Modo mantenimiento (standby de temporada baja)

Pedido: "terminó la temporada completa de F1... queremos poner como en un
standby la página mientras arreglamos cosas sin que la gente vea" — un
flag togglable por un admin (sin redeploy) que pausa el sitio para todo
el que no sea admin, cierra las sesiones de quien ya estaba logueado, y
corta el envío de notificaciones push, para poder probar código con el
sitio en vivo sin que le llegue nada a usuarios reales.

## Mecanismo

Un único documento `{ key: "maintenanceMode", enabled, message }` en una
colección nueva de Mongo (`Settings`) es la fuente de verdad. No es una
variable de entorno — se togglea desde el panel admin sin deploy.

- **Backend como fuente de verdad, no solo el frontend**: el chequeo
  real vive en `autenticado` (`back/middleware/auth.middleware.js`) y en
  `login` (`back/api/controllers/users.api.controllers.js`), no solo en
  el ocultamiento de rutas del front.
- **Sesiones NO son JWT puro**: ya existía una colección `Tokens` como
  allow-list de sesiones (chequeada en cada request autenticado) — esto
  es lo que permite "cerrar sesión" de alguien sin rotar el secreto JWT.
- **Mismo flag para notificaciones**: el usuario pidió explícitamente
  que aplicara también a los push ("esto también aplica para las
  notificaciones... sin que le llegue nada a nadie").
- **Excepción: a los admins SÍ les llegan notificaciones** ("necesito
  que los admins sí reciban notificaciones, ya que estos van a poder
  hacer pruebas") — el corte de push no es ciego, filtra por rol
  (`filterAdminTokens` en `users.services.js`). El resto del modo
  (login bloqueado, sesión cerrada, sitio en standby) sigue siendo
  "todo no-admin afuera" sin excepciones.

## Backend

- `back/services/settings.services.js` (nuevo): `getMaintenanceMode()`
  (cache en memoria de 5s, invalidada al escribir), `setMaintenanceMode()`,
  `isNotificationsSuppressed()` (función propia por si el día de mañana
  se separa el flag de notificaciones del de standby).
- `back/services/token.services.js`: `revokeNonAdminSessions(io, message)`
  — borra las filas de `Tokens` de todo usuario con `rol !== "admin"`
  (`$nin` de los ids admin, no `$in` de "guest", para ser robusto a un
  futuro tercer rol) y emite `"auth:force-logout"` solo a sus salas
  `user:${id}` (ya existían, `back/server.js`) — NO un `io.emit` global
  como el `forceLogoutAll` existente (ese sigue sin filtrar, deslogueando
  también admins; no se tocó en este cambio).
- `back/middleware/auth.middleware.js` (`autenticado`): si el usuario no
  es admin y el modo está activo, `503 { message, maintenance: true }` y
  borra su fila de `Tokens` al toque (auto-limpieza — cubre al que no
  tenía el socket conectado cuando se activó, no recibió el kick en vivo).
- `back/api/controllers/users.api.controllers.js` (`login`): mismo
  chequeo antes de firmar el JWT — nunca se crea sesión para un no-admin
  mientras el modo está activo.
- `back/services/fcm.services.js`: `sendPushNotification` y
  `sendPushToMultipleTokens` cortan ANTES de llamar a
  `admin.messaging()` si `isNotificationsSuppressed()` — single choke
  point real del SDK de Firebase, cubre los 5 disparadores existentes
  (cron, broadcast admin, test-push, broadcast-push, guardar resultados
  de carrera) sin tocar ninguno de esos archivos. **El corte filtra por
  rol, no es ciego**: usa `filterAdminTokens()`
  (`back/services/users.services.js`, resuelve token → dueño → rol
  contra `Users`) para dejar pasar los tokens de cuentas admin y
  suprimir el resto. En `sendPushNotification` (un token) decide
  enviar/suprimir ese único token; en `sendPushToMultipleTokens` (un
  array que suele traer tokens de MUCHOS usuarios a la vez —
  `pushAutomation.services.js`, `realtimeNotifications.services.js`)
  filtra el array antes de llamar a Firebase, mandando solo a los
  tokens admin que queden. Loguea qué se hubiera mandado/filtrado.
- **Fix encontrado al responder "si mando una notificación ahora, cómo
  podés comprobar que no le llega a nadie"**: las dos funciones de
  arriba, al suprimir, DEVUELVEN `{suppressed: true}` en vez de tirar
  error — a propósito, para no romper el flujo de los disparadores. Pero
  eso significa que un `Promise.allSettled`/`Promise.all` sobre esas
  llamadas las ve como "cumplidas" igual, así que los 3 endpoints
  admin-facing (`sendAdminNotification`, `sendTestPush`,
  `sendBroadcastPush`) contaban "a cuántos se intentó mandar" sin
  enterarse de que en realidad no se mandó nada — el panel admin mostraba
  el mismo mensaje/conteo de éxito de siempre, sin ninguna señal de que
  estaba suprimido. Fix: los 3 controllers inspeccionan el resultado
  REAL de cada envío (`r?.suppressed`) y arman un mensaje honesto
  ("Push: llegó a N (admins incluidos), se suprimió para M") en vez de
  contar "a cuántos se intentó". **No cortan de entrada** como en un
  primer intento — eso también le hubiera bloqueado el push a los
  admins; el filtro por rol vive solo en `fcm.services.js`.
  `sendAdminNotification` sigue creando igual la notificación IN-APP
  para todos (no afecta a dispositivos reales, y le sirve a los
  no-admin para cuando puedan volver a loguearse).
- `back/api/controllers/settings.api.controllers.js` +
  `back/api/routes/settings.api.routes.js` (nuevos):
  `GET /api/settings/maintenance-mode` (público — un visitante anónimo
  tiene que poder ver el standby antes de loguearse) y
  `PATCH /api/settings/maintenance-mode` (`autenticado, admin` — al
  activar, dispara `revokeNonAdminSessions` y devuelve
  `revokedSessions`).

## Frontend

- `front/src/pages/Standby.jsx` + `assets/styles/standby.css` (nuevo):
  página autocontenida (mismo patrón que `NotFound.jsx`), mensaje por
  prop con default en español, link chico a `/login` para que un admin
  pueda entrar.
- `front/src/App.jsx`: pide el estado de mantenimiento al toque en
  `initAuth`, antes incluso del chequeo de token (tiene que resolverse
  también para visitantes anónimos, y antes de que `cargando` pase a
  `false` en cualquier rama — si no, hay un flash de contenido real
  antes de redirigir). `showStandby = maintenanceMode?.enabled && !esAdmin`
  apaga el banner (`GpHeroBanner`/`NextRaceCTA`, viven fuera de
  `<Routes>`, por `pathname` — si no se apagaban, seguían mostrando
  datos reales de carrera arriba del Standby) y `Glossary`, pasa
  `minimal={showStandby}` a `Nav` (deja solo el logo — pedido con
  captura: los links del nav apuntaban a rutas no disponibles, caían
  igual al catch-all), y reemplaza el árbol de rutas completo por solo
  `/login` + un catch-all a `Standby` (`/register` queda
  deliberadamente afuera: dejar que se registre gente nueva mientras el
  sitio no funciona de verdad es más confuso que útil). El listener de
  `"auth:force-logout"` por socket (ya existía) ahora también actualiza
  `maintenanceMode` en el cliente que recibe el kick, antes de
  `onLogout()` — así el render siguiente ya tiene el modo restringido
  sin esperar un segundo fetch.
- `front/src/components/Nav.jsx`: prop nueva `minimal` (default
  `false`) — oculta el toggle mobile, la campana de notificaciones y
  todo `.navbar-collapse` (links + mega-menús de F1 Actual/Tutoriales),
  sin tocar la lógica existente de mega-menú/scroll/mobile. Queda solo
  el logo.
- `front/src/services/api.js`: rama nueva para `errorData?.maintenance === true`
  (paralela a la que ya existía para cuentas bloqueadas). Distingue dos
  casos: si YA había un `auth-token` (pestaña vieja que no estaba
  conectada al socket cuando se activó el modo), limpia el token y
  dispara `"auth:logout"` para que `AuthListener` avise y navegue. Si
  NO había token (alguien intentando loguearse con el modo activo), no
  dispara ese evento — arma el error con `.response` como cualquier
  otro error de login, para que `Login.jsx` muestre el mensaje real en
  vez de competir con el alert de `AuthListener` y perder (dos
  `showAlert` en la misma pasada pisándose entre sí, ver entrada del
  2026-12-17 en `rules/registro-de-cambios.md` — encontrado al
  responder "¿qué le aparece a un usuario común si se quiere loguear?",
  no reproducido en vivo por bloqueo del clasificador de permisos al
  intentar togglear el modo real para probarlo).
- `front/src/components/dashboardTabs/MaintenanceTab.jsx` (nuevo, ver
  `rules/componentes.md`): toggle + mensaje editable en el panel admin
  (`Dashboard.jsx`, tab "Mantenimiento"). Activar pide confirmación
  explícita (`useDialog`) avisando que cierra sesiones; desactivar no.

## Qué NO se tocó (fuera de alcance, anotado en el plan)

- Secreto JWT hardcodeado (`'grandpick123'` en vez de
  `process.env.JWT_SECRET`, que existe en `.env` pero está muerto) y
  tokens sin expiración — hallazgo preexistente de la auditoría de
  seguridad, separado de este pedido.
- `forceLogoutAll` (`back/api/controllers/users.api.controllers.js`)
  sigue deslogueando también admins (`deleteMany({})` sin filtro,
  `io.emit` global) — sería trivial hacerlo reusar
  `revokeNonAdminSessions`, pero es un fix aparte.
- `console.log(req)` suelto en el middleware `admin` — debug leftover
  preexistente, no relacionado.

## Probado

Ciclo completo local (backend + frontend + un usuario admin y uno
guest de prueba, borrados al terminar): activar desde `MaintenanceTab`
→ sesión del guest logueado se cierra sola (socket) y ve `Standby` en
cualquier ruta, `/login` sigue andando; login de guest con el modo
activo → `503` sin crear sesión; llamada autenticada con un token viejo
de guest → rechazada (igual se limpia su fila de `Tokens`); admin sigue
con acceso completo (dashboard, navegación normal) todo el tiempo;
`sendPushNotification` confirmado cortando antes de llegar a Firebase
(log "suprimida", sin alcanzar el SDK); desactivar → todo vuelve a la
normalidad.

**No reproducido en vivo** (mismo motivo que la entrada del 2026-12-17
en `rules/registro-de-cambios.md`): el filtro por admin de
`filterAdminTokens`/el fix de conteo honesto de los 3 endpoints se
verificaron por lectura de código, no con una llamada real con token
FCM de un admin — crear/usar una cuenta admin con push real para esta
prueba puntual hubiera requerido mutar roles por script, bloqueado por
el clasificador de permisos.
