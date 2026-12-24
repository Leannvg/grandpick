import { ObjectId } from "mongodb"
import { connectDB } from "./db.services.js"


export async function findAllRaces() {
    try {
        const db = await connectDB();
        const races = await db.collection("Races").aggregate([
            {
                $lookup: {
                    from: "Drivers",
                    localField: "results.driver",
                    foreignField: "_id",
                    as: "drivers"
                }
            },
            {
                $lookup: {
                    from: "Teams",
                    localField: "results.team",
                    foreignField: "_id",
                    as: "result_teams"
                }
            },
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: { path: "$circuit", preserveNullAndEmptyArrays: true } },
            { $unwind: { path: "$points_system", preserveNullAndEmptyArrays: true } },
            {
                $addFields: {
                    results: {
                        $map: {
                            input: "$results",
                            as: "res",
                            in: {
                                position: "$$res.position",
                                driver: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$drivers",
                                                as: "d",
                                                cond: { $eq: ["$$d._id", "$$res.driver"] }
                                            }
                                        },
                                        0
                                    ]
                                },
                                team: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$result_teams",
                                                as: "t",
                                                cond: { $eq: ["$$t._id", "$$res.team"] }
                                            }
                                        },
                                        0
                                    ]
                                }
                            }
                        }
                    }
                }
            },
            { $project: { drivers: 0, result_teams: 0 } }
        ]).toArray();

        return races;
    } catch (err) {
        console.error("Error al obtener todas las carreras:", err);
        throw err;
    }
}


export async function findAllRacesByYear(year) {
    try {
        const db = await connectDB();
        const start = new Date(`${year}-01-01T00:00:00.000Z`);
        const end = new Date(`${Number(year) + 1}-01-01T00:00:00.000Z`);

        const races = await db.collection("Races").aggregate([
            {
                $match: {
                    date_gp_start: { $gte: start, $lt: end }
                }
            },
            {
                $lookup: {
                    from: "Drivers",
                    localField: "results.driver",
                    foreignField: "_id",
                    as: "drivers"
                }
            },
            {
                $lookup: {
                    from: "Teams",
                    localField: "results.team",
                    foreignField: "_id",
                    as: "result_teams"
                }
            },
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: { path: "$circuit", preserveNullAndEmptyArrays: true } },
            { $unwind: { path: "$points_system", preserveNullAndEmptyArrays: true } },
            {
                $addFields: {
                    results: {
                        $map: {
                            input: "$results",
                            as: "res",
                            in: {
                                position: "$$res.position",
                                driver: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$drivers",
                                                as: "d",
                                                cond: { $eq: ["$$d._id", "$$res.driver"] }
                                            }
                                        },
                                        0
                                    ]
                                },
                                team: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$result_teams",
                                                as: "t",
                                                cond: { $eq: ["$$t._id", "$$res.team"] }
                                            }
                                        },
                                        0
                                    ]
                                }
                            }
                        }
                    }
                }
            },
            { $project: { drivers: 0, result_teams: 0 } }
        ]).toArray();

        return races;
    } catch (err) {
        console.error(`Error al obtener carreras del año ${year}:`, err);
        throw err;
    }
}




export async function findNextRace() {
    try {
        const db = await connectDB();

        const nextRace = await db.collection("Races").aggregate([
            {
                $match: {
                    date_race: { $gte: new Date() } // solo carreras futuras
                }
            },
            { $sort: { date_race: 1 } }, // ordena por la más próxima
            { $limit: 1 }, // solo la primera
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: { path: "$circuit", preserveNullAndEmptyArrays: true } },
            { $unwind: { path: "$points_system", preserveNullAndEmptyArrays: true } }
        ]).toArray();

        return nextRace[0] || null;
    } catch (err) {
        console.error("Error al obtener la próxima carrera:", err);
        throw err;
    }
}



