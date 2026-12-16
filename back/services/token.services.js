import {connectDB} from "./db.services.js"

const db = await connectDB();
const tokens = db.collection('Tokens');
const users = db.collection('Users');

async function createToken(token) {
  await tokens.insertOne(token);
}

async function findByToken(token) {
  return await tokens.findOne({ token });
}

async function deleteByToken(token) {
  await tokens.deleteOne({ token });
}

// Pedido: modo mantenimiento de temporada baja — al activarlo hay que
// cerrarle la sesión a todo el que no sea admin, sin tocar a los admins
// (siguen trabajando en el sitio en vivo). A diferencia de forceLogoutAll
// (borra TODA la colección Tokens sin distinguir rol), acá se filtra por
// $nin de los ids admin, no por $in de "guest" — así queda robusto si
// algún día aparece un tercer valor de rol además de guest/admin.
async function revokeNonAdminSessions(io, message) {
  const admins = await users.find({ rol: "admin" }, { projection: { _id: 1 } }).toArray();
  const adminIds = admins.map((a) => a._id);

  // Se buscan las sesiones vivas ANTES de borrarlas, para saber a quién
  // avisar por socket después.
  const victims = await tokens.find({ user_id: { $nin: adminIds } }).toArray();

  await tokens.deleteMany({ user_id: { $nin: adminIds } });

  if (io) {
    const victimIds = [...new Set(victims.map((v) => v.user_id.toString()))];
    victimIds.forEach((id) => {
      // La sala se nombra user:${userId} como string (ver server.js,
      // socket.handshake.auth?.userId) — por eso el toString() de arriba.
      io.to(`user:${id}`).emit("auth:force-logout", {
        reason: "maintenance",
        message,
      });
    });
  }

  return victims.length;
}

export {
  createToken,
  findByToken,
  deleteByToken,
  revokeNonAdminSessions,
};