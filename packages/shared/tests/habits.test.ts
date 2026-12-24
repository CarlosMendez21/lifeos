import { describe, expect, it } from 'vitest';
import {
  aggregateHabitCompliance,
  computeHabitStats,
  entryIsCompleted,
  evaluateHabitValue,
  habitHeatmap,
  habitRangeStatus,
  isScheduledOn,
  parseDays,
  serializeDays,
  type HabitConfig,
  type HabitEntryLike,
} from '../src/habits';

const daily = (over: Partial<HabitConfig> = {}): HabitConfig => ({
  frequency: 'daily',
  daysOfWeek: '1,2,3,4,5,6,0',
  startDate: '2026-12-07',
  goalType: 'binary',
  ...over,
});

describe('programación de hábitos', () => {
  it('serializa y parsea días en orden de lunes a domingo', () => {
    expect(serializeDays([0, 3, 1, 3])).toBe('1,3,0');
    expect(parseDays('1,3,0')).toEqual([1, 3, 0]);
    expect(parseDays('')).toEqual([]);
    expect(parseDays('9,x,2')).toEqual([2]);
  });

  it('no programa antes de la fecha de inicio', () => {
    expect(isScheduledOn(daily({ startDate: '2026-12-10' }), '2026-12-09')).toBe(false);
    expect(isScheduledOn(daily({ startDate: '2026-12-10' }), '2026-12-10')).toBe(true);
  });

  it('solo programa los días seleccionados (2026-12-07 es lunes)', () => {
    const h = daily({ frequency: 'specific_days', daysOfWeek: '1,3,5' });
    expect(isScheduledOn(h, '2026-12-07')).toBe(true); // lunes
    expect(isScheduledOn(h, '2026-12-08')).toBe(false); // martes
    expect(isScheduledOn(h, '2026-12-09')).toBe(true); // miércoles
    expect(isScheduledOn(h, '2026-12-13')).toBe(false); // domingo
  });

  it('los hábitos semanales aceptan cualquier día', () => {
    const h = daily({ frequency: 'times_per_week', perWeek: 3 });
    expect(isScheduledOn(h, '2026-12-09')).toBe(true);
  });
});

describe('evaluación de objetivos', () => {
  it('objetivo numérico con mínimo y máximo', () => {
    const h = { goalType: 'numeric', targetValue: 2, minValue: 2, maxValue: 4 };
    expect(evaluateHabitValue(h, 2)).toBe(true);
    expect(evaluateHabitValue(h, 1.99)).toBe(false);
    expect(evaluateHabitValue(h, 4)).toBe(true);
    expect(evaluateHabitValue(h, 5)).toBe(false);
    expect(evaluateHabitValue(h, null)).toBe(false);
  });

  it('objetivo numérico solo con máximo (hábito de límite)', () => {
    const h = { goalType: 'numeric', targetValue: null, minValue: null, maxValue: 2 };
    expect(evaluateHabitValue(h, 0)).toBe(true);
    expect(evaluateHabitValue(h, 2)).toBe(true);
    expect(evaluateHabitValue(h, 2.5)).toBe(false);
  });

  it('binario depende de completed', () => {
    const h = { goalType: 'binary', targetValue: null, minValue: null, maxValue: null };
    expect(entryIsCompleted({ ...daily(), ...h }, { date: '2026-12-07', completed: true })).toBe(true);
    expect(entryIsCompleted({ ...daily(), ...h }, { date: '2026-12-07', completed: false })).toBe(false);
  });

  it('numérico usa el valor registrado', () => {
    const h = daily({ goalType: 'duration', targetValue: 30, minValue: 30 });
    expect(entryIsCompleted(h, { date: '2026-12-07', completed: false, value: 45 })).toBe(true);
    expect(entryIsCompleted(h, { date: '2026-12-07', completed: false, value: 20 })).toBe(false);
  });
});

describe('rachas y cumplimiento — hábitos diarios', () => {
  const entries = (dates: string[]): HabitEntryLike[] => dates.map((date) => ({ date, completed: true }));

  it('cuenta la racha diaria y no rompe la racha si hoy está pendiente', () => {
    const h = daily({ startDate: '2026-12-01' });
    const e = entries(['2026-12-20', '2026-12-21']);
    const stats = computeHabitStats(h, e, { from: '2026-12-14', to: '2026-12-22', today: '2026-12-22' });
    expect(stats.currentStreak).toBe(2);
    expect(stats.bestStreak).toBe(2);
    expect(stats.streakUnit).toBe('días');
    expect(stats.compliancePct).toBeCloseTo((2 / 9) * 100, 5);
    expect(stats.todayScheduled).toBe(true);
    expect(stats.todayCompleted).toBe(false);
  });

  it('rompe la racha con un día programado incumplido', () => {
    const h = daily({ startDate: '2026-12-01' });
    const e = entries(['2026-12-19', '2026-12-20', '2026-12-22']);
    const stats = computeHabitStats(h, e, { from: '2026-12-19', to: '2026-12-22', today: '2026-12-22' });
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(2);
    expect(stats.completedCount).toBe(3);
    expect(stats.scheduledDays).toBe(4);
    expect(stats.compliancePct).toBe(75);
  });

  it('sin datos en el período el cumplimiento es no aplicable (null)', () => {
    const h = daily({ startDate: '2026-12-20' });
    const stats = computeHabitStats(h, [], { from: '2026-12-01', to: '2026-12-10', today: '2026-12-10' });
    expect(stats.scheduledDays).toBe(0);
    expect(stats.compliancePct).toBeNull();
    expect(stats.currentStreak).toBe(0);
  });

  it('registros futuros no alteran el cálculo', () => {
    const h = daily({ startDate: '2026-12-01' });
    const e = entries(['2026-12-20', '2026-12-21', '2026-12-25']);
    const stats = computeHabitStats(h, e, { from: '2026-12-20', to: '2026-12-25', today: '2026-12-22' });
    expect(stats.currentStreak).toBe(2);
    expect(stats.completedCount).toBe(2);
  });
});

