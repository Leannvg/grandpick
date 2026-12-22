import * as settingsServices from "../../services/settings.services.js";
import * as tokenServices from "../../services/token.services.js";

// Pública: un visitante anónimo tiene que poder saber que el sitio está
// en mantenimiento ANTES de loguearse. Devuelve solo lo necesario para
// la pantalla de standby (nunca updatedAt/updatedBy).
async function getMaintenanceStatus(req, res) {
  try {
    const { enabled, message } = await settingsServices.getMaintenanceMode();
    res.status(200).json({ enabled, message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function updateMaintenanceMode(req, res) {
  try {
    const { enabled, message } = req.body;

    if (typeof enabled !== "boolean") {
      return res.status(400).json({ message: "enabled debe ser true o false" });
    }

    await settingsServices.setMaintenanceMode({
      enabled,
      message,
      adminId: req.usuario.id,
    });

    let revokedSessions = 0;
    if (enabled) {
      const { message: activeMessage } = await settingsServices.getMaintenanceMode();
      const io = req.app.get("io");
      revokedSessions = await tokenServices.revokeNonAdminSessions(io, activeMessage);
    }

    res.status(200).json({
      message: enabled
        ? `Modo mantenimiento activado. Se cerraron ${revokedSessions} sesiones de usuarios no administradores.`
        : "Modo mantenimiento desactivado.",
      revokedSessions,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// Pública: Home/Predicciones/resto de páginas necesitan saber qué fase
// mostrar cuando no hay próxima carrera, ANTES de loguearse incluso.
// Ya resuelta contra la agenda (settingsServices.getSeasonPhase) — no
// expone la agenda completa, solo lo vigente ahora mismo.
async function getSeasonPhaseStatus(req, res) {
  try {
    const { phase, message } = await settingsServices.getSeasonPhase();
    res.status(200).json({ phase, message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// Validaciones conocidas de settingsServices → 400; cualquier otra
// cosa (ej. Mongo caído) → 500.
const VALIDATION_PREFIXES = ["Fase inválida", "Fecha de inicio inválida", "Fecha de fin inválida", "La fecha de fin"];
function statusForError(err) {
  return VALIDATION_PREFIXES.some((p) => err.message?.startsWith(p)) ? 400 : 500;
}

// Admin: agenda completa (pasada/vigente/futura) para gestionarla.
async function getSeasonPhaseSchedule(req, res) {
  try {
    const schedule = await settingsServices.getSeasonPhaseSchedule();
    res.status(200).json({ schedule });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function addSeasonPhaseScheduleEntry(req, res) {
  try {
    const { phase, message, startsAt, endsAt } = req.body;

    const entry = await settingsServices.addSeasonPhaseScheduleEntry({
      phase,
      message,
      startsAt,
      endsAt,
      adminId: req.usuario.id,
    });

    res.status(200).json({ message: "Cambio de fase programado.", entry });
  } catch (err) {
    res.status(statusForError(err)).json({ message: err.message });
  }
}

async function removeSeasonPhaseScheduleEntry(req, res) {
  try {
    await settingsServices.removeSeasonPhaseScheduleEntry(req.params.entryId);
    res.status(200).json({ message: "Cambio de fase eliminado de la agenda." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export {
  getMaintenanceStatus,
  updateMaintenanceMode,
  getSeasonPhaseStatus,
  getSeasonPhaseSchedule,
  addSeasonPhaseScheduleEntry,
  removeSeasonPhaseScheduleEntry,
};
