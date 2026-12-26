import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Plus, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { DASHBOARD_WIDGETS, PERIOD_OPTIONS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateLong } from '@/lib/utils';
import type { DashboardData, WidgetConfig } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { ErrorState, Skeleton } from '@/components/ui/misc';
import { KpiCards } from '@/components/dashboard/KpiCards';
import {
  BusinessCard,
  EnergyCard,
  HabitsCard,
  HealthCard,
  IndicatorsWidget,
  RecentActivityCard,
  StudiesCard,
  WeeklyEvolutionWidget,
} from '@/components/dashboard/widgets';
import { AlertsWidget, MiniCalendarWidget, QuickNotesWidget, TodayTasksWidget } from '@/components/dashboard/rail';
import { CustomizeDialog } from '@/components/dashboard/CustomizeDialog';

// En pantallas medianas y pequeñas (media pantalla) todo va a una columna: se lee mejor y no quedan huecos.
const SPAN: Record<string, string> = {
  sm: 'col-span-12 lg:col-span-6 xl:col-span-4',
  md: 'col-span-12 lg:col-span-6',
  lg: 'col-span-12 xl:col-span-8',
  full: 'col-span-12',
};

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-44" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[98px] w-full rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4">
        <Skeleton className="col-span-12 h-[300px] rounded-2xl lg:col-span-6" />
        <Skeleton className="col-span-12 h-[300px] rounded-2xl lg:col-span-6" />
        <Skeleton className="col-span-12 h-[280px] rounded-2xl sm:col-span-6 xl:col-span-4" />
        <Skeleton className="col-span-12 h-[280px] rounded-2xl sm:col-span-6 xl:col-span-4" />
        <Skeleton className="col-span-12 h-[280px] rounded-2xl sm:col-span-6 xl:col-span-4" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { profile, today, weekStartsOn, demo } = useApp();
  const { data, isLoading, isError, error, refetch } = useApi<DashboardData>('/api/dashboard');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  // El menú de opciones de las tarjetas enlaza a /?customize=1 para abrir la personalización.
  useEffect(() => {
    if (searchParams.get('customize') !== '1') return;
    setCustomizeOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('customize');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const updateLayout = useApiMutation((payload: Record<string, unknown>) => api.put('/api/dashboard/layout', payload), {
    invalidate: ['/api/dashboard'],
  });

  const widgets = useMemo<WidgetConfig[]>(() => {
    if (!data) return [];
    const defs = DASHBOARD_WIDGETS;
    const known = new Set(defs.map((d) => d.key));
    const byKey = new Map(data.layout.widgets.filter((w) => known.has(w.widgetKey)).map((w) => [w.widgetKey, w]));
    const merged: WidgetConfig[] = [];
    defs.forEach((d, i) => {
      const w = byKey.get(d.key);
      if (w) merged.push(w);
      else merged.push({ widgetKey: d.key, visible: true, order: 100 + i, size: d.key === 'kpis' ? 'full' : d.defaultSize });
    });
    return merged.sort((a, b) => a.order - b.order);
  }, [data]);

  if (isLoading) return <DashboardSkeleton />;
  if (isError || !data) return <ErrorState message={(error as any)?.message || 'Error al cargar el dashboard'} onRetry={() => refetch()} />;

  const firstName = profile.name.trim().split(/\s+/)[0] || '';
  const visible = widgets.filter((w) => w.visible);
  const mainWidgets = visible.filter((w) => (DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey)?.area ?? 'main') === 'main');
  const railWidgets = visible.filter((w) => DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey)?.area === 'rail');

  const changePeriod = (period: string) => {
    updateLayout.mutate({ period }, { onSuccess: () => toast.success('Período actualizado') });
  };

  const renderMain = (w: WidgetConfig) => {
    switch (w.widgetKey) {
      case 'kpis':
        return <KpiCards data={data} weekStartsOn={weekStartsOn} />;
      case 'indicators':
        return <IndicatorsWidget data={data} />;
      case 'weekly_evolution':
        return <WeeklyEvolutionWidget data={data} />;
      case 'health_card':
        return <HealthCard data={data} />;
      case 'studies_card':
        return <StudiesCard data={data} />;
      case 'business_card':
        return <BusinessCard data={data} />;
      case 'habits_card':
        return <HabitsCard data={data} />;
      case 'energy_card':
        return <EnergyCard data={data} />;
      case 'recent_activity':
        return <RecentActivityCard data={data} />;
      default:
        return null;
    }
  };

  const renderRail = (w: WidgetConfig) => {
    switch (w.widgetKey) {
      case 'today_tasks':
        return <TodayTasksWidget data={data} />;
      case 'calendar':
        return <MiniCalendarWidget data={data} />;
      case 'alerts':
        return <AlertsWidget data={data} />;
      case 'quick_notes':
        return <QuickNotesWidget data={data} />;
      default:
        return null;
    }
  };

  const todayCount = data.todayTasks.length;
  const summaryLine =
    todayCount > 0 || data.kpis.habits.pendingToday > 0
      ? `Tienes ${todayCount} ${todayCount === 1 ? 'tarea pendiente' : 'tareas pendientes'} y ${data.kpis.habits.pendingToday} ${data.kpis.habits.pendingToday === 1 ? 'hábito por completar' : 'hábitos por completar'} hoy.`
      : data.kpis.health.todayWorkouts > 0 || data.kpis.studies.studiedTodayMin > 0
        ? 'Buen ritmo: ya has registrado actividad hoy.'
        : 'Empieza el día registrando un entrenamiento, una sesión de estudio o marcando tus hábitos.';

  return (
    <div className="space-y-4">
      <section className="card-surface relative animate-rise overflow-hidden rounded-2xl border border-line/70 px-5 py-5 sm:px-6">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_at_right,rgb(var(--c-primary)/0.16),transparent_68%)]" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary/90">
              <span className="inline-block size-1.5 rounded-full bg-primary shadow-[0_0_10px_rgb(var(--c-primary))]" />
              <span className="first-letter:uppercase">{formatDateLong(today)}</span>
              {demo && <span className="rounded-md border border-secondary/40 bg-secondary/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-secondary">ENTORNO DEMO</span>}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg sm:text-[30px]">
              Hola{firstName ? `, ${firstName}` : ''}
              <span className="text-primary">.</span>
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <CalendarDays className="size-3.5" />
              <span>{summaryLine}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <div className="md:hidden">
            <Select value={data.period} onChange={(e) => changePeriod(e.target.value)} className="w-[150px]" aria-label="Período del dashboard" disabled={updateLayout.isPending}>
              {PERIOD_OPTIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </div>
          <Button variant="secondary" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal /> Personalizar
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/habitos?new=1">
              <Plus /> Hábito
            </Link>
          </Button>
          </div>
        </div>
      </section>

      {visible.length === 0 && (
        <div className="card-surface animate-rise rounded-2xl border border-dashed border-line bg-card px-6 py-10 text-center shadow-soft">
          <p className="text-sm font-medium text-fg">Todos los widgets están ocultos</p>
          <p className="mt-1 text-xs text-muted">Abre «Personalizar» para volver a mostrar los que necesites.</p>
          <Button className="mt-3" variant="secondary" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal /> Personalizar dashboard
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1">
          <div className="grid grid-flow-row-dense grid-cols-12 gap-4">
            {mainWidgets.map((w, i) => {
              const def = DASHBOARD_WIDGETS.find((d) => d.key === w.widgetKey);
              const span = def?.key === 'kpis' ? 'col-span-12' : SPAN[w.size] ?? SPAN.md;
              const content = renderMain(w);
              if (!content) return null;
              return (
                <div key={w.widgetKey} className={cn('min-w-0', span, def?.key !== 'kpis' && 'animate-rise')} style={def?.key === 'kpis' ? undefined : { animationDelay: `${Math.min(i, 8) * 55}ms` }}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>
        {railWidgets.length > 0 && (
          <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:w-[340px] xl:grid-cols-1">
            {railWidgets.map((w, i) => (
              <div key={w.widgetKey} className="min-w-0 animate-rise" style={{ animationDelay: `${(mainWidgets.length + i) * 55}ms` }}>
                {renderRail(w)}
              </div>
            ))}
          </div>
        )}
      </div>

      <CustomizeDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        widgets={widgets}
        saving={updateLayout.isPending}
        onSave={(next) =>
          updateLayout.mutate(
            { widgets: next },
            {
              onSuccess: () => {
                toast.success('Dashboard personalizado guardado');
                setCustomizeOpen(false);
              },
            },
          )
        }
      />
    </div>
  );
}
