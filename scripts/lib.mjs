// Utilidades compartidas por los scripts de LifeOS.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const apiDir = path.join(root, 'apps', 'api');
export const webDir = path.join(root, 'apps', 'web');
export const webDist = path.join(webDir, 'dist');
export const dataDir = path.join(root, 'data');
export const backupDir = path.join(root, 'backups');

/** Ejecuta un comando de forma síncrona mostrando la salida; termina el proceso si falla. */
export function run(cmd, args, cwd = root, env = process.env) {
  const result = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) {
    console.error(`\n✗ No se pudo ejecutar "${cmd}": ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`\n✗ Falló: ${cmd} ${args.join(' ')} (código ${result.status ?? 'desconocido'})`);
    process.exit(result.status ?? 1);
  }
}

export function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** Comprueba si el servidor de LifeOS responde en la URL indicada. */
export async function waitForHealth(baseUrl, timeoutMs = 1000) {
  try {
    const res = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(timeoutMs) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Espera hasta que el servidor responda o se agote el tiempo. Devuelve true si está listo. */
export async function waitUntilReady(baseUrl, totalMs = 60000, stepMs = 600) {
  const start = Date.now();
  while (Date.now() - start < totalMs) {
    if (await waitForHealth(baseUrl, 900)) return true;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  return false;
}

/** Abre una URL en el navegador predeterminado del sistema. */
export function openBrowser(url) {
  try {
    let child;
    if (process.platform === 'win32') child = spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true });
    else if (process.platform === 'darwin') child = spawn('open', [url], { stdio: 'ignore', detached: true });
    else child = spawn('xdg-open', [url], { stdio: 'ignore', detached: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Si no se puede abrir el navegador, la URL se muestra en consola.
  }
}
