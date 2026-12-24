import { buildApp } from './app';
import { createPrisma, ensureDefaults } from './db';
import { DB_PATH, HOST, IS_DEMO, IS_PACKAGED, PORT } from './env';
import { generateNotifications } from './services/notifications';
import { ensureSchema } from './schema';
import { logError, logInfo, openAppWindow } from './desktop';

const baseUrl = `http://${HOST}:${PORT}`;

async function main(): Promise<void> {
  const prisma = createPrisma();
  await prisma.$connect();
  await ensureSchema(prisma);
  await ensureDefaults(prisma);

  const app = await buildApp(prisma, { logger: false });

  const runNotifications = async (): Promise<void> => {
    try {
      await generateNotifications(prisma);
    } catch (err) {
      logError('[LifeOS] No se pudieron generar notificaciones:', err);
    }
  };
  await runNotifications();
  const timer = setInterval(runNotifications, 60_000);
  timer.unref?.();

  let closing = false;
  const shutdown = async (): Promise<void> => {
    if (closing) return;
    closing = true;
    clearInterval(timer);
    try {
      await app.close();
      await prisma.$disconnect();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('SIGBREAK', shutdown);
  process.on('uncaughtException', (err) => logError('[LifeOS] Excepción no controlada:', err));
  process.on('unhandledRejection', (err) => logError('[LifeOS] Promesa rechazada sin controlar:', err));

  try {
    await app.listen({ host: HOST, port: PORT });
  } catch (err: any) {
    if (err?.code === 'EADDRINUSE') {
      // Puede haber otra instancia de LifeOS en marcha: si responde, solo se abre la ventana.
      try {
        const res = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(1500) });
        if (res.ok) {
          await prisma.$disconnect();
          logInfo('LifeOS ya estaba en ejecución; abriendo la ventana.');
          if (IS_PACKAGED) openAppWindow(baseUrl);
          process.exit(0);
        }
      } catch {
        // El puerto lo ocupa otro programa.
      }
      logError(`El puerto ${PORT} está ocupado por otro programa. Cierra ese programa o cambia PORT.`);
      process.exit(1);
    }
    throw err;
  }

  logInfo(`LifeOS ${IS_DEMO ? '(modo DEMO) ' : ''}escuchando en ${baseUrl}`);
  logInfo(`Base de datos: ${DB_PATH}`);
  if (IS_PACKAGED) openAppWindow(baseUrl);
}

main().catch((err) => {
  logError('[LifeOS] Error al iniciar el servidor:', err);
  process.exit(1);
});
