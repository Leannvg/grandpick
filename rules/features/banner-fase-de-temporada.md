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

## Backend

- `back/services/settings.services.js`: nueva key `seasonPhase` en la
  colección `Settings` — `{ key, phase, message }`, `phase` uno de
  `"none" | "pre" | "post" | "vacaciones"` (`"none"` = default, sin
  cambio de comportamiento). `getSeasonPhase()` (cache en memoria 5s,
  mismo patrón que `getMaintenanceMode`) y
  `setSeasonPhase({ phase, message, adminId })` (valida el enum,
  upsert, invalida cache).
- `back/api/controllers/settings.api.controllers.js`:
  `getSeasonPhaseStatus` (público — Home es una página pública) y
  `updateSeasonPhase` (admin, 400 si la fase no es válida).
- `back/api/routes/settings.api.routes.js`:
  `GET/PATCH /api/settings/season-phase`.

## Frontend

- `front/src/hooks/useNextRace.js`: nuevo `useSeasonPhase(enabled)` —
  pide la fase solo si `enabled` (así no se pide en cada carga cuando
  ya hay una carrera real). Default `{ phase: "none", message: "" }`.
- `GpHeroBanner.jsx`: si `!race`, en vez de `return null`, si
  `seasonPhase.phase !== "none"` renderiza un hero simplificado (sin
  countdown/horarios/CTA de predecir) con ícono + título + mensaje,
  reusando `.gp-hero-banner--fallback` (el degradado que ya existía
  para cuando no hay foto de circuito — `--color-accent`/
  `--color-dark-blue`). Con `"none"` sigue devolviendo `null`, cero
  cambio de comportamiento si el admin no tocó nada. Mismo fallback
  para `variant="home"` y `variant="predictions"` (no tiene sentido
  diferenciarlos sin carrera real).
- `NextRaceCTA.jsx`: mismo criterio, con un fallback más chico dentro
  de su propia card `.nr-cta` (no tiene la estructura de hero con foto).
- Íconos por fase (Bootstrap Icons, cero assets nuevos): `bi-flag-fill`
  (pre), `bi-trophy-fill` (post), `bi-sun-fill` (vacaciones). Fotos
  reales quedan como posible mejora futura, no bloquean esto.
- `front/src/components/dashboardTabs/SeasonPhaseTab.jsx` (nuevo,
  tab "Fase de temporada" en `Dashboard.jsx`): selector de fase +
  textarea de mensaje editable por fase (precarga un mensaje default
  al cambiar de fase si no se escribió nada propio todavía).

## Qué NO se tocó

- No hay inferencia automática de fecha para elegir la fase — queda
  100% a criterio del admin, ver la decisión arriba.
- No se agregaron fotos/ilustraciones nuevas — el fallback es el mismo
  degradado + ícono que ya usa el banner sin foto de circuito.

## Probado

Verificado visualmente en local (dev server de Vite apuntando a la API
de producción) forzando temporalmente el valor default de
`useSeasonPhase` a `{ phase: "vacaciones", message: "..." }` y
`showStandby` a `false` (el modo mantenimiento estaba activo en vivo
al momento de probar) — confirmado el fallback en Home
(`GpHeroBanner`) y en una página distinta (`NextRaceCTA`, vía
`/calendario` → 404, pero el banner global se ve igual en cualquier
página). Ambos cambios temporales se revirtieron antes de commitear
(confirmado con `git diff`, sin residuos). `node --check` en los 3
archivos de back nuevos/tocados, `npm run build` en front.

**No probado end-to-end con el panel admin real** ni con el endpoint
`PATCH` real (mismo motivo que otras entradas de esta sesión: escribir
`seasonPhase` directo en Mongo por script, sin pasar por el panel,
cae en la misma categoría que mutar `maintenanceMode` por script —
no se intentó, para no repetir un bloqueo del clasificador de permisos
por una acción equivalente). El endpoint se verificó por lectura de
código (valida el enum, mismo upsert que `setMaintenanceMode`).
