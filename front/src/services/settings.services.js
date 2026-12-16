import { apiFetch } from "./api.js";

async function getMaintenanceMode() {
    return apiFetch("/api/settings/maintenance-mode");
}

async function updateMaintenanceMode(enabled, message) {
    return apiFetch("/api/settings/maintenance-mode", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, message }),
    });
}

export default {
    getMaintenanceMode,
    updateMaintenanceMode,
}
