# Banner de fin/inicio de temporada (100% automático)

Pedido: "quiero sacar 100% el panel de fase de temporada... solamente
que se ponga un banner de finalización de temporada cuando la última
carrera del año termine y que aparezca el banner de la primera carrera
de la próxima temporada 2 semanas antes de empezar, que sea automático
según fecha actual". Reemplaza por completo el sistema anterior (panel
admin con 3 fases elegidas a mano — ver "Historia" al final): ya no hay
ningún dato configurable ni panel admin para esto, todo sale de fechas
reales del calendario (`Races`).

## Por qué pasaba esto

`GpHeroBanner.jsx` y `NextRaceCTA.jsx` dependen de `useNextRace()` →
back `findCurrentOrNextRace()` (`back/services/races.services.js`), que
devolvía `null` si no había ninguna carrera futura cargada. Ambos
componentes hacen `if (!race) return null` — exactamente el estado de
fin de temporada, sin el calendario siguiente cargado todavía.

## Diseño: 2 estados, derivados de `Races`

- **`post`** ("Temporada finalizada"): desde que termina la última
  carrera jugada del año hasta el 31/12 de ese mismo año.
- **`pre`** ("Preparando la próxima temporada"): desde el 1/1 del año
  siguiente, mientras no haya una carrera dentro de los próximos 14
  días.
- **Carrera real** (banner de siempre, con foto/countdown/horarios): en
  cuanto hay una carrera futura cargada que cruza de temporada (año
  distinto al de la última jugada) y faltan **≤ 14 días** para que
  arranque, deja de mostrarse el fallback `pre` y aparece el banner real
  de esa carrera — "la primera carrera de la próxima temporada aparece 2
  semanas antes de empezar", pedido explícito del usuario.
- Un hueco DENTRO de la misma temporada (ej. receso de verano, mismo año
  que la última jugada) sigue mostrando la carrera real sin importar
  cuánto falte — sin cambios, como siempre. El gate de 14 días solo
  aplica al CRUCE de año.
- Se eliminó la fase "vacaciones" (receso a mitad de temporada): el
  usuario pidió explícitamente simplificar a estos 2 estados, sin pausa
  intermedia.
- Sin imagen configurable: diseño fijo (degradado + textura de bandera
  a cuadros), el mismo aprobado en el laboratorio para el prototipo de
  "fin de temporada" de Julieta (`front/src/lab/sections/
  SeasonEndPrototype.jsx`/`seasonEnd.css` — ver
  [predicciones-sin-carreras.md](./predicciones-sin-carreras.md)).
  Cero mantenimiento: nadie tiene que subir nada ni acordarse de
  programar fechas.

## Backend

- `back/services/races.services.js`:
  - `findLastPlayedRace(db)` (interna): última carrera con
    `state: "Finalizado"` y `date_race <= ahora`, la más reciente.
  - `findCurrentOrNextRace()`: sin cambios en su lógica de "actual o
    próxima dentro de los últimos 14 días", **salvo** un gate nuevo al
    final — si la carrera candidata es de un año posterior al de
    `findLastPlayedRace` (cruce de temporada) y faltan más de 14 días
    para que arranque, devuelve `null` en su lugar (para que se priorice
    el fallback automático de abajo).
  - `getSeasonStatus()` (nueva, pública): `{ phase: "none"|"post"|"pre", message }`.
    Sin última carrera jugada → `"none"`. Mismo año que la última jugada
    → `"post"`. Año posterior → `"pre"`. Mensajes fijos, no editables.
- `back/api/controllers/races.api.controllers.js` /
  `back/api/routes/races.api.routes.js`: `GET /api/races/season-status`
  (público, sin auth — un visitante anónimo también necesita verlo).

## Frontend

- `front/src/hooks/useNextRace.js`: `useSeasonStatus(enabled)` (antes
  `useSeasonPhase`) — pide `racesServices.getSeasonStatus()` solo si
  `enabled` (igual que antes, `GpHeroBanner`/`NextRaceCTA` la piden solo
  cuando `!race`).