describe('rachas y cumplimiento — días concretos', () => {
  const h = daily({ frequency: 'specific_days', daysOfWeek: '1,3,5', startDate: '2026-12-07' });

  it('no penaliza los días no programados', () => {
    const e: HabitEntryLike[] = ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14'].map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-14', today: '2026-12-14' });
    expect(stats.currentStreak).toBe(4);
    expect(stats.bestStreak).toBe(4);
    expect(stats.streakUnit).toBe('sesiones');
    expect(stats.scheduledDays).toBe(4);
    expect(stats.compliancePct).toBe(100);
  });

  it('una sesión programada incumplida rompe la racha', () => {
    const e: HabitEntryLike[] = ['2026-12-07', '2026-12-09', '2026-12-14'].map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-14', today: '2026-12-14' });
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(2);
    expect(stats.scheduledDays).toBe(4);
    expect(stats.completedCount).toBe(3);
    expect(stats.compliancePct).toBe(75);
  });

  it('hoy programado y pendiente no rompe la racha', () => {
    const e: HabitEntryLike[] = ['2026-12-07', '2026-12-09', '2026-12-11'].map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-14', today: '2026-12-14' });
    expect(stats.currentStreak).toBe(3);
    expect(stats.todayScheduled).toBe(true);
    expect(stats.todayCompleted).toBe(false);
  });
});

describe('rachas y cumplimiento — veces por semana', () => {
  const h = daily({ frequency: 'times_per_week', perWeek: 3, startDate: '2026-12-07' });
  const week1 = ['2026-12-07', '2026-12-08', '2026-12-09'];
  const week2 = ['2026-12-14', '2026-12-15'];

  it('cuenta semanas consecutivas que cumplen el objetivo', () => {
    const e = week1.map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-16', today: '2026-12-16' });
    expect(stats.currentStreak).toBe(1);
    expect(stats.bestStreak).toBe(1);
    expect(stats.streakUnit).toBe('semanas');
  });

  it('la semana en curso incompleta no rompe la racha', () => {
    const e = [...week1, ...week2].map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-16', today: '2026-12-16' });
    expect(stats.currentStreak).toBe(1);
    expect(stats.compliancePct).toBeCloseTo(((1 + Math.min(1, 2 / 3)) / 2) * 100, 5);
  });

  it('al cumplir la semana en curso la racha sube', () => {
    const e = [...week1, ...week2, '2026-12-16'].map((date) => ({ date, completed: true }));
    const stats = computeHabitStats(h, e, { from: '2026-12-07', to: '2026-12-16', today: '2026-12-16' });
    expect(stats.currentStreak).toBe(2);
    expect(stats.bestStreak).toBe(2);
    expect(stats.compliancePct).toBe(100);
    expect(stats.todayCompleted).toBe(true);
  });
});

describe('estado por rango, heatmap y agregado', () => {
  it('devuelve el estado diario con días programados', () => {
    const h = daily({ frequency: 'specific_days', daysOfWeek: '1,3', startDate: '2026-12-07' });
    const statuses = habitRangeStatus(h, [{ date: '2026-12-09', completed: true }], '2026-12-07', '2026-12-13');
    expect(statuses).toHaveLength(7);
    expect(statuses[0]).toMatchObject({ date: '2026-12-07', scheduled: true, completed: false });
    expect(statuses[1]).toMatchObject({ date: '2026-12-08', scheduled: false });
    expect(statuses[2]).toMatchObject({ date: '2026-12-09', scheduled: true, completed: true });
  });

  it('el heatmap excluye hábitos semanales y días futuros', () => {
    const h1 = daily({ startDate: '2026-12-07' });
    const h2 = daily({ frequency: 'times_per_week', perWeek: 2, startDate: '2026-12-07' });
    const cells = habitHeatmap([h1, h2], ['a', 'b'], { a: [{ date: '2026-12-08', completed: true }], b: [{ date: '2026-12-08', completed: true }] }, '2026-12-07', '2026-12-09', '2026-12-08');
    expect(cells[0]).toMatchObject({ date: '2026-12-07', scheduled: 1, completed: 0, ratio: 0 });
    expect(cells[1]).toMatchObject({ date: '2026-12-08', scheduled: 1, completed: 1, ratio: 1 });
    expect(cells[2]).toMatchObject({ date: '2026-12-09', scheduled: 0, ratio: null });
  });

  it('agrega cumplimiento de varios hábitos', () => {
    const h1 = daily({ startDate: '2026-12-07' });
    const h2 = daily({ frequency: 'specific_days', daysOfWeek: '1,3,5', startDate: '2026-12-07' });
    const agg = aggregateHabitCompliance([h1, h2], ['a', 'b'], { a: [{ date: '2026-12-07', completed: true }, { date: '2026-12-08', completed: true }], b: [{ date: '2026-12-07', completed: true }] }, { from: '2026-12-07', to: '2026-12-09', today: '2026-12-09' });
    // h1: 2/3; h2: 2 programados (7 y 9), 1 completado -> 1/2
    expect(agg.completed).toBe(3);
    expect(agg.expected).toBe(5);
    expect(agg.pct).toBe(60);
  });
});
