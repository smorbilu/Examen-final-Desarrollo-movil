import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';

const buscarUsuario = db.prepare('SELECT id, correo FROM usuarios WHERE id = ?');

/** Valida el encabezado "Authorization: Bearer <token>". Responde 401 si falta o no es válido. */
export function autenticar(req, res, next) {
  const [esquema, token] = (req.get('authorization') ?? '').split(' ');
  if (esquema !== 'Bearer' || !token) {
    return res.status(401).json({ mensaje: 'Se requiere un token de autenticación' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return res.status(401).json({ mensaje: 'Token inválido o expirado' });
  }

  const usuario = buscarUsuario.get(Number(payload.sub));
  if (!usuario) {
    return res.status(401).json({ mensaje: 'El usuario del token ya no existe' });
  }

  req.usuario = { id: usuario.id, correo: usuario.correo };
  next();
}

export function firmarToken(usuario) {
  return jwt.sign({ sub: String(usuario.id), correo: usuario.correo }, config.jwtSecret, {
    expiresIn: config.jwtExpiracion,
  });
}
