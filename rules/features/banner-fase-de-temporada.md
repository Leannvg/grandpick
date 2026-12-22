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

## Decisión 2: agenda de cambios, no un toggle único (SUPERADA por la decisión 5)

Pedido después: "estaría bueno poder decidir cuándo mostrar estos
banners... programado para X día y hora... y sumar hasta X día" — en
vez de un flag plano `{ phase, message }`, `seasonPhase` pasó a guardar
una **agenda** (`schedule`, array de `{ id, phase, message, startsAt,
endsAt }`), para poder dejar cargada de una sola vez toda la secuencia
de la temporada baja (post-temporada → vacaciones → pre-temporada,
cada una con su ventana de fechas) sin tener que volver a entrar al
panel en cada transición.

La fase **efectiva** en un momento dado (lo que ve un visitante AHORA)
se calculaba contra `now`, no se guardaba aparte: de las entradas cuyo
rango `[startsAt, endsAt)` contenía el momento actual, ganaba la de
`startsAt` más reciente (si había superposición); `endsAt` nulo = sigue
activa hasta que la reemplace una entrada posterior; sin ninguna
entrada activa, fase `"none"` (sin banner).

**Este modelo de N entradas libres por agenda se reemplazó un día
después por 3 slots fijos (uno por fase) — ver Decisión 5.** La regla
de "la fase vigente es la que tiene `now` dentro de su rango" se
mantiene igual, solo cambió el storage (de un array a 3 campos fijos).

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

## Backend (estado actual — ver Decisión 5 para el storage de `phases`)

