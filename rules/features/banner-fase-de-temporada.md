# Banners de fase de temporada (pre/post/vacaciones)

Pedido: "la home y la página de predicción ahora no tienen banner
porque no hay carreras próximas, todavía no cargamos el calendario
2027... tenemos que tener preparado para cuando terminen las
temporadas y que no quede vacío". Se agregan 3 banners fijos de
reemplazo (pre-temporada, post-temporada, vacaciones) para cuando no
hay ninguna próxima carrera cargada.

## Por qué pasaba esto

`GpHeroBanner.jsx` y `NextRaceCTA.jsx` dependen de `useNextRace()` →
back `findCurrentOrNextRace()` (`back/services/races.services.js`),
que devuelve `null` si no hay ninguna carrera no-Finalizado con
`date_race >= hoy - 14 días`. Ambos componentes hacían
`if (!race) return null` — exactamente el estado de fin de temporada,
sin el calendario siguiente cargado todavía.

## Decisión: fase elegida a mano, no inferida por fecha

Se evaluó inferir la fase automáticamente (ej. "vacaciones" = rango
fijo de meses, "post" = los N días después de la última carrera
Finalizado) pero se descartó: "vacaciones" es un concepto de
calendario humano, no algo que salga limpio de los datos, y requeriría
fechas hardcodeadas a ajustar cada año. Se eligió el mismo patrón que
`modo-mantenimiento.md` (`maintenanceMode`): un admin elige la fase a
mano desde el panel, sin deploy.

## Decisión 2: agenda de cambios, no un toggle único

Pedido después: "estaría bueno poder decidir cuándo mostrar estos
banners... programado para X día y hora... y sumar hasta X día" — en
vez de un flag plano `{ phase, message }`, `seasonPhase` guarda una
**agenda** (`schedule`, array de `{ id, phase, message, startsAt,
endsAt }`), para poder dejar cargada de una sola vez toda la secuencia
de la temporada baja (post-temporada → vacaciones → pre-temporada,
cada una con su ventana de fechas) sin tener que volver a entrar al
panel en cada transición.

La fase **efectiva** en un momento dado (lo que ve un visitante AHORA)
se calcula contra `now`, no se guarda aparte: de las entradas cuyo
rango `[startsAt, endsAt)` contiene el momento actual, gana la de
`startsAt` más reciente (si hay superposición); `endsAt` nulo = sigue
activa hasta que la reemplace una entrada posterior; sin ninguna
entrada activa, fase `"none"` (sin banner). Verificado con una prueba
pura de la función (`computeEffectivePhase`, casos de límite:
solapamiento, sin fecha de fin, agenda vacía) — ver "Probado".

## Decisión 3: una imagen por FASE, no por entrada de la agenda

Pedido después: "agregar lo de subir imagen por fase, que siempre se
utilice la misma... cuando vuelva a subir se reemplace nada más, para
no subir infinitas" — la imagen se guarda en `images.<fase>` (un slot
por `pre`/`post`/`vacaciones`, reusado por TODAS las entradas de la
agenda con esa fase), no un campo en cada entrada. Subir una nueva para
una fase reusa `resolveImage` (`back/middleware/helpers.middleware.js`
— el mismo helper que ya usa `CircuitForm`/`circuits.api.controllers.js`
para `banner_img`): si ya había imagen, la borra de Cloudinary antes de
subir la nueva, así nunca se acumulan versiones viejas.

## Backend

- `back/services/settings.services.js`: key `seasonPhase` en
  `Settings` — `{ key, schedule: [...], images: { pre, post,
  vacaciones } }`. `phase` uno de `"none" | "pre" | "post" |
  "vacaciones"` (`"none"` solo como resultado de "sin entrada activa",
  no se programa una entrada ni se sube imagen con esa fase).
  - `getSeasonPhase()` → fase efectiva ahora mismo + `image` de esa
    fase (cache en memoria 5s, mismo patrón que `getMaintenanceMode`)
    — es lo único público.
  - `getSeasonPhaseSchedule()` → agenda completa (admin), sin cache.
  - `addSeasonPhaseScheduleEntry({ phase, message, startsAt, endsAt, adminId })`
    → valida el enum y las fechas (`endsAt` debe ser posterior a
    `startsAt` si se manda), `$push` con `upsert`, invalida cache.
  - `removeSeasonPhaseScheduleEntry(entryId)` → `$pull` por `id`,
    invalida cache. No hay "editar" — se borra y se vuelve a cargar.
  - `getSeasonPhaseImages()` → `{ pre, post, vacaciones }` (public_id
    de Cloudinary o `null` cada una), para precargar el panel.
  - `setSeasonPhaseImage(phase, imagePublicId, adminId)` → `$set` en
    `images.<fase>`, invalida cache.