- `GpHeroBanner.jsx` / `NextRaceCTA.jsx`: fallback con ícono (chip de
  vidrio, `bi-trophy-fill` para `post` / `bi-flag-fill` para `pre`) +
  título + mensaje, sobre el degradado `--fallback` de siempre más una
  textura de bandera a cuadros nueva (`.gp-hero-banner__phase-flag` /
  `.nr-cta__phase-flag`, `repeating-conic-gradient` enmascarado,
  **sin imagen nunca** — ya no hay upload de fotos por fase).
- `front/src/components/dashboardTabs/SeasonPhaseTab.jsx`: **eliminado**,
  junto con su tab "Fase de temporada" en `Dashboard.jsx` — no queda
  ningún panel admin para esto.

## Base de datos

Se borró el documento `Settings` con `key: "seasonPhase"` (y cualquier
imagen de Cloudinary que hubiera quedado asociada) con un script de
limpieza única (`back/scripts/remove-season-phase-settings.js`,
idempotente). No queda ningún dato de este feature en la base —
`getSeasonStatus()` no lee ni escribe `Settings`, solo `Races`.

## Qué NO se tocó

- `Predictions.jsx` sigue mostrando su propio `.info-message` "no hay
  próximas carreras" cuando `race === null` — el prototipo de reemplazo
  de esa pantalla (Julieta, laboratorio) sigue pendiente de Fase 2, ver
  [predicciones-sin-carreras.md](./predicciones-sin-carreras.md). Ese
  prototipo ya no tiene conflicto de diseño con este banner (el panel
  admin que lo generaba ya no existe).

## Probado

- Gate de cruce de temporada + `getSeasonStatus()`: verificado contra
  los datos reales de producción (solo lectura, sin mutar nada) —
  última carrera jugada Abu Dhabi 2026-12-06 (Finalizado), sin ninguna
  carrera 2027 cargada todavía → hoy devuelve `post`, como se espera.
  Forzado temporalmente (en el código, revertido antes de commitear) el
  resultado a `pre` para verificar visualmente ese estado también.
- Verificación visual con capturas (`agent-browser`) de ambos estados
  (`post`/`pre`) en Home (`GpHeroBanner`) y en otra página
  (`NextRaceCTA`, `/calendar`): ícono, título, mensaje y textura de
  bandera a cuadros se ven correctamente en los dos casos. Para esto se
  apuntó el frontend local a la API local en vez de a producción
  (`front/.env`, gitignored) y se desactivó temporalmente el modo
  mantenimiento (`showStandby`, estaba activo en producción) — ambos
  cambios revertidos antes de commitear, confirmado con `git diff`.
- `node --check` en los archivos de back tocados, `npm run build` en
  front.
- Limpieza de base: `back/scripts/remove-season-phase-settings.js`
  ejecutado contra la base real — encontró y borró el documento viejo
  (esquema de la Decisión 2 original, `schedule` con una entrada de
  prueba, sin imágenes), verificado que ya no existe después de
  borrarlo.

## Historia (sistema anterior, reemplazado por completo)

Hasta este cambio, la fase se elegía a mano desde un panel admin
(`SeasonPhaseTab.jsx`), con 3 fases posibles (`pre`/`post`/`vacaciones`)
guardadas en `Settings` (`key: "seasonPhase"`) y una imagen opcional por
fase subida a Cloudinary. Pasó por 5 rediseños sucesivos (de un flag
único, a una agenda de N entradas, a una imagen por fase, a un rediseño
de UX por texto invisible, a 3 slots fijos con edición inline) antes de
reemplazarse enteramente por el enfoque automático de arriba. El detalle
completo de esas 5 decisiones y sus pruebas quedó en el historial de git
de este archivo (`git log -- rules/features/banner-fase-de-temporada.md`)
por si hace falta contexto de alguna decisión intermedia.