- `back/services/settings.services.js`: key `seasonPhase` en
  `Settings` — `{ key, phases: { pre, post, vacaciones }, images: {
  pre, post, vacaciones } }`. Cada `phases.<fase>` es `{ message,
  startsAt, endsAt, updatedAt, updatedBy }` o no existe (fase "sin
  programar").
  - `getSeasonPhase()` → fase efectiva ahora mismo + `image` de esa
    fase (cache en memoria 5s, mismo patrón que `getMaintenanceMode`)
    — es lo único público.
  - `getSeasonPhasesConfig()` → las 3 fases con su config actual (o
    `null`), para el panel. Sin cache.
  - `setSeasonPhaseConfig(phase, { message, startsAt, endsAt }, adminId)`
    → valida el enum (`pre`/`post`/`vacaciones`, nunca `"none"`) y las
    fechas (`endsAt` debe ser posterior a `startsAt` si se manda),
    `$set` en `phases.<fase>` (reemplaza lo que hubiera — es upsert
    de ESA fase, no se acumula), invalida cache.
  - `clearSeasonPhaseConfig(phase)` → `$unset` de `phases.<fase>`,
    invalida cache. Vuelve a "sin programar" (el banner de esa fase
    deja de poder mostrarse).
  - `getSeasonPhaseImages()` → `{ pre, post, vacaciones }` (public_id
    de Cloudinary o `null` cada una), para precargar el panel.
  - `setSeasonPhaseImage(phase, imagePublicId, adminId)` → `$set` en
    `images.<fase>`, invalida cache.
- `back/api/controllers/settings.api.controllers.js`:
  `getSeasonPhaseStatus` (público, fase efectiva + imagen — nunca
  expone las otras fases a un visitante anónimo) +
  `getSeasonPhasesConfig`/`setSeasonPhaseConfig`/
  `clearSeasonPhaseConfig`/`getSeasonPhaseImages`/
  `uploadSeasonPhaseImage`/`deleteSeasonPhaseImage` (admin).
  `uploadSeasonPhaseImage` arma `currentImage` desde
  `getSeasonPhaseImages()[phase]` y se lo pasa a `resolveImage` — ahí
  vive el "reemplazar, no acumular".
- `back/api/routes/settings.api.routes.js`: `GET /api/settings/season-phase`
  (público) + `GET /api/settings/season-phase/phases` +
  `PUT/DELETE /api/settings/season-phase/phases/:phase` +
  `GET /api/settings/season-phase/images` +
  `POST/DELETE /api/settings/season-phase/images/:phase`
  (`multerControl.single("image")` en el `POST`, admin).

## Frontend

- `front/src/hooks/useNextRace.js`: `useSeasonPhase(enabled)` — pide
  solo la fase efectiva (`GET /api/settings/season-phase` →
  `{ phase, message, image }`) solo si `enabled`, para no pedirla en
  cada carga cuando ya hay una carrera real. **No cambió con la
  Decisión 5** — el contrato público es el mismo desde la Decisión 2.
- `GpHeroBanner.jsx`/`NextRaceCTA.jsx`: con `seasonPhase.image`
  cargada, usan una foto real de fondo (mismo `getImageUrl` que la
  foto de circuito, con overlay propio) en vez del degradado
  `--fallback`; sin imagen, mismo degradado + ícono de antes. Tampoco
  cambiaron con la Decisión 5.
- `front/src/components/dashboardTabs/SeasonPhaseTab.jsx`: ver
  Decisión 5 para el bloque "Agenda programada"; la sección "Imagen de
  fondo por fase" (3 filas, `UploadImage` reusado, "Guardar"/"Quitar")
  sigue igual, en su propio contenedor separado.

## Decisión 4: rediseño de UX del panel (texto invisible + sin contexto)

Pedido: "este formulario es muy poco intuitivo, no se entiende que
banner configuro, tampoco se entiende cuál está vigente o en uso
ahora, que imagen pertenece a cada fase y que frase se va a usar".
Causa raíz del primer problema: `body`/`.admin-dashboard` definen
`color: #fff` global, y los `<h3>`/`<strong>` que agregué dentro de
las tarjetas `.bg-white` no tenían color explícito — quedaban blanco
sobre blanco, invisibles (confirmado visualmente, ver "Probado"). Se
corrigió con `text-dark` en esos textos.

Además del fix de color, rediseño de fondo:

- **Vista previa en vivo** ("Así se ve ahora mismo"): reproduce
  exactamente lo que ve un visitante ahora (ícono + título + mensaje +
  imagen de fondo si hay, mismo degradado/overlay que
  `GpHeroBanner`/`NextRaceCTA`), en vez de solo un badge de texto.
  Responde directo a "no se entiende cuál está vigente".
- **`PhaseBadge`** (ícono + color por fase, mismo ícono que ya usa el
  sitio público — `bi-flag-fill`/`bi-trophy-fill`/`bi-sun-fill`,
  colores de tokens existentes `--color-login`/`--color-disabled`/
  `--color-stat-sprint`) repetido en la agenda, las imágenes y el
  form, para que sea obvio qué corresponde a qué fase sin tener que
  leer texto.
- **"VIGENTE AHORA"**: en vez de calcularlo en el navegador del admin
  (que ya tuvo un caso real de reloj/zona horaria desincronizada esa
  misma sesión, ver `rules/registro-de-cambios.md`), el backend
  calcula y expone `activeEntryId` (`getSeasonPhaseSchedule()` /
  `computeEffectivePhase`, con la hora del servidor) — el panel solo
  compara `entry.id === activeEntryId`, cero dependencia del reloj
  local.
- Fechas de fin sin valor ya no muestran "—" (ambiguo): ahora dicen
  explícitamente "sin fecha de fin (sigue hasta el próximo cambio)".

## Decisión 5: 3 slots fijos por fase, no una agenda libre de N entradas

Pedido: "me gustaría que se vean las 3 fases en agenda programada
como se ve ahora y que al presionar un botón de editar ahí se vea
para modificar todos los datos y no tener el formulario por abajo y
la carga de imágenes en otro contenedor". Se confirmó con el usuario
(pregunta explícita) que esto implicaba simplificar el modelo: en vez
de `schedule` (array de N entradas, pudiendo cargar dos ventanas de
la MISMA fase a la vez), `phases.<fase>` — **exactamente un slot por
fase** (`pre`/`post`/`vacaciones`), con a lo sumo una ventana
`{ message, startsAt, endsAt }` cada uno, o ninguna ("sin programar").
Se pierde poder cargar, por ejemplo, dos "vacaciones" en años
distintos a la vez — pero cubre el uso real visto hasta ahora
(post → vacaciones → pre, una vez cada una) con un modelo mucho más
simple de entender y editar.

`computeEffectivePhase` ahora itera las 3 fases en vez de un array:
de las que tienen `now` dentro de `[startsAt, endsAt)`, gana la de
`startsAt` más reciente (mismo criterio de desempate que antes, para
el caso raro de que dos fases se solapen por un error de carga).

UI (`SeasonPhaseTab.jsx`): la sección "Agenda programada" pasa a
mostrar **siempre las 3 fases** (antes: una lista que podía tener 0,
1 o N entradas, sin garantía de cubrir las 3). Cada tarjeta de fase
tiene un botón "Editar" (o "Programar" si esa fase no tiene nada
cargado) que abre el formulario de fechas/mensaje **inline, en esa
misma tarjeta** — ya no hay un formulario de "agregar" siempre visible
al final de la página. "VIGENTE AHORA" se simplifica también: ya no
hace falta el `activeEntryId` calculado por el backend (eso resolvía
"cuál de N entradas es la activa"); con 3 slots fijos alcanza con
comparar `currentPhase.phase === fase` directamente, sin ninguna
dependencia de fechas en el cliente. La sección "Imagen de fondo por
fase" queda en su propio contenedor separado, sin cambios, tal como
se pidió explícitamente.

## Qué NO se tocó

- No hay inferencia automática de fecha para elegir la fase — queda
  100% a criterio del admin, ver la decisión arriba.
- No se creó ningún mecanismo nuevo de subida de imágenes — se reusa
  `resolveImage`/Cloudinary tal cual ya funciona para `banner_img` de
  circuitos, incluida la lógica de reemplazo.

## Probado

- 3 slots fijos por fase + edición inline (Decisión 5): verificado
  visualmente en local con la misma técnica de siempre (ruta temporal
  `/test-season-phase-tab` + datos mock + `showStandby` hardcodeado,
  todo revertido antes de commitear, confirmado con `git diff` sin
  residuos). Capturas confirmaron las 3 tarjetas de fase siempre
  visibles (una con "VIGENTE AHORA" + borde verde, una con fechas
  cargadas y botón "Editar", una "Sin programar" con botón
  "Programar"), y que clickear "Editar" abre el formulario inline
  correctamente precargado (fechas convertidas de UTC a hora local del
  navegador, mensaje existente) dentro de esa misma tarjeta, sin
  ningún formulario separado al final de la página.
  `computeEffectivePhase()` sobre `phases` (en vez de `schedule`):
  prueba pura aparte con casos de límite (antes de la primera fase,
  dentro de cada una de las 3, mucho después de la última con `endsAt`
  nulo, ninguna fase configurada, doc vacío) — todos correctos.
- Rediseño de `SeasonPhaseTab.jsx` (fix de texto invisible + vista
  previa + `PhaseBadge` + "VIGENTE AHORA"): verificado visualmente en
  local con la misma técnica de siempre — una ruta temporal
  (`/test-season-phase-tab`) renderizando el componente con datos
  mock (sin pegarle a la API), más el hardcode temporal de
  `showStandby = false` (modo mantenimiento seguía activo en
  producción al momento de probar). Capturas confirmaron los títulos
  "Así se ve ahora mismo"/"Agenda programada"/"Imagen de fondo por
  fase"/"Programar un cambio de fase" ya visibles (antes blanco sobre
  blanco), el badge "VIGENTE AHORA" marcando la entrada correcta, y
  los `PhaseBadge` con ícono+color por fase en los tres lugares
  (agenda, imágenes, form). Ruta, import y mock se revirtieron antes
  de commitear (confirmado con `git diff`, sin residuos).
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
