import { Router } from 'express';
import { db } from '../db.js';

export const tiposRouter = Router();

const listar = db.prepare('SELECT id, nombre, descripcion FROM tipos_inspeccion ORDER BY nombre');

// GET /tipos-inspeccion
tiposRouter.get('/', (_req, res) => {
  res.json(listar.all());
});
