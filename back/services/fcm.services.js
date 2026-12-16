import admin from "firebase-admin";
import { removeInvalidFcmToken } from "./users.services.js";
import { isNotificationsSuppressed } from "./settings.services.js";

export const initFirebase = () => {
    if (!admin.apps.length) {
        try {

            let privateKey = process.env.FIREBASE_PRIVATE_KEY || "";
            if (privateKey) {
                privateKey = privateKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');
            }

            admin.initializeApp({
                credential: admin.credential.cert({
                    projectId: process.env.FIREBASE_PROJECT_ID,
                    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                    privateKey: privateKey,
                })
            });

            console.log("✅ Firebase Admin inicializado");
        } catch (error) {
            console.error("❌ Error al inicializar Firebase Admin:", error);
        }
    }
};

// URL que abre/enfoca Firebase al tocar la notificación (webpush.fcmOptions.link,
// no el data.link propio): el SW del proyecto no define su propio notificationclick,
// pero como instancia firebase.messaging() (ver front/public/firebase-messaging-sw.js),
// el SDK instala el suyo y solo mira este campo (o notification.click_action). Tiene
// que ser una URL absoluta, no una ruta relativa.
const buildClickLink = (data) => `${process.env.FRONT_URL}${data?.link || "/"}`;

/**
 * Envía una notificación a un token específico
 */
export const sendPushNotification = async (token, notification, data = {}) => {
    // Pedido: modo mantenimiento de temporada baja — cortar ANTES de
    // llamar al SDK de Firebase (no reintentar ni atrapar un error
    // después), para no gastar ni la cuota de API. Logueamos qué se
    // hubiera mandado para poder seguir probando la lógica de los
    // disparadores (cron, broadcast, test-push, etc.) sin que le llegue
    // nada a ningún dispositivo real.
    if (await isNotificationsSuppressed()) {
        console.log("🚧 Notificación suprimida (modo mantenimiento):", { token, title: notification.title, body: notification.body });
        return { suppressed: true };
    }

    const message = {
        notification: {
            title: notification.title,
            body: notification.body,
        },
        webpush: {
            notification: {
                icon: 'https://grandpick.vercel.app/icons/GP-192x192.png'
            },
            fcmOptions: {
                link: buildClickLink(data)
            }
        },
        data: data,
        token: token
    };

    try {
        const response = await admin.messaging().send(message);
        console.log("Notificación enviada exitosamente:", response);
        return response;
    } catch (error) {
        console.error("Error al enviar notificación:", error);
        if (error.code === 'messaging/registration-token-not-registered' || error.code === 'messaging/invalid-registration-token') {
            console.warn(`Token inválido detectado. Removiendo de la BD: ${token}`);
            removeInvalidFcmToken(token).catch(e => console.error("Error al remover token", e));
        }
        throw error;
    }
};

/**
 * Envía notificaciones a múltiples tokens
 */
export const sendPushToMultipleTokens = async (tokens, notification, data = {}) => {
    if (!tokens || tokens.length === 0) return;

    // Mismo corte que sendPushNotification, ver comentario ahí.
    if (await isNotificationsSuppressed()) {
        console.log("🚧 Notificaciones suprimidas (modo mantenimiento):", { count: tokens.length, title: notification.title, body: notification.body });
        return { suppressed: true };
    }

    const message = {
        notification: {
            title: notification.title,
            body: notification.body,
        },
        webpush: {
            notification: {
                icon: 'https://grandpick.vercel.app/icons/GP-192x192.png'
            },
            fcmOptions: {
                link: buildClickLink(data)
            }
        },
        data: data,
        tokens: tokens
    };

    try {
        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`${response.successCount} notificaciones enviadas exitosamente.`);

        if (response.failureCount > 0) {
            const failedTokens = [];
            response.responses.forEach((resp, idx) => {
                if (!resp.success) {
                    const error = resp.error;
                    if (error && (error.code === 'messaging/registration-token-not-registered' || error.code === 'messaging/invalid-registration-token')) {
                        failedTokens.push(tokens[idx]);
                    }
                }
            });

            if (failedTokens.length > 0) {
                console.warn(`Removiendo ${failedTokens.length} tokens inválidos de la BD...`);
                Promise.all(failedTokens.map(t => removeInvalidFcmToken(t)))
                    .catch(e => console.error("Error removiendo tokens inválidos", e));
            }
        }

        return response;
    } catch (error) {
        console.error("Error al enviar notificaciones masivas:", error);
        throw error;
    }
};
