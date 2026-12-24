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

export {
  getMaintenanceStatus,
  updateMaintenanceMode,
};
