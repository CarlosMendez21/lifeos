import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  addMonthsToKey,
  dayOfWeekISO,
  diffDaysISO,
  endOfMonthISO,
  endOfWeekISO,
  isValidISODate,
  minutesToTime,
  monthRange,
  periodBounds,
  rangeDays,
  startOfMonthISO,
  startOfWeekISO,
  timeToMinutes,
  todayISO,
  utcToZoned,
  zonedDateTimeToISO,
} from '../src/date';
import { bucketSumByDay, linearTrend, movingAverage, pctChange, percentage, weightedAverage } from '../src/analytics';
import { habitSchema, financialTransactionSchema, workoutSessionSchema } from '../src/schemas';

describe('fechas ISO', () => {
  it('suma y resta días cruzando meses y años', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysISO('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysISO('2028-03-01', -1)).toBe('2028-02-29');
    expect(diffDaysISO('2026-12-31', '2026-12-01')).toBe(30);
  });

  it('calcula día de la semana y límites de semana', () => {
    expect(dayOfWeekISO('2026-12-07')).toBe(1); // lunes
    expect(dayOfWeekISO('2026-12-13')).toBe(0); // domingo
    expect(startOfWeekISO('2026-12-10', 1)).toBe('2026-12-07');
    expect(endOfWeekISO('2026-12-10', 1)).toBe('2026-12-13');
    expect(startOfWeekISO('2026-12-13', 0)).toBe('2026-12-13');
  });

  it('rangos de meses y meses', () => {
    expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(startOfMonthISO('2026-12-24')).toBe('2026-12-01');
    expect(endOfMonthISO('2026-12-24')).toBe('2026-12-31');
    expect(addMonthsToKey('2026-12', 1)).toBe('2027-01');
    expect(addMonthsToKey('2026-01', -1)).toBe('2025-12');
  });

  it('valida fechas', () => {
    expect(isValidISODate('2026-02-28')).toBe(true);
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('24/12/2026')).toBe(false);
  });

  it('genera rangos inclusivos', () => {
    expect(rangeDays('2026-12-24', '2026-12-26')).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
    expect(rangeDays('2026-12-26', '2026-12-24')).toEqual([]);
  });

  it('convierte horas', () => {
    expect(timeToMinutes('02:30')).toBe(150);
    expect(minutesToTime(150)).toBe('02:30');
    expect(minutesToTime(1440)).toBe('00:00');
  });
});

describe('zona horaria Europe/Madrid', () => {
  it('aplica horario de invierno y de verano', () => {
    expect(zonedDateTimeToISO('2026-01-15', '10:00', 'Europe/Madrid')).toBe('2026-01-15T09:00:00.000Z');
    expect(zonedDateTimeToISO('2026-07-01', '10:00', 'Europe/Madrid')).toBe('2026-07-01T08:00:00.000Z');
  });

  it('hace el camino inverso', () => {
    expect(utcToZoned('2026-07-01T08:00:00.000Z', 'Europe/Madrid')).toMatchObject({ date: '2026-07-01', time: '10:00', minutes: 600 });
    expect(utcToZoned('2026-12-31T23:30:00.000Z', 'Europe/Madrid')).toMatchObject({ date: '2027-01-01', time: '00:30' });
  });

  it('obtiene la fecha de hoy en la zona indicada', () => {
    const instant = new Date('2026-12-24T23:30:00.000Z');
    expect(todayISO('Europe/Madrid', instant)).toBe('2026-12-25');
    expect(todayISO('UTC', instant)).toBe('2026-12-24');
  });
});

describe('límites de período', () => {
  it('semana en curso y período anterior de igual duración', () => {
    const b = periodBounds('week', '2026-12-10', 1);
    expect(b.from).toBe('2026-12-07');
    expect(b.to).toBe('2026-12-10');
    expect(b.days).toBe(4);
    expect(b.prevTo).toBe('2026-12-06');
    expect(b.prevFrom).toBe('2026-12-03');
  });

  it('mes, trimestre, año y últimos 30 días', () => {
    expect(periodBounds('month', '2026-12-24', 1)).toMatchObject({ from: '2026-12-01', to: '2026-12-24' });
    expect(periodBounds('quarter', '2026-12-24', 1).from).toBe('2026-10-01');
    expect(periodBounds('year', '2026-12-24', 1).from).toBe('2026-01-01');
    const d30 = periodBounds('30d', '2026-12-24', 1);
    expect(d30.from).toBe('2026-11-25');
    expect(d30.days).toBe(30);
    expect(d30.prevTo).toBe('2026-11-24');
  });
});

