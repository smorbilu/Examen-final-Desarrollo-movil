// Borra la base de datos y las fotografías subidas. Uso: npm run reset-db
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.rmSync(config.dataDir, { recursive: true, force: true });
for (const archivo of fs.existsSync(config.uploadsDir) ? fs.readdirSync(config.uploadsDir) : []) {
  if (archivo !== '.gitkeep') fs.rmSync(path.join(config.uploadsDir, archivo), { force: true });
}
console.log('Base de datos y fotografías eliminadas. Se recrearán al iniciar el servidor.');
