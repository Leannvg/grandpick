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

async function getSeasonPhaseSchedule() {
    return apiFetch("/api/settings/season-phase/schedule");
}

async function addSeasonPhaseScheduleEntry({ phase, message, startsAt, endsAt }) {
    return apiFetch("/api/settings/season-phase/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase, message, startsAt, endsAt }),
    });
}

async function removeSeasonPhaseScheduleEntry(entryId) {
    return apiFetch(`/api/settings/season-phase/schedule/${entryId}`, {
        method: "DELETE",
    });
}

export default {
    getMaintenanceMode,
    updateMaintenanceMode,
    getSeasonPhase,
    getSeasonPhaseSchedule,
    addSeasonPhaseScheduleEntry,
    removeSeasonPhaseScheduleEntry,
}
