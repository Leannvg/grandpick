# Registro de cambios

Orden cronológico inverso (lo más nuevo arriba).

## 2026-12-24 · Banner de fin/inicio de temporada: reemplazo total por lógica automática

- Pedido: "sacar 100% el panel de fase de temporada... solamente que se ponga
  un banner de finalización de temporada cuando la última carrera del año
  termine y que aparezca el banner de la primera carrera de la próxima
  temporada 2 semanas antes de empezar, automático según fecha actual".
  Reemplaza por completo el panel admin de 3 fases (`SeasonPhaseTab.jsx`,
  `pre`/`post`/`vacaciones` elegidas a mano) de los cambios anteriores.
- Backend: `back/services/races.services.js` suma `getSeasonStatus()`
  (`GET /api/races/season-status`, público) — `"post"` (temporada finalizada)
  si estamos en el mismo año que la última carrera jugada, `"pre"` (próxima
  temporada en camino) si ya cruzamos al año siguiente, `"none"` si no hay
  historial. `findCurrentOrNextRace()` suma un gate: si la próxima carrera
  cargada cruza de año respecto a la última jugada y faltan más de 14 días,
  devuelve `null` (prioriza el fallback automático) en vez de mostrar ya el
  banner real — así "la primera carrera de la próxima temporada" solo
  aparece con su banner real 2 semanas antes de arrancar, aunque el
  calendario ya esté cargado con anticipación.
- Se eliminó la fase "vacaciones" (pedido explícito: solo 2 estados).
- Se eliminó TODO el sistema anterior: `SeasonPhaseTab.jsx` + su tab en
  `Dashboard.jsx`, los endpoints `/api/settings/season-phase*` (controller +
  rutas), y las funciones correspondientes de `settings.services.js`
  (`getSeasonPhase`, `getSeasonPhasesConfig`, `setSeasonPhaseConfig`,
  `clearSeasonPhaseConfig`, `getSeasonPhaseImages`, `setSeasonPhaseImage`).
  Ya no hay imagen configurable por fase — diseño fijo (degradado + textura
  de bandera a cuadros, el mismo aprobado en el prototipo de Julieta).
- Base de datos: se borró el documento `Settings` (`key: "seasonPhase"`) con
  un script de limpieza única (`back/scripts/remove-season-phase-settings.js`,
  idempotente) — era un doc huérfano del esquema viejo (agenda `schedule`
  con una entrada de prueba, sin imágenes).
- Ver `rules/features/banner-fase-de-temporada.md` (reescrito) para el
  detalle completo y lo verificado.

## 2026-12-23 · Prototipo de Predicciones sin carreras: acentos de color opcionales

