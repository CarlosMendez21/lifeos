import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

declare const __dirname: string;

const hasDirname = typeof __dirname !== 'undefined';
const here = hasDirname ? __dirname : path.dirname(fileURLToPath(import.meta.url));

/** true cuando la API se ejecuta dentro del LifeOS.exe empaquetado (pkg). */
export const IS_PACKAGED = typeof (process as unknown as { pkg?: unknown }).pkg !== 'undefined';

/** Raíz de la API en desarrollo (apps/api) o carpeta virtual del paquete dentro del .exe. */
export const API_ROOT = IS_PACKAGED ? here : path.resolve(here, '..');

/** Carpeta de la aplicación (C:\LifeOS) donde viven data/ y backups/. */
export const APP_DIR = IS_PACKAGED ? path.dirname(process.execPath) : path.resolve(API_ROOT, '../..');

/** Carpeta de datos: data/ junto al ejecutable (o LIFEOS_DATA_DIR si se indica). */
export const DATA_DIR = process.env.LIFEOS_DATA_DIR ? path.resolve(process.env.LIFEOS_DATA_DIR) : path.join(APP_DIR, 'data');

/** Web compilada: apps/web/dist en desarrollo; assets "web/" del snapshot dentro del .exe. */
export const WEB_DIST = IS_PACKAGED ? path.join(here, 'web') : path.resolve(API_ROOT, '../web/dist');

if (IS_PACKAGED) {
  // Modo ejecutable: sin .env; la base de datos vive en data/lifeos.db junto al .exe.
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // La app de ventana no tiene consola: console.* se redirige a data/lifeos.log.
  const logFile = path.join(DATA_DIR, 'lifeos.log');
  const toLog = (...args: unknown[]): void => {
    try {
      const text = args
        .map((a) => {
          if (typeof a === 'string') return a;
          if (a instanceof Error) return a.stack || a.message;
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        })
        .join(' ');
      fs.appendFileSync(logFile, `${text}\n`);
    } catch {
      // Sin registro disponible: no es crítico.
    }
  };
  console.log = toLog as typeof console.log;
  console.info = toLog as typeof console.info;
  console.warn = toLog as typeof console.warn;
  console.error = toLog as typeof console.error;
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = `file:${path.join(DATA_DIR, 'lifeos.db').replace(/\\/g, '/')}`;
  }
  // Extrae el motor de Prisma y el esquema a una carpeta escribible (el snapshot es de solo lectura).
  try {
    const runtimeDir = path.join(DATA_DIR, 'runtime');
    fs.mkdirSync(runtimeDir, { recursive: true });
    const snapshotPrisma = path.join(here, 'prisma');
    for (const file of ['query_engine-windows.dll.node', 'schema.prisma']) {
      const src = path.join(snapshotPrisma, file);
      if (!fs.existsSync(src)) continue;
      const dst = path.join(runtimeDir, file);
      const srcSize = fs.statSync(src).size;
      const dstSize = fs.existsSync(dst) ? fs.statSync(dst).size : -1;
      if (srcSize !== dstSize) fs.writeFileSync(dst, fs.readFileSync(src));
      if (file.endsWith('.node')) process.env.PRISMA_QUERY_ENGINE_LIBRARY = dst;
    }
  } catch {
    // Si falla la extracción, Prisma intentará su ruta por defecto.
  }
} else {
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
}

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
