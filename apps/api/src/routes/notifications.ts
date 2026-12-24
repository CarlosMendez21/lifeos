import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { notificationUpdateSchema } from '@lifeos/shared';
import { HttpError, notFound, parseWith } from '../lib/errors';
import { generateNotifications } from '../services/notifications';

export async function registerNotificationRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  app.get('/api/notifications', async (req) => {
    const q = (req.query ?? {}) as { status?: string; limit?: string };
    await generateNotifications(prisma);
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 60));
    const where: any = {};
    if (q.status !== 'all') where.dismissedAt = null;
    if (q.status === 'unread') where.readAt = null;
    const [items, unreadCount, activeCount] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit }),
      prisma.notification.count({ where: { dismissedAt: null, readAt: null } }),
      prisma.notification.count({ where: { dismissedAt: null } }),
    ]);
    return { items, unreadCount, activeCount };
  });

  app.post('/api/notifications/generate', async () => generateNotifications(prisma));

  app.post('/api/notifications/read-all', async () => {
    const res = await prisma.notification.updateMany({ where: { dismissedAt: null, readAt: null }, data: { readAt: new Date() } });
    return { ok: true, count: res.count };
  });

  app.post('/api/notifications/clear', async (req) => {
    const body = (req.body ?? {}) as { scope?: string };
    if (body.scope !== 'dismissed' && body.scope !== 'read') throw new HttpError(400, 'Indica qué notificaciones quieres limpiar.');
    const where = body.scope === 'dismissed' ? { dismissedAt: { not: null } } : { readAt: { not: null } };
    const res = await prisma.notification.deleteMany({ where });
    return { ok: true, count: res.count };
  });

  app.patch('/api/notifications/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) throw notFound('Notificación');
    const body = parseWith(notificationUpdateSchema, req.body);
    const data: any = {};
    if (body.read !== undefined) data.readAt = body.read ? new Date() : null;
    if (body.dismissed !== undefined) {
      data.dismissedAt = body.dismissed ? new Date() : null;
      if (body.dismissed && body.read === undefined) data.readAt = existing.readAt ?? new Date();
    }
    return prisma.notification.update({ where: { id }, data });
  });

  app.delete('/api/notifications/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) throw notFound('Notificación');
    await prisma.notification.delete({ where: { id } });
    return { ok: true, id };
  });
}