- Pedido: el usuario aprobó el diseño (banner sin foto + textura de bandera a
  cuadros) y pidió "agregar un poco" de `--color-stat-sprint` (#FFCD56) y
  `--color-next` (#D40000) en algún detalle, para probarlos.
- `SeasonEndPrototype.jsx` + `seasonEnd.css`: dos interruptores independientes
  ("Acentos de color", activados por defecto, solo en la propuesta). Amarillo:
  número de "Posición final" y trofeo de "Ranking final". Rojo: franja
  inclinada bajo el título del hero (con una amarilla) y marca inclinada antes
  de "Tu temporada". Con ambos apagados queda el diseño anterior sin cambios.
- Verificado en el dev server (escritorio y celular, acentos activados y
  apagados, sin scroll horizontal). Detalle y criterio en
  [features/predicciones-sin-carreras.md](./features/predicciones-sin-carreras.md).

## 2026-12-23 · Laboratorio: prototipo de Predicciones sin próximas carreras

- Pedido: "pensar el diseño de la página de predicciones para los momentos
  donde no hay futuras carreras, por ejemplo cuando termina la temporada...
  que siga la estética que venimos utilizando... primero ver la idea en el
  laboratorio". Hoy esa pantalla es un `.info-message` suelto, sin banner y
  con el footer flotando a mitad de pantalla.
- Fase 1, solo en el lab (cero impacto en producción, `vite build` no lo
  procesa): `front/src/lab/sections/SeasonEndPrototype.jsx` + `seasonEnd.css`
  (prefijo `se-proto-`), nuevo bloque en Prototipos. Hero con el degradado
  del banner sin foto + bandera a cuadros, aviso explícito, panel "Tu
  temporada" (posición, puntos, aciertos, predicciones) y 3 tarjetas de
  vidrio (Mi historial, Ranking final, Tutoriales). Toggle Escritorio/Celular
  y alto de ventana; marco "Hoy" debajo para comparar.
- Causa raíz documentada: `.main-content.hero-banner-content` tiene
  `flex-grow: 0` (el footer flota) y, sin una fase de temporada vigente,
  `GpHeroBanner` no renderiza nada. El prototipo lo resuelve con una franja
  oscura `flex: 1` que rellena hasta el footer.
- **Ojo al mergear con `main`**: se descubrió recién ahí que Leandro ya había
  agregado los banners de fase de temporada (entradas del 2026-12-21/22),
  que cubren el hero de arriba cuando hay una fase vigente. Mi prototipo se
  diseñó contra el caso sin fase, así que el hero propio y el banner de fase
  se pisan. La integración (banner de fase arriba + solo la franja/"Tu
  temporada"/accesos debajo, con el hero propio de fallback sin fase) queda
  como decisión pendiente en el feature doc.
- Verificado en `npm run dev` (capturas de escritorio, celular y 1400 px de
  alto, sin errores de consola ni scroll horizontal) y `npm run build` sigue
  compilando. Detalle y plan de la Fase 2:
  [features/predicciones-sin-carreras.md](./features/predicciones-sin-carreras.md).

## 2026-12-22 · Panel de fase de temporada: 3 slots fijos + edición inline

- Pedido: "me gustaría que se vean las 3 fases en agenda programada
  como se ve ahora y que al presionar un botón de editar ahí se vea
  para modificar todos los datos y no tener el formulario por abajo y
  la carga de imágenes en otro contenedor". Se confirmó con el
  usuario (pregunta explícita) que esto implicaba cambiar el modelo
  de datos: de una agenda libre (`schedule`, array de N entradas,
  permitiendo dos ventanas de la misma fase a la vez) a **3 slots
  fijos** (`phases.pre`/`phases.post`/`phases.vacaciones`), cada uno
  con a lo sumo una ventana `{ message, startsAt, endsAt }` o ninguna.
- Backend (`back/services/settings.services.js`): `computeEffectivePhase`
  pasa a iterar las 3 fases en vez de un array de entradas (mismo
  criterio de desempate: gana el `startsAt` más reciente si hubiera
  solapamiento). Se reemplazan `getSeasonPhaseSchedule`/
  `addSeasonPhaseScheduleEntry`/`removeSeasonPhaseScheduleEntry` por
  `getSeasonPhasesConfig`/`setSeasonPhaseConfig`/
  `clearSeasonPhaseConfig`. Rutas nuevas: `GET
  /api/settings/season-phase/phases` + `PUT/DELETE
  /api/settings/season-phase/phases/:phase` (reemplazan las de
  `/schedule`). El contrato público (`GET /api/settings/season-phase`
  → `{ phase, message, image }`) no cambió.
- Frontend (`SeasonPhaseTab.jsx`): "Agenda programada" pasa a mostrar
  siempre las 3 tarjetas de fase (antes: lista de 0/1/N entradas sin
  garantía de cubrir las 3). Cada tarjeta tiene "Editar"/"Programar"
  que abre el formulario de fechas/mensaje **inline, en esa misma
  tarjeta** — se eliminó el formulario de "agregar" que quedaba
  siempre visible al final de la página. "VIGENTE AHORA" se simplifica
  (ya no hace falta `activeEntryId`: con 3 slots fijos alcanza con
  comparar `currentPhase.phase` directo). La sección "Imagen de fondo
  por fase" queda igual, en su propio contenedor separado.
- Verificado visualmente en local (ruta temporal + datos mock +
  `showStandby` hardcodeado, todo revertido antes de commitear) y con
  una prueba pura de `computeEffectivePhase()` sobre el nuevo storage
  `phases`. Ver `rules/features/banner-fase-de-temporada.md`.

## 2026-12-22 · Panel de fase de temporada: rediseño de UX + fix de texto invisible

- Pedido: "este formulario es muy poco intuitivo, no se entiende que
  banner configuro, tampoco se entiende cuál está vigente o en uso
  ahora, que imagen pertenece a cada fase y que frase se va a usar".
- Causa raíz de la parte "no se entiende nada": `body`/
  `.admin-dashboard` definen `color: #fff` global, y los `<h3>`
  ("Agenda programada", "Imagen de fondo por fase", "Programar un
  cambio de fase") y `<strong>` (nombre de fase por fila) que se
  habían agregado el día anterior dentro de tarjetas `.bg-white` no
  tenían color explícito — quedaban blanco sobre blanco, literalmente
  invisibles. Se agregó `text-dark` donde correspondía.
- Rediseño adicional (`SeasonPhaseTab.jsx`):
  - Nueva tarjeta "Así se ve ahora mismo": vista previa real del
    banner vigente (ícono + título + mensaje + imagen de fondo si
    hay), igual a lo que ve un visitante.
  - `PhaseBadge` (ícono + color por fase, mismos íconos que ya usan
    `GpHeroBanner`/`NextRaceCTA`) repetido en la agenda, las imágenes
    y el form.
  - Badge "VIGENTE AHORA" en la entrada de la agenda que corresponde
    — calculado por el **backend** (`getSeasonPhaseSchedule()` ahora
    devuelve también `activeEntryId`, usando `computeEffectivePhase`
    con la hora del servidor), no por el reloj del navegador del
    admin — justo por el caso real de reloj/zona horaria
    desincronizada detectado un rato antes en esta misma sesión (el
    admin programó un banner creyendo que ya eran las 22:20 cuando en
    realidad, según el reloj del servidor, eran las 20:21).
  - "Hasta: —" (ambiguo) pasa a "sin fecha de fin (sigue hasta el
    próximo cambio)".
- Verificado visualmente en local con datos mock (ruta temporal +
  hardcode de `showStandby`, revertido antes de commitear) — ver
  `rules/features/banner-fase-de-temporada.md`.

## 2026-12-21 · Banners de fase de temporada: imagen de fondo por fase

- Pedido, sobre la entrada anterior: "agregar lo de subir imagen por
  fase, que siempre se utilice la misma digamos, y cuando vuelva a
  subir se reemplace nada más, para no subir infinitas".
- `seasonPhase` (`back/services/settings.services.js`) suma
  `images: { pre, post, vacaciones }` al mismo doc de `Settings` — UNA
  imagen por fase (compartida por todas las entradas de la agenda con
  esa fase), no una por entrada. Nuevas `getSeasonPhaseImages()` /
  `setSeasonPhaseImage(phase, imagePublicId, adminId)`.
- La subida/reemplazo reusa `resolveImage`
  (`back/middleware/helpers.middleware.js`) — el mismo helper que ya
  usa `circuits.api.controllers.js` para `banner_img`: si ya había
  imagen para esa fase, la borra de Cloudinary antes de subir la
  nueva, así nunca se acumulan versiones viejas.
- Nuevos endpoints admin: `GET /api/settings/season-phase/images`,
  `POST/DELETE /api/settings/season-phase/images/:phase` (el `POST`
  con `multerControl.single("image")`, multipart).
- `GET /api/settings/season-phase` (público) ahora devuelve también
  `image` junto a `phase`/`message` — `GpHeroBanner.jsx`/
  `NextRaceCTA.jsx` usan una foto real de fondo (mismo `getImageUrl`
  que la foto de circuito, con su propio overlay) cuando hay una
  cargada para la fase vigente; sin imagen, siguen con el degradado +
  ícono de antes.
- `SeasonPhaseTab.jsx` suma una sección "Imagen de fondo por fase" con
  las 3 fases fijas (pre/post/vacaciones), reusando el componente
  `UploadImage` ya existente (mismo que usan `CircuitForm`/
  `FloatingEditProfile`).
- No probado end-to-end con el panel admin real (mismo motivo que la
  entrada anterior: evitar una mutación de `Settings` por script fuera
  del flujo sancionado) — verificado por lectura de código + una
  prueba pura de `computeEffectivePhase()` incluyendo el campo `image`.
- Ver `rules/features/banner-fase-de-temporada.md`.

## 2026-12-21 · Banners de fase de temporada: agenda programable (desde/hasta)

- Pedido, sobre la entrada anterior: "estaría bueno poder decidir
  cuándo mostrar estos banners o poder ponerle fechas para mostrar...
  programado para X día y hora" + "y sumar hasta X día" — se
  preguntó al usuario si quería poder cargar varias transiciones
  futuras a la vez o solo la próxima; eligió "varias a la vez".
- `seasonPhase` (`back/services/settings.services.js`) deja de ser un
  flag plano `{ phase, message }` y pasa a ser una **agenda**
  (`schedule`: array de `{ id, phase, message, startsAt, endsAt }`) —
  se puede cargar de una vez toda la secuencia de la temporada baja
  (post-temporada → vacaciones → pre-temporada, cada una con su
  ventana de fechas) sin volver a entrar al panel en cada transición.
- La fase efectiva se calcula contra `now` (`computeEffectivePhase`):
  gana la entrada cuyo rango `[startsAt, endsAt)` contiene el momento
  actual (la de `startsAt` más reciente si hay superposición);
  `endsAt` nulo = sigue activa hasta que la reemplace una entrada
  posterior; sin ninguna activa, `"none"` (sin banner).
- Nuevos endpoints admin: `GET/POST /api/settings/season-phase/schedule`
  + `DELETE /api/settings/season-phase/schedule/:entryId`. El endpoint
  público (`GET /api/settings/season-phase`) no cambió de forma —
  sigue devolviendo solo `{ phase, message }` ya resuelto, nunca la
  agenda completa.
- `GpHeroBanner.jsx`/`NextRaceCTA.jsx` **no se tocaron** — consumen el
  mismo contrato público de siempre.
- `SeasonPhaseTab.jsx` reescrito: lista de cambios programados +
  formulario para agregar uno nuevo (fase, desde, hasta opcional,
  mensaje), eliminar con confirmación.
- Verificado con una prueba pura de `computeEffectivePhase()` (copia de
  la función, sin tocar Mongo): agenda de 3 entradas contiguas, casos
  de límite (dentro de cada ventana, justo en el borde entre dos, sin
  `endsAt`, agenda vacía) — todos correctos. `node --check`,
  `npm run build`. No probado end-to-end con el panel admin real
  (mismo motivo que otras entradas: evitar mutar `Settings` por script
  fuera del panel).

## 2026-12-21 · Banners de fase de temporada (pre/post/vacaciones)

- Pedido: "la home y la página de predicción ahora no tienen banner
  porque no hay carreras próximas, todavía no cargamos el calendario
  2027... que no quede vacío" — `GpHeroBanner.jsx`/`NextRaceCTA.jsx`
  hacían `if (!race) return null` cuando no había próxima carrera
  cargada. Ver `rules/features/banner-fase-de-temporada.md` para el
  detalle completo.
- Decisión (preguntada al usuario): la fase (pre-temporada/
  post-temporada/vacaciones) se elige a mano desde el panel admin,
  igual que `maintenanceMode` — no se infiere por fecha ("vacaciones"
  es un concepto de calendario humano, no algo que salga limpio de los
  datos).
- Nueva key `seasonPhase` en `Settings` (`back/services/settings.services.js`)
  + `GET/PATCH /api/settings/season-phase`
  (`settings.api.controllers.js`/`settings.api.routes.js`).
- `GpHeroBanner.jsx`/`NextRaceCTA.jsx`: con `phase !== "none"` muestran
  un fallback (ícono + título + mensaje) reusando el degradado que ya
  existía para cuando no hay foto de circuito, en vez de no renderizar
  nada. Con `"none"` (default) siguen sin mostrar nada, igual que
  antes.
- Nueva tab de admin `SeasonPhaseTab.jsx` (`Dashboard.jsx`) para elegir
  la fase y el mensaje, sin deploy.
- `node --check` en el back, `npm run build` en el front. Verificado
  visualmente en local forzando temporalmente el valor del hook (sin
  tocar la base de datos), revertido antes de commitear — no se probó
  end-to-end con el panel admin real (mismo motivo que otras entradas
  de modo mantenimiento: evitar repetir un bloqueo del clasificador de
  permisos por mutar un flag de `Settings` fuera del panel).

## 2026-12-17 · Modo mantenimiento: los admins sí reciben notificaciones push

- Pedido: "necesito que los admins sí reciban notificaciones, ya que
  estos van a poder hacer pruebas" — el corte de `fcm.services.js`
  (entrada anterior) dejó de ser ciego (todo-o-nada) y pasa a filtrar
  por rol.
- Nuevo `filterAdminTokens(tokens)` en `back/services/users.services.js`:
  dado un array de tokens FCM, devuelve el subconjunto que pertenece a
  una cuenta `rol: "admin"` (una sola consulta `$in` + `Set`, no N
  lookups). Es el único lugar donde se resuelve token → dueño → rol;
  `fcm.services.js` no tiene ni necesita ese contexto por su cuenta.
- `back/services/fcm.services.js`: `sendPushNotification` (un token)
  ahora chequea si ESE token es de un admin antes de suprimir.
  `sendPushToMultipleTokens` (un array que junta tokens de MUCHOS
  usuarios a la vez — `pushAutomation.services.js`,
  `realtimeNotifications.services.js`) filtra el array y le manda a
  Firebase solo los tokens admin que queden; si no queda ninguno, no
  llama a Firebase igual que antes.
- Los 3 endpoints admin-facing (`sendAdminNotification`,
  `sendTestPush`, `sendBroadcastPush`) tenían, de la entrada anterior,
  un corte propio que bloqueaba TODO envío (admins incluidos) con solo
  chequear el flag global — eso ya no sirve si los admins tienen que
  recibir. Se sacó ese corte: ahora inspeccionan el resultado real de
  cada envío (`r?.suppressed`) y arman un mensaje honesto ("Push: llegó
  a N (admins incluidos), se suprimió para M") en vez de adivinar de
  antemano.
- `node --check` en los 4 archivos tocados. No se pudo probar con un
  token FCM real de una cuenta admin (mismo motivo que la entrada
  anterior: fabricar esa cuenta por script está bloqueado) — verificado
  por lectura de código.

## 2026-12-17 · Fix: el panel admin decía "enviado" aunque la notificación estuviera suprimida

- **Encontrado revisando el código** a raíz de la pregunta "si yo mando
  una notificación ahora, ¿cómo podés comprobar que no le llega a
  nadie?" — `fcm.services.js` (entrada del 2026-12-16) suprime
  devolviendo `{suppressed: true}` en vez de tirar error, a propósito,
  para no romper la lógica de los 5 disparadores. Pero eso hace que
  `Promise.allSettled`/`Promise.all` sobre esas llamadas las vea como
  "cumplidas" igual — los 3 endpoints admin-facing
  (`sendAdminNotification`, `sendTestPush`, `sendBroadcastPush`)
  contaban "a cuántos se intentó mandar", no "a cuántos les llegó de
  verdad", así que el panel admin mostraba el mismo mensaje/conteo de
  éxito de siempre sin ninguna señal de que en realidad no salió nada.
- Fix: los 3 controllers (`back/api/controllers/notifications.controllers.js`,
  `back/api/controllers/users.api.controllers.js`) chequean
  `settingsServices.isNotificationsSuppressed()` UNA vez al principio,
  antes de armar cualquier envío — si está activo, devuelven de una un
  mensaje honesto ("Push NO enviado: el modo mantenimiento está
  activo") y `pushCount: 0` / `suppressed: true`, en vez de intentar
  mandar y contar como si hubiera salido. `sendAdminNotification` sigue
  creando igual la notificación interna (no toca dispositivos reales).
- Con esto, probar la suspensión de notificaciones no requiere acceso a
  logs del servidor ni revisar un dispositivo real: el propio mensaje
  de éxito del panel admin (`NotificationsTab.jsx`, ya mostraba
  `response.message` tal cual) ahora dice la verdad directamente.
- `node --check` en los 2 archivos tocados — no se pudo probar con una
  llamada autenticada real de admin (mismo motivo que la entrada
  anterior: el clasificador de permisos no deja fabricar una sesión
  admin por script), pero la lógica agregada es un guard simple sobre
  `isNotificationsSuppressed()`, ya verificado funcionando en la
  entrada del 2026-12-16.

## 2026-12-17 · Modo mantenimiento: nav sin links en la pantalla de standby

- **Pedido**: "quitar los botones del nav" (con captura de la pantalla
  de standby mostrando HOME/CALENDARIO/F1 ACTUAL/TUTORIALES/
  REGISTRARSE/INICIAR SESIÓN) — todos esos links apuntan a rutas que no
  están disponibles con el modo activo (caen igual al catch-all de
  `Standby`), así que quedaban como botones muertos.
- `Nav.jsx` suma una prop `minimal` (default `false`): oculta el toggle
  mobile, la campana de notificaciones y todo el bloque
  `.navbar-collapse` (los links + mega-menús) — queda solo el logo,
  sin tocar la lógica existente de mega-menú/scroll/mobile. `App.jsx`
  le pasa `minimal={showStandby}`. El link "Acceso administradores" de
  `Standby.jsx` (ya existía) sigue siendo la forma de llegar a
  `/login`.
- Probado en el navegador (modo mantenimiento ya estaba activo en la
  base compartida en el momento de probar, sin necesidad de togglearlo
  por script): nav solo con el logo, resto de la pantalla sin cambios.
  `npm run build` limpio.

## 2026-12-17 · Fix: mensaje equivocado al intentar loguearse con el modo mantenimiento activo

- **Encontrado revisando el código** a raíz de la pregunta "¿qué le
  aparece a un usuario común si se quiere loguear?" — no a simple
  vista, trazando el orden exacto de ejecución entre dos `showAlert`
  que compiten: la rama de `api.js` para `maintenance: true` (entrada
  de más abajo, mismo día) tanto limpiaba el token como disparaba
  `window.dispatchEvent("auth:logout", ...)` SIEMPRE, incluso para un
  intento de login (donde nunca hubo token ni sesión que cerrar).
  `AlertContext` guarda un solo alert a la vez (sin cola, `setAlert`
  pisa el anterior); `dispatchEvent` es síncrono, así que el alert de
  `AuthListener` (correcto, "estamos preparando...") se mostraba
  primero pero quedaba pisado por el `.catch()` de `Login.jsx` —que
  corre después, en un microtask— mostrando el genérico "Ups! parece
  que los datos ingresados no son válidos" en su lugar, porque el
  `Error` lanzado no tenía `.response` (`Login.jsx` lee
  `error.response?.data?.message`).
- Fix en `front/src/services/api.js`: solo se limpia el token y se
  dispara `"auth:logout"` si YA había un `auth-token` en localStorage
  (pestaña vieja con sesión real que quedó colgada); si no había token
  (alguien tratando de loguearse), se arma el error con `.response`
  igual que cualquier otro error de login, y `Login.jsx` muestra el
  mensaje real sin que nada lo pise.
- No se pudo reproducir en vivo con el modo realmente activado — el
  clasificador de permisos bloqueó tanto promover una cuenta a admin
  como togglear el flag directo por script (correctamente: son
  mutaciones sobre la base compartida real, no algo para hacer desde
  un script de verificación). El fix se verificó leyendo el código
  exacto de `AlertContext.jsx`, `AuthListener.jsx` y `Login.jsx`
  (orden síncrono/microtask) y con `npm run build` limpio — no con una
  repetición end-to-end como el resto de la feature.

## 2026-12-16 · Laboratorio: prototipo de login/registro con Google + verificación de mail

- **Pedido**: "incorporar el inicio de sesión/registro a través de Google
  para que se validen los mails de los usuarios, ya que hoy no hay ninguna
  validación y se pueden crear cuentas con mails falsos" — y "hacer esta
  modificación en el laboratorio para ver cómo funciona". Esta entrada es
  solo la **Fase 1** (prototipo); no se tocó `back/`, ni `Login.jsx` /
  `Register.jsx` / `App.jsx`, ni ninguna variable de entorno de producción.
- Bloque nuevo al final de la pestaña **Prototipos** del lab
  (`GoogleAuthPrototype.jsx` + `googleAuth.css`): 8 pantallas del flujo
  (login, crear cuenta, último paso de país, "revisá tu mail", cuenta sin
  verificar, `/verify-email` en 3 estados, perfil de cuenta Google, cuenta
  vinculada), variantes del botón y vista escritorio/celular.
- Botón de Google en dos modos: simulado (default) y el botón oficial de
  Google Identity Services si hay `VITE_GOOGLE_CLIENT_ID` en `front/.env`
  (decodifica el token solo en el navegador, sin backend).
- Decisiones: se mantiene el registro con contraseña pero con verificación
  de mail por link (Resend); cuentas existentes sin tocar, se vinculan por
  mail si entran con Google.
- Hallazgo: `CountrySelect` depende de una API externa con clave
  (`VITE_API_COUNTRIES`) y rompe la pantalla si falta `front/.env`; el
  prototipo usa `SearchableSelect` con lista fija de países.
- Verificado con el dev server y un navegador automatizado: los 8
  escenarios y el flujo completo (Google → país → perfil) sin errores de
  consola; modo real probado solo con un Client ID falso (carga el script
  y dibuja el botón), **sin probar el popup con una cuenta real**. `npm run
  build` no compila el laboratorio, así que no sirve para validar esto.
- Detalle completo, cómo probar el modo real y el plan de la Fase 2:
  [features/login-google.md](./features/login-google.md).

## 2026-12-16 · Modo mantenimiento (standby de temporada baja)

- **Pedido**: "terminó la temporada completa de F1... queremos poner
  como en un standby la página mientras arreglamos cosas sin que la
  gente vea" — pantalla de "volvemos pronto" para todo visitante,
  bloquear login salvo admin, cerrarle la sesión a quien ya estuviera
  logueado y no sea admin, y cortar las notificaciones push — todo
  togglable por un admin sin deploy. Ver `rules/features/
  modo-mantenimiento.md` para el detalle completo de la investigación
  y el diseño (se hizo con /plan: dos exploraciones de solo-lectura
  sobre auth/roles y notificaciones, un diseño de implementación, y
  revisión línea por línea contra el código real antes de escribir el
  plan final).
- Flag nuevo en Mongo (`Settings`, no env var — togglable desde el
  panel admin sin redeploy), chequeado en `autenticado`, en `login`, y
  en `fcm.services.js` (choke point real del SDK de Firebase — cubre
  los 5 disparadores de notificaciones existentes con 2 ediciones).
  Reusa infraestructura ya existente en vez de inventar: la colección
  `Tokens` (allow-list de sesiones, no JWT puro sin estado) y las salas
  de socket por usuario (`user:${id}`) para el kick en vivo filtrado
  por rol.
- Página nueva `Standby.jsx`, tab nueva `MaintenanceTab.jsx` en el
  dashboard admin, rama de `App.jsx` que reemplaza TODO el árbol de
  rutas (salvo `/login`) por el standby cuando el modo está activo para
  un no-admin — apagando también el banner y `Glossary`, que viven
  fuera de `<Routes>` y seguirían mostrando datos reales si no se
  apagaban explícito.
- Probado end-to-end local (backend + frontend + usuarios de prueba
  admin/guest, borrados al terminar): activar → kick en vivo + login
  bloqueado + notificaciones suprimidas (confirmado con log, nunca
  llega a Firebase) + admin sin ningún cambio de acceso; desactivar →
  todo vuelve a la normalidad. `node --check` en los 9 archivos backend
  tocados, `npm run build` limpio.
- Quedó anotado, fuera de alcance de este cambio: el secreto JWT
  hardcodeado (`'grandpick123'`, no lee `process.env.JWT_SECRET`) y
  `forceLogoutAll` (sigue deslogueando también admins) — ver el detalle
  en `rules/features/modo-mantenimiento.md`.

## 2026-11-20 · Podio de usuarios: nuevas ilustraciones de 2º y 3º

- `assets/podium/pos2.png` y `pos3.png` reemplazadas por una versión con el
  piloto más centrado y más grande. `pos1.png` no cambia. Sin cambios de código.

## 2026-11-19 · Constructores: tramas nuevas de fondo

- `assets/podium/team-pos1.png`, `team-pos2.png` y `team-pos3.png` (podio de
  constructores) reemplazadas por tramas sin el gris oscuro: dorado, plateado
  y bronce de fondo con las ondas tono sobre tono. Sin cambios de código; el
  logo sigue sobre su placa blanca.

## 2026-11-19 · Podio de usuarios: ilustraciones nuevas

- `assets/podium/pos1.png`, `pos2.png` y `pos3.png` (Ranking global, por GP y
  Home) reemplazadas por versiones cuadradas con el fondo dorado / plateado /
  bronce y las ondas de pista tono sobre tono. Sin cambios de código.

## 2026-11-18 · Podio de pilotos: foto anclada arriba

- `.user-podium__item--photo .user-podium__bg` pasa de `object-position:
  center 22%` a `center 0%`: la foto del piloto se ve desde arriba y no se
  recorta la cabeza.

## 2026-11-17 · Constructores: logo sobre placa blanca

- El logo grande del podio de constructores se perdía sobre la trama gris.
  Ahora va sobre una placa blanca redondeada (`.user-podium__bg-logo`, mismo
  radio y color que el tag de país) y `Standings.jsx` pasa `isologo` primero
  (`bgLogo: t.isologo || t.logo`), el que ya se ve bien sobre blanco en el footer.

## 2026-11-17 · Laboratorio: fix de ancho en la sección "Home" + reorden propuesto

- **Pedido**: "queda muy rara la sección de pilotos, circuitos y
  escuderías, es como que los 3 respetan el ancho del podio de abajo,
  dar un diseño distinto que vaya acorde lo que queremos mostrar" — la
  entrada de más abajo (mismo día) envolvía TODA la sección "Home" en un
  único `.hpv-page { max-width: 1100px }`, así que el bloque de fotos
  (full-bleed en Home.jsx real, sin `.container`) quedó encogido al
  mismo ancho que el podio/tabla (que SÍ usan `.container` en el real).
- Fix: `.hpv-page` deja de limitar ancho, solo apila los bloques
  verticalmente — cada uno maneja su propio ancho igual que en
  producción: banner y cards de fotos quedan full-bleed (sin wrapper);
  "¿Cómo funciona?" y Ranking se envuelven en `.container` (la clase
  real de Bootstrap, ya cargada en el laboratorio), consistente con cómo
  Home.jsx real contiene esos dos bloques.
- **De paso, pedido también**: "si deseas podés manejar el orden de las
  secciones como mejor consideres para que un usuario pueda ver toda la
  home" — se reordena (propuesta, no decidido): el orden real es banner
  → instalar app → cómo funciona → fotos → ranking → sos nuevo; acá pasa
  a banner → cómo funciona → ranking → fotos → instalar app → sos
  nuevo — el contenido sustancioso primero, los CTAs secundarios
  (instalar app, "¿sos nuevo?") al final, después de que el usuario ya
  vio de qué se trata el sitio.
- Probado en el navegador: fotos ahora ocupan todo el ancho (igual que
  el banner), cómo-funciona/ranking quedan contenidos como antes. `npm
  run build` limpio, grep de prefijos del laboratorio vacío en
  `front/dist`.

## 2026-11-17 · Laboratorio: nueva sección "Home" que arma la página completa + cards de fotos resueltas

- **Pedido**: "avancemos con la siguiente, pero no armemos todo tan
  separado, podemos hacer una home en una sección nueva del laboratorio
  para verla completa y armada de a poco" — en vez de ir sumando bloques
  sueltos a "Prototipos" (donde habían quedado el de "¿Cómo funciona?" y
  el de Ranking, entradas de más abajo), se crea una sección nueva en el
  laboratorio ("Home", `lab/sections/HomeSection.jsx`, registrada en
  `Lab.jsx`) que arma la página de Home REAL completa, de punta a punta,
  mezclando los bloques ya resueltos (vidrio oscuro) con los que todavía
  no (se muestran con su estilo real actual — `home.css`, sin tocar — y
  una etiqueta "PENDIENTE" con borde punteado, para que se note el
  contraste en el mismo scroll). Los bloques "¿Cómo funciona?" y Ranking
  se mudan de "Prototipos" a esta sección nueva (ya no están duplicados).
- **De paso, se resuelve el bloque que faltaba**: las 3 cards de fotos
  (Pilotos/Circuitos/Escuderías) — nuevo `PhotoCardsPrototype.jsx` +
  `photoCards.css` (prefijo `hpc-`). A diferencia de los bloques
  anteriores, acá el problema no era el color (ya eran foto + overlay
  oscuro, mismo recurso que el banner) sino el MARCO: los 3 tiles iban
  pegados uno al lado del otro, sin esquinas redondeadas ni separación.
  Mismo contenido/estructura interna (título arriba con degradé,
  subtítulo centrado, CTA abajo) y mismas fotos reales
  (`getImageUrl("pilotos.webp"...)`, etc.) — solo se suma el marco que
  le faltaba: radio 14px, borde sutil, separación entre las 3.
- **Bug encontrado armando el CSS del marco nuevo**: al portar las
  reglas responsive del `.info-card` real (desktop reposiciona título/
  subtítulo/CTA con `position`/`inset` independientes), se agregó
  `right: auto; bottom: auto` junto a `inset: 0` en el CTA — pero
  `inset:0` YA pisa el `right`/`bottom` de la regla base; sumarle
  `auto` encima anulaba el propio `inset:0` (quedaba un box chico
  pegado arriba a la izquierda en vez de ocupar toda la card). Fix:
  sacar esas dos líneas de más. También faltaba resetear
  `justify-content` a `flex-start` en el content wrapper a partir de
  tablet (quedaba en `flex-end`, heredado de mobile, y el título caía
  al fondo en vez de quedar arriba). Encontrado inspeccionando
  `getBoundingClientRect()` de cada pieza, no a simple vista.
- Probado en el navegador: título arriba, subtítulo centrado, CTA abajo
  centrado — posiciones confirmadas con `getBoundingClientRect()` antes
  y después del fix. `npm run build` limpio, `grep "hpc-\|hpv-\|hiw-\|rkp-"
  front/dist` vacío.

## 2026-11-17 · Laboratorio: Home, "¿Cómo funciona?" sin el corte a blanco

- **Pedido**: "cómo rediseñarías la home, teniendo en cuenta el banner y
  el tema de la tabla" — se relevaron los 6 bloques reales de
  `Home.jsx`: banner (ya nuevo) → barra roja "Instalar App" (sólida,
  intencional, no se toca) → "¿Cómo funciona?" (texto oscuro que corta
  de golpe a un bloque BLANCO LISO con 3 íconos) → 3 cards de fotos
  (Pilotos/Circuitos/Escuderías) → sección de ranking (mismo podio/tabla
  viejo) → "¿Sos nuevo?" (otro bloque blanco liso). El usuario señaló
  que las 3 cards de fotos TAMBIÉN tienen un problema que se había
  pasado por alto: no tienen el marco redondeado + borde que sí tiene
  todo lo demás nuevo (GpHeroBanner, cards de predicción, podio de
  Ranking) — hoy son 3 tiles de foto pegados uno al lado del otro, sin
  esquinas ni separación entre sí. Queda anotado para una pasada aparte.
- **Se arranca por "¿Cómo funciona?"** (pedido explícito). Nuevo
  prototipo (`lab/sections/HowItWorksPrototype.jsx` + `howItWorks.css`,
  prefijo `hiw-`, mismo copy/íconos reales de `Home.jsx`): las dos
  mitades (texto + íconos) comparten ahora el mismo fondo oscuro
  (`--color-body`, el mismo tono de todo el sitio) en vez de cortar a
  blanco — un divisor vertical sutil las separa en desktop en vez del
  límite de color. Los 3 círculos de ícono pasan de relleno sólido a
  chip de vidrio (mismo recurso que el resto del sitio nuevo) con el
  ícono en `--color-login` (celeste) en vez de blanco plano.
- La sección de ranking de Home comparte exactamente el mismo
  `UserPodium`/`.ranking-table` que `Ranking.jsx` — cuando se apruebe
  `RankingPrototype.jsx` (entradas de más abajo), aplica directo acá
  también, sin trabajo extra.
- Probado en el navegador: un solo panel oscuro continuo, sin corte,
  divisor visible en desktop. `npm run build` limpio, `grep hiw-
  front/dist` vacío.

## 2026-11-16 · Constructores: tramas por puesto de fondo

- `UserPodium`: el podio de constructores usa de fondo las tramas
  `assets/podium/team-pos1.png` (dorada), `team-pos2.png` (plateada) y
  `team-pos3.png` (bronce), con el logo de la escudería grande encima
  (`bgLogo`). Se elimina la variante `accentColor` (fondo del color de la
  escudería). Pilotos y usuarios no cambian.

## 2026-11-16 · Laboratorio: se saca el velo del podio de Ranking (ronda 3)

- **Pedido**: "ajustar un poco más, no poner efectos a las imágenes
  porque se pierden" — el velo oscuro + `filter: saturate/brightness`
  que la ronda 1 le había puesto a las ilustraciones del podio (pensado
  para "entonarlas" con el resto, ver entrada de más abajo) las
  deslavaba de más.
- Se sacan los dos por completo: `.rkp-podium__bg` ya no tiene `filter`,
  y el `<div className="rkp-podium__veil">` se borra del JSX y del CSS
  — la ilustración queda tal cual es, a pleno color, igual que en
  `UserPodium.jsx` real (que tampoco le pone nada encima). El número de
  puesto, sin el velo detrás, suma una sombra de texto más marcada para
  seguir siendo legible sobre cualquier zona de la foto; la bandera y la
  franja inferior ya tenían su propio fondo/blur (no dependían del
  velo), sin cambios ahí.
- El resto de los ajustes de la ronda 2 (header/fila actual celeste,
  lavado de color en los primeros 3 puestos de la tabla) se mantienen
  sin cambios — esto es puntual a las imágenes del podio.
- Probado en el navegador: ilustraciones de oro/plata/bronce a pleno
  color, igual que en la captura original de producción. `npm run build`
  limpio, `grep rkp- front/dist` vacío.

## 2026-11-16 · Laboratorio: ajuste de tonos en el podio/tabla de Ranking (ronda 2)

- **Pedido**: "puede ser que sea todo demasiado azul, podemos jugar un
  poco con tonos en blanco o celeste... que no quede un fondo pleno
  transparente" — sobre el prototipo de la entrada de más abajo (mismo
  día). La página del laboratorio ya es oscura/azulada de base
  (`--color-dark-blue`) y el vidrio encima era siempre blanco a baja
  opacidad sobre esa misma base — todo terminaba leyendo como el mismo
  azul en distintas intensidades, sin ningún otro tono que corte.
- Ajustes en `rankingPodium.css` (sin tocar la estructura/JSX): vidrio
  más blanco/claro (más opacidad, no más azul); texto del header de la
  tabla y la fila del usuario actual pasan a `--color-login` (#7AB3DE,
  celeste ya usado en el sitio para "vos"/circuito, no un color nuevo
  inventado); el velo del podio ya no es un tono oscuro parejo — arranca
  celeste arriba (mismo criterio que el degradé del `body`) y recién a
  mitad de card se oscurece para legibilidad; los primeros 3 puestos de
  la tabla suman un lavado de color sutil (`color-mix` con su propio
  dorado/plata/bronce) además de la barra de acento, para no depender
  solo del azul para distinguirse.
- Probado en el navegador: dorado/bronce visibles en las filas 1 y 3,
  header y fila "actual" con tinte celeste, cards del podio con el
  arranque celeste arriba. `npm run build` limpio, `grep rkp-
  front/dist` vacío.

## 2026-11-16 · Laboratorio: podio + tabla de Ranking con el vidrio oscuro nuevo

- **Pedido**: "cómo podríamos adaptar el diseño de tabla + podio para que
  vaya acorde a este estilo más moderno" (banner + cards de predicción,
  vidrio oscuro con blur) + "necesito empezar a pensar diferentes
  elementos de la web que quedan muy diferentes a estos nuevos cambios" —
  confirmado que el laboratorio es justo para esto, antes de tocar
  producción.
- Nuevo prototipo (`lab/sections/RankingPrototype.jsx` +
  `rankingPodium.css`, prefijo `rkp-`). Dos cambios sobre el diseño real
  (`UserPodium.jsx` + tabla de `Ranking.jsx`):
  1. Podio: reusa las MISMAS ilustraciones reales
     (`assets/podium/pos{1,2,3}.png`, no se inventan nuevas — conservan
     la identidad del podio) con un velo oscuro encima (mismo recurso que
     `gp-hero-banner__overlay` sobre la foto del circuito) en vez del
     fondo brillante a pleno de hoy.
  2. Tabla: filas blancas opacas + header celeste sólido pasan a vidrio
     (mismo lenguaje que `.pcp-card` del prototipo de predicciones); el
     highlight de los primeros 3 puestos deja de pintar la fila ENTERA de
     amarillo/gris/naranja y pasa a una barra de acento angosta a la
     izquierda (mismo lenguaje que el color de escudería en las cards de
     predicción).
  - Mismos datos que la captura real de producción (Hernan Betoled 33pts,
    Julieta Arias 27, etc., incluyendo la fila "Leandro Vedia" marcada
    como usuario actual) para comparar directo contra la versión en vivo,
    no un caso inventado.
  - Confetti/brillo del podio real (`podium.css`, ya construidos y
    probados) no se incluyen en esta pasada a propósito, para enfocar la
    evaluación en el cambio de fondo/estructura.
- Probado en el navegador (`npm run build` limpio, `grep rkp- front/dist`
  vacío — cero impacto en producción).

## 2026-11-13 · Podios de Standings con el diseño de UserPodium

- `pages/Standings.jsx` (pilotos y constructores) pasa de `Podium` a
  `UserPodium`, generalizado con props opcionales por entry: `bg` (foto de
  fondo con encuadre alto + degradé), `logo` (isologo de escudería en el
  footer en vez de la foto de perfil), `accentColor` + `bgLogo` (fondo del
  color de la escudería con su logo grande, para constructores). Home y
  Ranking no cambian (sin esas props).
- Pilotos: foto del piloto de fondo · puesto izquierda · país derecha · footer
  isologo · nombre · puntos. Constructores: igual, sin tag de país.
- Back: `GET /api/standings/drivers` suma `team.isologo`
  (`drivers.services.js`).
- Confeti y brillo extraídos a `components/podiumAnimations.js`
  (`CONFETTI_BY_RANK`, `SHINE_DELAY_BY_RANK`), compartidos con `Podium`.
- `Podium.jsx` ya no se usa en pantallas (el Lab muestra `UserPodium`); se
  conserva el archivo, y las reglas de confeti/brillo siguen en `podium.css`.

## 2026-11-09 · Fix (corrección): la franja debajo del banner seguía viéndose

- El fix anterior (entrada de más abajo, mismo día) le puso fondo oscuro
  al hueco que el `flex: 1` de `.main-content` estira en páginas cortas
  con este banner — tapaba el celeste del `body`, pero el usuario mandó
  captura (con el inspector de Chrome marcando el elemento,
  `.main-content.hero-banner-content`, 1368×37.2px) mostrando que seguía
  viéndose una línea: dos oscuros distintos (el azul del relleno vs. el
  gris del footer, `--color-footer: #272727`) todavía se notan como
  borde entre sí, no es lo mismo que "sin hueco".
- Fix real: en vez de buscar qué color le pondría para que no se note
  contra NINGUNO de sus vecinos (depende del alto de cada viewport, nada
  garantiza que combine), se le saca el `flex-grow` a esta clase nomás
  (`flex-grow: 0`, reemplaza el `background` del intento anterior) — así
  el hueco no existe, en vez de taparlo. El resto del sitio sigue usando
  `flex: 1` en `.main-content` para el efecto sticky-footer de siempre;
  esta clase es la única que lo pierde (Home/Predicciones). Consecuencia
  aceptada: en páginas cortas con este banner, el footer ya no queda
  pegado abajo de la ventana, sube justo después del contenido real.
- Probado en el navegador (local, viewports de 1000px y 390px de alto):
  `getBoundingClientRect()` del elemento da `height: 0` ahora en
  Predicciones en pre-ventana — hero termina y arranca el footer, sin
  nada en el medio. Confirmado también que Home (que sí tiene contenido
  de sobra) no cambia: su alto natural ya supera el viewport, así que
  nunca dependió del flex-grow para nada visible.

## 2026-11-09 · Fix: franja celeste debajo del banner (desktop) + banner con más calidad de imagen

- **Reportado** (con captura): en desktop, debajo del banner de
  Predicciones (en pre-ventana, sin cards) se veía una franja horizontal
  celeste antes del footer; en mobile no pasaba.
- Causa: `.main-content` es `flex: 1` (de siempre, empuja el footer abajo
  en páginas cortas) y no pinta fondo propio. Cuando el contenido de abajo
  es chico (pre-ventana, sin cards), el flex-grow lo estira para llenar el
  alto de la ventana — ese hueco dejaba ver el `radial-gradient` celeste
  del `body` (pensado para asomar en los márgenes normales del sitio, no
  como franja plana pegada a un banner full-bleed). Se nota más en
  desktop porque sobra más alto de viewport para estirar; en mobile el
  contenido ya llena casi todo, así que el flex-grow no tiene casi nada
  que estirar.
- Fix: `.main-content.hero-banner-content` (globals.css) suma
  `background: var(--color-dark-blue)` — mismo azul oscuro del degradé de
  fallback del banner — para que el estirón del flex quede invisible en
  vez de mostrar el celeste del body. Solo afecta Home/Predicciones (las
  únicas páginas con esta clase). Probado en el navegador con viewports de
  distinto alto (900px y 1400px) y en mobile (390px) — franja
  desaparecida en los tres casos.
- **De paso, pedido aparte**: "la calidad de la imagen del banner se
  redujo... en el laboratorio se veía de mejor calidad". El laboratorio
  mostraba el mock con `<img>` directo (sin pasar por Cloudinary); en
  producción, el banner es full-bleed (puede ocupar todo el ancho de un
  monitor grande) y el `q_auto` de siempre (nivel "good") más un ancho
  fijo de 1600px se notaban de más en una foto protagonista. `getImageUrl`
  (`cloudinary.js`) suma un 4° parámetro opcional `quality` (default
  `"auto"`, sin cambios para el resto de usos del sitio); `GpHeroBanner.jsx`
  pasa `"auto:best"` + ancho según `isMobile` (2200px desktop / 900px
  mobile, en vez de 1600px fijo para todas las pantallas — en mobile ese
  ancho de más no se nota y sale más liviano pedir menos). Comparado con
  `curl` contra la imagen real de Las Vegas: 280KB (antes, 1600px
  q_auto) → 676KB (ahora, 2200px q_auto:best) en desktop, pero apenas
  227KB en mobile (900px q_auto:best) — más liviano que antes ahí.

## 2026-11-09 · Fix: cartel de pre-ventana de predicciones sube al banner, sin contador

- **Reportado en producción** (con captura): el cartel "Las predicciones
  se habilitarán en..." aparecía en una caja aparte, por debajo del
  banner nuevo — "todos los mensajes deberían aparecer junto al título".
  Pedido también: para esta alerta puntual no hace falta un temporizador
  en vivo, mejor un cartel fijo ("se habilitarán 24 hs antes") aclarando
  que además se manda una notificación push a quien tenga la app.
- `computeRaceState()` (`front/src/utils/helpers.js`) abre la ventana
  siempre exactamente 24hs antes de `date_race` — dato fijo, no hace
  falta contarlo en vivo para comunicarlo. La notificación "🔮
  Predicciones habilitadas" ya existe de verdad
  (`back/services/pushAutomation.services.js`, se dispara sola a las
  24hs) — el texto nuevo no promete algo sin implementar.
- `GpHeroBanner.jsx` (`variant="predictions"`): cuando `status.isPreWindow`,
  en vez del countdown + `.prediction-status-banner` de siempre, se
  muestra `.gp-hero-banner__prewindow` — texto fijo con el nombre de la
  sesión (clasificación/sprint/carrera, `SESSION_LABEL`) + el aviso de
  la notificación. Mismo lenguaje visual vidrio que el resto del banner.
- `Predictions.jsx`: se sacó el `<section>` con el cartel visible + el
  `CountdownToOpen` que lo alimentaba. `CountdownToOpen` sigue montado,
  ahora oculto (`display:none`, mismo patrón que ya tenía
  `CountdownToRace` en este archivo) — se conserva SOLO por su efecto
  secundario `onOpen` (flippea `canPredict`/`isPreWindow` en el momento
  exacto en que se cumplen las 24hs, sin esperar un refetch ni un evento
  de socket); su render visual ya no hace falta, lo reemplazó el cartel
  del banner.
- `predictions.css`: se borró `.prewindow-countdown` (quedó sin uso, era
  solo el wrapper del contador visible que se sacó).
- Probado localmente (dev server del front apuntado al backend local vía
  `.env.local` temporal, no commiteado; usuario de prueba descartable):
  con una carrera en pre-ventana (GP de Las Vegas, clasificación a más de
  24hs), el cartel nuevo aparece debajo del título dentro del banner, sin
  ninguna caja aparte más abajo; `npm run build` limpio.

## 2026-11-08 · Laboratorio: el arrastre de las cards de predicción pasa a Framer Motion

- **Pedido**: "se traba mucho al arrastrar, no podríamos utilizar framer
  motion?" — la primera versión (misma entrada de más abajo) calculaba la
  posición a mano en cada evento `pointermove` (`setState` de React, para
  las 10 filas a la vez, en cada pixel de movimiento) — se nota. Framer
  Motion ya estaba instalada en el proyecto (`Reveal.jsx` la usa para las
  animaciones de scroll), así que no hizo falta sumar una dependencia
  nueva — se reemplazó todo el cálculo manual (`dragSlot`/`dragY`/
  `onHandlePointerDown/Move/Up`, el `transform: translateY()` a mano) por
  `Reorder.Group`/`Reorder.Item`, hechos justo para listas arrastrables:
  el seguimiento del puntero y la animación de las filas vecinas corren
  por el motor de animación de la librería, no por el ciclo de render de
  React. `dragListener={false}` + `useDragControls()` restringe el
  arrastre a la manija (si no, tocar el selector también arrastraría la
  fila entera).
- **Bug encontrado en el camino**: el fix de z-index del picker abierto
  (ver entrada anterior) dejó de funcionar al cambiar a `Reorder.Item` —
  investigado: `Reorder.Item` pone su PROPIO `z-index` inline por fila
  (`"z-index: unset"`, confirmado inspeccionando el DOM, para manejar el
  apilado durante el drag), y un estilo inline le gana a cualquier clase
  sin importar la especificidad. Fix: `!important` en
  `.pcp-card.is-picker-open` — acá no es "por las dudas", es necesario
  para ganarle al inline style de la librería.
- Probado en el navegador: abrir el picker (el panel vuelve a flotar
  correcto, sin quedar tapado) y arrastrar una fila a otra posición
  (confirmado con `agent-browser drag`: mismo comportamiento funcional
  que antes — las filas intermedias se reacomodan solas).

## 2026-11-08 · Laboratorio: rediseño de las cards de predicción (vidrio + arrastrar para reordenar)

- **Pedido**: "si tuvieras que rediseñar los selects para que queden bien
  con el diseño del banner y la transparencia, cómo lo harías? se puede
  agregar algún diseño nuevo para probar que sea UX/UI y quede más
  moderno, que se pueda mover los pilotos de posición arrastrando?".
- Nuevo prototipo (`lab/sections/PredictionCardsPrototype.jsx` +
  `predictionCards.css`, prefijo `pcp-`), 100% mock (pilotos/colores de
  escudería inventados, no pega contra el backend). Dos piezas:
  1. **Cards tipo vidrio** (`blur` + fondo semitransparente + borde
     sutil) en vez del card blanco opaco actual — mismo lenguaje visual
     que `GpHeroBanner`.
  2. **Picker de piloto construido desde cero**, no una versión pintada
     del `react-select` real: su menú se abre vía portal a
     `document.body` (`SearchableSelect.jsx`, `menuPortalTarget`), fuera
     del DOM del card — un override global de `.react-select__menu`
     hubiera chocado con los otros mocks de esta misma página del
     laboratorio que también usan `SearchableSelect` (el bloque de
     predict-below, más arriba). El picker propio tiene su panel
     `position:absolute` DENTRO del card (sin portal), con buscador
     (filtra por nombre o escudería) y badge "Ya elegido" en los pilotos
     que ya ocupan otra posición.
  3. **Arrastrar para reordenar**: cada fila tiene una manija (ícono de
     puntos); arrastrándola verticalmente, la fila "salta" de posición y
     las demás se corren con una animación suave (transform + transition,
     mismo patrón de pointer events — `setPointerCapture`/
     `touch-action:none` — que ya usa el drawer de horarios de
     `GpHeroBanner`, no una librería nueva). El selector sigue sirviendo
     para ELEGIR qué piloto va en cada posición; si elegís uno que ya
     estaba en otro lugar, las dos posiciones se intercambian en vez de
     duplicarse.
- **Bug encontrado y arreglado en el camino**: el panel del picker
  quedaba tapado DETRÁS de las cards siguientes al abrirlo — mismo tipo
  de bug de stacking que el del clima del banner (ver entrada del
  2026-11-07): `.pcp-card` tiene `position`+`z-index` propio, así que
  crea su propio contexto de apilado y el z-index alto del panel queda
  atrapado adentro, sin poder ganarle a una card HERMANA (mismo z-index
  base, pero más abajo en el DOM). Fix: cuando el picker de una fila está
  abierto, la fila ENTERA sube de z-index (no solo el panel) — mismo
  criterio de solución que la vez anterior.
- Probado en el navegador: abrir/cerrar el picker, buscar y elegir un
  piloto nuevo (reemplaza al que estaba), elegir uno ya usado (intercambia
  posiciones), y arrastrar una fila a otra posición (confirmado con
  `agent-browser drag`: las filas intermedias se reacomodan solas).

## 2026-11-08 · Fix: en mobile quedaba un hueco entre el nav y el loader

- **Pedido**: "en mobile queda un pedacito libre que se ve la imagen de
  atrás" — el `top:60px` del ajuste anterior era una aproximación; medido
  en el navegador, el `<nav>` real mide **56px en mobile** (`navbar-
  expand-lg` colapsado) y **60.375px en desktop** (≥992px, breakpoint
  `lg` de Bootstrap, nav expandido) — dos alturas reales, no una. Con
  60px fijo, en mobile sobraban ~4px sin tapar, dejando ver la foto del
  banner detrás.
- Causa de fondo (por qué hacía falta ser exacto, no "más o menos"): el
  `<nav>` en sí es **transparente** (`background: rgba(0,0,0,0)` — el
  oscuro que se ve es el fondo de `.app-wrapper`/body detrás, no un color
  propio del nav), así que su z-index más alto (1020 vs 1000 del loader)
  no alcanza para disimular un top corto — si el loader no llega
  exactamente hasta el borde real del nav, el hueco deja ver lo de atrás.
- Fix: `top`/`height` por breakpoint (`@media (min-width: 992px)`) con
  los valores medidos exactos, en vez de un número aproximado único.
- Verificado en el navegador en mobile (390px) y desktop (1400px): el
  gradiente del loader llega justo al borde del nav en los dos casos, sin
  hueco.

## 2026-11-08 · Ajuste: el loader debe tapar todo menos el nav (corrige el fix anterior)

- **Pedido**: "el loader debe tapar la pantalla completa menos el nav
  principal" — el fix anterior (`top:660px`, debajo del banner entero)
  dejaba ver el banner COMPLETO con sus datos reales y, debajo, un loader
  chico flotando en un hueco — un corte raro, "a medio cargar" en vez de
  una sola pantalla de carga limpia.
- Corregido: `.main-content.hero-banner-content .loader-car-overlay` pasa
  de `top:660px` a `top:60px` (justo debajo del nav, no del banner) — el
  loader vuelve a tapar TODO lo de abajo del nav, banner incluido, aunque
  ya tenga datos listos. `.navbar` (Bootstrap, `sticky-top`) ya tiene
  z-index más alto que el overlay, así que un valor aproximado alcanza
  sin que se note el corte (el nav siempre pinta encima).
- Esto significa que el "Causa 1" del fix anterior (evitar que el loader
  tape el banner) ya no aplica — el criterio correcto, aclarado por el
  pedido de esta vuelta, es el opuesto: SÍ taparlo, todo junto, hasta que
  la página esté lista. El fix de "Causa 2" (flash de "no hay carreras",
  `raceChecked`) sigue vigente sin cambios.
- Verificado en el navegador (mismo flujo: login real, click en nav a
  Predicciones): el loader ahora cubre todo el ancho/alto debajo del nav,
  sin banner ni hueco visible mientras carga; después de cargar, el banner
  y la página se ven normal, sin regresión.

## 2026-11-08 · Fix: el loader global tapaba el banner en Predicciones (producción)

- **Pedido**: "cuando paso a la pantalla de predicción por un momento
  aparece esto así" (screenshot: topbar con datos reales, pero el título/
  countdown/estado del banner vacíos, tapados por el loader global de
  autito — `LoaderCar`). Después: "veo que al presionar rápido logré
  agarrar lo que aparece antes de aparecer el loader" (screenshot: el
  mensaje "No hay próximas carreras para predecir en este momento" un
  instante antes del loader).
- **Causa 1 (loader tapando el banner)**: `.loader-car-overlay` tiene
  `position:fixed; top:110px` — calculado para la barra corta de
  `NextRaceCTA` (nav + barra ≈ 110px). Con `GpHeroBanner` (600px) en vez
  de esa barra en Home/Predicciones, `<main>` arranca ≈660px más abajo,
  pero el loader (dentro de `<main>`, pero `position:fixed` respecto al
  viewport) seguía anclado a 110px — tapando buena parte del banner, que
  ya tenía sus propios datos listos (no es lo que estaba cargando). Fix:
  `.main-content.hero-banner-content .loader-car-overlay` (misma clase
  que ya diferenciaba el margen) con `top:660px`.
- **Causa 2 (flash de "no hay carreras")**: `race` arranca en `null` como
  valor inicial de `useState`, y `showLoader()` recién pone `loading=true`
  en un `useEffect` — que corre DESPUÉS del primer render. En ese primer
  frame, `race` sigue siendo `null` (su valor inicial, no "se confirmó que
  no hay carrera") y `loading` todavía es `false`, así que el mensaje de
  "No hay próximas carreras..." se ve un instante antes de que el loader
  tape todo. Fix: nuevo estado `raceChecked` (false hasta que `fetchRace()`
  resuelve por primera vez, haya o no carrera) — el mensaje ahora depende
  de `raceChecked && race === null` en vez de solo `race === null`.
- Verificado con polling cada 50ms sobre la navegación real (Home →
  Predicciones, como navega un usuario real): ni el loader tapa el banner
  ni aparece el mensaje de "no hay carreras" en ningún frame muestreado.
  Una pantalla "Iniciando..." aparte (antes de resolver el login, en TODAS
  las rutas) no se toca — no es específica de este cambio, confirmado que
  se comporta igual en Home.

## 2026-11-08 · Banner con foto también en Predicciones (producción)

- **Pedido**: "apliquemos los cambios de la pantalla de predicciones a
  producción con los cambios aprobados" — el diseño ya estaba validado en
  el laboratorio (`GpHeroPrototype.jsx`, `variant="predictions"`, rondas de
  feedback anteriores: dedupe de info repetida con el topbar, espacio
  entre banner y selects). Primera vez que se toca `App.jsx`/`Predictions.jsx`
  en esta sesión (hasta ahora todo lo de clima/tormenta había sido solo
  laboratorio).
- `GpHeroBanner` suma `variant` (`"home"` default | `"predictions"`) y
  `userId`. Topbar/foto/horarios sin cambios en las dos variantes; el
  contenido de predicciones es título + countdown "tiempo restante para
  predecir" + `.prediction-status-banner` real (saved/missing, según si el
  usuario ya predijo esta carrera — `predictionsServices.findPredictionByUserAndRace`).
  Se arma como componente autónomo (se fetchea su propia carrera vía
  `useNextRace`, no la recibe de Predictions.jsx) para no tocar la lógica
  ya probada de la página — mismo criterio que ya usa `NextRaceCTA`/Home.
- `useNextRace.js` se separa en `useRaceCountdown(race)` (el countdown/
  `computeRaceState` puro) + `useNextRace()` (fetch + `useRaceCountdown`
  por dentro) — refactor sin cambios de comportamiento, deja la puerta
  abierta a reusar el countdown sobre una carrera ya obtenida.
- `App.jsx`: el banner se monta también en `/predictions` (antes solo en
  Home), con el mismo `userId` que ya resuelve el auth. `.main-content`
  pasa de `.home-content` a `.hero-banner-content` (renombrada, ya no es
  solo de Home) para sacar el margen superior en cualquier página que
  arranque con este banner.
- `Predictions.jsx` pierde su `<header>` (todo lo cubre el banner de
  arriba ahora) y queda con: pre-ventana (`CountdownToOpen`, sin cambios),
  la franja de transición `.gp-hero-banner__predict-below` (mismo CSS que
  ya había probado el laboratorio, portada a `predictions.css`)
  envolviendo las cards de predicción, y el mensaje de "predicciones
  cerradas" (se reordenó para quedar después de las cards, igual que
  antes — no un cambio de diseño nuevo). `CountdownToRace` se deja
  montado pero oculto (`display:none`) solo por su efecto secundario
  (cierra las predicciones cuando arranca la carrera, sin depender de un
  evento de socket) — reusar el componente tal cual en vez de reimplementar
  esa lógica a mano. Limpieza de lo que quedó muerto: el fetch de país
  (`getCountry`) que ya no se mostraba en ningún lado, y 3 clases CSS sin
  uso (`.qualy-label`, `.predictions-countdown`, `.prediction-status-container`).
