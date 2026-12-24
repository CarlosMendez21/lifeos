/**
 * Seed de DEMOSTRACIÓN de LifeOS.
 * Solo se ejecuta contra una base de datos cuyo nombre contenga "demo" (data/lifeos-demo.db).
 * Todos los datos son ficticios y las fechas se generan relativas al día de hoy.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { DASHBOARD_WIDGETS, addDaysISO, addMonthsToKey, dayOfWeekISO, monthKey, monthRange, todayISO, zonedDateTimeToISO } from '@lifeos/shared';

const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.DATABASE_URL) {
  const envFile = path.resolve(here, '../.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
}
const url = process.env.DATABASE_URL ?? '';
if (!/demo/i.test(url)) {
  console.error('[seed] Rechazado: el seed de demostración solo puede ejecutarse sobre una base de datos con "demo" en el nombre (p. ej. data/lifeos-demo.db).');
  process.exit(1);
}

const prisma = new PrismaClient({ datasources: { db: { url } } });

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261224);
const between = (min: number, max: number): number => Math.round(min + rnd() * (max - min));
const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];

const TZ = 'Europe/Madrid';
const today = todayISO(TZ);
const day = (offset: number): string => addDaysISO(today, offset);
const curMonth = monthKey(today);
const prevKey = addMonthsToKey(curMonth, -1);
const prevRange = monthRange(prevKey);
const dom = Number(today.slice(8, 10));
/** Fecha reciente dentro del mes actual (nunca anterior al día 1). */
const curDay = (back: number): string => day(-Math.min(back, dom - 1));

const DELETE_ORDER = [
  'exerciseSet', 'workoutExercise', 'workoutSession', 'workoutRoutine',
  'mealItem', 'meal', 'food',
  'bodyMeasurement', 'physicalCheckIn',
  'grade', 'exam', 'studySession', 'studyTask', 'studyTopic', 'studyModule', 'subject', 'course',
  'projectTask', 'budget', 'financialTransaction', 'financialCategory',
  'investmentValuation', 'investmentTransaction', 'investmentAsset', 'businessProject',
  'habitEntry', 'habitReminder', 'habit',
  'calendarEvent', 'notification', 'quickNote',
  'widgetConfiguration', 'dashboardLayout', 'userProfile', 'appSettings', 'exercise',
] as const;

