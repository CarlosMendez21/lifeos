// Importes monetarios en enteros (céntimos / unidades menores). Sin coma flotante.

export function sumCents(values: number[]): number {
  return values.reduce((acc, v) => acc + Math.round(v || 0), 0);
}

/**
 * Convierte una entrada de texto o número a céntimos enteros.
 * Acepta "1234,56", "1234.56", "1.234,56" y "1,234.56".
 * Si solo hay un separador seguido de exactamente 3 dígitos (p. ej. "1.234"),
 * se interpreta como separador de miles. Devuelve null si la entrada no es válida.
 */
export function parseAmountToCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    return Math.round(input * 100);
  }
  let s = String(input).trim().replace(/\s/g, '').replace(/€|\$/g, '');
  if (!s) return null;
  let sign = 1;
  if (s.startsWith('-')) {
    sign = -1;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  if (!/^[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) return null;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let decimalSep: '.' | ',' | null = null;

  if (lastDot >= 0 && lastComma >= 0) {
    decimalSep = lastDot > lastComma ? '.' : ',';
    const thousandsSep = decimalSep === '.' ? ',' : '.';
    s = s.split(thousandsSep).join('');
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) {
      // Varios separadores iguales: solo son miles si todos los grupos tienen 3 dígitos (1.234.567).
      const validGroups = parts[0].length >= 1 && parts[0].length <= 3 && parts.slice(1).every((p) => p.length === 3);
      if (!validGroups) return null;
      s = parts.join('');
    } else {
      const [intPart, fracPart] = parts;
      if (fracPart.length === 3 && intPart.length >= 1 && intPart.length <= 3 && intPart !== '0') {
        s = intPart + fracPart; // separador de miles
      } else {
        decimalSep = sep;
      }
    }
  }

  if (decimalSep && s.includes(decimalSep)) {
    const idx = s.lastIndexOf(decimalSep);
    s = s.slice(0, idx).replace(/[.,]/g, '') + '.' + s.slice(idx + 1);
  }
  s = s.replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  const frac2 = (frac + '00').slice(0, 2);
  let cents = Number(whole) * 100 + Number(frac2);
  if (frac.length > 2 && Number(frac[2]) >= 5) cents += 1;
  if (!Number.isSafeInteger(cents)) return null;
  return sign * cents;
}

export function centsToNumber(cents: number): number {
  return Math.round(cents) / 100;
}

export function formatCents(cents: number, currency = 'EUR', locale = 'es-ES', withSymbol = true): string {
  const value = centsToNumber(cents);
  try {
    return new Intl.NumberFormat(locale, {
      style: withSymbol ? 'currency' : 'decimal',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** Formato compacto para ejes y tarjetas: 1.250 € (sin decimales si es entero). */
export function formatCentsCompact(cents: number, currency = 'EUR', locale = 'es-ES'): string {
  const value = centsToNumber(cents);
  const hasDecimals = Math.abs(cents % 100) > 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: hasDecimals ? 2 : 0,
    }).format(value);
  } catch {
    return `${value.toFixed(hasDecimals ? 2 : 0)} ${currency}`;
  }
}

export function formatNumber(value: number, locale = 'es-ES', maximumFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
  } catch {
    return String(value);
  }
}

export function formatPercent(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals).replace('.', ',')} %`;
}