- Probado en el navegador con un usuario de prueba real (registro + login +
  predicción vía API, dev local): countdown tickeando, banner de estado
  cambiando de "falta predecir" a "ya guardada" tras enviar, formulario
  precargado con la predicción real, desplegable de horarios funcionando
  (con clasificación/carrera, no solo prácticas), mobile sin desbordes.
  Home sin cambios de comportamiento.
- `npm run build` limpio. Commit en `leandro` → push → merge a `main` →
  push a `main` (dispara deploy Vercel/Railway) → vuelta a `leandro`.

## 2026-11-07 · Laboratorio: fix de stacking — el clima tapaba el título

- **Pedido** (3 screenshots): en nublado y noche calurosa "las letras
  quedan como por detrás del efecto"; en sol, el resplandor "arruina la
  foto de fondo con ese flash raro".
- **Causa real (bug de stacking, no de diseño)**: `.gp-hero-proto__content`
  (donde vive el título) tenía `position: relative` pero SIN `z-index`
  propio — queda en el nivel "auto" del orden de apilado de CSS, que
  pinta ANTES (más atrás) que `.gp-hero-proto__weather` (`z-index: 1`
  explícito), sin importar que `.content` esté después en el DOM: un
  z-index explícito, aunque sea bajo, siempre gana contra "auto". Con
  lluvia/relámpagos no se notaba (gotas finas, flash breve), pero los
  tintes de pantalla completa de nublado/noche y el resplandor de sol
  quedaban pintados ENCIMA del título, no detrás. Fix: `z-index: 2` en
  `.gp-hero-proto__content` — clima(1) < contenido(2) < topbar(3), el
  texto siempre queda adelante.
- Aparte, en sol: el resplandor no tenía `mix-blend-mode`, así que
  pintaba un disco casi opaco (opacidad .9 en el centro) literalmente
  encima de la foto en vez de iluminarla — de ahí el "flash raro".
  Cambiado a `mix-blend-mode: screen` (como "sumar luz", mismo criterio
  que el flash de los relámpagos) + más blur y menos opacidad en el
  centro, para que difumine en vez de tener un borde duro.

## 2026-11-07 · Laboratorio: últimos 3 efectos de clima — nublado, sol, noche calurosa

- **Pedido**: "pasemos a los demás efectos de clima" — cierra la lista
  original (lluvia, tormenta, sol, nublado, noche calurosa). `gp.weather`
  suma `"cloudy"`, `"sun"` y `"night"`.
- Decisión de diseño clave: a diferencia de la lluvia/relámpagos (algo que
  viaja en una dirección y se reinicia de golpe, donde hay que disimular
  el corte con la "tiling trick" o con capas/timing independiente), estos
  tres efectos no se trasladan — oscilan entre dos valores con
  `animation-direction: alternate`. Al no haber nunca un salto brusco (la
  animación siempre frena, revierte y vuelve sobre sus propios pasos), no
  existe el instante de reinicio que hubo que resolver con la lluvia. Cada
  elemento igual tiene su propio timing al azar (misma lección: nada de
  capas compartidas).
- **Nublado**: tinte grisáceo plano (`mix-blend-mode: multiply`) + 5
  sombras de nubes grandes y difusas (radial-gradient + blur, cada una
  con su propio tamaño/posición/duración) meciéndose lento de lado a
  lado. Demo con la foto de Brasil (ya nublada, mismo criterio que
  lluvia/tormenta).
- **Sol**: tinte cálido (`soft-light`) + un resplandor radial en la
  esquina que "respira" (escala/opacidad oscilando 5.5s). Demo con la
  foto de Australia (antes solo se usaba como fallback por defecto, ahora
  también como demo propio con clima).
- **Noche calurosa**: tinte oscuro azul/violeta (`multiply`) + 45
  estrellas titilando (cada una con su propio ritmo de parpadeo, 1.6-4.4s)
  + un resplandor cálido subiendo desde el piso (`heat-haze`, simulando
  calor nocturno de desierto). Demo con la foto de Qatar (carrera
  nocturna real, encaja temáticamente).
- Un bug atrapado antes de mostrarlo: el primer intento del demo de "sol"
  pasaba un `gp` parcial (solo `round`/`isInProgress`/`weather`) sin
  spread de los datos base — la foto/bandera/país/título quedaban
  `undefined` y el banner se veía vacío. Corregido pasando el objeto GP
  completo.

## 2026-11-07 · Laboratorio: segundo efecto de clima — tormenta (lluvia + relámpagos)

- **Pedido**: "ahora se ve mucho mejor, probemos una tormenta" (segundo
  clima de los pedidos originalmente — lluvia, tormenta, sol, nublado,
  noche calurosa). `gp.weather` suma `"storm"`.
- Reusa toda la lluvia ya construida (`buildRainDrops` suma un parámetro
  `intense`): mucha más densa (320 vs 100 gotas — ajustado tras feedback
  "agregar muchas más gotas") y con más deriva horizontal (viento, hasta
  100px vs 60px) para una tormenta en vez de lluvia tranquila.
- Relámpagos nuevos (`gp-hero-proto__lightning`): 2 capas de flash
  independientes (`buildLightningLayers`) con duraciones largas sin
  relación simple entre sí y delay al azar — misma lección que la lluvia,
  una sola capa periódica se notaría repetir. `mix-blend-mode: screen` en
  vez de opacity sola, para que el flash aclare la foto/lluvia de abajo en
  vez de taparla con un blanco plano. Cada `@keyframes` ya tiene 2-3
  destellos cortos e irregulares dentro de su propio ciclo (un relámpago
  real no es un parpadeo único y parejo) — a diferencia de la lluvia, acá
  no hace falta la "tiling trick" (dos copias apiladas): el keyframe ya
  arranca y termina en `opacity: 0`, así que el reinicio del loop ya es
  invisible por sí solo.
- Nuevo bloque de demo en `PrototypesSection.jsx` ("Efecto de clima
  animado (tormenta)"), misma foto de Brasil. Confirmado por código
  (`getComputedStyle().opacity`, valores de 0.82 y 0.45 capturados en
  distintos instantes) que el flash sí llega a dispararse — el juicio
  visual final (qué tan convincente se ve/siente) queda para probarlo en
  un navegador real, dado el problema de reloj de animación del entorno
  headless encontrado en la vuelta anterior.

## 2026-11-07 · Laboratorio: cada gota de lluvia con timing propio (no por capas)

- **Pedido**: "podemos verlo por tu cuenta para que veas que se nota
  cuando cambia o reinicia el bucle". Al revisarlo encontré que en este
  entorno headless el reloj de animación corre mucho más rápido que el
  tiempo real (confirmado con `getAnimations().currentTime`: 13s de
  animación en 1s real) — mis capturas espaciadas de la vuelta anterior no
  eran prueba confiable de esto. Pero revisando el código encontré el bug
  real, independiente de ese problema de medición: las 4 "capas" (vuelta
  anterior) compartían timing dentro de cada una — aunque el conjunto de
  las 4 juntas no coincidía nunca exacto, CADA capa por separado sí volvía
  a su patrón idéntico cada 1.1-2.3s (su propia duración), un intervalo
  corto y perceptible, sobre todo la capa de gotas grandes/brillantes.
- Fix real: cada gota pasa a ser su PROPIO elemento con su PROPIO timing
  al azar (`buildRainDrops`, en vez de agrupar en pocas "capas" vía
  box-shadow) — duración, delay, tamaño, opacidad, blur y deriva, todo
  independiente por gota (~100 gotas × 2 copias para el truco de tiling =
  200 elementos). Confirmado: 78 duraciones únicas entre las 100 gotas
  (antes, 4 compartidas) — ya no hay ningún subconjunto de gotas que
  comparta ciclo y se note repetirse.

## 2026-11-07 · Laboratorio: lluvia con 4 capas desfasadas, sin ciclo perceptible

- **Pedido**: "¿podemos hacer que las gotas caigan de manera aleatoria
  infinitamente?... se nota cuando se reinicia porque se reacomodan
  siempre al mismo lugar". Con una sola capa (patrón fijo + una única
  animación compartida), el conjunto entero se repetía idéntico cada
  duración de ciclo — previsible si se mira un rato.
- `RAIN_LAYERS` (`GpHeroPrototype.jsx`) pasa de 2 capas (cerca/lejos) a 4,
  cada una con: su propio patrón de gotas al azar (`buildRainShadows`
  corre aparte por capa), su propia duración (1.1s/1.45s/1.85s/2.3s,
  ninguna múltiplo de otra a propósito) y un `animation-delay` negativo
  al azar (arranca "a mitad de camino" de su propio ciclo). Para que
  las 4 coincidan todas a la vez hacen falta muchos segundos (mínimo
  común múltiplo de duraciones+delays al azar) — mucho más que lo que
  alguien mira el banner, así que no se percibe un ciclo único.
- CSS: una sola `@keyframes` genérica reutilizada por las 4 capas (antes
  dos duplicadas, `--near`/`--far`), con duración/delay/deriva horizontal
  por capa vía inline style (`animationDuration`, `animationDelay`,
  variable CSS `--rain-drift`) en vez de clases fijas. El truco de "sin
  corte visible" al reiniciar (cada capa dibujada 2 veces apiladas,
  `RAIN_TILE_HEIGHT`) se mantiene igual, ahora por capa. Confirmado con
  capturas espaciadas ~7s que el patrón visible ya no coincide.

## 2026-11-07 · Laboratorio: se saca el salto visible del loop de la lluvia

- **Reportado con captura**: "se nota cuando un grupo de gotas se corta y
  desaparece y vuelve a aparecer arriba". Causa: toda la capa de gotas
  compartía un único `translateY`, así que al reiniciar el loop saltaba
  de golpe entera al mismo tiempo; además el rango disperso (1200px) no
  coincidía con la distancia del translate (650px), así que el patrón
  tampoco quedaba igual antes/después del salto.
- Fix (truco estándar de "tiling" para loops continuos): las gotas se
  generan ahora en una sola franja de alto fijo (`RAIN_TILE_HEIGHT`,
  700px) y esa misma franja se dibuja DOS VECES apiladas (`top: 0` y
  `top: -RAIN_TILE_HEIGHT`), con el `translateY` de la animación
  recorriendo exactamente esa misma distancia. En el instante del
  reinicio, la segunda copia ya está exactamente donde estaba la primera
  — el corte queda invisible. Confirmado con una ráfaga de 6 capturas
  espaciadas ~250ms: densidad y distribución se mantienen consistentes
  entre frames, sin el salto reportado.

## 2026-11-07 · Laboratorio: la lluvia pasa de degradado repetido a gotas al azar

- **Reportado con captura**: "se ve medio mal, no parece una lluvia
  natural" — el `repeating-linear-gradient` usado para el efecto de
  lluvia es, por definición, un patrón perfectamente regular (franjas
  idénticas y parejas), no hay forma de que lea como orgánico por más
  que se ajuste grosor/opacidad.
- Se cambia de técnica: gotas individuales dispersas en posiciones al
  azar vía `box-shadow` (`buildRainShadows()`, nuevo, en
  `GpHeroPrototype.jsx`) — un elemento base invisible por capa
  ("cerca"/"lejos") más N copias vía `box-shadow`, cada una con su
  propio x/y/opacidad al azar (`useMemo`, se arma una sola vez por
  instancia, no en cada render), animadas con `transform` (no
  `top`/`left`, más liviano) cayendo en diagonal. Confirmado con dos
  capturas seguidas que las gotas están en posiciones distintas entre
  frames (la animación mueve cada una, no es un patrón estático).

## 2026-11-07 · Laboratorio: efecto de lluvia animado en el banner + menos espacio antes de los selects

- **Pedido**: "quitaría un poco de espacio vacío entre el primer select y
  la imagen del banner". `.gp-hero-proto__predict-below` baja su
  `padding-top` de 110px a 50px (se mantiene la franja de degradado de
  arriba sin cambios).
- **Pedido**: "¿es posible agregar un efecto de lluvia al banner?... se
  me ocurriría agregar efectos de animación según el clima (lluvia,
  tormenta, sol, nublado, noche calurosa)". Arranca con lluvia nomás
  (acordado explícitamente, para validar el mecanismo antes de construir
  el resto). `gp.weather` (`null` | `"rain"`, 100% mock — no hay ningún
  campo real de clima todavía) agrega `.gp-hero-proto__weather--rain`:
  dos capas de `repeating-linear-gradient` ("cerca"/"lejos", distinto
  grosor/opacidad/velocidad para dar profundidad) animadas en diagonal
  vía `background-position`, CSS puro, sin canvas ni librerías. Capa
  propia por encima de la foto/degradado y por debajo del topbar/contenido
  (`pointer-events: none`, no tapa clicks). Nuevo bloque de demo en
  `PrototypesSection.jsx` con la foto de Brasil (cielo ya tormentoso, foto
  elegida a propósito para que encaje). Animación confirmada corriendo
  (`animationPlayState: running`), no es una captura estática.

## 2026-11-07 · Laboratorio: transición de fondo hacia los selects + se sincroniza con producción

- **Pedido**: "¿cómo se verían los select de predicción abajo? ¿sería
  mucho estirar la imagen por detrás de los 10 select?" — no (10 filas
  interactivas sobre la foto compiten con las cards blancas y rompen el
  patrón "foto arriba, contenido abajo" del resto del sitio). En cambio,
  `PrototypesSection.jsx` suma una franja debajo del banner de Predicciones
  (`.gp-hero-proto__predict-below`) que continúa el mismo tono oscuro con
  el que termina el degradado del banner (`--color-dark-blue`, token real,
  no un valor inventado) con un degradado propio arriba para que no se
  note el corte — la foto en sí queda contenida en el banner, no se
  estira. Debajo, una muestra parcial (4 de las 10 filas reales) de los
  selects de predicción, con las clases reales de `predictions.css`
  (`.prediction-cards-container`/`.prediction-card`/`.prediction-rank`/
  `.prediction-select-wrapper`) y una aproximación visual del control
  (no es el `SearchableSelect` real, el laboratorio no pega contra la
  lista de pilotos) + el botón real de enviar (`.btn-submit-prediction`,
  ícono real `crystal_ball.png`).