async function main(): Promise<void> {
  console.log('[seed] Borrando datos anteriores de la base DEMO…');
  for (const key of DELETE_ORDER) {
    await (prisma as any)[key].deleteMany();
  }

  /* ───────── Núcleo ───────── */
  await prisma.userProfile.create({
    data: { id: 'default', name: 'Lucía', email: null, bio: 'Estudiante de ingeniería y emprendedora. Datos de demostración.', avatarColor: '#16B8A6' },
  });
  await prisma.appSettings.create({
    data: {
      id: 'default',
      onboardingCompleted: true,
      theme: 'teal',
      timezone: TZ,
      currency: 'EUR',
      locale: 'es-ES',
      weightUnit: 'kg',
      measurementUnit: 'cm',
      weeklyWorkoutGoal: 4,
      weeklyStudyGoalMin: 600,
      notificationsEnabled: true,
      notifyExams: true,
      notifyTasks: true,
      notifyProjects: true,
      notifyEvents: true,
      notifyHabits: false,
      notifyBudgets: true,
      examLeadDays: 7,
      taskLeadDays: 2,
      projectLeadDays: 7,
      eventLeadMinutes: 60,
      browserNotifications: false,
    },
  });
  await prisma.dashboardLayout.create({ data: { id: 'default', name: 'Principal', period: 'week' } });
  for (let i = 0; i < DASHBOARD_WIDGETS.length; i += 1) {
    const def = DASHBOARD_WIDGETS[i];
    await prisma.widgetConfiguration.create({
      data: { layoutId: 'default', widgetKey: def.key, visible: true, order: i, size: def.key === 'kpis' ? 'full' : def.defaultSize },
    });
  }

  /* ───────── Ejercicios ───────── */
  const starterExercises: { name: string; muscleGroup: string }[] = [
    { name: 'Press banca', muscleGroup: 'chest' },
    { name: 'Press inclinado con mancuernas', muscleGroup: 'chest' },
    { name: 'Sentadilla trasera', muscleGroup: 'legs' },
    { name: 'Prensa de piernas', muscleGroup: 'legs' },
    { name: 'Peso muerto rumano', muscleGroup: 'legs' },
    { name: 'Zancadas', muscleGroup: 'legs' },
    { name: 'Dominadas', muscleGroup: 'back' },
    { name: 'Remo con barra', muscleGroup: 'back' },
    { name: 'Jalón al pecho', muscleGroup: 'back' },
    { name: 'Press militar', muscleGroup: 'shoulders' },
    { name: 'Elevaciones laterales', muscleGroup: 'shoulders' },
    { name: 'Curl de bíceps', muscleGroup: 'arms' },
    { name: 'Extensión de tríceps', muscleGroup: 'arms' },
    { name: 'Plancha abdominal', muscleGroup: 'core' },
    { name: 'Hip thrust', muscleGroup: 'glutes' },
    { name: 'Carrera continua', muscleGroup: 'cardio' },
  ];
  const exId: Record<string, string> = {};
  for (const e of starterExercises) {
    const row = await prisma.exercise.create({ data: { ...e, unit: 'kg', isCustom: false } });
    exId[e.name] = row.id;
  }

  /* ───────── Entrenamientos ───────── */
  const routineDefs: { name: string; exercises: [string, number, number, number][] }[] = [
    {
      name: 'Torso A — Empuje',
      exercises: [
        ['Press banca', 4, 8, 52],
        ['Press inclinado con mancuernas', 3, 10, 20],
        ['Press militar', 3, 8, 32],
        ['Extensión de tríceps', 3, 12, 22],
      ],
    },
    {
      name: 'Pierna B — Fuerza',
      exercises: [
        ['Sentadilla trasera', 4, 6, 70],
        ['Peso muerto rumano', 3, 8, 65],
        ['Prensa de piernas', 3, 10, 120],
        ['Hip thrust', 3, 10, 60],
      ],
    },
    {
      name: 'Torso C — Tirón',
      exercises: [
        ['Dominadas', 4, 8, 0],
        ['Remo con barra', 4, 8, 45],
        ['Jalón al pecho', 3, 10, 42],
        ['Curl de bíceps', 3, 12, 12],
      ],
    },
  ];
  for (const r of routineDefs) {
    await prisma.workoutRoutine.create({ data: { name: r.name, description: 'Rutina de demostración', notes: null } });
  }

  const workoutDates = new Set<string>();
  let workoutCount = 0;
  for (let i = 0; i < 14; i += 1) {
    let daysAgo = i * 3 + 2 + (i % 2);
    while (workoutDates.has(day(-daysAgo))) daysAgo += 1;
    const date = day(-daysAgo);
    workoutDates.add(date);
    const routine = routineDefs[i % routineDefs.length];
    const progression = 1 + 0.06 * ((13 - i) / 13);
    const exercises = routine.exercises.map(([name, setsCount, reps, base], idx) => ({
      exerciseId: exId[name],
      position: idx,
      notes: null as string | null,
      sets: {
        create: Array.from({ length: setsCount }, (_, s) => ({
          setNumber: s + 1,
          reps: reps - (s > 1 ? between(0, 1) : 0),
          weight: base === 0 ? 0 : Math.round(base * progression * 2) / 2,
          restSec: 90,
          rpe: base === 0 ? null : 7.5 + (s === setsCount - 1 ? 0.5 : 0),
          completed: true,
        })),
      },
    }));
    await prisma.workoutSession.create({
      data: {
        date,
        startTime: pick(['07:30', '18:00', '19:15']),
        durationMin: between(50, 72),
        type: 'strength',
        routineName: routine.name,
        rpe: between(7, 9),
        notes: i === 0 ? 'Buenas sensaciones, subida ligera de peso.' : null,
        sensations: i % 4 === 0 ? 'Energía alta' : i % 4 === 2 ? 'Algo de fatiga' : null,
        exercises: { create: exercises },
      },
    });
    workoutCount += 1;
  }
  // Un par de sesiones de cardio sueltas
  for (const offset of [4, 9]) {
    let d = offset;
    while (workoutDates.has(day(-d))) d += 1;
    workoutDates.add(day(-d));
    await prisma.workoutSession.create({ data: { date: day(-d), durationMin: 30, type: 'cardio', routineName: 'Carrera suave', rpe: 5, notes: 'Rodaje tranquilo de demostración.' } });
    workoutCount += 1;
  }

  /* ───────── Alimentación ───────── */
  const foodDefs = [
    { name: 'Avena en copos', servingLabel: '100 g', kcal: 380, protein: 13, carbs: 60, fat: 7 },
    { name: 'Plátano', servingLabel: '1 unidad (120 g)', kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 },
    { name: 'Yogur griego natural', servingLabel: '1 vaso (125 g)', kcal: 120, protein: 10, carbs: 5, fat: 7 },
    { name: 'Pechuga de pollo a la plancha', servingLabel: '100 g', kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
    { name: 'Arroz blanco cocido', servingLabel: '100 g', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
    { name: 'Salmón al horno', servingLabel: '100 g', kcal: 208, protein: 20, carbs: 0, fat: 13 },
    { name: 'Pan integral', servingLabel: '1 rebanada (40 g)', kcal: 98, protein: 4, carbs: 17, fat: 1.3 },
    { name: 'Huevos revueltos', servingLabel: '100 g', kcal: 150, protein: 10, carbs: 1.6, fat: 11 },
  ];
  const foodId: Record<string, string> = {};
  const foodBy: Record<string, (typeof foodDefs)[number]> = {};
  for (const f of foodDefs) {
    const row = await prisma.food.create({ data: { ...f, isCustom: true } });
    foodId[f.name] = row.id;
    foodBy[f.name] = f;
  }
  const mkItems = (list: [string, number][]) =>
    list.map(([name, qty]) => {
      const f = foodBy[name];
      return {
        foodId: foodId[name],
        foodName: name,
        quantity: qty,
        kcal: Math.round(f.kcal * qty),
        protein: Math.round(f.protein * qty * 10) / 10,
        carbs: Math.round(f.carbs * qty * 10) / 10,
        fat: Math.round(f.fat * qty * 10) / 10,
      };
    });
  for (let d = 0; d < 12; d += 1) {
    const date = day(-d);
    await prisma.meal.create({
      data: { date, type: 'breakfast', items: { create: mkItems([['Avena en copos', 0.8], ['Plátano', 1], ['Yogur griego natural', 1]]) } },
    });
    await prisma.meal.create({
      data: { date, type: 'lunch', items: { create: mkItems([['Pechuga de pollo a la plancha', 1.5], ['Arroz blanco cocido', 1.5]]) } },
    });
    const dinner: [string, number][] = d % 3 === 1 ? [['Huevos revueltos', 1.5], ['Pan integral', 0.6]] : [['Salmón al horno', 1.2], ['Pan integral', 0.5]];
    await prisma.meal.create({ data: { date, type: 'dinner', items: { create: mkItems(dinner) } } });
    if (d % 2 === 0) await prisma.meal.create({ data: { date, type: 'snack', items: { create: mkItems([['Plátano', 1]]) } } });
  }

  /* ───────── Medidas corporales y check-ins ───────── */
  for (let i = 0; i < 9; i += 1) {
    await prisma.bodyMeasurement.create({
      data: {
        date: day(-7 * i),
        weightKg: Math.round((72.4 - i * 0.17 + (rnd() - 0.5) * 0.4) * 10) / 10,
        waistCm: Math.round((84 - i * 0.35) * 10) / 10,
        chestCm: 98,
        armCm: 33.5,
        hipCm: 96,
        notes: i === 0 ? 'Medición de demostración.' : null,
      },
    });
  }
  for (let d = 0; d < 14; d += 1) {
    await prisma.physicalCheckIn.create({
      data: {
        date: day(-d),
        energy: d === 0 ? 8 : between(5, 8),
        fatigue: between(3, 6),
        motivation: d === 0 ? 8 : between(6, 9),
        perceivedRest: between(5, 8),
        sensations: d % 5 === 0 ? 'Buen descanso' : d % 5 === 3 ? 'Cansancio acumulado' : null,
        notes: null,
      },
    });
  }

  /* ───────── Estudios ───────── */
  const course = await prisma.course.create({
    data: { name: 'Grado en Ingeniería Informática', description: 'Datos de demostración', institution: 'Universidad de ejemplo', startDate: day(-120), endDate: day(150), status: 'active' },
  });
  const s1 = await prisma.subject.create({ data: { courseId: course.id, name: 'Algoritmos y Estructuras de Datos', color: '#16B8A6', description: 'Complejidad, estructuras lineales, árboles y grafos.', status: 'active' } });
  const s2 = await prisma.subject.create({ data: { courseId: course.id, name: 'Bases de Datos', color: '#38BDF8', description: 'Modelo relacional, SQL, normalización y transacciones.', status: 'active' } });
  const s3 = await prisma.subject.create({ data: { courseId: course.id, name: 'Cálculo II', color: '#F2A65A', description: 'Integrales, sucesiones y series.', status: 'active' } });

  async function makeModule(subjectId: string, name: string, status: string, startDate: string, targetDate: string, topics: [string, boolean, string | null][], notes: string | null = null): Promise<string> {
    const mod = await prisma.studyModule.create({ data: { subjectId, name, status, startDate, targetDate, notes } });
    for (let i = 0; i < topics.length; i += 1) {
      const [title, completed, completedAt] = topics[i];
      await prisma.studyTopic.create({ data: { moduleId: mod.id, title, position: i, completed, completedAt } });
    }
    return mod.id;
  }
  const m1 = await makeModule(s1.id, 'Complejidad y recursión', 'completed', day(-70), day(-35), [
    ['Notación asintótica O, Ω y Θ', true, day(-64)],
    ['Análisis de algoritmos recursivos', true, day(-58)],
    ['Recursión y divide y vencerás', true, day(-50)],
    ['Ejercicios de examen resueltos', true, day(-44)],
  ]);
  const m2 = await makeModule(s1.id, 'Estructuras lineales', 'active', day(-32), day(4), [
    ['Listas enlazadas', true, day(-24)],
    ['Pilas y colas', true, day(-14)],
    ['Deque y aplicaciones', false, null],
    ['Ejercicios de laboratorio', false, null],
  ], 'Módulo en curso: examen parcial en unos días.');
  const m3 = await makeModule(s1.id, 'Árboles y grafos', 'planned', day(5), day(40), [
    ['Árboles binarios y recorridos', false, null],
    ['Montículos y colas de prioridad', false, null],
    ['Grafos: BFS y DFS', false, null],
  ]);
  const m4 = await makeModule(s2.id, 'Modelo relacional y SQL', 'active', day(-20), day(10), [
    ['Entidades, atributos y claves', true, day(-16)],
    ['Álgebra relacional', true, day(-11)],
    ['Consultas SQL y JOINs', false, null],
    ['Subconsultas y vistas', false, null],
  ]);
  const m5 = await makeModule(s2.id, 'Normalización y transacciones', 'planned', day(11), day(45), [
    ['Formas normales', false, null],
    ['Transacciones y concurrencia', false, null],
    ['Índices y optimización', false, null],
  ]);
  const m6 = await makeModule(s3.id, 'Integrales definidas', 'active', day(-15), day(3), [
    ['Teorema fundamental del cálculo', true, day(-9)],
    ['Integración por partes', false, null],
    ['Aplicaciones geométricas', false, null],
  ]);

  const studyTasks: { subjectId: string; moduleId: string | null; title: string; description?: string; dueDate: string | null; priority: string; status: string; completedAt?: Date | null }[] = [
    { subjectId: s1.id, moduleId: m1, title: 'Repasar ejercicios de recursión', dueDate: day(-3), priority: 'medium', status: 'done', completedAt: new Date(Date.now() - 3 * 86400000) },
    { subjectId: s1.id, moduleId: m2, title: 'Terminar hoja de pilas y colas', description: 'Ejercicios 4 a 9 del cuadernillo.', dueDate: day(0), priority: 'high', status: 'in_progress' },
    { subjectId: s1.id, moduleId: m2, title: 'Implementar deque en C++', dueDate: day(1), priority: 'high', status: 'pending' },
    { subjectId: s2.id, moduleId: m4, title: 'Consultas SQL con JOINs', dueDate: day(0), priority: 'medium', status: 'pending' },
    { subjectId: s2.id, moduleId: m4, title: 'Esquema entidad-relación del proyecto', dueDate: day(2), priority: 'medium', status: 'in_progress' },
    { subjectId: s2.id, moduleId: m5, title: 'Resumen de formas normales', dueDate: day(9), priority: 'low', status: 'pending' },
    { subjectId: s3.id, moduleId: m6, title: 'Ejercicios de integración por partes', dueDate: day(-1), priority: 'high', status: 'pending' },
    { subjectId: s1.id, moduleId: m3, title: 'Ver clase grabada de grafos', dueDate: day(6), priority: 'low', status: 'pending' },
  ];
  for (const t of studyTasks) await prisma.studyTask.create({ data: t });

  const e1 = await prisma.exam.create({ data: { subjectId: s1.id, moduleId: m2, name: 'Examen parcial — Estructuras de datos', date: day(5), startTime: '10:00', location: 'Aula 2.14', topics: 'Listas, pilas, colas y complejidad.', prepStatus: 'studying', reminderMinutes: 1440, notes: 'Llevar calculadora y folios.' } });
  const e2 = await prisma.exam.create({ data: { subjectId: s2.id, moduleId: m4, name: 'Examen de Bases de Datos', date: day(12), startTime: '09:00', location: 'Aula 1.03', topics: 'Modelo relacional, álgebra y SQL.', prepStatus: 'review', reminderMinutes: 2880 } });
  await prisma.exam.create({ data: { subjectId: s3.id, moduleId: m6, name: 'Examen de Cálculo II', date: day(24), startTime: '12:00', location: 'Aula 3.01', topics: 'Integrales definidas e impropias.', prepStatus: 'not_started' } });

  const sessionTopics: Record<string, string[]> = {
    [s1.id]: ['Listas enlazadas', 'Pilas y colas', 'Complejidad', 'Recursión', 'Ejercicios de parcial'],
    [s2.id]: ['Álgebra relacional', 'SQL JOINs', 'Modelo entidad-relación', 'Normalización'],
    [s3.id]: ['Integrales definidas', 'Integración por partes', 'Ejercicios de repaso'],
  };
  const moduleOf: Record<string, string[]> = { [s1.id]: [m1, m2, m2, m3], [s2.id]: [m4, m4, m5], [s3.id]: [m6] };
  const subjects = [s1, s2, s3];
  let sessionCount = 0;
  for (let d = 0; d <= 34; d += 1) {
    const date = day(-d);
    const dow = dayOfWeekISO(date);
    if (dow === 0 && d !== 0) continue;
    if (d !== 0 && rnd() < 0.28) continue;
    const rounds = d === 0 ? 2 : rnd() < 0.22 ? 2 : 1;
    for (let r = 0; r < rounds; r += 1) {
      const subject = pick(subjects);
      await prisma.studySession.create({
        data: {
          subjectId: subject.id,
          moduleId: pick(moduleOf[subject.id]),
          date,
          startTime: pick(['09:00', '11:30', '16:30', '18:00', '19:30']),
          durationMin: pick([45, 50, 60, 75, 90, 90, 105]),
          topics: pick(sessionTopics[subject.id]),
          notes: rnd() < 0.2 ? 'Sesión de demostración con buenas sensaciones.' : null,
        },
      });
      sessionCount += 1;
    }
  }

  await prisma.grade.createMany({
    data: [
      { subjectId: s1.id, name: 'Examen de complejidad', score: 8.4, maxScore: 10, weight: 0.3, date: day(-36), notes: null },
      { subjectId: s1.id, name: 'Práctica de listas', score: 9.1, maxScore: 10, weight: 0.2, date: day(-10), notes: null },
      { subjectId: s2.id, name: 'Parcial de SQL', score: 7.6, maxScore: 10, weight: 0.35, date: day(-5), notes: 'Repasar JOINs.' },
      { subjectId: s3.id, name: 'Ejercicios de derivadas', score: 6.8, maxScore: 10, weight: 0.15, date: day(-18), notes: null },
    ],
  });
  void e1;
  void e2;

  /* ───────── Negocios: proyectos y tareas ───────── */
  const p1 = await prisma.businessProject.create({ data: { name: 'Lanzamiento tienda online', description: 'Tienda de productos artesanales con envío nacional.', category: 'ecommerce', status: 'active', priority: 'high', startDate: day(-40), targetDate: day(20), budgetCents: 150000, notes: 'Datos de demostración.' } });
  const p2 = await prisma.businessProject.create({ data: { name: 'Rediseño web cliente', description: 'Nueva imagen y web corporativa para un cliente local.', category: 'servicios', status: 'active', priority: 'medium', startDate: day(-20), targetDate: day(8), budgetCents: 90000 } });
  const p3 = await prisma.businessProject.create({ data: { name: 'Curso de fotografía', description: 'Curso online de iniciación a la fotografía.', category: 'formacion', status: 'planning', priority: 'low', startDate: day(3), targetDate: day(45), budgetCents: 30000 } });

  const projectTasks: { projectId: string; title: string; status: string; priority: string; dueDate: string | null; position: number; completedAt?: Date | null; description?: string }[] = [
    { projectId: p1.id, title: 'Elegir plataforma de e-commerce', status: 'done', priority: 'high', dueDate: day(-20), position: 0, completedAt: new Date(Date.now() - 20 * 86400000) },
    { projectId: p1.id, title: 'Diseñar logotipo', status: 'done', priority: 'medium', dueDate: day(-12), position: 1, completedAt: new Date(Date.now() - 11 * 86400000) },
    { projectId: p1.id, title: 'Configurar dominio y correo', status: 'done', priority: 'medium', dueDate: day(-5), position: 2, completedAt: new Date(Date.now() - 5 * 86400000) },
    { projectId: p1.id, title: 'Crear fichas de producto', status: 'in_progress', priority: 'high', dueDate: day(0), position: 0, description: 'Fotografías, descripciones y precios.' },
    { projectId: p1.id, title: 'Configurar pasarela de pago', status: 'in_progress', priority: 'high', dueDate: day(2), position: 1 },
    { projectId: p1.id, title: 'Planificar campaña de lanzamiento', status: 'todo', priority: 'medium', dueDate: day(4), position: 0 },
    { projectId: p1.id, title: 'Preparar packaging', status: 'todo', priority: 'low', dueDate: null, position: 1 },
    { projectId: p1.id, title: 'Valorar ampliación de catálogo', status: 'backlog', priority: 'low', dueDate: null, position: 0 },
    { projectId: p2.id, title: 'Auditar la web actual', status: 'done', priority: 'medium', dueDate: day(-14), position: 0, completedAt: new Date(Date.now() - 13 * 86400000) },
    { projectId: p2.id, title: 'Presentar propuesta', status: 'done', priority: 'high', dueDate: day(-7), position: 1, completedAt: new Date(Date.now() - 7 * 86400000) },
    { projectId: p2.id, title: 'Diseño de la nueva portada', status: 'in_progress', priority: 'high', dueDate: day(1), position: 0 },
    { projectId: p2.id, title: 'Maquetar sección de servicios', status: 'todo', priority: 'medium', dueDate: day(3), position: 0 },
    { projectId: p2.id, title: 'Revisión de contenidos con el cliente', status: 'todo', priority: 'medium', dueDate: day(5), position: 1 },
    { projectId: p2.id, title: 'Formación al equipo del cliente', status: 'backlog', priority: 'low', dueDate: null, position: 0 },
    { projectId: p3.id, title: 'Definir temario del curso', status: 'todo', priority: 'medium', dueDate: day(7), position: 0 },
    { projectId: p3.id, title: 'Grabar vídeo de presentación', status: 'backlog', priority: 'low', dueDate: null, position: 0 },
    { projectId: p3.id, title: 'Elegir plataforma de venta', status: 'backlog', priority: 'low', dueDate: null, position: 1 },
  ];
  for (const t of projectTasks) await prisma.projectTask.create({ data: t });

  /* ───────── Finanzas ───────── */
  const catDefs = [
    ['Alimentación', 'expense', '#16B8A6'],
    ['Transporte', 'expense', '#38BDF8'],
    ['Vivienda', 'expense', '#F2A65A'],
    ['Ocio', 'expense', '#A78BFA'],
    ['Salud y deporte', 'expense', '#34C98A'],
    ['Educación', 'expense', '#F5B942'],
    ['Suscripciones', 'expense', '#F472B6'],
    ['Material y equipo', 'expense', '#FB923C'],
    ['Otros gastos', 'expense', '#94A6B2'],
    ['Ingresos por proyectos', 'income', '#34C98A'],
    ['Salario', 'income', '#16B8A6'],
    ['Otros ingresos', 'income', '#38BDF8'],
  ] as const;
  const catId: Record<string, string> = {};
  for (const [name, kind, color] of catDefs) {
    const row = await prisma.financialCategory.create({ data: { name, kind, color } });
    catId[name] = row.id;
  }
  type Tx = { type: 'income' | 'expense'; category: string; projectId?: string; amountCents: number; date: string; method: string; notes: string };
  const txs: Tx[] = [
    // Mes anterior
    { type: 'income', category: 'Salario', amountCents: 185000, date: `${prevKey}-01`, method: 'transfer', notes: 'Nómina de demostración' },
    { type: 'income', category: 'Ingresos por proyectos', projectId: p2.id, amountCents: 120000, date: `${prevKey}-05`, method: 'transfer', notes: 'Primer pago rediseño web' },
    { type: 'income', category: 'Ingresos por proyectos', projectId: p1.id, amountCents: 85000, date: `${prevKey}-18`, method: 'transfer', notes: 'Anticipo tienda online' },
    { type: 'expense', category: 'Vivienda', amountCents: 65000, date: `${prevRange.from.slice(0, 8)}02`, method: 'transfer', notes: 'Alquiler' },
    { type: 'expense', category: 'Alimentación', amountCents: 8950, date: `${prevKey}-04`, method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 6210, date: `${prevKey}-11`, method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 7240, date: `${prevKey}-18`, method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 4890, date: `${prevKey}-25`, method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Transporte', amountCents: 4500, date: `${prevKey}-07`, method: 'card', notes: 'Abono transporte' },
    { type: 'expense', category: 'Transporte', amountCents: 3200, date: `${prevKey}-21`, method: 'cash', notes: 'Gasolina' },
    { type: 'expense', category: 'Ocio', amountCents: 2400, date: `${prevKey}-09`, method: 'card', notes: 'Cine' },
    { type: 'expense', category: 'Ocio', amountCents: 3800, date: `${prevKey}-16`, method: 'card', notes: 'Cena' },
    { type: 'expense', category: 'Suscripciones', amountCents: 1299, date: `${prevKey}-03`, method: 'card', notes: 'Streaming' },
    { type: 'expense', category: 'Suscripciones', amountCents: 1099, date: `${prevKey}-03`, method: 'card', notes: 'Música' },
    { type: 'expense', category: 'Salud y deporte', amountCents: 3999, date: `${prevKey}-05`, method: 'card', notes: 'Gimnasio' },
    { type: 'expense', category: 'Educación', amountCents: 4599, date: `${prevKey}-14`, method: 'card', notes: 'Libro técnico' },
    // Mes actual
    { type: 'income', category: 'Salario', amountCents: 185000, date: curDay(0), method: 'transfer', notes: 'Nómina de demostración' },
    { type: 'income', category: 'Ingresos por proyectos', projectId: p1.id, amountCents: 95000, date: curDay(0), method: 'transfer', notes: 'Pago hito tienda online' },
    { type: 'expense', category: 'Vivienda', amountCents: 65000, date: curDay(0), method: 'transfer', notes: 'Alquiler' },
    { type: 'expense', category: 'Alimentación', amountCents: 4380, date: curDay(0), method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 5120, date: curDay(0), method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 6210, date: curDay(0), method: 'card', notes: 'Compra semanal' },
    { type: 'expense', category: 'Alimentación', amountCents: 8940, date: curDay(0), method: 'card', notes: 'Compra grande' },
    { type: 'expense', category: 'Alimentación', amountCents: 2480, date: curDay(0), method: 'bizum', notes: 'Frutería' },
    { type: 'expense', category: 'Transporte', amountCents: 850, date: curDay(0), method: 'card', notes: 'Metro' },
    { type: 'expense', category: 'Transporte', amountCents: 1400, date: curDay(0), method: 'cash', notes: 'Aparcamiento' },
    { type: 'expense', category: 'Ocio', amountCents: 1900, date: curDay(0), method: 'card', notes: 'Cine' },
    { type: 'expense', category: 'Ocio', amountCents: 2400, date: curDay(0), method: 'card', notes: 'Concierto' },
    { type: 'expense', category: 'Suscripciones', amountCents: 1299, date: curDay(0), method: 'card', notes: 'Streaming' },
    { type: 'expense', category: 'Suscripciones', amountCents: 1099, date: curDay(0), method: 'card', notes: 'Música' },
    { type: 'expense', category: 'Salud y deporte', amountCents: 3999, date: curDay(0), method: 'card', notes: 'Gimnasio' },
  ];
  for (const t of txs) {
    await prisma.financialTransaction.create({
      data: {
        type: t.type,
        categoryId: catId[t.category],
        projectId: t.projectId ?? null,
        amountCents: t.amountCents,
        currency: 'EUR',
        date: t.date,
        method: t.method,
        notes: t.notes,
      },
    });
  }
  const budgets: [string, number, string][] = [
    ['Alimentación', 30000, 'Objetivo mensual de alimentación'],
    ['Transporte', 10000, 'Abono y combustible'],
    ['Ocio', 6000, 'Salidas y aficiones'],
    ['Suscripciones', 2300, 'Streaming y música (superado a propósito para mostrar el aviso)'],
  ];
  for (const [cat, amount, notes] of budgets) {
    await prisma.budget.create({ data: { categoryId: catId[cat], month: curMonth, amountCents: amount, notes } });
  }

  /* ───────── Inversiones (precios ficticios de demostración) ───────── */
  const iwda = await prisma.investmentAsset.create({ data: { name: 'MSCI World UCITS ETF', symbol: 'IWDA', category: 'etf', currency: 'EUR', notes: 'Precios ficticios de demostración.' } });
  await prisma.investmentTransaction.createMany({
    data: [
      { assetId: iwda.id, date: day(-300), type: 'buy', quantity: 10, unitPriceCents: 9240, commissionsCents: 200, currency: 'EUR' },
      { assetId: iwda.id, date: day(-120), type: 'buy', quantity: 5, unitPriceCents: 9810, commissionsCents: 200, currency: 'EUR' },
    ],
  });
  await prisma.investmentValuation.createMany({
    data: [
      { assetId: iwda.id, date: day(-30), unitPriceCents: 10620, notes: 'Cotización ficticia' },
      { assetId: iwda.id, date: day(0), unitPriceCents: 10980, notes: 'Cotización ficticia' },
    ],
  });

  const fondo = await prisma.investmentAsset.create({ data: { name: 'Fondo Indexado Global', symbol: null, category: 'fund', currency: 'EUR', notes: 'Precios ficticios de demostración.' } });
  await prisma.investmentTransaction.create({ data: { assetId: fondo.id, date: day(-200), type: 'buy', quantity: 20, unitPriceCents: 1520, commissionsCents: 0, currency: 'EUR' } });
  await prisma.investmentValuation.create({ data: { assetId: fondo.id, date: day(0), unitPriceCents: 1705, notes: 'Valor liquidativo ficticio' } });

  const ibe = await prisma.investmentAsset.create({ data: { name: 'Acciones Iberdrola', symbol: 'IBE', category: 'equity', currency: 'EUR', notes: 'Precios ficticios de demostración.' } });
  await prisma.investmentTransaction.createMany({
    data: [
      { assetId: ibe.id, date: day(-180), type: 'buy', quantity: 30, unitPriceCents: 1180, commissionsCents: 100, currency: 'EUR' },
      { assetId: ibe.id, date: day(-40), type: 'sell', quantity: 10, unitPriceCents: 1250, commissionsCents: 100, currency: 'EUR' },
    ],
  });
  await prisma.investmentValuation.create({ data: { assetId: ibe.id, date: day(0), unitPriceCents: 1310, notes: 'Cotización ficticia' } });

  const btc = await prisma.investmentAsset.create({ data: { name: 'Bitcoin', symbol: 'BTC', category: 'crypto', currency: 'EUR', notes: 'Precios ficticios de demostración.' } });
  await prisma.investmentTransaction.create({ data: { assetId: btc.id, date: day(-90), type: 'buy', quantity: 0.05, unitPriceCents: 5200000, commissionsCents: 500, currency: 'EUR' } });
  await prisma.investmentValuation.create({ data: { assetId: btc.id, date: day(0), unitPriceCents: 8400000, notes: 'Cotización ficticia' } });

  /* ───────── Hábitos ───────── */
  async function makeHabit(data: { name: string; description: string; category: string; icon: string; color: string; startDate: string; frequency: string; daysOfWeek?: string; perWeek?: number | null; goalType: string; targetValue?: number | null; unit?: string | null }, reminders: { time: string; daysOfWeek?: string }[]) {
    return prisma.habit.create({
      data: {
        ...data,
        daysOfWeek: data.daysOfWeek ?? '1,2,3,4,5,6,0',
        perWeek: data.perWeek ?? null,
        targetValue: data.targetValue ?? null,
        unit: data.unit ?? null,
        status: 'active',
        reminders: { create: reminders.map((r) => ({ time: r.time, enabled: true, daysOfWeek: r.daysOfWeek ?? '1,2,3,4,5,6,0' })) },
      },
    });
  }
  const hWater = await makeHabit({ name: 'Beber 2 L de agua', description: 'Hidratación diaria', category: 'health', icon: 'droplet', color: '#38BDF8', startDate: day(-40), frequency: 'daily', goalType: 'numeric', targetValue: 2000, unit: 'ml' }, [{ time: '10:00' }]);
  const hRead = await makeHabit({ name: 'Leer 15 minutos', description: 'Lectura antes de dormir', category: 'mind', icon: 'book-open', color: '#F2A65A', startDate: day(-35), frequency: 'daily', goalType: 'duration', targetValue: 15, unit: 'min' }, [{ time: '21:30' }]);
  const hTrain = await makeHabit({ name: 'Entrenar', description: '4 sesiones por semana', category: 'health', icon: 'dumbbell', color: '#34C98A', startDate: day(-42), frequency: 'times_per_week', perWeek: 4, goalType: 'binary' }, []);
  const hMeditate = await makeHabit({ name: 'Meditar 10 minutos', description: 'Lunes, miércoles y viernes', category: 'mind', icon: 'brain', color: '#A78BFA', startDate: day(-30), frequency: 'specific_days', daysOfWeek: '1,3,5', goalType: 'binary' }, [{ time: '08:00', daysOfWeek: '1,3,5' }]);
  const hSleep = await makeHabit({ name: 'Dormir antes de las 23:30', description: 'Higiene del sueño', category: 'health', icon: 'moon', color: '#818CF8', startDate: day(-25), frequency: 'daily', goalType: 'binary' }, [{ time: '22:30' }]);

  const entries: { habitId: string; date: string; value: number | null; completed: boolean; note?: string }[] = [];
  for (let off = 1; off <= 39; off += 1) {
    const date = day(-off);
    if (date < day(-40)) continue;
    const water = between(16, 24) * 100;
    entries.push({ habitId: hWater.id, date, value: water, completed: water >= 2000 });
  }
  for (let off = 1; off <= 35; off += 1) {
    const date = day(-off);
    const done = rnd() < 0.8;
    entries.push({ habitId: hRead.id, date, value: done ? between(15, 35) : between(5, 12), completed: done });
  }
  for (const wd of Array.from(workoutDates)) {
    if (wd < day(-42)) continue;
    entries.push({ habitId: hTrain.id, date: wd, value: null, completed: true });
  }
  for (let off = 1; off <= 30; off += 1) {
    const date = day(-off);
    const dow = dayOfWeekISO(date);
    if (![1, 3, 5].includes(dow)) continue;
    entries.push({ habitId: hMeditate.id, date, value: null, completed: rnd() < 0.7 });
  }
  for (let off = 1; off <= 24; off += 1) {
    entries.push({ habitId: hSleep.id, date: day(-off), value: null, completed: rnd() < 0.62 });
  }
  // Hoy: agua a medias y lectura hecha
  entries.push({ habitId: hWater.id, date: today, value: 1200, completed: false, note: 'Voy por 1,2 L' });
  entries.push({ habitId: hRead.id, date: today, value: 20, completed: true });
  if ([1, 3, 5].includes(dayOfWeekISO(today))) entries.push({ habitId: hMeditate.id, date: today, value: null, completed: true });
  await prisma.habitEntry.createMany({ data: entries });

  /* ───────── Notas y calendario ───────── */
  await prisma.quickNote.createMany({
    data: [
      { text: 'Ideas para la campaña de lanzamiento: sorteo en redes y descuento de bienvenida.', pinned: true },
      { text: 'Preguntar al profesor de Bases de Datos por los ejercicios opcionales.', pinned: false },
      { text: 'Lista de la compra: avena, yogur griego, plátanos y salmón.', pinned: false },
    ],
  });
  await prisma.calendarEvent.createMany({
    data: [
      { title: 'Reunión con cliente — tienda online', description: 'Revisar avances del diseño y confirmar fechas de lanzamiento.', startAt: zonedDateTimeToISO(day(0), '18:00', TZ), endAt: zonedDateTimeToISO(day(0), '19:00', TZ), allDay: false, type: 'event', location: 'Videollamada', reminderMinutes: 30 },
      { title: 'Entrega de propuesta de rediseño', startAt: zonedDateTimeToISO(day(2), '12:00', TZ), endAt: zonedDateTimeToISO(day(2), '13:00', TZ), allDay: false, type: 'deadline', reminderMinutes: 120 },
      { title: 'Cena con amigos', startAt: zonedDateTimeToISO(day(3), '21:00', TZ), endAt: zonedDateTimeToISO(day(3), '23:00', TZ), allDay: false, type: 'personal', location: 'La Terraza', reminderMinutes: 60 },
      { title: 'Inicio del módulo de grafos', startAt: zonedDateTimeToISO(day(6), '00:00', TZ), endAt: null, allDay: true, type: 'reminder', reminderMinutes: null },
    ],
  });

  const counts = {
    ejercicios: starterExercises.length,
    entrenamientos: workoutCount,
    comidas: 12 * 3 + 6,
    asignaturas: 3,
    tareasEstudio: studyTasks.length,
    sesionesEstudio: sessionCount,
    proyectos: 3,
    tareasProyecto: projectTasks.length,
    movimientos: txs.length,
    activosInversion: 4,
    hábitos: 5,
    registrosHábitos: entries.length,
    eventos: 4,
  };
  console.log('[seed] Datos DEMO creados:', JSON.stringify(counts, null, 2));
  console.log(`[seed] Hoy (${TZ}): ${today}`);
}

main()
  .catch((err) => {
    console.error('[seed] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
