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

export {
  getMaintenanceMode,
  setMaintenanceMode,
  isNotificationsSuppressed,
};
