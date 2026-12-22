import * as settingsServices from "../../services/settings.services.js";
import * as tokenServices from "../../services/token.services.js";
import { resolveImage } from "../../middleware/helpers.middleware.js";
import { deleteFromCloudinary } from "./upload.api.controllers.js";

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
    const { phase, message, image } = await settingsServices.getSeasonPhase();
    res.status(200).json({ phase, message, image });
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
    const { schedule, activeEntryId } = await settingsServices.getSeasonPhaseSchedule();
    res.status(200).json({ schedule, activeEntryId });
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

// Pedido: "agregar lo de subir imagen por fase, que siempre se utilice
// la misma... cuando vuelva a subir se reemplace nada más, para no
// subir infinitas" — UNA imagen por fase (pre/post/vacaciones), no por
// entrada de la agenda. Reusa `resolveImage` (mismo helper que ya usa
// `CircuitForm`/`circuits.api.controllers.js` para `banner_img`): si
// ya había una imagen cargada para esa fase, la borra de Cloudinary
// antes de subir la nueva — nunca queda más de una por fase.
async function getSeasonPhaseImages(req, res) {
  try {
    const images = await settingsServices.getSeasonPhaseImages();
    res.status(200).json({ images });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function uploadSeasonPhaseImage(req, res) {
  try {
    const { phase } = req.params;
    if (!["pre", "post", "vacaciones"].includes(phase)) {
      return res.status(400).json({ message: `Fase inválida: ${phase}` });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No se cargó ninguna imagen." });
    }

    const currentImages = await settingsServices.getSeasonPhaseImages();

    const newImage = await resolveImage({
      file: req.file,
      currentImage: currentImages[phase],
      folder: "season-phase",
      defaultImage: null,
    });

    await settingsServices.setSeasonPhaseImage(phase, newImage, req.usuario.id);

    res.status(200).json({ message: "Imagen actualizada.", image: newImage });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function deleteSeasonPhaseImage(req, res) {
  try {
    const { phase } = req.params;
    if (!["pre", "post", "vacaciones"].includes(phase)) {
      return res.status(400).json({ message: `Fase inválida: ${phase}` });
    }

    const currentImages = await settingsServices.getSeasonPhaseImages();
    if (currentImages[phase]) {
      try {
        await deleteFromCloudinary(currentImages[phase]);
      } catch (e) {
        console.error("No se pudo borrar imagen de fase de Cloudinary:", e);
      }
    }

    await settingsServices.setSeasonPhaseImage(phase, null, req.usuario.id);

    res.status(200).json({ message: "Imagen eliminada." });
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
  getSeasonPhaseImages,
  uploadSeasonPhaseImage,
  deleteSeasonPhaseImage,
};
