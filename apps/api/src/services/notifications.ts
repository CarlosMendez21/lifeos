import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  diffDaysISO,
  formatCents,
  isScheduledOn,
  monthKey,
  monthRange,
  nowMinutesInZone,
  parseDays,
  timeToMinutes,
  todayISO,
  utcToZoned,
  zonedDateTimeToUtc,
  dayOfWeekISO,
  type HabitConfig,
} from '@lifeos/shared';

interface Candidate {
  type: string;
  title: string;
  body: string;
  priority: 'low' | 'normal' | 'high';
  dueAt: string | null;
  link: string;
  sourceKey: string;
}

function relDay(dateISO: string, today: string): string {
  const d = diffDaysISO(dateISO, today);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  if (d < 0) return `hace ${-d} días`;
  return `en ${d} días`;
}

/**
 * Genera notificaciones locales a partir de los datos registrados.
 * Es idempotente: cada aviso usa una clave única (sourceKey) y no se duplica.
 * Se ejecuta al consultar las notificaciones y periódicamente desde el servidor.
 */
export async function generateNotifications(prisma: PrismaClient, now: Date = new Date()): Promise<{ created: number }> {
  const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
  if (!settings || !settings.notificationsEnabled) return { created: 0 };

  const tz = settings.timezone || 'Europe/Madrid';
  const today = todayISO(tz, now);
  const nowMin = nowMinutesInZone(tz, now);
  const candidates: Candidate[] = [];

  const [exams, studyTasks, projectTasks, projects, habits, events, budgets, monthTxns] = await Promise.all([
    settings.notifyExams
      ? prisma.exam.findMany({
          where: { date: { gte: today, lte: addDaysISO(today, settings.examLeadDays) } },
          include: { subject: { select: { name: true } } },
        })
      : Promise.resolve([]),
    settings.notifyTasks
      ? prisma.studyTask.findMany({
          where: { status: { not: 'done' }, dueDate: { not: null, lte: addDaysISO(today, settings.taskLeadDays) } },
          include: { subject: { select: { name: true } } },
        })
      : Promise.resolve([]),
    settings.notifyTasks
      ? prisma.projectTask.findMany({
          where: { status: { not: 'done' }, dueDate: { not: null, lte: addDaysISO(today, settings.taskLeadDays) } },
          include: { project: { select: { name: true } } },
        })
      : Promise.resolve([]),
    settings.notifyProjects
      ? prisma.businessProject.findMany({
          where: { status: { in: ['active', 'planning', 'paused'] }, targetDate: { not: null, lte: addDaysISO(today, settings.projectLeadDays) } },
        })
      : Promise.resolve([]),
    settings.notifyHabits
      ? prisma.habit.findMany({
          where: { status: 'active' },
          include: { reminders: { where: { enabled: true } }, entries: { where: { date: today } } },
        })
      : Promise.resolve([]),
    settings.notifyEvents ? prisma.calendarEvent.findMany({ where: { reminderMinutes: { not: null } } }) : Promise.resolve([]),
    settings.notifyBudgets ? prisma.budget.findMany({ where: { month: monthKey(today) }, include: { category: true, project: true } }) : Promise.resolve([]),
    prisma.financialTransaction.findMany({ where: { date: { gte: monthRange(monthKey(today)).from, lte: monthRange(monthKey(today)).to, }, type: 'expense' } }),
  ]);

  for (const e of exams) {
    const d = diffDaysISO(e.date, today);
    candidates.push({
      type: 'exam',
      title: `Examen: ${e.name}`,
      body: `${e.subject.name} · ${relDay(e.date, today)}${e.startTime ? ` a las ${e.startTime}` : ''}${e.location ? ` · ${e.location}` : ''}`,
      priority: d <= 1 ? 'high' : 'normal',
      dueAt: e.date,
      link: '/estudios/examenes',
      sourceKey: `exam:${e.id}:${e.date}`,
    });
  }

  for (const t of studyTasks) {
    if (!t.dueDate) continue;
    const overdue = t.dueDate < today;
    candidates.push({
      type: 'task',
      title: overdue ? `Tarea vencida: ${t.title}` : `Tarea próxima: ${t.title}`,
      body: `${t.subject?.name ?? 'Estudios'} · vence ${relDay(t.dueDate, today)} (${t.dueDate})`,
      priority: overdue || t.dueDate === today ? 'high' : 'normal',
      dueAt: t.dueDate,
      link: '/estudios/tareas',
      sourceKey: `study-task:${t.id}:${t.dueDate}`,
    });
  }

  for (const t of projectTasks) {
    if (!t.dueDate) continue;
    const overdue = t.dueDate < today;
    candidates.push({
      type: 'task',
      title: overdue ? `Tarea de proyecto vencida: ${t.title}` : `Tarea de proyecto próxima: ${t.title}`,
      body: `${t.project?.name ?? 'Negocios'} · vence ${relDay(t.dueDate, today)} (${t.dueDate})`,
      priority: overdue || t.dueDate === today ? 'high' : 'normal',
      dueAt: t.dueDate,
      link: t.projectId ? `/negocios/proyectos/${t.projectId}` : '/negocios/proyectos',
      sourceKey: `project-task:${t.id}:${t.dueDate}`,
    });
  }

  for (const p of projects) {
    if (!p.targetDate) continue;
    const d = diffDaysISO(p.targetDate, today);
    candidates.push({
      type: 'project',
      title: `Vencimiento de proyecto: ${p.name}`,
      body: `Fecha objetivo ${p.targetDate} (${relDay(p.targetDate, today)}).`,
      priority: d <= 1 ? 'high' : 'normal',
      dueAt: p.targetDate,
      link: `/negocios/proyectos/${p.id}`,
      sourceKey: `project:${p.id}:${p.targetDate}`,
    });
  }

  const dow = dayOfWeekISO(today);
  for (const h of habits) {
    if (h.reminders.length === 0) continue;
    const cfg: HabitConfig = {
      frequency: h.frequency,
      daysOfWeek: h.daysOfWeek,
      perWeek: h.perWeek,
      startDate: h.startDate,
      goalType: h.goalType,
      targetValue: h.targetValue,
      minValue: h.minValue,
      maxValue: h.maxValue,
    };
    if (h.frequency === 'specific_days' && !isScheduledOn(cfg, today)) continue;
    const doneToday = h.entries.some((en) => en.completed);
    if (doneToday) continue;
    for (const r of h.reminders) {
      const days = parseDays(r.daysOfWeek);
      if (days.length > 0 && !days.includes(dow)) continue;
      if (timeToMinutes(r.time) > nowMin) continue;
      candidates.push({
        type: 'habit',
        title: `Hábito pendiente: ${h.name}`,
        body: `Recordatorio de las ${r.time}. Aún no lo has marcado hoy.`,
        priority: 'normal',
        dueAt: today,
        link: '/habitos',
        sourceKey: `habit:${h.id}:${today}`,
      });
      break;
    }
  }

  for (const ev of events) {
    if (ev.reminderMinutes === null || ev.reminderMinutes === undefined) continue;
    let startMs: number;
    let startLabel: string;
    if (ev.allDay) {
      startMs = zonedDateTimeToUtc(ev.startAt.slice(0, 10), '00:00', tz).getTime();
      startLabel = `todo el día (${ev.startAt.slice(0, 10)})`;
    } else {
      startMs = Date.parse(ev.startAt);
      if (Number.isNaN(startMs)) continue;
      const local = utcToZoned(ev.startAt, tz);
      startLabel = `${local.date} a las ${local.time}`;
    }
    const diff = startMs - now.getTime();
    if (diff < -30 * 60000) continue;
    if (diff > ev.reminderMinutes * 60000) continue;
    candidates.push({
      type: 'event',
      title: `Evento: ${ev.title}`,
      body: `${startLabel}${ev.location ? ` · ${ev.location}` : ''}`,
      priority: diff <= 30 * 60000 ? 'high' : 'normal',
      dueAt: ev.startAt,
      link: '/calendario',
      sourceKey: `event:${ev.id}:${ev.startAt}`,
    });
  }

  for (const b of budgets) {
    if (!b.categoryId && !b.projectId) continue;
    const spent = monthTxns
      .filter((t) => (b.categoryId ? t.categoryId === b.categoryId : true) && (b.projectId ? t.projectId === b.projectId : true))
      .reduce((acc, t) => acc + t.amountCents, 0);
    if (spent <= b.amountCents) continue;
    const pct = b.amountCents > 0 ? (spent / b.amountCents) * 100 : null;
    const name = b.category?.name ?? b.project?.name ?? 'Presupuesto';
    candidates.push({
      type: 'budget',
      title: `Presupuesto superado: ${name}`,
      body: `${formatCents(spent, settings.currency, settings.locale)} de ${formatCents(b.amountCents, settings.currency, settings.locale)}${pct !== null ? ` (${pct.toFixed(0)} %)` : ''} en ${b.month}.`,
      priority: 'high',
      dueAt: b.month,
      link: '/negocios/finanzas',
      sourceKey: `budget:${b.id}:${b.month}`,
    });
  }

  let created = 0;
  for (const c of candidates) {
    const existing = await prisma.notification.findUnique({ where: { sourceKey: c.sourceKey } });
    if (existing) continue;
    await prisma.notification.create({ data: c });
    created += 1;
  }
  return { created };
}
