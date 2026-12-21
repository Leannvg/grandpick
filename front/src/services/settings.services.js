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

async function getSeasonPhase() {
    return apiFetch("/api/settings/season-phase");
}

async function updateSeasonPhase(phase, message) {
    return apiFetch("/api/settings/season-phase", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase, message }),
    });
}

export default {
    getMaintenanceMode,
    updateMaintenanceMode,
    getSeasonPhase,
    updateSeasonPhase,
}
