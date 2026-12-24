#!/usr/bin/env node
// LifeOS — Entorno de DEMOSTRACIÓN con base de datos separada (data/lifeos-demo.db, puerto 8788).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { root, apiDir, webDist, run, waitForHealth, openBrowser } from './lib.mjs';

const DEMO_URL = 'file:../../../data/lifeos-demo.db';
const PORT = process.env.DEMO_PORT || '8788';
const baseUrl = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, DATABASE_URL: DEMO_URL, LIFEOS_DEMO: '1', PORT };

if (await waitForHealth(baseUrl, 1200)) {
  console.log(`El entorno DEMO ya está en marcha en ${baseUrl}. Abriendo el navegador…`);
  openBrowser(baseUrl);
  process.exit(0);
}

fs.mkdirSync(path.join(root, 'data'), { recursive: true });

console.log('▶ Preparando base de datos DEMO (migraciones)…');
run('npx', ['prisma', 'migrate', 'deploy'], apiDir, env);

console.log('▶ Generando datos de demostración…');
run('npx', ['tsx', 'prisma/seed.ts'], apiDir, env);

if (!fs.existsSync(path.join(webDist, 'index.html'))) {
  console.log('▶ Compilando la aplicación…');
  run('npm', ['run', 'build'], root);
}

console.log(`\n▶ Iniciando LifeOS DEMO en ${baseUrl} …`);
console.log('  Base de datos: data/lifeos-demo.db (separada de tus datos reales)');
console.log('  Deja esta ventana abierta mientras uses la demo. Ctrl+C o cerrarla la detiene.\n');

const child = spawn('npm', ['run', 'start'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32', env });

let opened = false;
const timer = setInterval(async () => {
  if (opened) return;
  if (await waitForHealth(baseUrl, 900)) {
    opened = true;
    clearInterval(timer);
    console.log(`\n✓ LifeOS DEMO lista. Abriendo ${baseUrl} en el navegador…`);
    openBrowser(baseUrl);
  } else if (child.exitCode !== null) {
    clearInterval(timer);
  }
}, 500);

child.on('exit', (code) => {
  clearInterval(timer);
  process.exit(code ?? 0);
});

setTimeout(() => {
  if (!opened && !child.exitCode) {
    console.error(`\n⚠ El servidor DEMO aún no responde en ${baseUrl}. Revisa los mensajes anteriores.`);
  }
}, 90000).unref();
