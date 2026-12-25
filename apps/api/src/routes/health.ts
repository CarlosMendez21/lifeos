import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  detectStagnation,
  exerciseHistory,
  muscleGroupFrequency,
  personalRecords,
  sessionReps,
  sessionSets,
  sessionVolume,
  startOfWeekISO,
  todayISO,
  weeklyVolumeSeries,
  bodyMeasurementSchema,
  bodyMeasurementUpdateSchema,
  exerciseSchema,
  exerciseUpdateSchema,
  foodSchema,
  foodUpdateSchema,
  mealSchema,
  physicalCheckInSchema,
  physicalCheckInUpdateSchema,
  workoutRoutineSchema,
  workoutRoutineUpdateSchema,
  workoutSessionSchema,
} from '@lifeos/shared';
import { registerCrud } from '../lib/crud';
import { emptyToNull, HttpError, notFound, parseWith } from '../lib/errors';

const WORKOUT_INCLUDE = {
  exercises: {
    orderBy: { position: 'asc' as const },
    include: { exercise: true, sets: { orderBy: { setNumber: 'asc' as const } } },
  },
};

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/** Evita nombres de ejercicio duplicados con un mensaje claro (en lugar del 409 genérico de base de datos). */
async function assertExerciseNameFree(prisma: PrismaClient, name: string | null | undefined, excludeId?: string): Promise<void> {
  if (!name) return;
  const existing = await prisma.exercise.findFirst({ where: { name } });
  if (existing && existing.id !== excludeId) {
    throw new HttpError(409, `Ya existe un ejercicio llamado «${name}». Usa el existente de la biblioteca o escribe otro nombre.`);
  }
}

async function resolveWorkoutExercises(prisma: PrismaClient, exercises: any[]): Promise<{ exerciseId: string; notes: string | null; sets: any[] }[]> {
  const resolved: { exerciseId: string; notes: string | null; sets: any[] }[] = [];
  for (const ex of exercises ?? []) {
    let exerciseId: string | null = ex.exerciseId || null;
    if (!exerciseId) {
      const name = String(ex.exerciseName ?? '').trim();
      if (!name) throw new HttpError(400, 'Cada ejercicio necesita un ejercicio de la biblioteca o un nombre.');
      const existing = await prisma.exercise.findFirst({ where: { name } });
      if (existing) exerciseId = existing.id;
      else {
        const created = await prisma.exercise.create({ data: { name, muscleGroup: ex.muscleGroup ?? 'other', unit: 'kg', isCustom: true } });
        exerciseId = created.id;
      }
    } else {
      const exists = await prisma.exercise.findUnique({ where: { id: exerciseId } });
      if (!exists) throw new HttpError(404, 'Ejercicio no encontrado');
    }
    resolved.push({ exerciseId, notes: ex.notes ?? null, sets: ex.sets ?? [] });
  }
  return resolved;
}

function setRows(sets: any[]): any[] {
  return sets.map((s, j) => ({
    setNumber: j + 1,
    reps: s.reps ?? 0,
    weight: s.weight ?? 0,
    restSec: s.restSec ?? null,
    rpe: s.rpe ?? null,
    completed: s.completed ?? true,
  }));
}

async function buildMealItems(prisma: PrismaClient, items: any[]): Promise<any[]> {
  const out: any[] = [];
  for (const it of items ?? []) {
    let name = String(it.foodName ?? '').trim();
    let per = { kcal: it.kcal ?? 0, protein: it.protein ?? 0, carbs: it.carbs ?? 0, fat: it.fat ?? 0 };
    let foodId: string | null = null;
    if (it.foodId) {
      const food = await prisma.food.findUnique({ where: { id: it.foodId } });
      if (!food) throw new HttpError(404, 'Alimento no encontrado');
      foodId = food.id;
      name = name || food.name;
      per = { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat };
    }
    if (!name) throw new HttpError(400, 'Cada alimento necesita un nombre o un alimento de la biblioteca.');
    const q = Number(it.quantity) || 0;
    out.push({
      foodId,
      foodName: name,
      quantity: q,
      kcal: round1(per.kcal * q),
      protein: round1(per.protein * q),
      carbs: round1(per.carbs * q),
      fat: round1(per.fat * q),
    });
  }
  return out;
}

