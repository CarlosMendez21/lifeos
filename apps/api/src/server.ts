import { buildApp } from './app';
import { createPrisma, ensureDefaults } from './db';
import { DB_PATH, HOST, IS_DEMO, PORT } from './env';
import { generateNotifications } from './services/notifications';

async function main(): Promise<void> {
  const prisma = createPrisma();
  await prisma.$connect();
  await ensureDefaults(prisma);

  const app = await buildApp(prisma, { logger: false });

  const runNotifications = async (): Promise<void> => {
    try {
      await generateNotifications(prisma);
    } catch (err) {
      console.error('[LifeOS] No se pudieron generar notificaciones:', err);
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

  await app.listen({ host: HOST, port: PORT });
  console.log(`LifeOS ${IS_DEMO ? '(modo DEMO) ' : ''}escuchando en http://${HOST}:${PORT}`);
  console.log(`Base de datos: ${DB_PATH}`);
}

main().catch((err) => {
  console.error('[LifeOS] Error al iniciar el servidor:', err);
  process.exit(1);
});