describe('analítica', () => {
  it('porcentajes y cambios', () => {
    expect(percentage(1, 4)).toBe(25);
    expect(percentage(1, 0)).toBeNull();
    expect(pctChange(120, 100)).toBe(20);
    expect(pctChange(100, 0)).toBeNull();
    expect(pctChange(50, 100)).toBe(-50);
  });

  it('media ponderada', () => {
    expect(weightedAverage([{ value: 8, weight: 2 }, { value: 5, weight: 1 }])).toBe(7);
    expect(weightedAverage([{ value: 8, weight: 0 }])).toBeNull();
  });

  it('media móvil', () => {
    expect(movingAverage([1, 2, 3, 4], 2)).toEqual([1, 1.5, 2.5, 3.5]);
    expect(movingAverage([null, 4, null], 2)).toEqual([null, 4, 4]);
  });

  it('agrega por día distinguiendo días sin datos (valor 0)', () => {
    const out = bucketSumByDay([{ date: '2026-12-07', value: 30 }, { date: '2026-12-07', value: 20 }, { date: '2026-12-09', value: 45 }], '2026-12-07', '2026-12-09');
    expect(out).toEqual([
      { date: '2026-12-07', value: 50 },
      { date: '2026-12-08', value: 0 },
      { date: '2026-12-09', value: 45 },
    ]);
  });

  it('tendencia lineal descriptiva', () => {
    expect(linearTrend([1, 2, 3, 4]).direction).toBe('up');
    expect(linearTrend([4, 3, 2, 1]).direction).toBe('down');
    expect(linearTrend([5, 5, 5]).direction).toBe('flat');
    expect(linearTrend([7]).direction).toBe('flat');
  });
});

describe('validaciones Zod', () => {
  it('rechaza un hábito con color inválido o sin nombre', () => {
    const bad = { name: '', category: 'health', icon: 'check', color: 'rojo', startDate: '2026-12-24', frequency: 'daily', goalType: 'binary' };
    const res = habitSchema.safeParse(bad);
    expect(res.success).toBe(false);
  });

  it('acepta un hábito válido y rechaza fechas mal formadas', () => {
    const ok = habitSchema.safeParse({ name: 'Beber agua', category: 'health', icon: 'droplet', color: '#16B8A6', startDate: '2026-12-24', frequency: 'daily', goalType: 'numeric', minValue: 2, unit: 'L' });
    expect(ok.success).toBe(true);
    const bad = habitSchema.safeParse({ name: 'Beber agua', category: 'health', icon: 'droplet', color: '#16B8A6', startDate: '24-12-2026', frequency: 'daily', goalType: 'binary' });
    expect(bad.success).toBe(false);
  });

  it('rechaza importes negativos o no enteros', () => {
    const base = { type: 'expense', date: '2026-12-24', amountCents: 1250 };
    expect(financialTransactionSchema.safeParse(base).success).toBe(true);
    expect(financialTransactionSchema.safeParse({ ...base, amountCents: 0 }).success).toBe(false);
    expect(financialTransactionSchema.safeParse({ ...base, amountCents: 12.5 }).success).toBe(false);
  });

  it('valida sesiones de entrenamiento', () => {
    const ok = workoutSessionSchema.safeParse({ date: '2026-12-24', type: 'strength', exercises: [{ exerciseId: 'x', sets: [{ reps: 5, weight: 100 }] }] });
    expect(ok.success).toBe(true);
    const bad = workoutSessionSchema.safeParse({ date: '2026-12-24', type: 'strength', exercises: [{ sets: [{ reps: -1, weight: 100 }] }] });
    expect(bad.success).toBe(false);
  });
});
