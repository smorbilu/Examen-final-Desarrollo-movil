import path from 'node:path';

export const ROOT_DIR = path.resolve(import.meta.dirname, '..');

export const config = {
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: process.env.JWT_SECRET ?? 'cambia-este-secreto-en-el-archivo-env',
  jwtExpiracion: process.env.JWT_EXPIRACION ?? '8h',
  // Últimos cuatro dígitos del carné del estudiante: se usan en el código INS-XXXX-NNN
  carne: process.env.CARNE ?? '0858',
  dataDir: path.resolve(ROOT_DIR, process.env.DATA_DIR ?? 'data'),
  uploadsDir: path.resolve(ROOT_DIR, process.env.UPLOADS_DIR ?? 'uploads'),
};
