import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { db, transaccion } from '../db.js';
import { config } from '../config.js';
import { esFechaValida, hoyLocal, responderValidacion, texto, urlArchivo } from '../utils.js';

export const inspeccionesRouter = Router();

const ESTADOS = ['CONFORME', 'NO_CONFORME'];
const SEVERIDADES = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'];
const MIN_FOTOS = 1;
const MAX_FOTOS = 3;
const MIN_FOTOS_CRITICA = 2;
const EXTENSIONES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/* ---------- Subida de fotografías (multipart/form-data, campo "fotos") ---------- */

class ErrorArchivo extends Error {}

const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadsDir,
    filename: (_req, file, cb) => cb(null, `${randomUUID()}${EXTENSIONES[file.mimetype]}`),
  }),
  limits: { files: MAX_FOTOS, fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    EXTENSIONES[file.mimetype]
      ? cb(null, true)
      : cb(new ErrorArchivo('Solo se permiten imágenes JPG, PNG o WEBP')),
});

function recibirFotos(req, res, next) {
  upload.array('fotos', MAX_FOTOS)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof ErrorArchivo) return responderValidacion(res, { fotos: error.message });
    if (error instanceof multer.MulterError) {
      const mensaje =
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Cada fotografía debe pesar como máximo 5 MB'
          : `Se permiten como máximo ${MAX_FOTOS} fotografías`;
      return responderValidacion(res, { fotos: mensaje });
    }
    next(error);
  });
}

function borrarArchivos(nombres) {
  for (const nombre of nombres) {
    fs.promises.unlink(path.join(config.uploadsDir, nombre)).catch(() => {});
  }
}

/* ---------- Consultas ---------- */

const SELECT_BASE = `
  SELECT i.*, t.nombre AS tipo_nombre,
    (SELECT f.archivo FROM fotografias f WHERE f.inspeccion_id = i.id ORDER BY f.orden LIMIT 1) AS primera_foto,
    (SELECT COUNT(*) FROM fotografias f WHERE f.inspeccion_id = i.id) AS total_fotos
  FROM inspecciones i
  JOIN tipos_inspeccion t ON t.id = i.tipo_id
`;

