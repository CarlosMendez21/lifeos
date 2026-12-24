import { addDaysISO, dayOfWeekISO, startOfWeekISO, type ISODate } from './date';

export function percentage(part: number, total: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return null;
  return (part / total) * 100;
}

export function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** Cambio porcentual. Devuelve null si no hay base de comparación (previous = 0). */
export function pctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function weightedAverage(items: { value: number; weight: number }[]): number | null {
  let totalWeight = 0;
  let acc = 0;
  for (const it of items) {
    if (!Number.isFinite(it.value) || !Number.isFinite(it.weight) || it.weight <= 0) continue;
    acc += it.value * it.weight;
    totalWeight += it.weight;
  }
  return totalWeight > 0 ? acc / totalWeight : null;
}

export function movingAverage(values: (number | null)[], window: number): (number | null)[] {
  const w = Math.max(1, Math.floor(window));
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - w + 1), i + 1).filter((v): v is number => v !== null && Number.isFinite(v));
    if (slice.length === 0) return null;
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}

export interface DatedValue {
  date: ISODate;
  value: number;
}

export function bucketSumByDay(
  records: DatedValue[],
  from: ISODate,
  to: ISODate,
  mode: 'sum' | 'avg' = 'sum',
): DatedValue[] {
  const map = new Map<string, { sum: number; count: number }>();
  for (const r of records) {
    if (r.date < from || r.date > to) continue;
    const cur = map.get(r.date) ?? { sum: 0, count: 0 };
    cur.sum += r.value;
    cur.count += 1;
    map.set(r.date, cur);
  }
  const out: DatedValue[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 20000) {
    const e = map.get(cur);
    if (mode === 'avg') {
      out.push({ date: cur, value: e && e.count > 0 ? e.sum / e.count : 0 });
    } else {
      out.push({ date: cur, value: e ? e.sum : 0 });
    }
    cur = addDaysISO(cur, 1);
    guard += 1;
  }
  return out;
}

export interface WeeklyValue {
  weekStart: ISODate;
  value: number;
}

export function bucketByWeek(records: DatedValue[], weekStartsOn = 1, mode: 'sum' | 'avg' = 'sum'): WeeklyValue[] {
  const map = new Map<string, { sum: number; count: number }>();
  for (const r of records) {
    const key = startOfWeekISO(r.date, weekStartsOn);
    const cur = map.get(key) ?? { sum: 0, count: 0 };
    cur.sum += r.value;
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, v]) => ({ weekStart, value: mode === 'avg' ? (v.count ? v.sum / v.count : 0) : v.sum }));
}

export interface MonthlyValue {
  month: string;
  value: number;
}

export function bucketByMonth(records: DatedValue[], mode: 'sum' | 'avg' = 'sum'): MonthlyValue[] {
  const map = new Map<string, { sum: number; count: number }>();
  for (const r of records) {
    const key = r.date.slice(0, 7);
    const cur = map.get(key) ?? { sum: 0, count: 0 };
    cur.sum += r.value;
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, value: mode === 'avg' ? (v.count ? v.sum / v.count : 0) : v.sum }));
}

export type Granularity = 'day' | 'week' | 'month';

/** Agrupa una serie diaria en días, semanas (lunes por defecto) o meses. */
export function aggregateSeries(
  daily: DatedValue[],
  granularity: Granularity,
  mode: 'sum' | 'avg' = 'sum',
  weekStartsOn = 1,
): { key: string; value: number }[] {
  if (granularity === 'day') return daily.map((d) => ({ key: d.date, value: d.value }));
  if (granularity === 'week') {
    return bucketByWeek(daily, weekStartsOn, mode).map((w) => ({ key: w.weekStart, value: w.value }));
  }
  return bucketByMonth(daily, mode).map((m) => ({ key: m.month, value: m.value }));
}

/** Tendencia por regresión lineal simple sobre los valores (sin tratar causas). */
export function linearTrend(values: number[]): { slope: number; direction: 'up' | 'down' | 'flat' } {
  const n = values.length;
  if (n < 2) return { slope: 0, direction: 'flat' };
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const amplitude = Math.max(...values.map(Math.abs), 1);
  const direction = Math.abs(slope) < amplitude * 0.01 ? 'flat' : slope > 0 ? 'up' : 'down';
  return { slope, direction };
}

export function weekdayDistribution(records: DatedValue[]): number[] {
  const totals = [0, 0, 0, 0, 0, 0, 0];
  for (const r of records) totals[dayOfWeekISO(r.date)] += r.value;
  return totals;
}

export function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 10;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const f = value / base;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * base;
}
