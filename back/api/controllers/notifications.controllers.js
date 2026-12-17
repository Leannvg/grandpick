import { connectDB } from "../../services/db.services.js";
import { ObjectId } from "mongodb";

export async function getMyNotifications(req, res) {
  try {
    const db = await connectDB();
    const userId = req.usuario.id;

    const notifications = await db
      .collection("user_notifications")
      .aggregate([
        { $match: { userId: new ObjectId(userId) } },
        {
          $lookup: {
            from: "notifications",
            localField: "notificationId",
            foreignField: "_id",
            as: "notification"
          }
        },
        { $unwind: "$notification" },
        { $sort: { createdAt: -1 } }
      ])
      .toArray();

    res.json(
      notifications.map(n => ({
        id: n._id,
        title: n.notification.title,
        message: n.notification.message,
        link: n.notification.link,
        type: n.notification.type,
        seen: n.seen,
        createdAt: n.createdAt
      }))
    );
  } catch (error) {
    console.error("Error al obtener notificaciones:", error);
    res.status(500).json({ error: "Error al obtener notificaciones" });
  }
}

export async function markAsSeen(req, res) {
  try {
    const db = await connectDB();
    const { id } = req.params;
    const userId = req.usuario.id;

    await db.collection("user_notifications").updateOne(
      { _id: new ObjectId(id), userId: new ObjectId(userId) },
      {
        $set: {
          seen: true,
          seenAt: new Date()
        }
      }
    );

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${userId}`).emit("notifications:new");
    }

    res.sendStatus(204);
  } catch (error) {
    console.error("Error al marcar notificación como vista:", error);
    res.status(500).json({ error: "Error al marcar notificación" });
  }
}

export async function deleteNotification(req, res) {
  try {
    const db = await connectDB();
    const { id } = req.params;
    const userId = req.usuario.id;

    await db.collection("user_notifications").deleteOne({
      _id: new ObjectId(id),
      userId: new ObjectId(userId)
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${userId}`).emit("notifications:new");
    }

    res.sendStatus(204);
  } catch (error) {
    console.error("Error al eliminar notificación:", error);
    res.status(500).json({ error: "Error al eliminar notificación" });
  }
}

export async function markAllAsSeen(req, res) {
  try {
    const db = await connectDB();
    const userId = req.usuario.id;

    await db.collection("user_notifications").updateMany(
      { userId: new ObjectId(userId), seen: false },
      {
        $set: {
          seen: true,
          seenAt: new Date()
        }
      }
    );

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${userId}`).emit("notifications:new");
    }

    res.sendStatus(204);
  } catch (error) {
    console.error("Error al marcar todas las notificaciones como vistas:", error);
    res.status(500).json({ error: "Error al marcar notificaciones" });
  }
}

export async function deleteAllNotifications(req, res) {
  try {
    const db = await connectDB();
    const userId = req.usuario.id;

    await db.collection("user_notifications").deleteMany({
      userId: new ObjectId(userId)
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${userId}`).emit("notifications:new");
    }

    res.sendStatus(204);
  } catch (error) {
    console.error("Error al eliminar todas las notificaciones:", error);
    res.status(500).json({ error: "Error al eliminar notificaciones" });
  }
}

export async function sendAdminNotification(req, res) {
  try {
    const { title, message, link, type, userId } = req.body;
    
    // 1. Crear la notificacion global
    const { createGlobalNotification, assignNotificationToUsers } = await import("../../services/notifications.services.js");
    const notificationId = await createGlobalNotification({ 
      title, 
      message, 
      link: link || "", 
      type: type || "info" 
    });

    const db = await connectDB();
    let users = [];

    if (userId && userId !== "all") {
      const user = await db.collection("Users").findOne({ _id: new ObjectId(userId) });
      if (user) users.push(user);
    } else {
      users = await db.collection("Users").find({}).toArray();
    }

    if (users.length > 0) {
      // 2. Asignar notificacion in-app
      await assignNotificationToUsers(notificationId, users);

      // Emitir por socket.io para actualizar en tiempo real la campana
      const io = req.app.get("io");
      if (io) {
        for (const u of users) {
          io.to(`user:${u._id.toString()}`).emit("notifications:new");
        }
      }

      // 3. Enviar notificaciones push
      // Pedido: "si yo mando una ahora, cómo podés comprobar que no le
      // llega a nadie" — antes, pushCount contaba "a cuántos usuarios se
      // intentó mandarles" sin importar si fcm.services.js después lo
      // suprimía por el modo mantenimiento (esa función devuelve
      // {suppressed:true} en vez de tirar error, así que Promise.allSettled
      // lo veía como "fulfilled" igual) — el panel mostraba el mismo
      // conteo de siempre, como si hubiera salido.
      // Pedido después: "necesito que los admins sí reciban notificaciones,
      // ya que estos van a poder hacer pruebas" — por eso NO se corta todo
      // de una acá (eso también bloquearía a los admins): se deja que
      // fcm.services.js filtre por cuenta admin, y acá se cuenta el
      // resultado REAL de cada envío (users.api.controllers.js:
      // sendTestPush/sendBroadcastPush).
      const { sendPushNotification } = await import("../../services/fcm.services.js");
      let pushEnviadas = 0;
      let pushSuprimidas = 0;

      for (const u of users) {
        if (u.fcmTokens && u.fcmTokens.length > 0) {
          try {
            const promesas = u.fcmTokens.map(token =>
              sendPushNotification(token, { title, body: message }, { link: link || "/" })
            );
            const resultados = await Promise.allSettled(promesas);
            const huboEnvioReal = resultados.some(r => r.status === "fulfilled" && !r.value?.suppressed);
            if (huboEnvioReal) pushEnviadas++;
            else pushSuprimidas++;
          } catch (e) {
            console.error("Error enviando push a " + u._id, e);
          }
        }
      }

      res.status(200).json({
        message: pushSuprimidas > 0
          ? `Notificación enviada. Push: llegó a ${pushEnviadas} (admins incluidos), se suprimió para ${pushSuprimidas} por el modo mantenimiento.`
          : "Notificación enviada correctamente",
        inAppCount: users.length,
        pushCount: pushEnviadas,
        pushSuppressedCount: pushSuprimidas,
      });
    } else {
      res.status(404).json({ message: "No se encontraron usuarios para enviar la notificación" });
    }

  } catch (error) {
    console.error("Error en sendAdminNotification:", error);
    res.status(500).json({ error: "Error al enviar la notificación" });
  }
}

