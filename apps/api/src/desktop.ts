import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_DIR, DATA_DIR, IS_PACKAGED } from './env';

const LOG_FILE = path.join(DATA_DIR, 'lifeos.log');

function writeLog(line: string): void {
  if (!IS_PACKAGED) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, `${line}\n`);
  } catch {
    // Sin registro disponible: no es crítico.
  }
}

/** Registro seguro: en el .exe (sin consola) escribe en data/lifeos.log. */
export function logInfo(message: string): void {
  if (IS_PACKAGED) writeLog(`[${new Date().toISOString()}] ${message}`);
  else console.log(message);
}

export function logError(message: string, err?: unknown): void {
  const detail = err instanceof Error ? `${err.message}\n${err.stack ?? ''}` : err !== undefined ? String(err) : '';
  const text = `${message}${detail ? `\n${detail}` : ''}`;
  if (IS_PACKAGED) writeLog(`[${new Date().toISOString()}] ERROR ${text}`);
  else console.error(message, err ?? '');
}

/** Busca un navegador basado en Chromium para abrir la ventana tipo app. */
export function findBrowser(): string | null {
  if (process.platform !== 'win32') return null;
  const roots = [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env['LOCALAPPDATA']].filter((v): v is string => Boolean(v));
  const relatives = [
    ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
    ['Google', 'Chrome', 'Application', 'chrome.exe'],
    ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
  ];
  for (const root of roots) {
    for (const rel of relatives) {
      const candidate = path.join(root, ...rel);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

/**
 * Abre LifeOS en una ventana de aplicación (sin pestañas ni barra de direcciones) si hay Edge/Chrome.
 * Si no, abre el navegador predeterminado. LIFEOS_NO_WINDOW=1 lo omite (pruebas automatizadas).
 */
export function openAppWindow(url: string): void {
  if (process.env.LIFEOS_NO_WINDOW === '1') {
    logInfo(`Ventana omitida por LIFEOS_NO_WINDOW=1 (${url})`);
    return;
  }
  try {
    if (process.platform === 'win32') {
      const browser = findBrowser();
      if (browser) {
        const args = [`--app=${url}`, '--window-size=1480,940', '--no-first-run', '--no-default-browser-check'];
        const child = spawn(browser, args, { detached: true, stdio: 'ignore', cwd: APP_DIR });
        child.on('error', () => {});
        child.unref();
        logInfo(`Ventana de aplicación abierta con ${browser}`);
        return;
      }
      const child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
      child.on('error', () => {});
      child.unref();
      logInfo('Abierto en el navegador predeterminado');
      return;
    }
    const cmd = process.platform === 'darwin' ? 'open' : 'xdg-open';
    const child = spawn(cmd, [url], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch (err) {
    logError('No se pudo abrir la ventana de LifeOS', err);
  }
}