export async function registerHealthRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  // ───────── Biblioteca de ejercicios ─────────
  registerCrud(app, prisma, {
    path: '/api/exercises',
    delegate: 'exercise',
    createSchema: exerciseSchema,
    updateSchema: exerciseUpdateSchema,
    orderBy: { name: 'asc' },
    searchFields: ['name', 'notes'],
    filterFields: ['muscleGroup'],
    defaultLimit: 500,
    transformCreate: async (data) => {
      await assertExerciseNameFree(prisma, data.name);
      return { ...data, unit: data.unit || 'kg' };
    },
    transformUpdate: async (data, ctx) => {
      await assertExerciseNameFree(prisma, data.name, ctx.id);
      return data;
    },
    beforeDelete: async (record, ctx) => {
      const inUse = await ctx.prisma.workoutExercise.count({ where: { exerciseId: record.id } });
      if (inUse > 0) {
        throw new HttpError(409, `No se puede eliminar «${record.name}» porque está en uso en ${inUse} ${inUse === 1 ? 'entrenamiento' : 'entrenamientos'}.`);
      }
    },
  });

  // ───────── Rutinas ─────────
  registerCrud(app, prisma, {
    path: '/api/workout-routines',
    delegate: 'workoutRoutine',
    createSchema: workoutRoutineSchema,
    updateSchema: workoutRoutineUpdateSchema,
    orderBy: { name: 'asc' },
    searchFields: ['name', 'description'],
  });

  // ───────── Estadísticas de entrenamiento ─────────
  app.get('/api/workouts/stats', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const tz = settings?.timezone || 'Europe/Madrid';
    const weekStartsOn = settings?.weekStartsOn ?? 1;
    const today = todayISO(tz);
    const to = q.to || today;
    const from = q.from || addDaysISO(today, -29);
    const weeks = Math.min(26, Math.max(4, Number(q.weeks) || 8));

    const all = await prisma.workoutSession.findMany({
      include: WORKOUT_INCLUDE,
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    const inRange = all.filter((s) => s.date >= from && s.date <= to);

    const rpes = inRange.map((s) => s.rpe).filter((r): r is number => typeof r === 'number');
    const summary = {
      sessions: inRange.length,
      totalVolume: Math.round(inRange.reduce((a, s) => a + sessionVolume(s), 0)),
      totalSets: inRange.reduce((a, s) => a + sessionSets(s), 0),
      totalReps: inRange.reduce((a, s) => a + sessionReps(s), 0),
      totalMinutes: inRange.reduce((a, s) => a + (s.durationMin ?? 0), 0),
      avgRpe: rpes.length > 0 ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null,
      muscleGroups: muscleGroupFrequency(inRange),
    };

    const weeklyFrom = addDaysISO(startOfWeekISO(today, weekStartsOn), -7 * (weeks - 1));
    const weekly = weeklyVolumeSeries(all, weeklyFrom, to, weekStartsOn);
    // Rellenar semanas sin datos para que el eje sea continuo.
    const weeklyComplete: { weekStart: string; label: string; volume: number; sessions: number }[] = [];
    const map = new Map(weekly.map((w) => [w.weekStart, w]));
    let wk = startOfWeekISO(today, weekStartsOn);
    const starts: string[] = [];
    for (let i = 0; i < weeks; i += 1) {
      starts.unshift(wk);
      wk = addDaysISO(wk, -7);
    }
    starts.forEach((s, i) => {
      const found = map.get(s);
      weeklyComplete.push({ weekStart: s, label: `S${i + 1}`, volume: found?.volume ?? 0, sessions: found?.sessions ?? 0 });
    });

    const exerciseMap = new Map<string, { id: string; name: string; muscleGroup: string; unit: string }>();
    for (const s of all) {
      for (const ex of s.exercises) {
        exerciseMap.set(ex.exerciseId, { id: ex.exercise.id, name: ex.exercise.name, muscleGroup: ex.exercise.muscleGroup, unit: ex.exercise.unit });
      }
    }
    const exercises = [...exerciseMap.values()].map((meta) => {
      const history = exerciseHistory(all, meta.id);
      const prs = personalRecords(all, meta.id);
      const stagnation = detectStagnation(history, 4);
      const rangeHistory = history.filter((h) => h.date >= from && h.date <= to);
      return {
        ...meta,
        history,
        prs,
        stagnation,
        inRange: {
          sessions: rangeHistory.length,
          volume: Math.round(rangeHistory.reduce((a, h) => a + h.volume, 0)),
          topWeight: rangeHistory.reduce((a, h) => Math.max(a, h.topWeight), 0),
          bestE1RM: rangeHistory.reduce((a, h) => Math.max(a, h.bestE1RM), 0),
        },
      };
    });
    exercises.sort((a, b) => b.inRange.sessions - a.inRange.sessions || b.prs.sessions - a.prs.sessions || a.name.localeCompare(b.name));

    return { from, to, summary, weeklyVolume: weeklyComplete, exercises, unit: settings?.weightUnit || 'kg' };
  });

  // ───────── Sesiones de entrenamiento ─────────
  app.get('/api/workouts', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const where: any = {};
    if (q.from || q.to) where.date = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };
    if (q.type) where.type = q.type;
    const term = (q.q ?? '').trim();
    if (term) {
      where.OR = [
        { routineName: { contains: term } },
        { notes: { contains: term } },
        { exercises: { some: { exercise: { name: { contains: term } } } } },
      ];
    }
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 20));
    const [items, total] = await Promise.all([
      prisma.workoutSession.findMany({ where, include: WORKOUT_INCLUDE, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], skip: (page - 1) * limit, take: limit }),
      prisma.workoutSession.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  });

  app.get('/api/workouts/:id', async (req) => {
    const { id } = req.params as { id: string };
    const session = await prisma.workoutSession.findUnique({ where: { id }, include: WORKOUT_INCLUDE });
    if (!session) throw notFound('Entrenamiento');
    return session;
  });

  app.post('/api/workouts', async (req, reply) => {
    const parsed = parseWith(workoutSessionSchema, req.body);
    const { exercises, ...fields } = parsed;
    const resolved = await resolveWorkoutExercises(prisma, exercises);
    const session = await prisma.workoutSession.create({
      data: {
        ...emptyToNull(fields),
        exercises: {
          create: resolved.map((ex, i) => ({
            exerciseId: ex.exerciseId,
            position: i,
            notes: ex.notes,
            sets: { create: setRows(ex.sets) },
          })),
        },
      },
      include: WORKOUT_INCLUDE,
    });
    reply.code(201);
    return session;
  });

  app.patch('/api/workouts/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.workoutSession.findUnique({ where: { id } });
    if (!existing) throw notFound('Entrenamiento');
    const parsed = parseWith(workoutSessionSchema, req.body);
    const { exercises, ...fields } = parsed;
    const resolved = await resolveWorkoutExercises(prisma, exercises);
    await prisma.$transaction(async (tx) => {
      await tx.workoutSession.update({ where: { id }, data: emptyToNull(fields) });
      await tx.workoutExercise.deleteMany({ where: { sessionId: id } });
      for (let i = 0; i < resolved.length; i += 1) {
        const ex = resolved[i];
        await tx.workoutExercise.create({
          data: { sessionId: id, exerciseId: ex.exerciseId, position: i, notes: ex.notes, sets: { create: setRows(ex.sets) } },
        });
      }
    });
    return prisma.workoutSession.findUnique({ where: { id }, include: WORKOUT_INCLUDE });
  });

  app.delete('/api/workouts/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.workoutSession.findUnique({ where: { id } });
    if (!existing) throw notFound('Entrenamiento');
    await prisma.workoutSession.delete({ where: { id } });
    return { ok: true, id };
  });

  // ───────── Alimentos ─────────
  registerCrud(app, prisma, {
    path: '/api/foods',
    delegate: 'food',
    createSchema: foodSchema,
    updateSchema: foodUpdateSchema,
    orderBy: { name: 'asc' },
    searchFields: ['name'],
    defaultLimit: 500,
    transformCreate: (data) => ({ ...data, servingLabel: data.servingLabel || '1 ración' }),
  });

  // ───────── Comidas ─────────
  app.get('/api/meals', async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const where: any = {};
    if (q.from || q.to) where.date = { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) };
    if (q.type) where.type = q.type;
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const [items, total] = await Promise.all([
      prisma.meal.findMany({ where, include: { items: true }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], skip: (page - 1) * limit, take: limit }),
      prisma.meal.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  });

  app.post('/api/meals', async (req, reply) => {
    const parsed = parseWith(mealSchema, req.body);
    const items = await buildMealItems(prisma, parsed.items);
    const meal = await prisma.meal.create({
      data: { date: parsed.date, type: parsed.type, notes: parsed.notes ?? null, items: { create: items } },
      include: { items: true },
    });
    reply.code(201);
    return meal;
  });

  app.patch('/api/meals/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.meal.findUnique({ where: { id } });
    if (!existing) throw notFound('Comida');
    const parsed = parseWith(mealSchema, req.body);
    const items = await buildMealItems(prisma, parsed.items);
    await prisma.$transaction(async (tx) => {
      await tx.meal.update({ where: { id }, data: { date: parsed.date, type: parsed.type, notes: parsed.notes ?? null } });
      await tx.mealItem.deleteMany({ where: { mealId: id } });
      for (const it of items) await tx.mealItem.create({ data: { ...it, mealId: id } });
    });
    return prisma.meal.findUnique({ where: { id }, include: { items: true } });
  });

  app.delete('/api/meals/:id', async (req) => {
    const { id } = req.params as { id: string };
    const existing = await prisma.meal.findUnique({ where: { id } });
    if (!existing) throw notFound('Comida');
    await prisma.meal.delete({ where: { id } });
    return { ok: true, id };
  });

  // ───────── Seguimiento corporal ─────────
  registerCrud(app, prisma, {
    path: '/api/body-measurements',
    delegate: 'bodyMeasurement',
    createSchema: bodyMeasurementSchema,
    updateSchema: bodyMeasurementUpdateSchema,
    orderBy: { date: 'desc' },
    dateField: 'date',
    searchFields: ['notes'],
    defaultLimit: 500,
    sortFields: ['date', 'weightKg', 'createdAt'],
  });

  // ───────── Estado físico (check-in diario) ─────────
  registerCrud(app, prisma, {
    path: '/api/checkins',
    delegate: 'physicalCheckIn',
    createSchema: physicalCheckInSchema,
    updateSchema: physicalCheckInUpdateSchema,
    orderBy: { date: 'desc' },
    dateField: 'date',
    defaultLimit: 400,
  });
}
