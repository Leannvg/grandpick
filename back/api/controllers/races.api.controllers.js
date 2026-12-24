import * as usersServices from './../../services/users.services.js'
import * as pointsServices from './../../services/points.services.js'
import * as racesServices from './../../services/races.services.js'
/* import * as notificationsServices from "../../services/notifications.services.js"; */
import { sendGlobalNotification } from "./../../services/realtimeNotifications.services.js";
import { checkAndTriggerPushNotifications } from "../../services/pushAutomation.services.js";
import { getFlagEmoji } from "../../utils/helpers.js";
import { ObjectId } from "mongodb"

export async function findAll(req, res) {
    try {
        const races = await racesServices.findAllRaces();
        res.status(200).json(races);
    } catch (error) {
        console.error("Error en findAll:", error);
        res.status(500).json({ error: error.message });
    }
}

export async function findAllByYear(req, res) {
    try {
        const year = req.params.year
        const races = await racesServices.findAllRacesByYear(year);
        res.status(200).json(races);
    } catch (error) {
        console.error("Error en findAllByYear:", error);
        res.status(500).json({ error: error.message });
    }
}


export async function findNext(req, res) {
    try {
        const races = await racesServices.findNextRace();
        res.status(200).json(races);
    } catch (error) {
        console.error("Error en findNext:", error);
        res.status(500).json({ error: error.message });
    }
}

export async function findCurrentOrNext(req, res) {
    try {
        const race = await racesServices.findCurrentOrNextRace();
        res.status(200).json(race);
    } catch (error) {
        console.error("Error en findCurrentOrNext:", error);
        res.status(500).json({ error: error.message });
    }
}

// Pública: qué banner automático mostrar en Home/Predicciones cuando no
// hay carrera actual ni próxima (ver getSeasonStatus en races.services.js).
export async function getSeasonStatus(req, res) {
    try {
        const status = await racesServices.getSeasonStatus();
        res.status(200).json(status);
    } catch (error) {
        console.error("Error en getSeasonStatus:", error);
        res.status(500).json({ error: error.message });
    }
}

export async function findById(req, res) {
    try {
        const raceId = req.params.raceId;
        const race = await racesServices.findRaceById(raceId);
        res.status(200).json(race);
    } catch (error) {
        console.error("Error en findById:", error);
        res.status(500).json({ error: error.message });
    }
}

export async function create(req, res) {
    try {
        const newRace = {
            id_circuit: new ObjectId(req.body.id_circuit),
            date_gp_start: new Date(req.body.date_gp_start),
            date_gp_end: new Date(req.body.date_gp_end),
            points_system: new ObjectId(req.body.points_system),
            date_race: new Date(req.body.date_race),
            state: "Pendiente",
            results: []
        };


        // Si el front no manda results (escenario 1), se guarda como [].
        // Si el front manda results con pilotos cargados (escenario 2), se guardan en la DB.
        // Si manda results pero vacíos (driver: null o "" en todos), queda [].

        if (Array.isArray(req.body.results) && req.body.results.some(r => r?.driver)) {
            newRace.results = req.body.results.map(r => ({
                position: r.position,
                driver: r.driver ? new ObjectId(r.driver) : null,
                team: r.team ? new ObjectId(r.team) : null,
            }));
            newRace.state = "Finalizado";
        }

        const raceResult = await racesServices.createRace(newRace);
        const createdRace = await racesServices.findRaceById(raceResult.result.insertedId);

        const io = req.app.get("io");
        if (io) io.emit("races:updated");

        res.status(200).json(createdRace);
    } catch (error) {
        console.error("Error al crear la carrera:", error);
        res.status(500).json({ error: error.message });
    }
}


