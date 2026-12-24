#!/usr/bin/env node
// LifeOS — Restauración de una copia de seguridad SQLite.
// Uso: npm run restore                       → usa la copia más reciente de backups/
//      npm run restore -- backups/archivo.db  → usa ese archivo
//      añade --demo para operar sobre data/lifeos-demo.db
import fs from 'node:fs';
import path from 'node:path';
import { root, dataDir, backupDir, stamp, waitForHealth } from './lib.mjs';

const rawArgs = process.argv.slice(2);
const demo = rawArgs.includes('--demo');
const args = rawArgs.filter((a) => a !== '--demo');
const dbFile = path.join(dataDir, demo ? 'lifeos-demo.db' : 'lifeos.db');
const prefix = demo ? 'lifeos-demo-backup-' : 'lifeos-backup-';

let source = args[0];
if (!source) {
  if (!fs.existsSync(backupDir)) {
    console.error('✗ No existe la carpeta backups/. Crea antes una copia con: npm run backup');
    process.exit(1);
  }
  const copies = fs
    .readdirSync(backupDir)
    .filter((f) => f.startsWith(prefix) && f.endsWith('.db'))
    .sort()
    .reverse();
  if (copies.length === 0) {
    console.error(`✗ No hay copias (${prefix}*.db) en backups/. Crea una con: npm run backup${demo ? ' -- --demo' : ''}`);
    process.exit(1);
  }
  source = path.join(backupDir, copies[0]);
}
if (!path.isAbsolute(source)) source = path.resolve(root, source);

if (!fs.existsSync(source)) {
  console.error(`✗ No se encuentra el archivo de copia: ${source}`);
  process.exit(1);
}

const header = fs.readFileSync(source).subarray(0, 16).toString('latin1');
if (!header.startsWith('SQLite format 3')) {
  console.error('✗ El archivo no es una base de datos SQLite válida de LifeOS.');
  process.exit(1);
}

const port = demo ? process.env.DEMO_PORT || '8788' : process.env.PORT || '8787';
if (await waitForHealth(`http://127.0.0.1:${port}`, 900)) {
  console.error('✗ LifeOS está en ejecución. Detenlo antes de restaurar (Ctrl+C o cierra su ventana) y vuelve a intentarlo.');
  console.error('  No se ha modificado ningún dato.');
  process.exit(1);
}

fs.mkdirSync(dataDir, { recursive: true });
if (fs.existsSync(dbFile) && fs.statSync(dbFile).size > 0) {
  fs.mkdirSync(backupDir, { recursive: true });
  const safety = path.join(backupDir, `pre-restore-${stamp()}.db`);
  try {
    fs.copyFileSync(dbFile, safety);
    console.log(`· Copia de seguridad de los datos actuales: ${path.relative(root, safety)}`);
  } catch (err) {
    console.warn(`⚠ No se pudo guardar una copia previa de los datos actuales: ${err?.message ?? err}`);
  }
}

fs.copyFileSync(source, dbFile);
for (const suffix of ['-wal', '-shm', '-journal']) {
  try {
    fs.unlinkSync(dbFile + suffix);
  } catch {
    // no existía
  }
}

console.log('✓ Base de datos restaurada:');
console.log(`  Origen:  ${path.relative(root, source)}`);
console.log(`  Destino: ${path.relative(root, dbFile)}${demo ? ' (DEMO)' : ''}`);
console.log('  Arranca LifeOS con: ' + (demo ? 'npm run demo' : 'npm run launch'));
