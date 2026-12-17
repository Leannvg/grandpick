import { authHeaders } from "../utils/helpers.js";

const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
  console.error("❌ VITE_API_URL no está definida");
}

/**
 * Helper para manejar las respuestas de fetch y centralizar errores 401
 */
export async function apiFetch(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
    
    // Inyectar headers de auth automáticamente si no se proveen
    const headers = authHeaders(options.headers || {});
    
    const response = await fetch(url, {
        ...options,
        headers
    });

    if (response.status === 401) {
        localStorage.removeItem("auth-token");
        window.dispatchEvent(new Event("auth:logout"));
        // Opcional: recargar para limpiar estados de memoria si el socket no fue suficiente
        // window.location.reload(); 
        throw new Error("Sesión expirada");
    }

    if (!response.ok) {
        const errorText = await response.text();
        let errorData;
        try {
            errorData = JSON.parse(errorText);
        } catch {
            errorData = { message: errorText };
        }

        if (response.status === 403 && errorData?.message?.includes("bloqueada")) {
            localStorage.removeItem("auth-token");
            window.dispatchEvent(new CustomEvent("auth:logout", { detail: { message: errorData.message } }));
            throw new Error(errorData.message);
        }

        // Modo mantenimiento. Dos casos bien distintos bajo el mismo
        // "maintenance: true" del backend:
        // - Ya había un auth-token (una pestaña vieja que no estaba
        //   conectada al socket cuando se activó el modo): sí hace falta
        //   el evento "auth:logout" (limpia el token y dispara el alert +
        //   navigate de AuthListener, igual que la rama de "bloqueada").
        // - NO había token (alguien intentando loguearse mientras el modo
        //   está activo): acá no hay ninguna sesión que cerrar, y
        //   Login.jsx YA tiene su propio catch que arma su alert a partir
        //   de error.response.data.message. Si acá también disparábamos
        //   "auth:logout", el alert de AuthListener (correcto, llega
        //   primero por ser síncrono dentro de dispatchEvent) quedaba
        //   pisado por el alert genérico de Login.jsx (llega después, en
        //   el catch de la promesa) — el usuario veía "datos inválidos"
        //   en vez del mensaje real de mantenimiento. Por eso acá se arma
        //   el error con .response, mismo camino que cualquier otro error
        //   de login, en vez de duplicar el aviso.
        if (errorData?.maintenance === true) {
            const habiaToken = !!localStorage.getItem("auth-token");
            if (habiaToken) {
                localStorage.removeItem("auth-token");
                window.dispatchEvent(new CustomEvent("auth:logout", { detail: { message: errorData.message } }));
            }
            const error = new Error(errorData.message);
            error.response = { status: response.status, data: errorData };
            throw error;
        }

        const error = new Error(errorData.message || 'Error en la petición');
        error.response = { status: response.status, data: errorData };
        throw error;
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
        return response.json();
    }

    return response.text();
}

export default API_URL;