export async function editById(req, res) {
    try {

        const raceId = req.params.raceId;
        const data = req.body;
        const updates = {};

        // Verificamos si ya tenía resultados antes de la edición
        const existingRace = await racesServices.findRaceById(raceId);
        if (!existingRace) {
            return res.status(404).json({ error: "Carrera no encontrada" });
        }
        const hadPreviousResults = Array.isArray(existingRace.results) && existingRace.results.length > 0;

        if (data.id_circuit) updates.id_circuit = new ObjectId(data.id_circuit);
        if (data.date_gp_start) updates.date_gp_start = new Date(data.date_gp_start);
        if (data.date_gp_end) updates.date_gp_end = new Date(data.date_gp_end);
        if (data.points_system) updates.points_system = new ObjectId(data.points_system);
        if (data.date_race) updates.date_race = new Date(data.date_race);
        if (data.state) updates.state = data.state;

        if (data.results) {
            const hasAnyDriver = data.results.some(r => r.driver);
            updates.results = hasAnyDriver
                ? data.results.map(r => ({
                    position: r.position,
                    driver: new ObjectId(r.driver),
                    team: r.team ? new ObjectId(r.team) : null
                }))
                : [];
        }

        if (updates.results && updates.results.length > 0 && updates.state !== "Finalizado") {
            updates.state = "Finalizado"
        }

        const updateResult = await racesServices.updateRaceById(raceId, updates);

        if (updateResult.modifiedCount === 0) {
            console.log("No se realizaron cambios en la carrera.");
            return res.status(200).json({ message: "No se realizaron cambios." });
        }

        const resultsWereUpdated =
            Array.isArray(updates.results) && updates.results.length > 0;

        if (resultsWereUpdated) {
            updates.state = "Finalizado";
            await pointsServices.updatePointsAfterRace(raceId);

            const updatedRace = await racesServices.findRaceById(raceId);
            const circuitName = updatedRace?.circuit?.circuit_name || updatedRace?.circuit?.gp_name || '';
            const flag = getFlagEmoji(updatedRace?.circuit?.country);
            const titlePrefix = circuitName ? `${circuitName} ${flag} | ` : '';

            let notificationTitle = `${titlePrefix}🏆 Resultados disponibles`;
            let notificationMessage = "Ya podés revisar si hiciste match con los resultados. Toca aquí para ver tus puntos en el historial.";

            if (hadPreviousResults) {
                notificationTitle = `${titlePrefix}⚖️ Resultados actualizados`;
                notificationMessage = "La FIA modificó los resultados oficiales de la carrera y tus puntos pudieron haber cambiado. ¡Revisá tu historial!";
            }

            const circuitId = updatedRace?.id_circuit?.toString();
            const sessionType = updatedRace?.points_system?.type;
            const linkParams = new URLSearchParams();
            if (circuitId) linkParams.set("gp", circuitId);
            if (sessionType) linkParams.set("session", sessionType);
            const linkQuery = linkParams.toString();

            await sendGlobalNotification(req.app, {
                title: notificationTitle,
                message: notificationMessage,
                link: linkQuery ? `/prediction-history?${linkQuery}` : `/prediction-history`,
                type: "success"
            });

            // Disparar validación de notificaciones bloqueadas con 5 segundos de retraso para que no caigan juntas
            setTimeout(() => {
                checkAndTriggerPushNotifications().catch(err => console.error("Error disparando validaciones automáticas:", err));
            }, 5000);
        }

        const io = req.app.get("io");
        if (io) io.emit("races:updated");

        res.status(200).json({ message: "Carrera actualizada correctamente." });
    } catch (error) {
        console.error("Error al editar la carrera:", error);
        res.status(500).json({ error: error.message });
    }
}


export async function findByCircuitAndYear(req, res) {
    try {
        const { circuitId, year } = req.params;
        const races = await racesServices.findByCircuitAndYear(circuitId, parseInt(year));
        res.status(200).json(races);
    } catch (error) {
        console.error("Error en findByCircuitAndYear:", error);
        res.status(500).json({ error: error.message });
    }
}

export async function deleteById(req, res) {
    try {
        const raceId = req.params.raceId;
        const deleteResult = await racesServices.deleteRaceById(raceId);

        const io = req.app.get("io");
        if (io) io.emit("races:updated");

        res.status(200).json({ message: "Carrera eliminada correctamente." });
    } catch (error) {
        console.error("Error al eliminar la carrera:", error);
        res.status(500).json({ error: error.message });
    }
}  