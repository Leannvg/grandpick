import { connectDB } from "./db.services.js"

const db = await connectDB();
const settings = db.collection('Settings');

const MAINTENANCE_KEY = "maintenanceMode";
const DEFAULT_MAINTENANCE_MESSAGE = "Estamos preparando todo para la siguiente temporada. ¡Volvemos pronto!";

// Cache en memoria corta: getMaintenanceMode() se llama en casi cada
// request autenticado (ver autenticado() en auth.middleware.js), así que
// una lectura a Mongo por request sería un costo extra innecesario. La
// escritura (setMaintenanceMode) invalida la cache al toque, para que el
// toggle se vea de inmediato en todos lados sin esperar la ventana.
const CACHE_TTL_MS = 5000;
let cached = null;
let cachedAt = 0;

async function getMaintenanceMode() {
  const now = Date.now();
  if (cached && (now - cachedAt) < CACHE_TTL_MS) {
    return cached;
  }

  const doc = await settings.findOne({ key: MAINTENANCE_KEY });
  cached = {
    enabled: doc?.enabled || false,
    message: doc?.message || DEFAULT_MAINTENANCE_MESSAGE,
  };
  cachedAt = now;

  return cached;
}

async function setMaintenanceMode({ enabled, message, adminId }) {
  await settings.updateOne(
    { key: MAINTENANCE_KEY },
    {
      $set: {
        enabled: !!enabled,
        message: message || DEFAULT_MAINTENANCE_MESSAGE,
        updatedAt: new Date(),
        updatedBy: adminId,
      },
    },
    { upsert: true }
  );

  cached = null;
}

// Nombre propio (no inline en fcm.services.js) para que el día de mañana
// se pueda separar el flag de notificaciones del de standby del sitio
// cambiando solo esta función, sin tocar los call sites.
async function isNotificationsSuppressed() {
  const { enabled } = await getMaintenanceMode();
  return enabled;
}

// Pedido: "la home y predicciones quedan sin banner cuando no hay
// próxima carrera (terminó la temporada y todavía no cargamos la
// siguiente)" — fase elegida a mano por un admin (NO inferida por
// fecha: "vacaciones" es un concepto de calendario humano, no algo que
// salga limpio de los datos). "none" es el default y mantiene el
// comportamiento actual (sin banner).
//
// Pedido después (1): "estaría bueno poder decidir cuándo mostrar
// estos banners... programado para X día y hora... y sumar hasta X
// día" — se pasó de un flag único a una AGENDA de N entradas.
//
// Pedido después (2): "me gustaría que se vean las 3 fases... y que
// al presionar editar se vea para modificar todos los datos, sin el
// formulario por abajo" — la agenda de N entradas se simplifica a
// exactamente **3 slots fijos** (uno por fase: `phases.pre`,
// `phases.post`, `phases.vacaciones`), cada uno con a lo sumo una
// ventana `{ message, startsAt, endsAt }` o `null` (sin programar). Se
// pierde la posibilidad de cargar dos ventanas de la MISMA fase a la
// vez (ej. dos vacaciones en años distintos) a cambio de un modelo
// mucho más simple de editar — cubre el uso real visto hasta ahora
// (post → vacaciones → pre, una vez cada una).
//
// La fase efectiva en un momento dado es la de la fase cuyo rango
// `[startsAt, endsAt)` contiene "ahora" (si dos se solaparan por un
// error de carga, gana la de `startsAt` más reciente); `endsAt` nulo =
// sin fecha de corte, sigue activa indefinidamente. Si ninguna fase
// está en rango, fase "none" (sin banner).
const SEASON_PHASE_KEY = "seasonPhase";
const CONFIGURABLE_PHASES = ["pre", "post", "vacaciones"];
const DEFAULT_SEASON_PHASE_MESSAGES = {
  pre: "La próxima temporada está en camino. ¡Prepará tus predicciones!",
  post: "La temporada terminó. ¡Gracias por participar, nos vemos pronto!",
  vacaciones: "Estamos de vacaciones. Volvemos con todo para la próxima temporada.",
};

let cachedPhase = null;
let cachedPhaseAt = 0;

