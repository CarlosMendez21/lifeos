// Cálculos financieros. Todos los importes están en céntimos enteros.
// Documentación de fórmulas: docs/DATABASE.md y docs/ARCHITECTURE.md.

export interface TransactionLike {
  id?: string;
  type: string; // income | expense
  amountCents: number;
  date: string; // YYYY-MM-DD
  categoryId?: string | null;
  projectId?: string | null;
}

export interface CashflowSummary {
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
  count: number;
  savingsRatePct: number | null;
}

export function summarizeTransactions(txns: TransactionLike[]): CashflowSummary {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const t of txns) {
    const amount = Math.round(Math.abs(t.amountCents || 0));
    if (t.type === 'income') incomeCents += amount;
    else if (t.type === 'expense') expenseCents += amount;
  }
  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
    count: txns.length,
    savingsRatePct: incomeCents > 0 ? ((incomeCents - expenseCents) / incomeCents) * 100 : null,
  };
}

export interface MonthlyCashflow {
  month: string;
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}

export function cashflowByMonth(txns: TransactionLike[]): MonthlyCashflow[] {
  const map = new Map<string, { incomeCents: number; expenseCents: number }>();
  for (const t of txns) {
    const key = t.date.slice(0, 7);
    const cur = map.get(key) ?? { incomeCents: 0, expenseCents: 0 };
    const amount = Math.round(Math.abs(t.amountCents || 0));
    if (t.type === 'income') cur.incomeCents += amount;
    else if (t.type === 'expense') cur.expenseCents += amount;
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, incomeCents: v.incomeCents, expenseCents: v.expenseCents, netCents: v.incomeCents - v.expenseCents }));
}

export function cashflowByDay(txns: TransactionLike[], from: string, to: string): { date: string; incomeCents: number; expenseCents: number }[] {
  const map = new Map<string, { incomeCents: number; expenseCents: number }>();
  for (const t of txns) {
    if (t.date < from || t.date > to) continue;
    const cur = map.get(t.date) ?? { incomeCents: 0, expenseCents: 0 };
    const amount = Math.round(Math.abs(t.amountCents || 0));
    if (t.type === 'income') cur.incomeCents += amount;
    else cur.expenseCents += amount;
    map.set(t.date, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, ...v }));
}

export interface CategoryTotal {
  categoryId: string | null;
  totalCents: number;
  count: number;
  pct: number | null;
}

export function categoryTotals(txns: TransactionLike[], kind: 'income' | 'expense' = 'expense'): CategoryTotal[] {
  const filtered = txns.filter((t) => t.type === kind);
  const total = filtered.reduce((acc, t) => acc + Math.abs(t.amountCents || 0), 0);
  const map = new Map<string | null, { totalCents: number; count: number }>();
  for (const t of filtered) {
    const key = t.categoryId ?? null;
    const cur = map.get(key) ?? { totalCents: 0, count: 0 };
    cur.totalCents += Math.abs(t.amountCents || 0);
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.entries()]
    .map(([categoryId, v]) => ({ categoryId, totalCents: v.totalCents, count: v.count, pct: total > 0 ? (v.totalCents / total) * 100 : null }))
    .sort((a, b) => b.totalCents - a.totalCents);
}

export interface BudgetStatus {
  pct: number | null;
  remainingCents: number;
  over: boolean;
  overByCents: number;
}

export function budgetStatus(amountCents: number, spentCents: number): BudgetStatus {
  const pct = amountCents > 0 ? (spentCents / amountCents) * 100 : null;
  const remaining = amountCents - spentCents;
  return {
    pct,
    remainingCents: remaining,
    over: spentCents > amountCents,
    overByCents: Math.max(0, spentCents - amountCents),
  };
}

// ───────────────────────── Inversiones ─────────────────────────

export interface InvestmentTxnLike {
  id?: string;
  date: string;
  type: string; // buy | sell | dividend
  quantity: number;
  unitPriceCents: number;
  commissionsCents: number;
  currency?: string | null;
}

export interface ValuationLike {
  date: string;
  unitPriceCents: number;
  notes?: string | null;
}

export interface PositionSummary {
  quantity: number;
  avgCostCents: number;
  costBasisCents: number;
  totalCostEverCents: number;
  realizedPnlCents: number;
  dividendIncomeCents: number;
  marketValueCents: number | null;
  unrealizedPnlCents: number | null;
  totalReturnCents: number;
  totalReturnPct: number | null;
  lastPriceCents: number | null;
  lastValuationDate: string | null;
  hasValuation: boolean;
  operations: number;
  warnings: string[];
}

/**
 * Calcula la posición de un activo con el método del precio medio ponderado.
 *
 * - Compra: cantidad += q; coste += q × precio + comisiones.
 * - Venta: coste medio = coste / cantidad; resultado realizado += q × (precio − coste medio) − comisiones;
 *   coste −= q × coste medio; cantidad −= q.
 * - Dividendo: ingreso = cantidad × precio unitario − comisiones (si cantidad = 0, se usa el precio unitario como importe total).
 * - Valoración: valor de mercado = cantidad × último precio de valoración manual.
 *   Si no hay valoración, el valor de mercado es null y la plusvalía latente no se calcula (no se inventan cotizaciones).
 * - Rentabilidad total % = resultado total / coste histórico de todas las unidades compradas × 100.
 * Las divisas distintas no se convierten: se emite un aviso.
 */