// Última carrera ya jugada (Finalizado, date_race <= ahora) — se usa para
// saber en qué año terminó la temporada más reciente, tanto para el gate
// de pre-temporada de abajo como para getSeasonStatus().
async function findLastPlayedRace(db) {
    const result = await db.collection("Races").aggregate([
        { $match: { date_race: { $lte: new Date() }, state: "Finalizado" } },
        { $sort: { date_race: -1 } },
        { $limit: 1 }
    ]).toArray();

    return result[0] || null;
}

const PRE_SEASON_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export async function findCurrentOrNextRace() {
    try {
        const db = await connectDB();

        const now = new Date();

        const races = await db.collection("Races").aggregate([
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: { path: "$points_system", preserveNullAndEmptyArrays: true } },
            {
                $match: {
                    state: { $ne: "Finalizado" },
                    date_race: { $gte: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000) }
                }
            },
            { $sort: { date_race: 1 } },
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            { $unwind: { path: "$circuit", preserveNullAndEmptyArrays: true } },
            { $limit: 1 }
        ]).toArray();

        const candidate = races[0] || null;
        if (!candidate) return null;

        // Pedido: "que aparezca el banner de la primera carrera de la
        // próxima temporada 2 semanas antes de empezar". Si la candidata
        // es de un año posterior al de la última carrera jugada (cruce de
        // temporada) y todavía faltan más de 14 días, no se muestra
        // todavía — se prioriza el banner automático de fin/espera de
        // temporada (getSeasonStatus) hasta entonces. Un hueco DENTRO de
        // la misma temporada (ej. receso de verano) sigue mostrando la
        // carrera sin importar cuánto falte, como siempre (lastPlayedYear
        // === candidateYear acá abajo).
        const lastPlayed = await findLastPlayedRace(db);
        const lastPlayedYear = lastPlayed ? new Date(lastPlayed.date_race).getFullYear() : null;
        const candidateYear = new Date(candidate.date_race).getFullYear();
        const isSeasonCrossing = lastPlayedYear !== null && candidateYear > lastPlayedYear;

        if (isSeasonCrossing) {
            const msUntil = new Date(candidate.date_race).getTime() - now.getTime();
            if (msUntil > PRE_SEASON_WINDOW_MS) return null;
        }

        return candidate;
    } catch (err) {
        console.error("Error en findCurrentOrNextRace:", err);
        throw err;
    }
}

// Pública (ver races.api.controllers.js): qué banner automático mostrar
// cuando findCurrentOrNextRace() no tiene nada para mostrar — reemplaza al
// viejo sistema de fases elegidas a mano desde un panel admin (ver
// rules/features/banner-fase-de-temporada.md). 100% derivado de fechas
// reales del calendario, sin ningún dato configurable:
// - "post" (temporada finalizada): desde que termina la última carrera del
//   año hasta el 31/12 de ese mismo año.
// - "pre" (próxima temporada en camino): desde el 1/1 del año siguiente,
//   mientras no haya una carrera dentro de los próximos 14 días (ver el
//   gate de arriba — en cuanto entra en esa ventana, findCurrentOrNextRace
//   ya devuelve la carrera real y este fallback deja de pedirse).
export async function getSeasonStatus() {
    try {
        const db = await connectDB();
        const lastPlayed = await findLastPlayedRace(db);

        if (!lastPlayed) {
            return { phase: "none", message: "" };
        }

        const lastPlayedYear = new Date(lastPlayed.date_race).getFullYear();
        const currentYear = new Date().getFullYear();

        if (currentYear > lastPlayedYear) {
            return {
                phase: "pre",
                message: "La próxima temporada está en camino. ¡Prepará tus predicciones!",
            };
        }

        return {
            phase: "post",
            message: "La temporada terminó. ¡Gracias por participar, nos vemos pronto!",
        };
    } catch (err) {
        console.error("Error en getSeasonStatus:", err);
        throw err;
    }
}





