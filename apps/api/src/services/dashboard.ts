import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  aggregateHabitCompliance,
  computeHabitStats,
  dayOfWeekISO,
  diffDaysISO,
  habitRangeStatus,
  isScheduledOn,
  periodBounds,
  rangeDays,
  startOfMonthISO,
  startOfWeekISO,
  todayISO,
  type PeriodKey,
} from '@lifeos/shared';

const PERIODS: PeriodKey[] = ['day', 'week', 'month', 'quarter', 'year', '30d', '90d'];

export function hmLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} h`;
  return `${h} h ${r} min`;
}

export function moduleProgress(topics: { completed: boolean }[], status: string): number | null {
  if (topics.length > 0) {
    const done = topics.filter((t) => t.completed).length;
    return (done / topics.length) * 100;
  }
  if (status === 'completed') return 100;
  return null;
}

/** Construye el resumen agregado del dashboard de inicio a partir de datos persistidos. */
export async function buildDashboard(prisma: PrismaClient, periodInput?: string, now: Date = new Date()) {
  const [settings, profile, layout] = await Promise.all([
    prisma.appSettings.findUnique({ where: { id: 'default' } }),
    prisma.userProfile.findUnique({ where: { id: 'default' } }),
    prisma.dashboardLayout.findUnique({ where: { id: 'default' }, include: { widgets: { orderBy: { order: 'asc' } } } }),
  ]);
  const requested = periodInput || layout?.period || 'week';
  const period: PeriodKey = PERIODS.includes(requested as PeriodKey) ? (requested as PeriodKey) : 'week';
  const tz = settings?.timezone || 'Europe/Madrid';
  const weekStartsOn = settings?.weekStartsOn ?? 1;
  const currency = settings?.currency || 'EUR';
  const locale = settings?.locale || 'es-ES';

  const today = todayISO(tz, now);
  const bounds = periodBounds(period, today, weekStartsOn);
  const weekStart = startOfWeekISO(today, weekStartsOn);
  const weekEnd = addDaysISO(weekStart, 6);
  const evolutionFrom = period === 'day' ? addDaysISO(today, -6) : bounds.from;
  const prevWeekStart = addDaysISO(weekStart, -7);
  const currentMonth = today.slice(0, 7);
  const prevMonthFrom = startOfMonthISO(addDaysISO(startOfMonthISO(today), -1));
  const prevMonthKey = prevMonthFrom.slice(0, 7);
  const minDate = evolutionFrom < prevWeekStart ? evolutionFrom : prevWeekStart;

  const [
    workouts,
    weights,
    mealsToday,
    checkins,
    upcomingExams,
    pendingStudyTasks,
    doneStudyTasks,
    studySessions,
    modules,
    recentGrades,
    projects,
    monthTxns,
    habits,
    notifications,
    notes,
    recentWorkouts,
    recentStudySessions,
    recentTxns,
    recentProjectTasks,
    recentHabitsEntries,
  ] = await Promise.all([
    prisma.workoutSession.findMany({
      where: { date: { gte: minDate, lte: today } },
      include: { exercises: { include: { exercise: true, sets: true } } },
      orderBy: { date: 'asc' },
    }),
    prisma.bodyMeasurement.findMany({ where: { weightKg: { not: null } }, orderBy: { date: 'desc' }, take: 2 }),
    prisma.meal.findMany({ where: { date: today }, include: { items: true } }),
    prisma.physicalCheckIn.findMany({ where: { date: { gte: evolutionFrom, lte: today } }, orderBy: { date: 'asc' } }),
    prisma.exam.findMany({ where: { date: { gte: today } }, include: { subject: { select: { name: true, color: true } } }, orderBy: { date: 'asc' }, take: 5 }),
    prisma.studyTask.findMany({
      where: { status: { not: 'done' } },
      include: { subject: { select: { name: true, color: true } }, module: { select: { name: true } } },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.studyTask.findMany({ where: { status: 'done', completedAt: { not: null } } }),
    prisma.studySession.findMany({ where: { date: { gte: evolutionFrom, lte: today } }, orderBy: { date: 'asc' } }),
    prisma.studyModule.findMany({ include: { topics: { select: { completed: true } }, subject: { select: { name: true, color: true } } }, orderBy: { updatedAt: 'desc' } }),
    prisma.grade.findMany({ include: { subject: { select: { name: true, color: true } } }, orderBy: { date: 'desc' }, take: 5 }),
    prisma.businessProject.findMany({ include: { tasks: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.financialTransaction.findMany({ where: { date: { gte: prevMonthFrom, lte: today } }, include: { category: { select: { name: true, color: true } } } }),
    prisma.habit.findMany({ where: { status: 'active' }, include: { reminders: true, entries: { where: { date: { lte: today } } } }, orderBy: { createdAt: 'asc' } }),
    prisma.notification.findMany({ where: { dismissedAt: null, readAt: null }, orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }], take: 5 }),
    prisma.quickNote.findMany({ orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }], take: 8 }),
    prisma.workoutSession.findMany({ orderBy: { createdAt: 'desc' }, take: 3 }),
    prisma.studySession.findMany({ orderBy: { createdAt: 'desc' }, take: 3, include: { subject: { select: { name: true } } } }),
    prisma.financialTransaction.findMany({ orderBy: { createdAt: 'desc' }, take: 3, include: { category: { select: { name: true } } } }),
    prisma.projectTask.findMany({ where: { status: 'done', completedAt: { not: null } }, orderBy: { completedAt: 'desc' }, take: 3, include: { project: { select: { name: true } } } }),
    prisma.habitEntry.findMany({ where: { completed: true }, orderBy: { updatedAt: 'desc' }, take: 3, include: { habit: { select: { name: true } } } }),
  ]);

  // ───────── Salud ─────────
  const todayWorkouts = workouts.filter((w) => w.date === today);
  const weekWorkouts = workouts.filter((w) => w.date >= weekStart && w.date <= weekEnd);
  const prevWeekWorkouts = workouts.filter((w) => w.date >= prevWeekStart && w.date <= addDaysISO(prevWeekStart, 6));
  const lastWeight = weights[0] ?? null;
  const prevWeight = weights[1] ?? null;
  const weightDeltaKg = lastWeight?.weightKg != null && prevWeight?.weightKg != null ? Math.round((lastWeight.weightKg - prevWeight.weightKg) * 100) / 100 : null;
  let caloriesToday = 0;
  let proteinToday = 0;
  let carbsToday = 0;
  let fatToday = 0;
  for (const m of mealsToday) {
    for (const it of m.items) {
      caloriesToday += it.kcal;
      proteinToday += it.protein;
      carbsToday += it.carbs;
      fatToday += it.fat;
    }
  }

  // ───────── Estudios ─────────
  const studiedTodayMin = studySessions.filter((s) => s.date === today).reduce((a, s) => a + s.durationMin, 0);
  const weekStudyMin = studySessions.filter((s) => s.date >= weekStart).reduce((a, s) => a + s.durationMin, 0);
  const prevWeekStudyMin = (await prisma.studySession.findMany({ where: { date: { gte: prevWeekStart, lte: addDaysISO(prevWeekStart, 6) } } })).reduce((a, s) => a + s.durationMin, 0);
  const activeModules = modules.filter((m) => m.status === 'active' || m.status === 'planned');
  const modulesOverview = modules
    .filter((m) => m.status !== 'completed')
    .slice(0, 3)
    .map((m) => ({
      id: m.id,
      name: m.name,
      subjectName: m.subject.name,
      color: m.subject.color,
      status: m.status,
      progressPct: moduleProgress(m.topics, m.status),
      topicsDone: m.topics.filter((t) => t.completed).length,
      topicsTotal: m.topics.length,
    }));
  const moduleProgressValues = modules.map((m) => moduleProgress(m.topics, m.status)).filter((v): v is number => v !== null);
  const moduleProgressPct = moduleProgressValues.length > 0 ? moduleProgressValues.reduce((a, b) => a + b, 0) / moduleProgressValues.length : null;
  const nextExam = upcomingExams[0] ?? null;

  // ───────── Negocios ─────────
  const activeProjects = projects.filter((p) => p.status === 'active');
  const activeProjectIds = new Set(activeProjects.map((p) => p.id));
  const activeProjectTasks = projects.filter((p) => activeProjectIds.has(p.id)).flatMap((p) => p.tasks);
  const doneActiveTasks = activeProjectTasks.filter((t) => t.status === 'done').length;
  const pendingActiveTasks = activeProjectTasks.length - doneActiveTasks;
  const allPendingProjectTasks = projects.flatMap((p) =>
    p.tasks.filter((t) => t.status !== 'done').map((t) => ({ ...t, projectName: p.name, projectStatus: p.status })),
  );
  const monthTxnsFiltered = monthTxns.filter((t) => t.date.slice(0, 7) === currentMonth);
  // Solo el mes anterior completo: los meses más antiguos no deben mezclarse en la comparación.
  const prevMonthTxns = monthTxns.filter((t) => t.date.slice(0, 7) === prevMonthKey);
  const sumType = (list: typeof monthTxns, type: string) => list.filter((t) => t.type === type).reduce((a, t) => a + t.amountCents, 0);
  const incomeMonthCents = sumType(monthTxnsFiltered, 'income');
  const expenseMonthCents = sumType(monthTxnsFiltered, 'expense');
  const prevIncomeCents = sumType(prevMonthTxns, 'income');
  const prevExpenseCents = sumType(prevMonthTxns, 'expense');
  const upcomingDeadlines = projects
    .filter((p) => p.targetDate && p.status !== 'completed' && p.status !== 'cancelled')
    .sort((a, b) => (a.targetDate || '').localeCompare(b.targetDate || ''))
    .slice(0, 4)
    .map((p) => ({ id: p.id, name: p.name, targetDate: p.targetDate as string, daysLeft: diffDaysISO(p.targetDate as string, today) }));
  const projectsOverview = projects
    .filter((p) => p.status === 'active' || p.status === 'planning')
    .slice(0, 4)
    .map((p) => {
      const done = p.tasks.filter((t) => t.status === 'done').length;
      const total = p.tasks.length;
      return { id: p.id, name: p.name, status: p.status, priority: p.priority, progressPct: total > 0 ? (done / total) * 100 : p.status === 'completed' ? 100 : null, tasksDone: done, tasksTotal: total };
    });

  // ───────── Hábitos ─────────
  const habitStatsList = habits.map((h) => {
    const entries = h.entries.map((e) => ({ date: e.date, value: e.value, completed: e.completed }));
    const statsToday = computeHabitStats(h, entries, { from: today, to: today, today, weekStartsOn });
    const statsWeek = computeHabitStats(h, entries, { from: weekStart, to: today, today, weekStartsOn });
    return { habit: h, entries, statsToday, statsWeek };
  });
  const habitsScheduledToday = habitStatsList.filter((x) => x.statsToday.todayScheduled);
  const completedToday = habitsScheduledToday.filter((x) => x.statsToday.todayCompleted).length;
  const pendingHabits = habitsScheduledToday.filter((x) => !x.statsToday.todayCompleted);
  const complianceTodayPct = habitsScheduledToday.length > 0 ? (completedToday / habitsScheduledToday.length) * 100 : null;
  const weekAgg = aggregateHabitCompliance(
    habits.map((h) => ({ frequency: h.frequency, daysOfWeek: h.daysOfWeek, perWeek: h.perWeek, startDate: h.startDate, goalType: h.goalType, targetValue: h.targetValue, minValue: h.minValue, maxValue: h.maxValue })),
    habits.map((h) => h.id),
    Object.fromEntries(habitStatsList.map((x) => [x.habit.id, x.entries])),
    { from: weekStart, to: today, today, weekStartsOn },
  );
  let bestStreak: { value: number; unit: string; name: string; color: string } | null = null;
  habitStatsList.forEach((x) => {
    if (x.statsWeek.currentStreak > 0 && (!bestStreak || x.statsWeek.currentStreak > bestStreak.value)) {
      bestStreak = { value: x.statsWeek.currentStreak, unit: x.statsWeek.currentStreak === 1 && x.statsWeek.streakUnit === 'días' ? 'día' : x.statsWeek.streakUnit, name: x.habit.name, color: x.habit.color };
    }
  });
  const weekDays = rangeDays(weekStart, weekEnd);
  const habitsTracker = habits.map((h) => {
    const { entries } = habitStatsList.find((x) => x.habit.id === h.id)!;
    const statuses = habitRangeStatus(h, entries, weekStart, weekEnd);
    return {
      id: h.id,
      name: h.name,
      icon: h.icon,
      color: h.color,
      goalType: h.goalType,
      unit: h.unit,
      targetValue: h.targetValue,
      minValue: h.minValue,
      maxValue: h.maxValue,
      frequency: h.frequency,
      days: Object.fromEntries(statuses.map((s) => [s.date, { scheduled: s.scheduled, completed: s.completed, value: s.value }])),
      today: statuses.find((s) => s.date === today) ?? null,
    };
  });

  // ───────── Indicadores (fórmulas documentadas) ─────────
  const weeklyWorkoutGoal = settings?.weeklyWorkoutGoal ?? 4;
  const weeklyStudyGoalMin = settings?.weeklyStudyGoalMin ?? 600;
  const healthPct = Math.min(100, (weekWorkouts.length / Math.max(1, weeklyWorkoutGoal)) * 100);
  const studyPct = Math.min(100, (weekStudyMin / Math.max(1, weeklyStudyGoalMin)) * 100);
  const habitsPct = weekAgg.pct;
  const businessPct = activeProjectTasks.length > 0 ? (doneActiveTasks / activeProjectTasks.length) * 100 : null;
  const checkinsPeriod = checkins.filter((c) => c.date >= bounds.from && c.date <= today);
  const avgEnergy = checkinsPeriod.length > 0 ? checkinsPeriod.reduce((a, c) => a + c.energy, 0) / checkinsPeriod.length : null;
  const energyPct = avgEnergy !== null ? avgEnergy * 10 : null;

  const indicators = [
    { key: 'health', label: 'Salud física', value: Math.round(healthPct), detail: `${weekWorkouts.length}/${weeklyWorkoutGoal} entrenamientos esta semana`, color: '#16B8A6' },
    { key: 'energy', label: 'Energía', value: energyPct !== null ? Math.round(energyPct) : null, detail: avgEnergy !== null ? `Media ${avgEnergy.toFixed(1)}/10 (${checkinsPeriod.length} check-ins)` : 'Sin check-ins en el período', color: '#F2A65A' },
    { key: 'studies', label: 'Estudios', value: Math.round(studyPct), detail: `${hmLabel(weekStudyMin)} de ${hmLabel(weeklyStudyGoalMin)} esta semana`, color: '#F5B942' },
    { key: 'business', label: 'Negocios', value: businessPct !== null ? Math.round(businessPct) : null, detail: businessPct !== null ? `${doneActiveTasks}/${activeProjectTasks.length} tareas de proyectos activos` : 'Sin tareas en proyectos activos', color: '#38BDF8' },
    { key: 'habits', label: 'Hábitos', value: habitsPct !== null ? Math.round(habitsPct) : null, detail: habitsPct !== null ? `${Math.round(weekAgg.completed)}/${Math.round(weekAgg.expected)} registros esta semana` : 'Sin hábitos programados esta semana', color: '#34C98A' },
  ];
  const objectiveValues = [healthPct, studyPct, habitsPct, businessPct].filter((v): v is number => v !== null && Number.isFinite(v));
  const overallPct = objectiveValues.length > 0 ? objectiveValues.reduce((a, b) => a + b, 0) / objectiveValues.length : null;

  // ───────── Evolución diaria ─────────
  const evoDays = rangeDays(evolutionFrom, today);
  const evo = new Map<string, { date: string; workoutMinutes: number; workoutSessions: number; studyMinutes: number; habitsCompleted: number; habitsScheduled: number; energySum: number; energyCount: number; tasksCompleted: number }>();
  for (const d of evoDays) {
    evo.set(d, { date: d, workoutMinutes: 0, workoutSessions: 0, studyMinutes: 0, habitsCompleted: 0, habitsScheduled: 0, energySum: 0, energyCount: 0, tasksCompleted: 0 });
  }
  for (const w of workouts) {
    const e = evo.get(w.date);
    if (e) {
      e.workoutMinutes += w.durationMin ?? 0;
      e.workoutSessions += 1;
    }
  }
  for (const s of studySessions) {
    const e = evo.get(s.date);
    if (e) e.studyMinutes += s.durationMin;
  }
  for (const c of checkins) {
    const e = evo.get(c.date);
    if (e) {
      e.energySum += c.energy;
      e.energyCount += 1;
    }
  }
  for (const t of doneStudyTasks) {
    if (!t.completedAt) continue;
    const localDate = todayISO(tz, new Date(t.completedAt));
    const e = evo.get(localDate);
    if (e) e.tasksCompleted += 1;
  }
  for (const p of projects) {
    for (const t of p.tasks) {
      if (t.status !== 'done' || !t.completedAt) continue;
      const localDate = todayISO(tz, new Date(t.completedAt));
      const e = evo.get(localDate);
      if (e) e.tasksCompleted += 1;
    }
  }
  for (const x of habitStatsList) {
    if (x.habit.frequency === 'times_per_week') continue;
    for (const d of evoDays) {
      const e = evo.get(d)!;
      if (!isScheduledOn(x.habit, d)) continue;
      e.habitsScheduled += 1;
      if (x.entries.some((en) => en.date === d && en.completed)) e.habitsCompleted += 1;
    }
  }
  const evolution = evoDays.map((d) => {
    const e = evo.get(d)!;
    return {
      date: e.date,
      weekday: dayOfWeekISO(e.date),
      workoutMinutes: e.workoutMinutes,
      workoutSessions: e.workoutSessions,
      studyMinutes: e.studyMinutes,
      habitsCompleted: e.habitsCompleted,
      habitsScheduled: e.habitsScheduled,
      energy: e.energyCount > 0 ? Math.round((e.energySum / e.energyCount) * 10) / 10 : null,
      tasksCompleted: e.tasksCompleted,
    };
  });

  // ───────── Tareas de hoy ─────────
  const todayTasks = [
    ...pendingStudyTasks
      .filter((t) => t.dueDate && t.dueDate <= today)
      .map((t) => ({ id: t.id, title: t.title, kind: 'study' as const, dueDate: t.dueDate as string, priority: t.priority, subtitle: t.subject?.name ?? t.module?.name ?? 'Estudios', link: '/estudios/tareas' })),
    ...allPendingProjectTasks
      .filter((t) => t.dueDate && t.dueDate <= today)
      .map((t) => ({ id: t.id, title: t.title, kind: 'project' as const, dueDate: t.dueDate as string, priority: t.priority, subtitle: t.projectName, link: t.projectId ? `/negocios/proyectos/${t.projectId}` : '/negocios/proyectos' })),
  ]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 8);

  // ───────── Actividad reciente ─────────
  const activity = [
    ...recentWorkouts.map((w) => ({ id: `w-${w.id}`, kind: 'workout', title: w.routineName || 'Entrenamiento', subtitle: w.date, at: w.createdAt, link: `/salud/entrenamientos/${w.id}` })),
    ...recentStudySessions.map((s) => ({ id: `s-${s.id}`, kind: 'study', title: `Sesión de estudio${s.subject ? ` · ${s.subject.name}` : ''}`, subtitle: `${s.date} · ${hmLabel(s.durationMin)}`, at: s.createdAt, link: '/estudios/sesiones' })),
    ...recentTxns.map((t) => ({ id: `t-${t.id}`, kind: 'finance', title: `${t.type === 'income' ? 'Ingreso' : 'Gasto'}${t.category ? ` · ${t.category.name}` : ''}`, subtitle: `${t.date} · ${(t.amountCents / 100).toFixed(2)} ${t.currency}`, at: t.createdAt, link: '/negocios/finanzas' })),
    ...recentProjectTasks.map((t) => ({ id: `pt-${t.id}`, kind: 'task', title: `Tarea completada: ${t.title}`, subtitle: t.project?.name ?? 'Proyecto', at: t.completedAt ?? t.createdAt, link: t.projectId ? `/negocios/proyectos/${t.projectId}` : '/negocios/proyectos' })),
    ...recentHabitsEntries.map((e) => ({ id: `h-${e.id}`, kind: 'habit', title: `Hábito completado: ${e.habit.name}`, subtitle: e.date, at: e.updatedAt, link: '/habitos/tracker' })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 8)
    .map((a) => ({ ...a, at: new Date(a.at).toISOString() }));

  return {
    today,
    period,
    bounds,
    profile,
    settings,
    layout: layout
      ? { id: layout.id, name: layout.name, period: layout.period, widgets: layout.widgets }
      : { id: 'default', name: 'Principal', period: 'week', widgets: [] },
    kpis: {
      health: {
        todayWorkouts: todayWorkouts.length,
        todayWorkoutNames: todayWorkouts.map((w) => w.routineName || w.type),
        lastWeightKg: lastWeight?.weightKg ?? null,
        lastWeightDate: lastWeight?.date ?? null,
        weightDeltaKg,
        weekWorkouts: weekWorkouts.length,
        prevWeekWorkouts: prevWeekWorkouts.length,
        weekWorkoutGoal: weeklyWorkoutGoal,
        caloriesToday: Math.round(caloriesToday),
        proteinToday: Math.round(proteinToday),
        carbsToday: Math.round(carbsToday),
        fatToday: Math.round(fatToday),
        caloriesLogged: mealsToday.length > 0,
      },
      studies: {
        studiedTodayMin,
        weekStudyMin,
        prevWeekStudyMin,
        weekStudyGoalMin: weeklyStudyGoalMin,
        nextExam: nextExam ? { id: nextExam.id, name: nextExam.name, date: nextExam.date, startTime: nextExam.startTime, daysLeft: diffDaysISO(nextExam.date, today), subjectName: nextExam.subject.name, subjectColor: nextExam.subject.color, prepStatus: nextExam.prepStatus } : null,
        pendingTasks: pendingStudyTasks.length,
        moduleProgressPct,
        activeModules: activeModules.length,
        modulesOverview,
        recentGrades: recentGrades.map((g) => ({ id: g.id, name: g.name, score: g.score, maxScore: g.maxScore, date: g.date, subjectName: g.subject?.name ?? null })),
      },
      business: {
        activeProjects: activeProjects.length,
        pendingTasks: allPendingProjectTasks.length,
        incomeMonthCents,
        expenseMonthCents,
        balanceMonthCents: incomeMonthCents - expenseMonthCents,
        prevIncomeCents,
        prevExpenseCents,
        upcomingDeadlines,
        projectsOverview,
        currency,
        locale,
      },
      habits: {
        active: habits.length,
        completedToday,
        scheduledToday: habitsScheduledToday.length,
        complianceTodayPct,
        complianceWeekPct: habitsPct,
        weekCompleted: weekAgg.completed,
        weekExpected: weekAgg.expected,
        bestStreak,
        pendingToday: pendingHabits.length,
      },
    },
    indicators,
    overallPct,
    evolution,
    habitsTracker,
    weekDays,
    todayTasks,
    upcomingExams: upcomingExams.map((e) => ({ id: e.id, name: e.name, date: e.date, startTime: e.startTime, location: e.location, subjectName: e.subject.name, subjectColor: e.subject.color, daysLeft: diffDaysISO(e.date, today), prepStatus: e.prepStatus })),
    energy: {
      today: checkins.find((c) => c.date === today) ?? null,
      average: avgEnergy,
      series: evolution.map((e) => ({ date: e.date, energy: e.energy })),
    },
    alerts: notifications.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, priority: n.priority, dueAt: n.dueAt, link: n.link, createdAt: n.createdAt })),
    notes,
    recentActivity: activity,
  };
}
