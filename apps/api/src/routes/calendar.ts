import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  calendarEventSchema,
  calendarEventUpdateSchema,
  timeToMinutes,
  todayISO,
  utcToZoned,
  zonedDateTimeToISO,
  minutesToTime,
} from '@lifeos/shared';
import { emptyToNull, HttpError, notFound, parseWith, assertISODateOrDateTime } from '../lib/errors';

export interface CalendarItem {
  id: string;
  source: 'event' | 'exam' | 'study_task' | 'project_task' | 'project' | 'study_session';
  sourceId: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  start: string;
  end: string | null;
  allDay: boolean;
  type: string;
  color?: string;
  link: string;
  editable: boolean;
  reminderMinutes?: number | null;
  location?: string | null;
}

function normalizeEvent(input: any): any {
  const allDay = Boolean(input.allDay);
  let startAt = String(input.startAt ?? '').trim();
  let endAt = input.endAt ? String(input.endAt).trim() : null;
  if (allDay) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(startAt)) throw new HttpError(400, 'La fecha de inicio no es válida.');
    startAt = startAt.slice(0, 10);
    if (endAt) endAt = endAt.slice(0, 10);
    if (endAt && endAt < startAt) throw new HttpError(400, 'La fecha de fin no puede ser anterior a la de inicio.');
  } else {
    assertISODateOrDateTime(startAt, 'Inicio');
    if (!startAt.includes('T')) throw new HttpError(400, 'Los eventos con hora necesitan fecha y hora de inicio.');
    startAt = new Date(startAt).toISOString();
    if (endAt) {
      assertISODateOrDateTime(endAt, 'Fin');
      endAt = new Date(endAt.includes('T') ? endAt : `${endAt}T23:59:00`).toISOString();
      if (endAt <= startAt) throw new HttpError(400, 'La fecha y hora de fin deben ser posteriores al inicio.');
    }
  }
  return { ...input, allDay, startAt, endAt, type: input.type ?? 'event' };
}

