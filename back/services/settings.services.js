import { connectDB } from "./db.services.js"
import { ObjectId } from "mongodb";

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
// Pedido después: "estaría bueno poder decidir cuándo mostrar estos
// banners... programado para X día y hora... y sumar hasta X día" — en
// vez de un flag único, se guarda una AGENDA (`schedule`, array de
// entradas `{ id, phase, message, startsAt, endsAt }`) para poder
// dejar cargada de una vez toda la secuencia de la temporada baja
// (post-temporada → vacaciones → pre-temporada, cada una con su
// ventana de fechas). La fase efectiva en un momento dado es la de la
// entrada cuyo rango `[startsAt, endsAt)` contiene "ahora" (si hay
// superposición, gana la de `startsAt` más reciente); `endsAt` nulo =
// sin fecha de corte, sigue activa hasta que la reemplace una entrada
// posterior. Sin ninguna entrada activa, fase "none" (sin banner).
const SEASON_PHASE_KEY = "seasonPhase";
const SEASON_PHASES = ["none", "pre", "post", "vacaciones"];
const DEFAULT_SEASON_PHASE_MESSAGES = {
  pre: "La próxima temporada está en camino. ¡Prepará tus predicciones!",
  post: "La temporada terminó. ¡Gracias por participar, nos vemos pronto!",
  vacaciones: "Estamos de vacaciones. Volvemos con todo para la próxima temporada.",
};

let cachedPhase = null;
let cachedPhaseAt = 0;

function computeEffectivePhase(doc, now) {
  const active = (doc?.schedule || []).filter((e) => {
    const starts = new Date(e.startsAt);
    const ends = e.endsAt ? new Date(e.endsAt) : null;
    return starts <= now && (!ends || ends > now);
  });

  if (active.length === 0) return { phase: "none", message: "", image: null, entryId: null };

  active.sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));
  const current = active[0];
  return {
    phase: current.phase,
    message: current.message || DEFAULT_SEASON_PHASE_MESSAGES[current.phase] || "",
    // Pedido: "agregar lo de subir imagen por fase, que siempre se
    // utilice la misma... cuando vuelva a subir se reemplace" — UNA
    // imagen por FASE (no por entrada de la agenda), reusada por
    // todas las entradas de esa fase. Ver images.*.
    image: doc?.images?.[current.phase] || null,
    // Pedido: "no se entiende cuál está vigente" — qué entrada
    // puntual de la agenda es la vigente, calculado con la hora del
    // SERVIDOR (no la del navegador del admin: ya hubo un caso real
    // de reloj/zona horaria desincronizada en la compu del admin que
    // generaba falsos "no está vigente todavía"). El panel admin usa
    // esto para marcar "VIGENTE AHORA" sin confiar en su propio reloj.
    entryId: current.id,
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

// Admin: la agenda completa (pasada, vigente y futura), para gestionarla
// desde el panel. Sin cache — se pide poco (solo al abrir la tab).
// Incluye `activeEntryId` (cuál de las entradas es la vigente AHORA,
// según `computeEffectivePhase` contra la hora del servidor) para que
// el panel marque "VIGENTE AHORA" sin depender del reloj del admin.
async function getSeasonPhaseSchedule() {
  const doc = await settings.findOne({ key: SEASON_PHASE_KEY });
  const schedule = (doc?.schedule || [])
    .slice()
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  const { entryId: activeEntryId } = computeEffectivePhase(doc, new Date());
  return { schedule, activeEntryId };
}

async function addSeasonPhaseScheduleEntry({ phase, message, startsAt, endsAt, adminId }) {
  if (!SEASON_PHASES.includes(phase)) {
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

  const entry = {
    id: new ObjectId(),
    phase,
    message: message || DEFAULT_SEASON_PHASE_MESSAGES[phase] || "",
    startsAt: starts,
    endsAt: ends,
    createdAt: new Date(),
    createdBy: adminId,
  };

  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    { $push: { schedule: entry } },
    { upsert: true }
  );

  cachedPhase = null;
  return entry;
}

async function removeSeasonPhaseScheduleEntry(entryId) {
  await settings.updateOne(
    { key: SEASON_PHASE_KEY },
    { $pull: { schedule: { id: new ObjectId(entryId) } } }
  );

  cachedPhase = null;
}

export {
  getMaintenanceMode,
  setMaintenanceMode,
  isNotificationsSuppressed,
  getSeasonPhase,
  getSeasonPhaseSchedule,
  addSeasonPhaseScheduleEntry,
  removeSeasonPhaseScheduleEntry,
  getSeasonPhaseImages,
  setSeasonPhaseImage,
  SEASON_PHASES,
};
