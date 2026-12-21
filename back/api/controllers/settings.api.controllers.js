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
async function getSeasonPhaseStatus(req, res) {
  try {
    const { phase, message } = await settingsServices.getSeasonPhase();
    res.status(200).json({ phase, message });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function updateSeasonPhase(req, res) {
  try {
    const { phase, message } = req.body;

    await settingsServices.setSeasonPhase({
      phase,
      message,
      adminId: req.usuario.id,
    });

    res.status(200).json({ message: "Fase de temporada actualizada." });
  } catch (err) {
    const status = err.message?.startsWith("Fase inválida") ? 400 : 500;
    res.status(status).json({ message: err.message });
  }
}

export {
  getMaintenanceStatus,
  updateMaintenanceMode,
  getSeasonPhaseStatus,
  updateSeasonPhase,
};
