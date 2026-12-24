// Limpieza única: el panel admin de "fase de temporada" (pre/post/
// vacaciones elegidas a mano) se reemplazó por un banner 100% automático
// basado en las fechas reales del calendario (ver races.services.js,
// getSeasonStatus / rules/features/banner-fase-de-temporada.md). Este
// script borra lo que haya quedado en la base de ese sistema viejo: el
// documento `Settings` con key "seasonPhase" (agenda de las 3 fases) y
// cualquier imagen que se haya subido a Cloudinary para alguna fase.
//
// Uso:
//   cd back
//   node scripts/remove-season-phase-settings.js
//
// Idempotente: si ya no queda nada, no hace nada.

import "dotenv/config";
import { MongoClient } from "mongodb";
import { deleteFromCloudinary } from "../api/controllers/upload.api.controllers.js";

const client = new MongoClient(process.env.MONGO_URI);

try {
  await client.connect();
  const db = client.db("GrandPick");
  const settings = db.collection("Settings");

  const doc = await settings.findOne({ key: "seasonPhase" });

  if (!doc) {
    console.log("No hay documento 'seasonPhase' en Settings — nada que borrar.");
  } else {
    console.log("Documento 'seasonPhase' encontrado:");
    console.log(JSON.stringify(doc, null, 2));

    const images = doc.images || {};
    for (const [phase, publicId] of Object.entries(images)) {
      if (!publicId) continue;
      try {
        const result = await deleteFromCloudinary(publicId);
        console.log(`Imagen de Cloudinary borrada (${phase} -> ${publicId}):`, result.result);
      } catch (e) {
        console.error(`No se pudo borrar la imagen de Cloudinary (${phase} -> ${publicId}):`, e.message);
      }
    }

    const result = await settings.deleteOne({ key: "seasonPhase" });
    console.log("Documento 'seasonPhase' borrado:", result.deletedCount === 1);
  }

  const check = await settings.findOne({ key: "seasonPhase" });
  console.log("Verificación final — ¿sigue existiendo?", !!check);
} finally {
  await client.close();
}
