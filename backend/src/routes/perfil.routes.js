import { Router } from 'express';
import { db } from '../db.js';
import { config } from '../config.js';
import { responderValidacion, texto } from '../utils.js';

export const perfilRouter = Router();

export function aPerfilDto(u) {
  return {
    id: u.id,
    correo: u.correo,
    nombreCompleto: u.nombre_completo,
    telefono: u.telefono ?? '',
    cargo: u.cargo ?? '',
    zonaAsignada: u.zona_asignada ?? '',
    carne: config.carne,
  };
}

const obtener = db.prepare('SELECT * FROM usuarios WHERE id = ?');
const actualizar = db.prepare(`
  UPDATE usuarios SET nombre_completo = ?, telefono = ?, cargo = ?, zona_asignada = ? WHERE id = ?
`);

// GET /perfil
perfilRouter.get('/', (req, res) => {
  res.json(aPerfilDto(obtener.get(req.usuario.id)));
});

// PUT /perfil  { nombreCompleto, telefono, cargo, zonaAsignada }
perfilRouter.put('/', (req, res) => {
  const nombreCompleto = texto(req.body?.nombreCompleto);
  const telefono = texto(req.body?.telefono);
  const cargo = texto(req.body?.cargo);
  const zonaAsignada = texto(req.body?.zonaAsignada);

  const errores = {};
  if (nombreCompleto.length < 3 || nombreCompleto.length > 80) {
    errores.nombreCompleto = 'El nombre completo debe tener entre 3 y 80 caracteres';
  }
  if (!/^\d{8}$/.test(telefono)) errores.telefono = 'El teléfono debe tener 8 dígitos';
  if (cargo.length < 2 || cargo.length > 60) errores.cargo = 'El cargo debe tener entre 2 y 60 caracteres';
  if (zonaAsignada.length < 2 || zonaAsignada.length > 60) {
    errores.zonaAsignada = 'La zona asignada debe tener entre 2 y 60 caracteres';
  }
  if (Object.keys(errores).length) return responderValidacion(res, errores);

  actualizar.run(nombreCompleto, telefono, cargo, zonaAsignada, req.usuario.id);
  res.json(aPerfilDto(obtener.get(req.usuario.id)));
});
