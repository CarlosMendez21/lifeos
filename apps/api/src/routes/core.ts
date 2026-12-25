import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { dashboardUpdateSchema, quickNoteSchema, settingsUpdateSchema, todayISO, userProfileUpdateSchema } from '@lifeos/shared';
import { registerCrud } from '../lib/crud';
import { emptyToNull, HttpError, parseWith } from '../lib/errors';
import { buildDashboard } from '../services/dashboard';
import { IS_DEMO, IS_PACKAGED } from '../env';
import { touchPresence } from '../presence';

function validTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export async function registerCoreRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  app.get('/api/meta', async () => {
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const tz = settings?.timezone || 'Europe/Madrid';
    return {
      name: 'LifeOS',
      version: '1.0.0',
      demo: IS_DEMO,
      packaged: IS_PACKAGED,
      today: todayISO(tz),
      timezone: tz,
      currency: settings?.currency || 'EUR',
      locale: settings?.locale || 'es-ES',
      weightUnit: settings?.weightUnit || 'kg',
      weekStartsOn: settings?.weekStartsOn ?? 1,
    };
  });

  // Cierre limpio desde la interfaz (solo en la app de escritorio empaquetada).
  app.post('/api/shutdown', async () => {
    if (!IS_PACKAGED) throw new HttpError(400, 'Cerrar LifeOS solo está disponible en la aplicación de escritorio.');
    setTimeout(() => process.exit(0), 300);
    return { ok: true };
  });

  // Señal de vida de la ventana de la app de escritorio.
  app.post('/api/presence', async () => {
    if (IS_PACKAGED) touchPresence();
    return { ok: true, tracked: IS_PACKAGED };
  });

  app.get('/api/profile', async () => prisma.userProfile.findUnique({ where: { id: 'default' } }));

  app.put('/api/profile', async (req) => {
    const data = emptyToNull(parseWith(userProfileUpdateSchema, req.body));
    return prisma.userProfile.update({ where: { id: 'default' }, data });
  });

  app.get('/api/settings', async () => prisma.appSettings.findUnique({ where: { id: 'default' } }));

  app.put('/api/settings', async (req) => {
    const data = emptyToNull(parseWith(settingsUpdateSchema, req.body));
    if (data.timezone && !validTimeZone(data.timezone)) throw new HttpError(400, 'Zona horaria no válida');
    return prisma.appSettings.update({ where: { id: 'default' }, data });
  });

  app.get('/api/dashboard', async (req) => {
    const q = (req.query ?? {}) as { period?: string };
    return buildDashboard(prisma, q.period);
  });

  app.put('/api/dashboard/layout', async (req) => {
    const body = parseWith(dashboardUpdateSchema, req.body);
    await prisma.dashboardLayout.update({ where: { id: 'default' }, data: body.period ? { period: body.period } : {} });
    if (body.widgets) {
      for (const w of body.widgets) {
        await prisma.widgetConfiguration.upsert({
          where: { layoutId_widgetKey: { layoutId: 'default', widgetKey: w.widgetKey } },
          create: { layoutId: 'default', widgetKey: w.widgetKey, visible: w.visible, order: w.order, size: w.size },
          update: { visible: w.visible, order: w.order, size: w.size },
        });
      }
    }
    return prisma.dashboardLayout.findUnique({ where: { id: 'default' }, include: { widgets: { orderBy: { order: 'asc' } } } });
  });

  registerCrud(app, prisma, {
    path: '/api/notes',
    delegate: 'quickNote',
    createSchema: quickNoteSchema,
    updateSchema: quickNoteSchema.partial(),
    orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    searchFields: ['text'],
    defaultLimit: 100,
  });
}