function computeEffectivePhase(doc, now) {
  const phases = doc?.phases || {};
  const active = CONFIGURABLE_PHASES
    .map((phase) => ({ phase, config: phases[phase] }))
    .filter(({ config }) => {
      if (!config?.startsAt) return false;
      const starts = new Date(config.startsAt);
      const ends = config.endsAt ? new Date(config.endsAt) : null;
      return starts <= now && (!ends || ends > now);
    });

  if (active.length === 0) return { phase: "none", message: "", image: null };

  active.sort((a, b) => new Date(b.config.startsAt) - new Date(a.config.startsAt));
  const current = active[0];
  return {
    phase: current.phase,
    message: current.config.message || DEFAULT_SEASON_PHASE_MESSAGES[current.phase] || "",
    // Pedido: "agregar lo de subir imagen por fase, que siempre se
    // utilice la misma... cuando vuelva a subir se reemplace" — UNA
    // imagen por FASE, reusada mientras esa fase esté configurada.
    image: doc?.images?.[current.phase] || null,
  };
}

// Pública (ver settings.api.controllers.js): lo que ve un visitante
// AHORA, ya resuelto contra la agenda — no expone el resto de la
// agenda (fechas futuras, mensajes todavía no vigentes).
async function getSeasonPhase() {
  const now = Date.now();
  if (cachedPhase && (now - cachedPhaseAt) < CACHE_TTL_MS) {
    return cachedPhase;
  }

  const doc = await settings.findOne({ key: SEASON_PHASE_KEY });
  cachedPhase = computeEffectivePhase(doc, new Date());
  cachedPhaseAt = now;

  return cachedPhase;
}

// Admin: imagen actual cargada por fase (`{ pre, post, vacaciones }`,
// cada valor un public_id de Cloudinary o null) — para precargar la
// vista previa en el panel y para saber cuál borrar al reemplazar.
async function getSeasonPhaseImages() {
  const doc = await settings.findOne({ key: SEASON_PHASE_KEY });
  return {
    pre: doc?.images?.pre || null,
    post: doc?.images?.post || null,
    vacaciones: doc?.images?.vacaciones || null,
  };
}

async function setSeasonPhaseImage(phase, imagePublicId, adminId) {
  if (!["pre", "post", "vacaciones"].includes(phase)) {
    throw new Error(`Fase inválida: ${phase}`);
  }

  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    {
      $set: {
        [`images.${phase}`]: imagePublicId,
        [`imagesUpdatedAt.${phase}`]: new Date(),
        [`imagesUpdatedBy.${phase}`]: adminId,
      },
    },
    { upsert: true }
  );

  cachedPhase = null;
}

// Admin: las 3 fases con su configuración actual (o `null` si esa fase
// todavía no se programó), para el panel. Sin cache — se pide poco
// (solo al abrir la tab).
async function getSeasonPhasesConfig() {
  const doc = await settings.findOne({ key: SEASON_PHASE_KEY });
  const phases = doc?.phases || {};
  return {
    pre: phases.pre || null,
    post: phases.post || null,
    vacaciones: phases.vacaciones || null,
  };
}

async function setSeasonPhaseConfig(phase, { message, startsAt, endsAt }, adminId) {
  if (!CONFIGURABLE_PHASES.includes(phase)) {
    throw new Error(`Fase inválida: ${phase}`);
  }

  const starts = new Date(startsAt);
  if (isNaN(starts.getTime())) {
    throw new Error("Fecha de inicio inválida");
  }

  let ends = null;
  if (endsAt) {
    ends = new Date(endsAt);
    if (isNaN(ends.getTime())) {
      throw new Error("Fecha de fin inválida");
    }
    if (ends <= starts) {
      throw new Error("La fecha de fin debe ser posterior a la de inicio");
    }
  }

  const config = {
    message: message || DEFAULT_SEASON_PHASE_MESSAGES[phase] || "",
    startsAt: starts,
    endsAt: ends,
    updatedAt: new Date(),
    updatedBy: adminId,
  };

  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    { $set: { [`phases.${phase}`]: config } },
    { upsert: true }
  );

  cachedPhase = null;
  return config;
}

// "Sin programar" de nuevo — no se borra el doc entero, solo esa fase.
async function clearSeasonPhaseConfig(phase) {
  if (!CONFIGURABLE_PHASES.includes(phase)) {
    throw new Error(`Fase inválida: ${phase}`);
  }

  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    { $unset: { [`phases.${phase}`]: "" } }
  );

  cachedPhase = null;
}

export {
  getMaintenanceMode,
  setMaintenanceMode,
  isNotificationsSuppressed,
  getSeasonPhase,
  getSeasonPhasesConfig,
  setSeasonPhaseConfig,
  clearSeasonPhaseConfig,
  getSeasonPhaseImages,
  setSeasonPhaseImage,
  CONFIGURABLE_PHASES,
};
