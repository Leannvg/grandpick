import express from "express";
import * as SettingsController from "../controllers/settings.api.controllers.js";
import { autenticado, admin } from "../../middleware/auth.middleware.js";

const route = express.Router();

route.route("/api/settings/maintenance-mode")
    .get(SettingsController.getMaintenanceStatus)
    .patch(autenticado, admin, SettingsController.updateMaintenanceMode)

export default route;
