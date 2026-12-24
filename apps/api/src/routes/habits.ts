import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  aggregateHabitCompliance,
  computeHabitStats,
  evaluateHabitValue,
  habitEntrySchema,
  habitHeatmap,
  habitRangeStatus,
  habitSchema,
  habitUpdateSchema,
  parseDays,
  rangeDays,
  serializeDays,
  startOfWeekISO,
  todayISO,
  type HabitConfig,
} from '@lifeos/shared';
import { emptyToNull, HttpError, notFound, parseWith } from '../lib/errors';

const HABIT_INCLUDE = {
  reminders: { orderBy: { time: 'asc' as const } },
  _count: { select: { entries: true } },
};

function cfgOf(h: any): HabitConfig {
  return {
    frequency: h.frequency,
    daysOfWeek: h.daysOfWeek,
    perWeek: h.perWeek,
    startDate: h.startDate,
    goalType: h.goalType,
    targetValue: h.targetValue,
    minValue: h.minValue,
    maxValue: h.maxValue,
  };
}

function validateGoal(goalType: string, targetValue: any, minValue: any, maxValue: any): void {
  if (goalType !== 'binary' && !(targetValue > 0) && !(minValue > 0) && !(maxValue > 0)) {
    throw new HttpError(400, 'Indica un objetivo mínimo o una cantidad a alcanzar.');
  }
  if (goalType !== 'binary' && minValue > 0 && maxValue > 0 && minValue > maxValue) {
    throw new HttpError(400, 'El objetivo mínimo no puede ser mayor que el máximo.');
  }
}

