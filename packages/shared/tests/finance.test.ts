import { describe, expect, it } from 'vitest';
import {
  budgetStatus,
  cashflowByMonth,
  categoryTotals,
  computePosition,
  summarizePortfolio,
  summarizeTransactions,
  type TransactionLike,
} from '../src/finance';

const txns: TransactionLike[] = [
  { type: 'income', amountCents: 200000, date: '2026-11-01', categoryId: 'in1' },
  { type: 'expense', amountCents: 50000, date: '2026-11-05', categoryId: 'c1' },
  { type: 'expense', amountCents: 15000, date: '2026-11-20', categoryId: 'c2' },
  { type: 'income', amountCents: 100000, date: '2026-12-01', categoryId: 'in1' },
  { type: 'expense', amountCents: 25000, date: '2026-12-03', categoryId: 'c1' },
  { type: 'expense', amountCents: 25000, date: '2026-12-04', categoryId: null },
];

describe('resumen de movimientos', () => {
  it('calcula ingresos, gastos, balance y tasa de ahorro', () => {
    const s = summarizeTransactions(txns);
    expect(s.incomeCents).toBe(300000);
    expect(s.expenseCents).toBe(115000);
    expect(s.balanceCents).toBe(185000);
    expect(s.count).toBe(6);
    expect(s.savingsRatePct).toBeCloseTo((185000 / 300000) * 100, 5);
  });

  it('sin ingresos la tasa de ahorro no es aplicable', () => {
    const s = summarizeTransactions([{ type: 'expense', amountCents: 1000, date: '2026-12-01' }]);
    expect(s.incomeCents).toBe(0);
    expect(s.balanceCents).toBe(-1000);
    expect(s.savingsRatePct).toBeNull();
  });

  it('ignora tipos desconocidos y usa importes absolutos', () => {
    const s = summarizeTransactions([
      { type: 'expense', amountCents: -500, date: '2026-12-01' },
      { type: 'transfer', amountCents: 9999, date: '2026-12-01' },
    ]);
    expect(s.expenseCents).toBe(500);
    expect(s.incomeCents).toBe(0);
  });
});

describe('series y categorías', () => {
  it('agrupa el flujo por mes en orden cronológico', () => {
    const months = cashflowByMonth(txns);
    expect(months).toHaveLength(2);
    expect(months[0]).toEqual({ month: '2026-11', incomeCents: 200000, expenseCents: 65000, netCents: 135000 });
    expect(months[1]).toEqual({ month: '2026-12', incomeCents: 100000, expenseCents: 50000, netCents: 50000 });
  });

  it('distribuye gastos por categoría con porcentajes', () => {
    const dec = txns.filter((t) => t.date.startsWith('2026-12'));
    const totals = categoryTotals(dec, 'expense');
    expect(totals[0]).toMatchObject({ categoryId: 'c1', totalCents: 25000, count: 1, pct: 50 });
    expect(totals[1]).toMatchObject({ categoryId: null, totalCents: 25000, pct: 50 });
  });

  it('estado de presupuesto', () => {
    expect(budgetStatus(10000, 4000)).toMatchObject({ pct: 40, remainingCents: 6000, over: false, overByCents: 0 });
    const over = budgetStatus(10000, 12500);
    expect(over.over).toBe(true);
    expect(over.overByCents).toBe(2500);
    expect(over.remainingCents).toBe(-2500);
    expect(budgetStatus(0, 100).pct).toBeNull();
  });
});

describe('posiciones de inversión (precio medio ponderado)', () => {
  const baseTxns = [
    { date: '2026-01-10', type: 'buy', quantity: 10, unitPriceCents: 1000, commissionsCents: 100, currency: 'EUR' },
    { date: '2026-02-10', type: 'buy', quantity: 5, unitPriceCents: 1200, commissionsCents: 50, currency: 'EUR' },
    { date: '2026-03-10', type: 'sell', quantity: 5, unitPriceCents: 1500, commissionsCents: 75, currency: 'EUR' },
    { date: '2026-04-10', type: 'dividend', quantity: 10, unitPriceCents: 50, commissionsCents: 0, currency: 'EUR' },
  ];
  const valuations = [
    { date: '2026-05-01', unitPriceCents: 1300 },
    { date: '2026-06-01', unitPriceCents: 1400 },
  ];

  it('calcula posición con compras, venta, dividendo y valoración manual', () => {
    const p = computePosition(baseTxns, valuations, 'EUR');
    expect(p.quantity).toBe(10);
    expect(p.costBasisCents).toBe(10767);
    expect(p.avgCostCents).toBe(1077);
    expect(p.totalCostEverCents).toBe(16150);
    expect(p.realizedPnlCents).toBe(2042);
    expect(p.dividendIncomeCents).toBe(500);
    expect(p.marketValueCents).toBe(14000);
    expect(p.unrealizedPnlCents).toBe(3233);
    expect(p.totalReturnCents).toBe(5775);
    expect(p.totalReturnPct).toBeCloseTo((5775 / 16150) * 100, 5);
    expect(p.hasValuation).toBe(true);
    expect(p.lastPriceCents).toBe(1400);
    expect(p.warnings).toHaveLength(0);
  });

  it('sin valoración no inventa valor de mercado', () => {
    const p = computePosition(baseTxns, [], 'EUR');
    expect(p.hasValuation).toBe(false);
    expect(p.marketValueCents).toBeNull();
    expect(p.unrealizedPnlCents).toBeNull();
    expect(p.totalReturnCents).toBe(2042 + 500);
  });

  it('vender todo deja la posición a cero', () => {
    const p = computePosition(
      [
        { date: '2026-01-01', type: 'buy', quantity: 2, unitPriceCents: 1000, commissionsCents: 0 },
        { date: '2026-02-01', type: 'sell', quantity: 2, unitPriceCents: 1100, commissionsCents: 0 },
      ],
      [{ date: '2026-03-01', unitPriceCents: 1200 }],
    );
    expect(p.quantity).toBe(0);
    expect(p.costBasisCents).toBe(0);
    expect(p.marketValueCents).toBe(0);
    expect(p.unrealizedPnlCents).toBe(0);
    expect(p.realizedPnlCents).toBe(200);
  });

  it('avisa de ventas sin existencias y de divisas sin convertir', () => {
    const p = computePosition(
      [
        { date: '2026-01-01', type: 'buy', quantity: 1, unitPriceCents: 1000, commissionsCents: 0, currency: 'USD' },
        { date: '2026-01-02', type: 'sell', quantity: 3, unitPriceCents: 1100, commissionsCents: 0, currency: 'USD' },
      ],
      [],
      'EUR',
    );
    expect(p.quantity).toBe(0);
    expect(p.warnings.some((w) => w.includes('USD'))).toBe(true);
    expect(p.warnings.some((w) => w.includes('Venta'))).toBe(true);
  });

  it('resume la cartera', () => {
    const p1 = computePosition(baseTxns, valuations, 'EUR');
    const p2 = computePosition([{ date: '2026-01-01', type: 'buy', quantity: 3, unitPriceCents: 500, commissionsCents: 0 }], []);
    const s = summarizePortfolio([p1, p2]);
    expect(s.costBasisCents).toBe(10767 + 1500);
    expect(s.unvaluedAssets).toBe(1);
    expect(s.marketValueCents).toBe(14000 + 1500);
    expect(s.unrealizedPnlCents).toBe(3233);
    expect(s.realizedPnlCents).toBe(2042);
  });
});
