#!/usr/bin/env node
// LifeOS — Compila la ventana nativa de Windows (LifeOSWindow.exe) con WebView2.
// Usa el compilador de .NET Framework que ya trae Windows (csc.exe) y el SDK de WebView2
// (NuGet, se guarda en build/wv2 para no descargarlo en cada compilación).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'apps', 'window', 'LifeOSWindow.cs');
const icoPath = path.join(root, 'build', 'brand', 'LifeOS.ico');
const cacheDir = path.join(root, 'build', 'wv2');
const sdkDir = path.join(cacheDir, 'pkg');
const outDir = path.join(root, 'build', 'window');

const WV2_VERSION = '1.0.4402.50';
const WV2_URL = `https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${WV2_VERSION}/microsoft.web.webview2.${WV2_VERSION}.nupkg`;

const SDK_FILES = {
  core: path.join(sdkDir, 'lib', 'net462', 'Microsoft.Web.WebView2.Core.dll'),
  winforms: path.join(sdkDir, 'lib', 'net462', 'Microsoft.Web.WebView2.WinForms.dll'),
  loader: path.join(sdkDir, 'runtimes', 'win-x64', 'native', 'WebView2Loader.dll'),
};
const OUTPUT_FILES = [
  ['Microsoft.Web.WebView2.Core.dll', SDK_FILES.core],
  ['Microsoft.Web.WebView2.WinForms.dll', SDK_FILES.winforms],
  ['WebView2Loader.dll', SDK_FILES.loader],
];

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function run(cmd, args, cwd = root) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (r.error) fail(`No se pudo ejecutar ${cmd}: ${r.error.message}`);
  if (r.status !== 0) fail(`${cmd} terminó con código ${r.status}`);
}

if (process.platform !== 'win32') {
  console.log('LifeOS · la ventana nativa solo se compila en Windows; se omite.');
  process.exit(0);
}

// 1. SDK de WebView2 (caché)
if (!Object.values(SDK_FILES).every((f) => fs.existsSync(f))) {
  console.log(`\n▶ Descargando el SDK de WebView2 ${WV2_VERSION}…`);
  fs.mkdirSync(cacheDir, { recursive: true });
  const zip = path.join(cacheDir, 'wv2.zip');
  fs.rmSync(sdkDir, { recursive: true, force: true });
  fs.mkdirSync(sdkDir, { recursive: true });
  const curl = spawnSync('curl', ['-sL', '-m', '180', '-o', zip, WV2_URL], { stdio: 'inherit' });
  if (curl.status !== 0 || !fs.existsSync(zip)) fail('No se pudo descargar el SDK de WebView2. Comprueba la conexión a Internet.');
  const unzip = spawnSync('tar', ['-xf', zip, '-C', sdkDir], { stdio: 'inherit' });
  if (unzip.status !== 0) fail('No se pudo extraer el SDK de WebView2.');
  fs.rmSync(zip, { force: true });
  for (const f of Object.values(SDK_FILES)) {
    if (!fs.existsSync(f)) fail(`Falta un archivo del SDK de WebView2: ${f}`);
  }
}

// 2. Icono
if (!fs.existsSync(icoPath)) run('node', [path.join(root, 'scripts', 'build-brand.mjs')]);

// 3. Compilador de .NET Framework
const csc = path.join(process.env['WINDIR'] ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
if (!fs.existsSync(csc)) fail('No se encontró el compilador de .NET Framework (csc.exe).');

// 4. Compilación
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
console.log('\n▶ Compilando LifeOSWindow.exe…');
run(csc, [
  '/nologo',
  '/target:winexe',
  '/platform:x64',
  '/optimize+',
  `/win32icon:${icoPath}`,
  `/out:${path.join(outDir, 'LifeOSWindow.exe')}`,
  `/r:${SDK_FILES.core}`,
  `/r:${SDK_FILES.winforms}`,
  '/r:System.Windows.Forms.dll',
  '/r:System.Drawing.dll',
  source,
]);
for (const [name, from] of OUTPUT_FILES) {
  fs.copyFileSync(from, path.join(outDir, name));
}
const sizeKb = (fs.statSync(path.join(outDir, 'LifeOSWindow.exe')).size / 1024).toFixed(0);
console.log(`  ✓ LifeOSWindow.exe (${sizeKb} KB) y bibliotecas de WebView2 listas en build/window`);
