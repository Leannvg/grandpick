# Estructura del proyecto

Monorepo con dos apps independientes más esta carpeta de documentación.

```
GrandPick/
├── back/     API REST (Node + Express + MongoDB nativo)
├── front/    SPA (React + Vite + React Router + Bootstrap 5)
└── rules/    Documentación viva (este directorio)
```

## Backend (`back/`)

Arquitectura por capas. El flujo de una request es:

```
routes/  ->  middleware/  ->  controllers/  ->  services/  ->  MongoDB
```

| Carpeta | Rol |
|---|---|
| `api/routes/*.api.routes.js` | Definición de endpoints y middlewares por ruta. Se montan todos en `/` desde `express.js`. |
| `api/controllers/*.api.controllers.js` | Adaptan req/res. No tienen lógica de negocio pesada; delegan en services. Usan `next(err)` para el `errorHandler`. |
| `services/*.services.js` | Lógica de negocio + acceso a datos. `db.services.js` expone `connectDB()` (singleton de `MongoClient`). |
| `schemas/schemas.js` | Validaciones con `yup` (auth, teams, drivers, circuits, races, perfil). |
| `middleware/` | `auth.middleware.js` (`autenticado`, `admin`), `errorHandler`, multer/cloudinary, validación de forms. |
| `jobs/` | Tareas programadas (notificaciones push, automatizaciones). |
| `express.js` / `server.js` | App de Express y arranque del servidor. |

### Convenciones backend

- Acceso a Mongo con el **driver nativo** (`mongodb`), sin ODM. Se usan
  `aggregate` con `$lookup` para "joins".
- Los `_id` de referencia se guardan como `ObjectId`.
- `connectDB()` devuelve la DB definida en la URI (`MONGO_URI`). En local la URI
  puede no incluir el nombre de la base (`.../GrandPick`).
- Endpoints públicos: listados de `drivers`, `teams`, `circuits`, `races`,
  `standings`. El resto exige `auth-token` (header).

## Frontend (`front/src/`)

| Carpeta | Rol |
|---|---|
| `pages/` | Vistas ruteadas. `pages/admin/` para el panel de control. |
| `components/` | Componentes reutilizables. `dashboardTabs/` y `dashboardForms/` para el admin. |
| `services/*.services.js` | Cliente HTTP. Todo pasa por `api.js` → `apiFetch()` (inyecta `auth-token`, maneja 401/403). |
| `context/` | Providers globales: `AlertContext`, `DialogContext`, `LoaderContext`, `NotificationsContext`. |
| `hooks/` | `usePagination`, `useCountry`, `useRedirectToTab`. |
| `assets/styles/` | CSS por vista + `globals.css` (tokens y layout base). |
| `utils/` | `helpers.js` (fechas, flags, parseo de errores), `cloudinary.js`. |
| `lab/` | Laboratorio de diseño (catálogo de componentes/tokens/patrones). Ver sección propia abajo. |

## Laboratorio de diseño (`front/lab.html` + `front/src/lab/`)

Catálogo visual de lo que ya existe en el proyecto (tokens, iconografía,
componentes reales, patrones de página, animaciones, librerías y una grilla
de las pantallas reales en vivo), para detectar inconsistencias de diseño y
evitar reinventar algo que ya está hecho. Entry point HTML separado
(`lab.html`, junto a `index.html`), con su propio `main.jsx` en `src/lab/`.

- **Cero impacto en producción**: `vite build` solo procesa el `input` por
  defecto (`index.html`); al no estar `lab.html` declarado en
  `build.rollupOptions.input` (no lo está, `vite.config.js` no lo toca),
  Vite nunca lo empaqueta ni lo copia a `dist/`. Solo es accesible
  localmente corriendo `npm run dev` → `http://localhost:5173/lab.html`.
  No está en `.gitignore`: se commitea como cualquier otro archivo, pero
  nunca se publica.
- Importa los componentes/estilos **reales** del proyecto (no son copias):
  `Podium`, `CalendarCard`, `SubmitButton`, `FloatingDialog`, `LoaderCar`,
  `PasswordInput`, etc., con datos de muestra locales. Si cambia el
  componente real, esta vista cambia sola.
- La sección "Pantallas" muestra las rutas reales en `<iframe>` (mismo
  origen, mismo dev server), escaladas con `transform: scale()` — no son
  capturas, así que tampoco se desactualizan.
- Datos hardcodeados en `src/lab/data/` (tokens, íconos usados, librerías):
  son una fotografía manual, no se generan solos. Si se agrega un token,
  ícono o librería nueva de uso recurrente, sumarla ahí también.
- Al armar un componente nuevo con estado que depende de posicionamiento
  CSS (`position: absolute` respecto al ancestro más cercano, como
  `LoaderSpinner`), el contenedor "specimen" del lab necesita
  `position: relative` — ya está puesto a nivel de `.lab-specimen-stage` en
  `lab.css`, pero tenerlo en cuenta si se arma un contenedor nuevo.
