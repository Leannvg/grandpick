# Predicciones: pantalla "sin próximas carreras" (fin de temporada)

**Estado**: Fase 1 (prototipo en el laboratorio) **hecha**. Fase 2 (llevarlo a
`Predictions.jsx`) **pendiente**, a la espera de aprobar el diseño.

## Por qué

Cuando no hay carrera para predecir, `/predictions` queda así: una caja
`.info-message` ("📭 No hay próximas carreras…") sin banner arriba, con el footer
flotando a mitad de pantalla y el degradado celeste del `body` asomando debajo.

### Cuándo pasa (y cuándo no)

`findCurrentOrNextRace` (`back/services/races.services.js`) devuelve `null` solo
si no hay ninguna carrera con `state != "Finalizado"` y
`date_race >= hoy - 14 días`. Es decir: **fin de temporada** o **calendario del
año siguiente todavía sin cargar**. No ocurre entre carreras (ahí devuelve la
siguiente, aunque falten meses).

### Causa raíz de lo "mal ubicado"

1. Sin carrera, `GpHeroBanner` (montado en `App.jsx`) no tenía qué mostrar → sin
   hero. **Actualización (2026-12-23, al mergear con `main`)**: Leandro agregó
   los banners de fase de temporada ([banner-fase-de-temporada.md](./banner-fase-de-temporada.md)):
   si un admin programó una fase vigente (pre/post/vacaciones), `GpHeroBanner`
   muestra ícono + título + mensaje (+ foto opcional) también en `/predictions`.
   Con fase `none` (nada vigente) sigue sin renderizar nada. El prototipo y las
   capturas de esta feature se hicieron contra ese caso (sin fase), antes de
   enterarme de ese cambio — ver "Integración con el banner de fase" abajo.
   **Actualización (2026-12-24)**: ese panel admin se eliminó por completo —
   `GpHeroBanner` ahora muestra un fallback 100% automático (fin de temporada /
   próxima en camino, según fechas reales de `Races`, sin imagen configurable)
   en vez de una fase elegida a mano. El conflicto de diseño de abajo queda
   resuelto solo: ya no hay "fase elegida por un admin" con la que competir.
2. `.main-content.hero-banner-content { flex-grow: 0 }` (`globals.css`). Se puso
   a propósito para que no apareciera un hueco celeste en pre-ventana (ver el
   comentario ahí), pero con una página corta el `<main>` ya no empuja al
   footer hacia abajo. **Sigue igual en `main`**: aun con el banner de fase
   arriba, `Predictions.jsx` muestra debajo el `.info-message` y el footer flota.

### Integración con el banner de fase (RESUELTO 2026-12-24 — ya no hay conflicto)

El panel admin de fases (pre/post/vacaciones) que motivaba esta sección se
eliminó por completo (ver la actualización arriba y
[banner-fase-de-temporada.md](./banner-fase-de-temporada.md)). `GpHeroBanner`
ahora muestra un fallback automático (fin de temporada / próxima en camino)
cuando no hay carrera, con el mismo lenguaje visual que este prototipo
(degradado + textura de bandera a cuadros, sin foto). Para la Fase 2 de este
prototipo, la opción más simple sigue en pie y ya no compite con nada: el
banner de arriba (`GpHeroBanner`, con su fallback automático) no se toca, y el
componente nuevo aporta solo lo de abajo en `/predictions` — franja oscura
`flex: 1` + "Tu temporada" + los 3 accesos, en lugar del `.info-message`.

## Fase 1 — Prototipo en el laboratorio (hecha)

- Archivos: `front/src/lab/sections/SeasonEndPrototype.jsx` + `seasonEnd.css`
  (prefijo `se-proto-`), montado en la pestaña **Prototipos**
  (`PrototypesSection.jsx`), a continuación de "Predicciones: cards tipo vidrio".
- Se ve en `npm run dev` → `http://localhost:5173/lab.html` → Prototipos. 100%
  mock, no entra en `vite build`.
- Controles del prototipo: **Pantalla** (Escritorio / Celular) y **Alto de la
  ventana** (760 px / 1400 px). Debajo de la propuesta hay un segundo marco
  "Hoy, en producción" con el mismo alto, para comparar (reproduce la captura:
  footer flotando + celeste abajo).
- Usa el `Footer` y `Reveal` reales, y las clases `gp-hero-proto__eyebrow` /
  `__title` (de `gpHero.css`).
- El responsive es con **container queries** sobre el marco (así el toggle
  Celular y el footer responden al ancho del marco, no al de la ventana). Al
  portarlo a producción hay que cambiar cada `@container se-proto (max-width: …)`
  por `@media` con los mismos cortes (767px / 991px).

### Decisiones de diseño (acordadas con el usuario)

- **Contenido**: aviso + "Tu temporada" + 3 accesos. No incluye podio de
  campeones (duplicaría el de Home/Ranking).
- **Fondo del hero**: siempre degradado sin foto (mismo fallback que
  `.gp-hero-banner--fallback`), con bandera a cuadros de motivo (CSS puro,
  `repeating-conic-gradient`, tenue, máscara radial desde la esquina superior
  derecha). Así no hace falta buscar la "última carrera del año" ni su
  `banner_img`.
