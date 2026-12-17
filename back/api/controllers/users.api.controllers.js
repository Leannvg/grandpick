import * as UsersServices from "../../services/users.services.js";
import jwt from 'jsonwebtoken';
import bcrypt from "bcrypt";
import * as tokenServices from '../../services/token.services.js'
import * as settingsServices from '../../services/settings.services.js'
import { resolveImage } from '../../middleware/helpers.middleware.js'
import * as MailService from '../../services/mail.services.js'
import { updateGlobalRanking } from '../../services/points.services.js'

function getAll(req, res) {

  UsersServices.getUsers()
    .then(function (users) {
      res.status(200).json(users)
    })
}

function getById(req, res) {

  const id = req.params.id;

  UsersServices.getUserById(id)
    .then(function (user) {
      res.status(200).json(user)
    })

}

async function addNew(req, res) {

  try {
    const user = {
      name: req.body.name,
      last_name: req.body.last_name,
      email: req.body.email,
      password: req.body.password,
      country: req.body.country,
      points: 0,
      date_register: new Date(),
      rol: "guest",
    };

    const newUser = await UsersServices.createUser(user);

    // Para que el usuario nuevo aparezca en el ranking global sin esperar a la próxima
    // carga de resultados (ver back/services/points.services.js). No se awaitea: no debe
    // demorar ni romper la respuesta de registro si falla.
    updateGlobalRanking().catch(err => console.error("Error refrescando ranking tras registro:", err));

    res.status(200).json(newUser);

  } catch (err) {
    res.status(400).json({ message: err.message });
  }

}

function login(req, res) {
  UsersServices.login(req.body)
    .then(async function (user) {
      // Pedido: modo mantenimiento de temporada baja — nadie que no sea
      // admin puede loguearse mientras está activo.
      if (user.rol !== 'admin') {
        const { enabled, message } = await settingsServices.getMaintenanceMode();
        if (enabled) {
          return res.status(503).json({ message, maintenance: true });
        }
      }

      const token = jwt.sign(
        {
          id: user._id,
          email: user.email,
          rol: user.rol
        }, 'grandpick123')

      tokenServices.createToken({ token, user_id: user._id })

      res.status(200).json({ token, user })
    })
    .catch(err => {
      res.status(400).json({ message: err.message });
    })
}

function logout(req, res) {
  const token = req.headers['auth-token']

  tokenServices.deleteByToken(token)

  res.json({ message: 'Logout exitoso' })
}


async function editOne(req, res, next) {
  try {
    const userId = req.params.id;
    const existingUser = await UsersServices.getUserById(userId);

    const finalImage = await resolveImage({
      file: req.file,
      currentImage: existingUser.img_user,
      folder: "users",
      defaultImage: "general/profile_default.png",
    });

    const userData = {
      name: req.body.name,
      last_name: req.body.last_name,
      email: req.body.email,
      country: req.body.country,
      img_user: finalImage,
    };

    await UsersServices.editUser(userId, userData);

    res.status(200).json({ message: "User editado con éxito" });
  } catch (err) {
    next(err);
  }
}


