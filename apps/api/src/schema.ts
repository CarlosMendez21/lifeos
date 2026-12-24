import fs from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { IS_PACKAGED } from './env';

declare const __dirname: string;

function splitSqlStatements(sql: string): string[] {
  const lines = sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return lines
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * En la app empaquetada (.exe) la base de datos se crea en el primer arranque.
 * Ejecuta el SQL inicial (generado con `prisma migrate diff --from-empty`) si aún no existe el esquema.
 * En desarrollo las migraciones las aplica Prisma CLI (`npm run setup`).
 */
export async function ensureSchema(prisma: PrismaClient): Promise<void> {
  if (!IS_PACKAGED) return;
  const existing = await prisma.$queryRawUnsafe<Array<{ name: string }>>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'AppSettings'");
  if (Array.isArray(existing) && existing.length > 0) return;
  const initSqlPath = path.join(__dirname, 'prisma', 'init.sql');
  if (!fs.existsSync(initSqlPath)) throw new Error('No se encontró el esquema inicial (prisma/init.sql) dentro de la aplicación.');
  const sql = fs.readFileSync(initSqlPath, 'utf8');
  for (const statement of splitSqlStatements(sql)) {
    await prisma.$executeRawUnsafe(statement);
  }
}