- **Pestaña "Cambios"** (primera solapa, `src/lab/sections/ChangelogSection.jsx`
  + `src/lab/data/changelog.js`): bitácora corta de la limpieza de
  consistencia visual (botones, colores, tablas, etc.), para que Leandro y
  Julieta arranquen con el mismo contexto sin leer
  `rules/registro-de-cambios.md` completo (que registra todo el proyecto,
  no solo esta cruzada puntual). **Regla** (también en `CLAUDE.md`): cada
  cambio de diseño/consistencia visual suma una entrada nueva en
  `changelog.js`, arriba de todo (orden cronológico inverso). Entrada:
  `{ date, title, summary }` — 2-3 líneas de qué cambió y por qué.
- **Pestaña "Prototipos"** (`src/lab/sections/PrototypesSection.jsx`):
  distinta de las demás — esas documentan patrones/componentes ya
  aprobados y reales; acá vive diseño **en evaluación todavía**, con datos
  mock (no pega contra el backend) y sin ningún componente de producción
  importándolo. Es el espacio para iterar un rediseño visual grande antes
  de decidir qué pasa al diseño real — regla acordada con el usuario:
  cambios de diseño con riesgo visual/de layout se prueban acá primero, no
  se suben a `main` directo. Los assets de muestra (fotos, etc.) viven en
  `src/lab/assets/` y se commitean igual que el resto del laboratorio
  (cero impacto en producción, pero así Julieta ve la misma foto de
  muestra sin pedirla).
  - Prototipo de **login/registro con Google + verificación de mail**
    (`sections/GoogleAuthPrototype.jsx` + `googleAuth.css`): 8 pantallas
    mock con las clases reales de auth. Variable de entorno **opcional**
    `VITE_GOOGLE_CLIENT_ID` en `front/.env` (ignorado por git): si está,
    muestra el botón oficial de Google; si no, un botón simulado. Ver
    [features/login-google.md](./features/login-google.md).
  - Prototipo de **Predicciones sin próximas carreras / fin de temporada**
    (`sections/SeasonEndPrototype.jsx` + `seasonEnd.css`): marco de página
    simulado (nav mock + hero + franja oscura + `Footer` real) con toggle
    Escritorio/Celular y alto de ventana, y un marco "Hoy" para comparar.
    Responsive con container queries sobre el marco (en producción pasan a
    `@media`). Ver
    [features/predicciones-sin-carreras.md](./features/predicciones-sin-carreras.md).
  - Ojo con `CountrySelect` en el lab: depende de una API externa con clave
    (`VITE_API_COUNTRIES`) y rompe la pantalla si falta `front/.env`; en los
    prototipos usar `SearchableSelect` con una lista fija.

## Agentes de Claude Code (nivel proyecto)

En `.claude/agents/` hay dos subagentes especializados, checkeados en el repo
(disponibles para cualquiera que abra el proyecto, no solo en esta máquina):

| Agente | Alcance | Cuándo usarlo |
|---|---|---|
| `grandpick-backend` | `back/` | Endpoints, controllers, services, schemas (yup), middlewares, lógica de negocio (puntos, carreras, predicciones). |
| `grandpick-frontend` | `front/` | Páginas, componentes, estilos, navegación, servicios de API del cliente, formularios del admin. |

Ambos arrancan leyendo `CLAUDE.md` + los docs de `rules/` relevantes a su capa,
y terminan actualizando `rules/` según corresponda (mismas reglas que la sesión
principal). Invocarlos con el tool `Agent` pasando `subagent_type` con el
nombre de arriba.

### Convenciones frontend

- Rutas en `App.jsx`. Las privadas se envuelven en `<ProtectedRoute>`.
- Los servicios exportan un objeto default con métodos + alias
  (`findAll` / `find`, `findById` / `findDriverById`, etc.).
- Estilos: se reutilizan clases existentes antes de crear nuevas (ver
  [diseno.md](./diseno.md)).
- Imágenes servidas desde Cloudinary vía `getImageUrl()`.
- Datos de países desde API externa `countrystatecity.in`, cacheados en
  `localStorage` (`useCountry` / `getCountries`).
- Datos que cambian poco pero no son estáticos (ranking global, ranking por
  Gran Premio) se cachean en memoria a nivel de módulo (una promesa guardada
  en una variable del archivo de servicio, sin `localStorage`: se limpia sola
  en cada F5, que alcanza como invalidación sin arriesgar mostrar algo de
  días atrás). Patrón: `UsersServices.getGlobalRanking()` /
  `PredictionsServices.getGrandPrixRanking()` (este último keyed por
  `circuitId_año`). Ver `rules/logica.md` (desempate del ranking global).
