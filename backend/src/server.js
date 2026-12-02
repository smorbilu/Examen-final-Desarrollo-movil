import os from 'node:os';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import './db.js';
import { autenticar } from './middleware/auth.js';
import { authRouter } from './routes/auth.routes.js';
import { perfilRouter } from './routes/perfil.routes.js';
import { tiposRouter } from './routes/tipos.routes.js';
import { inspeccionesRouter } from './routes/inspecciones.routes.js';

const app = express();

app.set('trust proxy', true); // respeta X-Forwarded-Proto/Host si se usa un túnel (ngrok, etc.)
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true, carne: config.carne }));
app.use('/uploads', express.static(config.uploadsDir, { maxAge: '7d', fallthrough: false }));

// Público
app.use('/auth', authRouter);

// Protegidos con token (401 si falta o es inválido)
app.use('/perfil', autenticar, perfilRouter);
app.use('/tipos-inspeccion', autenticar, tiposRouter);
app.use('/inspecciones', autenticar, inspeccionesRouter);

app.use((_req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada' }));

// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ mensaje: 'El cuerpo de la petición no es JSON válido' });
  }
  if (error.status === 404 || error.statusCode === 404) {
    return res.status(404).json({ mensaje: 'Archivo no encontrado' });
  }
  console.error(error);
  res.status(500).json({ mensaje: 'Error interno del servidor' });
});

app.listen(config.port, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${config.port}`);
  console.log(`InspectaApp API escuchando en el puerto ${config.port} (carné ${config.carne})`);
  console.log(['Accesible en:', `http://localhost:${config.port}`, ...ips].join('\n  '));
});