export function computePosition(txns: InvestmentTxnLike[], valuations: ValuationLike[], assetCurrency = 'EUR'): PositionSummary {
  const warnings: string[] = [];
  const sorted = [...txns].sort((a, b) => a.date.localeCompare(b.date));
  let quantity = 0;
  let costBasis = 0; // en céntimos (float interno)
  let totalCostEver = 0;
  let realized = 0;
  let dividends = 0;

  for (const t of sorted) {
    if (t.currency && t.currency !== assetCurrency) {
      const msg = `Operación en ${t.currency}: no se convierte a ${assetCurrency}.`;
      if (!warnings.includes(msg)) warnings.push(msg);
    }
    const price = t.unitPriceCents || 0;
    const fees = t.commissionsCents || 0;
    if (t.type === 'buy') {
      const cost = t.quantity * price + fees;
      quantity += t.quantity;
      costBasis += cost;
      totalCostEver += cost;
    } else if (t.type === 'sell') {
      if (t.quantity > quantity + 1e-9) {
        const msg = `Venta de ${t.quantity} unidades el ${t.date} con solo ${roundQty(quantity)} en cartera.`;
        if (!warnings.includes(msg)) warnings.push(msg);
      }
      const avg = quantity > 1e-12 ? costBasis / quantity : 0;
      const sold = Math.min(t.quantity, quantity);
      realized += t.quantity * price - fees - sold * avg;
      costBasis -= sold * avg;
      quantity -= sold;
      if (quantity <= 1e-9) {
        quantity = 0;
        costBasis = 0;
      }
    } else if (t.type === 'dividend') {
      const gross = t.quantity > 0 ? t.quantity * price : price;
      dividends += gross - fees;
    }
  }

  const sortedVals = [...valuations].sort((a, b) => a.date.localeCompare(b.date));
  const lastVal = sortedVals.length > 0 ? sortedVals[sortedVals.length - 1] : null;
  const hasValuation = Boolean(lastVal);
  const lastPrice = lastVal ? lastVal.unitPriceCents : null;
  const marketValue = hasValuation ? Math.round(quantity * (lastPrice || 0)) : quantity > 0 ? null : 0;
  const costRounded = Math.round(costBasis);
  const unrealized = marketValue !== null ? marketValue - costRounded : null;
  const totalReturn = Math.round(realized) + Math.round(dividends) + (unrealized ?? 0);
  const totalReturnPct = totalCostEver > 0 ? (totalReturn / totalCostEver) * 100 : null;

  return {
    quantity: roundQty(quantity),
    avgCostCents: quantity > 1e-12 ? Math.round(costBasis / quantity) : 0,
    costBasisCents: costRounded,
    totalCostEverCents: Math.round(totalCostEver),
    realizedPnlCents: Math.round(realized),
    dividendIncomeCents: Math.round(dividends),
    marketValueCents: marketValue,
    unrealizedPnlCents: unrealized,
    totalReturnCents: totalReturn,
    totalReturnPct,
    lastPriceCents: lastPrice,
    lastValuationDate: lastVal?.date ?? null,
    hasValuation,
    operations: sorted.length,
    warnings,
  };
}

function roundQty(q: number): number {
  return Math.round(q * 1e8) / 1e8;
}

export interface PortfolioSummary {
  costBasisCents: number;
  marketValueCents: number;
  valuedMarketValueCents: number;
  unvaluedAssets: number;
  unrealizedPnlCents: number;
  realizedPnlCents: number;
  dividendIncomeCents: number;
  totalReturnCents: number;
}

export function summarizePortfolio(positions: PositionSummary[]): PortfolioSummary {
  let costBasisCents = 0;
  let marketValueCents = 0;
  let valuedMarketValueCents = 0;
  let unvaluedAssets = 0;
  let unrealizedPnlCents = 0;
  let realizedPnlCents = 0;
  let dividendIncomeCents = 0;
  for (const p of positions) {
    costBasisCents += p.costBasisCents;
    realizedPnlCents += p.realizedPnlCents;
    dividendIncomeCents += p.dividendIncomeCents;
    if (p.hasValuation) {
      valuedMarketValueCents += p.marketValueCents ?? 0;
      marketValueCents += p.marketValueCents ?? 0;
      unrealizedPnlCents += p.unrealizedPnlCents ?? 0;
    } else {
      if (p.quantity > 0) unvaluedAssets += 1;
      marketValueCents += p.costBasisCents; // se muestra a coste para no inventar precios
    }
  }
  return {
    costBasisCents,
    marketValueCents,
    valuedMarketValueCents,
    unvaluedAssets,
    unrealizedPnlCents,
    realizedPnlCents,
    dividendIncomeCents,
    totalReturnCents: realizedPnlCents + dividendIncomeCents + unrealizedPnlCents,
  };
}