export async function registerHabitRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  // ───────── Listado ─────────
  app.get('/api/habits', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const where: any = {};
    if (q.status && q.status !== 'all') where.status = q.status;
    if (q.category) where.category = q.category;
    const term = (q.q ?? '').trim();
    if (term) where.OR = [{ name: { contains: term } }, { description: { contains: term } }];
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(300, Math.max(1, Number(q.limit) || 100));
    const [items, total] = await Promise.all([
      prisma.habit.findMany({ where, include: HABIT_INCLUDE, orderBy: { createdAt: 'asc' }, skip: (page - 1) * limit, take: limit }),
      prisma.habit.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  });

  // ───────── Tracker (hábitos + registros de un rango) ─────────
  app.get('/api/habits/tracker', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const today = todayISO(settings?.timezone || 'Europe/Madrid');
    const to = q.to || today;
    const from = q.from || addDaysISO(to, -6);
    const where: any = {};
    if (!q.status || q.status !== 'all') where.status = q.status || 'active';
    const habits = await prisma.habit.findMany({ where, include: { reminders: true }, orderBy: { createdAt: 'asc' } });
    const ids = habits.map((h) => h.id);
    const entries = ids.length
      ? await prisma.habitEntry.findMany({ where: { habitId: { in: ids }, date: { gte: from, lte: to } }, orderBy: { date: 'asc' } })
      : [];
    return { from, to, today, habits, entries };
  });

  // ───────── Dashboard de hábitos ─────────
  app.get('/api/habits/dashboard', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const tz = settings?.timezone || 'Europe/Madrid';
    const weekStartsOn = settings?.weekStartsOn ?? 1;
    const today = todayISO(tz);
    const to = q.to || today;
    const from = q.from || addDaysISO(to, -29);

    const habits = await prisma.habit.findMany({
      where: { status: 'active' },
      include: { reminders: { orderBy: { time: 'asc' } }, entries: { where: { date: { lte: to } }, orderBy: { date: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });

    const entriesByHabit: Record<string, { date: string; value: number | null; completed: boolean }[]> = {};
    for (const h of habits) {
      entriesByHabit[h.id] = h.entries.map((e) => ({ date: e.date, value: e.value, completed: e.completed }));
    }
    const cfgs = habits.map(cfgOf);
    const ids = habits.map((h) => h.id);

    const habitRows = habits.map((h) => {
      const entries = entriesByHabit[h.id];
      const stats = computeHabitStats(cfgOf(h), entries, { from, to, today, weekStartsOn });
      const todayStats = computeHabitStats(cfgOf(h), entries, { from: today, to: today, today, weekStartsOn });
      const statuses = habitRangeStatus(cfgOf(h), entries, from, to);
      // Racha extendida de 365 días para mostrar el calendario de actividad.
      const longFrom = from < addDaysISO(today, -364) ? from : addDaysISO(today, -364);
      const longStatuses = habitRangeStatus(cfgOf(h), entries, longFrom, to);
      return { ...h, entries: undefined, stats, todayStats, statuses, longStatuses };
    });

    const overall = aggregateHabitCompliance(cfgs, ids, entriesByHabit, { from, to, today, weekStartsOn });
    const overallToday = aggregateHabitCompliance(cfgs, ids, entriesByHabit, { from: today, to: today, today, weekStartsOn });
    const heatFrom = addDaysISO(today, -181);
    const heatTo = today;
    const heatmap = habitHeatmap(cfgs, ids, entriesByHabit, heatFrom, heatTo, today);

    const catMap = new Map<string, number>();
    for (const h of habits) catMap.set(h.category, (catMap.get(h.category) ?? 0) + 1);
    const categories = [...catMap.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);

    const weekStart = startOfWeekISO(today, weekStartsOn);
    const weekDays = rangeDays(weekStart, addDaysISO(weekStart, 6));

    return {
      today,
      weekStartsOn,
      from,
      to,
      habits: habitRows,
      overall,
      overallToday,
      heatmap,
      heatRange: { from: heatFrom, to: heatTo },
      categories,
      weekDays,
    };
  });

  // ───────── Detalle ─────────
  app.get('/api/habits/:id', async (req) => {
    const { id } = req.params as { id: string };
    const habit = await prisma.habit.findUnique({
      where: { id },
      include: { reminders: { orderBy: { time: 'asc' } }, entries: { orderBy: { date: 'asc' } } },
    });
    if (!habit) throw notFound('Hábito');
    return habit;
  });

  // ───────── Crear ─────────
  app.post('/api/habits', async (req, reply) => {
    const parsed = emptyToNull(parseWith(habitSchema, req.body));
    const data: any = { ...parsed };
    if (data.frequency === 'specific_days') {
      if (!data.daysOfWeek || data.daysOfWeek.length === 0) throw new HttpError(400, 'Selecciona al menos un día de la semana.');
    }
    if (data.frequency === 'times_per_week' && !data.perWeek) {
      throw new HttpError(400, 'Indica cuántas veces por semana quieres cumplir el hábito.');
    }
    validateGoal(data.goalType, data.targetValue, data.minValue, data.maxValue);
    const reminderTime = data.reminderTime || null;
    const reminderEnabled = data.reminderEnabled !== false;
    data.daysOfWeek = serializeDays(data.daysOfWeek && data.daysOfWeek.length ? data.daysOfWeek : [0, 1, 2, 3, 4, 5, 6]);
    if (data.frequency !== 'times_per_week') data.perWeek = null;
    if (data.goalType === 'binary') {
      data.targetValue = null;
      data.minValue = null;
      data.maxValue = null;
      data.unit = null;
    }
    delete data.reminderTime;
    delete data.reminderEnabled;
    data.status = data.status ?? 'active';
    const habit = await prisma.habit.create({
      data: {
        ...data,
        reminders: reminderTime ? { create: { time: reminderTime, enabled: reminderEnabled } } : undefined,
      },
      include: HABIT_INCLUDE,
    });
    reply.code(201);
    return habit;
  });

  // ───────── Editar ─────────
  app.patch('/api/habits/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.habit.findUnique({ where: { id }, include: { reminders: true } });
    if (!existing) throw notFound('Hábito');
    const parsed = emptyToNull(parseWith(habitUpdateSchema, req.body));
    const update: any = {};
    const fields = ['name', 'description', 'category', 'icon', 'color', 'startDate', 'frequency', 'perWeek', 'goalType', 'targetValue', 'minValue', 'maxValue', 'unit', 'status'];
    for (const f of fields) if ((parsed as any)[f] !== undefined) update[f] = (parsed as any)[f];
    if ((parsed as any).daysOfWeek !== undefined) update.daysOfWeek = serializeDays((parsed as any).daysOfWeek);

    const frequency = update.frequency ?? existing.frequency;
    const goalType = update.goalType ?? existing.goalType;
    const daysCsv: string = update.daysOfWeek ?? existing.daysOfWeek;
    if (frequency === 'specific_days' && parseDays(daysCsv).length === 0) {
      throw new HttpError(400, 'Selecciona al menos un día de la semana.');
    }
    if (frequency === 'times_per_week') {
      const perWeek = update.perWeek !== undefined ? update.perWeek : existing.perWeek;
      if (!perWeek) throw new HttpError(400, 'Indica cuántas veces por semana quieres cumplir el hábito.');
    } else if (update.frequency !== undefined) {
      update.perWeek = null;
    }
    const targetValue = update.targetValue !== undefined ? update.targetValue : existing.targetValue;
    const minValue = update.minValue !== undefined ? update.minValue : existing.minValue;
    const maxValue = update.maxValue !== undefined ? update.maxValue : existing.maxValue;
    validateGoal(goalType, targetValue, minValue, maxValue);
    if (goalType === 'binary' && update.goalType === 'binary') {
      update.targetValue = null;
      update.minValue = null;
      update.maxValue = null;
      update.unit = null;
    }

    const reminderProvided = (parsed as any).reminderTime !== undefined;
    const reminderTime = (parsed as any).reminderTime || null;
    const reminderEnabled = (parsed as any).reminderEnabled !== false;

    await prisma.$transaction(async (tx) => {
      await tx.habit.update({ where: { id }, data: update });
      if (reminderProvided) {
        await tx.habitReminder.deleteMany({ where: { habitId: id } });
        if (reminderTime) await tx.habitReminder.create({ data: { habitId: id, time: reminderTime, enabled: reminderEnabled } });
      } else if ((parsed as any).reminderEnabled !== undefined && existing.reminders.length > 0) {
        await tx.habitReminder.updateMany({ where: { habitId: id }, data: { enabled: reminderEnabled } });
      }
    });
    return prisma.habit.findUnique({ where: { id }, include: HABIT_INCLUDE });
  });

  // ───────── Eliminar ─────────
  app.delete('/api/habits/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.habit.findUnique({ where: { id } });
    if (!existing) throw notFound('Hábito');
    await prisma.habit.delete({ where: { id } });
    return { ok: true, id };
  });

  // ───────── Registrar valor de un día ─────────
  app.put('/api/habits/:id/entries', async (req) => {
    const { id } = req.params as { id: string };
    const habit = await prisma.habit.findUnique({ where: { id } });
    if (!habit) throw notFound('Hábito');
    const body = parseWith(habitEntrySchema, req.body);
    let value: number | null = body.value ?? null;
    let completed: boolean;
    if (habit.goalType === 'binary') {
      completed = body.completed !== undefined ? Boolean(body.completed) : value !== null && value > 0;
      value = completed ? 1 : null;
    } else {
      completed = value !== null ? evaluateHabitValue(cfgOf(habit), value) : Boolean(body.completed);
    }
    return prisma.habitEntry.upsert({
      where: { habitId_date: { habitId: id, date: body.date } },
      create: { habitId: id, date: body.date, value, completed, note: body.note ?? null },
      update: { value, completed, ...(body.note !== undefined ? { note: body.note } : {}) },
    });
  });

  app.delete('/api/habits/:id/entries/:date', async (req) => {
    const { id, date } = req.params as { id: string; date: string };
    await prisma.habitEntry.deleteMany({ where: { habitId: id, date } });
    return { ok: true };
  });
}
