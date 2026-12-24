#!/usr/bin/env node
// LifeOS — Genera los iconos y logos de la app a partir de assets/brand/icon-source.jpg.
// Salida: apps/web/public (favicon, icons PWA, apple-touch) y build/brand/LifeOS.ico (icono del .exe).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'assets', 'brand', 'icon-source.jpg');
const pub = path.join(root, 'apps', 'web', 'public');
const iconsDir = path.join(pub, 'icons');
if (!fs.existsSync(source)) {
  console.error('✗ Falta assets/brand/icon-source.jpg');
  process.exit(1);
}
fs.mkdirSync(path.join(root, 'build', 'brand'), { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });

/** Redondea las esquinas de la imagen (fondo transparente fuera del redondeo). */
async function roundedPng(size, radiusRatio = 0.225) {
  const r = Math.round(size * radiusRatio);
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect x="0" y="0" width="${size}" height="${size}" rx="${r}" ry="${r}" fill="#fff"/></svg>`,
  );
  return sharp(source).resize(size, size, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png({ compressionLevel: 9 }).toBuffer();
}

async function squarePng(size) {
  return sharp(source).resize(size, size, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer();
}

/** Construye un archivo .ico con entradas PNG (soportado por Windows Vista+ y por resedit). */
function buildIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const dir = [];
  let offset = 6 + 16 * count;
  for (const { size, buf } of entries) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    dir.push(e);
    offset += buf.length;
  }
  return Buffer.concat([header, ...dir, ...entries.map((e) => e.buf)]);
}

const write = (file, buf) => {
  fs.writeFileSync(file, buf);
  console.log(`  ✓ ${path.relative(root, file)} (${(buf.length / 1024).toFixed(1)} KB)`);
};

console.log('Generando iconos de LifeOS…');
// Web / PWA
write(path.join(iconsDir, 'icon-192.png'), await roundedPng(192));
write(path.join(iconsDir, 'icon-512.png'), await roundedPng(512));
write(path.join(iconsDir, 'icon-maskable-512.png'), await squarePng(512));
write(path.join(pub, 'apple-touch-icon.png'), await squarePng(180));
write(path.join(pub, 'favicon-32.png'), await roundedPng(32));

// favicon.ico multiuso para web
const webSizes = [16, 24, 32, 48, 64];
const webEntries = await Promise.all(webSizes.map(async (size) => ({ size, buf: await roundedPng(size) })));
write(path.join(pub, 'favicon.ico'), buildIco(webEntries));

// Icono del ejecutable de Windows (incluye 256 px)
const exeSizes = [16, 24, 32, 48, 64, 128, 256];
const exeEntries = await Promise.all(exeSizes.map(async (size) => ({ size, buf: await roundedPng(size) })));
write(path.join(root, 'build', 'brand', 'LifeOS.ico'), buildIco(exeEntries));

// Vista previa para documentación / redes
write(path.join(root, 'build', 'brand', 'icon-512.png'), await roundedPng(512));
console.log('Iconos listos.');
