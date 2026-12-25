import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { backupRestoreSchema, formatCents, labelOf, todayISO, MEAL_TYPE_LABELS, WORKOUT_TYPE_LABELS, INVESTMENT_TXN_TYPE_LABELS, PROJECT_TASK_STATUS_LABELS, HABIT_CATEGORY_LABELS, COURSE_STATUS_LABELS } from '@lifeos/shared';
import { HttpError, parseWith } from '../lib/errors';
import { ensureDefaults } from '../db';
import { IS_DEMO, resolveSqlitePath } from '../env';
import { hmLabel } from '../services/dashboard';
import { generateNotifications } from '../services/notifications';

export const EXPORT_MODELS = [
  'userProfile',
  'appSettings',
  'dashboardLayout',
  'widgetConfiguration',
  'quickNote',
  'notification',
  'calendarEvent',
  'exercise',
  'workoutRoutine',
  'workoutSession',
  'workoutExercise',
  'exerciseSet',
  'food',
  'meal',
  'mealItem',
  'bodyMeasurement',
  'physicalCheckIn',
  'course',
  'subject',
  'studyModule',
  'studyTopic',
  'studyTask',
  'exam',
  'studySession',
  'grade',
  'businessProject',
  'projectTask',
  'financialCategory',
  'financialTransaction',
  'budget',
  'investmentAsset',
  'investmentTransaction',
  'investmentValuation',
  'habit',
  'habitEntry',
  'habitReminder',
] as const;

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

