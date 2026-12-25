import fs from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';

/** Horas mínimas entre dos copias automáticas. */
export const AUTO_BACKUP_INTERVAL_HOURS = 20;
/** Número máximo de copias automáticas que se conservan. */
export const AUTO_BACKUP_KEEP = 14;
const PREFIX = 'lifeos-auto-';

/** Indica si toca crear una copia según la fecha de la última copia automática. */
export function shouldRunAutoBackup(lastMs: number | null, now: number, intervalHours: number = AUTO_BACKUP_INTERVAL_HOURS): boolean {
  if (lastMs === null) return true;
  return now - lastMs >= intervalHours * 3600_000;
}

function listAutoBackups(backupsDir: string): { name: string; mtimeMs: number }[] {
  if (!fs.existsSync(backupsDir)) return [];
  return fs
    .readdirSync(backupsDir)
    .filter((n) => n.startsWith(PREFIX) && n.endsWith('.db'))
    .map((name) => ({ name, mtimeMs: fs.statSync(path.join(backupsDir, name)).mtimeMs }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

/** Borra las copias automáticas más antiguas y conserva las `keep` más recientes. */
export function pruneAutoBackups(backupsDir: string, keep: number = AUTO_BACKUP_KEEP): string[] {
  const removed: string[] = [];
  for (const old of listAutoBackups(backupsDir).slice(keep)) {
    try {
      fs.rmSync(path.join(backupsDir, old.name), { force: true });
      removed.push(old.name);
    } catch {
      // Si no se puede borrar una copia antigua, no es crítico.
    }
  }
  return removed;
}

/**
 * Crea una copia de la base SQLite en `backupsDir` si la última tiene más de 20 horas.
 * Devuelve la ruta de la copia nueva, o null si no hizo falta.
 */
export async function runAutoBackup(
  prisma: Pick<PrismaClient, '$queryRawUnsafe'>,
  dbPath: string,
  backupsDir: string,
  now: number = Date.now(),
): Promise<string | null> {
  if (!fs.existsSync(dbPath)) return null;
  const existing = listAutoBackups(backupsDir);
  if (!shouldRunAutoBackup(existing[0]?.mtimeMs ?? null, now)) return null;

  fs.mkdirSync(backupsDir, { recursive: true });
  try {
    await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(FULL);');
  } catch {
    // El modo de journal por defecto no usa WAL; no es un error.
  }
  const d = new Date(now);
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const dest = path.join(backupsDir, `${PREFIX}${stamp}.db`);
  fs.copyFileSync(dbPath, dest);
  pruneAutoBackups(backupsDir);
  return dest;
}
