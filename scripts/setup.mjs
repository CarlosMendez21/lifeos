#!/usr/bin/env node
// LifeOS — Preparación del entorno local: dependencias, .env, Prisma y base de datos.
import fs from 'node:fs';
import path from 'node:path';
import { root, apiDir, dataDir, backupDir, run } from './lib.mjs';

const nodeMajor = Number(process.versions.node.split('.')[0]);
console.log(`LifeOS setup · Node ${process.versions.node}`);
if (nodeMajor < 20) {
  console.error('✗ Se requiere Node.js 20 o superior.');
  process.exit(1);
}

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });

const needsInstall = !fs.existsSync(path.join(root, 'node_modules')) || !fs.existsSync(path.join(root, 'node_modules', 'fastify'));
if (needsInstall) {
  console.log('\n▶ Instalando dependencias (npm install)…');
  run('npm', ['install'], root);
} else {
  console.log('✓ Dependencias ya instaladas.');
}

const envPath = path.join(apiDir, '.env');
if (!fs.existsSync(envPath)) {
  const example = path.join(apiDir, '.env.example');
  if (fs.existsSync(example)) fs.copyFileSync(example, envPath);
  else fs.writeFileSync(envPath, 'DATABASE_URL="file:../../../data/lifeos.db"\n');
  console.log('✓ Creado apps/api/.env a partir del ejemplo.');
} else {
  console.log('✓ apps/api/.env ya existe (no se modifica).');
}

console.log('\n▶ Generando cliente Prisma…');
run('npx', ['prisma', 'generate'], apiDir);

console.log('\n▶ Aplicando migraciones a data/lifeos.db…');
run('npx', ['prisma', 'migrate', 'deploy'], apiDir);

console.log('\n✓ Entorno preparado.');
console.log('  · Desarrollo:   npm run dev      (web en http://127.0.0.1:5173, API en 8787)');
console.log('  · Uso diario:   npm run build && npm run launch   (http://127.0.0.1:8787)');
console.log('  · Demo:         npm run demo     (base separada data/lifeos-demo.db, puerto 8788)');
