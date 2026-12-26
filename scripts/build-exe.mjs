#!/usr/bin/env node
// LifeOS — Crea LifeOS.exe: un único ejecutable de Windows con doble clic.
// Incluye servidor (Fastify + Prisma), web compilada, motor de Prisma, icono y metadatos.
// Requisitos: Node 20+, dependencias instaladas (npm install) y conexión la primera vez que pkg
// descarga el runtime base de Node.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import * as ResEdit from 'resedit';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = path.join(root, 'apps', 'api');
const webDist = path.join(root, 'apps', 'web', 'dist');
const workDir = path.join(root, 'build', 'exe');
const releaseDir = path.join(root, 'release');
const icoPath = path.join(root, 'build', 'brand', 'LifeOS.ico');
const finalExe = path.join(root, 'LifeOS.exe');

function run(cmd, args, cwd = root, env = process.env) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.error) {
    console.error(`✗ No se pudo ejecutar ${cmd}: ${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`✗ Falló: ${cmd} ${args.join(' ')} (código ${r.status})`);
    process.exit(r.status ?? 1);
  }
}

console.log('LifeOS · construcción del ejecutable');

// 1. Icono
if (!fs.existsSync(icoPath)) {
  console.log('\n▶ Generando iconos…');
  run('node', ['scripts/build-brand.mjs'], root);
}

// 2. Web compilada (con logos y botón Salir)
console.log('\n▶ Compilando la web…');
run('npm', ['run', 'build', '-w', '@lifeos/web'], root);
if (!fs.existsSync(path.join(webDist, 'index.html'))) {
  console.error('✗ No se encontró apps/web/dist/index.html');
  process.exit(1);
}

// 3. Carpeta de trabajo limpia
fs.rmSync(workDir, { recursive: true, force: true });
fs.mkdirSync(path.join(workDir, 'prisma'), { recursive: true });
fs.mkdirSync(releaseDir, { recursive: true });

// 4. Esquema SQL inicial (para crear data/lifeos.db en el primer arranque)
console.log('\n▶ Generando el esquema SQL inicial con Prisma…');
const diff = spawnSync('npx', ['prisma', 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', 'prisma/schema.prisma', '--script'], {
  cwd: apiDir,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
if (diff.status !== 0 || !diff.stdout || !/CREATE TABLE/i.test(diff.stdout)) {
  console.error('✗ No se pudo generar el SQL inicial.');
  console.error(diff.stdout || '', diff.stderr || '');
  process.exit(1);
}
fs.writeFileSync(path.join(workDir, 'prisma', 'init.sql'), diff.stdout);
console.log(`  ✓ init.sql (${(diff.stdout.length / 1024).toFixed(1)} KB)`);

// 5. Web, esquema y motor de Prisma como recursos del ejecutable
fs.cpSync(webDist, path.join(workDir, 'web'), { recursive: true });
fs.copyFileSync(path.join(apiDir, 'prisma', 'schema.prisma'), path.join(workDir, 'prisma', 'schema.prisma'));
const engineSrc = path.join(root, 'node_modules', '.prisma', 'client', 'query_engine-windows.dll.node');
if (!fs.existsSync(engineSrc)) {
  console.error('✗ Falta el motor de Prisma (node_modules/.prisma/client). Ejecuta antes: npm run db:generate');
  process.exit(1);
}
fs.copyFileSync(engineSrc, path.join(workDir, 'prisma', 'query_engine-windows.dll.node'));

// 6. Servidor empaquetado en un solo archivo CJS
console.log('\n▶ Empaquetando el servidor con esbuild…');
await esbuild({
  entryPoints: [path.join(apiDir, 'src', 'server.ts')],
  outfile: path.join(workDir, 'lifeos-server.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'prisma-client-alias',
      setup(build) {
        build.onResolve({ filter: /^@prisma\/client$/ }, () => ({
          path: path.join(root, 'node_modules', '.prisma', 'client', 'index.js'),
        }));
      },
    },
  ],
});
console.log(`  ✓ lifeos-server.cjs (${(fs.statSync(path.join(workDir, 'lifeos-server.cjs')).size / 1024 / 1024).toFixed(1)} MB)`);

// 6b. Ventana nativa de Windows (WebView2): LifeOSWindow.exe y sus DLL
console.log('\n▶ Compilando la ventana nativa (WebView2)…');
run('node', ['scripts/build-window.mjs'], root);
const windowSrcDir = path.join(root, 'build', 'window');
const windowDstDir = path.join(workDir, 'window');
fs.mkdirSync(windowDstDir, { recursive: true });
const windowFiles = ['LifeOSWindow.exe', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll'];
for (const file of windowFiles) {
  const from = path.join(windowSrcDir, file);
  if (!fs.existsSync(from)) {
    console.error(`✗ Falta ${file} de la ventana nativa.`);
    process.exit(1);
  }
  fs.copyFileSync(from, path.join(windowDstDir, file));
}
console.log('  ✓ ventana nativa lista');

// 7. package.json para pkg (recursos incluidos en el snapshot)
fs.writeFileSync(
  path.join(workDir, 'package.json'),
  JSON.stringify(
    {
      name: 'lifeos-exe',
      version: '1.0.0',
      private: true,
      bin: 'lifeos-server.cjs',
      pkg: {
        assets: ['web/**/*', 'window/*', 'prisma/init.sql', 'prisma/schema.prisma', 'prisma/query_engine-windows.dll.node'],
        targets: ['node22-win-x64'],
      },
    },
    null,
    2,
  ),
);

// 8. Generar el ejecutable con pkg
const rawExe = path.join(releaseDir, 'LifeOS-raw.exe');
console.log('\n▶ Generando el ejecutable con pkg (la primera vez descarga el runtime de Node)…');
const pkgBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'pkg.cmd' : 'pkg');
run(pkgBin, ['.', '--targets', 'node22-win-x64', '--compress', 'GZip', '--output', rawExe], workDir);
if (!fs.existsSync(rawExe)) {
  console.error('✗ pkg no generó el ejecutable.');
  process.exit(1);
}

// 9. Incrustar icono y metadatos de versión, y pasar a app de ventana (sin consola)
console.log('\n▶ Aplicando icono, versión y modo ventana…');
const sourceBuf = fs.readFileSync(rawExe);
const exe = ResEdit.NtExecutable.from(sourceBuf, { ignoreCert: true });
const res = ResEdit.NtExecutableResource.from(exe);

const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
const existingGroups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const iconId = existingGroups.length > 0 ? existingGroups[0].id : 101;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
  res.entries,
  iconId,
  1033,
  iconFile.icons.map((item) => item.data),
);
console.log(`  ✓ icono incrustado (${iconFile.icons.length} tamaños, grupo ${iconId})`);

try {
  const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = viList[0] ?? ResEdit.Resource.VersionInfo.createEmpty();
  vi.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: 'LifeOS — Plataforma personal de gestión y analítica',
      ProductName: 'LifeOS',
      CompanyName: 'LifeOS',
      OriginalFilename: 'LifeOS.exe',
      InternalName: 'LifeOS',
      FileVersion: '1.0.0',
      ProductVersion: '1.0.0',
      LegalCopyright: 'LifeOS · Uso local',
    },
  );
  vi.setFileVersion('1.0.0', 1033);
  vi.setProductVersion('1.0.0', 1033);
  vi.outputToResourceEntries(res.entries);
  console.log('  ✓ metadatos de versión');
} catch (err) {
  console.warn(`  ⚠ No se pudieron escribir los metadatos de versión: ${err?.message ?? err}`);
}
res.outputResource(exe);
const patched = Buffer.from(exe.generate());

// PE: optional header → Subsystem (offset 68) = 2 (WINDOWS_GUI, sin ventana de consola)
const peOffset = patched.readUInt32LE(0x3c);
if (patched.toString('latin1', peOffset, peOffset + 4) !== 'PE\0\0') {
  console.error('✗ El archivo generado no es un ejecutable PE válido.');
  process.exit(1);
}
const optStart = peOffset + 24;
const magic = patched.readUInt16LE(optStart);
if (magic !== 0x10b && magic !== 0x20b) {
  console.error('✗ Cabecera PE desconocida.');
  process.exit(1);
}
const subsystemOffset = optStart + 68;
const previousSubsystem = patched.readUInt16LE(subsystemOffset);
patched.writeUInt16LE(2, subsystemOffset);
console.log(`  ✓ subsistema ${previousSubsystem} → 2 (aplicación de ventana)`);

try {
  fs.writeFileSync(finalExe, patched);
} catch (err) {
  if (err?.code === 'EBUSY' || err?.code === 'EPERM') {
    console.error('✗ No se pudo escribir LifeOS.exe porque la aplicación está abierta.');
    console.error('  Usa «Salir de LifeOS» en la barra lateral, espera a que se cierre y vuelve a ejecutar: npm run exe');
  } else {
    console.error(`✗ No se pudo escribir LifeOS.exe: ${err?.message ?? err}`);
  }
  process.exit(1);
}
fs.rmSync(rawExe, { force: true });
const sizeMb = (fs.statSync(finalExe).size / (1024 * 1024)).toFixed(1);
console.log(`\n✓ Ejecutable listo: ${finalExe} (${sizeMb} MB)`);
console.log('  Doble clic en LifeOS.exe para abrir la aplicación.');
console.log('  Los datos se guardan en data/ junto al ejecutable.');
