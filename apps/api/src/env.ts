import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const API_ROOT = path.resolve(here, '..');
export const WEB_DIST = path.resolve(API_ROOT, '../web/dist');

// Carga sencilla de apps/api/.env sin dependencias externas.
const envFile = path.join(API_ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const key = m[1];
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

if (!process.env.DATABASE_URL) process.env.DATABASE_URL = 'file:../../../data/lifeos.db';

export const HOST = process.env.HOST || '127.0.0.1';
export const PORT = (() => {
  const p = Number(process.env.PORT);
  return Number.isInteger(p) && p > 0 && p < 65536 ? p : 8787;
})();
export const DATABASE_URL = process.env.DATABASE_URL;
export const IS_DEMO = process.env.LIFEOS_DEMO === '1' || DATABASE_URL.includes('demo');

/** Ruta absoluta del archivo SQLite. Prisma resuelve las rutas relativas respecto a prisma/schema.prisma. */
export function resolveSqlitePath(url: string = DATABASE_URL): string {
  const raw = url.replace(/^file:/, '').split('?')[0];
  if (path.isAbsolute(raw) || /^[A-Za-z]:[\\/]/.test(raw)) return raw;
  return path.resolve(API_ROOT, 'prisma', raw);
}

export const DB_PATH = resolveSqlitePath();
