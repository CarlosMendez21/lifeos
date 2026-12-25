import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDaysISO, todayISO, zonedDateTimeToISO } from '@lifeos/shared';
import { runAutoBackup, shouldRunAutoBackup } from '../src/services/autoBackup';
import { api, closeTestApp, initTestApp, resetDb } from './helpers';

const TZ = 'Europe/Madrid';
const today = todayISO(TZ);

beforeAll(async () => {
  await initTestApp();
});
afterAll(async () => {
  await closeTestApp();
});
beforeEach(async () => {
  await resetDb();
});

async function createHabit(overrides: Record<string, unknown> = {}) {
  const res = await api('POST', '/api/habits', {
    name: 'Beber agua',
    category: 'health',
    icon: 'droplet',
    color: '#16B8A6',
    startDate: addDaysISO(today, -10),
    frequency: 'daily',
    goalType: 'binary',
    ...overrides,
  });
  return res;
}

describe('Núcleo', () => {
  it('expone salud, metadatos y valores por defecto sin datos ficticios', async () => {
    const health = await api('GET', '/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const meta = await api('GET', '/api/meta');
    expect(meta.body).toMatchObject({ name: 'LifeOS', demo: false, timezone: 'Europe/Madrid', currency: 'EUR' });

    const settings = await api('GET', '/api/settings');
    expect(settings.body).toMatchObject({ theme: 'teal', currency: 'EUR', weekStartsOn: 1, onboardingCompleted: false });

    const habits = await api('GET', '/api/habits');
    expect(habits.body.total).toBe(0);

    const dash = await api('GET', '/api/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.period).toBe('week');
    expect(dash.body.kpis.habits.active).toBe(0);
    expect(dash.body.indicators).toHaveLength(5);
    expect(dash.body.layout.widgets.length).toBeGreaterThanOrEqual(12);
    expect(dash.body.kpis.health.weekWorkoutGoal).toBe(4);
  });

  it('guarda perfil y preferencias y valida entradas', async () => {
    const profile = await api('PUT', '/api/profile', { name: '  Usuario  ', email: 'usuario@example.com' });
    expect(profile.status).toBe(200);
    expect(profile.body.name).toBe('Usuario');

    const badProfile = await api('PUT', '/api/profile', { name: '' });
    expect(badProfile.status).toBe(400);

    const upd = await api('PUT', '/api/settings', { theme: 'indigo', weeklyWorkoutGoal: 5, currency: 'USD' });
    expect(upd.status).toBe(200);
    expect(upd.body).toMatchObject({ theme: 'indigo', weeklyWorkoutGoal: 5, currency: 'USD' });

    const badTheme = await api('PUT', '/api/settings', { theme: 'neon' });
    expect(badTheme.status).toBe(400);
    const badTz = await api('PUT', '/api/settings', { timezone: 'Marte/Olimpo' });
    expect(badTz.status).toBe(400);

    const again = await api('GET', '/api/settings');
    expect(again.body.theme).toBe('indigo');
  });

  it('persiste la personalización del dashboard', async () => {
    const res = await api('PUT', '/api/dashboard/layout', {
      period: 'month',
      widgets: [
        { widgetKey: 'kpis', visible: false, order: 5, size: 'full' },
        { widgetKey: 'indicators', visible: true, order: 1, size: 'lg' },
      ],
    });
    expect(res.status).toBe(200);
    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.period).toBe('month');
    const kpis = dash.body.layout.widgets.find((w: any) => w.widgetKey === 'kpis');
    const indicators = dash.body.layout.widgets.find((w: any) => w.widgetKey === 'indicators');
    expect(kpis).toMatchObject({ visible: false, order: 5 });
    expect(indicators).toMatchObject({ visible: true, order: 1, size: 'lg' });
  });

  it('CRUD de notas rápidas', async () => {
    const created = await api('POST', '/api/notes', { text: 'Preparar temario del próximo módulo' });
    expect(created.status).toBe(201);
    const list = await api('GET', '/api/notes');
    expect(list.body.total).toBe(1);
    const updated = await api('PATCH', `/api/notes/${created.body.id}`, { pinned: true });
    expect(updated.body.pinned).toBe(true);
    const del = await api('DELETE', `/api/notes/${created.body.id}`);
    expect(del.status).toBe(200);
    expect((await api('GET', '/api/notes')).body.total).toBe(0);
  });
});

describe('Hábitos', () => {
  it('valida reglas de frecuencia y objetivo', async () => {
    const noDays = await createHabit({ frequency: 'specific_days' });
    expect(noDays.status).toBe(400);
    const noPerWeek = await createHabit({ frequency: 'times_per_week' });
    expect(noPerWeek.status).toBe(400);
    const noGoal = await createHabit({ goalType: 'numeric' });
    expect(noGoal.status).toBe(400);
    const badColor = await createHabit({ color: 'verde' });
    expect(badColor.status).toBe(400);
  });

  it('crea, registra, calcula rachas y elimina', async () => {
    const h = (await createHabit({ startDate: addDaysISO(today, -2), reminderTime: '00:00' })).body;
    expect(h.id).toBeTruthy();
    expect(h.reminders).toHaveLength(1);

    // Dos días completados, hoy pendiente: la racha actual es 2.
    await api('PUT', `/api/habits/${h.id}/entries`, { date: addDaysISO(today, -2), completed: true });
    await api('PUT', `/api/habits/${h.id}/entries`, { date: addDaysISO(today, -1), completed: true });

    let dash = await api('GET', '/api/habits/dashboard');
    expect(dash.body.habits).toHaveLength(1);
    expect(dash.body.habits[0].stats.currentStreak).toBe(2);
    expect(dash.body.habits[0].todayStats.todayCompleted).toBe(false);
    expect(dash.body.overallToday.pct).toBe(0);

    // Notificación de recordatorio pendiente (hora 00:00 ya pasó).
    const notif = await api('GET', '/api/notifications');
    expect(notif.body.items.some((n: any) => n.type === 'habit' && n.link === '/habitos')).toBe(true);

    const entry = await api('PUT', `/api/habits/${h.id}/entries`, { date: today, completed: true });
    expect(entry.body).toMatchObject({ date: today, completed: true, value: 1 });

    dash = await api('GET', '/api/habits/dashboard');
    expect(dash.body.habits[0].stats.currentStreak).toBe(3);
    expect(dash.body.habits[0].stats.bestStreak).toBe(3);
    expect(dash.body.overallToday.pct).toBe(100);
    expect(dash.body.heatmap.length).toBeGreaterThan(100);

    const tracker = await api('GET', `/api/habits/tracker?from=${addDaysISO(today, -6)}&to=${today}`);
    expect(tracker.body.habits).toHaveLength(1);
    expect(tracker.body.entries).toHaveLength(3);

    const detail = await api('GET', `/api/habits/${h.id}`);
    expect(detail.body.entries).toHaveLength(3);

    const del = await api('DELETE', `/api/habits/${h.id}`);
    expect(del.status).toBe(200);
    expect((await api('GET', `/api/habits/${h.id}`)).status).toBe(404);
    expect((await api('GET', '/api/habits')).body.total).toBe(0);
  });

  it('evalúa hábitos numéricos con mínimo y máximo', async () => {
    const h = (await createHabit({ goalType: 'numeric', minValue: 2, maxValue: 4, unit: 'L', icon: 'droplet' })).body;
    const low = await api('PUT', `/api/habits/${h.id}/entries`, { date: today, value: 1.5 });
    expect(low.body.completed).toBe(false);
    const ok = await api('PUT', `/api/habits/${h.id}/entries`, { date: today, value: 2.5 });
    expect(ok.body.completed).toBe(true);
    const high = await api('PUT', `/api/habits/${h.id}/entries`, { date: today, value: 5 });
    expect(high.body.completed).toBe(false);
  });

  it('respeta la frecuencia en días concretos y semanal', async () => {
    // 2026-12-07 es lunes; usamos fechas fijas para comprobar la programación.
    const h = (
      await createHabit({
        frequency: 'specific_days',
        daysOfWeek: [1, 3, 5],
        startDate: '2026-12-07',
      })
    ).body;
    expect(h.daysOfWeek).toBe('1,3,5');
    await api('PUT', `/api/habits/${h.id}/entries`, { date: '2026-12-07', completed: true });
    await api('PUT', `/api/habits/${h.id}/entries`, { date: '2026-12-09', completed: true });
    const dash = await api('GET', '/api/habits/dashboard?from=2026-12-07&to=2026-12-13');
    const row = dash.body.habits.find((x: any) => x.id === h.id);
    expect(row.stats.scheduledDays).toBe(3); // lunes, miércoles y viernes (hasta el domingo)
    expect(row.stats.completedCount).toBe(2);
    expect(row.stats.compliancePct).toBeCloseTo((2 / 3) * 100, 5);
    expect(row.stats.bestStreak).toBe(2); // lunes y miércoles consecutivos

    const weekly = (
      await createHabit({
        frequency: 'times_per_week',
        perWeek: 2,
        startDate: '2026-12-07',
      })
    ).body;
    await api('PUT', `/api/habits/${weekly.id}/entries`, { date: '2026-12-07', completed: true });
    await api('PUT', `/api/habits/${weekly.id}/entries`, { date: '2026-12-09', completed: true });
    const d2 = await api('GET', '/api/habits/dashboard?from=2026-12-07&to=2026-12-13');
    const wrow = d2.body.habits.find((x: any) => x.id === weekly.id);
    expect(wrow.stats.streakUnit).toBe('semanas');
    expect(wrow.stats.bestStreak).toBeGreaterThanOrEqual(1);
    expect(wrow.stats.compliancePct).toBe(100);
  });

  it('edita hábito, recordatorio y estado', async () => {
    const h = (await createHabit({ reminderTime: '08:00' })).body;
    const upd = await api('PATCH', `/api/habits/${h.id}`, { name: 'Leer 20 min', reminderTime: '21:30', status: 'paused' });
    expect(upd.status).toBe(200);
    expect(upd.body.name).toBe('Leer 20 min');
    expect(upd.body.reminders[0].time).toBe('21:30');
    const noReminder = await api('PATCH', `/api/habits/${h.id}`, { reminderTime: null, reminderEnabled: false });
    expect(noReminder.body.reminders).toHaveLength(0);
    expect((await api('PATCH', '/api/habits/no-existe', { name: 'x' })).status).toBe(404);
  });
});

describe('Salud', () => {
  it('biblioteca de ejercicios: crear, duplicado y eliminar', async () => {
    const list = await api('GET', '/api/exercises');
    expect(list.body.total).toBeGreaterThanOrEqual(10);
    const created = await api('POST', '/api/exercises', { name: 'Sentadilla búlgara', muscleGroup: 'legs' });
    expect(created.status).toBe(201);
    const dup = await api('POST', '/api/exercises', { name: 'Sentadilla búlgara', muscleGroup: 'legs' });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toContain('Ya existe un ejercicio llamado «Sentadilla búlgara»');
    const other = await api('POST', '/api/exercises', { name: 'Zancadas test', muscleGroup: 'legs' });
    const renamed = await api('PATCH', `/api/exercises/${other.body.id}`, { name: 'Sentadilla búlgara' });
    expect(renamed.status).toBe(409);
    expect(renamed.body.error).toContain('Ya existe un ejercicio llamado');
    const del = await api('DELETE', `/api/exercises/${created.body.id}`);
    expect(del.status).toBe(200);
  });

  it('bloquea el borrado de un ejercicio en uso con un mensaje claro', async () => {
    const ex = (await api('POST', '/api/exercises', { name: 'Ejercicio en uso', muscleGroup: 'legs' })).body;
    const workout = await api('POST', '/api/workouts', { date: today, type: 'strength', exercises: [{ exerciseId: ex.id, sets: [{ reps: 10, weight: 40 }] }] });
    expect(workout.status).toBe(201);
    const blocked = await api('DELETE', `/api/exercises/${ex.id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toContain('«Ejercicio en uso»');
    expect(blocked.body.error).toContain('está en uso en 1 entrenamiento');
    expect((await api('DELETE', `/api/workouts/${workout.body.id}`)).status).toBe(200);
    expect((await api('DELETE', `/api/exercises/${ex.id}`)).status).toBe(200);
  });

  it('registra entrenamientos, estadísticas y edición completa', async () => {
    const exercises = (await api('GET', '/api/exercises?q=Press banca')).body.items;
    const bench = exercises[0];
    expect(bench.name).toBe('Press banca');

    const bad = await api('POST', '/api/workouts', { date: today, type: 'strength', exercises: [{ exerciseId: bench.id, sets: [{ reps: -1, weight: 100 }] }] });
    expect(bad.status).toBe(400);

    const created = await api('POST', '/api/workouts', {
      date: today,
      type: 'strength',
      routineName: 'Torso A',
      durationMin: 60,
      rpe: 8,
      exercises: [
        { exerciseId: bench.id, sets: [{ reps: 5, weight: 100 }, { reps: 8, weight: 90 }] },
        { exerciseName: 'Plancha test', muscleGroup: 'core', sets: [{ reps: 10, weight: 20, completed: false }] },
      ],
    });
    expect(created.status).toBe(201);
    const session = created.body;
    expect(session.exercises).toHaveLength(2);
    expect(session.exercises[0].sets.map((s: any) => s.setNumber)).toEqual([1, 2]);
    const autoExercise = (await api('GET', '/api/exercises?q=Plancha test')).body.items[0];
    expect(autoExercise).toBeTruthy();

    const list = await api('GET', '/api/workouts?limit=10');
    expect(list.body.total).toBe(1);
    expect((await api('GET', '/api/workouts?q=Torso')).body.total).toBe(1);

    const stats = await api('GET', `/api/workouts/stats?from=${addDaysISO(today, -29)}&to=${today}`);
    expect(stats.body.summary.sessions).toBe(1);
    expect(stats.body.summary.totalVolume).toBe(5 * 100 + 8 * 90);
    expect(stats.body.summary.totalSets).toBe(2);
    expect(stats.body.summary.avgRpe).toBe(8);
    const benchStats = stats.body.exercises.find((e: any) => e.id === bench.id);
    expect(benchStats.prs.maxWeight).toBe(100);
    expect(benchStats.prs.bestE1RM).toBeCloseTo(100 * (1 + 5 / 30), 1);
    expect(benchStats.stagnation.evaluated).toBe(false);
    expect(stats.body.weeklyVolume).toHaveLength(8);

    const patched = await api('PATCH', `/api/workouts/${session.id}`, {
      date: today,
      type: 'strength',
      routineName: 'Torso A+',
      durationMin: 75,
      rpe: 9,
      exercises: [{ exerciseId: bench.id, sets: [{ reps: 3, weight: 110 }] }],
    });
    expect(patched.status).toBe(200);
    expect(patched.body.durationMin).toBe(75);
    expect(patched.body.exercises).toHaveLength(1);
    expect(patched.body.exercises[0].sets).toHaveLength(1);

    const del = await api('DELETE', `/api/workouts/${session.id}`);
    expect(del.status).toBe(200);
    expect((await api('GET', '/api/workouts')).body.total).toBe(0);
  });

  it('alimentación: alimentos y comidas con cálculo de macros', async () => {
    const food = (await api('POST', '/api/foods', { name: 'Arroz cocido', servingLabel: '100 g', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 })).body;
    expect(food.id).toBeTruthy();

    const badMeal = await api('POST', '/api/meals', { date: today, type: 'lunch', items: [] });
    expect(badMeal.status).toBe(400);

    const meal = await api('POST', '/api/meals', { date: today, type: 'lunch', items: [{ foodId: food.id, quantity: 2 }] });
    expect(meal.status).toBe(201);
    expect(meal.body.items[0]).toMatchObject({ foodName: 'Arroz cocido', quantity: 2, kcal: 260, protein: 5.4, carbs: 56, fat: 0.6 });

    const upd = await api('PATCH', `/api/meals/${meal.body.id}`, { date: today, type: 'lunch', items: [{ foodId: food.id, quantity: 1.5 }] });
    expect(upd.body.items[0].kcal).toBe(195);

    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.kpis.health.caloriesToday).toBe(195);
    expect(dash.body.kpis.health.caloriesLogged).toBe(true);

    const del = await api('DELETE', `/api/meals/${meal.body.id}`);
    expect(del.status).toBe(200);
    expect((await api('DELETE', `/api/foods/${food.id}`)).status).toBe(200);
  });

  it('seguimiento corporal y estado físico sin duplicar fechas', async () => {
    const m = await api('POST', '/api/body-measurements', { date: today, weightKg: 72.4, waistCm: 80, custom: [{ label: 'Gemelo', valueCm: 38 }] });
    expect(m.status).toBe(201);
    expect(m.body.custom[0].label).toBe('Gemelo');
    const dup = await api('POST', '/api/body-measurements', { date: today, weightKg: 70 });
    expect(dup.status).toBe(409);
    const upd = await api('PATCH', `/api/body-measurements/${m.body.id}`, { weightKg: 71.9 });
    expect(upd.body.weightKg).toBe(71.9);
    const invalid = await api('POST', '/api/body-measurements', { date: addDaysISO(today, -1), weightKg: 5 });
    expect(invalid.status).toBe(400);

    const c = await api('POST', '/api/checkins', { date: today, energy: 8, fatigue: 4, motivation: 7, perceivedRest: 6 });
    expect(c.status).toBe(201);
    expect((await api('POST', '/api/checkins', { date: today, energy: 5, fatigue: 5, motivation: 5, perceivedRest: 5 })).status).toBe(409);
    const updC = await api('PATCH', `/api/checkins/${c.body.id}`, { energy: 9 });
    expect(updC.body.energy).toBe(9);
    const badC = await api('POST', '/api/checkins', { date: addDaysISO(today, -1), energy: 11, fatigue: 5, motivation: 5, perceivedRest: 5 });
    expect(badC.status).toBe(400);
  });
});

describe('Estudios', () => {
  it('flujo académico completo: curso, asignatura, módulo, temas, tareas, examen y notas', async () => {
    const course = (await api('POST', '/api/courses', { name: 'Grado DAW', institution: 'Universidad' })).body;
    const subject = (await api('POST', '/api/subjects', { name: 'Programación', courseId: course.id, color: '#F2A65A' })).body;
    const mod = (await api('POST', '/api/study-modules', { name: 'Módulo 4', subjectId: subject.id, targetDate: addDaysISO(today, 20) })).body;
    expect(mod.subject.name).toBe('Programación');

    const t1 = (await api('POST', '/api/study-topics', { moduleId: mod.id, title: 'Tema 1' })).body;
    const t2 = (await api('POST', '/api/study-topics', { moduleId: mod.id, title: 'Tema 2' })).body;
    expect(t1.position).toBe(0);
    expect(t2.position).toBe(1);
    const doneTopic = await api('PATCH', `/api/study-topics/${t1.id}`, { completed: true });
    expect(doneTopic.body.completed).toBe(true);
    expect(doneTopic.body.completedAt).toBeTruthy();

    const modFull = await api('GET', `/api/study-modules/${mod.id}`);
    expect(modFull.body.topics).toHaveLength(2);
    expect(modFull.body.topics.filter((t: any) => t.completed)).toHaveLength(1);

    const task = (await api('POST', '/api/study-tasks', { title: 'Resolver ejercicios', subjectId: subject.id, moduleId: mod.id, dueDate: today, priority: 'high' })).body;
    expect(task.status).toBe('pending');
    const doneTask = await api('PATCH', `/api/study-tasks/${task.id}`, { status: 'done' });
    expect(doneTask.body.completedAt).toBeTruthy();
    const reopen = await api('PATCH', `/api/study-tasks/${task.id}`, { status: 'in_progress' });
    expect(reopen.body.completedAt).toBeNull();

    const badExam = await api('POST', '/api/exams', { name: 'Sin asignatura', date: today });
    expect(badExam.status).toBe(400);
    const exam = (await api('POST', '/api/exams', { name: 'Examen Módulo 4', subjectId: subject.id, moduleId: mod.id, date: addDaysISO(today, 2), startTime: '10:00', location: 'Aula 3', topics: 'Temas 1-2', reminderMinutes: 60 })).body;
    expect(exam.subject.name).toBe('Programación');

    const studySession = (await api('POST', '/api/study-sessions', { subjectId: subject.id, moduleId: mod.id, date: today, startTime: '18:00', durationMin: 90, topics: 'Tema 1' })).body;
    expect(studySession.durationMin).toBe(90);

    const grade = (await api('POST', '/api/grades', { name: 'Parcial 1', subjectId: subject.id, examId: exam.id, score: 8.5, maxScore: 10, weight: 2, date: today })).body;
    expect(grade.score).toBe(8.5);
    const badGrade = await api('POST', '/api/grades', { name: 'Mala', score: 12, maxScore: 10, date: today });
    expect(badGrade.status).toBe(400);

    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.kpis.studies.studiedTodayMin).toBe(90);
    expect(dash.body.kpis.studies.pendingTasks).toBe(1);
    expect(dash.body.kpis.studies.nextExam).toMatchObject({ name: 'Examen Módulo 4', daysLeft: 2 });
    expect(dash.body.kpis.studies.recentGrades[0].score).toBe(8.5);

    const cal = await api('GET', `/api/calendar?from=${today}&to=${addDaysISO(today, 10)}`);
    const sources = cal.body.items.map((i: any) => i.source);
    expect(sources).toContain('exam');
    expect(sources).toContain('study_session');
    expect(sources).toContain('study_task');
    const examItem = cal.body.items.find((i: any) => i.source === 'exam');
    expect(examItem.allDay).toBe(false);
    expect(examItem.start).toBe(zonedDateTimeToISO(addDaysISO(today, 2), '10:00', TZ));

    // Al eliminar la asignatura se eliminan en cascada sus módulos y exámenes, y las tareas quedan sin asignatura.
    expect((await api('DELETE', `/api/subjects/${subject.id}`)).status).toBe(200);
    expect((await api('GET', `/api/study-modules/${mod.id}`)).status).toBe(404);
    const taskAfter = await api('GET', `/api/study-tasks/${task.id}`);
    expect(taskAfter.body.subjectId).toBeNull();
  });
});

describe('Negocios', () => {
  it('proyectos y tareas con estados y Kanban', async () => {
    const bad = await api('POST', '/api/projects', { name: '' });
    expect(bad.status).toBe(400);
    const project = (await api('POST', '/api/projects', { name: 'Tienda online', targetDate: addDaysISO(today, 5), budgetCents: 500000 })).body;
    const t1 = (await api('POST', '/api/project-tasks', { projectId: project.id, title: 'Diseñar landing', priority: 'high' })).body;
    const t2 = (await api('POST', '/api/project-tasks', { projectId: project.id, title: 'Configurar pagos' })).body;
    expect(t1.position).toBe(0);
    expect(t2.position).toBe(1);
    const done = await api('PATCH', `/api/project-tasks/${t1.id}`, { status: 'done' });
    expect(done.body.completedAt).toBeTruthy();
    const moved = await api('PATCH', `/api/project-tasks/${t2.id}`, { status: 'in_progress' });
    expect(moved.body.status).toBe('in_progress');

    const full = await api('GET', `/api/projects/${project.id}`);
    expect(full.body.tasks).toHaveLength(2);
    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.kpis.business.activeProjects).toBe(1);
    expect(dash.body.kpis.business.pendingTasks).toBe(1);
    expect(dash.body.kpis.business.projectsOverview[0].progressPct).toBe(50);
    expect(dash.body.kpis.business.upcomingDeadlines[0].name).toBe('Tienda online');
  });

  it('finanzas: categorías, movimientos, presupuestos y alertas', async () => {
    const cats = (await api('GET', '/api/financial-categories')).body.items;
    const expenseCat = cats.find((c: any) => c.name === 'Material y equipo');
    const incomeCat = cats.find((c: any) => c.name === 'Ingresos por proyectos');

    const mismatch = await api('POST', '/api/financial-transactions', { type: 'expense', categoryId: incomeCat.id, amountCents: 1000, date: today });
    expect(mismatch.status).toBe(400);
    const invalid = await api('POST', '/api/financial-transactions', { type: 'expense', amountCents: -5, date: today });
    expect(invalid.status).toBe(400);

    const exp = await api('POST', '/api/financial-transactions', { type: 'expense', categoryId: expenseCat.id, amountCents: 25000, date: today, method: 'card', notes: 'Monitor' });
    expect(exp.status).toBe(201);
    const inc = await api('POST', '/api/financial-transactions', { type: 'income', categoryId: incomeCat.id, amountCents: 100000, date: today, notes: 'Factura 1' });
    expect(inc.status).toBe(201);

    const month = today.slice(0, 7);
    const noTarget = await api('POST', '/api/budgets', { month, amountCents: 10000 });
    expect(noTarget.status).toBe(400);
    const budget = await api('POST', '/api/budgets', { categoryId: expenseCat.id, month, amountCents: 10000 });
    expect(budget.status).toBe(201);

    const notif = await api('GET', '/api/notifications');
    const budgetNotif = notif.body.items.find((n: any) => n.type === 'budget');
    expect(budgetNotif).toBeTruthy();
    expect(budgetNotif.priority).toBe('high');

    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.kpis.business.incomeMonthCents).toBe(100000);
    expect(dash.body.kpis.business.expenseMonthCents).toBe(25000);
    expect(dash.body.kpis.business.balanceMonthCents).toBe(75000);

    // Eliminar la categoría deja el movimiento sin categoría (SetNull).
    await api('DELETE', `/api/financial-categories/${expenseCat.id}`);
    const txns = (await api('GET', '/api/financial-transactions')).body.items;
    expect(txns.length).toBe(2);
    expect(txns.find((t: any) => t.id === exp.body.id).categoryId).toBeNull();
    // El presupuesto se elimina en cascada con la categoría.
    expect((await api('GET', '/api/budgets')).body.total).toBe(0);
  });

  it('inversiones: operaciones, valoración manual y cartera', async () => {
    const asset = (await api('POST', '/api/investment-assets', { name: 'MSCI World', symbol: 'IWDA', category: 'etf', currency: 'EUR' })).body;
    const bad = await api('POST', '/api/investment-transactions', { assetId: asset.id, date: today, type: 'buy', quantity: 0, unitPriceCents: 1000, commissionsCents: 0 });
    expect(bad.status).toBe(400);
    const buy = await api('POST', '/api/investment-transactions', { assetId: asset.id, date: addDaysISO(today, -10), type: 'buy', quantity: 10, unitPriceCents: 10000, commissionsCents: 500 });
    expect(buy.status).toBe(201);

    let portfolio = await api('GET', '/api/investments/portfolio');
    expect(portfolio.body.assets[0].position).toMatchObject({ quantity: 10, costBasisCents: 100500, hasValuation: false, marketValueCents: null });

    const val = await api('POST', '/api/investment-valuations', { assetId: asset.id, date: today, unitPriceCents: 12000 });
    expect(val.status).toBe(201);
    portfolio = await api('GET', '/api/investments/portfolio');
    expect(portfolio.body.assets[0].position).toMatchObject({ quantity: 10, marketValueCents: 120000, unrealizedPnlCents: 19500, hasValuation: true });
    expect(portfolio.body.summary.costBasisCents).toBe(100500);
    expect(portfolio.body.summary.unvaluedAssets).toBe(0);

    const sell = await api('POST', '/api/investment-transactions', { assetId: asset.id, date: today, type: 'sell', quantity: 4, unitPriceCents: 13000, commissionsCents: 0 });
    expect(sell.status).toBe(201);
    portfolio = await api('GET', '/api/investments/portfolio');
    const pos = portfolio.body.assets[0].position;
    expect(pos.quantity).toBe(6);
    expect(pos.realizedPnlCents).toBeGreaterThan(0);
    expect(pos.marketValueCents).toBe(72000);
  });
});

describe('Calendario global', () => {
  it('crea, edita, elimina eventos y agrega elementos de otros módulos', async () => {
    const bad = await api('POST', '/api/calendar/events', { title: 'Sin hora', startAt: today, allDay: false });
    expect(bad.status).toBe(400);

    const allDay = await api('POST', '/api/calendar/events', { title: 'Reunión del proyecto', startAt: today, allDay: true, type: 'event', reminderMinutes: 0 });
    expect(allDay.status).toBe(201);
    const startIso = zonedDateTimeToISO(today, '16:00', TZ);
    const timed = await api('POST', '/api/calendar/events', { title: 'Cena', startAt: startIso, allDay: false, type: 'personal' });
    expect(timed.status).toBe(201);
    expect(timed.body.startAt).toBe(startIso);

    await api('PUT', '/api/settings', { eventLeadMinutes: 60 });
    const cal = await api('GET', `/api/calendar?from=${addDaysISO(today, -1)}&to=${addDaysISO(today, 10)}`);
    const eventItems = cal.body.items.filter((i: any) => i.source === 'event');
    expect(eventItems).toHaveLength(2);
    expect(eventItems.find((i: any) => i.title === 'Reunión del proyecto').allDay).toBe(true);
    expect(eventItems.find((i: any) => i.title === 'Cena').allDay).toBe(false);

    const patched = await api('PATCH', `/api/calendar/events/${timed.body.id}`, { title: 'Cena con equipo' });
    expect(patched.body.title).toBe('Cena con equipo');

    const del = await api('DELETE', `/api/calendar/events/${allDay.body.id}`);
    expect(del.status).toBe(200);
    const cal2 = await api('GET', `/api/calendar?from=${today}&to=${today}`);
    expect(cal2.body.items.filter((i: any) => i.source === 'event')).toHaveLength(1);
  });
});

describe('Notificaciones, búsqueda y copias de seguridad', () => {
  it('genera alertas de examen, las marca leídas y las descarta', async () => {
    const subject = (await api('POST', '/api/subjects', { name: 'Cálculo' })).body;
    await api('POST', '/api/exams', { name: 'Examen de Cálculo', subjectId: subject.id, date: addDaysISO(today, 1), startTime: '09:00' });

    const list = await api('GET', '/api/notifications');
    const examNotif = list.body.items.find((n: any) => n.type === 'exam');
    expect(examNotif).toBeTruthy();
    expect(examNotif.link).toBe('/estudios/examenes');
    expect(list.body.unreadCount).toBeGreaterThanOrEqual(1);

    const read = await api('PATCH', `/api/notifications/${examNotif.id}`, { read: true });
    expect(read.body.readAt).toBeTruthy();
    const afterRead = await api('GET', '/api/notifications');
    expect(afterRead.body.unreadCount).toBe(0);
    expect(afterRead.body.items.some((n: any) => n.id === examNotif.id)).toBe(true);

    const dismissed = await api('PATCH', `/api/notifications/${examNotif.id}`, { dismissed: true });
    expect(dismissed.body.dismissedAt).toBeTruthy();
    const afterDismiss = await api('GET', '/api/notifications');
    expect(afterDismiss.body.items.some((n: any) => n.id === examNotif.id)).toBe(false);
    const all = await api('GET', '/api/notifications?status=all');
    expect(all.body.items.some((n: any) => n.id === examNotif.id)).toBe(true);

    // El generador es idempotente: no duplica el aviso.
    await api('POST', '/api/notifications/generate');
    const count = (await api('GET', '/api/notifications?status=all')).body.items.filter((n: any) => n.type === 'exam').length;
    expect(count).toBe(1);

    const cleared = await api('POST', '/api/notifications/clear', { scope: 'dismissed' });
    expect(cleared.body.count).toBe(1);
  });

  it('busca en todos los módulos y agrupa los resultados', async () => {
    await createHabit({ name: 'Leer antes de dormir', icon: 'book-open' });
    const project = (await api('POST', '/api/projects', { name: 'Leer más rápido' })).body;
    const short = await api('GET', '/api/search?q=L');
    expect(short.body.groups).toEqual([]);

    const res = await api('GET', '/api/search?q=Leer');
    expect(res.status).toBe(200);
    const categories = res.body.groups.map((g: any) => g.category);
    expect(categories).toContain('Hábitos');
    expect(categories).toContain('Proyectos');
    const proj = res.body.groups.find((g: any) => g.category === 'Proyectos').items[0];
    expect(proj.link).toBe(`/negocios/proyectos/${project.id}`);

    const press = await api('GET', '/api/search?q=Press');
    expect(press.body.groups.some((g: any) => g.category === 'Ejercicios' && g.items.some((i: any) => i.title === 'Press banca'))).toBe(true);
  });

  it('exporta JSON, CSV y SQLite, y restaura una copia', async () => {
    const h = (await api('POST', '/api/habits', { name: 'Meditar', category: 'mind', icon: 'brain', color: '#16B8A6', startDate: today, frequency: 'daily', goalType: 'binary' })).body;
    await api('PUT', `/api/habits/${h.id}/entries`, { date: today, completed: true });
    await api('POST', '/api/notes', { text: 'Nota de respaldo' });
    await api('POST', '/api/financial-transactions', { type: 'expense', amountCents: 1250, date: today, notes: 'Café' });

    const exported = await api('GET', '/api/backup/export');
    expect(exported.status).toBe(200);
    expect(exported.body.meta).toMatchObject({ app: 'LifeOS', formatVersion: 1 });
    expect(exported.body.data.habit).toHaveLength(1);
    expect(exported.body.data.habitEntry).toHaveLength(1);
    expect(exported.body.data.quickNote).toHaveLength(1);
    expect(exported.body.data.financialTransaction).toHaveLength(1);

    const csv = await api('GET', '/api/backup/export.csv?entity=habits');
    expect(csv.status).toBe(200);
    expect(String(csv.headers['content-type'])).toContain('text/csv');
    expect(csv.raw).toContain('Meditar');
    expect(csv.raw).toContain('Sí');
    expect((await api('GET', '/api/backup/export.csv?entity=inventada')).status).toBe(404);

    const sqlite = await api('GET', '/api/backup/sqlite');
    expect(sqlite.status).toBe(200);
    expect(String(sqlite.headers['content-type'])).toContain('sqlite');

    // Cambiamos los datos y restauramos la copia anterior.
    await api('POST', '/api/habits', { name: 'Temporal', category: 'other', icon: 'check', color: '#FFFFFF', startDate: today, frequency: 'daily', goalType: 'binary' });
    await api('POST', '/api/notes', { text: 'Nota posterior' });
    const restore = await api('POST', '/api/backup/restore', { confirm: true, data: exported.body.data });
    expect(restore.status).toBe(200);
    expect(restore.body.restored.habit).toBe(1);

    const habits = await api('GET', '/api/habits');
    expect(habits.body.total).toBe(1);
    expect(habits.body.items[0].name).toBe('Meditar');
    const notes = await api('GET', '/api/notes');
    expect(notes.body.items.map((n: any) => n.text)).toEqual(['Nota de respaldo']);
    const entry = (await api('GET', `/api/habits/${h.id}`)).body.entries[0];
    expect(entry).toMatchObject({ date: today, completed: true });
    // Los valores por defecto siguen existiendo tras restaurar.
    expect((await api('GET', '/api/financial-categories')).body.total).toBeGreaterThanOrEqual(12);
    expect((await api('GET', '/api/exercises')).body.total).toBeGreaterThanOrEqual(10);

    const invalid = await api('POST', '/api/backup/restore', { confirm: true, data: { foo: [] } });
    expect(invalid.status).toBe(400);
    const noConfirm = await api('POST', '/api/backup/restore', { data: exported.body.data });
    expect(noConfirm.status).toBe(400);
  });
});

describe('Regresiones', () => {
  function monthDate(monthsAgo: number): string {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 15)).toISOString().slice(0, 10);
  }

  it('el dashboard compara los ingresos y gastos solo con el mes anterior', async () => {
    const cats = (await api('GET', '/api/financial-categories')).body.items;
    const incomeCat = cats.find((c: any) => c.name === 'Ingresos por proyectos');
    const expenseCat = cats.find((c: any) => c.kind === 'expense' && c.name !== 'Otros gastos');
    await api('POST', '/api/financial-transactions', { type: 'income', categoryId: incomeCat.id, amountCents: 100000, date: monthDate(1) });
    await api('POST', '/api/financial-transactions', { type: 'income', categoryId: incomeCat.id, amountCents: 500000, date: monthDate(2) });
    await api('POST', '/api/financial-transactions', { type: 'expense', categoryId: expenseCat.id, amountCents: 20000, date: monthDate(1) });
    await api('POST', '/api/financial-transactions', { type: 'expense', categoryId: expenseCat.id, amountCents: 70000, date: monthDate(3) });

    const dash = await api('GET', '/api/dashboard');
    expect(dash.body.kpis.business.prevIncomeCents).toBe(100000);
    expect(dash.body.kpis.business.prevExpenseCents).toBe(20000);
    expect(dash.body.kpis.business.incomeMonthCents).toBe(0);
  });

  it('conserva la fecha de completado de un tema si no cambia el estado', async () => {
    const subject = (await api('POST', '/api/subjects', { name: 'Historia' })).body;
    const mod = (await api('POST', '/api/study-modules', { name: 'Tema 1', subjectId: subject.id })).body;
    const topic = (await api('POST', '/api/study-topics', { moduleId: mod.id, title: 'Introducción' })).body;
    expect(topic.completed).toBe(false);
    expect(topic.completedAt).toBeNull();

    const done = await api('PATCH', `/api/study-topics/${topic.id}`, { completed: true });
    expect(done.body.completed).toBe(true);
    expect(done.body.completedAt).toBeTruthy();
    const completedAt = done.body.completedAt;

    // Editar el título y volver a enviar completed=true no debe mover la fecha.
    const same = await api('PATCH', `/api/study-topics/${topic.id}`, { title: 'Introducción general', completed: true });
    expect(same.body.title).toBe('Introducción general');
    expect(same.body.completedAt).toBe(completedAt);

    const undone = await api('PATCH', `/api/study-topics/${topic.id}`, { completed: false });
    expect(undone.body.completed).toBe(false);
    expect(undone.body.completedAt).toBeNull();
  });

  it('rechaza eventos del calendario con el fin anterior al inicio', async () => {
    const badAllDay = await api('POST', '/api/calendar/events', { title: 'Viaje', startAt: today, endAt: addDaysISO(today, -1), allDay: true });
    expect(badAllDay.status).toBe(400);

    const startIso = zonedDateTimeToISO(today, '12:00', TZ);
    const endIso = zonedDateTimeToISO(today, '11:00', TZ);
    const badTimed = await api('POST', '/api/calendar/events', { title: 'Reunión', startAt: startIso, endAt: endIso, allDay: false });
    expect(badTimed.status).toBe(400);

    const ok = await api('POST', '/api/calendar/events', { title: 'Comida', startAt: startIso, endAt: zonedDateTimeToISO(today, '13:00', TZ), allDay: false });
    expect(ok.status).toBe(201);
    const badPatch = await api('PATCH', `/api/calendar/events/${ok.body.id}`, { endAt: zonedDateTimeToISO(today, '10:00', TZ) });
    expect(badPatch.status).toBe(400);
  });

  it('rechaza una copia con datos inválidos y no pierde los datos actuales', async () => {
    await api('POST', '/api/notes', { text: 'Nota actual' });
    const exported = await api('GET', '/api/backup/export');

    const badData = JSON.parse(JSON.stringify(exported.body.data));
    // Entrada de hábito que apunta a un hábito que no existe en la copia.
    badData.habitEntry = [{ id: 'entrada-rota', habitId: 'no-existe', date: today, completed: true }];
    const invalidRow = await api('POST', '/api/backup/restore', { confirm: true, data: badData });
    expect(invalidRow.status).toBe(400);
    expect(invalidRow.body.error).toContain('No se ha cambiado ningún dato');
    const notes = await api('GET', '/api/notes');
    expect(notes.body.items.map((n: any) => n.text)).toEqual(['Nota actual']);

    const wrongApp = await api('POST', '/api/backup/restore', { confirm: true, meta: { app: 'OtraApp' }, data: exported.body.data });
    expect(wrongApp.status).toBe(400);

    const notAnObject = JSON.parse(JSON.stringify(exported.body.data));
    notAnObject.quickNote = ['texto suelto'];
    expect((await api('POST', '/api/backup/restore', { confirm: true, data: notAnObject })).status).toBe(400);
  });
});

describe('Copias de seguridad automáticas', () => {
  it('crea como máximo una copia cada 20 horas y borra las antiguas', async () => {
    expect(shouldRunAutoBackup(null, 0)).toBe(true);
    expect(shouldRunAutoBackup(0, 19 * 3600_000)).toBe(false);
    expect(shouldRunAutoBackup(0, 21 * 3600_000)).toBe(true);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-auto-'));
    try {
      const dbFile = path.join(dir, 'lifeos.db');
      fs.writeFileSync(dbFile, 'datos de prueba');
      const backups = path.join(dir, 'backups');
      const fakePrisma = { $queryRawUnsafe: async () => [] } as any;
      const t0 = Date.now();

      const first = await runAutoBackup(fakePrisma, dbFile, backups, t0);
      expect(first).toBeTruthy();
      expect(path.basename(first!)).toMatch(/^lifeos-auto-\d{8}-\d{6}\.db$/);
      expect(fs.readFileSync(first!, 'utf8')).toBe('datos de prueba');

      // Segunda pasada 10 minutos después: no crea otra copia.
      expect(await runAutoBackup(fakePrisma, dbFile, backups, t0 + 10 * 60_000)).toBeNull();

      // Pasadas 21 horas sí crea una nueva.
      const second = await runAutoBackup(fakePrisma, dbFile, backups, t0 + 21 * 3600_000);
      expect(second).toBeTruthy();
      expect(fs.readdirSync(backups).filter((n) => n.endsWith('.db'))).toHaveLength(2);

      // Con más de 14 copias se conservan solo las más recientes.
      for (let i = 2; i < 18; i += 1) {
        await runAutoBackup(fakePrisma, dbFile, backups, t0 + i * 22 * 3600_000);
      }
      expect(fs.readdirSync(backups).filter((n) => n.endsWith('.db')).length).toBeLessThanOrEqual(14);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
