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

async function getSeasonPhasesConfig() {
    return apiFetch("/api/settings/season-phase/phases");
}

async function setSeasonPhaseConfig(phase, { message, startsAt, endsAt }) {
    return apiFetch(`/api/settings/season-phase/phases/${phase}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, startsAt, endsAt }),
    });
}

async function clearSeasonPhaseConfig(phase) {
    return apiFetch(`/api/settings/season-phase/phases/${phase}`, {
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
    getSeasonPhasesConfig,
    setSeasonPhaseConfig,
    clearSeasonPhaseConfig,
    getSeasonPhaseImages,
    uploadSeasonPhaseImage,
    deleteSeasonPhaseImage,
}
