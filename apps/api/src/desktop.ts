import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { API_ROOT, APP_DIR, DATA_DIR, IS_PACKAGED } from './env';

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

/** Archivos de la ventana nativa, incluidos en el .exe (assets "window/"). */
const WINDOW_FILES = [
  'LifeOSWindow.exe',
  'Microsoft.Web.WebView2.Core.dll',
  'Microsoft.Web.WebView2.WinForms.dll',
  'WebView2Loader.dll',
];

/** true si el motor WebView2 de Windows está instalado (lo traen Windows 11 y Edge). */
export function hasWebView2Runtime(): boolean {
  if (process.platform !== 'win32') return false;
  const roots = [process.env['PROGRAMFILES(X86)'], process.env['PROGRAMFILES'], process.env['LOCALAPPDATA']].filter(
    (v): v is string => Boolean(v),
  );
  for (const root of roots) {
    const dir = path.join(root, 'Microsoft', 'EdgeWebView', 'Application');
    try {
      if (fs.readdirSync(dir).some((name) => fs.existsSync(path.join(dir, name, 'msedgewebview2.exe')))) return true;
    } catch {
      // Esa carpeta no existe.
    }
  }
  return false;
}

/** Extrae LifeOSWindow.exe y sus DLL desde el .exe a data/runtime/window (carpeta escribible). */
function prepareNativeWindow(): string | null {
  if (!IS_PACKAGED) return null;
  const srcDir = path.join(API_ROOT, 'window');
  const dstDir = path.join(DATA_DIR, 'runtime', 'window');
  try {
    fs.mkdirSync(dstDir, { recursive: true });
    for (const file of WINDOW_FILES) {
      const src = path.join(srcDir, file);
      if (!fs.existsSync(src)) return null;
      const dst = path.join(dstDir, file);
      const srcSize = fs.statSync(src).size;
      const dstSize = fs.existsSync(dst) ? fs.statSync(dst).size : -1;
      if (srcSize !== dstSize) fs.writeFileSync(dst, fs.readFileSync(src));
    }
    return path.join(dstDir, 'LifeOSWindow.exe');
  } catch (err) {
    logError('No se pudo preparar la ventana nativa de LifeOS', err);
    return null;
  }
}

/** Busca un navegador basado en Chromium para abrir la ventana tipo app (respaldo). */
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

/** Respaldo en Windows: ventana sin pestañas de Edge/Chrome o el navegador predeterminado. */
function openBrowserWindow(url: string): void {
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
}

/**
 * Abre LifeOS en una ventana propia de Windows (WebView2, sin navegador visible).
 * Si no hay WebView2 o la ventana falla, usa Edge/Chrome en modo app o el navegador predeterminado.
 * LIFEOS_NO_WINDOW=1 lo omite (pruebas automatizadas).
 */
export function openAppWindow(url: string): void {
  if (process.env.LIFEOS_NO_WINDOW === '1') {
    logInfo(`Ventana omitida por LIFEOS_NO_WINDOW=1 (${url})`);
    return;
  }
  try {
    if (process.platform === 'win32') {
      if (hasWebView2Runtime()) {
        const exe = prepareNativeWindow();
        if (exe) {
          const child = spawn(exe, ['--url', url, '--data', path.join(DATA_DIR, 'runtime', 'webview2')], {
            stdio: 'ignore',
            cwd: APP_DIR,
          });
          child.on('error', (err) => {
            logError('No se pudo abrir la ventana nativa; usando el navegador', err);
            openBrowserWindow(url);
          });
          // Código 3: WebView2 no está disponible en este Windows.
          child.on('exit', (code) => {
            if (code === 3) {
              logInfo('WebView2 no pudo iniciar; abriendo en el navegador.');
              openBrowserWindow(url);
            }
          });
          logInfo(`Ventana nativa de LifeOS abierta (${exe})`);
          return;
        }
      }
      openBrowserWindow(url);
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