- **Bug encontrado al probar**: la franja nueva tapaba el banner de
  estado de la predicción. Causa: el laboratorio (`gpHero.css`) había
  quedado con el alto/centrado viejo (460px, contenido pegado abajo) —
  el fix a 600px + contenido centrado que ya se había hecho para el
  componente real (`gpHeroBanner.css`, pedido explícito "en desktop el
  alto de banner que sea de 600px... y centrar los textos") nunca se
  portó acá. Se sincroniza `gpHero.css` con `gpHeroBanner.css`: 600px,
  `justify-content: center`, padding simétrico del contenido, y la barra
  de arriba pasa a usar `.container` (Bootstrap) en vez de padding en px
  propio — mismos tres ajustes que ya tiene el componente real, para que
  el laboratorio no se desincronice de lo que ya está en producción.

## 2026-11-07 · Laboratorio: se saca la info repetida del banner de Predicciones

- **Reportado con captura**: en el banner de cabecera de Predicciones
  (`variant="predictions"`), el chip RACE, la fecha y (conceptualmente) el
  countdown aparecían tanto en la barra de arriba como en el bloque
  central — mismo dato dos veces. El countdown centrado ("tiempo restante
  para predecir") se valida explícitamente ("queda bien porque muestra en
  primera plana el tiempo que queda"), así que el recorte va del lado del
  bloque central, no del topbar — el topbar es justo el que se pidió que
  fuera "igual a Home" para mantener consistencia en todo el sitio, y
  tocarlo lo hubiese desbalanceado.
- Se sacan del bloque central (`GpHeroPrototype.jsx`, `variant="predictions"`):
  bandera/país (`.circuit-country-detail`), fecha y chip de ronda — quedan
  solo en el topbar, que ya los tenía. El bloque central queda con lo
  realmente específico de esta pantalla: título, countdown "tiempo
  restante para predecir" y el banner de estado de la predicción. Se
  limpia también la CSS que quedó sin uso (`.gp-hero-proto__predict-country`/
  `-date`/`-round`, en `gpHero.css`).

## 2026-11-07 · Laboratorio: probar el banner como cabecera de Predicciones

- **Pedido**: "probar en el laboratorio poner el banner en la pantalla de
  predicción y darle un diseño más lucido, también adaptar la barra de
  contador como en la Home". `GpHeroPrototype.jsx` suma una prop `variant`
  (`"home"` default | `"predictions"`) que reusa todo el mecanismo del
  banner (foto, topbar flotante, desplegable/bandeja de horarios) y solo
  cambia el contenido de `.gp-hero-proto__content` por el real de
  `Predictions.jsx` (país, título, fecha, ronda, countdown "tiempo
  restante para predecir", banner de estado de la predicción) — pero
  flotando sobre la foto en vez del fondo sólido/topbar sólido que tiene
  hoy esa página.
- Reuso de clases reales en vez de aproximar: `.circuit-country-detail`/
  `.section-label` (país, de `components.css`/`globals.css`),
  `.prediction-status-banner`/`.status-missing`/`.status-saved` (banner de
  estado, de `predictions.css`, sin tocar). La ronda pasa de texto plano
  (`.qualy-label`) al chip real `.nr-cta__round--{type}` (agrandado para
  este lugar, `.gp-hero-proto__predict-round`) para que se lea coherente
  con el resto del sitio. El countdown reusa `.nr-cta__time` (cajas del
  contador real) en una versión más grande (`.gp-hero-proto__predict-time`)
  ya que acá es el protagonista del bloque.
- Nuevo bloque de demo en `PrototypesSection.jsx` ("Mismo banner, como
  cabecera de Predicciones"), con la foto/datos de Brasil (mismos que usa
  hoy esa página en producción, para comparar manzanas con manzanas).
  Probado en desktop y mobile — build limpio, cero impacto en producción
  (`grep gp-hero-proto` en `dist/` sigue vacío). Predictions.jsx real no
  se tocó.

## 2026-11-07 · GpHeroBanner: la barra de arriba pasa a usar la grilla real del sitio

- **Pedido**: "poner el mismo container que tiene los botones del nav o
  contenido... para que no se vayan tanto a los costados y seguir una
  grilla en toda la web, lo mismo en mobile". La barra de país/contador
  tenía un padding horizontal en px inventado para este banner (16px
  mobile / 50px desktop, de un ajuste anterior) — en vez de eso, se suma
  la clase real `.container` (Bootstrap) al div interno
  (`nr-cta__container container`), la misma que ya usan `Nav.jsx` y
  `NextRaceCTA.jsx` en el resto del sitio. `.gp-hero-banner__topbar` vuelve
  a un padding vertical nomás (`6px 2px`, igual que `.nr-cta` real) — el
  ancho/centrado real lo da `.container`, no un valor manual. Verificado
  en 1920px que la barra queda alineada con el logo/menú del Nav (antes se
  corría más angosta en pantallas anchas) y en mobile sigue con margen a
  los costados, ahora heredado de la grilla en vez de un número suelto.

## 2026-11-07 · useNextRace: se saca el flash de "Predecir ahora" → "En curso" al cargar

- **Reportado con capturas**: al cargar Home con una carrera en curso, el
  banner mostraba "Predecir ahora" un instante y después cambiaba a
  "En curso". Causa: el countdown corría con `setInterval`, que no ejecuta
  su callback de inmediato — recién al primer tick (1seg después) se
  calculaba `computeRaceState()` y se actualizaba `status`; hasta ahí,
  `status.isInProgress` se quedaba en el default (`false`), y el CTA
  mostraba el estado equivocado por ese segundo.
- `front/src/hooks/useNextRace.js`: el cálculo (antes inline dentro del
  callback del interval) pasa a una función `tick()` que se llama una vez
  de entrada, antes de armar el interval — mismo patrón de siempre para
  evitar el retraso inicial de `setInterval`. Mismo fix beneficia a
  `NextRaceCTA.jsx` (consume el mismo hook) en el resto de páginas, aunque
  ahí no se había reportado (el chip "EN CURSO" es más chico, menos
  notorio que el CTA grande del banner).

## 2026-11-07 · GpHeroBanner: margen lateral a la barra de arriba en mobile

- **Reportado con captura**: en mobile, la barra de país/contador quedaba
  pegada a los bordes de la pantalla (`.gp-hero-banner__topbar`, padding
  horizontal de 2px). Pasa a 16px.

## 2026-11-07 · GpHeroBanner: 600px parejo en desktop/mobile + contenido centrado

- **Pedido**: "en desktop el alto de banner que sea de 600px y lo mismo en
  mobile, además centrar los textos en el banner". `min-height` pasa a
  600px fijo en `.gp-hero-banner__hero` (antes 460px base / 540px mobile,
  dos valores distintos) — se saca el override mobile, ya no hace falta.
- `justify-content: flex-end` → `center` en `.gp-hero-banner__hero`: el
  contenido (etiqueta + título + CTA) pasa de estar pegado abajo a centrado
  verticalmente. `.gp-hero-banner__content` pasa de padding asimétrico
  (28px/64px, pensado para quedar pegado abajo) a `20px` parejo.
- Se saca el `padding-top: 90px` que tenía el contenido en mobile (era un
  parche para no chocar con la barra de arriba cuando el contenido estaba
  pegado abajo en una caja más baja) — con 600px y contenido centrado ya
  no hace falta, probado sin superposición.

## 2026-11-07 · GpHeroBanner: faltaba Clasificación/Carrera en horarios + más alto en mobile

- **Reportado con captura**: la solapa de horarios solo mostraba
  "Prácticas", nunca "Clasificación y carrera". Causa: `findCurrentOrNext()`
  (lo que usa `useNextRace`) devuelve una sola sesión (la más próxima, ej.
  clasificación), no el fin de semana agrupado — `race.sessions` no existe
  en esa respuesta (a diferencia de `Calendar.jsx`, que arma `sessions`
  client-side agrupando todas las carreras del circuito+fecha). Se agrega
  un fetch con `racesServices.findByCircuitAndYear(circuitId, year)` (mismo
  endpoint que ya usan `Calendar.jsx`/`RaceForm.jsx`), mapeando su
  `race_types` como `sessions` para `buildSchedule`.
- **Reportado con captura**: en mobile, con el título a dos renglones
  ("GRAN PREMIO DE SÃO PAULO"), el banner quedaba muy justo. Se suma
  `min-height: 540px` (antes 460px heredado del base) en el breakpoint de
  mobile (`gpHeroBanner.css`, `@media (max-width: 600px)`).

## 2026-11-07 · Home: se saca el banner viejo (quedaba duplicado con GpHeroBanner)

- **Reportado**: en producción, debajo del `GpHeroBanner` nuevo seguía
  apareciendo el hero genérico de siempre (`Home.jsx`, sección
  `.home-hero`): fondo fijo + "UN JUEGO DE PREDICCIÓN PARA LA F1" /
  "CONVERTÍ TU PASIÓN EN PUNTOS." + tira "Predecí tus próximos resultados"
  con flechas animadas linkeando a `/predictions` — mismo mensaje/acción
  que el banner nuevo, dos veces seguidas en la misma página.
- Se borra esa sección de `Home.jsx` (quedó `<InstallAppBanner />` como
  primer bloque) y su CSS asociada en `assets/styles/home.css`
  (`.home-hero*`, `.hero-bg`, `.hero-overlay`, `.cta-predictions`,
  `.cta-content`, `.cta-timer`, `.cta-arrows*`, `@keyframes arrows-move`,
  más los overrides responsive sueltos) — nada de esto se usaba en ningún
  otro lado del sitio (confirmado por grep antes de borrar).
- Entrada sumada a `front/src/lab/data/changelog.js` (cambio de
  consistencia visual, por CLAUDE.md).

## 2026-11-07 · Banner de próxima carrera con foto: implementación real en producción

- **Pedido**: "esto es para dejar preparado para subirlo a producción y que
  sea viable... empecemos la implementación" — primera vez en todo el
  desarrollo de este banner que se toca producción (hasta ahora, solo
  laboratorio). Plan revisado y aprobado antes de tocar nada (plan mode).
- **Backend**: `Circuits.banner_img` (opcional, a diferencia de `img` que
  sigue requerido) — `back/schemas/schemas.js`,
  `back/api/routes/circuits.api.routes.js` (`multerControl.single("image")`
  → `.fields([{name:"image"},{name:"banner_img"}])`, mismo patrón que
  `logo`/`isologo` de `teams.api.routes.js`),
  `back/middleware/mapImageToBody.middleware.js` (mapeo nuevo para
  `req.files.image`/`req.files.banner_img`), `back/api/controllers/circuits.api.controllers.js`
  (`create`/`editById` resuelven ambas imágenes con `resolveImage`,
  `banner_img` con `defaultImage: null`).
- **Panel admin**: `CircuitForm.jsx` suma un segundo campo de carga
  "Banner (opcional)" (mismo patrón que "Imagen", con preview) —
  `CircuitCreate.jsx`/`CircuitEdit.jsx` lo agregan al `FormData`. Las fotos
  de muestra (Australia, Brasil, Las Vegas, Qatar, Yas Marina) las sube el
  usuario a mano desde acá — decisión explícita, para no escribir directo
  en la base de producción con un script.
- **Reuso antes de duplicar**: se extrajo el fetch/socket/countdown de
  `NextRaceCTA.jsx` a `front/src/hooks/useNextRace.js` (`NextRaceCTA.jsx`
  pasa a consumirlo, mismo comportamiento sin cambios), y `buildSchedule`/
  `formatSessionTime`/`STATUS`/`DOW`/`DURATION` de `CalendarCard.jsx` a
  `front/src/utils/schedule.js` (`CalendarCard.jsx` pasa a importarlos).
  Ambos los reusa el banner nuevo sin duplicar lógica.
- **`front/src/components/GpHeroBanner.jsx`** (nuevo): puerto a producción
  de `GpHeroPrototype.jsx` (el prototipo del laboratorio, que se deja sin
  tocar), con datos 100% reales en vez de mock — ver mapeo completo en
  `rules/features/banner-proxima-carrera-con-foto.md`. CSS portado a
  `front/src/assets/styles/gpHeroBanner.css` (prefijo `gp-hero-proto` →
  `gp-hero-banner`).
- **`front/src/App.jsx`**: `<NextRaceCTA />` incondicional pasa a
  `{isHome ? <GpHeroBanner /> : <NextRaceCTA />}` — el banner con foto
  reemplaza a la barra solo en Home; en el resto de páginas sigue
  `NextRaceCTA` sin ningún cambio.
- Probado end-to-end contra datos reales (backend local + Mongo de
  producción, sin escribir nada): con Brasil en curso hoy, el banner
  mostró correctamente "Gran Premio de São Paulo", estado "En curso" (CTA
  rojo no clickeable), countdown en vivo y la solapa de horarios con las
  prácticas reales (finalizadas, con check). Confirmado también que
  `NextRaceCTA`/`CalendarCard` siguen funcionando sin cambios en el resto
  de páginas (Calendario) tras la extracción de `useNextRace`/`schedule.js`.
- Commit local en `leandro`, sin push (sigue la misma disciplina de toda
  la sesión).

## 2026-11-07 · Laboratorio: estado "en curso" en el banner + plan técnico para subirlo a producción

- **Contexto**: solo hay fotos de muestra para los 4 GP que le quedan a la
  temporada (Brasil, Las Vegas, Qatar, Yas Marina) + Australia, y hoy Brasil
  ya está en curso. El prototipo no tenía ningún estado "en curso" armado
  todavía (siempre mostraba el countdown/CTA de "próxima carrera").
- `gp` (prop de `GpHeroPrototype.jsx`) suma `round` (label + tipo, antes
  "QUALIFYING" fijo) e `isInProgress`. Con `isInProgress`: el chip de ronda
  pasa a "CARRERA", aparece el tag `EN CURSO` (clases reales
  `.nr-cta__session-tag` + `.live-indicator`, con su `@keyframes
  pulse-red`), la etiqueta sobre el título dice "Carrera en curso" en vez
  de "Próxima carrera" (quedaba contradictorio), y el CTA principal
  **reemplaza** "Predecir ahora" por una marca no clickeable "En curso"
  (mismo rojo/punto animado) — mismo criterio que `NextRaceCTA.jsx` real,
  que deja de renderizar el link cuando `canPredict` es false.
- Brasil (`PrototypesSection.jsx`) pasa a `round: CARRERA, isInProgress:
  true` para probar el caso. Los otros 3 quedan con el round por defecto.
- **Pedido**: "esto es para dejar preparado para subirlo a producción y que
  sea viable" — se confirmó con el usuario que el alcance es dejar el plan
  técnico listo, sin tocar producción todavía (seguimos en "laboratorio
  hasta aprobar el diseño"). Doc nuevo:
  `rules/features/banner-proxima-carrera-con-foto.md` — modelo de datos
  que falta (`Circuits.banner_img`, opcional, mismo patrón que
  `logo`/`isologo` de `Teams`), mapeo completo mock→real de la prop `gp`
  (sale de `racesServices.findCurrentOrNext()`, el mismo fetch que ya usa
  `NextRaceCTA.jsx`), y qué queda fuera (backend, panel admin, swap en
  Home, conectar horarios a datos reales).
- **Reportado**: el tag "EN CURSO" de arriba (chico, junto al chip
  "CARRERA") quedaba duplicado contra la marca "En curso" del CTA grande —
  mismo criterio que la duplicación de "Predecir ahora" resuelta antes. Se
  saca de acá; `NextRaceCTA.jsx` real, sin tocar, sigue mostrando su propio
  tag en el resto de páginas del sitio (ahí no hay ningún CTA grande que
  ya lo diga, así que sí hace falta).

## 2026-11-07 · Laboratorio: se saca la pastilla "Predecir ahora" duplicada + se unifica radio/hover de los botones

- **Reportado**: con el botón grande nuevo bajo el título, "Predecir ahora"
  quedaba duplicado (la pastilla chica de arriba y el botón grande decían
  lo mismo, muy cerca). Se saca la pastilla chica (`.nr-cta__meta` vuelve a
  tener solo el chip "QUALIFYING"). La duda de la entrada anterior (que el
  resto de páginas se quedara sin esta CTA) no aplicaba: ese riesgo es
  sobre `NextRaceCTA.jsx`, el archivo real, que este prototipo de
  laboratorio no toca ni reemplaza ahí — sigue mostrando "Predecir ahora"
  en el resto del sitio tal cual está hoy. Este hero reemplazaría esa barra
  solo en Home, y ahí el botón grande ya cubre la acción.
- **Reportado**: "Horarios" tenía mucho menos radio (8px) que los otros dos
  botones (pastilla completa, 999px) y un hover distinto (se aclaraba el
  vidrio nomás, los otros invertían color). Se unifica: `border-radius:
  999px` igual que los demás, y el hover pasa a invertir color exactamente
  igual que `.nr-cta__action` real (fondo blanco sólido + texto/ícono en
  color de acento) en vez de solo aclarar el translúcido. Con esto los 3
  botones del banner quedan bajo una misma regla de hover ("invertir entre
  blanco y color de acento"): los que empiezan blancos/sólidos (Predecir
  ahora grande) invierten a acento, los que empiezan translúcidos
  (Horarios) invierten a blanco — mismo patrón, dos puntos de partida.

## 2026-11-07 · Laboratorio: un solo CTA dominante en el banner ("Predecir ahora")

- **Reportado**: los botones del banner (Ver circuito, Predecir ahora,
  Horarios) tenían 3 formas/hovers/animaciones distintas sin un sistema
  claro detrás.
- **Pregunta**: "¿no hay demasiados call to action?" — había jerarquía
  invertida: el botón grande y sólido bajo el título ("Ver circuito")
  mandaba a una página secundaria, mientras "Predecir ahora" (la acción
  que de verdad importa, todo el sitio gira en torno a predecir) quedaba
  chico y perdido arriba, junto al chip "QUALIFYING".
- Se invierte: "Predecir ahora" pasa a ser el CTA grande bajo el título
  (mismo lugar/tamaño que tenía "Ver circuito" — `.gp-hero-proto__cta` sin
  cambios de estilo), y "Ver circuito" baja a link de texto secundario
  debajo (`.gp-hero-proto__secondary-link`, nuevo).
- **Aclarado en el camino**: la pastilla chica de arriba (`.nr-cta__action`,
  real, con su pulso) **no se saca** — `NextRaceCTA.jsx` (de donde sale esa
  barra) se renderiza global en `App.jsx`, en todas las páginas del sitio,
  no solo en Home. Ese hero con foto/título grande reemplazaría la barra
  solo en Home; en el resto de páginas la pastilla chica sigue siendo la
  única CTA visible. En Home conviven los dos (pastilla arriba + botón
  grande abajo) a propósito, sin competir entre sí por estar en zonas
  visuales separadas; el de abajo no pulsa (ya es grande/sólido, no hace
  falta reforzarlo con animación).

## 2026-11-07 · Laboratorio: se restaura el botón "Predecir ahora" + etiqueta "Próxima carrera"

- **Reportado**: al armar el prototipo del banner con foto se había
  perdido el botón real que invita a predecir (y, si no se tiene cuenta,
  a loguearse para poder hacerlo) — no estaba en ninguna versión de la
  barra de info/contador. Se restaura reusando la clase real
  `.nr-cta__action` tal cual la usa `NextRaceCTA.jsx` hoy (mismo pulso,
  mismo estilo), al lado del chip "QUALIFYING".
- Aclarado que, en producción, este botón se ve y se comporta igual con o
  sin sesión iniciada: `computeRaceState` (helpers.js) solo depende de
  cuánto falta para la carrera, no del usuario — sin cuenta, el único
  cambio es que el click cae en `/login` en vez de ir directo a
  predicciones (`ProtectedRoute.jsx`). No hace falta una variante
  separada del banner para ese caso.
- **Reportado**: no quedaba claro por qué "GRAN PREMIO DE AUSTRALIA"
  estaba ahí (podía leerse como un título cualquiera, sin contexto de que
  es la próxima carrera del calendario). Se suma una etiqueta chica
  "PRÓXIMA CARRERA" arriba del título (`.gp-hero-proto__eyebrow`, propia
  del prototipo — `NextRaceCTA.jsx` real no tiene título, así que no hay
  nada que reusar acá).

## 2026-11-07 · Laboratorio: banner probado con fotos de otros GPs (Brasil, Las Vegas, Qatar, Yas Marina)

- **Pedido**: ver cómo se ve el banner con foto con GPs reales además de
  Australia. `GpHeroPrototype.jsx` pasa a recibir una prop `gp` (foto,
  bandera, país, fecha, título — default = Australia, los valores que
  antes estaban hardcodeados) en vez de tener todo fijo, y
  `PrototypesSection.jsx` suma un bloque nuevo con las 4 fotos
  (`front/src/lab/assets/brasil.jpg`, `lasvegas.jpg`, `qatar.jpg`,
  `yasmarina.jpg`) sobre los mismos datos mock de horarios.
- Las fotos originales (Qatar en `.avif`, Brasil primero en `.jpg`, luego
  reemplazada por un `.png` pedido aparte) no eran servibles/uniformes tal
  cual — no hay ImageMagick ni Python con Pillow instalados en esta
  máquina para convertir. Se convirtieron dibujándolas en un `<canvas>`
  desde el propio navegador (Chrome decodifica avif/png nativo) y
  exportando con `toBlob("image/jpeg")`. Las Vegas y Yas Marina ya eran
  JPEG reales pese a alguna extensión `.jpeg`, solo se normalizó la
  extensión a `.jpg`.
- Degradado de legibilidad probado contra encuadres bien distintos
  (circuito callejero nocturno de Las Vegas, atardecer de Qatar, cielo
  nublado de Brasil, noche cerrada en Yas Marina) — el contraste del
  título se sostiene en los cuatro casos sin ajustes adicionales al
  overlay existente.

## 2026-11-06 · Laboratorio: desplegable de desktop centrado en vez de anclado a un borde

- El ensanche a 340px del desplegable (entrada anterior) había quedado
  anclado al borde derecho del contador (`right: 0`) — todo el sobrante
  de ancho asomaba solo para la izquierda y se veía desalineado/corrido
  respecto al botón (reportado con captura). Se centra en cambio
  (`left: 50%` + `transform: translateX(-50%)`, mismo truco que se usó
  antes para el botón circular): sobresale parejo de los dos lados, se
  lee como un flyout a propósito en vez de un error de posicionamiento.

## 2026-11-06 · Laboratorio: la solapa de horarios pasa a reusar el markup real del calendario

- **Pedido**: "le faltan datos, hacerlo igual al del calendario" — la
  solapa (desplegable de desktop y bandeja de mobile) mostraba una
  versión simplificada de cada sesión (solo nombre + "VIE 06 · 12:30" en
  texto plano), sin el día/número grande, el ícono de reloj, la pill de
  duración ni la marca de sesión finalizada que sí tiene el calendario
  real (`CalendarCard.jsx`). Se reemplazó el markup propio
  (`.gp-hero-proto__sched-*`) por las clases reales de `calendar.css`
  (`.cal-zone`, `.cal-card__group*`, `.cal-session*`) tal cual —
  mismo patrón ya aplicado antes a la barra de info/contador (pixel-igual
  al real en vez de una aproximación). El toggle de zona horaria también
  pasa de clases propias a `.cal-zone` real.
- El desplegable de desktop, antes atado al ancho angosto del contador
  (~270-290px), se agrandó a 340px fijo (anclado al borde derecho, no al
  izquierdo) porque la grilla de 4 columnas de `.cal-session` no entraba
  en ese ancho y todo se amontonaba/cortaba. La bandeja de mobile no
  necesitó el ajuste: ya usa el ancho completo de pantalla.
- `MOCK_SCHEDULE` suma `isPast` (solo en Práctica 1, de muestra) para
  mostrar la marca de sesión finalizada — en la implementación real sale
  de comparar la fecha contra ahora, como ya hace `CalendarCard.jsx`.

## 2026-11-06 · Laboratorio: botón de horarios en vidrio translúcido + texto

- La barra ancho-contador del botón de horarios se veía "muy pleno" de
  celeste sólido, y con solo el ícono quedaba como un botón grande vacío.
  Se cambió a vidrio translúcido (fondo blanco a baja opacidad + blur,
  borde sutil) en vez del color de acento sólido — mismo lenguaje visual
  que el resto de la barra, flotando sobre la foto — y se le sumó el
  texto "Horarios" al lado del ícono, en mayúsculas como el resto de los
  textos cortos del banner (ej. QUALIFYING).

## 2026-11-06 · Laboratorio: horarios en bandeja mobile + botón de calendario en barra

- **Pedido**: que en mobile los horarios se abran en la misma "bandeja"
  (bottom-sheet) que ya usa el resto del sitio (comparación de
  predicciones, historial), no en el desplegable angosto pegado al botón.
  `GpHeroPrototype.jsx` ahora detecta mobile (`<768px`, mismo corte que ya
  usa el resto del prototipo) y en ese caso reusa el cascarón real
  completo: overlay + tirador + `.gp-compare-drawer*` de
  `predictionHistory.css`, las animaciones `--css`/`@keyframes` de
  `components.css`, y los hooks `useModalPhase`/`useEscapeKey` — mismo
  patrón (incluido el gesto de arrastrar para cerrar) que
  `FloatingPredictionCompare.jsx`. El contenido de horarios (mock) se
  extrajo a una sola variable (`scheduleBody`) para no duplicarlo entre el
  desplegable de desktop y la bandeja de mobile. En desktop no cambia
  nada: sigue el desplegable angosto pegado al contador.
- **Pedido aparte**: el botón de calendario (círculo) se veía descentrado
  en algunas resoluciones — el contador real no es perfectamente simétrico
  en todos los anchos. Se cambió de círculo a una barra del mismo ancho
  que el contador (mismo radio que sus cajas, 8px), que de paso gana área
  de toque en mobile. Se mantiene en desktop también (desplegable sigue
  igual, solo cambia la forma del botón que lo abre/cierra).

## 2026-11-06 · Laboratorio: hueco entre breakpoints donde la fecha chocaba con el contador

- Reportado con captura en una resolución intermedia (~700-800px, tablet):
  el arreglo anterior (fecha oculta + contador angosto) cortaba en
  `max-width: 600px`, pero el `.nr-cta` real recién agranda el contador y
  la fecha en su propio breakpoint de `min-width: 768px` — quedaba un
  hueco entre 600 y 768px donde la fecha ya estaba en tamaño grande
  chocando con el contador. Se extendió el breakpoint propio a
  `max-width: 767px` para que empalme exacto con el de producción, sin
  hueco. Verificado en 700px, 767px (fecha oculta, contador chico) y
  768px (fecha visible, contador grande de producción, ya con espacio de
  sobra) — transición limpia en el límite exacto.

## 2026-11-06 · Laboratorio: se descarta el apilado, contador angosto + fecha oculta en mobile

- El apilado de la entrada anterior (info arriba, contador abajo) ocupaba
  demasiado alto en mobile — el usuario lo probó y no le gustó. Se
  reemplaza por una solución que mantiene todo en una sola fila: se oculta
  la fecha (`06–08 NOVIEMBRE`, dato secundario — el contexto de "próxima
  carrera" ya está implícito) y se achican las cajas del contador (de 42px
  a 32px de ancho, menos gap, fuente más chica) para liberarle espacio a
  la info. Solo bandera + nombre de país quedan visibles en esa fila.
  Scopeado a `.gp-hero-proto__topbar` para no tocar `.nr-cta` real.

## 2026-11-06 · Laboratorio: la barra de info se apila en mobile angosto (descartado, ver entrada de arriba)

- Con un nombre de país largo (ej. "AUSTRALIA" + fecha), en mobile angosto
  la info y el contador competían por el mismo renglón y la fecha se
  cortaba en dos líneas. Se agregó un breakpoint (`max-width: 600px`,
  scopeado a `.gp-hero-proto__topbar .nr-cta__container` para no tocar el
  `.nr-cta` real) que apila la barra: info arriba a todo el ancho (nunca
  le falta espacio), contador centrado abajo — mismo patrón de "contexto
  arriba, número grande abajo" que ya se usa en otras partes del sitio en
  mobile. Verificado simulando un ancho real de celular (sin la columna
  angosta que le roba espacio el propio panel del laboratorio).

## 2026-11-06 · Laboratorio: pulso en el botón de horarios para que se note que es clickeable

- El botón de horarios (ícono de calendario) no se distinguía como botón
  sobre la foto — se pidió una técnica para llamar la atención. Se reusó
  la misma animación de pulso que ya tiene `.nr-cta__action` ("Predecir
  ahora" en el banner real, `@keyframes cta-pulse` de `globals.css`) en
  vez de crear una nueva, más el color de acento (`--color-accent`) en
  vez del navy oscuro que se mimetizaba con las cajas del contador. El
  pulso se pausa mientras el desplegable está abierto (el ícono de flecha
  arriba ya indica el estado).

## 2026-11-06 · Laboratorio: barra de datos transparente sobre la foto + ícono del desplegable

- Ajustes pedidos tras ver el prototipo del banner de GP con foto
  (`front/src/lab/sections/GpHeroPrototype.jsx`, pestaña "Prototipos" del
  laboratorio — sigue sin tocar producción):
  - La barra con bandera/país/fecha y la pastilla de sesión, más el
    contador, pasan de estar centrados abajo a ir **transparentes arriba**
    de la foto — mismo contenido y orden que ya usa `NextRaceCTA.jsx` hoy
    (`.nr-cta__info` a la izquierda, `.nr-cta__countdown` a la derecha),
    sin fondo sólido azul. El título grande y el botón "Ver circuito"
    siguen abajo, centrados.
  - El ícono del botón de horarios deja de ser una flecha sola (no decía
    qué información iba a mostrar) — ahora es un ícono de calendario
    (`bi-calendar-week`), que cambia a flecha hacia arriba cuando está
    abierto (señal de "cerrar").
- **Ajuste de fidelidad visual**: la barra transparente (info + contador)
  pasó de ser una aproximación hecha a mano (clases propias del prototipo,
  `gp-hero-proto__info`/`__top`/`__round`/etc.) a **reusar literalmente las
  clases reales** de `NextRaceCTA.jsx` (`.nr-cta__container`,
  `.nr-cta__info`, `.nr-cta__country`, `.nr-cta__round--qualy`,
  `.nr-cta__countdown`, `.nr-cta__time`, todas de `globals.css`, ahora
  importado en el prototipo). Así queda pixel-igual a la barra que corre
  hoy en producción, no una aproximación — el usuario pidió exactamente
  esto tras comparar una captura del prototipo contra una de la web
  real. El único CSS propio del prototipo para esta barra es
  `.gp-hero-proto__topbar`, que solo la posiciona flotando sobre la foto
  (con el mismo padding que usa `.nr-cta` real) — al no usar la clase
  `.nr-cta` en sí (que trae el fondo celeste sólido), queda transparente
  sin necesidad de ninguna otra regla.
- **Dos bugs reales encontrados al reusar las clases reales** (no solo
  cosméticos, el usuario los marcó probándolo en el navegador):
  - El botón de horarios, solapado al borde inferior del contador, pasaba
    a chocar con el subrayado de "AUSTRALIA" — al usar `.nr-cta__container`
    real (`align-items:center`), el contador y la info quedan con la
    altura casi igualada, así que su borde inferior coincide con el
    subrayado. Se separaron: el botón y el panel ahora van *debajo* del
    contador con un margen, no solapados sobre su propio borde.
  - El panel de horarios no se ocultaba del todo (quedaba un renglón
    asomando siempre). Causa: el truco `grid-template-rows: 0fr → 1fr`
    (que sí funcionaba en la versión anterior) dejaba de colapsar a 0 acá
    — confirmado con el inspector, Chromium lo resolvía en `28px` en vez
    de `0px` cuando el contador no tiene una altura explícita propia.
    Se cambió a una animación por `max-height` (menos prolija en la
    duración exacta de la transición, pero confiable).
- **Nota de proceso**: a partir de este punto, los cambios en este tramo
  (banner con foto) se commitean en la rama `leandro` pero **no se pushean
  a GitHub** hasta que el usuario pida subir todo junto — pidió trabajar
  puramente en local mientras se termina de iterar el diseño.

## 2026-11-04 · Nueva regla: rediseños visuales grandes primero en el laboratorio

- Se revirtió de producción el botón de horarios desplegables del banner de
  Home (commit `05e34e0`, agregado el 2026-11-03) — se había subido a
  `main` sin pasar primero por el laboratorio, y el usuario pidió sacarlo
  de producción. El código no se perdió (sigue en el historial de git),
  pero el banner de Home vuelve a su versión anterior.
- **Regla nueva** (acordada con el usuario, sumada también a
  `rules/estructura.md`): los rediseños visuales grandes o con riesgo de
  layout (no los fixes/ajustes chicos de todos los días) se prototipan
  primero en el laboratorio (`front/lab.html`, pestaña nueva
  "Prototipos" — ver abajo) y recién se deciden/suben a producción una vez
  aprobados.
- Primer uso de esa pestaña: prototipo del banner de próxima carrera con
  foto de fondo por Gran Premio (reemplazaría a `NextRaceCTA.jsx`), con
  datos mock y una foto de muestra (`src/lab/assets/australia.jpg`). Incluye
  el botón de horarios desplegables reintegrado ahí, con datos mock —
  mismo mecanismo que se había revertido de producción, pero ahora vive
  solo en el laboratorio hasta que se apruebe el diseño completo.
- **Bug de layout encontrado y corregido durante el prototipado** (anotado
  para no repetirlo si se arma algo parecido en el diseño real): poner
  `overflow: hidden` en el contenedor que también tiene el botón solapado
  de horarios rompe el área de click del botón (el centro del botón queda
  justo en el borde del recorte). Y si la foto de fondo (`inset: 0`) vive
  en el mismo contenedor que crece al abrir el panel de horarios, la foto
  se estira para cubrir también el panel. Solución: la foto/overlay/título
  van en un sub-contenedor de altura fija, separado del panel de horarios
  (que sigue en flujo normal, afuera); el recorte de esquinas redondeadas
  va en las capas de fondo, no en el contenedor que tiene el botón
  solapado.
- **Ajuste pedido tras ver el prototipo**: el desplegable de horarios no
  va más a todo el ancho del banner — ahora abre pegado al contador
  numérico, con su mismo ancho (`left:0; right:0` relativo al contenedor
  del contador, que ya estaba `position:absolute` y queda de ancla).
  Flota como un dropdown sobre la foto (no empuja el layout del banner),
  con filas compactas (nombre + día/hora en una sola columna angosta) en
  vez de las filas anchas del calendario, que no entraban en ese ancho.

## 2026-11-03 · Fix: tocar una notificación push ahora abre la app

- **Causa**: el backend (`back/services/fcm.services.js`) mandaba la ruta
  destino de cada push en un campo propio, `data.link` (ej.
  `{ link: "/predictions" }`), pero nunca en `webpush.fcmOptions.link`. El
  service worker (`front/public/firebase-messaging-sw.js`) no define su
  propio `notificationclick`, así que el que corre es el que instala solo
  el SDK de Firebase al instanciarse ahí — y ese **solo** mira
  `fcmOptions.link`/`notification.click_action`, nunca `data.link`. Como
  nunca encontraba nada, no abría ni enfocaba ninguna ventana: tocar la
  notificación solo la cerraba.
- **Fix**: `sendPushNotification`/`sendPushToMultipleTokens` ahora arman
  también `webpush.fcmOptions.link` (URL absoluta, `FRONT_URL` + la ruta de
  `data.link`, mismo patrón que ya usa `mail.services.js` para el link de
  reset de contraseña). No hizo falta tocar nada del frontend/service
  worker: con ese campo presente, el manejador de click que ya trae el SDK
  de Firebase se encarga de abrir o enfocar la app solo.
- De paso, `sendTestPush` (endpoint admin de prueba) ahora acepta un `link`
  opcional en el body, para poder mandarse una notificación de prueba con
  destino real y probar el fix en un celular.
- No se tocó `onForegroundMessage` (notificación con la app ya abierta): su
  comportamiento de redirigir solo para links de historial/resultados es
  intencional, documentado en
  `rules/features/links-historial-predicciones.md` — no es el caso que se
  reportó.

## 2026-11-03 · Páginas de Política de Privacidad y Términos y Condiciones

- Nuevas rutas públicas `/privacidad` (`pages/Privacy.jsx`) y `/terminos`
  (`pages/Terms.jsx`), a partir de un borrador de texto ya preparado
  previamente.
- Nuevo `components/LegalPageLayout.jsx`: shell compartido por las dos
  páginas (layout estándar + card/tipografía de `information.css`, sin el
  tabs/sidebar/drawer de `InformationPage`, porque acá cada página es un
  solo documento). CSS propio chico en `assets/styles/legal.css` (subtítulos
  numerados dentro del body, que `information.css` no necesitaba hasta
  ahora).
- `Footer.jsx`: nueva columna "LEGAL" con los dos links (grid pasa de 5 a 6
  columnas en desktop, `footer.css`).
- `Register.jsx`: frase de consentimiento con links a ambas páginas, arriba
  del botón de crear cuenta (el borrador lo pedía explícitamente).
- **Placeholders resueltos para publicar** (el borrador los dejaba
  marcados como `[ajustar]`): mail de contacto `grandpick.app@gmail.com`,
  edad mínima 13 años. Las secciones sobre proveedor de publicidad quedan
  con lenguaje condicional (todavía no hay proveedor elegido). **Sigue
  siendo un borrador razonable, no un texto revisado por un abogado** — ver
  la advertencia en el `.md` local si se retoma este tema.

## 2026-11-03 · Podio de usuarios con nuevo diseño (UserPodium)

- Nuevo `components/UserPodium.jsx` + `assets/styles/user-podium.css`, usado en
  `pages/Ranking.jsx` (global y por GP) y `pages/Home.jsx`. Card tipo piloto:
  ilustración de fondo distinta por puesto, puesto arriba a la izquierda, foto
  de perfil y puntos en rectángulos a la derecha, franja inferior con bandera
  emoji + nombre completo. Con confeti y brillo en loop (los de `podium.css`).
- Las ilustraciones (cargadas) están en `front/src/assets/podium/pos1.png`,
  `pos2.png`, `pos3.png` (`import.meta.glob`; si falta una, se ve el fondo
  oscuro de respaldo). `Podium` sigue en `Standings.jsx`.
- Ajuste: ilustraciones ancladas arriba (`object-position: center 8%`) para
  que no se corte el casco, y rectángulos de foto/puntos más chicos (12% de
  ancho en mobile, 17% en desktop).
- Ilustraciones `pos1-3.png` reemplazadas por una versión apaisada (4:3) con
  fondo liso dorado / plateado / bronce. Luego se reemplazaron de nuevo por
  la misma versión 4:3 pero con las ondas de pista tono sobre tono de fondo.
- Tag de país más grande solo en el podio de usuarios (34px de alto, bandera
  1.5rem; `.user-podium__tag`); las cards de piloto no cambian.
- Reordenado: tag de país arriba a la derecha (`CountryDisplay` + `.tag-vertical`,
  como las cards de piloto); franja inferior = foto de perfil chica (32px) ·
  nombre completo · puntos a la derecha (número grande + "PTS", como en
  Standings). Desaparece el rectángulo de foto/puntos de la derecha.

## 2026-11-03 · Performance: ranking global lento + sin caché al cambiar de modo

- **Causa**: `GET /api/users-stats` → `getAllUsersWithStats()`
  (`back/services/users.services.js`) recalculaba todas las estadísticas de
  todos los usuarios en cada visita (loop secuencial con 2 queries más por
  usuario, sin índices) — lo llamaban tanto `pages/Ranking.jsx` (modo global)
  como `pages/Home.jsx` (podio), y ninguno cacheaba nada, así que cambiar de
  modo y volver repetía la demora. Ese mismo cálculo ya se hacía una vez por
  carga de resultados (`updateGlobalRanking()`) pero solo se guardaba
  `ranking_position`/`ranking_total` (para la ficha de un piloto), nada que
  sirviera para la tabla completa.
- **Backend**: `updateGlobalRanking()` ahora también guarda un snapshot
  liviano y ya ordenado en una colección nueva, `Ranking_Snapshot`
  (`{ _id: "global", entries, updatedAt }`), leído por
  `getGlobalRankingSnapshot()` y expuesto en `GET /api/ranking/global`
  (pública, sin `autenticado` — mismo criterio que `/api/ranking/circuit/...`).
  Se dispara también (sin awaitear) al registrarse un usuario nuevo, para que
  no quede afuera del ranking hasta la próxima carga de resultados. Se
  agregaron índices (`Predictions.userId/raceId`, `Users_Points.userId/raceId`)
  en `db.services.js: connectDB()`. **No se tocó** `/api/users-stats` ni
  `getAllUsersWithStats`/`getUserWithStats` (sin consumidores conocidos en el
  front tras este cambio, pero la ruta pública queda por si algo externo la usa).
- **Frontend**: `Ranking.jsx` y `Home.jsx` ahora usan
  `UsersServices.getGlobalRanking()` y ya no reordenan nada client-side (se
  elimina la tercera copia del desempate, que en `Home.jsx` estaba incompleta
  — no hacía el countback de `bestScores`, así que el podio podía mostrar un
  orden distinto al de Ranking entre usuarios empatados; queda corregido de
  paso). Se agregó caché en memoria a nivel de módulo (mismo patrón que
  `countries.services.js`, sin `localStorage`) para el ranking global y para
  `PredictionsServices.getGrandPrixRanking()` (keyed por circuito+año), así
  alternar entre modos en la misma sesión no vuelve a pedir ni recalcular
  nada. Ver `rules/estructura.md` (patrón de caché) y `rules/logica.md`
  (desempate del ranking global).
- Verificado en vivo contra la base de producción: `GET /api/ranking/global`
  responde en ~0.085 s vs. ~5.2 s de `GET /api/users-stats` para la misma
  base de usuarios.
- Relevamiento de otras pantallas: `findDriversStandings`/
  `findConstructorsStandings` (Clasificación) y las pestañas del admin
  también recalculan todo sin caché al revisitarlas, pero contra queries
  baratas (sin N+1) — no generan una demora comparable, quedan sin tocar.

## 2026-10-31 · Fix: predicciones solo con pilotos titulares

- `pages/Predictions.jsx`: el selector de piloto para predecir filtraba
  solo por `active`, así que dejaba elegir también a los suplentes — no
  era la intención (el selector de predicción debe reflejar quién corre
  de verdad ese GP). Ahora filtra `active === true && role === "titular"`.
  Si una predicción vieja quedó con un piloto que después pasó a suplente,
  sigue mostrándose (no se rompe), solo no se puede volver a elegir.
- **No se tocó** `components/PredictionsForm.jsx` (carga de resultados
  reales en el admin, `RaceForm.jsx`): ahí sí tiene que poder elegirse
  cualquier piloto activo, titular o suplente — registra quién corrió de
  verdad, no una predicción. Ver `rules/logica.md` para la regla completa
  (quién se puede predecir vs. quién puede aparecer en un resultado).

## 2026-10-28 · Laboratorio: pestaña "Cambios" (bitácora de consistencia visual)

- Nueva solapa, primera de la lista, en `front/lab.html`
  (`src/lab/sections/ChangelogSection.jsx` + `src/lab/data/changelog.js`):
  resumen corto de la limpieza de consistencia visual (botones, colores,
  tablas, espaciados) que viene desde que se creó el laboratorio, para que
  Leandro y Julieta tengan el mismo contexto sin leer este changelog
  completo. Sembrada con 6 entradas retroactivas (calendario, nacimiento
  del lab, botones, colores, tablas, hoy).
- **Nueva regla** (`CLAUDE.md`, sección "Después de cada cambio"): todo
  cambio de diseño/consistencia visual suma también una entrada ahí,
  arriba de todo — además de la entrada normal en este changelog.

## 2026-10-27 · Prolijidad visual: solo titulares en listados de escudería/pilotos

- `pages/Teams.jsx` (listado público de escuderías): la lista de pilotos por
  card ahora filtra `role === "titular"` (antes mostraba a todos, suplentes
  incluidos). Cards más compactas: `padding` de `.team-list-card` baja de
  `14px 18px` a `10px 18px`, `margin-bottom` de `20px` a `14px`.
- `components/dashboardTabs/TeamsTable.jsx` (admin Escuderías): columna
  Pilotos, mismo filtro de solo titulares. Los pills pasan de nombre
  completo a trigrama (nombre completo queda en el `title`, al hover) y
  suman un acento `border-left` con el color de la escudería (`t.color`).
  `.pill-driver` deja de tener ancho fijo de 140px (ya no hace falta con
  trigramas de 3 letras).
- `components/dashboardTabs/Assignments.jsx`: se saca la columna
  "Escudería actual" (texto plano) — quedaba repetida con el select de al
  lado, que ya muestra el valor actual. Ese select pasa a llamarse
  "Escudería actual" (antes "Cambiar a").

## 2026-10-27 · Detalle de escudería: pilotos suplentes reales (reemplaza el mock)

- `pages/TeamDetail.jsx` (mergeado en paralelo con el mock de
  `PILOTOS SUPLENTES` con 2 nombres fijos y `// TODO`) pasa a usar el campo
  `role` real, mismo criterio que `Drivers.jsx`: titular = `role ===
  "titular"`, todo lo demás (suplente o sin asignar) se muestra como
  suplente. La sección "PILOTOS" (titulares) ahora también filtra por
  `role` — antes mostraba a todos los pilotos del equipo sin distinción,
  lo que habría duplicado pilotos entre las dos secciones. Ambas listas
  filtran `active === true`, igual que `Drivers.jsx`. La sección
  "PILOTOS SUPLENTES" se oculta si no hay ninguno (no usa
  `ReserveDriversSection`, arma el `if` a mano para el mismo efecto).
- Probado contra producción: McLaren/Mercedes/Red Bull/etc. ya tienen
  titulares asignados desde Asignaciones; Red Bull tiene a Yuki Tsunoda
  como suplente real y aparece correctamente en la sección.

## 2026-10-27 · Pilotos: ABM solo de datos + Titular/Suplente real en Asignaciones

- `DriverForm.jsx` (alta/edición de piloto) pierde el campo Escudería —
  la relación piloto↔equipo se maneja únicamente desde Asignaciones. El
  número de piloto pasa a ser opcional (antes era obligatorio en el
  schema del backend, `driverSchema`).
- `DriversTable.jsx` (admin Pilotos) pierde la columna Estado y el botón
  de habilitar/deshabilitar. `DriversServices.enableDriver`/`disableDriver`
  y las rutas backend siguen existiendo, solo que sin ninguna UI que las
  dispare por ahora.
- `Assignments.jsx` (pantalla "Asignaciones", ya existía) suma una columna
  Estado (Titular/Suplente) por piloto. La regla cambia de "máximo 2
  pilotos por equipo" a "máximo 2 **titulares** por equipo" — un equipo
  puede tener cualquier cantidad de pilotos. Antes el guardado no validaba
  nada en el servidor (`PATCH /api/dashboard/drivers/:driverId` sin
  middleware); ahora el guardado usa un endpoint nuevo en lote
  (`PATCH /api/dashboard/drivers/assignments`) que valida el estado
  resultante completo antes de escribir nada — la UI sigue mostrando un
  aviso rápido, pero el servidor es la fuente de verdad. También muestra
  pilotos deshabilitados (antes los ocultaba).
- `Drivers.jsx` (pantalla pública) deja de mostrar 3 suplentes mockeados a
  mano — separa titulares/suplentes reales por el campo `role` del piloto.
  Los pilotos existentes (ninguno tiene `role` cargado todavía, confirmado
  contra producción) se muestran como suplentes hasta que un admin les
  asigne el rol.
- Detalle completo del modelo de datos (`role` nuevo en `Drivers`, por qué
  `team` nunca se tocaba en el alta, la regla de los 2 titulares) en
  `rules/logica.md`. Fuera de alcance, anotado pero no tocado: código
  muerto en `teams.services.js: findTeamWithDrivers`, y un bug preexistente
  en `predictions.services.js: getUserPredictionHistory` que muestra el
  equipo actual del piloto en vez del histórico.

## 2026-10-27 · Pilotos suplentes en el detalle de escudería (mock)

- `pages/TeamDetail.jsx`: nuevo panel `PILOTOS SUPLENTES` bajo `PILOTOS`, con el mismo markup/estilo (`team-drivers*`) y las cards `ReserveDriverCard`. Datos mock de 2 suplentes con `// TODO` para cargarlos desde la base de datos. `.team-drivers-article` pasa a `flex-wrap: wrap`.

## 2026-10-26 · Auditoría de tablas: CSS muerta de predictionHistory.css + radio de ranking-table

- La "segunda familia de tabla" anotada en la pasada de colores
  (`.prediction-comparison-table` y compañía, en `predictionHistory.css`)
  resultó ser **CSS sin un solo uso real** — mismo patrón que ya había
  aparecido con los botones y el chip del Home: el componente real
  (`PredictionComparisonTable.jsx`) usa otra familia (`cmp-*`,
  `predictionCompare.css`) que nunca se había revisado. Se borra el bloque
  muerto completo (`.prediction-comparison-table`, `.table-header`,
  `.table-row`, `.col-pos/pred/real/points`, `.driver-color-bar`,
  `.driver-name`, `.no-selection-message`, más sus overrides dentro del
  `@media (max-width: 1200px)`), confirmando antes con grep que ninguna
  clase se usaba en ningún `.jsx` y verificando balance de llaves antes de
  escribir.
- `cmp-*` (la familia real de comparación) no es una tabla "tipo
  campeonato" — es una tarjeta oscura con grid para la comparación
  predicción/resultado, pensada para vivir sobre fondo de modal/panel, no
  sobre la página clara. Ya comparte bastante con `ranking-table` (mismo
  `box-shadow`, ya usa `var(--radius-general)`): es una familia aparte a
  propósito, no una inconsistencia — queda documentado en
  `rules/diseno.md`, no se tocó.
- Lo único que sí estaba desalineado: `.ranking-table`/
  `.ranking-table-container` tenían `border-radius: 12px` hardcodeado en
  vez de `var(--radius-general)` (6px) — se corrige. Afecta Ranking y
  Standings (comparten `ranking.css`).

## 2026-10-26 · Auditoría de colores: tokens duplicados, chip de sesión del Home

- `--color-circuit`/`--color-login` y `--color-stat-race`/`--color-next` eran
  pares de tokens con el mismo valor exacto y nombres distintos — ahora uno
  apunta al otro (`var(...)`), un solo valor fuente, se mantienen los dos
  nombres en los call sites. Un hardcode suelto en `admin.css` (`#d40000`)
  pasa a usar `var(--color-next)`.
- El chip "QUALIFYING/SPRINT/RACE" de la barra del Home (`NextRaceCTA.jsx`,
  `.nr-cta__round`) mostraba el tipo de sesión en texto plano sin color —
  existía CSS para colorearlo (`.session-qualy/.session-sprint/.session-race`
  en `.nr-cta__session-tag`) pero **nunca estaba conectado al componente
  real** (ninguna de esas clases se aplicaba en el JSX, y además eran otra
  paleta sin relación con el resto del sitio). Se borró ese CSS muerto y se
  conectó el color real (`--color-stat-qualy/sprint/race`, los mismos
  tokens que usa el calendario y el historial) directo en `.nr-cta__round`
  vía un modificador `--qualy`/`--sprint`/`--race` calculado en
  `NextRaceCTA.jsx`.
- `#9D1422` (rojo de formularios inválidos/alertas de error, usado igual 3
  veces sin variable) pasa a `--color-error`.
- Revisado y dejado como está a propósito (anotado en `rules/diseno.md`):
  el rojo de acento del panel admin (`#e1310c`, familia propia ya
  documentada) y la paleta de grises tipo Tailwind de `information.css`
  (rediseñar esas pantallas es un cambio más grande, no un swap de color).

## 2026-10-27 · Tags de las cards de piloto del mismo ancho

- La regla de tags iguales y centrados (antes solo en `.reserve-card`) pasa a `.driver-tags-vertical` en `components.css`: aplica a todas las cards `DriverCardMobile` (titulares en `/drivers`, `TeamDetail` y suplentes). La bandera ya no queda más angosta que los demás tags.

## 2026-10-27 · Pilotos: todas las cards con el diseño de DriverCardMobile

- `pages/Drivers.jsx` usa `DriverCardMobile` en todos los anchos (el uso de `DriverCardDesktop` y la detección de ancho quedan comentados, no borrados). La grilla pasa a `.drivers-cards-grid` (flex centrado, cards de 300px) en vez de `.drivers-grid`.
- El título `PILOTOS SUPLENTES` usa el estilo estándar de títulos de página (`page-header` + `section-title`), no uno propio.

## 2026-10-26 · Botones circulares: calendario alineado a .submit-btn/.btn-row-action + limpieza de CSS muerta

- Auditoría completa de consistencia visual (vía el laboratorio nuevo): el
  hallazgo más visible era que el botón "ver mi predicción" del calendario
  (`.cal-session__predict-btn`) no compartía color con el resto de los
  botones circulares del sitio (`.submit-btn`, `.btn-row-action`). Ahora
  usa el mismo azul `#4c86b7`, relleno sólido (vive sobre el panel oscuro
  del calendario, mismo criterio que `.submit-btn`). El check de "sesión
  finalizada" se separa en su propia clase `.cal-session__status-badge`
  (no es un botón, es un indicador de estado — no debía estar en la misma
  familia que el botón real).
- `rules/diseno.md` documenta por primera vez la regla completa de esta
  familia (relleno sólido en fondo oscuro, contorno en fila blanca) y
  corrige un dato que estaba mal (`.btn-row-action` estaba documentado como
  "círculo sólido" con hover `#357abd`, que no existe en ningún CSS real —
  en el código siempre fue contorno).
- Limpieza: `.btn-general`, `.btn-add`, `.btn-confirm`, `.btn-delete`,
  `.btn-edit` (`globals.css`), `.gp-btn-submit` (`globals.css`) y
  `.close-schedule-btn` (`components.css`) se borran — CSS sin un solo uso
  en ningún `.jsx` del proyecto (confirmado con grep antes de tocar nada).
  Eran una segunda/tercera familia de botón "fantasma" que alguien podría
  haber copiado pensando que era la convención vigente.
- También se agrega a `rules/diseno.md` una regla de "cuándo usar
  bottom-sheet vs. modal centrado" (la pauta es la densidad del contenido,
  no el ancho de pantalla) y se deja anotado — sin tocar código — que
  `.prediction-comparison-table` es una segunda familia de tabla distinta
  de `ranking-*` (grid vs. `<table>`, otro azul de header), pendiente de
  una pasada aparte más grande.

## 2026-10-26 · Laboratorio de diseño (front/lab.html)

- Nuevo catálogo visual local: tokens, iconografía, componentes reales
  (importados tal cual, no copias), patrones de página, animaciones,
  librerías usadas y una grilla con las pantallas reales en vivo
  (`<iframe>` al mismo dev server). Pensado para encontrar inconsistencias
  de diseño entre pantallas y evitar reinventar algo que ya existe.
- Entry point HTML separado (`front/lab.html` + `front/src/lab/`), fuera
  del `input` de build de Vite por defecto — nunca se empaqueta ni se
  publica, solo accesible local con `npm run dev` →
  `localhost:5173/lab.html`. Se commitea igual (no es local-only como
  `rules/seguridad.md`; decisión explícita: versionado pero sin publicar).
- Detalle técnico completo (por qué no impacta el build, qué partes son
  datos hardcodeados a mantener a mano, el gotcha de `position: relative`
  en los contenedores "specimen") en `rules/estructura.md`.

## 2026-10-26 · Pilotos suplentes en /drivers (mock de 3)

- Nueva sección `PILOTOS SUPLENTES` debajo de la grilla de pilotos, con cards basadas en `DriverCardMobile` (sin número, imagen genérica). Datos mock de 3 suplentes hasta cargarlos desde el panel. Ver [features/pilotos-suplentes.md](./features/pilotos-suplentes.md).

## 2026-10-26 · CountryDisplay: bandera sin margen cuando no hay nombre

- `components/CountryDisplay.jsx`: la clase `me-1` del emoji solo se aplica con `showName` (separa bandera y nombre). Con `showName={false}` (tags de las cards de pilotos, filas del perfil) la bandera ya no queda corrida a la izquierda y se centra dentro de su tag.

## 2026-10-25 · Calendario: el ícono del toggle pasa de reloj a flecha

- Con toda la fila clickeable (cambio del día anterior), el reloj que antes
  era el único control quedaba como un ícono suelto sin relación obvia con
  "esto se expande". Se reemplaza por una flecha (`bi-chevron-down`) que
  rota 180° al abrir — el símbolo estándar de expandir/contraer, y un glifo
  único en vez de clock+X se ve más liviano repetido en cada card del
  calendario. El tema "reloj = horarios" ya está cubierto por los íconos de
  reloj de cada sesión dentro del panel abierto.

## 2026-10-24 · Calendario: pills de duración alineados y orden ojo/check

- `cal-session__dur` pasa a ancho fijo (66px, `inline-flex` centrado) para que
  "35 MIN.", "60 MIN." y "2 HS." queden alineados entre sí en vez de variar
  con el largo del texto.
- En la columna derecha de cada sesión el orden pasa a ser ojo (ver mi
  predicción) → check (finalizada) → pill de duración, de izquierda a
  derecha.

## 2026-10-24 · Calendario: toda la fila abre el panel de horarios

- Un usuario reportó que no se daba cuenta de que el reloj era un botón y
  tocaba la fecha (la parte de color) esperando que reaccionara. Se movió el
  `onClick` del botón del reloj a toda la fila (`cal-card__row`); el reloj
  sigue siendo el control accesible (sin `onClick` propio, el click nativo
  burbujea), así que el teclado sigue funcionando igual. Se agregó un hover
  / active (`filter: brightness`) en toda la fila como refuerzo visual.

## 2026-10-24 · Calendario: marca de sesión finalizada y botón a mi predicción

- Cada sesión del panel de horarios (`CalendarCard.jsx`) ya pasada muestra una
  marca ✓ junto al nombre (prácticas incluidas, es solo informativo).
- Las sesiones predecibles (clasificación, sprint, carrera) con predicción
  propia del usuario logueado suman un botón que lleva a
  `/prediction-history?gp=<circuitId>&session=<type>` (la vista de
  comparación que ya existía para el historial). `Calendar.jsx` arma el mapa
  de predicciones con `findHistoryByUser` solo si hay sesión iniciada; es una
  página pública, así que sin login no se pide nada. Ver
  `rules/features/practicas.md` y `rules/componentes.md`.

## 2026-10-24 · Fix: etiqueta de sesión incorrecta en el gap de desempate del ranking por GP

- `getGrandPrixRanking` (`back/services/predictions.services.js`) calculaba
  una sola etiqueta de sesión por GP (`QUALY`, `SPRINT`, etc., la de la
  última sesión con resultados) y la usaba para **todo** líder de grupo
  empatado, aunque ese usuario no hubiera predicho esa sesión y su fecha
  mostrada viniera del fallback (su predicción más temprana del GP, de otra
  sesión). Resultado: usuarios aparecían etiquetados "QUALY" en el ranking
  cuando su empate era en realidad por una predicción de sprint.
- Ahora cada usuario lleva su propio `sessionLabel`, calculado según de qué
  sesión viene realmente su `date_prediction` (la de desempate oficial si
  la predijo, o la de su predicción más temprana si no). Ver
  `rules/logica.md`. No probado en vivo todavía (sin sprint este finde);
  revisar en el próximo GP con fin de semana sprint.

## 2026-10-23 · Barra de usuario: sin carga y banda en el drawer mobile

- La barra `.history-viewing-bar` solo se muestra con los datos ya cargados (`dataLoaded`): durante el loader no aparece (antes se veía el hueco y el texto "otro usuario" sin nombre).
- Mobile: con el drawer abierto la barra queda tapada (header + barra > `top: 150px` del drawer), así que se oculta (`is-hidden`) y vuelve la banda `.history-owner-banner` dentro del drawer, ahora en amarillo como la barra.

## 2026-10-23 · Barra de usuario del historial en amarillo

- `.history-viewing-bar` pasa de azul oscuro (se confundía con el nav y las cards de GP) a amarillo (`--color-stat-sprint`) con texto oscuro, para que se distinga como "estás viendo el historial de otro".

## 2026-10-23 · Barra de usuario del historial: pegada al header sin hueco

- La barra sticky quedaba separada del header en su posición natural (scroll 0 o drawer abierto) por el `margin-top` de `.main-content` (40px; 15px en <=991px) y el padding de `.prediction-history-page` (20px en <=1200px). Se anula con `margin-top` negativo por breakpoint (-40 / -60 / -35px) y un `margin-bottom: 24px` para mantener el aire con el contenido.

## 2026-10-23 · Historial ajeno: barra fija con el nombre del usuario

- Al ver el historial de otro usuario aparece una barra pegada bajo el header (`.history-viewing-bar`, "Viendo las predicciones de {nombre}"), visible al scrollear y con el drawer abierto, en mobile y desktop. Reemplaza la banda `.history-owner-banner` del drawer.

## 2026-10-21 · Nuevo agente auditor de SEO y primera auditoría de posicionamiento

- Se crea el agente `seo-auditor` (`.claude/agents/seo-auditor.md`) para
  revisar posicionamiento web/SEO y mantener `rules/seo.md` como documento
  vivo. A diferencia del auditor de seguridad, este documento no es
  sensible y se puede compartir sin problema.
- Primera auditoría: GrandPick es una SPA pura (sin SSR), sin meta
  description/Open Graph/Twitter Card, sin `robots.txt` ni `sitemap.xml`,
  con el mismo `<title>` estático en todas las páginas, y sin
  code-splitting por ruta (todo el bundle, incluidas las páginas de
  admin, se manda de una sola vez). Se priorizan 4 "quick wins" de
  impacto alto y esfuerzo bajo. Ver `rules/seo.md` para el detalle y el
  checklist. No se modificó código en esta pasada, solo se documentó.

## 2026-10-20 · Historial mobile: banda con el nombre del usuario en historial ajeno

- En el drawer mobile, al ver el historial de otro usuario, aparece una banda "Predicciones de {nombre}" (`.history-owner-banner`) bajo la card del GP para no confundirlo con el propio.

## 2026-10-20 · Historial: lista de GPs en estilo oscuro

- Las cards de la lista de Grandes Premios (`.history-circuit-card`) pasan a fondo oscuro (`#0c141d`, seleccionada `#14212f` con borde azul), con texto claro; se mantiene el bloque verde de puntos. Estilos en `predictionCompare.css`.

## 2026-10-20 · Historial mobile: columnas Tu predicción y Resultado real del mismo ancho

- La grilla mobile de la tabla pasa de `20px 1fr 70px 44px` a `20px 1fr 1fr 44px`: las dos columnas de pilotos miden lo mismo (antes Tu predicción acumulaba el espacio sobrante).

## 2026-10-20 · Historial: mobile oscuro, card del GP y letra de 16px en desktop

- Desktop: pilotos de predicción y resultado real a 16px.
- Mobile: drawer oscuro; el título del GP pasa a `GpCard` (misma card que la comparación del ranking, extraída de `FloatingPredictionCompare`); botones de compartir blancos de nuevo.

## 2026-10-20 · Historial: tablas con el diseño de la comparación por GP

- `PredictionComparisonTable` sin `otherSession` pasa a la ficha oscura `cmp-*`, igual que la comparación del ranking por GP, manteniendo las columnas `#`, `Tu predicción`, `Resultado real` y `Puntos` (píldora por fila; en el historial ajeno la columna se llama `Predicción`). Siempre 10 filas.
- Las pestañas SPRINT/QUALY/RACE (`SessionTabs`) también pasan al estilo oscuro (puntito y borde del color de la sesión; mantienen fecha y puntos).
- En mobile (drawer) los pilotos van con trigrama.
- Se eliminó `DriverCell` y el layout claro de 4 columnas; el CSS viejo (`.prediction-comparison-table`, `.table-*`, `.col-*`) quedó sin uso.

## 2026-10-20 · Historial: abrir mi propio link compartido se ve como historial propio

- Si el `userId` de `/prediction-history/:userId` coincide con el usuario logueado, la pantalla muestra "Mi Historial" con los botones de compartir (antes se veía como historial ajeno).
- Para otros usuarios no cambia: "Historial de <nombre>" sin botones de compartir.

## 2026-10-19 · Historial: la lista hace scroll al GP del link

- Al abrir un link con `?gp=`, la lista lateral se centra en la card del GP seleccionado en vez de empezar desde arriba.


## 2026-10-19 · Historial: compartir solo en el historial propio y botones visibles en mobile

- Los botones "Compartir sesión/GP" ya no aparecen al ver el historial de otro usuario.
- En el drawer mobile los botones usan fondo `#0d1b2a` (`.history-share-drawer`) para verse sobre el fondo claro.
## 2026-10-19 · Historial: links compartidos abren el detalle en mobile y compartir copia al portapapeles

- Mobile: al entrar con `?gp=` válido se abre el drawer con el GP/sesión (antes mostraba solo la lista).
- Los botones "Compartir sesión/GP" copian el link directo al portapapeles (sin `navigator.share`), con el mismo estilo que el botón del ranking.

## 2026-10-19 · Links propios por GP y sesión en el historial de predicciones

- El historial refleja GP/sesión/año en la URL (`?gp=&session=&year=`), con botones para compartir sesión o GP completo.
- La notificación de resultados cargados enlaza al GP y sesión correspondientes.
- Al entrar a una ruta protegida sin sesión, el login vuelve a la URL original.
- Detalle en `features/links-historial-predicciones.md`.

## 2026-10-19 · Tabla de comparación: scroll horizontal fijo en mobile (causa real)

- El fix anterior (nombres largos) no era la causa completa: el usuario
  seguía viendo scroll horizontal en mobile sin importar el ancho ni el
  contenido, y lo encontró él mismo con el inspector del navegador.
- Causa real: `.cmp-table-scroll` tenía `width: 100%` A LA VEZ que
  `.gp-compare-drawer-body .cmp-table-scroll { margin: 0 10px; }` — en un
  div de bloque, `width: 100%` no resta su propio margin, así que el
  margin se suma aparte y desborda 20px el contenedor, siempre, sin
  importar el contenido. Se saca el `width: 100%` (innecesario: un div de
  bloque con `width: auto` ya ocupa el ancho disponible y sí resta su
  margin correctamente).
- De paso, defensivo: se agrega `min-width: 0` a la celda de "Real" en la
  fila/encabezado (`.cmp-real-cell`, nueva clase) y se le da un poco más
  de aire al ancho fijo en mobile (62px → 70px), mismo criterio de
  "todo ítem de grid/flex con texto necesita min-width:0 para poder
  achicarse de verdad" ya documentado en otras partes del sitio.

## 2026-10-19 · Tabla de comparación: scroll horizontal con nombres largos

- Bug reportado con captura: en mobile, con un nombre de usuario largo
  (ej. "Mariela Rimasa..."), toda la página quedaba con scroll horizontal.
- Causa: `.cmp-head__name-label` y `.cmp-driver .name` tienen
  `white-space: nowrap` para truncar con elipsis, pero son hijos flex sin
  `min-width: 0` — por default, el ancho mínimo automático de un hijo flex
  con texto `nowrap` es el del texto completo (nunca se corta), así que un
  nombre largo empujaba la fila/columna a desbordar en vez de truncarse,
  y de ahí el scroll horizontal de toda la página.
- Arreglo: `min-width: 0` en los dos (`predictionCompare.css`). Verificado
  montando la tabla aislada con un nombre largo a 390px de ancho: sin el
  fix desbordaba, con el fix trunca a "Mariela..." y no hay scroll a nivel
  página.

## 2026-10-19 · Tabla de comparación: alto fijo, columna Real angosta y scroll de fondo

- **Tabla siempre de 10 filas**: antes `PredictionComparisonTable` usaba la
  cantidad de posiciones de la sesión elegida (3 en Qualy, 8 en Sprint, 10
  en Race), así que la tabla se achicaba o agrandaba cada vez que se
  cambiaba de pestaña. En modo comparación ahora siempre renderiza 10 filas
  (la cantidad de Race); las posiciones que no existen en la sesión elegida
  quedan en blanco ("-"), ya lo manejaban `CompareDriverCell`/
  `CompareMiniPts` cuando no hay dato para esa posición.
- **Columna "Real" más angosta en mobile**: ahí siempre muestra trigrama (3
  letras + barra de color, nunca el nombre completo), así que no necesita
  repartirse el ancho en partes iguales con las columnas de predicción —
  pasa a un ancho fijo chico (`.gp-compare-drawer-body .cmp-head.is-compact`/
  `.cmp-row.is-compact`, `grid-template-columns: 20px 62px 1fr 1fr`), y el
  resto queda para `{myLabel}`/`{otherLabel}`, que necesitan lugar para la
  píldora de puntos. En desktop sigue igual (ahí "Real" muestra el nombre
  completo).
- **Scroll de fondo saltaba al top en mobile**: `.body-scroll-lock` pone
  `position: fixed` en el `<body>` sin compensar el scroll previo, así que
  fijarlo "resetea" visualmente la página al top (bug compartido por todos
  los usos de esa clase: `Nav.jsx`, `PredictionHistory.jsx`,
  `InformationPage.jsx`, `LoaderCar.jsx` — no se tocaron, se corrigió solo
  acá). `FloatingPredictionCompare` ahora guarda `window.scrollY` en
  `body.style.top` (negativo) mientras el bottom-sheet está abierto, y lo
  restaura con `window.scrollTo` al cerrarlo.

## 2026-10-19 · Modal de comparación en blanco mientras carga

- Bug reportado con captura: al abrir el modal de comparación, mientras
  carga se veía un rectángulo blanco en vez de la card oscura.
- Reproducido montando el componente aislado con una demora artificial en
  la carga (no se pudo probar logueado contra datos reales). Causa real:
  `LoaderSpinner` (`components/LoaderSpinner.jsx`) pinta su contenedor de
  blanco sólido y en tamaño 100% del padre (pensado para los paneles
  claros del admin, únicos otros usuarios del componente) — tapaba por
  completo la card oscura mientras se esperaba la respuesta de las dos
  predicciones.
- Arreglo: `.loader-spinner-container` pasa a transparente solo dentro de
  `.gp-modal-card`/`.gp-compare-drawer` (`predictionCompare.css`), sin
  tocar el componente compartido (lo siguen usando paneles claros del
  admin sin cambios).

## 2026-10-18 · Rediseño oscuro del modal de comparación de predicciones

- Iterado primero como mockup local (HTML/CSS/JS aislado en el scratchpad,
  sin tocar el repo) a lo largo de muchas rondas de feedback, y recién
  implementado una vez validado el diseño.
- `FloatingPredictionCompare` deja el tema claro tipo "Mi Historial" (tabla
  blanca, título "VOS vs. X" con círculo rojo) y pasa al lenguaje visual
  oscuro del resto del sitio: card de GP oscura (`.cmp-gp-card`) en vez del
  título "VS", tabla de 4 columnas con los puntos como píldora pegada al
  piloto (no columna aparte) y el total de puntos de cada usuario junto a
  su nombre en el encabezado, tabs de sesión propios sin fecha ni puntaje
  (`CompareSessionTabs`, puntito de color en vez de píldora).
- Nombre completo del piloto en desktop, trigrama en el bottom-sheet
  mobile, decidido por CSS según el contenedor real (no una preferencia
  manual).
- Corregido un bug real: `.gp-compare-drawer` en mobile tenía `top: 12%` Y
  `bottom: 0` a la vez, lo que fuerza el alto a un tamaño fijo (88% del
  viewport) sin importar el contenido — al cambiar de Qualy a Race la
  solapa no crecía y había que scrollear a mano. Se saca el `top` fijo
  para que el alto se ajuste de verdad al contenido de cada sesión.
- Cruz flotante para cerrar (`.gp-modal-close`, nueva) solo en desktop, en
  vez del botón "Cerrar" al pie; en mobile no hay cruz (ya se cierra
  arrastrando o tocando afuera).
- Detalle completo (componentes, clases nuevas, CSS eliminado) en
  [features/ver-predicciones-otros-usuarios.md](./features/ver-predicciones-otros-usuarios.md).

## 2026-10-17 · Ficha de piloto: causa real de los puntos ovalados y el texto corrido

- Encontrada la causa, reproducida localmente con Bootstrap real (`agent-browser`):
  usaba `className="row"` en dos lugares (filas del desglose de los anillos,
  filas de email/bandera/miembro desde). Bootstrap define `.row > * { width:
  100%; max-width: 100%; padding: 0 12px; ... }` para su sistema de grillas,
  y esa regla afecta a los hijos directos de **cualquier** elemento con clase
  `row`, sin importar el dueño. Con `box-sizing: border-box`, un padding de
  24px (12+12) que supera el `width/max-width: 11px` del punto no se puede
  "comprimir" a contenido negativo: el navegador infla la caja a 24×11, el
  óvalo. El mismo mecanismo forzaba `width:100%` en los íconos de email/
  calendario, corriendo el texto.
- Las dos correcciones anteriores (`aspect-ratio`, `min/max-width`, `flex-
  column`) no alcanzaban porque no tocaban `padding`/el `width` del ícono —
  atacaban el síntoma, no la colisión de nombre.
- Arreglo real: renombrar las clases (`row` → `bd-row` en el desglose,
  `meta-row` en la identidad) para dejar de coincidir con el selector de
  Bootstrap, en vez de agregar más reglas para pelear contra él.
- Lección para `rules/componentes.md`/nuevas clases: revisar colisiones
  también contra Bootstrap (ya cargado globalmente), no solo contra el CSS
  propio del proyecto — `row` y `col` son los nombres de mayor riesgo.

## 2026-10-17 · Ficha de piloto: 5 correcciones más vistas en producción

- Título y bajada del encabezado usaban un tamaño fijo propio (34px) en vez de
  `--title-size` (40-70px responsive). Ahora reusa las clases reales del sitio:
  `.section-label`/`.section-title`/`.section-subtitle`.
- Los puntos de color (Qualy/Sprint/Race) se deformaban a óvalos dentro de la
  grilla de desglose; se les agregó `aspect-ratio: 1/1` para que el círculo no
  dependa de cómo el contenedor (grid/flex) intente estirarlos.
- Email y "Miembro desde" no quedaban centrados en mobile (`.meta` pasó de
  grid con `justify-items` a flex-column con `align-items: center`, más
  confiable para centrar filas de ancho variable).
- Nombres de GP largos ("Gran Premio de Australia") empujaban el resto de la
  fila a una segunda línea en mobile; se acortan igual que ya se hacía en el
  eje del gráfico de Evolución (`shortGpName`, reusado en las filas de los
  desplegables y en los textos de "Mejor sesión"/"Mejor posición").
- Al abrir un desplegable con el otro ya abierto, el scroll apuntaba a una
  posición calculada mientras el otro todavía estaba expandido en el DOM;
  quedaba desfasado cuando ese otro terminaba de colapsar. Ahora espera a que
  las dos transiciones (0.4s) terminen antes de medir y desplazar.

## 2026-10-17 · Ficha de piloto: 4 correcciones vistas en producción

- Panel de identidad tapado por el nav al hacer scroll (`.site-header` es
  sticky sin alto fijo en el CSS): se mide el alto real del nav en vivo
  (`ResizeObserver`) y se usa como offset del `sticky` del panel, en vez de
  adivinar un número.
- Puntos del gráfico de posición recortados arriba: faltaba padding en el
  área del gráfico (`layout.padding` en Chart.js).
- "Acierto en sprint"/"en carrera" mostraba porcentajes imposibles (167%,
  241%): dividía aciertos por *sesiones* predichas en vez de por
  *posiciones* predichas (sprint tiene 8 posiciones puntuables por sesión,
  carrera 10). Nuevo campo `stats.positionsPredicted` en `getUserWithStats`.
- "Racha de fallos" pasó de "racha actual" (sesiones sin acierto contando
  desde la última jugada, da 0 casi siempre si va bien) a "racha más larga
  de la temporada" — más informativo y no confunde con un bug.

## 2026-10-17 · Ficha de piloto: estadísticas nuevas y ranking por sesión

- Rediseño completo de `Profile.jsx`/`profile.css`: identidad en panel aparte,
  anillos con desglose siempre visible (no solo al hover), 9 estadísticas nuevas
  en "Resumen", gráfico de evolución en la temporada (puntos y posición por GP),
  y dos desplegables "Por Gran Premio" (Posición final, Aciertos totales) con la
  misma animación de apertura que el calendario.
- `getUserWithStats` suma: podios/poles por circuito, aciertos y puntos por
  circuito, mejor sesión, racha de fallos, piloto más predicho, equipo más
  acertado, puntos perdidos (por error y por no predecir) y la posición en el
  ranking (global y por sesión).
- Nuevo: ranking por sesión individual (`updateSessionRanking`) y ranking global
  recalculado en el backend (`updateGlobalRanking`), ambos disparados al cargar
  resultados de una carrera (`updatePointsAfterRace`), no en cada visita a un
  perfil — ver `rules/features/estadisticas-perfil.md` para el porqué.
  `back/scripts/backfill-rankings.js` cargó esto para las 40 sesiones ya jugadas.
- Encontrado (sin corregir): el descuento de 1/3 en puntos de qualy anterior al
  21/05/2026 nunca se aplicó, por un chequeo contra un campo que no existe
  (`race.type`). Documentado en `rules/logica.md` y en el feature doc.
- Avatar de la ficha a 800px (no 400 ni 500), banderas con `CountryDisplay`.

## 2026-10-12 · Labels de selects (overflow-visible) sin esquinas redondeadas

- Los `.gp-input-label` normalmente se ven redondeados porque `.gp-input-group`
  tiene `overflow: hidden` y recorta al radio de 8px del contenedor. Los
  campos con un `react-select` (País, Ciudad/Estado, Circuito, Escudería,
  Destinatario de notificación, etc.) usan la clase `overflow-visible` en
  `.gp-input-group` para que el menú desplegable no quede recortado — eso
  dejaba al label con sus esquinas cuadradas (`border-radius: 0`, el valor
  base de `.gp-input-label`) en vez de heredar el recorte del contenedor.
- `components.css`: se agregó `.gp-input-group.overflow-visible .gp-input-label`
  con `border-radius: 8px 0 0 8px` (mismo radio que usa `.gp-input-group`
  en el resto de los campos) y una variante para el estado inválido
  (`8px 0 0 0`, sin redondear abajo porque el mensaje de error se pega debajo).
- Afecta a `CountrySelect`/`CitySelect` dentro de `CircuitForm.jsx`,
  `DriverForm.jsx`, `TeamForm.jsx`, `Register.jsx`, el circuito de
  `RaceForm.jsx` y el destinatario de `NotificationsTab.jsx`.

## 2026-10-12 · Corrección ortográfica: «Selecciona» → «Seleccioná»

- Placeholders, textos de botones y mensajes usaban «Selecciona...» (forma
  "tú"). Se corrigió a «Seleccioná...» (voseo), respetando mayúscula/minúscula
  inicial según cada caso.
- Archivos: `CountrySelect.jsx`, `InstallAppBanner.jsx` (x2),
  `CircuitForm.jsx`, `DriverForm.jsx`, `RaceForm.jsx` (x2), `TeamForm.jsx`
  (x2), `PredictionHistory.jsx`, `Dashboard.jsx`.

## 2026-10-12 · Corrección ortográfica: «Deseas» → «Deseás»

- Los diálogos de confirmación del panel admin usaban «¿Deseas...?» (sin
  tilde, forma "tú"). Se corrigió a «¿Deseás...?» (voseo, acorde al resto de
  los textos del proyecto).
- Archivos: `RaceForm.jsx` (x2), `Predictions.jsx`, `Dashboard.jsx` (x2),
  `CircuitCreate.jsx`, `CircuitEdit.jsx`, `DriverCreate.jsx`,
  `DriverEdit.jsx`, `TeamCreate.jsx`, `TeamEdit.jsx`.

## 2026-10-03 · Columna de posición unificada como «#»

- Encabezado de la columna de posición en todas las tablas: «#» (antes «Pos.»
  en Home y Ranking, «Posición» en Campeonato de pilotos y constructores, y
  «Pos» en la comparación de predicciones).
- Archivos: `Standings.jsx` (x2), `Home.jsx`, `Ranking.jsx`,
  `PredictionComparisonTable.jsx` (x2). Las tablas del admin no tienen columna
  de posición.

## 2026-10-03 · Botones de acción de fila en outline + íconos con caja exacta

- `ranking.css`: `.btn-row-action` (comparar / historial en las filas) pasa a
  outline azul (`#4c86b7`, borde y texto, fondo transparente), en vez del
  círculo sólido. Mismo criterio que el botón Compartir. El outline azul y no
  blanco porque la tabla tiene filas blancas.
- `globals.css`: `.bi` pasa a `display: inline-flex` con centrado. Medido en
  el navegador: con solo `line-height: 1` el `<i>` medía 17px para un glifo
  de 16px (el `::before` alineado a la línea base dejaba un extra abajo, por
  eso el ícono parecía subido). Con la regla nueva la caja mide 16×16.

## 2026-10-03 · Modales: sin blur en el fondo (parpadeo al abrir y cerrar)

- `components.css`: se quitó `backdrop-filter: blur(4px)` de
  `.gp-modal-overlay`. Chrome re-pintaba el blur del fondo cuando la página
  cambiaba debajo (el loader cambia la altura de `main` al confirmar), y eso
  se veía como un parpadeo. El fondo sigue oscuro (`rgba(0,0,0,.7)`).
- Verificado en un harness con `FloatingDialog` idéntica: el overlay se monta
  una sola vez y se desmonta con su animación de salida, sin remontarse. Por
  eso el arreglo apunta al blur y no al `AnimatePresence`. Otros
  `backdrop-filter` del proyecto (badges, nav, banner de predicción) no se
  tocaron.

## 2026-10-05 · Prácticas (FP1–FP3): colección, carga en RaceForm y panel

- Nueva colección `Practice_Sessions` (`id_circuit`, `year`, `name` FP1/FP2/FP3, `date_utc`). Se guarda en UTC igual que `date_race`.
- Backend: `GET /api/practice-sessions?year=&circuitId=` (público) y `PUT /api/dashboard/practice-sessions/:circuitId/:year` (admin, reemplaza las prácticas de ese circuito y año). Servicio `services/practiceSessions.services.js`, controlador y rutas `practiceSessions.api.*`.
- `RaceForm.jsx`: sección «Prácticas». Se ingresa en hora del circuito y se convierte a UTC con luxon al guardar. Solo se reemplazan si el admin las tocó.
- Calendario: las prácticas aparecen como grupo «Prácticas» (Práctica 1–3, 60 MIN.). Sin datos cargados, el grupo no aparece.
- Clasificación sprint: `name` `SQ` en `Practice_Sessions` (solo fines de semana sprint). El calendario la muestra en «Fin de semana sprint» (45 MIN.) y reemplaza a la regla por fecha si existe.
- Carga 2026: script `back/scripts/import-practice-sessions-2026.js` (sin `--apply` simula) con datos de `back/data/practice-sessions-2026.json`. Valida cada clasificación contra `Races` antes de guardar: 23 GP, 23 FP1, 17 FP2, 17 FP3 y 6 SQ.
- Corregido en `RaceForm.jsx`: las prácticas guardadas se veían con fecha vacía. El formato de Luxon necesita la `T` entre comillas (`'T'`); sin eso la fecha salía corrupta y el `datetime-local` la mostraba en blanco.
- Corregida la zona del circuito de Australia: `Australia/Adelaide` → `Australia/Melbourne`.
- Detalle en `rules/features/practicas.md`.

## 2026-10-04 · Calendario: clasificación mal rotulada como carrera


- En `points_system` la clasificación se guarda como `qualifying` (no `qualy`);
  el panel la mostraba como «Carrera». `CalendarCard.jsx` ahora normaliza ambos
  valores (`normalizeType`).

## 2026-10-04 · Calendario: estado «Próximo» morado y país más grande

- La próxima carrera muestra «Próximo» en morado hasta su fecha de inicio (en
  la zona del circuito). Desde esa fecha pasa a «En curso», también morado. Las
  siguientes siguen en rojo con «Próximo».
- Tamaño de país y bandera aumentado en la tarjeta.

## 2026-10-04 · Calendario: títulos de grupo y duraciones genéricas

- El panel agrupa las sesiones en «Fin de semana sprint» (solo si hay sprint) y
  «Clasificación y carrera». La clasificación anterior al sprint se muestra como
  «Clasificación sprint».
- Duraciones genéricas por tipo (`DURATION` en `CalendarCard.jsx`): práctica 60
  MIN., clasificación 60 MIN., clasificación sprint 45 MIN., sprint 35 MIN.,
  carrera 2 HS.
- El título «Prácticas» queda pendiente: aparece cuando existan los datos de
  prácticas.

## 2026-10-04 · Calendario: alineación a la izquierda y duración por sesión

- La página de calendario tiene `text-center` en la sección y las tarjetas lo
  heredaban (nombre de circuito y filas de sesión quedaban centradas). `.cal-card`
  ahora tiene `text-align: left`; la fecha sigue centrada.
- Duración por tipo de sesión en `CalendarCard.jsx` (`SESSION_DURATION`):
  carrera 2 HS., sprint 35 MIN., clasificación 60 MIN. Son valores aproximados
  mientras la base no guarde la duración real.

## 2026-10-04 · Calendario: tarjetas nuevas con panel de sesiones

- Nuevo `components/calendar/CalendarCard.jsx` y `assets/styles/calendar.css`
  (prefijo `cal-`). `Calendar.jsx` renderiza estas tarjetas en dos columnas.
- Riel con el número de ronda (`1º`, `2º`…), fecha con estado centrado debajo
  del mes (`Finalizado` / `En curso` / `Próximo`), fechas siempre con dos cifras.
- El reloj abre el panel de sesiones con altura animada (`grid-template-rows`),
  el ícono gira a X y las filas entran con un fade escalonado. Con
  `prefers-reduced-motion` no hay animación.
- Cada tarjeta tiene su propio switch «Mi tiempo / Tiempo de circuito»: cambiar
  una no afecta a las demás. El estado no se guarda al recargar.
- Las sesiones que se muestran son las de `Races` (carrera, sprint y
  clasificación). Las prácticas y la duración todavía no están: quedan para la
  siguiente etapa (colección de prácticas y carga en `RaceForm`).
- Las clases viejas del calendario (`.race-date`, `.schedule-overlay`, etc.) en
  `components.css` ya no se usan; sacarlas queda pendiente.

## 2026-10-03 · Botones «Volver a…» sin forma de botón

- `components.css`: `.breadcrumb-link` pasa a solo texto con flecha (sin
  fondo, borde ni padding). En hover queda el cambio a blanco y un
  desplazamiento de 3px.

## 2026-10-03 · Historial de otro usuario: el loader espera también las estadísticas

- `PredictionHistory.jsx`: `getUserStats` se pedía con `.then` sin esperarlo,
  así que el loader se apagaba antes de que llegaran los datos del usuario
  (cabecera con nombre, predicciones, aciertos y puntos). Ahora historial y
  estadísticas se piden juntos con `Promise.all` y el loader se oculta cuando
  están los dos. Si las estadísticas fallan, se loguea y el historial se muestra
  igual.

## 2026-10-03 · Modales sin framer-motion (entrada y salida con CSS)

- Nuevo hook `hooks/useModalPhase.js` (`open` / `closing` / `closed`): al
  cerrar espera 200ms antes de desmontar, para que la salida se vea.
- `FloatingDialog`, `FloatingChangePassword` y `FloatingEditProfile` pasan a
  transiciones CSS (`.gp-modal-overlay--css`, keyframes `gp-modal-*` en
  `components.css`). `FloatingEditProfile` pierde el leve desplazamiento
  vertical de su entrada: ahora es solo escala.
- `FloatingPredictionCompare`: modal de escritorio y drawer de mobile pasan a
  CSS con `useModalPhase`. El drawer mantiene el arrastre para cerrar, ahora
  con eventos de puntero (`onPointerDown/Move/Up`) sobre el tirador y el
  encabezado, sin framer-motion.
- `FloatingAlert` (toast) pasa a CSS (`.global-alert--css`, 300ms de salida).
- Todos los `Floating*` quedan sin framer-motion. Fuera de esa lista quedan
  `Reveal`, el podio y los drawers de `PredictionHistory` e `InformationPage`.
- Motivo: el parpadeo al confirmar predicciones y en la edición de carrera
  no se logró aislar; esta es la prueba para descartar framer como causa.

## 2026-10-03 · Podio: fotos en desktop del mismo tamaño que en mobile

- `podium.css`: se quitaron los overrides de `--podium-photo` del bloque
  `min-width: 992px` (130/160/120px). Ahora desktop hereda los de mobile:
  110px para 2º y 3º, 136px para el 1º. Las alturas de tarjeta en desktop
  no cambian.

## 2026-10-03 · Ranking: botón de acción de la fila a la izquierda del nombre

- `Ranking.jsx`: el botón de la fila (comparar en Gran Premio, historial en
  Global, que ocupa el mismo lugar) pasa antes del nombre, dentro de
  `.user-info`. Se movió en ambos modos para que quede igual en todas las
  filas.

## 2026-10-03 · Íconos Bootstrap Icons centrados verticalmente

- `globals.css`: `.bi { line-height: 1; }`. El `<i>` heredaba el
  `line-height` del body (1.5) y dejaba un strut de texto debajo del glifo,
  por eso parecía correrse hacia arriba dentro de botones y círculos (p. ej.
  el de comparar en el ranking). Verificado con captura ampliada 6x: el
  glifo pasa de quedar ~3px arriba a quedar centrado en un botón de 28px.
- Documentado en `diseno.md` (sección Iconos).

## 2026-10-03 · Ranking: modo, circuito y año en la URL + botón "Compartir"

- `Ranking.jsx`: el modo (`Global` / `Por Gran Premio`) ahora son `Link` con
  `?mode=global|grand_prix` (mismo criterio que los tabs del panel admin con
  `?tab=`), y el modo se lee de la URL (atrás/adelante funcionan). Circuito
  (`gp`) y año (`year`) también viajan en la URL: un effect los sincroniza con
  el estado con `replace`, solo si cambió.
- Botón "Compartir" (visible en modo Gran Premio con circuito elegido): copia
  la URL actual al portapapeles con `useAlert`. Va arriba del podio, alineado
  a la derecha, con icono `bi bi-share-fill` (Bootstrap Icons, como el resto
  de la app) y estilo `btn-outline-light` para diferenciarlo de los toggles.
- Los toggles `Global` / `Por Gran Premio` (ahora `Link`) llevan
  `text-decoration-none` para que no tengan subrayado de link.
- Decidido: el ranking **sigue requiriendo cuenta**. El link compartido solo
  lo abre quien tenga login. Nota técnica: `/api/users-stats` y
  `/api/ranking/circuit/...` no piden auth, pero `Ranking.jsx` llama primero
  a `getUserProfile()`, así que un anónimo recibe 401 y `apiFetch` lo manda a
  `/login`. Si más adelante se quiere público, hay que hacer opcional esa
  llamada y ocultar «Tu puesto» y «Comparar».

## 2026-09-29 · Ajustes al confeti CSS + brillo del podio también a CSS nativo

- `Confetti.jsx`/`podium.css`: al arrancar, las piezas se veían todas
  amontonadas arriba antes de empezar a caer — faltaba
  `animation-fill-mode: backwards` en `.confetti__piece`, así que durante
  el `animation-delay` de cada pieza se mostraba su posición de reposo
  (arriba, sin transformar) en vez de ya arrancar en el estado inicial del
  keyframe (arriba, invisible). Agregado.
- `Podium.jsx`/`podium.css`: el brillo (`.podium__shine`) usaba el mismo
  patrón de `framer-motion` + `repeat: Infinity` que el confeti, y tenía el
  mismo problema (no se veía nunca). Se pasó a CSS nativo igual que el
  confeti: `@keyframes podium-shine`, `animation-delay` distinto por puesto
  vía la variable CSS `--shine-delay` y la misma duración de ciclo (4.9s =
  1.4s de barrido + 3.5s de pausa) para los tres — como tienen el mismo
  período, quedan sincronizados para siempre y barren en orden
  1º → 2º → 3º en cada vuelta del loop, no solo la primera vez.

## 2026-09-29 · Confeti del podio: pasar el loop a CSS nativo (fix definitivo)

- El remount cada 6s (entrada de abajo) tampoco resolvió el problema: se
  verificó en vivo, 3 chequeos separados por varios segundos, que el
  `transform` de las piezas no cambiaba nunca (siempre en el frame final),
  a pesar de confirmar por el bundle desplegado (buscando el literal `KV=6e3`
  minificado) que el código del remount SÍ estaba corriendo en producción.
  Antes de eso también se descartó una falsa pista: comparar el hash del
  bundle local (Windows) contra el de Vercel (Linux) no es una forma válida
  de detectar staleness — esos hashes pueden diferir por plataforma aunque
  el código sea idéntico.
- Se sacó el loop del confeti de `framer-motion` (`repeat: Infinity`) por
  completo. `Confetti.jsx` ahora renderiza `<span>` planos (sin
  `motion.span`) con una animación CSS nativa: `@keyframes confetti-fall`
  en `podium.css`, `animation-iteration-count: infinite`, ángulo de
  rotación variable por pieza vía la CSS custom property `--confetti-spin`
  (seteada inline por pieza). Sigue respetando `useReducedMotion()`.
- Se sacó también el `useState`/`setInterval` del remount-cada-6s (ya no
  hace falta: el loop nativo no depende de React para seguir corriendo).
- Regla documentada en `diseno.md`: para loops infinitos puramente
  decorativos, usar CSS nativo en vez de `framer-motion` — es la única
  excepción a la regla general del proyecto de animar todo con
  `framer-motion`.

## 2026-09-29 · Confeti del podio: remontar periódicamente (salvaguarda)

- El fix de memoización (entrada de abajo) tampoco alcanzó: se instrumentó
  `Confetti.jsx` con logs temporales de render/mount y se confirmó en
  producción que cada instancia monta **una sola vez** y **no vuelve a
  re-renderizar ni desmontarse** — y aun así, con mount 100% limpio, la
  animación terminó igual congelada (`el.getAnimations()` vacío, estilo
  fijo en el último frame de la animación).
- No se logró aislar la causa real: el mismo código (memoizado, con
  `transform` en vez de `top`) corrió sin problema más de 20s seguidos en
  un harness aislado (esm.sh + React 18.3.1 + framer-motion 12, las mismas
  versiones del proyecto), pero se congela igual en la página real. Se
  descartan como causa: layout vs. transform, objetos recreados por render,
  y re-renders/remounts del componente.
- Se aplicó una salvaguarda pragmática en `Confetti.jsx`: las piezas se
  remontan cada `RESET_INTERVAL_MS` (6s) cambiando el `key` del contenedor
  vía `setInterval`. No es un fix de causa raíz — es una recuperación
  automática para que, pase lo que pase, el confeti no quede detenido para
  siempre. Se sacaron los logs de diagnóstico temporales.

## 2026-09-29 · Confeti del podio: memoizar `initial`/`animate`/`transition`

- El primer intento (cambiar `top` por `y`/`transform`) no resolvió el
  problema — confirmado en vivo con `el.getAnimations()` en DevTools: la
  pieza no tenía ninguna animación activa (array vacío), congelada con el
  estilo del último frame, incluso recién refrescada la página.
- Causa más probable: `Confetti.jsx` armaba los objetos `initial`/`animate`/
  `transition` de cada pieza inline en el JSX (nuevos en cada render), y
  `Podium.jsx` hacía lo mismo para `.podium__shine`. Un objeto nuevo por
  render puede hacer que Framer Motion reinicie la animación; con varios
  renders seguidos (ej. `profile` → `stats` → `countriesMap`, cada uno con
  su propio `await` en el mismo efecto de `Ranking.jsx`) puede terminar
  cancelada sin volver a correr un segundo ciclo.
- Se movieron esos objetos a un `useMemo` junto con el resto de la pieza
  (`Confetti.jsx`) y a constantes de módulo (`Podium.jsx`,
  `SHINE_TRANSITION_BY_RANK`, mismo patrón que `CONFETTI_BY_RANK`), para que
  mantengan referencia estable entre renders.
- No se pudo reproducir el freeze exacto en un harness aislado (ni con el
  código viejo forzando 3 renders seguidos cerca del mount), así que esto es
  el diagnóstico mejor sustentado con la evidencia disponible, no una
  reproducción 100% confirmada — a verificar en vivo después de este deploy.
- Regla general documentada en `diseno.md` (sección Animaciones).

## 2026-09-29 · Corrección: el fix de alineación era el equivocado

- El diagnóstico de la entrada anterior (2026-09-28) estaba mal: los labels
  **sí** van centrados (`.gp-input-label` vuelve a `justify-content: center;
  text-align: center`, como estaba antes). Lo que realmente se veía corrido
  al centro era el **placeholder/valor del `CountrySelect`** ("Selecciona un
  país"), no el label.
- Causa real: los `<input>` (`.form-control`) tienen `text-align: start` por
  default del navegador y no heredan el `text-align: center` del contenedor
  `.text-center` (`.auth-section` en Login/Register) — por eso Nombre,
  Apellido, Email y Contraseña ya se veían bien. Pero los `<div>` que arma
  `react-select` para el placeholder/valor (`.react-select__placeholder`,
  `.react-select__single-value`) no tienen ese default y sí heredan el
  centrado del contenedor. Verificado con `getComputedStyle` en un HTML
  aislado (`agent-browser`) antes de tocar el CSS, para no repetir el
  diagnóstico apurado de la entrada anterior.
- Fix real: `text-align: left` en `.react-select__value-container`
  (`components.css`), que cubre placeholder/valor/input por herencia. No
  afecta a otros usos de `SearchableSelect` fuera de contenedores
  `.text-center` (ahí ya se comportaba bien, este `text-align: left` es
  redundante pero inofensivo).

## 2026-09-28 · Fix alineación de labels y botón deshabilitado en Register

- **Fix**: `.gp-input-label` (`components.css`) tenía `text-align`/
  `justify-content: center`, afectando a todos los formularios del proyecto
  (Login, Register, ForgotPassword, admin). Se notaba solo en labels cortos
  como "País" en `CountrySelect` dentro de `Register.jsx`. Se cambia a
  `flex-start`/`left` de forma global — consistencia real, no un parche
  puntual.
- **`Register.jsx`**: se evaluó agregar `LoaderCar` (pantalla de carga) entre
  la confirmación del modal y el redirect a `/login`; se descartó por ser un
  único request rápido y porque `Login.jsx` sigue el mismo flujo (confirmar →
  submit → toast + redirect) sin loader — agregarlo solo acá rompía la
  simetría. En cambio, se agrega estado `isSubmitting`: el botón "Crear
  cuenta" (`submit-btn`) se deshabilita mientras la request está en curso
  (evita doble submit), con estilo `.submit-btn:disabled` nuevo
  (`opacity: 0.6`, mismo criterio que `.gp-btn-confirm:disabled`).

## 2026-09-28 · Navegación directa en botones "F1 ACTUAL" y "TUTORIALES"

- `Nav.jsx`: los botones padre de los mega menús no navegaban a ninguna
  pantalla, solo desplegaban el submenú. Ahora, en **desktop**, el click
  navega directo a la opción más representativa (`F1 ACTUAL` → `/standings`,
  `TUTORIALES` → `/how-to-play`) usando `useNavigate`; el `hover` sigue
  abriendo el mega menú igual que antes. En **mobile** no se tocó nada: el
  click sigue solo abriendo/cerrando el acordeón.

## 2026-09-28 · Arreglar confeti congelado del podio y `confirmDialog` que rechazaba al cancelar

- **Confeti congelado (`Confetti.jsx`)**: en producción, el confeti del
  podio a veces dejaba de aparecer y no volvía ni refrescando — solo un
  remount (ej. buscar y borrar en Ranking) lo hacía volver. Confirmado con
  DevTools en vivo: las piezas quedaban con `top: '110%', opacity: '0'`
  fijo entre dos lecturas separadas por 1s, es decir, la animación
  `repeat: Infinity` corrió una vez y no volvió a repetir — comportamiento
  conocido de Chrome con animaciones de `top` (layout) en pestañas que
  estuvieron en segundo plano. Se cambió a animar `y` (`transform`) con
  valores fijos en px (`-24 → 320`) en vez de `top` en porcentaje; se
  documentó la regla general en `diseno.md`.
- **`DialogContext.jsx` (`confirmDialog`)**: al cancelar, la promesa hacía
  `reject(false)` en vez de `resolve(false)`. Los call-sites que hacían
  `const confirmed = await confirmDialog(...); if (!confirmed) return;`
  (Register, Predictions, Circuit/Team/Driver Create-Edit, RaceForm)
  quedaban con una promesa rechazada sin capturar al cancelar. Se cambió a
  `resolve(false)` y se ajustaron los call-sites que dependían del
  `reject` para abortar por `catch` (`Dashboard.jsx` x3, `Assignments.jsx`,
  `NotificationsTab.jsx`) para que ahora chequeen el `confirmed` resuelto
  en vez de depender de la excepción.

## 2026-09-24 · Extender `Reveal` a las tarjetas del calendario

- `Calendar.jsx`: las `article.calendar-item` de ambas columnas
  (`left-col`/`right-col`) ahora usan `Reveal` (delay escalonado por índice
  dentro de cada columna, así las dos tarjetas de una misma fila aparecen
  juntas).

## 2026-09-24 · Animación de aparición al hacer scroll (`Reveal`)

- Nuevo componente genérico `components/Reveal.jsx`: envuelve una sección o
  tarjeta y la anima con fade + `y` al entrar en viewport (`framer-motion`
  `whileInView`, `once: true`), respeta `useReducedMotion()`. Soporta `as`
  como tag string (`"section"`, `"article"`) o como componente con
  forwardRef (ej. `Link` de react-router), memoizado para no remontar el
  subárbol en cada render.
- Aplicado en `Home.jsx`: sección "¿Cómo funciona?", las 3 `info-card`
  (delay escalonado 0/0.1/0.2) y el `split-section` final. El hero queda
  sin animar por estar arriba del pliegue, y la sección de ranking queda
  sin envolver porque el `Podium` ya tiene su propia entrada animada.
- Aplicado en las grillas de tarjetas de `Drivers.jsx`, `Teams.jsx` y
  `Circuits.jsx`, con delay escalonado por índice
  (`Math.min(index * 0.05, 0.4)`).
- No se tocó `Ranking.jsx`/`Standings.jsx` (filas de tabla): sigue vigente
  la pausa de animación de filas acordada en la entrada anterior.

## 2026-09-24 · Sacar animación de filas de las tablas (por ahora)

- Se quita `AnimatePresence`/`motion.tr` de las 7 tablas (`Ranking.jsx`,
  `Standings.jsx` x2, `DriversTable`, `TeamsTable`, `CircuitsTable`,
  `RacesTable`, `UsersTable`); vuelven a ser `<tr>` planos, sin animación al
  filtrar. Después de probar `layout` (rompía, filas de costado) y
  `mode="popLayout"` (rompía distinto, filas a la esquina), el
  desvanecimiento solo tampoco convenció — se pausa la animación hasta
  definir un diseño que funcione bien.
- El podio que se oculta al buscar (`Ranking.jsx`/`Standings.jsx`) no se
  toca, sigue igual.
- Detalle en [diseno.md](./diseno.md).

## 2026-09-23 · Fix: filas que "vuelan" a la esquina al buscar

- Causa real del glitch reportado (filas deslizándose a la esquina superior
  izquierda): `mode="popLayout"` en `AnimatePresence`. Ese modo saca la fila
  saliente con `position: absolute` para que las demás se reacomoden antes de
  que termine de desvanecerse — pero un `<tr>` no admite `position: absolute`
  como layout de tabla válido, así que se desprende de la tabla y queda
  apilado en la esquina. Confirmado con una prueba aislada (React + Framer
  Motion) comparando ambos modos.
- Se saca `mode="popLayout"` de las 7 tablas (quedó solo `AnimatePresence`
  modo por defecto + fade en el `motion.tr`, sin `layout`).
- Detalle en [diseno.md](./diseno.md).

## 2026-09-23 · Ajustes de feedback: animación de filas, podio y filtros

- **Filas de tabla**: se saca la prop `layout` de `motion.tr` en las 7 tablas
  (se veía como si las filas se corrieran de costado al filtrar); queda solo
  el desvanecimiento (`opacity`).
- **Ocultar podio al buscar**: ahora también en `Ranking.jsx` (antes solo en
  `Standings.jsx`), mismo patrón `AnimatePresence`/`motion.div`.
- **Espaciado del podio**: la regla "más pegado a la tabla que al filtro"
  (antes solo en `Standings.jsx`) pasa a ser la regla **base** de
  `.ranking__podium` en `podium.css` — aplica en Home, Ranking y Standings
  por igual.
- **`Standings.jsx`**: el buscador vuelve a quedar pegado al selector de Año
  (mismo grupo, a la izquierda); el toggle Pilotos/Constructores queda solo,
  a la derecha (antes: Buscar pegado a los botones).
- Detalle en [diseno.md](./diseno.md).

## 2026-09-23 · Fix buscador admin, reorden en Campeonato y animación de filas

- **Fix**: el buscador del admin (`Dashboard.jsx`) no llegaba al borde derecho
  — al buscador (`.ranking-input-group`) le faltaba `w-100` para llenar el
  ancho reservado por `.admin-filters-right`. Regresión del cambio anterior
  (al unificar el buscador se perdió el `width:100%` que tenía el viejo
  `.ranking-search`).
- **`Standings.jsx`**: los filtros vuelven a reordenarse — Año queda solo a
  la izquierda; Buscar + los botones Pilotos/Constructores se agrupan a la
  derecha (antes: botones+Año a la izquierda, Buscar a la derecha).
- **Animación de filas al buscar**: toda tabla con buscador en vivo anima sus
  filas al aparecer/desaparecer por el filtro (`framer-motion`,
  `AnimatePresence`+`motion.tr`, fade 0.2s, respeta `prefers-reduced-motion`).
  Aplicado en `Ranking.jsx`, `Standings.jsx` y las 5 tablas del admin.
- Detalle en [diseno.md](./diseno.md).

## 2026-09-23 · Buscador único en todo el proyecto + ajustes en Campeonato

- **Buscador unificado**: se reemplaza el patrón "input + botón celeste
  'Buscar'" (que no hacía nada, porque el filtro ya se aplica al tipear) por
  el mismo componente que ya usaba `Standings.jsx`: `.ranking-input-group`
  con label "Buscar" y un `<input>` sin botón. Se actualizan `Ranking.jsx`,
  `PredictionHistory.jsx` y el buscador del admin (`Dashboard.jsx`); se
  eliminan las clases que quedaron sin uso (`.ranking-search`,
  `.ranking-search__input`, `.ranking-search__button` de `components.css`;
  `.search-bar`, `.btn-search` de `predictionHistory.css`). Nueva regla
  compartida `.ranking-input-group input[type="text"|"search"]` en
  `ranking.css` para que cualquier pantalla pueda usar este buscador sin
  clases propias.
- **`Standings.jsx`** (Campeonato de pilotos/constructores):
  - Los filtros se reordenan: botones Pilotos/Constructores + Año agrupados a
    la izquierda, buscador a la derecha (antes: botones — año — buscador,
    en ese orden, más separados).
  - Más espacio entre los filtros y el podio; menos espacio entre el podio y
    la tabla.
  - Al escribir en el buscador, el podio se oculta con una animación de
    colapso (`framer-motion`) para que la tabla filtrada quede visible sin
    scrollear; reaparece al vaciar el buscador. Respeta
    `prefers-reduced-motion`.
- Detalle en [diseno.md](./diseno.md).

## 2026-09-23 · Orden fijo filtros → podio → tabla

- Se fija un orden único para toda pantalla con podio: filtros/buscador
  arriba de todo, podio en el medio, tabla abajo.
- `Ranking.jsx`: el podio pasa de estar arriba de los filtros a estar debajo
  (mismo bloque de filtros, sin cambios internos).
- `Standings.jsx`: los botones Pilotos/Constructores (antes en su propia fila
  arriba del podio) se unifican dentro de `.standings-filters`, junto al año
  y el buscador, y todo ese bloque pasa a estar arriba del podio.
- Verificado en mobile y desktop (con Bootstrap real) que ninguna fila se
  rompe con el reacomodo.

## 2026-09-22 · Pills de piloto en constructores: trigrama y puntos destacados

- La columna "Pilotos" de constructores muestra el **trigrama** de cada
  piloto (antes el nombre completo), con el nombre completo como `title`
  (tooltip). El backend suma `trigram` a `findConstructorsStandings`.
- Los puntos de cada piloto se destacan en rojo (`--color-red`, texto suelto
  sin fondo/cápsula — primer intento con un chip de fondo se descartó por
  pedido explícito de no encerrarlos en un círculo/tag).

## 2026-09-21 · Mismo orden de columnas en pilotos y constructores

- Ambas tablas de `/standings` arrancan igual: Posición · Piloto/Escudería ·
  Puntos totales, y después el resto de columnas propias de cada una
  (Nacionalidad/Equipo Actual en pilotos; Pilotos en constructores). Antes
  "Puntos" iba al final en las dos, y con nombres distintos ("Pos."/"Puntos").

## 2026-09-21 · Tabla de constructores: escuderías en 0 y columna de pilotos

- `findConstructorsStandings` ya no filtra las escuderías con 0 puntos: se
  listan todas.
- Nueva columna **Pilotos** en la tabla: una pill por piloto del plantel
  actual de la escudería (mismo criterio que la tabla de escuderías del
  admin), con sus puntos de la temporada al lado. Estilo `.team-driver-pill`
  en `standings.css`, inspirado en `.admin-status-pill.pill-driver` del panel
  admin pero para la tabla pública.

## 2026-09-21 · Renombrar "Clasificación" a "Campeonato"

- Ítem del mega menú `Nav.jsx`: "CLASIFICACIÓN" → "CAMPEONATO".
- Títulos en `Standings.jsx`: "CLASIFICACIÓN DE PILOTOS" / "CLASIFICACIÓN DE
  CONSTRUCTORES" → "CAMPEONATO DE PILOTOS" / "CAMPEONATO DE CONSTRUCTORES".
  La ruta sigue siendo `/standings`.

## 2026-09-21 · Podio: sin borde en la foto y ajuste de alturas en desktop

- Se quita el borde blanco de `.podium__photo`.
- Primer ajuste: las tarjetas bajan de altura (330/290/280 → 210/240/200 según
  puesto) para acercar el nombre/puntos a la foto.
- Ajuste posterior: ese achique fue demasiado — con subtítulo (escudería,
  Standings) el texto quedaba pisando la foto, y sin subtítulo (Home/Ranking
  global) casi sin aire. Alturas finales 235/275/245 (pos3/pos1/pos2), que dan
  un margen prolijo en ambos casos (verificado con captura de ambos layouts).

## 2026-09-21 · Campeonato de constructores

- Se agrega la clasificación de constructores a `/standings` (toggle
  Pilotos/Constructores). Requirió un cambio de modelo: `Races.results` ahora
  guarda `team` por resultado (la escudería con la que corrió ese piloto esa
  carrera puntual), porque sumar por el equipo *actual* del piloto (como hace
  pilotos) da mal apenas hay un cambio de escudería a mitad de temporada —
  caso real detectado en la base al investigar esto.
- Nuevo `findConstructorsStandings(year)` en `back/services/teams.services.js`
  + endpoint `GET /api/standings/constructors`. `RaceForm.jsx` (vía
  `PredictionsForm.jsx`) suma un selector de escudería por resultado, sugerido
  a partir del equipo actual del piloto y editable.
- **Backfill de las 33 carreras ya cargadas (hecho)**: investigado ronda por
  ronda con fuentes reales (RacingNews365, Sky Sports, F1.com). Solo Hadjar y
  Lawson necesitaban un equipo distinto al "actual" de la base, por un
  reemplazo real de mitad de temporada (lesión de muñeca de Hadjar: Lawson lo
  reemplazó en Red Bull desde el GP de Países Bajos). Script de un solo uso,
  ya descartado tras aplicarse; `unresolvedResults` quedó en 0.
- Detalle completo: [features/clasificacion-pilotos.md](./features/clasificacion-pilotos.md).

## 2026-09-20 · Podio desktop: puntos en el renglón del nombre

- Desktop: bandera · nombre · puntos comparten fila (puntos a la derecha) y la
  escudería queda debajo del nombre. El nombre ahora puede partirse en dos
  líneas (nombre / apellido) en tarjetas angostas; entre 992 y 1199px la
  tipografía baja un poco.

## 2026-09-20 · Podio desktop: bandera a la izquierda del nombre

- Desktop pasa a usar la misma disposición que mobile: bandera a la izquierda
  del nombre y escudería alineada con el nombre; los puntos siguen abajo a la
  derecha. Bandera algo más chica (1.5rem) para no truncar el nombre.

## 2026-09-20 · Podio mobile: bandera a la izquierda del nombre

- En mobile la bandera pasa de estar junto a los puntos a ir a la izquierda del
  nombre (la escudería queda alineada con el nombre); los puntos van solos
  abajo. Desktop sin cambios.

## 2026-09-20 · Podio mobile: foto centrada y puntos a la izquierda

- En mobile los puntos quedaban "en el medio" de la tarjeta (alineados al borde
  de la columna de texto). Ahora la foto se centra verticalmente y los puntos
  van a la izquierda con la bandera al lado. Desktop sin cambios.

## 2026-09-20 · Fix: textos del podio pisados (mobile) y cortados (desktop)

- Mobile: la altura fija de la tarjeta comprimía nombre y escudería hasta
  taparlos cuando había subtítulo. Ahora `min-height` + `.podium__info` como
  grilla (bandera y puntos en la misma fila), sin elementos que se achiquen.
- Desktop: con tarjetas angostas el nombre se truncaba ("GEOR…"). El texto pasa
  a ocupar todo el ancho debajo de la foto y las tarjetas son algo más altas.

## 2026-09-20 · Podio reutilizable en Ranking y Clasificación de pilotos

- El podio del Home se extrae al componente `Podium` (`components/Podium.jsx`,
  estilos movidos de `home.css` a `assets/styles/podium.css`). Recibe `entries`
  genéricas, así sirve para usuarios y pilotos.
- Se agrega en: **Ranking** (modo Global y modo Por Gran Premio — cambia al
  elegir circuito/año), y **Clasificación de pilotos** (top 3 de la temporada
  elegida, con la escudería como subtítulo `.podium__subtitle`).
- `Home.jsx` pasa a usar el componente (sin cambios visuales).

## 2026-09-20 · Título del podio: "PUNTUACIÓN GLOBAL TEMPORADA {año}"

- Reemplaza "TOP 10 - PUNTUACIÓN GLOBAL" en el Home. El año se calcula solo con
  el nuevo helper `getSeasonYear` (`utils/helpers.js`): cambia al año nuevo recién
  cuando empieza su primera carrera, no cuando se cargan las fechas.
  Detalle en [logica.md](./logica.md).

## 2026-09-20 · Título del ranking del Home igual al de "¿Cómo funciona?"

- `.ranking__title` pasa a 24px / peso 400 / sin `letter-spacing` (mismo
  tratamiento que `.how-it-works__text h2`) y, desde 768px, `padding: 0 20px`
  para alinear su borde izquierdo con el texto de "¿Cómo funciona?".

## 2026-09-20 · Confeti también en el 2º y 3º del podio

- `Confetti` gana props `seed`, `speed` y `roundRatio` para variar cada
  instancia. Misma paleta de colores en las tres tarjetas (el podio se
  comparte; con colores propios por puesto el blanco/gris del 2º se perdía sobre
  el fondo plateado). 1º: mixto; 2º: círculos, más lentos; 3º: tiras, más rápidas.

## 2026-09-20 · Podio del Home: animaciones constantes

- Se quita el zoom de entrada de la foto de perfil.
- Nuevo brillo que barre cada tarjeta en loop (`.podium__shine`, `framer-motion`,
  desfasado por puesto) y confeti cayendo infinitamente en la tarjeta del 1º.
- Nuevo componente `Confetti` (`components/Confetti.jsx`), documentado en
  `componentes.md`. Ambos efectos se desactivan con `prefers-reduced-motion`.

## 2026-09-20 · Animaciones en el podio del Home (regla: framer-motion)

- Las tarjetas del podio (`Home.jsx`) pasan a `motion.div`: entrada escalonada
  al entrar en pantalla (fade + subida, 3º → 2º → 1º), foto con `scale` y
  elevación al hover. Respeta `prefers-reduced-motion` (`useReducedMotion`).
- Nueva sección "Animaciones" en `rules/diseno.md`: `framer-motion` es el estándar
  para animar UI en el proyecto.

## 2026-09-20 · Podio del Home como tarjetas estilo F1/F2

- El podio (`Home.jsx` + `home.css`) reemplaza escalones/pedestales por tres
  tarjetas inspiradas en los podios oficiales de F1/F2: fondo en degradé del
  color del puesto (`--color-pos1/2/3`) con rayas diagonales, posición `1º`
  arriba, nombre y **apellido** en un renglón, bandera, puntos grandes abajo y
  foto de perfil a la derecha.
- Mobile: tarjetas apiladas 1º · 2º · 3º. Desktop: 2º · 1º · 3º alineadas abajo,
  con el 1º más alto. Sin componentes nuevos.
- Ajuste: la foto de perfil pasa a ser un cuadrado con borde blanco y esquinas
  redondeadas (como en "Mi perfil") en vez de estirarse a todo el alto, para
  que las imágenes chicas no se pixelen. Queda anclada arriba a la derecha
  (no centrada verticalmente).

## 2026-09-20 · Podio del Home: escalones con luz de pista

- Nuevo look del podio (`home.css`, sin cambios en `Home.jsx`): los pedestales
  pasan de bloques de color sólido metalizado a paneles oscuros translúcidos
  con cara superior 3D (trapecio) y número/puntos en el color del puesto.
- Mismos tokens `--color-pos1/2/3`; sin componentes nuevos.
- Ajuste posterior: se quitó el foco de luz del 1º; nombre y apellido en un
  solo renglón; los puntos pasan debajo del nombre (más grandes) y el escalón
  queda solo con la posición (`Home.jsx` + `home.css`).

## 2026-09-20 · Podio del Home a todo el ancho con pedestales

- El podio de "TOP 10 - PUNTUACIÓN GLOBAL" (`Home.jsx`, estilos en `home.css`)
  pasa de tres avatares sueltos y centrados a una grilla de 3 columnas que ocupa
  todo el ancho del contenedor. Orden visual 2º · 1º · 3º.
- Cada puesto tiene avatar circular (bandera superpuesta en la esquina), nombre
  y un pedestal de distinta altura (1º más alto) con el número de posición
  grande y los puntos totales. Color del pedestal/borde por posición con los
  tokens existentes `--color-pos1/2/3`; el 1º suma un leve resplandor dorado.
- Un solo set de reglas responsive (mobile base + ajuste de tamaños en
  `min-width: 992px`); se eliminó la duplicación previa. Sin componentes nuevos.

## 2026-09-17 · Botones de historial/comparar con el diseño del botón de confirmar

- `.btn-row-action` (íconos "ver historial" y "comparar" del Ranking) pasa
  de ícono fantasma (sin fondo) a círculo sólido azul con ícono blanco
  (`#4c86b7`, hover `#357abd`) — el mismo diseño de color y fondo que
  `.submit-btn`/`SubmitButton`, el botón circular de confirmar que ya se
  usa en login, registro y predicciones.

## 2026-09-17 · Fix: labels en rojo no deseado + tabla rota en mobile

- **Fix de regresión**: al definir `--color-red` (commit anterior) dos
  labels que dependían de que esa variable estuviera *sin definir* (y por
  lo tanto heredaban el blanco del contenedor) pasaron a verse en rojo:
  `.status-label` del panel "Tu puesto" en `Ranking.jsx` y
  `.history-summary-label` del resumen de `PredictionHistory.jsx`. Se
  cambian ambos a `rgba(255,255,255,0.65)` explícito — un blanco atenuado
  pensado para captions sobre fondo oscuro, en vez de depender de que una
  variable quede sin resolver. `--color-red` se mantiene definida (la sigue
  usando el badge "VS" y `.auth-link-bold`, donde sí es el rojo buscado).
- **Fix: tabla de comparación rota en mobile**: la tabla de 6 columnas se
  achicaba con `1fr` hasta romperse en pantallas angostas (nombres
  cortados, última columna de puntos recortada fuera de la tarjeta). Se
  reemplaza por el mismo criterio que ya usa `ranking-table-container` en
  el resto del proyecto: la tabla obtiene un `min-width: 640px` y su
  contenedor (`.prediction-comparison-table-scroll`, nuevo wrapper en
  `PredictionComparisonTable.jsx`) scrollea horizontalmente en vez de
  achicar el contenido.
- **Mejora de diseño**: el badge "VS" crece (36px → 46px), suma borde
  blanco translúcido y sombra para destacar más. El subtítulo del GP
  (`.gp-compare-subtitle`) deja de ser solo el nombre y ahora muestra
  bandera del circuito + nombre + fecha del fin de semana (`getFlagEmoji` +
  `formatRaceDate`, ya usados en el resto del proyecto).
- Detalle: [features/ver-predicciones-otros-usuarios.md](./features/ver-predicciones-otros-usuarios.md).

## 2026-09-16 · Título rediseñado, cierre con Escape y bottom-sheet mobile en el comparador

- **`FloatingPredictionCompare`**: el título plano (`<h2>Comparar
  predicciones: X vs. Y</h2>`) se reemplaza por un encabezado tipo "VS"
  (`.gp-compare-title`: `{myLabel}` — círculo "VS" en `--color-red` —
  `{otherLabel}`), con el nombre del GP como subtítulo (`.gp-compare-subtitle`)
  una vez que se cargan los datos. Clases nuevas en
  `assets/styles/components.css`, junto a la familia `gp-modal-*`.
- **Cierre con Escape (desktop)**: nuevo hook `useEscapeKey(isActive,
  onEscape)` (`hooks/useEscapeKey.js`), aplicado en los 4 modales
  `Floating*` que comparten el patrón `gp-modal-overlay`/`gp-modal-card`:
  `FloatingDialog` (con `onCancel`), `FloatingEditProfile`,
  `FloatingChangePassword` y `FloatingPredictionCompare` (estos tres con
  `onClose`).
- **Bottom-sheet mobile en `FloatingPredictionCompare`**: por debajo de
  1200px de ancho (`isDesktop = window.innerWidth >= 1200`, mismo
  breakpoint/patrón que el drawer de `PredictionHistory.jsx`), el modal
  centrado se reemplaza por un panel que sube desde abajo (`framer-motion`,
  `drag="y"`, cierre por arrastre >100px u overlay). Reutiliza
  `.history-drawer-overlay` y `.drawer-handle` de `predictionHistory.css`
  (por eso ahora se importa ese CSS en el componente) y agrega clases
  análogas propias (`.gp-compare-drawer`, `.gp-compare-drawer-header`,
  `.gp-compare-drawer-body`) porque el contenido no es un `<aside>` de
  circuitos sino `SessionTabs` + `PredictionComparisonTable`. En desktop no
  cambia nada del flujo, solo el título.
- **Bugfix de revisión**: `--color-red` se usaba en varios lugares del
  proyecto (`globals.css` en `.status-label` del Ranking, y en
  `.history-summary-label` agregado en el cambio anterior) pero **nunca
  estaba definida** en `:root` — con el círculo "VS" nuevo (`background:
  var(--color-red)`) el problema se volvía visible (círculo transparente en
  vez de rojo). Se agrega `--color-red: #E10600` a `globals.css` (mismo
  valor que ya se usaba como fallback en `admin.css`), lo que de paso
  corrige el color de esos otros dos usos previos.
- **Ajuste de revisión**: `.gp-compare-name--me` (el nombre propio en el
  título "VS") usa `--color-login` (celeste claro, pensado para el modal
  oscuro); en el bottom-sheet mobile (fondo claro) se sobreescribe a
  `--color-confirm` para mantener contraste legible.
- Detalle: [features/ver-predicciones-otros-usuarios.md](./features/ver-predicciones-otros-usuarios.md).

## 2026-09-16 · Ajustes al comparador de predicciones

- **Ranking por GP**: el botón "Comparar" deja de ser una columna aparte y
  pasa a ser un ícono (`bi-arrow-left-right`, clase `.btn-row-action`) junto
  al nombre del usuario, en el mismo lugar donde el Ranking Global ya
  mostraba el ícono de "ver historial" (`bi-clock-history`) — ambos ahora
  comparten la misma clase CSS.
- **Tabla de comparación** (`PredictionComparisonTable`, modo con
  `otherSession`): se reordenan las columnas a Pos → Resultado real → Tu
  predicción → Puntos → Predicción del otro → Puntos (antes el resultado
  real iba después de las dos predicciones y los puntos de ambos quedaban
  agrupados al final). Se elimina el pintado en rojo de la fila completa
  (`no-match`) y las pills combinadas de puntos; ahora cada predicción
  errada se marca en rojo de forma individual por celda (`.cell-wrong`),
  para no confundir cuando un usuario acierta y el otro no en la misma fila.
- Detalle: [features/ver-predicciones-otros-usuarios.md](./features/ver-predicciones-otros-usuarios.md).

## 2026-09-16 · Resumen de usuario en el historial de predicciones

- `PredictionHistory.jsx` ahora muestra un panel (`.history-user-summary`,
  ancho 100%) debajo del subtítulo, antes del buscador/tabs: Usuario,
  Predicciones totales, Aciertos y Puntos totales — **solo al consultar el
  historial de otro usuario**, nunca en "Mi Historial". Usa
  `UsersServices.getUserStats(targetUserId)` (`GET /api/users/:id/stats`, ya
  sin restricción de ownership), pedido únicamente cuando hay `routeUserId`.
- Ajuste de copys: viendo a otro usuario, el label pasa de "Historial de
  {nombre}" a "Historial", y el subtítulo cambia a "Así fueron las
  predicciones de {nombre} en los anteriores GP" (antes usaba el mismo texto
  que "Mi Historial" para ambos casos).
- Estilos nuevos en `predictionHistory.css`: `.history-user-summary`,
  `.history-summary-item`, `.history-summary-label`, `.history-summary-value`.

## 2026-09-16 · Ver predicciones de otros usuarios (Ranking → historial y comparación)

- **Frontend**: dos entradas nuevas desde el Ranking para ver predicciones de
  otros usuarios (complementa el control server-side de la entrada anterior).
  - Ranking Global: ícono "ver historial" (`.btn-view-history`) en cada fila
    que navega a la nueva ruta `/prediction-history/:userId`, reutilizando
    `PredictionHistory.jsx` (ahora también soporta ver el historial de otro
    usuario vía `useParams`/`useLocation`, sin cambios de comportamiento para
    "Mi Historial").
  - Ranking por GP: columna de acciones con botón "Comparar" que abre el
    modal nuevo `FloatingPredictionCompare` (predicción propia vs. la del
    usuario elegido, para ese circuito).
  - Refactor: se extrajeron `SessionTabs` y `PredictionComparisonTable`
    (`front/src/components/predictions/`) desde el bloque duplicado
    (mobile/desktop) que tenía `PredictionHistory.jsx`, y se les sumó soporte
    opcional de comparación (`otherSession`/`otherLabel`, tabla de 5
    columnas) sin alterar el caso original de 4 columnas.
- Detalle completo: [features/ver-predicciones-otros-usuarios.md](./features/ver-predicciones-otros-usuarios.md).
- Componentes nuevos sumados a [componentes.md](./componentes.md):
  `SessionTabs`, `PredictionComparisonTable`, `FloatingPredictionCompare`.
- `npm run build` (front) compila sin errores.

## 2026-09-16 · Control server-side de visibilidad de predicciones ajenas

- **Backend**: hasta ahora el filtro de "sesión cerrada" para mostrar
  predicciones de otros usuarios era solo visual (frontend). Se agrega el
  control real en `back/services/predictions.services.js`:
  - `getUserPredictionHistory(userId, year, viewer)`, `findPredictionByUserAndRace(userId, raceId, viewer)`
    y `findPredictionsByUserId(userId, viewer)` ahora reciben un `viewer = { id, isAdmin }`
    y redactan/filtran las predicciones ajenas de sesiones que todavía no están
    cerradas (mismo criterio que `getSessionButtonStatus` del front).
  - `back/api/controllers/predictions.api.controllers.js` arma `viewer` desde
    `req.usuario` (`autenticado`) en `getHistoryByUserId`, `findByUserAndRace` y
    `findByUserId`.
- Detalle del criterio y las tres funciones: [logica.md](./logica.md#visibilidad-de-predicciones-ajenas-control-server-side).
- Probado contra la base real insertando y borrando una predicción temporal
  sobre una carrera sin resultados, confirmando redacción para viewers no
  dueños/no admin y visibilidad normal para dueño/admin/sesiones cerradas.

## 2026-09-16 · Agentes especializados de Claude Code

- `.claude/agents/grandpick-backend.md` y `.claude/agents/grandpick-frontend.md`:
  subagentes a nivel proyecto (quedan en el repo, no son de usuario) para
  trabajar en `back/` y `front/` respectivamente, cada uno con su propia
  arquitectura, convenciones y checklist de actualización de `rules/`.
- Documentado en `rules/estructura.md`.

## 2026-09-10 · Catálogo de componentes

- Nuevo `rules/componentes.md`: inventario de todos los componentes, contexts y
  hooks del front con sus props y notas de reuso.
- Convención agregada al `CLAUDE.md` y a `rules/README.md`: revisar el catálogo
  antes de crear un componente y sumar los nuevos al mismo.

## 2026-09-10 · Clasificación de pilotos

- **Backend**: nuevo endpoint público `GET /api/standings/drivers?year=` que arma
  la tabla de puntos del campeonato de pilotos a partir de los resultados
  cargados (`services/drivers.services.js` → `findDriversStandings`).
- **Frontend**: nueva vista `/standings` (`pages/Standings.jsx` +
  `assets/styles/standings.css`) con la tabla **Posición · Nombre · Nacionalidad ·
  Equipo Actual · Puntos**, reutilizando el diseño `ranking-*`.
- **Nav**: nuevo ítem **CLASIFICACIÓN** en el mega menú **F1 ACTUAL**.
- Regla: suman Carrera + Sprint; la Qualy no otorga puntos al campeonato.
- Detalle completo: [features/clasificacion-pilotos.md](./features/clasificacion-pilotos.md).
- **Docs**: se crea la carpeta `rules/` con la documentación viva del proyecto
  (estructura, diseño, lógica, features, este changelog).