export async function registerCalendarRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  app.get('/api/calendar', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const tz = settings?.timezone || 'Europe/Madrid';
    const today = todayISO(tz);
    const from = q.from || addDaysISO(today, -7);
    const to = q.to || addDaysISO(today, 60);

    const [events, exams, studyTasks, projectTasks, projects, studySessions] = await Promise.all([
      prisma.calendarEvent.findMany({ orderBy: { startAt: 'asc' } }),
      prisma.exam.findMany({ where: { date: { gte: from, lte: to } }, include: { subject: { select: { name: true, color: true } } } }),
      prisma.studyTask.findMany({ where: { dueDate: { not: null, gte: from, lte: to } }, include: { subject: { select: { name: true } }, module: { select: { name: true } } } }),
      prisma.projectTask.findMany({ where: { dueDate: { not: null, gte: from, lte: to } }, include: { project: { select: { id: true, name: true } } } }),
      prisma.businessProject.findMany({ where: { targetDate: { not: null, gte: from, lte: to } } }),
      prisma.studySession.findMany({ where: { date: { gte: from, lte: to } }, include: { subject: { select: { name: true } } } }),
    ]);

    const items: CalendarItem[] = [];

    for (const ev of events) {
      const date = ev.allDay ? ev.startAt.slice(0, 10) : utcToZoned(ev.startAt, tz).date;
      if (date < from || date > to) continue;
      items.push({
        id: `event:${ev.id}`,
        source: 'event',
        sourceId: ev.id,
        title: ev.title,
        subtitle: ev.location ?? null,
        description: ev.description ?? null,
        start: ev.allDay ? ev.startAt.slice(0, 10) : ev.startAt,
        end: ev.endAt ? (ev.allDay ? ev.endAt.slice(0, 10) : ev.endAt) : null,
        allDay: ev.allDay,
        type: ev.type || 'event',
        link: '/calendario',
        editable: true,
        reminderMinutes: ev.reminderMinutes ?? null,
        location: ev.location ?? null,
      });
    }

    for (const e of exams) {
      const timed = Boolean(e.startTime);
      items.push({
        id: `exam:${e.id}`,
        source: 'exam',
        sourceId: e.id,
        title: `Examen · ${e.name}`,
        subtitle: [e.subject.name, e.location].filter(Boolean).join(' · ') || null,
        description: e.topics ?? null,
        start: timed ? zonedDateTimeToISO(e.date, e.startTime as string, tz) : e.date,
        end: null,
        allDay: !timed,
        type: 'exam',
        color: e.subject.color,
        link: '/estudios/examenes',
        editable: false,
        location: e.location ?? null,
      });
    }

    for (const t of studyTasks) {
      if (!t.dueDate) continue;
      items.push({
        id: `study_task:${t.id}`,
        source: 'study_task',
        sourceId: t.id,
        title: `Tarea · ${t.title}`,
        subtitle: [t.subject?.name, t.status === 'done' ? 'Completada' : null].filter(Boolean).join(' · ') || null,
        description: t.description ?? null,
        start: t.dueDate,
        end: null,
        allDay: true,
        type: 'task',
        link: '/estudios/tareas',
        editable: false,
      });
    }

    for (const t of projectTasks) {
      if (!t.dueDate) continue;
      items.push({
        id: `project_task:${t.id}`,
        source: 'project_task',
        sourceId: t.id,
        title: `Proyecto · ${t.title}`,
        subtitle: t.project?.name ?? null,
        description: t.description ?? null,
        start: t.dueDate,
        end: null,
        allDay: true,
        type: 'task',
        link: t.projectId ? `/negocios/proyectos/${t.projectId}` : '/negocios/proyectos',
        editable: false,
      });
    }

    for (const p of projects) {
      if (!p.targetDate) continue;
      items.push({
        id: `project:${p.id}`,
        source: 'project',
        sourceId: p.id,
        title: `Vencimiento · ${p.name}`,
        subtitle: 'Fecha objetivo del proyecto',
        description: p.description ?? null,
        start: p.targetDate,
        end: null,
        allDay: true,
        type: 'deadline',
        link: `/negocios/proyectos/${p.id}`,
        editable: false,
      });
    }

    for (const s of studySessions) {
      const start = s.startTime ? zonedDateTimeToISO(s.date, s.startTime, tz) : s.date;
      let end: string | null = null;
      if (s.startTime && s.durationMin > 0) {
        const startMin = timeToMinutes(s.startTime);
        const endTotal = startMin + s.durationMin;
        end = zonedDateTimeToISO(addDaysISO(s.date, Math.floor(endTotal / 1440)), minutesToTime(endTotal % 1440), tz);
      }
      items.push({
        id: `study_session:${s.id}`,
        source: 'study_session',
        sourceId: s.id,
        title: `Estudio · ${s.subject?.name ?? s.topics ?? 'Sesión'}`,
        subtitle: `${s.durationMin} min${s.topics ? ` · ${s.topics}` : ''}`,
        description: s.notes ?? null,
        start,
        end,
        allDay: !s.startTime,
        type: 'study',
        link: '/estudios/sesiones',
        editable: false,
      });
    }

    items.sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1));
    return { from, to, today, items };
  });

  app.post('/api/calendar/events', async (req, reply) => {
    const parsed = emptyToNull(parseWith(calendarEventSchema, req.body));
    const data = normalizeEvent(parsed);
    const event = await prisma.calendarEvent.create({ data });
    reply.code(201);
    return event;
  });

  app.patch('/api/calendar/events/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.calendarEvent.findUnique({ where: { id } });
    if (!existing) throw notFound('Evento');
    const parsed = parseWith(calendarEventUpdateSchema, req.body);
    const merged = { ...existing, ...emptyToNull(parsed) };
    if (parsed.allDay === true && !parsed.startAt) merged.startAt = existing.startAt.slice(0, 10);
    if (parsed.allDay === false && parsed.startAt === undefined && existing.allDay) {
      throw new HttpError(400, 'Indica la fecha y hora de inicio del evento.');
    }
    const data = normalizeEvent(merged);
    return prisma.calendarEvent.update({ where: { id }, data });
  });

  app.delete('/api/calendar/events/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.calendarEvent.findUnique({ where: { id } });
    if (!existing) throw notFound('Evento');
    await prisma.calendarEvent.delete({ where: { id } });
    return { ok: true, id };
  });
}