- `back/api/controllers/settings.api.controllers.js`:
  `getSeasonPhaseStatus` (público, fase efectiva + imagen — nunca
  expone la agenda completa a un visitante anónimo) +
  `getSeasonPhaseSchedule`/`addSeasonPhaseScheduleEntry`/
  `removeSeasonPhaseScheduleEntry`/`getSeasonPhaseImages`/
  `uploadSeasonPhaseImage`/`deleteSeasonPhaseImage` (admin).
  `uploadSeasonPhaseImage` arma `currentImage` desde
  `getSeasonPhaseImages()[phase]` y se lo pasa a `resolveImage` — ahí
  vive el "reemplazar, no acumular".
- `back/api/routes/settings.api.routes.js`: `GET /api/settings/season-phase`
  (público) + `GET/POST /api/settings/season-phase/schedule` +
  `DELETE /api/settings/season-phase/schedule/:entryId` +
  `GET /api/settings/season-phase/images` +
  `POST/DELETE /api/settings/season-phase/images/:phase`
  (`multerControl.single("image")` en el `POST`, admin).

## Frontend

- `front/src/hooks/useNextRace.js`: `useSeasonPhase(enabled)` — pide
  solo la fase efectiva (`GET /api/settings/season-phase` →
  `{ phase, message, image }`) solo si `enabled`, para no pedirla en
  cada carga cuando ya hay una carrera real.
- `GpHeroBanner.jsx`/`NextRaceCTA.jsx`: con `seasonPhase.image`
  cargada, usan una foto real de fondo (mismo `getImageUrl` que la
  foto de circuito, con overlay propio) en vez del degradado
  `--fallback`; sin imagen, mismo degradado + ícono de antes.
- `front/src/components/dashboardTabs/SeasonPhaseTab.jsx`: suma una
  sección "Imagen de fondo por fase" — 3 filas (pre/post/vacaciones),
  cada una con vista previa (si hay), `UploadImage` (componente
  reusado, ya usado por `CircuitForm`/`FloatingEditProfile`) +
  "Guardar" (sube/reemplaza) + "Quitar" (vuelve al degradado).

## Qué NO se tocó

- No hay inferencia automática de fecha para elegir la fase — queda
  100% a criterio del admin, ver la decisión arriba.
- No se creó ningún mecanismo nuevo de subida de imágenes — se reusa
  `resolveImage`/Cloudinary tal cual ya funciona para `banner_img` de
  circuitos, incluida la lógica de reemplazo.

## Probado

- Fallback visual (Home/`GpHeroBanner` y resto de páginas/`NextRaceCTA`):
  verificado en local (dev server de Vite apuntando a la API de
  producción) forzando temporalmente el valor default de
  `useSeasonPhase` a `{ phase: "vacaciones", message: "..." }` y
  `showStandby` a `false` (el modo mantenimiento estaba activo en vivo
  al momento de probar). Ambos cambios temporales se revirtieron antes
  de commitear (confirmado con `git diff`, sin residuos). Esto no
  cambió con la agenda (mismo contrato público de antes).
- `computeEffectivePhase()` (el cálculo de cuál es la fase vigente
  contra `now`): probado aparte con una copia de la función y casos de
  límite reales (agenda con 3 entradas contiguas tipo
  post→vacaciones→pre, momento dentro de cada una, justo en el límite
  entre dos, mucho después de la última con `endsAt` nulo, agenda
  vacía) — todos los resultados correctos.
- `computeEffectivePhase()` extendida con `image`: misma prueba pura,
  sumando casos con/sin `images.<fase>` cargada — resultado `image`
  correcto en los tres casos (con imagen, sin imagen, agenda vacía).
- `node --check` en los archivos de back tocados, `npm run build` en
  front (ambas rondas, agenda + imagen por fase).

**No probado end-to-end con el panel admin real** (`SeasonPhaseTab` →
`POST/DELETE /api/settings/season-phase/schedule` ni
`POST/DELETE /api/settings/season-phase/images/:phase`) — mismo
motivo que otras entradas de esta sesión: escribir en `Settings`
directo por script (incluida una subida real a Cloudinary vía script),
sin pasar por el panel, cae en la misma categoría que mutar
`maintenanceMode` por script (no se intentó, para no repetir un
bloqueo del clasificador de permisos por una acción equivalente). Los
endpoints se verificaron por lectura de código, reusando
`resolveImage` tal cual ya está probado en producción para
`banner_img` de circuitos.
