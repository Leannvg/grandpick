import express from "express";
import * as SettingsController from "../controllers/settings.api.controllers.js";
import { autenticado, admin } from "../../middleware/auth.middleware.js";
import { multerControl } from "../../middleware/multer.middleware.js";

const route = express.Router();

route.route("/api/settings/maintenance-mode")
    .get(SettingsController.getMaintenanceStatus)
    .patch(autenticado, admin, SettingsController.updateMaintenanceMode)

route.route("/api/settings/season-phase")
    .get(SettingsController.getSeasonPhaseStatus)

route.route("/api/settings/season-phase/phases")
    .get(autenticado, admin, SettingsController.getSeasonPhasesConfig)

route.route("/api/settings/season-phase/phases/:phase")
    .put(autenticado, admin, SettingsController.setSeasonPhaseConfig)
    .delete(autenticado, admin, SettingsController.clearSeasonPhaseConfig)

route.route("/api/settings/season-phase/images")
    .get(autenticado, admin, SettingsController.getSeasonPhaseImages)

route.route("/api/settings/season-phase/images/:phase")
    .post(autenticado, admin, multerControl.single("image"), SettingsController.uploadSeasonPhaseImage)
    .delete(autenticado, admin, SettingsController.deleteSeasonPhaseImage)

export default route;
