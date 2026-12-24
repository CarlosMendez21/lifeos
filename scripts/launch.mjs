#!/usr/bin/env node
// LifeOS — Lanzador local: compila si hace falta, inicia el servidor y abre el navegador.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { root, webDist, run, waitForHealth, waitUntilReady, openBrowser } from './lib.mjs';

const PORT = process.env.PORT || '8787';
const url = `http://127.0.0.1:${PORT}`;

if (await waitForHealth(url, 1200)) {
  console.log(`LifeOS ya está en marcha en ${url}. Abriendo el navegador…`);
  openBrowser(url);
  process.exit(0);
}

if (!fs.existsSync(path.join(webDist, 'index.html'))) {
  console.log('▶ Compilando la aplicación (solo es necesario la primera vez)…');
  run('npm', ['run', 'build'], root);
}

const envPath = path.join(root, 'apps', 'api', '.env');
if (!fs.existsSync(envPath)) {
  console.log('▶ Preparando entorno por primera vez…');
  run('npm', ['run', 'setup'], root);
}

console.log(`▶ Iniciando LifeOS en ${url} …`);
console.log('  (Deja esta ventana abierta mientras uses la app. Ctrl+C o cerrar la ventana la detiene.)\n');

const child = spawn('npm', ['run', 'start'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32', env: process.env });

let opened = false;
const timer = setInterval(async () => {
  if (opened) return;
  if (await waitForHealth(url, 900)) {
    opened = true;
    clearInterval(timer);
    console.log(`\n✓ LifeOS listo. Abriendo ${url} en el navegador…`);
    openBrowser(url);
  } else if (child.exitCode !== null) {
    clearInterval(timer);
  }
}, 500);

child.on('exit', (code) => {
  clearInterval(timer);
  process.exit(code ?? 0);
});

// Si en 90 s no responde, se avisa pero se deja el proceso en marcha para ver los logs.
setTimeout(() => {
  if (!opened) {
    if (!child.exitCode) {
      console.error(`\n⚠ El servidor aún no responde en ${url}. Revisa los mensajes anteriores.`);
      openBrowser(url);
    }
  }
}, 90000).unref();

void waitUntilReady;