- **Hero sin botones**: pedido previo del usuario de no duplicar CTAs/información.
  Las acciones viven en las tarjetas de abajo.
- **Alto del hero ~430px** (el banner real es 600px): acá no hay countdown ni
  selects debajo, y así hero + contenido entran en una pantalla de 1080p.
- **Franja oscura con `flex: 1`** (`.se-proto-below`): continúa el tono con el
  que termina el degradado del hero (mismo truco que
  `.gp-hero-proto__predict-below`: margen negativo + degradado de transición) y
  rellena hasta el footer a cualquier alto de ventana. Es lo que resuelve el
  footer flotante y que asome el celeste. Medido en el lab con 1400 px de alto:
  el footer termina pegado al borde inferior del marco (propuesta) vs. 897px
  arriba (hoy).
- **Copy**: el aviso es explícito ("No hay próximas carreras para predecir en
  este momento.") y el título aporta tono ("Bandera a cuadros"). **No promete
  ninguna notificación** de "te avisamos cuando arranque la temporada": no está
  implementada (mismo criterio que el cartel de pre-ventana de `GpHeroBanner`).
- **Animación** (regla del proyecto: `framer-motion`): entrada del hero (fade +
  `y`), `Reveal` escalonado en el panel y las tarjetas, `whileHover` con
  `transition` propia; respeta `useReducedMotion()`.
- **Fondo y textura aprobados tal cual** (feedback del usuario: "me gusta mucho
  cómo se ve con el banner sin foto y la textura de bandera a cuadros,
  mantengamos el diseño así").

### Acentos de color opcionales (en prueba)

Pedido: "agregar un poco de `--color-stat-sprint` (#FFCD56) y `--color-next`
(#D40000) en algún detalle, para probarlos". Se implementó como **dos
interruptores independientes** en la barra del prototipo ("Acentos de color"),
activados por defecto y solo sobre la propuesta (el marco "Hoy" no cambia).
Con los dos apagados queda el diseño base aprobado, idéntico. Clases:
`.se-proto-frame--yellow` / `--red` (`seasonEnd.css`, sección final). Se usan
los **tokens** de `globals.css`, no hex sueltos.

Criterio: pocos detalles, decorativos o de énfasis, nunca texto largo en rojo
(el sitio sigue siendo azul en ~95%).

- **Amarillo** (`--color-stat-sprint`; en el panel admin es el color del badge
  de la fase "vacaciones") → lo que es un logro: el número de **"Posición
  final"** (borde, fondo tenue y valor) y el **trofeo** de la tarjeta "Ranking
  final" (más su borde en hover).
- **Rojo** (`--color-next`, el de "próxima carrera"/chip "race" y el de las
  franjas del logo) → detalles de cierre: una **franja inclinada** bajo el
  título del hero (junto con una amarilla: dos franjas que recuerdan al logo) y
  una **marca inclinada** antes del título "Tu temporada".
- Cada color maneja su propia franja del hero: con uno solo activo se ve una
  sola; sin ninguno, no hay franjas.

Pendiente de decidir con el usuario: si se queda alguno de los dos acentos, los
dos o ninguno. Si se aprueban, en la Fase 2 pasan a CSS fijo (sin los
interruptores ni los modificadores `--yellow`/`--red`).

## Fase 2 — Llevarlo a producción (pendiente)

Solo si se aprueba el diseño:

1. Componente real (ej. `components/SeasonEnd.jsx` + CSS propio) y renderizarlo
   desde `Predictions.jsx` en la rama `raceChecked && race === null`, en lugar
   del `.info-message` actual. Sumarlo a [componentes.md](../componentes.md).
2. Hacer que `<main>` crezca en esta pantalla. Opciones: `:has()`
   (`.main-content.hero-banner-content:has(.se-page) { flex-grow: 1 }`; soportado
   en Chrome 105+, Safari 15.4+, Firefox 121+) o pasar una clase desde `App.jsx`.
   La propia franja oscura con `flex: 1` evita volver a ver el hueco celeste que
   motivó el `flex-grow: 0`.
3. Datos reales para "Tu temporada": `ranking.position/total`, `points`,
   `successes`, `predictions` de `getUserWithStats` (ver
   [estadisticas-perfil.md](./estadisticas-perfil.md)). `Predictions.jsx` ya
   pide el perfil (`UsersServices.getUserProfile()`); verificar si ese endpoint
   trae `stats` o si hace falta otro. El año de la temporada: el de la última
   carrera finalizada, o el año actual.
4. Enlaces reales con `<Link>` a `/prediction-history`, `/ranking`, `/how-to-play`
   (o `/f1-guide`) y `/calendar`.
5. Documentar en `diseno.md` el patrón "estado vacío con hero" si se aprueba.

### Fuera de alcance (anotado)

- Home y el resto del sitio ya tienen su cobertura para este estado con los
  banners de fase de temporada (`GpHeroBanner` / `NextRaceCTA`). Este diseño
  solo toca el cuerpo de `/predictions` (y el footer flotante, que sí afecta a
  cualquier página con `.hero-banner-content` y poco contenido, ej. Home sin
  carrera: conviene revisarlo con el mismo criterio).
