import path from 'node:path';
import { existsSync, readFileSync, statSync } from 'node:fs';
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { Prisma, type PrismaClient } from '@prisma/client';
import { HttpError } from './lib/errors';
import { IS_PACKAGED, WEB_DIST } from './env';
import { registerCoreRoutes } from './routes/core';
import { registerHealthRoutes } from './routes/health';
import { registerStudiesRoutes } from './routes/studies';
import { registerBusinessRoutes } from './routes/business';
import { registerHabitRoutes } from './routes/habits';
import { registerCalendarRoutes } from './routes/calendar';
import { registerNotificationRoutes } from './routes/notifications';
import { registerSearchRoutes } from './routes/search';
import { registerBackupRoutes } from './routes/backup';

export interface BuildAppOptions {
  serveStatic?: boolean;
  logger?: boolean;
}

export async function buildApp(prisma: PrismaClient, options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false, bodyLimit: 50 * 1024 * 1024 });

  await app.register(cors, {
    origin: [/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.setErrorHandler((err: any, request, reply) => {
    if (err instanceof HttpError) {
      return reply.status(err.statusCode).send({ error: err.message, issues: err.issues });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2025') return reply.status(404).send({ error: 'Registro no encontrado.' });
      if (err.code === 'P2002') {
        return reply.status(409).send({ error: 'Ya existe un registro con ese valor único (por ejemplo, la misma fecha). Edita el registro existente.' });
      }
      if (err.code === 'P2003') {
        return reply.status(409).send({ error: 'No se puede completar la operación porque hay registros relacionados.' });
      }
      return reply.status(400).send({ error: `Error de base de datos (${err.code}).` });
    }
    if (err?.statusCode === 400) return reply.status(400).send({ error: err.message || 'Solicitud inválida.' });
    console.error('[LifeOS API] Error no controlado:', err);
    return reply.status(500).send({ error: 'Error interno del servidor. Revisa la consola de la API.' });
  });

  app.get('/api/health', async () => ({ ok: true, time: new Date().toISOString() }));

  await registerCoreRoutes(app, prisma);
  await registerHealthRoutes(app, prisma);
  await registerStudiesRoutes(app, prisma);
  await registerBusinessRoutes(app, prisma);
  await registerHabitRoutes(app, prisma);
  await registerCalendarRoutes(app, prisma);
  await registerNotificationRoutes(app, prisma);
  await registerSearchRoutes(app, prisma);
  await registerBackupRoutes(app, prisma);

  const serveStatic = options.serveStatic ?? true;
  if (serveStatic && existsSync(path.join(WEB_DIST, 'index.html')) && IS_PACKAGED) {
    // App empaquetada (.exe): los archivos web viven en un snapshot de solo lectura; se sirven con fs.
    const rootDir = path.resolve(WEB_DIST);
    const MIME: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.ico': 'image/x-icon',
      '.woff2': 'font/woff2',
      '.woff': 'font/woff',
      '.txt': 'text/plain; charset=utf-8',
    };
    const sendFromBundle = (request: any, reply: any) => {
      let urlPath = '/';
      try {
        urlPath = decodeURIComponent(String(request.url || '/').split('?')[0]);
      } catch {
        urlPath = '/';
      }
      const rel = urlPath.replace(/^\/+/, '');
      const candidate = path.resolve(rootDir, rel || 'index.html');
      const insideRoot = candidate === rootDir || candidate.startsWith(rootDir + path.sep);
      if (rel && insideRoot && existsSync(candidate) && statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        const cache = rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
        return reply.type(MIME[ext] ?? 'application/octet-stream').header('cache-control', cache).send(readFileSync(candidate));
      }
      return reply.type('text/html; charset=utf-8').header('cache-control', 'no-cache').send(readFileSync(path.join(rootDir, 'index.html')));
    };
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/api')) return sendFromBundle(request, reply);
      return reply.status(404).send({ error: 'Ruta no encontrada.' });
    });
  } else if (serveStatic && existsSync(path.join(WEB_DIST, 'index.html'))) {
    await app.register(fastifyStatic, { root: WEB_DIST, prefix: '/' });
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/api')) {
        return reply.type('text/html').sendFile('index.html');
      }
      return reply.status(404).send({ error: 'Ruta no encontrada.' });
    });
  } else {
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api')) return reply.status(404).send({ error: 'Ruta no encontrada.' });
      return reply.status(404).type('text/plain').send('LifeOS API en funcionamiento. El frontend compilado no está disponible: ejecuta "npm run build".');
    });
  }

  return app;
}