const sql = {
  listar: db.prepare(`${SELECT_BASE} WHERE i.usuario_id = ? ORDER BY i.fecha DESC, i.id DESC`),
  listarPorEstado: db.prepare(
    `${SELECT_BASE} WHERE i.usuario_id = ? AND i.estado = ? ORDER BY i.fecha DESC, i.id DESC`,
  ),
  porId: db.prepare(`${SELECT_BASE} WHERE i.id = ?`),
  fotos: db.prepare('SELECT id, archivo, orden FROM fotografias WHERE inspeccion_id = ? ORDER BY orden'),
  tipoExiste: db.prepare('SELECT 1 FROM tipos_inspeccion WHERE id = ?'),
  siguienteCorrelativo: db.prepare(
    'UPDATE usuarios SET correlativo = correlativo + 1 WHERE id = ? RETURNING correlativo',
  ),
  insertar: db.prepare(`
    INSERT INTO inspecciones
      (codigo, usuario_id, tipo_id, sitio, fecha, estado, severidad, observaciones,
       requiere_seguimiento, fecha_seguimiento)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  insertarFoto: db.prepare('INSERT INTO fotografias (inspeccion_id, archivo, orden) VALUES (?, ?, ?)'),
  eliminar: db.prepare('DELETE FROM inspecciones WHERE id = ?'),
};

function aInspeccionDto(req, fila, fotos) {
  const dto = {
    id: fila.id,
    codigo: fila.codigo,
    sitio: fila.sitio,
    tipo: { id: fila.tipo_id, nombre: fila.tipo_nombre },
    fecha: fila.fecha,
    estado: fila.estado,
    severidad: fila.severidad ?? null,
    observaciones: fila.observaciones ?? '',
    requiereSeguimiento: fila.requiere_seguimiento === 1,
    fechaSeguimiento: fila.fecha_seguimiento ?? null,
    creadoEn: fila.creado_en,
    totalFotos: fila.total_fotos,
    miniaturaUrl: fila.primera_foto ? urlArchivo(req, fila.primera_foto) : null,
  };
  if (fotos) {
    dto.fotos = fotos.map((f) => ({ id: f.id, orden: f.orden, url: urlArchivo(req, f.archivo) }));
  }
  return dto;
}

/**
 * Busca la inspección :id y verifica que pertenezca al usuario autenticado.
 * Responde 404 si no existe y 403 si es de otro usuario.
 */
function buscarInspeccionPropia(req, res) {
  const id = Number(req.params.id);
  const fila = Number.isInteger(id) && id > 0 ? sql.porId.get(id) : undefined;
  if (!fila) {
    res.status(404).json({ mensaje: 'La inspección no existe' });
    return null;
  }
  if (fila.usuario_id !== req.usuario.id) {
    res.status(403).json({ mensaje: 'No tienes permiso para acceder a esta inspección' });
    return null;
  }
  return fila;
}

/* ---------- Validación ---------- */

function validarInspeccion(body, fotos) {
  const errores = {};
  const datos = {
    sitio: texto(body.sitio),
    tipoId: Number(body.tipoId),
    fecha: texto(body.fecha),
    estado: texto(body.estado).toUpperCase(),
    severidad: texto(body.severidad).toUpperCase() || null,
    observaciones: texto(body.observaciones),
    requiereSeguimiento: ['1', 'true'].includes(texto(body.requiereSeguimiento).toLowerCase()),
    fechaSeguimiento: texto(body.fechaSeguimiento) || null,
  };

  if (datos.sitio.length < 5 || datos.sitio.length > 60) {
    errores.sitio = 'El nombre del sitio o equipo debe tener entre 5 y 60 caracteres';
  }

  if (!Number.isInteger(datos.tipoId) || !sql.tipoExiste.get(datos.tipoId)) {
    errores.tipoId = 'El tipo de inspección no es válido';
  }

  if (!esFechaValida(datos.fecha)) {
    errores.fecha = 'La fecha de inspección es obligatoria (YYYY-MM-DD)';
  } else if (datos.fecha > hoyLocal()) {
    errores.fecha = 'La fecha de inspección no puede ser futura';
  }

  if (!ESTADOS.includes(datos.estado)) {
    errores.estado = 'El estado debe ser CONFORME o NO_CONFORME';
  } else if (datos.estado === 'NO_CONFORME') {
    if (!SEVERIDADES.includes(datos.severidad)) {
      errores.severidad = 'La severidad es obligatoria cuando el estado es No conforme';
    }
    if (datos.observaciones.length < 20) {
      errores.observaciones = 'Las observaciones deben tener al menos 20 caracteres cuando es No conforme';
    }
  } else {
    datos.severidad = null; // una inspección conforme no lleva severidad
  }

  if (datos.requiereSeguimiento) {
    if (!esFechaValida(datos.fechaSeguimiento)) {
      errores.fechaSeguimiento = 'La fecha de seguimiento es obligatoria (YYYY-MM-DD)';
    } else if (esFechaValida(datos.fecha) && datos.fechaSeguimiento <= datos.fecha) {
      errores.fechaSeguimiento = 'La fecha de seguimiento debe ser posterior a la fecha de inspección';
    }
  } else {
    datos.fechaSeguimiento = null;
  }

  const minimo = datos.severidad === 'CRITICA' ? MIN_FOTOS_CRITICA : MIN_FOTOS;
  if (fotos.length < minimo) {
    errores.fotos =
      datos.severidad === 'CRITICA'
        ? `Una inspección con severidad Crítica requiere al menos ${MIN_FOTOS_CRITICA} fotografías`
        : `Debes adjuntar al menos ${MIN_FOTOS} fotografía`;
  } else if (fotos.length > MAX_FOTOS) {
    errores.fotos = `Se permiten como máximo ${MAX_FOTOS} fotografías`;
  }

  return { datos, errores };
}

/* ---------- Endpoints ---------- */

// GET /inspecciones?estado=CONFORME|NO_CONFORME
inspeccionesRouter.get('/', (req, res) => {
  const estado = texto(req.query.estado).toUpperCase();
  if (estado && !ESTADOS.includes(estado)) {
    return responderValidacion(res, { estado: 'El filtro estado debe ser CONFORME o NO_CONFORME' });
  }
  const filas = estado
    ? sql.listarPorEstado.all(req.usuario.id, estado)
    : sql.listar.all(req.usuario.id);
  res.json(filas.map((f) => aInspeccionDto(req, f)));
});

// GET /inspecciones/:id
inspeccionesRouter.get('/:id', (req, res) => {
  const fila = buscarInspeccionPropia(req, res);
  if (!fila) return;
  res.json(aInspeccionDto(req, fila, sql.fotos.all(fila.id)));
});

// POST /inspecciones  (multipart/form-data: campos de la inspección + 1 a 3 archivos en "fotos")
inspeccionesRouter.post('/', recibirFotos, (req, res) => {
  const archivos = req.files ?? [];
  const nombres = archivos.map((a) => a.filename);
  const { datos, errores } = validarInspeccion(req.body ?? {}, archivos);

  if (Object.keys(errores).length) {
    borrarArchivos(nombres);
    return responderValidacion(res, errores);
  }

  let id;
  try {
    id = transaccion(() => {
      const { correlativo } = sql.siguienteCorrelativo.get(req.usuario.id);
      const codigo = `INS-${config.carne}-${String(correlativo).padStart(3, '0')}`;
      const { lastInsertRowid } = sql.insertar.run(
        codigo,
        req.usuario.id,
        datos.tipoId,
        datos.sitio,
        datos.fecha,
        datos.estado,
        datos.severidad,
        datos.observaciones || null,
        datos.requiereSeguimiento ? 1 : 0,
        datos.fechaSeguimiento,
      );
      nombres.forEach((nombre, i) => sql.insertarFoto.run(lastInsertRowid, nombre, i + 1));
      return Number(lastInsertRowid);
    });
  } catch (error) {
    borrarArchivos(nombres);
    throw error;
  }

  const fila = sql.porId.get(id);
  res.status(201).json(aInspeccionDto(req, fila, sql.fotos.all(id)));
});

// DELETE /inspecciones/:id
inspeccionesRouter.delete('/:id', (req, res) => {
  const fila = buscarInspeccionPropia(req, res);
  if (!fila) return;
  const archivos = sql.fotos.all(fila.id).map((f) => f.archivo);
  sql.eliminar.run(fila.id); // las fotografías se eliminan en cascada
  borrarArchivos(archivos);
  res.json({ mensaje: `Inspección ${fila.codigo} eliminada`, id: fila.id });
});
