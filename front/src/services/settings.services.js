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

async function getSeasonPhaseImages() {
    return apiFetch("/api/settings/season-phase/images");
}

// Sin header de Content-Type a propósito: con FormData, fetch arma el
// multipart/form-data con el boundary correcto solo si no se lo pisa acá.
async function uploadSeasonPhaseImage(phase, file) {
    const formData = new FormData();
    formData.append("image", file);
    return apiFetch(`/api/settings/season-phase/images/${phase}`, {
        method: "POST",
        body: formData,
    });
}

async function deleteSeasonPhaseImage(phase) {
    return apiFetch(`/api/settings/season-phase/images/${phase}`, {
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
    getSeasonPhaseImages,
    uploadSeasonPhaseImage,
    deleteSeasonPhaseImage,
}