export async function findRaceById(raceId) {
    try {
        const db = await connectDB();

        const result = await db.collection("Races").aggregate([
            { $match: { _id: new ObjectId(raceId) } },
            {
                $lookup: {
                    from: "Drivers",
                    localField: "results.driver",
                    foreignField: "_id",
                    as: "drivers"
                }
            },
            {
                $lookup: {
                    from: "Teams",
                    localField: "results.team",
                    foreignField: "_id",
                    as: "result_teams"
                }
            },
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: { path: "$circuit", preserveNullAndEmptyArrays: true } },
            { $unwind: { path: "$points_system", preserveNullAndEmptyArrays: true } },
            {
                $addFields: {
                    results: {
                        $map: {
                            input: "$results",
                            as: "res",
                            in: {
                                position: "$$res.position",
                                driver: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$drivers",
                                                as: "d",
                                                cond: { $eq: ["$$d._id", "$$res.driver"] }
                                            }
                                        },
                                        0
                                    ]
                                },
                                team: {
                                    $arrayElemAt: [
                                        {
                                            $filter: {
                                                input: "$result_teams",
                                                as: "t",
                                                cond: { $eq: ["$$t._id", "$$res.team"] }
                                            }
                                        },
                                        0
                                    ]
                                }
                            }
                        }
                    }
                }
            },
            { $project: { drivers: 0, result_teams: 0 } }
        ]).toArray();

        if (result.length === 0) {
            throw new Error("No se encontró ninguna carrera con el ID proporcionado.");
        }

        return result[0];
    } catch (err) {
        console.error("Error al buscar la carrera:", err);
        throw err;
    }
}



export async function createRace(race) {
    try {
        const db = await connectDB();
        const result = await db.collection("Races").insertOne(race);
        return { message: "Carrera creada exitosamente", result };
    } catch (err) {
        console.error("Error al crear la carrera:", err);
        throw err;
    }
}


export async function updateRaceById(raceId, updates) {
    try {
        const db = await connectDB();
        const result = await db.collection("Races").updateOne(
            { _id: new ObjectId(raceId) },
            { $set: updates }
        );

        return result;
    } catch (err) {
        console.error("Error al actualizar la carrera:", err);
        throw err;
    }
}


export async function findByCircuitAndYear(circuitId, year) {
    try {
        const db = await connectDB();
        const startOfYear = new Date(`${year}-01-01T00:00:00.000Z`);
        const endOfYear = new Date(`${year}-12-31T23:59:59.999Z`);

        const result = await db.collection("Races").aggregate([
            {
                $match: {
                    id_circuit: new ObjectId(circuitId),
                    date_gp_start: { $gte: startOfYear, $lte: endOfYear }
                }
            },
            {
                $lookup: {
                    from: "Circuits",
                    localField: "id_circuit",
                    foreignField: "_id",
                    as: "circuit"
                }
            },
            { $unwind: "$circuit" },
            {
                $lookup: {
                    from: "Points_System",
                    localField: "points_system",
                    foreignField: "_id",
                    as: "points_system"
                }
            },
            { $unwind: "$points_system" },
            {
                $group: {
                    _id: {
                        id_circuit: "$id_circuit",
                        date_gp_start: "$date_gp_start",
                        date_gp_end: "$date_gp_end",
                        circuit: "$circuit"
                    },
                    race_types: {
                        $push: {
                            _id: "$_id",
                            points_system: "$points_system",
                            date_race: "$date_race",
                            state: "$state",
                            results: "$results"
                        }
                    }
                }
            },
            {
                $project: {
                    _id: 0,
                    id_circuit: "$_id.id_circuit",
                    date_gp_start: "$_id.date_gp_start",
                    date_gp_end: "$_id.date_gp_end",
                    circuit: "$_id.circuit",
                    race_types: 1
                }
            },
            { $sort: { "race_types.date_race": 1 } }
        ]).toArray();

        return result[0] || null;
    } catch (err) {
        console.error("Error en findByCircuitAndYear:", err);
        throw err;
    }
}


export async function deleteRaceById(raceId) {
    try {
        const db = await connectDB();
        const result = await db.collection("Races").deleteOne(
            { _id: new ObjectId(raceId) }
        );
        return result;
    } catch (error) {
        console.error("Error al eliminar la carrera:", error);
        throw error;
    }
}