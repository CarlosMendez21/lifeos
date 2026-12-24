import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Pencil, PiggyBank, Plus, Tags, Trash2, Wallet } from 'lucide-react';
import {
  budgetStatus,
  endOfMonthISO,
  cashflowByMonth,
  categoryTotals,
  CURRENCIES,
  formatCents,
  formatCentsCompact,
  labelOf,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  CATEGORY_KINDS,
  CATEGORY_KIND_LABELS,
  parseAmountToCents,
  summarizeTransactions,
  centsToNumber,
  type TransactionLike,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ColorPicker, Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { BarSeries, ChartCard, DonutChart } from '@/components/charts';

const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function monthShort(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_SHORT[(m || 1) - 1]} ${String(y).slice(2)}`;
}

/* ───────────── Diálogo de movimiento ───────────── */

function TransactionDialog({
  open,
  onOpenChange,
  txn,
  categories,
  projects,
  today,
  defaultCurrency,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  txn: any | null;
  categories: any[];
  projects: any[];
  today: string;
  defaultCurrency: string;
}) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [categoryId, setCategoryId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [method, setMethod] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setType(txn?.type ?? 'expense');
    setAmount(txn ? String(centsToNumber(txn.amountCents)).replace('.', ',') : '');
    setDate(txn?.date ?? today);
    setCategoryId(txn?.categoryId ?? '');
    setProjectId(txn?.projectId ?? '');
    setMethod(txn?.method ?? '');
    setCurrency(txn?.currency ?? defaultCurrency);
    setNotes(txn?.notes ?? '');
  }, [open, txn, today, defaultCurrency]);

  const compatible = useMemo(() => categories.filter((c) => c.kind === 'both' || c.kind === type), [categories, type]);

  const save = useApiMutation(
    (payload: any) => (txn ? api.patch(`/api/financial-transactions/${txn.id}`, payload) : api.post('/api/financial-transactions', payload)),
    { invalidate: INVALIDATE.business, successMessage: txn ? 'Movimiento actualizado' : 'Movimiento registrado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseAmountToCents(amount);
    if (cents === null || cents <= 0) return setError('Introduce un importe válido mayor que 0 (por ejemplo, 24,90).');
    setError('');
    save.mutate({ type, amountCents: cents, currency, date, categoryId: categoryId || null, projectId: projectId || null, method: method || null, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={txn ? 'Editar movimiento' : 'Nuevo movimiento'}
      description="Registra un ingreso o un gasto. El importe se guarda en céntimos enteros; la categoría debe ser compatible con el tipo."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="txn-form" loading={save.isPending}>
            {txn ? 'Guardar cambios' : 'Registrar movimiento'}
          </Button>
        </>
      }
    >
      <form id="txn-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['expense', 'Gasto', ArrowDownRight, '#EF6B73'],
              ['income', 'Ingreso', ArrowUpRight, '#34C98A'],
            ] as const
          ).map(([value, label, Icon, color]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setType(value);
                const cat = categories.find((c) => c.id === categoryId);
                if (cat && cat.kind !== 'both' && cat.kind !== value) setCategoryId('');
              }}
              className={cn('flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors', type === value ? 'border-transparent text-fg' : 'border-line/70 bg-elevated/30 text-muted hover:text-fg')}
              style={type === value ? { backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px ${color}66`, color } : undefined}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Importe (${currency})`} required error={error}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" autoFocus className="text-lg font-semibold tabular-nums" />
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Categoría" hint="Opcional">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Sin categoría</option>
              {compatible.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Proyecto" hint="Opcional">
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Sin proyecto</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Método de pago" hint="Opcional">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Sin especificar</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Moneda del registro">
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Concepto, cliente, referencia…" maxLength={1000} />
        </Field>
        <p className="text-[11px] leading-relaxed text-muted">Los totales del panel se muestran en tu moneda configurada sin convertir importes de otras monedas; si registras movimiento en otra divisa, se suma su valor numérico tal cual.</p>
      </form>
    </DialogContent>
  );
}

/* ───────────── Presupuestos ───────────── */

function BudgetDialog({ open, onOpenChange, budget, categories, projects, defaultMonth }: { open: boolean; onOpenChange: (o: boolean) => void; budget: any | null; categories: any[]; projects: any[]; defaultMonth: string }) {
  const { currency } = useApp();
  const [categoryId, setCategoryId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [month, setMonth] = useState(defaultMonth);
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setCategoryId(budget?.categoryId ?? '');
    setProjectId(budget?.projectId ?? '');
    setMonth(budget?.month ?? defaultMonth);
    setAmount(budget ? String(centsToNumber(budget.amountCents)).replace('.', ',') : '');
    setNotes(budget?.notes ?? '');
  }, [open, budget, defaultMonth]);

  const expenseCats = useMemo(() => categories.filter((c) => c.kind === 'expense' || c.kind === 'both'), [categories]);

  const save = useApiMutation(
    (payload: any) => (budget ? api.patch(`/api/budgets/${budget.id}`, payload) : api.post('/api/budgets', payload)),
    { invalidate: INVALIDATE.business, successMessage: budget ? 'Presupuesto actualizado' : 'Presupuesto creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId && !projectId) return setError('Selecciona una categoría o un proyecto (o ambos).');
    const cents = parseAmountToCents(amount);
    if (cents === null || cents <= 0) return setError('Introduce un importe válido mayor que 0.');
    setError('');
    save.mutate({ categoryId: categoryId || null, projectId: projectId || null, month, amountCents: cents, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={budget ? 'Editar presupuesto' : 'Nuevo presupuesto'}
      description="Límite mensual de gasto para una categoría, un proyecto o ambos. El gasto real se calcula con los movimientos de ese mes."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="budget-form" loading={save.isPending}>
            {budget ? 'Guardar cambios' : 'Crear presupuesto'}
          </Button>
        </>
      }
    >
      <form id="budget-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoría de gasto" hint="Una categoría o un proyecto">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Sin categoría</option>
              {expenseCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Proyecto" hint="Opcional">
            <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Sin proyecto</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Mes" required>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </Field>
          <Field label={`Límite mensual (${currency})`} required error={error}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Ej.: incluye solo gastos fijos" />
        </Field>
      </form>
    </DialogContent>
  );
}

/* ───────────── Categorías ───────────── */

function CategoryDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (o: boolean) => void; category: any | null }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('expense');
  const [color, setColor] = useState('#F2A65A');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(category?.name ?? '');
    setKind(category?.kind ?? 'expense');
    setColor(category?.color ?? '#F2A65A');
  }, [open, category]);

  const save = useApiMutation(
    (payload: any) => (category ? api.patch(`/api/financial-categories/${category.id}`, payload) : api.post('/api/financial-categories', payload)),
    { invalidate: INVALIDATE.business, successMessage: category ? 'Categoría actualizada' : 'Categoría creada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    setError('');
    save.mutate({ name: name.trim(), kind, color });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={category ? 'Editar categoría' : 'Nueva categoría'}
      description="Las categorías clasifican ingresos y gastos. Las de tipo «Ambos» sirven para los dos."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="category-form" loading={save.isPending}>
            {category ? 'Guardar cambios' : 'Crear categoría'}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Material de oficina" maxLength={60} autoFocus />
        </Field>
        <Field label="Tipo">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {CATEGORY_KINDS.map((k) => (
              <option key={k} value={k}>
                {CATEGORY_KIND_LABELS[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Color">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
      </form>
    </DialogContent>
  );
}

/* ───────────── Página ───────────── */

export default function FinancePage() {
  const { today, currency, locale } = useApp();
  const [searchParams] = useSearchParams();
  const [newParam, clearNew] = useNewParam();
  const [tab, setTab] = useState<'transactions' | 'budgets' | 'categories'>(searchParams.get('tab') === 'budgets' ? 'budgets' : 'transactions');
  const [month, setMonth] = useState(searchParams.get('month') || today.slice(0, 7));
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');

  const [txnOpen, setTxnOpen] = useState(false);
  const [txnEditing, setTxnEditing] = useState<any | null>(null);
  const [txnDelete, setTxnDelete] = useState<any | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetEditing, setBudgetEditing] = useState<any | null>(null);
  const [budgetDelete, setBudgetDelete] = useState<any | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryEditing, setCategoryEditing] = useState<any | null>(null);
  const [categoryDelete, setCategoryDelete] = useState<any | null>(null);

  const money = (cents: number) => formatCents(cents, currency, locale);
  const moneyCompact = (cents: number) => formatCentsCompact(cents, currency, locale);

  const from = `${month}-01`;
  const to = endOfMonthISO(from);

  const monthQ = useApi<any>(`/api/financial-transactions?from=${from}&to=${to}&limit=500`);
  const allQ = useApi<any>('/api/financial-transactions?limit=500');
  const categoriesQ = useApi<any>('/api/financial-categories?limit=200');
  const projectsQ = useApi<any>('/api/projects?limit=200');
  const budgetsQ = useApi<any>(`/api/budgets?month=${month}&limit=300`);

  const monthTxns: any[] = useMemo(() => monthQ.data?.items ?? [], [monthQ.data]);
  const allTxns: any[] = useMemo(() => allQ.data?.items ?? [], [allQ.data]);
  const categories: any[] = useMemo(() => categoriesQ.data?.items ?? [], [categoriesQ.data]);
  const projects: any[] = useMemo(() => projectsQ.data?.items ?? [], [projectsQ.data]);
  const budgets: any[] = useMemo(() => budgetsQ.data?.items ?? [], [budgetsQ.data]);

  useEffect(() => {
    if (newParam) {
      setTxnEditing(null);
      setTxnOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const removeTxn = useApiMutation((id: string) => api.delete(`/api/financial-transactions/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Movimiento eliminado', onSuccess: () => setTxnDelete(null) });
  const removeBudget = useApiMutation((id: string) => api.delete(`/api/budgets/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Presupuesto eliminado', onSuccess: () => setBudgetDelete(null) });
  const removeCategory = useApiMutation((id: string) => api.delete(`/api/financial-categories/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Categoría eliminada', onSuccess: () => setCategoryDelete(null) });

  const summary = useMemo(() => summarizeTransactions(monthTxns as TransactionLike[]), [monthTxns]);

  const tableTxns = useMemo(
    () =>
      monthTxns.filter((t) => {
        if (typeFilter && t.type !== typeFilter) return false;
        if (categoryFilter && t.categoryId !== categoryFilter) return false;
        if (projectFilter && t.projectId !== projectFilter) return false;
        return true;
      }),
    [monthTxns, typeFilter, categoryFilter, projectFilter],
  );

  const monthlySeries = useMemo(
    () =>
      cashflowByMonth(allTxns)
        .slice(-6)
        .map((m) => ({ label: monthShort(m.month), Ingresos: m.incomeCents / 100, Gastos: m.expenseCents / 100 })),
    [allTxns],
  );

  const expenseDonut = useMemo(() => {
    const catMap = new Map<string, any>();
    for (const c of categories) catMap.set(c.id, c);
    return categoryTotals(monthTxns as TransactionLike[], 'expense').map((c) => ({
      name: c.categoryId ? catMap.get(c.categoryId)?.name ?? 'Sin categoría' : 'Sin categoría',
      value: c.totalCents / 100,
      color: c.categoryId ? catMap.get(c.categoryId)?.color : '#94A6B2',
    }));
  }, [monthTxns, categories]);

  const budgetRows = useMemo(
    () =>
      budgets
        .map((b) => {
          const spent = monthTxns
            .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === b.month && (!b.categoryId || t.categoryId === b.categoryId) && (!b.projectId || t.projectId === b.projectId))
            .reduce((a, t) => a + t.amountCents, 0);
          return { ...b, spent, status: budgetStatus(b.amountCents, spent) };
        })
        .sort((a, b) => (b.status.pct ?? 0) - (a.status.pct ?? 0)),
    [budgets, monthTxns],
  );

  const loading = monthQ.isLoading || allQ.isLoading || categoriesQ.isLoading || projectsQ.isLoading;
  const anyError = monthQ.error || allQ.error || categoriesQ.error || projectsQ.error;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Finanzas"
        description="Ingresos, gastos, categorías y presupuestos mensuales. Importes en céntimos enteros, sin errores de coma flotante."
        icon={<Wallet />}
        actions={
          <>
            <Button variant="secondary" onClick={() => { setBudgetEditing(null); setBudgetOpen(true); }}>
              <PiggyBank /> Nuevo presupuesto
            </Button>
            <Button onClick={() => { setTxnEditing(null); setTxnOpen(true); }}>
              <Plus /> Nuevo movimiento
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
        <div className="flex items-center gap-1 self-center rounded-xl border border-line/70 bg-card/70 p-1">
          {(
            [
              ['transactions', 'Movimientos'],
              ['budgets', 'Presupuestos'],
              ['categories', 'Categorías'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={cn('rounded-lg px-3 py-1.5 text-xs font-medium transition-colors', tab === key ? 'bg-elevated text-fg shadow-sm' : 'text-muted hover:text-fg')}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="fin-month" className="text-xs text-muted">Mes</label>
          <Input id="fin-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-9 w-[150px] text-xs" />
        </div>
        {tab === 'transactions' && (
          <>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-9 w-[130px] text-xs" aria-label="Tipo de movimiento">
              <option value="">Todos</option>
              <option value="income">Ingresos</option>
              <option value="expense">Gastos</option>
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="h-9 w-[170px] text-xs" aria-label="Categoría">
              <option value="">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="h-9 w-[170px] text-xs" aria-label="Proyecto">
              <option value="">Todos los proyectos</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </>
        )}
        <span className="ml-auto self-center text-xs capitalize text-muted">
          {new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))}
        </span>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : anyError ? (
        <ErrorState
          message={(anyError as any)?.message || 'Error al cargar las finanzas'}
          onRetry={() => {
            monthQ.refetch();
            allQ.refetch();
            categoriesQ.refetch();
            projectsQ.refetch();
          }}
        />
      ) : tab === 'transactions' ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Ingresos del mes" value={<span className="text-success">{money(summary.incomeCents)}</span>} hint={`${monthTxns.filter((t) => t.type === 'income').length} movimientos`} icon={<ArrowUpRight />} color="#34C98A" />
            <Stat label="Gastos del mes" value={<span className="text-danger">{money(summary.expenseCents)}</span>} hint={`${monthTxns.filter((t) => t.type === 'expense').length} movimientos`} icon={<ArrowDownRight />} color="#EF6B73" />
            <Stat label="Balance" value={<span className={summary.balanceCents >= 0 ? 'text-success' : 'text-danger'}>{money(summary.balanceCents)}</span>} hint="ingresos − gastos" icon={<Wallet />} color="#16B8A6" />
            <Stat label="Tasa de ahorro" value={summary.savingsRatePct === null ? '—' : `${Math.round(summary.savingsRatePct)} %`} hint={summary.savingsRatePct === null ? 'sin ingresos este mes' : '(ingresos − gastos) ÷ ingresos'} icon={<PiggyBank />} color="#F2A65A" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-7">
              <ChartCard title="Evolución financiera mensual" description="Ingresos y gastos por mes · últimos 6 meses con actividad" icon={Wallet} iconColor="#34C98A" empty={monthlySeries.length === 0} emptyText="Sin movimientos registrados" emptyDescription="Registra tu primer ingreso o gasto.">
                <BarSeries data={monthlySeries} xKey="label" height={230} series={[{ key: 'Ingresos', label: 'Ingresos', color: '#34C98A' }, { key: 'Gastos', label: 'Gastos', color: '#EF6B73' }]} valueFormatter={(v) => moneyCompact(Math.round(Number(v) * 100))} />
              </ChartCard>
            </div>
            <div className="col-span-12 lg:col-span-5">
              <ChartCard title="Gastos por categoría" description="Mes seleccionado" icon={Tags} iconColor="#EF6B73" empty={expenseDonut.length === 0} emptyText="Sin gastos en este mes">
                <DonutChart data={expenseDonut} height={190} centerLabel="gastado" centerValue={moneyCompact(summary.expenseCents)} valueFormatter={(v) => moneyCompact(Math.round(v * 100))} />
              </ChartCard>
            </div>
          </div>

          {monthTxns.length === 0 ? (
            <EmptyState
              icon={<Wallet />}
              title="Sin movimientos en este mes"
              description="Registra ingresos y gastos para ver el balance mensual, la distribución por categorías y las comparativas."
              action={<Button onClick={() => { setTxnEditing(null); setTxnOpen(true); }}><Plus /> Nuevo movimiento</Button>}
            />
          ) : tableTxns.length === 0 ? (
            <EmptyState icon={<Wallet />} title="Sin resultados con estos filtros" description="Cambia los filtros para ver otros movimientos del mes." />
          ) : (
            <TableWrap>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Fecha</TH>
                  <TH>Tipo</TH>
                  <TH>Categoría</TH>
                  <TH>Proyecto</TH>
                  <TH>Método</TH>
                  <TH>Notas</TH>
                  <TH className="text-right">Importe</TH>
                  <TH className="text-right">Acciones</TH>
                </TR>
              </THead>
              <TBody>
                {tableTxns.map((t) => (
                  <TR key={t.id}>
                    <TD className="whitespace-nowrap tabular-nums">{formatISODate(t.date)}</TD>
                    <TD>
                      <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium', t.type === 'income' ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger')}>
                        {t.type === 'income' ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                        {t.type === 'income' ? 'Ingreso' : 'Gasto'}
                      </span>
                    </TD>
                    <TD>
                      {t.category ? (
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <span className="size-2 rounded-full" style={{ backgroundColor: t.category.color ?? '#94A6B2' }} />
                          {t.category.name}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </TD>
                    <TD className="text-xs text-muted">{t.project?.name ?? '—'}</TD>
                    <TD className="text-xs text-muted">{t.method ? labelOf(PAYMENT_METHOD_LABELS, t.method) : '—'}</TD>
                    <TD className="max-w-[220px] truncate text-xs text-muted" title={t.notes ?? ''}>{t.notes || '—'}</TD>
                    <TD className={cn('whitespace-nowrap text-right font-semibold tabular-nums', t.type === 'income' ? 'text-success' : 'text-danger')}>
                      {t.type === 'income' ? '+' : '−'}
                      {money(t.amountCents)}
                      {t.currency && t.currency !== currency && <span className="ml-1 text-[10px] font-normal text-muted">{t.currency}</span>}
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setTxnEditing(t); setTxnOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setTxnDelete(t)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </TableWrap>
          )}
        </>
      ) : tab === 'budgets' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Presupuestos de <span className="font-medium text-fg">{month}</span> · el gasto real se calcula con los movimientos de tipo gasto del mes (por categoría y/o proyecto).
            </p>
            <Button size="sm" onClick={() => { setBudgetEditing(null); setBudgetOpen(true); }}>
              <Plus /> Nuevo presupuesto
            </Button>
          </div>
          {budgetRows.length === 0 ? (
            <EmptyState
              icon={<PiggyBank />}
              title="Sin presupuestos para este mes"
              description="Define límites mensuales por categoría o por proyecto. Verás cuánto llevas gastado y cuánto te queda, con avisos si lo superas."
              action={<Button onClick={() => { setBudgetEditing(null); setBudgetOpen(true); }}><Plus /> Nuevo presupuesto</Button>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {budgetRows.map((b) => (
                <div key={b.id} className={cn('rounded-2xl border bg-card p-5 shadow-soft', b.status.over ? 'border-danger/40' : 'border-line/70')}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-2 font-semibold text-fg">
                        {b.category && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: b.category.color ?? '#94A6B2' }} />}
                        <span className="truncate">{b.category?.name ?? 'Proyecto completo'}</span>
                      </h3>
                      <p className="text-[11px] text-muted">
                        {b.month}
                        {b.project?.name ? ` · ${b.project.name}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon-sm" title="Editar presupuesto" onClick={() => { setBudgetEditing(b); setBudgetOpen(true); }}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="Eliminar presupuesto" className="hover:text-danger" onClick={() => setBudgetDelete(b)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <span className="text-xl font-semibold tabular-nums text-fg">{money(b.spent)}</span>
                    <span className="text-xs text-muted">de {money(b.amountCents)}</span>
                  </div>
                  <Progress value={Math.min(100, b.status.pct ?? 0)} color={b.status.over ? '#EF6B73' : (b.status.pct ?? 0) >= 85 ? '#F5B942' : '#34C98A'} className="mt-2" />
                  <p className={cn('mt-1.5 text-xs', b.status.over ? 'font-medium text-danger' : 'text-muted')}>
                    {b.status.pct === null ? '—' : `${Math.round(b.status.pct)} % usado · `}
                    {b.status.over ? `Superado en ${money(b.status.overByCents)}` : `Quedan ${money(b.status.remainingCents)}`}
                  </p>
                  {b.notes && <p className="mt-2 text-[11px] italic text-muted">{b.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">Categorías de ingreso, gasto o ambas. Se crean 12 categorías por defecto al iniciar LifeOS.</p>
            <Button size="sm" onClick={() => { setCategoryEditing(null); setCategoryOpen(true); }}>
              <Plus /> Nueva categoría
            </Button>
          </div>
          {categories.length === 0 ? (
            <EmptyState icon={<Tags />} title="Sin categorías" description="Crea categorías para clasificar tus movimientos." action={<Button onClick={() => { setCategoryEditing(null); setCategoryOpen(true); }}><Plus /> Nueva categoría</Button>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {categories.map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
                  <span className="size-3.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? '#94A6B2' }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-fg">{c.name}</p>
                    <p className="text-[11px] text-muted">{labelOf(CATEGORY_KIND_LABELS, c.kind)}</p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <Button variant="ghost" size="icon-sm" title="Editar categoría" onClick={() => { setCategoryEditing(c); setCategoryOpen(true); }}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Eliminar categoría" className="hover:text-danger" onClick={() => setCategoryDelete(c)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <TransactionDialog open={txnOpen} onOpenChange={setTxnOpen} txn={txnEditing} categories={categories} projects={projects} today={today} defaultCurrency={currency} />
      <BudgetDialog open={budgetOpen} onOpenChange={setBudgetOpen} budget={budgetEditing} categories={categories} projects={projects} defaultMonth={month} />
      <CategoryDialog open={categoryOpen} onOpenChange={setCategoryOpen} category={categoryEditing} />
      <ConfirmDialog
        open={!!txnDelete}
        onOpenChange={(o) => !o && setTxnDelete(null)}
        title="¿Eliminar este movimiento?"
        description={txnDelete ? `Se eliminará el ${txnDelete.type === 'income' ? 'ingreso' : 'gasto'} de ${money(txnDelete.amountCents)} del ${formatISODate(txnDelete.date)}. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => txnDelete && removeTxn.mutate(txnDelete.id)}
        loading={removeTxn.isPending}
      />
      <ConfirmDialog
        open={!!budgetDelete}
        onOpenChange={(o) => !o && setBudgetDelete(null)}
        title="¿Eliminar este presupuesto?"
        description={budgetDelete ? `Se eliminará el presupuesto de ${money(budgetDelete.amountCents)} (${budgetDelete.month}). Los movimientos no se modifican.` : ''}
        onConfirm={() => budgetDelete && removeBudget.mutate(budgetDelete.id)}
        loading={removeBudget.isPending}
      />
      <ConfirmDialog
        open={!!categoryDelete}
        onOpenChange={(o) => !o && setCategoryDelete(null)}
        title="¿Eliminar esta categoría?"
        description={categoryDelete ? `Se eliminará «${categoryDelete.name}». Los movimientos que la usaban se conservan sin categoría.` : ''}
        onConfirm={() => categoryDelete && removeCategory.mutate(categoryDelete.id)}
        loading={removeCategory.isPending}
      />
    </div>
  );
}
