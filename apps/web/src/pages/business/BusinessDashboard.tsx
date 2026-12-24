import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Briefcase, CalendarClock, ChevronRight, FolderKanban, ListChecks, PiggyBank, Plus, TrendingUp, Wallet } from 'lucide-react';
import {
  cashflowByMonth,
  categoryTotals,
  formatCents,
  formatCentsCompact,
  labelOf,
  PROJECT_STATUS_LABELS,
  summarizeTransactions,
  type TransactionLike,
} from '@lifeos/shared';
import { useApi } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatISODate, relativeDayLabel } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { BarSeries, ChartCard, DonutChart } from '@/components/charts';

const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function monthShort(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_SHORT[(m || 1) - 1]} ${String(y).slice(2)}`;
}

const PROJECT_TONE: Record<string, string> = {
  planning: 'bg-info/15 text-info',
  active: 'bg-primary/15 text-primary',
  paused: 'bg-warning/15 text-warning',
  completed: 'bg-success/15 text-success',
  cancelled: 'bg-elevated text-muted',
};

export default function BusinessDashboard() {
  const { today, currency, locale } = useApp();
  const [periodDays, setPeriodDays] = useState(30);
  const money = (cents: number) => formatCents(cents, currency, locale);
  const moneyCompact = (cents: number) => formatCentsCompact(cents, currency, locale);

  const projectsQ = useApi<any>('/api/projects?limit=200');
  const txnsQ = useApi<any>('/api/financial-transactions?limit=300');
  const _unusedPeriod = periodDays;
  void _unusedPeriod;
  void setPeriodDays;

  const projects: any[] = useMemo(() => projectsQ.data?.items ?? [], [projectsQ.data]);
  const txns: any[] = useMemo(() => txnsQ.data?.items ?? [], [txnsQ.data]);
  const currentMonth = today.slice(0, 7);

  const monthTxns: TransactionLike[] = useMemo(() => txns.filter((t) => t.date.slice(0, 7) === currentMonth), [txns, currentMonth]);
  const monthSummary = useMemo(() => summarizeTransactions(monthTxns), [monthTxns]);

  const monthly = useMemo(() => cashflowByMonth(txns).slice(-6), [txns]);
  const monthlySeries = useMemo(
    () =>
      monthly.map((m) => ({
        label: monthShort(m.month),
        Ingresos: Math.round(m.incomeCents) / 100,
        Gastos: Math.round(m.expenseCents) / 100,
      })),
    [monthly],
  );
  const maxMonth = useMemo(() => {
    if (monthly.length === 0) return '';
    return monthly.reduce((a, b) => (b.incomeCents + b.expenseCents > a.incomeCents + a.expenseCents ? b : a)).month;
  }, [monthly]);

  const expenseDonut = useMemo(() => {
    const totals = categoryTotals(monthTxns, 'expense');
    const catMap = new Map<string, any>();
    for (const t of txns) if (t.category) catMap.set(t.category.id, t.category);
    return totals.map((c) => ({
      name: c.categoryId ? catMap.get(c.categoryId)?.name ?? 'Sin categoría' : 'Sin categoría',
      value: Math.round(c.totalCents) / 100,
      color: c.categoryId ? catMap.get(c.categoryId)?.color : '#94A6B2',
    }));
  }, [monthTxns, txns]);

  const activeProjects = useMemo(() => projects.filter((p) => p.status === 'active'), [projects]);
  const pendingTasks = useMemo(() => {
    const scope = activeProjects.length > 0 ? activeProjects : projects.filter((p) => p.status !== 'completed' && p.status !== 'cancelled');
    return scope.flatMap((p) => (p.tasks ?? []).filter((t: any) => t.status !== 'done').map((t: any) => ({ ...t, projectName: p.name })));
  }, [activeProjects, projects]);
  const overdueTasks = pendingTasks.filter((t) => t.dueDate && t.dueDate < today).length;

  const deadlines = useMemo(() => {
    const out: { key: string; title: string; date: string; kind: string; projectId: string }[] = [];
    for (const p of projects) {
      if (p.status === 'completed' || p.status === 'cancelled') continue;
      for (const t of p.tasks ?? []) {
        if (t.status !== 'done' && t.dueDate && t.dueDate >= today) out.push({ key: `t-${t.id}`, title: t.title, date: t.dueDate, kind: 'Tarea', projectId: p.id });
      }
      if (p.targetDate && p.targetDate >= today) out.push({ key: `p-${p.id}`, title: `Objetivo: ${p.name}`, date: p.targetDate, kind: 'Proyecto', projectId: p.id });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [projects, today]);

  const projectPerformance = useMemo(() => {
    const income = new Map<string, number>();
    const expense = new Map<string, number>();
    for (const t of txns) {
      if (!t.projectId) continue;
      const map = t.type === 'income' ? income : expense;
      map.set(t.projectId, (map.get(t.projectId) ?? 0) + t.amountCents);
    }
    return projects
      .map((p) => {
        const tasks: any[] = p.tasks ?? [];
        const done = tasks.filter((t) => t.status === 'done').length;
        return {
          id: p.id,
          name: p.name,
          status: p.status,
          pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : p.status === 'completed' ? 100 : null,
          done,
          total: tasks.length,
          income: income.get(p.id) ?? 0,
          expense: expense.get(p.id) ?? 0,
        };
      })
      .sort((a, b) => (b.status === 'active' ? 1 : 0) - (a.status === 'active' ? 1 : 0) || b.income + b.expense - (a.income + a.expense))
      .slice(0, 5);
  }, [projects, txns]);

  const anyLoading = projectsQ.isLoading || txnsQ.isLoading;
  const anyError = projectsQ.error || txnsQ.error;
  if (anyLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-7" />
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }
  if (anyError) {
    return (
      <ErrorState
        message={(anyError as any)?.message || 'Error al cargar el módulo de negocios'}
        onRetry={() => {
          projectsQ.refetch();
          txnsQ.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Negocios / Business"
        description="Proyectos personales, trabajos independientes, finanzas e inversiones. Todo en una sola vista, con datos reales y fórmulas documentadas."
        icon={<Briefcase />}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link to="/negocios/finanzas?new=1">
                <Wallet /> Nuevo movimiento
              </Link>
            </Button>
            <Button asChild>
              <Link to="/negocios/proyectos?new=1">
                <Plus /> Nuevo proyecto
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Proyectos activos" value={activeProjects.length} hint={`${projects.length} proyectos en total`} icon={<FolderKanban />} color="#16B8A6" />
        <Stat label="Tareas pendientes" value={pendingTasks.length} hint={overdueTasks > 0 ? `${overdueTasks} vencidas` : 'ninguna vencida'} icon={<ListChecks />} color={overdueTasks > 0 ? '#EF6B73' : '#38BDF8'} />
        <Stat label="Ingresos del mes" value={money(monthSummary.incomeCents)} hint={`${monthShort(currentMonth)}`} icon={<ArrowUpRight />} color="#34C98A" />
        <Stat label="Gastos del mes" value={money(monthSummary.expenseCents)} hint={`${monthTxns.filter((t) => t.type === 'expense').length} movimientos`} icon={<ArrowDownRight />} color="#EF6B73" />
        <Stat
          label="Balance del mes"
          value={<span className={monthSummary.balanceCents >= 0 ? 'text-success' : 'text-danger'}>{money(monthSummary.balanceCents)}</span>}
          hint={monthSummary.savingsRatePct === null ? 'sin ingresos este mes' : `Tasa de ahorro: ${Math.round(monthSummary.savingsRatePct)} %`}
          icon={<PiggyBank />}
          color="#F2A65A"
          className="col-span-2 xl:col-span-1"
        />
      </div>

      {projects.length === 0 && txns.length === 0 ? (
        <EmptyState
          icon={<Briefcase />}
          title="Empieza con tu actividad económica"
          description="Crea un proyecto, registra ingresos y gastos y, si lo necesitas, lleva tus inversiones. Aquí verás tu balance, evolución financiera y próximos vencimientos."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/negocios/proyectos?new=1">
                  <Plus /> Nuevo proyecto
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/negocios/finanzas?new=1">Registrar movimiento</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-7">
            <ChartCard title="Evolución financiera mensual" description="Ingresos y gastos por mes · últimos 6 meses con actividad" icon={TrendingUp} iconColor="#34C98A" empty={monthly.length === 0} emptyText="Sin movimientos registrados" emptyDescription="Registra ingresos y gastos en Finanzas.">
              <BarSeries
                data={monthlySeries}
                xKey="label"
                height={240}
                series={[
                  { key: 'Ingresos', label: 'Ingresos', color: '#34C98A' },
                  { key: 'Gastos', label: 'Gastos', color: '#EF6B73' },
                ]}
                valueFormatter={(v) => moneyCompact(Math.round(Number(v) * 100))}
              />
            </ChartCard>
          </div>
          <div className="col-span-12 lg:col-span-5">
            <ChartCard title="Gastos por categoría" description={`Mes actual (${monthShort(currentMonth)})`} icon={Wallet} iconColor="#EF6B73" empty={expenseDonut.length === 0} emptyText="Sin gastos este mes">
              <DonutChart data={expenseDonut} height={190} centerLabel="gastado" centerValue={moneyCompact(monthSummary.expenseCents)} valueFormatter={(v) => moneyCompact(Math.round(v * 100))} />
            </ChartCard>
          </div>

          <div className="col-span-12 lg:col-span-7">
            <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-fg">Rendimiento por proyecto</h3>
                  <p className="text-xs text-muted">Cumplimiento de tareas e ingresos/gastos imputados</p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/negocios/proyectos">
                    Ver proyectos <ChevronRight />
                  </Link>
                </Button>
              </div>
              {projectPerformance.length === 0 ? (
                <div className="p-4">
                  <EmptyState compact icon={<FolderKanban />} title="Sin proyectos" description="Crea un proyecto para medir su avance y sus resultados." action={<Button asChild size="sm" variant="secondary"><Link to="/negocios/proyectos?new=1">Nuevo proyecto</Link></Button>} />
                </div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {projectPerformance.map((p) => (
                    <li key={p.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <Link to={`/negocios/proyectos/${p.id}`} className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-fg hover:text-primary">{p.name}</span>
                          <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium', PROJECT_TONE[p.status] ?? 'bg-elevated text-muted')}>{labelOf(PROJECT_STATUS_LABELS, p.status)}</span>
                        </Link>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-fg">{p.pct === null ? '—' : `${p.pct} %`}</span>
                      </div>
                      <Progress value={p.pct} color="#16B8A6" className="mt-1.5" />
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
                        <span>{p.done}/{p.total} tareas</span>
                        {p.income > 0 && <span className="text-success">Ingresos: {money(p.income)}</span>}
                        {p.expense > 0 && <span className="text-danger">Gastos: {money(p.expense)}</span>}
                        {p.income === 0 && p.expense === 0 && <span>Sin movimientos imputados</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5">
            <div className="h-full rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-fg">Próximos vencimientos</h3>
                  <p className="text-xs text-muted">Tareas y objetivos de proyecto</p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/negocios/proyectos">Gestionar</Link>
                </Button>
              </div>
              {deadlines.length === 0 ? (
                <div className="p-4">
                  <EmptyState compact icon={<CalendarClock />} title="Sin vencimientos próximos" description="Añade fechas objetivo a tus tareas y proyectos para verlas aquí." />
                </div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {deadlines.map((d) => (
                    <li key={d.key} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary/15 text-secondary" style={{ backgroundColor: 'rgb(var(--c-secondary) / 0.14)' }}>
                        <span className="text-sm font-bold leading-none tabular-nums">{Number(d.date.slice(8, 10))}</span>
                        <span className="text-[9px] uppercase leading-tight">{MONTH_SHORT[Number(d.date.slice(5, 7)) - 1]}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link to={`/negocios/proyectos/${d.projectId}`} className="block truncate text-[13px] font-medium text-fg hover:text-primary">
                          {d.title}
                        </Link>
                        <p className="text-[11px] text-muted">
                          {d.kind} · {formatISODate(d.date)} · {dueLabel(d.date, today)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="col-span-12">
            <div className="grid gap-3 sm:grid-cols-3">
              <Link to="/negocios/finanzas" className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3.5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary"><Wallet className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-fg">Finanzas</span>
                  <span className="block truncate text-xs text-muted">Movimientos, categorías, presupuestos y balance</span>
                </span>
                <ChevronRight className="size-4 text-muted group-hover:text-primary" />
              </Link>
              <Link to="/negocios/inversiones" className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3.5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30">
                <span className="flex size-10 items-center justify-center rounded-xl bg-info/15 text-info"><TrendingUp className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-fg">Inversiones</span>
                  <span className="block truncate text-xs text-muted">Cartera, operaciones, valoraciones y rentabilidad</span>
                </span>
                <ChevronRight className="size-4 text-muted group-hover:text-primary" />
              </Link>
              <Link to="/negocios/proyectos" className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3.5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30">
                <span className="flex size-10 items-center justify-center rounded-xl bg-secondary/15 text-secondary"><FolderKanban className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-fg">Proyectos</span>
                  <span className="block truncate text-xs text-muted">Tareas en lista y Kanban, plazos y presupuesto</span>
                </span>
                <ChevronRight className="size-4 text-muted hover:text-primary" />
              </Link>
            </div>
          </div>
        </div>
      )}
      <p className="text-[11px] text-muted">
        Período de referencia: mes actual ({monthShort(currentMonth)}) para ingresos, gastos y balance · próximo vencimiento: {deadlines[0] ? relativeDayLabel(deadlines[0].date, today) : 'ninguno'}. Los importes se guardan en céntimos enteros.
      </p>
    </div>
  );
}
