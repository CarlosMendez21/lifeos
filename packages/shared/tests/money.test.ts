import { describe, expect, it } from 'vitest';
import { formatCents, formatCentsCompact, formatPercent, parseAmountToCents, sumCents } from '../src/money';

describe('parseAmountToCents', () => {
  it('acepta coma y punto como separador decimal', () => {
    expect(parseAmountToCents('12,50')).toBe(1250);
    expect(parseAmountToCents('12.50')).toBe(1250);
    expect(parseAmountToCents('12,5')).toBe(1250);
    expect(parseAmountToCents('0,01')).toBe(1);
    expect(parseAmountToCents('10')).toBe(1000);
    expect(parseAmountToCents('1234')).toBe(123400);
  });

  it('interpreta separadores de miles', () => {
    expect(parseAmountToCents('1.234,56')).toBe(123456);
    expect(parseAmountToCents('1,234.56')).toBe(123456);
    expect(parseAmountToCents('1.234')).toBe(123400);
    expect(parseAmountToCents('1.234.567')).toBe(123456700);
    expect(parseAmountToCents('1.234.567,89')).toBe(123456789);
  });

  it('redondea al céntimo más cercano sin errores de coma flotante', () => {
    expect(parseAmountToCents('0,999')).toBe(100);
    expect(parseAmountToCents('0.005')).toBe(1);
    expect(parseAmountToCents(19.99)).toBe(1999);
    expect(parseAmountToCents(0.1 + 0.2)).toBe(30);
  });

  it('gestiona signos, símbolos y entradas inválidas', () => {
    expect(parseAmountToCents('-12,34')).toBe(-1234);
    expect(parseAmountToCents(' 25,00 € ')).toBe(2500);
    expect(parseAmountToCents('')).toBeNull();
    expect(parseAmountToCents('abc')).toBeNull();
    expect(parseAmountToCents('12,34,56')).toBeNull();
    expect(parseAmountToCents('1.23.4')).toBeNull();
    expect(parseAmountToCents(null)).toBeNull();
  });
});

describe('formato y sumas', () => {
  it('suma céntimos', () => {
    expect(sumCents([100, 250, -50])).toBe(300);
    expect(sumCents([])).toBe(0);
  });

  it('formatea importes en euros', () => {
    const s = formatCents(1234567, 'EUR', 'es-ES');
    expect(s.replace(/\u00a0/g, ' ')).toContain('12.345,67');
    expect(s).toContain('€');
    const compact = formatCentsCompact(1234500, 'EUR', 'es-ES');
    expect(compact.replace(/\u00a0/g, ' ')).toContain('12.345');
    expect(compact).not.toContain(',00');
  });

  it('formatea porcentajes y valores ausentes', () => {
    expect(formatPercent(83.4)).toBe('83 %');
    expect(formatPercent(12.345, 1)).toBe('12,3 %');
    expect(formatPercent(null)).toBe('—');
  });
});