async function buildCsv(prisma: PrismaClient, entity: string): Promise<string | null> {
  const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
  const currency = settings?.currency || 'EUR';
  const locale = settings?.locale || 'es-ES';
  const tz = settings?.timezone || 'Europe/Madrid';
  const localDate = (d: Date | null) => (d ? todayISO(tz, d) : '');

  switch (entity) {
    case 'transactions': {
      const rows = await prisma.financialTransaction.findMany({ include: { category: true, project: true }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
      return toCsv(
        ['Fecha', 'Tipo', 'Categoría', 'Proyecto', 'Importe', 'Moneda', 'Método', 'Notas'],
        rows.map((t) => [t.date, t.type === 'income' ? 'Ingreso' : 'Gasto', t.category?.name ?? '', t.project?.name ?? '', (t.amountCents / 100).toFixed(2), t.currency, t.method ?? '', t.notes ?? '']),
      );
    }
    case 'workouts': {
      const rows = await prisma.workoutSession.findMany({ include: { exercises: { include: { exercise: true, sets: true } } }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
      const out: unknown[][] = [];
      for (const w of rows) {
        if (w.exercises.length === 0) {
          out.push([w.date, w.startTime ?? '', w.durationMin ?? '', labelOf(WORKOUT_TYPE_LABELS, w.type), w.routineName ?? '', '', '', '', '', '', '', w.rpe ?? '', w.notes ?? '', w.sensations ?? '']);
        }
        for (const ex of w.exercises) {
          for (const s of ex.sets) {
            out.push([
              w.date, w.startTime ?? '', w.durationMin ?? '', labelOf(WORKOUT_TYPE_LABELS, w.type), w.routineName ?? '',
              ex.exercise.name, ex.exercise.muscleGroup, s.setNumber, s.reps, s.weight, s.restSec ?? '', s.rpe ?? '', w.rpe ?? '', w.notes ?? '', w.sensations ?? '',
            ]);
          }
        }
      }
      return toCsv(['Fecha', 'Hora', 'Duración (min)', 'Tipo', 'Rutina', 'Ejercicio', 'Grupo muscular', 'Serie', 'Repeticiones', 'Peso', 'Descanso (s)', 'RPE serie', 'RPE sesión', 'Notas', 'Sensaciones'], out);
    }
    case 'meals': {
      const rows = await prisma.meal.findMany({ include: { items: true }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
      const out: unknown[][] = [];
      for (const m of rows) {
        for (const it of m.items) {
          out.push([m.date, labelOf(MEAL_TYPE_LABELS, m.type), it.foodName, it.quantity, it.kcal, it.protein, it.carbs, it.fat, m.notes ?? '']);
        }
      }
      return toCsv(['Fecha', 'Comida', 'Alimento', 'Cantidad', 'Calorías (kcal)', 'Proteínas (g)', 'Carbohidratos (g)', 'Grasas (g)', 'Notas'], out);
    }
    case 'habits': {
      const rows = await prisma.habitEntry.findMany({ include: { habit: true }, orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Hábito', 'Categoría', 'Fecha', 'Completado', 'Valor', 'Unidad', 'Nota'],
        rows.map((e) => [e.habit.name, labelOf(HABIT_CATEGORY_LABELS, e.habit.category), e.date, e.completed ? 'Sí' : 'No', e.value ?? '', e.habit.unit ?? '', e.note ?? '']),
      );
    }
    case 'study_sessions': {
      const rows = await prisma.studySession.findMany({ include: { subject: true, module: true }, orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Hora', 'Duración (min)', 'Asignatura', 'Módulo', 'Temas', 'Notas'],
        rows.map((s) => [s.date, s.startTime ?? '', s.durationMin, s.subject?.name ?? '', s.module?.name ?? '', s.topics ?? '', s.notes ?? '']),
      );
    }
    case 'exams': {
      const rows = await prisma.exam.findMany({ include: { subject: true }, orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Hora', 'Examen', 'Asignatura', 'Lugar', 'Temas', 'Estado', 'Calificación', 'Notas'],
        rows.map((e) => [e.date, e.startTime ?? '', e.name, e.subject.name, e.location ?? '', e.topics ?? '', e.prepStatus, e.grade ?? '', e.notes ?? '']),
      );
    }
    case 'study_tasks': {
      const rows = await prisma.studyTask.findMany({ include: { subject: true, module: true }, orderBy: [{ createdAt: 'asc' }] });
      return toCsv(
        ['Título', 'Asignatura', 'Módulo', 'Estado', 'Prioridad', 'Vence', 'Completada', 'Notas'],
        rows.map((t) => [t.title, t.subject?.name ?? '', t.module?.name ?? '', t.status, t.priority, t.dueDate ?? '', localDate(t.completedAt), t.description ?? '']),
      );
    }
    case 'project_tasks': {
      const rows = await prisma.projectTask.findMany({ include: { project: true }, orderBy: [{ createdAt: 'asc' }] });
      return toCsv(
        ['Título', 'Proyecto', 'Estado', 'Prioridad', 'Vence', 'Completada', 'Notas'],
        rows.map((t) => [t.title, t.project?.name ?? '', labelOf(PROJECT_TASK_STATUS_LABELS, t.status), t.priority, t.dueDate ?? '', localDate(t.completedAt), t.description ?? '']),
      );
    }
    case 'body_measurements': {
      const rows = await prisma.bodyMeasurement.findMany({ orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Peso (kg)', 'Cintura (cm)', 'Pecho (cm)', 'Brazo (cm)', 'Pierna (cm)', 'Cadera (cm)', 'Notas'],
        rows.map((m) => [m.date, m.weightKg ?? '', m.waistCm ?? '', m.chestCm ?? '', m.armCm ?? '', m.legCm ?? '', m.hipCm ?? '', m.notes ?? '']),
      );
    }
    case 'checkins': {
      const rows = await prisma.physicalCheckIn.findMany({ orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Energía', 'Fatiga', 'Motivación', 'Descanso percibido', 'Sensaciones', 'Notas'],
        rows.map((c) => [c.date, c.energy, c.fatigue, c.motivation, c.perceivedRest, c.sensations ?? '', c.notes ?? '']),
      );
    }
    case 'grades': {
      const rows = await prisma.grade.findMany({ include: { subject: true }, orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Nombre', 'Asignatura', 'Nota', 'Nota máxima', 'Peso', 'Notas'],
        rows.map((g) => [g.date, g.name, g.subject?.name ?? '', g.score, g.maxScore, g.weight, g.notes ?? '']),
      );
    }
    case 'investment_transactions': {
      const rows = await prisma.investmentTransaction.findMany({ include: { asset: true }, orderBy: [{ date: 'asc' }] });
      return toCsv(
        ['Fecha', 'Activo', 'Tipo', 'Cantidad', 'Precio unitario', 'Comisiones', 'Moneda', 'Notas'],
        rows.map((t) => [t.date, t.asset.name, labelOf(INVESTMENT_TXN_TYPE_LABELS, t.type), t.quantity, (t.unitPriceCents / 100).toFixed(2), (t.commissionsCents / 100).toFixed(2), t.currency, t.notes ?? '']),
      );
    }
    case 'summary': {
      const rows = await prisma.financialTransaction.findMany({ where: { type: 'expense' }, include: { category: true }, orderBy: [{ date: 'asc' }] });
      void formatCents;
      void COURSE_STATUS_LABELS;
      void hmLabel;
      return toCsv(['Fecha', 'Categoría', 'Importe'], rows.map((t) => [t.date, t.category?.name ?? 'Sin categoría', formatCents(t.amountCents, currency, locale)]));
    }
    default:
      return null;
  }
}

export async function registerBackupRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  app.get('/api/backup/export', async (req, reply) => {
    const q = (req.query ?? {}) as { download?: string };
    const data: Record<string, unknown[]> = {};
    for (const model of EXPORT_MODELS) {
      data[model] = await (prisma as any)[model].findMany({ orderBy: { id: 'asc' } });
    }
    const payload = {
      meta: { app: 'LifeOS', formatVersion: 1, exportedAt: new Date().toISOString(), demo: IS_DEMO },
      data,
    };
    if (q.download === '1') {
      reply.header('Content-Disposition', `attachment; filename="lifeos-backup-${stamp()}.json"`);
    }
    return payload;
  });

  app.get('/api/backup/export.csv', async (req, reply) => {
    const q = (req.query ?? {}) as { entity?: string };
    const entity = String(q.entity || 'transactions');
    const csv = await buildCsv(prisma, entity);
    if (csv === null) throw new HttpError(404, 'Entidad no soportada para exportar a CSV.');
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="lifeos-${entity}-${stamp()}.csv"`);
    return csv;
  });

  app.get('/api/backup/sqlite', async (req, reply) => {
    const url = process.env.DATABASE_URL || 'file:../../../data/lifeos.db';
    const dbPath = resolveSqlitePath(url);
    try {
      await prisma.$queryRawUnsafe('PRAGMA wal_checkpoint(FULL);');
    } catch {
      // El modo de journal por defecto no usa WAL; no es un error.
    }
    if (!fs.existsSync(dbPath)) throw new HttpError(404, 'Archivo de base de datos no encontrado.');
    const buf = fs.readFileSync(dbPath);
    reply.header('Content-Type', 'application/vnd.sqlite3');
    reply.header('Content-Disposition', `attachment; filename="lifeos-${stamp()}.db"`);
    return reply.send(buf);
  });

  app.post('/api/backup/restore', async (req) => {
    const body = parseWith(backupRestoreSchema, req.body, 'Copia de seguridad inválida');
    const meta = (req.body as { meta?: { app?: unknown } } | null)?.meta;
    if (meta && meta.app !== undefined && meta.app !== 'LifeOS') {
      throw new HttpError(400, 'El archivo no es una copia de seguridad de LifeOS.');
    }
    const data = body.data ?? {};
    const unknown = Object.keys(data).filter((k) => !(EXPORT_MODELS as readonly string[]).includes(k));
    if (unknown.length > 0) throw new HttpError(400, `El archivo contiene colecciones desconocidas: ${unknown.join(', ')}`);
    if (!Array.isArray(data.userProfile) || !Array.isArray(data.appSettings)) {
      throw new HttpError(400, 'El archivo no parece una copia de seguridad válida de LifeOS.');
    }
    for (const key of Object.keys(data)) {
      if (!Array.isArray(data[key])) throw new HttpError(400, `La colección "${key}" debe ser una lista.`);
    }
    // Comprobación previa: cada elemento debe ser un registro (objeto) antes de tocar la base.
    for (const model of EXPORT_MODELS) {
      const rows = (data[model] ?? []) as unknown[];
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        if (typeof row !== 'object' || row === null || Array.isArray(row)) {
          throw new HttpError(400, `La copia no es válida: «${model}» (fila ${i + 1}) no es un registro válido. No se ha cambiado ningún dato.`);
        }
      }
    }

    const deleteOrder = [...EXPORT_MODELS].reverse();
    const counts: Record<string, number> = {};
    let currentModel = '';
    let currentRow = -1;
    try {
      await prisma.$transaction(
        async (tx) => {
          for (const model of deleteOrder) await (tx as any)[model].deleteMany();
          for (const model of EXPORT_MODELS) {
            currentModel = model;
            const rows = (data[model] ?? []) as Record<string, unknown>[];
            counts[model] = rows.length;
            for (let i = 0; i < rows.length; i += 1) {
              currentRow = i;
              const row = rows[i];
              const clean: Record<string, unknown> = {};
              for (const [k, v] of Object.entries(row)) {
                if (v !== undefined) clean[k] = v;
              }
              await (tx as any)[model].create({ data: clean });
            }
          }
        },
        { timeout: 120000, maxWait: 10000 },
      );
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // La transacción se deshace: la base queda como estaba.
      throw new HttpError(
        400,
        `La copia no es válida: fallo al restaurar «${currentModel}» (fila ${currentRow + 1}). No se ha cambiado ningún dato.`,
      );
    }
    await ensureDefaults(prisma);
    await generateNotifications(prisma);
    return { ok: true, restored: counts };
  });
}
