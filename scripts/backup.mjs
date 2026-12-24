#!/usr/bin/env node
// LifeOS — Copia de seguridad de la base de datos SQLite.
// Uso: npm run backup            → data/lifeos.db
//      npm run backup -- --demo  → data/lifeos-demo.db
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir, backupDir, stamp } from './lib.mjs';

const demo = process.argv.includes('--demo');
const dbFile = path.join(dataDir, demo ? 'lifeos-demo.db' : 'lifeos.db');

if (!fs.existsSync(dbFile)) {
  console.error(`✗ No existe la base de datos ${path.relative(process.cwd(), dbFile)}.`);
  process.exit(1);
}

fs.mkdirSync(backupDir, { recursive: true });
const fileName = `lifeos-${demo ? 'demo-' : ''}backup-${stamp()}.db`;
const dest = path.join(backupDir, fileName);

let mode = 'instantánea SQLite (VACUUM INTO)';
try {
  const db = new DatabaseSync(dbFile);
  try {
    db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
  } finally {
    db.close();
  }
} catch (err) {
  mode = 'copia directa del archivo';
  console.warn(`⚠ No se pudo usar VACUUM INTO (${err?.message ?? err}); se copia el archivo tal cual.`);
  fs.copyFileSync(dbFile, dest);
}

// Conservar solo las 20 copias más recientes de este tipo.
const prefix = demo ? 'lifeos-demo-backup-' : 'lifeos-backup-';
const copies = fs
  .readdirSync(backupDir)
  .filter((f) => f.startsWith(prefix) && f.endsWith('.db'))
  .sort()
  .reverse();
for (const old of copies.slice(20)) {
  try {
    fs.unlinkSync(path.join(backupDir, old));
  } catch {
    // sin importancia
  }
}

const sizeKb = (fs.statSync(dest).size / 1024).toFixed(1);
console.log(`✓ Copia de seguridad creada (${mode}):`);
console.log(`  ${dest}`);
console.log(`  ${sizeKb} KB · ${new Date().toLocaleString('es-ES')}`);
console.log('  Para restaurarla: npm run restore -- "' + path.relative(process.cwd(), dest) + '"' + (demo ? ' --demo' : ''));
