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

## Backend

- `back/services/settings.services.js`: key `seasonPhase` en
  `Settings` — `{ key, schedule: [{ id, phase, message, startsAt,
  endsAt, createdAt, createdBy }] }`. `phase` uno de
  `"none" | "pre" | "post" | "vacaciones"` (`"none"` solo como
  resultado de "sin entrada activa", no se programa una entrada con
  esa fase).
  - `getSeasonPhase()` → fase efectiva ahora mismo (cache en memoria
    5s, mismo patrón que `getMaintenanceMode`) — es lo único público.
  - `getSeasonPhaseSchedule()` → agenda completa (admin), sin cache.
  - `addSeasonPhaseScheduleEntry({ phase, message, startsAt, endsAt, adminId })`
    → valida el enum y las fechas (`endsAt` debe ser posterior a
    `startsAt` si se manda), `$push` con `upsert`, invalida cache.
  - `removeSeasonPhaseScheduleEntry(entryId)` → `$pull` por `id`,
    invalida cache. No hay "editar" — se borra y se vuelve a cargar.
- `back/api/controllers/settings.api.controllers.js`:
  `getSeasonPhaseStatus` (público, fase efectiva solamente — nunca
  expone la agenda completa a un visitante anónimo) +
  `getSeasonPhaseSchedule`/`addSeasonPhaseScheduleEntry`/
  `removeSeasonPhaseScheduleEntry` (admin).
- `back/api/routes/settings.api.routes.js`: `GET /api/settings/season-phase`
  (público) + `GET/POST /api/settings/season-phase/schedule` +
  `DELETE /api/settings/season-phase/schedule/:entryId` (admin).

## Frontend

- `front/src/hooks/useNextRace.js`: `useSeasonPhase(enabled)` — pide
  solo la fase efectiva (`GET /api/settings/season-phase`, sin cambios
  en su forma `{ phase, message }`) solo si `enabled`, para no pedirla
  en cada carga cuando ya hay una carrera real. **El contrato público
  no cambió con la agenda** — `GpHeroBanner`/`NextRaceCTA` no se
  tocaron en esta vuelta, solo el lado de gestión admin.
- `GpHeroBanner.jsx`/`NextRaceCTA.jsx`: sin cambios respecto a la
  entrada anterior — mismo fallback (ícono + título + mensaje,
  reusando `.gp-hero-banner--fallback`/`.nr-cta--phase`) cuando
  `phase !== "none"`.
- `front/src/components/dashboardTabs/SeasonPhaseTab.jsx` (reescrito):
  ahora gestiona la agenda completa — lista de entradas programadas
  (fase, desde/hasta, mensaje, botón eliminar con `confirmDialog`) +
  formulario para agregar una nueva (selector de fase, `datetime-local`
  desde/hasta, mensaje con default por fase). Muestra además la fase
  efectiva actual como badge, de solo lectura (sale de la agenda, no
  se edita directo).

## Qué NO se tocó

- No hay inferencia automática de fecha para elegir la fase — queda
  100% a criterio del admin, ver la decisión arriba.
- No se agregaron fotos/ilustraciones nuevas — el fallback es el mismo
  degradado + ícono que ya usa el banner sin foto de circuito.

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
- `node --check` en los 3 archivos de back tocados, `npm run build` en
  front.

**No probado end-to-end con el panel admin real** (`SeasonPhaseTab` →
`POST/DELETE /api/settings/season-phase/schedule`) — mismo motivo que
otras entradas de esta sesión: escribir en `Settings` directo por
script, sin pasar por el panel, cae en la misma categoría que mutar
`maintenanceMode` por script (no se intentó, para no repetir un
bloqueo del clasificador de permisos por una acción equivalente). Los
endpoints se verificaron por lectura de código.
