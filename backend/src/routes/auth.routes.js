import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { config } from '../config.js';
import { firmarToken } from '../middleware/auth.js';
import { responderValidacion, texto } from '../utils.js';
import { aPerfilDto } from './perfil.routes.js';

export const authRouter = Router();

const buscarPorCorreo = db.prepare('SELECT * FROM usuarios WHERE correo = ?');

// POST /auth/login  { correo, password }
authRouter.post('/login', (req, res) => {
  const correo = texto(req.body?.correo).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const errores = {};
  if (!correo) errores.correo = 'El correo es obligatorio';
  if (!password) errores.password = 'La contraseña es obligatoria';
  if (Object.keys(errores).length) return responderValidacion(res, errores);

  const usuario = buscarPorCorreo.get(correo);
  if (!usuario || !bcrypt.compareSync(password, usuario.password_hash)) {
    return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' });
  }

  res.json({
    token: firmarToken(usuario),
    usuario: aPerfilDto(usuario),
    carne: config.carne,
  });
});
