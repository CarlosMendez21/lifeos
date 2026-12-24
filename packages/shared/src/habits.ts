import { addDaysISO, dayOfWeekISO, rangeDays, startOfWeekISO, type ISODate } from './date';

export interface HabitConfig {
  frequency: string; // daily | specific_days | times_per_week
  daysOfWeek: string; // csv 0..6 (0 = domingo)
  perWeek?: number | null;
  startDate: ISODate;
  goalType: string; // binary | numeric | duration
  targetValue?: number | null;
  minValue?: number | null;
  maxValue?: number | null;
}

export interface HabitEntryLike {
  date: ISODate;
  completed?: boolean | null;
  value?: number | null;
}

export function parseDays(csv: string | null | undefined): number[] {
  if (!csv) return [];
  return [...new Set(csv.split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))];
}

/** Ordena los días de lunes (1) a domingo (0). */
export function serializeDays(days: number[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const set = new Set(days);
  return order.filter((d) => set.has(d)).join(',');
}

/** Indica si el hábito está programado para una fecha (sin tener en cuenta el estado). */
export function isScheduledOn(habit: HabitConfig, date: ISODate): boolean {
  if (date < habit.startDate) return false;
  if (habit.frequency === 'specific_days') {
    const days = parseDays(habit.daysOfWeek);
    if (days.length === 0) return true;
    return days.includes(dayOfWeekISO(date));
  }
  // daily y times_per_week: cualquier día cuenta como oportunidad.
  return true;
}

/**
 * Evalúa si un valor cumple el objetivo del hábito.
 * - binary: true si el valor es mayor que 0.
 * - numeric / duration: debe alcanzar el mínimo (minValue o, si no existe, targetValue)
 *   y no superar maxValue cuando está definido.
 */
export function evaluateHabitValue(habit: Pick<HabitConfig, 'goalType' | 'targetValue' | 'minValue' | 'maxValue'>, value: number | null | undefined): boolean {
  if (value === null || value === undefined || !Number.isFinite(value)) return false;
  if (habit.goalType === 'binary') return value > 0;
  const min = habit.minValue ?? habit.targetValue ?? null;
  if (min !== null && min !== undefined && value < min) return false;
  if (habit.maxValue !== null && habit.maxValue !== undefined && value > habit.maxValue) return false;
  if (min === null && (habit.maxValue === null || habit.maxValue === undefined)) return value > 0;
  return true;
}

export function entryIsCompleted(habit: HabitConfig, entry: HabitEntryLike | null | undefined): boolean {
  if (!entry) return false;
  if (habit.goalType === 'binary') return Boolean(entry.completed);
  if (entry.value !== null && entry.value !== undefined) return evaluateHabitValue(habit, entry.value);
  return Boolean(entry.completed);
}

export interface HabitStats {
  currentStreak: number;
  bestStreak: number;
  streakUnit: 'días' | 'sesiones' | 'semanas';
  completedCount: number;
  expectedCount: number;
  completedDays: number;
  scheduledDays: number;
  compliancePct: number | null;
  valueTotal: number;
  todayScheduled: boolean;
  todayCompleted: boolean | null;
}

export interface HabitStatsOptions {
  from: ISODate;
  to: ISODate;
  today: ISODate;
  weekStartsOn?: number;
}

function completedDateSet(habit: HabitConfig, entries: HabitEntryLike[]): Set<ISODate> {
  const set = new Set<ISODate>();
  for (const e of entries) {
    if (entryIsCompleted(habit, e)) set.add(e.date);
  }
  return set;
}

function fixedScheduleStats(habit: HabitConfig, entries: HabitEntryLike[], opts: HabitStatsOptions): HabitStats {
  const { from, to, today } = opts;
  const done = completedDateSet(habit, entries);
  const effectiveStart = from > habit.startDate ? from : habit.startDate;
  const effectiveEnd = to < today ? to : today;

  let scheduledDays = 0;
  let completedCount = 0;
  let completedDays = 0;
  let valueTotal = 0;
  if (effectiveStart <= effectiveEnd) {
    for (const d of rangeDays(effectiveStart, effectiveEnd)) {
      if (entryIsCompleted(habit, entries.find?.((e) => e.date === d) ?? null)) {
        // Se contabiliza más abajo con el mapa de valores; aquí solo evitamos doble trabajo.
      }
      if (!isScheduledOn(habit, d)) continue;
      scheduledDays += 1;
      if (done.has(d)) {
        completedCount += 1;
        completedDays += 1;
      }
    }
  }
  for (const e of entries) {
    if (e.date < from || e.date > to) continue;
    if (entryIsCompleted(habit, e) && typeof e.value === 'number') valueTotal += e.value;
  }

  // Racha actual: se cuenta hacia atrás desde hoy. Si hoy está programado y aún no
  // está completado, no rompe la racha (el día no ha terminado).
  let currentStreak = 0;
  let cursor = today;
  if (isScheduledOn(habit, cursor) && !done.has(cursor)) cursor = addDaysISO(cursor, -1);
  let guard = 0;
  while (cursor >= habit.startDate && guard < 20000) {
    if (isScheduledOn(habit, cursor)) {
      if (done.has(cursor)) currentStreak += 1;
      else break;
    }
    cursor = addDaysISO(cursor, -1);
    guard += 1;
  }

  // Mejor racha histórica sobre días programados.
  let bestStreak = currentStreak;
  let running = 0;
  const histStart = habit.startDate;
  const histEnd = today;
  if (histStart <= histEnd) {
    for (const d of rangeDays(histStart, histEnd)) {
      if (!isScheduledOn(habit, d)) continue;
      if (done.has(d)) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else if (d !== today) {
        running = 0;
      }
    }
  }

  return {
    currentStreak,
    bestStreak,
    streakUnit: habit.frequency === 'specific_days' ? 'sesiones' : 'días',
    completedCount,
    expectedCount: scheduledDays,
    completedDays,
    scheduledDays,
    compliancePct: scheduledDays > 0 ? (completedCount / scheduledDays) * 100 : null,
    valueTotal,
    todayScheduled: isScheduledOn(habit, today),
    todayCompleted: isScheduledOn(habit, today) ? done.has(today) : null,
  };
}

function weeklyStats(habit: HabitConfig, entries: HabitEntryLike[], opts: HabitStatsOptions): HabitStats {
  const { from, to, today } = opts;
  const weekStartsOn = opts.weekStartsOn ?? 1;
  const perWeek = Math.min(7, Math.max(1, Math.round(habit.perWeek ?? 1)));
  const done = completedDateSet(habit, entries);

  const countByWeek = new Map<string, number>();
  for (const d of done) {
    if (d < habit.startDate || d > today) continue;
    const wk = startOfWeekISO(d, weekStartsOn);
    countByWeek.set(wk, (countByWeek.get(wk) ?? 0) + 1);
  }

  const currentWeek = startOfWeekISO(today, weekStartsOn);

  // Racha actual en semanas consecutives que cumplen el objetivo.
  let currentStreak = 0;
  let wk = currentWeek;
  if ((countByWeek.get(wk) ?? 0) < perWeek) wk = addDaysISO(wk, -7);
  let guard = 0;
  while (wk >= startOfWeekISO(habit.startDate, weekStartsOn) && guard < 5200) {
    if ((countByWeek.get(wk) ?? 0) >= perWeek) {
      currentStreak += 1;
      wk = addDaysISO(wk, -7);
    } else break;
    guard += 1;
  }

  // Mejor racha histórica.
  let bestStreak = 0;
  let running = 0;
  const firstWeek = startOfWeekISO(habit.startDate, weekStartsOn);
  let w = firstWeek;
  guard = 0;
  while (w <= currentWeek && guard < 5200) {
    if ((countByWeek.get(w) ?? 0) >= perWeek) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (w !== currentWeek) {
      running = 0;
    }
    w = addDaysISO(w, 7);
    guard += 1;
  }
  bestStreak = Math.max(bestStreak, currentStreak);

  // Cumplimiento del período: promedio de min(1, completados / objetivo semanal)
  // en las semanas que tocan el período.
  const effStart = from > habit.startDate ? from : habit.startDate;
  const effEnd = to < today ? to : today;
  let compliancePct: number | null = null;
  let expectedCount = 0;
  let completedCount = 0;
  let completedDays = 0;
  let valueTotal = 0;
  let scheduledDays = 0;
  if (effStart <= effEnd) {
    let wStart = startOfWeekISO(effStart, weekStartsOn);
    const wEnd = startOfWeekISO(effEnd, weekStartsOn);
    let sumRatio = 0;
    let weeks = 0;
    guard = 0;
    while (wStart <= wEnd && guard < 5200) {
      const weekDays = rangeDays(wStart, addDaysISO(wStart, 6)).filter((d) => d >= effStart && d <= effEnd);
      let c = 0;
      for (const d of weekDays) {
        if (done.has(d)) {
          c += 1;
          completedCount += 1;
          completedDays += 1;
        }
      }
      sumRatio += Math.min(1, c / perWeek);
      expectedCount += perWeek * (weekDays.length / 7);
      weeks += 1;
      wStart = addDaysISO(wStart, 7);
      guard += 1;
    }
    compliancePct = weeks > 0 ? (sumRatio / weeks) * 100 : null;
    scheduledDays = rangeDays(effStart, effEnd).length;
  }
  for (const e of entries) {
    if (e.date < from || e.date > to) continue;
    if (entryIsCompleted(habit, e) && typeof e.value === 'number') valueTotal += e.value;
  }

  return {
    currentStreak,
    bestStreak,
    streakUnit: 'semanas',
    completedCount,
    expectedCount: Math.round(expectedCount * 10) / 10,
    completedDays,
    scheduledDays,
    compliancePct,
    valueTotal,
    todayScheduled: isScheduledOn(habit, today),
    todayCompleted: done.has(today),
  };
}

/** Estadísticas de un hábito en un período. Respeta la frecuencia programada. */
export function computeHabitStats(habit: HabitConfig, entries: HabitEntryLike[], opts: HabitStatsOptions): HabitStats {
  if (habit.frequency === 'times_per_week') return weeklyStats(habit, entries, opts);
  return fixedScheduleStats(habit, entries, opts);
}

export interface HabitDayStatus {
  date: ISODate;
  scheduled: boolean;
  completed: boolean;
  value: number | null;
}

export function habitRangeStatus(habit: HabitConfig, entries: HabitEntryLike[], from: ISODate, to: ISODate): HabitDayStatus[] {
  const byDate = new Map<ISODate, HabitEntryLike>();
  for (const e of entries) byDate.set(e.date, e);
  return rangeDays(from, to).map((date) => {
    const e = byDate.get(date) ?? null;
    return {
      date,
      scheduled: isScheduledOn(habit, date),
      completed: e ? entryIsCompleted(habit, e) : false,
      value: e && e.value !== null && e.value !== undefined ? e.value : null,
    };
  });
}

/**
 * Cumplimiento agregado de varios hábitos en un período.
 * Suma apariciones completadas / esperadas. Los hábitos semanales usan su objetivo semanal.
 */
export function aggregateHabitCompliance(habits: HabitConfig[], habitIds: string[], entriesByHabit: Map<string, HabitEntryLike[]> | Record<string, HabitEntryLike[]>, opts: HabitStatsOptions): { completed: number; expected: number; pct: number | null } {
  let completed = 0;
  let expected = 0;
  habits.forEach((h, i) => {
    const id = habitIds[i];
    const entries = entriesByHabit instanceof Map ? entriesByHabit.get(id) ?? [] : entriesByHabit[id] ?? [];
    const s = computeHabitStats(h, entries, opts);
    completed += s.completedCount;
    expected += s.expectedCount;
  });
  return { completed: Math.round(completed * 10) / 10, expected: Math.round(expected * 10) / 10, pct: expected > 0 ? Math.min(100, (completed / expected) * 100) : null };
}

export interface HabitHeatCell {
  date: ISODate;
  scheduled: number;
  completed: number;
  ratio: number | null;
}

/**
 * Mapa de calor diario: proporción de hábitos de planning fijo (diarios / días concretos)
 * completados cada día. Los hábitos "veces por semana" se excluyen porque no tienen día asignado.
 */
export function habitHeatmap(habits: HabitConfig[], habitIds: string[], entriesByHabit: Record<string, HabitEntryLike[]>, from: ISODate, to: ISODate, today: ISODate): HabitHeatCell[] {
  const doneSets = habits.map((h, i) => completedDateSet(h, entriesByHabit[habitIds[i]] ?? []));
  return rangeDays(from, to).map((date) => {
    if (date > today) return { date, scheduled: 0, completed: 0, ratio: null };
    let scheduled = 0;
    let completed = 0;
    habits.forEach((h, i) => {
      if (h.frequency === 'times_per_week') return;
      if (isScheduledOn(h, date)) {
        scheduled += 1;
        if (doneSets[i].has(date)) completed += 1;
      }
    });
    return { date, scheduled, completed, ratio: scheduled > 0 ? completed / scheduled : null };
  });
}
