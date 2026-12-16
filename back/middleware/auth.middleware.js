import jwt from "jsonwebtoken"
import * as usersServices from '../services/users.services.js'
import * as tokenServices from '../services/token.services.js'
import * as settingsServices from '../services/settings.services.js'

function autenticado(req, res, next) {
  const token = req.headers['auth-token'];

  if (!token) {
    return res.status(401).json({ message: 'No se envió un token' });
  }

  try {
    const payload = jwt.verify(token, 'grandpick123');

    tokenServices.findByToken(token)
      .then(tokenEncontrado => {
        if (!tokenEncontrado) {
          return res.status(401).json({ message: 'Token inválido' });
        }

        usersServices.getUserById(payload.id)
          .then(async usuario => {
            if (!usuario) {
              return res.status(401).json({ message: 'Usuario no encontrado' });
            }

            if (usuario.blocked) {
              return res.status(403).json({ message: 'Tu cuenta se encuentra bloqueada por razones de seguridad.' });
            }

            // Pedido: modo mantenimiento de temporada baja — bloquea cada
            // request autenticado de un no-admin, no solo el login. Cubre
            // el caso de alguien que no tenía el socket conectado cuando
            // se activó el modo (no recibió el kick en vivo): su próxima
            // llamada falla igual, y de paso se limpia su fila vieja de
            // Tokens (ya está muerta de todas formas).
            if (usuario.rol !== 'admin') {
              const { enabled, message } = await settingsServices.getMaintenanceMode();
              if (enabled) {
                tokenServices.deleteByToken(token);
                return res.status(503).json({ message, maintenance: true });
              }
            }

            req.usuario = {
              id: usuario._id,
              rol: usuario.rol,
              email: usuario.email
            };
            next();
          })
          .catch(err => {
            return res.status(500).json({ message: 'Error interno del servidor' });
          });
      });

  } catch (err) {
    return res.status(401).json({ message: 'Token inválido' });
  }
}


function admin(req, res, next) {
  console.log(req)
  if (!req.usuario) {
    return res.status(401).json({ message: 'No autenticado' })
  }

  if (req.usuario.rol !== 'admin') {
    return res.status(403).json({
      message: 'No tienes permisos de administrador'
    })
  }

  next()
}


function selfOrAdmin(req, res, next) {
  const userId = req.params.id

  if (req.usuario.rol === 'admin' || req.usuario._id == userId) {
    return next()
  }

  return res.status(403).json({
    message: 'No tienes permiso para acceder a este recurso'
  })
}


export {
  autenticado,
  admin,
  selfOrAdmin
}
