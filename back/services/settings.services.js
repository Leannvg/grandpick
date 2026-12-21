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
// siguiente)" — fase elegida a mano por un admin (mismo patrón que
// arriba, NO inferida por fecha: "vacaciones" es un concepto de
// calendario humano, no algo que salga limpio de los datos). "none" es
// el default y mantiene el comportamiento actual (sin banner).
const SEASON_PHASE_KEY = "seasonPhase";
const SEASON_PHASES = ["none", "pre", "post", "vacaciones"];
const DEFAULT_SEASON_PHASE_MESSAGES = {
  pre: "La próxima temporada está en camino. ¡Prepará tus predicciones!",
  post: "La temporada terminó. ¡Gracias por participar, nos vemos pronto!",
  vacaciones: "Estamos de vacaciones. Volvemos con todo para la próxima temporada.",
};

let cachedPhase = null;
let cachedPhaseAt = 0;

async function getSeasonPhase() {
  const now = Date.now();
  if (cachedPhase && (now - cachedPhaseAt) < CACHE_TTL_MS) {
    return cachedPhase;
  }

  const doc = await settings.findOne({ key: SEASON_PHASE_KEY });
  const phase = SEASON_PHASES.includes(doc?.phase) ? doc.phase : "none";
  cachedPhase = {
    phase,
    message: doc?.message || DEFAULT_SEASON_PHASE_MESSAGES[phase] || "",
  };
  cachedPhaseAt = now;

  return cachedPhase;
}

async function setSeasonPhase({ phase, message, adminId }) {
  if (!SEASON_PHASES.includes(phase)) {
    throw new Error(`Fase inválida: ${phase}`);
  }

  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    {
      $set: {
        phase,
        message: message || DEFAULT_SEASON_PHASE_MESSAGES[phase] || "",
        updatedAt: new Date(),
        updatedBy: adminId,
      },
    },
    { upsert: true }
  );

  cachedPhase = null;
}

export {
  getMaintenanceMode,
  setMaintenanceMode,
  isNotificationsSuppressed,
  getSeasonPhase,
  setSeasonPhase,
  SEASON_PHASES,
};
