import express from "express";
import * as SettingsController from "../controllers/settings.api.controllers.js";
import { autenticado, admin } from "../../middleware/auth.middleware.js";

const route = express.Router();

route.route("/api/settings/maintenance-mode")
    .get(SettingsController.getMaintenanceStatus)
    .patch(autenticado, admin, SettingsController.updateMaintenanceMode)

route.route("/api/settings/season-phase")
    .get(SettingsController.getSeasonPhaseStatus)

route.route("/api/settings/season-phase/schedule")
    .get(autenticado, admin, SettingsController.getSeasonPhaseSchedule)
    .post(autenticado, admin, SettingsController.addSeasonPhaseScheduleEntry)

route.route("/api/settings/season-phase/schedule/:entryId")
    .delete(autenticado, admin, SettingsController.removeSeasonPhaseScheduleEntry)

export default route;
