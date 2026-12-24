import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export default async function setup(): Promise<void> {
  const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dataDir = path.resolve(apiRoot, '../../data');
  fs.mkdirSync(dataDir, { recursive: true });
  for (const f of ['test.db', 'test.db-journal', 'test.db-wal', 'test.db-shm']) {
    const p = path.join(dataDir, f);
    if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  }
  const env = { ...process.env, DATABASE_URL: 'file:../../../data/test.db' };
  try {
    execSync('npx prisma migrate deploy', { cwd: apiRoot, env, stdio: 'pipe' });
  } catch (err: any) {
    throw new Error(`No se pudo preparar la base de datos de pruebas: ${err.stdout?.toString() ?? ''} ${err.stderr?.toString() ?? ''}`);
  }
}
