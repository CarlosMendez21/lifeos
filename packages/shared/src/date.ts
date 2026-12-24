// Utilidades de fecha y hora. Las fechas de día completo usan "YYYY-MM-DD".
// Las operaciones de calendario se hacen en UTC sobre la fecha civil para evitar
// desfases por horario de verano. La zona horaria solo se aplica al convertir
// "ahora" a fecha local y al construir/leer marcas de tiempo.

export type ISODate = string;
export type PeriodKey = 'day' | 'week' | 'month' | 'quarter' | 'year' | '30d' | '90d';

const MS_DAY = 86_400_000;

export function todayISO(timeZone = 'Europe/Madrid', now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Hora local actual en la zona indicada, en minutos desde medianoche. */
export function nowMinutesInZone(timeZone = 'Europe/Madrid', now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return h * 60 + m;
}

export function parseISOUtc(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addDaysISO(iso: ISODate, days: number): ISODate {
  return new Date(parseISOUtc(iso) + days * MS_DAY).toISOString().slice(0, 10);
}

/** a - b en días. */
export function diffDaysISO(a: ISODate, b: ISODate): number {
  return Math.round((parseISOUtc(a) - parseISOUtc(b)) / MS_DAY);
}

/** 0 = domingo, 1 = lunes, ..., 6 = sábado. */
export function dayOfWeekISO(iso: ISODate): number {
  return new Date(parseISOUtc(iso)).getUTCDay();
}

export function startOfWeekISO(iso: ISODate, weekStartsOn = 1): ISODate {
  const dow = dayOfWeekISO(iso);
  const diff = (dow - weekStartsOn + 7) % 7;
  return addDaysISO(iso, -diff);
}

export function endOfWeekISO(iso: ISODate, weekStartsOn = 1): ISODate {
  return addDaysISO(startOfWeekISO(iso, weekStartsOn), 6);
}

export function rangeDays(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (!from || !to || from > to) return out;
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 20000) {
    out.push(cur);
    cur = addDaysISO(cur, 1);
    guard += 1;
  }
  return out;
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function startOfMonthISO(iso: ISODate): ISODate {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonthISO(iso: ISODate): ISODate {
  const [y, m] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${iso.slice(0, 7)}-${String(last).padStart(2, '0')}`;
}

export function monthRange(key: string): { from: ISODate; to: ISODate } {
  const [y, m] = key.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` };
}

export function addMonthsToKey(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function tzOffsetMinutes(timeZone: string, date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) if (p.type !== 'literal') map[p.type] = Number(p.value);
  const asUTC = Date.UTC(map.year, map.month - 1, map.day, map.hour, map.minute, map.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}

/** Convierte una fecha + hora locales de la zona indicada a Date (UTC). */
export function zonedDateTimeToUtc(dateISO: ISODate, timeHM = '00:00', timeZone = 'Europe/Madrid'): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = timeHM.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  const off1 = tzOffsetMinutes(timeZone, new Date(guess));
  let utc = guess - off1 * 60000;
  const off2 = tzOffsetMinutes(timeZone, new Date(utc));
  if (off2 !== off1) utc = guess - off2 * 60000;
  return new Date(utc);
}

export function zonedDateTimeToISO(dateISO: ISODate, timeHM = '00:00', timeZone = 'Europe/Madrid'): string {
  return zonedDateTimeToUtc(dateISO, timeHM, timeZone).toISOString();
}

/** Devuelve la fecha y hora locales de una marca ISO UTC en la zona indicada. */
export function utcToZoned(isoDateTime: string, timeZone = 'Europe/Madrid'): { date: ISODate; time: string; minutes: number } {
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return { date: isoDateTime.slice(0, 10), time: '00:00', minutes: 0 };
  const date = todayISO(timeZone, dt);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dt);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return { date, time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, minutes: h * 60 + m };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export interface PeriodBounds {
  from: ISODate;
  to: ISODate;
  prevFrom: ISODate;
  prevTo: ISODate;
  days: number;
  label: string;
}

/** Límites del período y del período anterior equivalente (misma duración en días). */
export function periodBounds(period: PeriodKey, today: ISODate, weekStartsOn = 1): PeriodBounds {
  let from: ISODate;
  let to: ISODate = today;
  let label: string;
  switch (period) {
    case 'day':
      from = today;
      label = 'Hoy';
      break;
    case 'week':
      from = startOfWeekISO(today, weekStartsOn);
      label = 'Esta semana';
      break;
    case 'month':
      from = startOfMonthISO(today);
      label = 'Este mes';
      break;
    case 'quarter': {
      const [y, m] = today.split('-').map(Number);
      const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
      from = `${y}-${String(qStartMonth).padStart(2, '0')}-01`;
      label = 'Este trimestre';
      break;
    }
    case 'year':
      from = `${today.slice(0, 4)}-01-01`;
      label = 'Este año';
      break;
    case '30d':
      from = addDaysISO(today, -29);
      label = 'Últimos 30 días';
      break;
    case '90d':
      from = addDaysISO(today, -89);
      label = 'Últimos 90 días';
      break;
    default:
      from = addDaysISO(today, -6);
      label = 'Período';
  }
  const days = diffDaysISO(to, from) + 1;
  const prevTo = addDaysISO(from, -1);
  const prevFrom = addDaysISO(prevTo, -(days - 1));
  return { from, to, prevFrom, prevTo, days, label };
}

export const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: 'day', label: 'Hoy' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'year', label: 'Año' },
  { value: '30d', label: '30 días' },
  { value: '90d', label: '90 días' },
];