async function updateSecurity(req, res) {
  try {
    const id = req.params.id;
    const { oldPassword, newPassword, email } = req.body;

    const user = await UsersServices.getUserById(id);
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    if (newPassword) {
      const valid = await bcrypt.compare(oldPassword, user.password);
      if (!valid) {
        return res.status(400).json({
          errors: { oldPassword: "La contraseña actual no es correcta" }
        });
      }
    }

    const updated = {};

    if (email) updated.email = email;
    if (newPassword) {
      const salt = await bcrypt.genSalt(10);
      updated.password = await bcrypt.hash(newPassword, salt);
    }

    await UsersServices.editUser(id, updated);

    res.status(200).json({ message: "Datos actualizados correctamente" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error en el servidor" });
  }
}


function deleteOne(req, res) {
  const id = req.params.id;

  UsersServices.removeUser(id)
    .then(function (user) {
      if (user) {
        res.status(200).json({ message: "User eliminado con éxito" })
      } else {
        res.status(404).json({ message: "Usuario no encontrado" })
      }
    })
}

function getProfile(req, res) {
  const token = req.headers['auth-token']
  const payload = jwt.verify(token, 'grandpick123')
  UsersServices.getUserById(payload.id)
    .then(function (user) {
      res.status(200).json(user)
    })
}

async function getUserStats(req, res) {
  try {
    const id = req.params.id;
    const user = await UsersServices.getUserWithStats(id);
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }
    res.status(200).json(user);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function getAllUsersStats(req, res) {
  try {
    const users = await UsersServices.getAllUsersWithStats();
    res.status(200).json(users);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function blockUser(req, res) {
  const id = req.params.id;
  try {
    const user = await UsersServices.blockUser(id);
    if (user) {
      res.status(200).json({ message: "Usuario bloqueado con éxito" });
    } else {
      res.status(404).json({ message: "Usuario no encontrado" });
    }
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function unblockUser(req, res) {
  const id = req.params.id;
  try {
    const user = await UsersServices.unblockUser(id);
    if (user) {
      res.status(200).json({ message: "Usuario desbloqueado con éxito" });
    } else {
      res.status(404).json({ message: "Usuario no encontrado" });
    }
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function forgotPassword(req, res) {
  try {
    const token = await UsersServices.forgotPassword(req.body.email);

    if (token) {
      console.log(`📧 Enviando mail de recuperación a: ${req.body.email}`);
      await MailService.sendResetPassword({
        email: req.body.email,
        token,
      });
    } else {
      console.log(`⚠️ Intento de recuperación para email no registrado: ${req.body.email}`);
    }

    res.json({
      message: "Si el email existe, te enviamos un link para recuperar la contraseña."
    });
  } catch (err) {
    console.error("FORGOT PASSWORD ERROR:", err);
    res.status(500).json({
      message: "Error interno",
      error: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
}

async function resetPassword(req, res) {
  try {
    await UsersServices.resetPassword(
      req.body.token,
      req.body.password
    );

    res.json({ message: "Contraseña actualizada correctamente" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}


async function addFcmToken(req, res) {
  try {
    const { userId, token } = req.body;
    await UsersServices.addFcmToken(userId, token);
    res.status(200).json({ message: "Token FCM guardado con éxito" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function removeFcmToken(req, res) {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: "Token is required" });
    }
    await UsersServices.removeInvalidFcmToken(token);
    res.status(200).json({ message: "Token FCM removido con éxito" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

async function sendTestPush(req, res) {
  try {
    const { userId, title, body, link } = req.body;
    const user = await UsersServices.getUserById(userId);

    if (!user || !user.fcmTokens || user.fcmTokens.length === 0) {
      return res.status(400).json({ message: "Usuario no encontrado o sin tokens registrados" });
    }

    // Pedido: "necesito que los admins sí reciban notificaciones, ya que
    // estos van a poder hacer pruebas" — fcm.services.js ya filtra por
    // cuenta admin cuando el modo está activo; acá solo se mira el
    // resultado real de cada envío para que la respuesta diga la verdad.
    const { sendPushNotification } = await import("../../services/fcm.services.js");

    const promises = user.fcmTokens.map(token =>
      sendPushNotification(token, { title, body }, link ? { link } : {})
    );

    const resultados = await Promise.all(promises);
    const suprimido = resultados.every(r => r?.suppressed);

    res.status(200).json({
      message: suprimido
        ? "Push NO enviado: el modo mantenimiento está activo y este usuario no es admin."
        : "Push de prueba enviado",
      suppressed: suprimido,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function sendBroadcastPush(req, res) {
  try {
    const { title, body } = req.body;

    // Mismo motivo que en sendTestPush.
    const users = await UsersServices.getUsers();
    const { sendPushNotification } = await import("../../services/fcm.services.js");

    let envios = 0;
    let suprimidos = 0;

    for (const u of users) {
      if (u.fcmTokens && u.fcmTokens.length > 0) {
        try {
          const promesas = u.fcmTokens.map(token => sendPushNotification(token, { title, body }));
          const resultados = await Promise.allSettled(promesas);
          const huboEnvioReal = resultados.some(r => r.status === "fulfilled" && !r.value?.suppressed);
          if (huboEnvioReal) envios++;
          else suprimidos++;
        } catch (e) {
          console.error("Fallo al enviar push a usuario " + u._id, e);
        }
      }
    }

    res.status(200).json({
      message: suprimidos > 0
        ? `Push masivo: le llegó a ${envios} (admins incluidos), se suprimió para ${suprimidos} por el modo mantenimiento.`
        : `Push masivo enviado, le llegó aprox a ${envios} usuarios activos`,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

async function forceLogoutAll(req, res) {
  try {
    const { connectDB } = await import("../../services/db.services.js");
    const database = await connectDB();

    await database.collection("Tokens").deleteMany({});

    const io = req.app.get("io");
    if (io) {
      io.emit("auth:force-logout");
    }

    res.status(200).json({ message: "Se han cerrado todas las sesiones de todos los usuarios." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export {
  getAll,
  addNew,
  login,
  getById,
  logout,
  editOne,
  deleteOne,
  getProfile,
  getUserStats,
  getAllUsersStats,
  blockUser,
  unblockUser,
  updateSecurity,
  forgotPassword,
  resetPassword,
  addFcmToken,
  removeFcmToken,
  sendTestPush,
  sendBroadcastPush,
  forceLogoutAll
}