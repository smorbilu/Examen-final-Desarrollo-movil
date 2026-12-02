import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = new DatabaseSync(path.join(config.dataDir, 'inspecta.db'));

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS usuarios (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    correo           TEXT    NOT NULL UNIQUE,
    password_hash    TEXT    NOT NULL,
    nombre_completo  TEXT    NOT NULL,
    telefono         TEXT,
    cargo            TEXT,
    zona_asignada    TEXT,
    -- último correlativo usado para el código INS-XXXX-NNN (único por usuario, no se reutiliza)
    correlativo      INTEGER NOT NULL DEFAULT 0,
    creado_en        TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tipos_inspeccion (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre       TEXT    NOT NULL UNIQUE,
    descripcion  TEXT
  );

  CREATE TABLE IF NOT EXISTS inspecciones (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo                TEXT    NOT NULL,
    usuario_id            INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_id               INTEGER NOT NULL REFERENCES tipos_inspeccion(id),
    sitio                 TEXT    NOT NULL,
    fecha                 TEXT    NOT NULL,
    estado                TEXT    NOT NULL CHECK (estado IN ('CONFORME', 'NO_CONFORME')),
    severidad             TEXT    CHECK (severidad IN ('BAJA', 'MEDIA', 'ALTA', 'CRITICA')),
    observaciones         TEXT,
    requiere_seguimiento  INTEGER NOT NULL DEFAULT 0,
    fecha_seguimiento     TEXT,
    creado_en             TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (usuario_id, codigo)
  );

  CREATE TABLE IF NOT EXISTS fotografias (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    inspeccion_id  INTEGER NOT NULL REFERENCES inspecciones(id) ON DELETE CASCADE,
    archivo        TEXT    NOT NULL,
    orden          INTEGER NOT NULL,
    creado_en      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_inspecciones_usuario ON inspecciones(usuario_id);
  CREATE INDEX IF NOT EXISTS idx_fotografias_inspeccion ON fotografias(inspeccion_id);
`);

/** Ejecuta fn dentro de una transacción; hace ROLLBACK si lanza un error. */
export function transaccion(fn) {
  db.exec('BEGIN');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function sembrarDatos() {
  const tipos = [
    ['Extintores', 'Revisión de carga, presión, señalización y vencimiento de extintores'],
    ['Instalaciones eléctricas', 'Tableros, cableado, tomacorrientes y puesta a tierra'],
    ['Bodegas', 'Orden, almacenamiento seguro y rutas de evacuación en bodegas'],
    ['Maquinaria', 'Guardas de seguridad, mantenimiento y operación de maquinaria'],
    ['Salidas de emergencia', 'Señalización, iluminación y accesibilidad de salidas'],
  ];
  const insertarTipo = db.prepare(
    'INSERT OR IGNORE INTO tipos_inspeccion (nombre, descripcion) VALUES (?, ?)',
  );
  for (const [nombre, descripcion] of tipos) insertarTipo.run(nombre, descripcion);

  // Usuarios de prueba: [correo, contraseña, nombre, teléfono, cargo, zona].
  // El segundo sirve para probar el aislamiento por usuario (403).
  const usuarios = [
    ['luis@gmail.com', 'luis123', 'Inspector de Campo', '55551234', 'Inspector de seguridad', 'Zona 10, Guatemala'],
    ['inspector2@inspecta.com', 'Inspecta123', 'Segundo Inspector', '55559876', 'Inspector auxiliar', 'Mixco'],
  ];
  const existe = db.prepare('SELECT 1 FROM usuarios WHERE correo = ?');
  const insertarUsuario = db.prepare(`
    INSERT INTO usuarios (correo, password_hash, nombre_completo, telefono, cargo, zona_asignada)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const [correo, password, nombre, telefono, cargo, zona] of usuarios) {
    if (!existe.get(correo)) {
      insertarUsuario.run(correo, bcrypt.hashSync(password, 10), nombre, telefono, cargo, zona);
    }
  }
}

sembrarDatos();
