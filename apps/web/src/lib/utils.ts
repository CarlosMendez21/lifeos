import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { addDaysISO, diffDaysISO, parseISOUtc, utcToZoned, zonedDateTimeToISO } from '@lifeos/shared';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function isoToUtcDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

/** Formatea 'YYYY-MM-DD' según el formato preferido (dd/MM/yyyy, yyyy-MM-dd, MM/dd/yyyy). */
export function formatISODate(iso: string | null | undefined, format = 'dd/MM/yyyy'): string {
  if (!iso) return '—';
  const date = iso.slice(0, 10);
  const [y, m, d] = date.split('-');
  if (!y || !m || !d) return date;
  if (format === 'yyyy-MM-dd') return `${y}-${m}-${d}`;
  if (format === 'MM/dd/yyyy') return `${m}/${d}/${y}`;
  return `${d}/${m}/${y}`;
}

export function formatDateLong(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(isoToUtcDate(iso));
  } catch {
    return iso;
  }
}

export function formatDateMedium(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(isoToUtcDate(iso)).replace('.', '');
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(isoToUtcDate(iso)).replace('.', '');
  } catch {
    return iso;
  }
}

export function weekdayShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' }).format(isoToUtcDate(iso)).replace('.', '');
  } catch {
    return iso;
  }
}

export function formatDateTimeLocal(isoUtc: string | null | undefined, tz: string): string {
  if (!isoUtc) return '—';
  const dt = new Date(isoUtc);
  if (Number.isNaN(dt.getTime())) return isoUtc;
  const { date, time } = utcToZoned(isoUtc, tz);
  return `${formatISODate(date)} ${time}`;
}

/** Texto relativo: Hoy, Mañana, Ayer o "en N días" / "hace N días". */
export function relativeDayLabel(iso: string, today: string): string {
  const d = diffDaysISO(iso, today);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  if (d < 0) return `Hace ${-d} días`;
  return `En ${d} días`;
}

export function dueLabel(iso: string | null | undefined, today: string): string {
  if (!iso) return 'Sin fecha';
  const d = diffDaysISO(iso, today);
  if (d < 0) return `Vencida hace ${-d} d`;
  if (d === 0) return 'Vence hoy';
  if (d === 1) return 'Vence mañana';
  return `En ${d} días`;
}

/** Minutos → "2 h 30 min". */
export function hm(minutes: number | null | undefined): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} h`;
  return `${h} h ${r} min`;
}

export function initials(name: string | null | undefined): string {
  const clean = (name || '').trim();
  if (!clean) return 'L';
  const parts = clean.split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('');
}

/** Convierte texto de input numérico a número o null (acepta coma decimal). */
export function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const s = String(value).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Valor para input datetime-local a partir de una marca ISO UTC. */
export function isoToLocalInput(isoUtc: string | null | undefined, tz: string): string {
  if (!isoUtc) return '';
  const dt = new Date(isoUtc);
  if (Number.isNaN(dt.getTime())) return isoUtc.slice(0, 16);
  const { date, time } = utcToZoned(isoUtc, tz);
  return `${date}T${time}`;
}

/** Valor de input datetime-local (hora local de la zona) → ISO UTC. */
export function localInputToISO(value: string, tz: string): string {
  if (!value) return '';
  const [date, time = '00:00'] = value.split('T');
  return zonedDateTimeToISO(date, time.slice(0, 5), tz);
}

export function todayWithOffset(offsetDays: number): string {
  return addDaysISO(new Date().toISOString().slice(0, 10), offsetDays);
}

export function pctLabel(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${Math.round(value)} %`;
}

export function signedKg(value: number | null | undefined, unit = 'kg'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  const converted = unit === 'lb' ? value * 2.2046226218 : value;
  const rounded = Math.round(converted * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${String(rounded).replace('.', ',')} ${unit}`;
}

export function kgFromUnit(value: number, unit: string): number {
  return unit === 'lb' ? value / 2.2046226218 : value;
}

export function unitFromKg(kg: number, unit: string): number {
  return unit === 'lb' ? kg * 2.2046226218 : kg;
}

export function weightLabel(kg: number | null | undefined, unit = 'kg', decimals = 1): string {
  if (kg === null || kg === undefined || !Number.isFinite(kg)) return '—';
  const v = unitFromKg(kg, unit);
  return `${v.toLocaleString('es-ES', { maximumFractionDigits: decimals, minimumFractionDigits: 0 })} ${unit}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Ha ocurrido un error inesperado.';
}

export { parseISOUtc };
