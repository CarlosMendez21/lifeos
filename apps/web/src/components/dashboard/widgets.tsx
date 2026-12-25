import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Circle,
  GraduationCap,
  HeartPulse,
  History,
  ListTodo,
  Minus,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { formatCents, formatCentsCompact } from '@lifeos/shared';
import { useApp } from '@/lib/app-context';
import { cn, formatDateMedium, formatDateShort, formatISODate, hm, pctLabel, relativeDayLabel, weightLabel } from '@/lib/utils';
import type { DashboardData } from '@/lib/types';
import { AreaTrend, BarSeries, ChartCard, LineTrend } from '@/components/charts';
import { CardMenu } from '@/components/ui/card';
import { EmptyState, InfoHint, Progress, ProgressRing, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { HabitIcon } from '@/components/shared/HabitIcon';
import { INDICATOR_ICONS, ACTIVITY_META } from '@/lib/ui-maps';
import { formatDateTimeLocal } from '@/lib/utils';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// ───────────── Indicadores generales ─────────────

export function IndicatorsWidget({ data }: { data: DashboardData }) {
  return (
    <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Activity className="size-[18px]" />
        </span>
        <div>
          <h3 className="flex items-center gap-1.5 text-[15px] font-semibold leading-tight text-fg">
            Cumplimiento por área
            <InfoHint>
              <span className="block space-y-1">
                <span className="block font-semibold">Cómo se calcula</span>
                <span className="block">Salud = entrenamientos de la semana ÷ objetivo semanal.</span>
                <span className="block">Estudios = minutos de estudio ÷ objetivo semanal.</span>
                <span className="block">Hábitos = registros completados ÷ esperados según su frecuencia.</span>
                <span className="block">Negocios = tareas completadas ÷ totales en proyectos activos.</span>
                <span className="block">Energía = media de check-ins (1-10) × 10.</span>
                <span className="block pt-1 opacity-80">«Cumplimiento medio» es la media de las cuatro áreas con objetivo. Los objetivos se cambian en Configuración.</span>
              </span>
            </InfoHint>
          </h3>
          <p className="text-xs text-muted">{data.bounds.label} · no es un índice de bienestar</p>
        </div>
      </div>
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="flex shrink-0 flex-col items-center">
          <ProgressRing value={data.overallPct} size={136} stroke={11}>
            <span className="text-[26px] font-semibold leading-none tabular-nums text-fg">{data.overallPct === null ? '—' : `${Math.round(data.overallPct)}%`}</span>
            <span className="mt-1 max-w-[86px] text-[10px] leading-tight text-muted">Cumplimiento medio</span>
          </ProgressRing>
          <p className="mt-1 text-[10px] text-muted">Media de 4 áreas</p>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-2.5">
          {data.indicators.map((ind) => {
            const Icon = INDICATOR_ICONS[ind.key] ?? Activity;
            return (
              <li key={ind.key} className="flex items-center gap-2.5" title={ind.detail}>
                <Icon className="size-[17px] shrink-0" style={{ color: ind.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[13px] text-fg">{ind.label}</span>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted">{ind.value === null ? '—' : `${ind.value}%`}</span>
                  </div>
                  <Progress value={ind.value} color={ind.color} className="mt-1 h-[7px]" />
                  <p className="mt-0.5 truncate text-[10px] text-muted">{ind.detail}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ───────────── Evolución ─────────────

type EvoMetric = 'minutes' | 'habits' | 'energy' | 'tasks';

export function WeeklyEvolutionWidget({ data }: { data: DashboardData }) {
  const [metric, setMetric] = useState<EvoMetric>('minutes');
  const evo = data.evolution;
  const chartData = useMemo(
    () =>
      evo.map((e) => ({
        ...e,
        label: formatDateShort(e.date),
        workout: e.workoutMinutes,
        study: e.studyMinutes,
        habitsDone: e.habitsCompleted,
        habitsPlanned: e.habitsScheduled,
        energyValue: e.energy,
        tasks: e.tasksCompleted,
      })),
    [evo],
  );
  const isEmpty = useMemo(() => {
    if (metric === 'minutes') return evo.every((e) => e.workoutMinutes === 0 && e.studyMinutes === 0);
    if (metric === 'habits') return evo.every((e) => e.habitsCompleted === 0 && e.habitsScheduled === 0);
    if (metric === 'energy') return evo.every((e) => e.energy === null);
    return evo.every((e) => e.tasksCompleted === 0);
  }, [evo, metric]);

  const buttons: { key: EvoMetric; label: string }[] = [
    { key: 'minutes', label: 'Tiempo' },
    { key: 'habits', label: 'Hábitos' },
    { key: 'energy', label: 'Energía' },
    { key: 'tasks', label: 'Tareas' },
  ];

  return (
    <ChartCard
      title="Evolución"
      description={`${data.bounds.label} · ${formatDateShort(data.evolution[0]?.date ?? data.today)} – ${formatDateShort(data.today)}`}
      icon={TrendingUp}
      empty={isEmpty}
      emptyText="Sin actividad en este período"
      emptyDescription="Registra entrenamientos, estudio, hábitos o check-ins para ver la evolución."
      action={
        <div className="flex flex-wrap gap-1 rounded-lg border border-line/60 bg-bg/40 p-0.5">
          {buttons.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setMetric(b.key)}
              className={cn('rounded-md px-2 py-1 text-[11px] font-medium transition-colors', metric === b.key ? 'bg-elevated text-fg shadow-sm' : 'text-muted hover:text-fg')}
            >
              {b.label}
            </button>
          ))}
        </div>
      }
    >
      {metric === 'minutes' && (
        <AreaTrend
          data={chartData}
          xKey="label"
          height={226}
          series={[
            { key: 'study', label: 'Estudio (min)', color: '#F2A65A' },
            { key: 'workout', label: 'Entrenamiento (min)', color: '#16B8A6' },
          ]}
          valueFormatter={(v) => `${v} min`}
          tooltipLabelFormatter={(l) => l}
        />
      )}
      {metric === 'habits' && (
        <LineTrend
          data={chartData}
          xKey="label"
          height={226}
          series={[
            { key: 'habitsPlanned', label: 'Programados', color: '#94A6B2' },
            { key: 'habitsDone', label: 'Completados', color: '#34C98A' },
          ]}
          valueFormatter={(v) => `${v} hábitos`}
        />
      )}
      {metric === 'energy' && (
        <LineTrend
          data={chartData}
          xKey="label"
          height={226}
          yDomain={[0, 10]}
          series={[{ key: 'energyValue', label: 'Energía (1-10)', color: '#F2A65A' }]}
          valueFormatter={(v) => `${v} / 10`}
        />
      )}
      {metric === 'tasks' && (
        <BarSeries
          data={chartData}
          xKey="label"
          height={226}
          series={[{ key: 'tasks', label: 'Tareas completadas', color: '#38BDF8' }]}
          valueFormatter={(v) => `${v} tareas`}
        />
      )}
    </ChartCard>
  );
}

// ───────────── Salud ─────────────

export function HealthCard({ data }: { data: DashboardData }) {
  const { weightUnit, locale } = useApp();
  const h = data.kpis.health;
  const chartData = data.evolution.slice(-14).map((e) => ({ label: formatDateShort(e.date), min: e.workoutMinutes, sessions: e.workoutSessions }));
  const hasChart = chartData.some((c) => c.min > 0 || c.sessions > 0);
  return (
    <ChartCard
      title="Salud y forma física"
      icon={HeartPulse}
      iconColor="#16B8A6"
      menu={
        <CardMenu
          items={[
            { label: 'Ver módulo', to: '/salud' },
            { label: 'Personalizar dashboard', to: '/?customize=1' },
          ]}
        />
      }
      empty={false}
    >
      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Entrenos"
          value={
            <span className="flex items-center gap-1.5">
              <span className="flex size-5 items-center justify-center rounded-full bg-success/20 text-success"><CheckCircle2 className="size-3.5" /></span>
              {h.weekWorkouts}/{h.weekWorkoutGoal}
            </span>
          }
          hint="esta semana"
        />
        <Stat label="Calorías hoy" value={h.caloriesLogged ? `${locale === 'es-ES' ? h.caloriesToday.toLocaleString('es-ES') : h.caloriesToday}` : '—'} hint={h.caloriesLogged ? 'kcal registradas' : 'sin comidas'} />
        <Stat
          label="Peso"
          value={h.lastWeightKg !== null ? weightLabel(h.lastWeightKg, weightUnit, 1) : '—'}
          hint={
            h.weightDeltaKg !== null ? (
              <span className={cn('inline-flex items-center gap-0.5', h.weightDeltaKg <= 0 ? 'text-success' : 'text-warning')}>
                {h.weightDeltaKg <= 0 ? <ArrowDownRight className="size-3" /> : <ArrowUpRight className="size-3" />}
                {h.weightDeltaKg > 0 ? '+' : ''}
                {weightLabel(h.weightDeltaKg, weightUnit, 1)}
              </span>
            ) : h.lastWeightDate ? (
              formatDateShort(h.lastWeightDate)
            ) : (
              'sin registros'
            )
          }
        />
      </div>
      <div className="mt-3">
        <p className="mb-1 px-1 text-[11px] font-medium text-muted">Minutos de entrenamiento (últimos 14 días)</p>
        {hasChart ? (
          <BarSeries
            data={chartData}
            xKey="label"
            height={128}
            showLegend={false}
            series={[{ key: 'min', label: 'Minutos', color: '#16B8A6' }]}
            valueFormatter={(v) => `${v} min`}
          />
        ) : (
          <EmptyState compact icon={<HeartPulse />} title="Sin entrenamientos recientes" description="Registra una sesión para ver tu actividad." action={<Button asChild size="sm" variant="secondary"><Link to="/salud/entrenamientos/nuevo">Registrar entrenamiento</Link></Button>} />
        )}
      </div>
    </ChartCard>
  );
}

// ───────────── Estudios ─────────────

export function StudiesCard({ data }: { data: DashboardData }) {
  const s = data.kpis.studies;
  return (
    <ChartCard
      title="Estudios y conocimientos"
      icon={GraduationCap}
      iconColor="#F2A65A"
      menu={
        <CardMenu
          items={[
            { label: 'Ver módulo', to: '/estudios' },
            { label: 'Personalizar dashboard', to: '/?customize=1' },
          ]}
        />
      }
    >
      <div className="space-y-3">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-xs text-muted">Progreso de módulos {s.activeModules > 0 ? `· ${s.activeModules} activos` : ''}</span>
            <span className="text-xs font-semibold tabular-nums text-fg">{s.moduleProgressPct === null ? '—' : `${Math.round(s.moduleProgressPct)} %`}</span>
          </div>
          <Progress value={s.moduleProgressPct} color="#F2A65A" className="h-2.5" />
          <p className="mt-1 text-[11px] text-muted">Media del temario completado de todos los módulos con datos.</p>
        </div>
        {s.modulesOverview.length > 0 ? (
          <ul className="space-y-2">
            {s.modulesOverview.map((m: any) => (
              <li key={m.id}>
                <Link to={`/estudios/modulos/${m.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-elevated/60">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-elevated text-muted">
                    <ListTodo className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-fg">{m.name}</span>
                    <span className="block truncate text-[11px] text-muted">
                      {m.subjectName}
                      {m.topicsTotal > 0 ? ` · ${m.topicsDone}/${m.topicsTotal} temas` : ' · sin temario'}
                    </span>
                  </span>
                  <span className="w-20 shrink-0">
                    <Progress value={m.progressPct} color={m.color} />
                  </span>
                  <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted">{m.progressPct === null ? '—' : `${Math.round(m.progressPct)}%`}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact icon={<GraduationCap />} title="Aún no hay módulos" description="Crea una asignatura y un módulo para seguir tu temario." action={<Button asChild size="sm" variant="secondary"><Link to="/estudios/modulos?new=1">Crear módulo</Link></Button>} />
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-line/50 pt-2.5 text-[11px] text-muted">
          <span className="rounded-md bg-elevated px-2 py-1">
            Estudiado hoy: <span className="font-semibold text-fg">{hm(s.studiedTodayMin)}</span>
          </span>
          <span className="rounded-md bg-elevated px-2 py-1">
            Tareas pendientes: <span className="font-semibold text-fg">{s.pendingTasks}</span>
          </span>
          {s.nextExam ? (
            <span className="rounded-md bg-secondary/15 px-2 py-1 text-secondary">
              Examen: {s.nextExam.name} · {relativeDayLabel(s.nextExam.date, data.today)} ({formatDateShort(s.nextExam.date)})
            </span>
          ) : (
            <span className="rounded-md bg-elevated px-2 py-1">Sin exámenes próximos</span>
          )}
        </div>
      </div>
    </ChartCard>
  );
}

// ───────────── Negocios ─────────────

export function BusinessCard({ data }: { data: DashboardData }) {
  const { currency, locale } = useApp();
  const b = data.kpis.business;
  return (
    <ChartCard
      title="Negocios / Business"
      icon={Briefcase}
      iconColor="#38BDF8"
      menu={
        <CardMenu
          items={[
            { label: 'Ver módulo', to: '/negocios' },
            { label: 'Personalizar dashboard', to: '/?customize=1' },
          ]}
        />
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Ingresos (mes)" value={<span className="text-success">{formatCentsCompact(b.incomeMonthCents, currency, locale)}</span>} hint="registrados este mes" />
        <Stat label="Gastos (mes)" value={<span className="text-danger">{formatCentsCompact(b.expenseMonthCents, currency, locale)}</span>} hint={`Balance: ${formatCents(b.balanceMonthCents, currency, locale)}`} />
      </div>
      <div className="mt-3">
        <p className="mb-1.5 px-1 text-[11px] font-medium text-muted">Proyectos activos · {b.activeProjects}</p>
        {b.projectsOverview.length > 0 ? (
          <ul className="space-y-2">
            {b.projectsOverview.map((p: any) => (
              <li key={p.id}>
                <Link to={`/negocios/proyectos/${p.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-elevated/60">
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.priority === 'high' ? '#EF6B73' : p.priority === 'medium' ? '#38BDF8' : '#34C98A' }} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-fg">{p.name}</span>
                  <span className="w-24 shrink-0">
                    <Progress value={p.progressPct} color="#38BDF8" />
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted">{p.progressPct === null ? '—' : `${Math.round(p.progressPct)}%`}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact icon={<Briefcase />} title="Sin proyectos activos" description="Crea un proyecto para organizar tareas e ingresos." action={<Button asChild size="sm" variant="secondary"><Link to="/negocios/proyectos?new=1">Crear proyecto</Link></Button>} />
        )}
      </div>
      {b.upcomingDeadlines.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/50 pt-2.5 text-[11px] text-muted">
          Próximo vencimiento:
          <span className="rounded-md bg-elevated px-2 py-1 text-fg">
            {b.upcomingDeadlines[0].name} · {relativeDayLabel(b.upcomingDeadlines[0].targetDate, data.today)} ({formatDateShort(b.upcomingDeadlines[0].targetDate)})
          </span>
        </div>
      )}
    </ChartCard>
  );
}

// ───────────── Hábitos ─────────────

export function HabitsCard({ data }: { data: DashboardData }) {
  const h = data.kpis.habits;
  const tracker = data.habitsTracker.slice(0, 6);
  const today = data.today;
  return (
    <ChartCard
      title="Hábitos"
      icon={CheckCircle2}
      iconColor="#34C98A"
      menu={
        <CardMenu
          items={[
            { label: 'Abrir tracker', to: '/habitos/tracker' },
            { label: 'Ver módulo', to: '/habitos' },
            { label: 'Personalizar dashboard', to: '/?customize=1' },
          ]}
        />
      }
      empty={false}
    >
      {tracker.length === 0 ? (
        <EmptyState compact icon={<CheckCircle2 />} title="Aún no tienes hábitos activos" description="Crea un hábito y empieza a construir tu racha." action={<Button asChild size="sm" variant="secondary"><Link to="/habitos?new=1">Crear hábito</Link></Button>} />
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <div className="flex shrink-0 flex-col items-center pt-1">
            <ProgressRing value={h.complianceTodayPct} size={104} stroke={9} color="#34C98A">
              <span className="text-xl font-semibold tabular-nums text-fg">{h.complianceTodayPct === null ? '—' : `${Math.round(h.complianceTodayPct)}%`}</span>
              <span className="mt-0.5 text-[10px] text-muted">
                {h.completedToday} de {h.scheduledToday}
              </span>
            </ProgressRing>
            <span className="mt-1 text-[10px] text-muted">completados hoy</span>
            {h.complianceWeekPct !== null && <span className="mt-1 rounded-md bg-elevated px-2 py-0.5 text-[10px] text-muted">Semana: {Math.round(h.complianceWeekPct)} %</span>}
          </div>
          <div className="scrollbar-thin w-full min-w-0 flex-1 overflow-x-auto">
            <table className="w-full min-w-[380px] border-separate border-spacing-y-1 text-xs">
              <thead>
                <tr>
                  <th className="w-[42%] text-left font-medium text-muted" />
                  {data.weekDays.map((d) => (
                    <th key={d} className={cn('px-0.5 text-center text-[10px] font-medium', d === today ? 'text-primary' : d > today ? 'text-muted/40' : 'text-muted')}>
                      {WEEKDAYS[(new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tracker.map((hbt) => (
                  <tr key={hbt.id}>
                    <td className="pr-2">
                      <Link to="/habitos/tracker" className="flex items-center gap-2 rounded-md py-0.5 hover:text-primary">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: `color-mix(in srgb, ${hbt.color} 18%, transparent)`, color: hbt.color }}>
                          <HabitIcon name={hbt.icon} className="size-3.5" />
                        </span>
                        <span className="truncate text-[12px] text-fg">{hbt.name}</span>
                      </Link>
                    </td>
                    {data.weekDays.map((d) => {
                      const st = hbt.days[d];
                      const future = d > today;
                      const title = `${hbt.name} · ${formatISODate(d)}${st?.value !== null && st?.value !== undefined ? ` · ${st.value}${hbt.unit ? ` ${hbt.unit}` : ''}` : ''}`;
                      return (
                        <td key={d} className="px-0.5 text-center" title={title}>
                          <span className="inline-flex size-6 items-center justify-center rounded-full">
                            {!st || !st.scheduled ? (
                              <span className="size-1 rounded-full bg-line" />
                            ) : st.completed ? (
                              <span className="flex size-[19px] items-center justify-center rounded-full text-primary-fg" style={{ backgroundColor: hbt.color }}>
                                <CheckCircle2 className="size-3.5" strokeWidth={2.6} />
                              </span>
                            ) : (
                              <span className={cn('size-[17px] rounded-full border-2', future ? 'border-line/50 border-dashed' : 'border-line', d === today && 'border-primary/70')} />
                            )}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ChartCard>
  );
}

// ───────────── Energía ─────────────

export function EnergyCard({ data }: { data: DashboardData }) {
  const today = data.energy.today;
  const series = data.energy.series.filter((s) => s.energy !== null).map((s) => ({ label: formatDateShort(s.date), energy: s.energy }));
  return (
    <ChartCard
      title="Energía (hoy)"
      icon={Zap}
      iconColor="#F2A65A"
      action={<Link to="/salud/estado" className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-elevated">{today ? 'Editar' : 'Registrar'}</Link>}
      empty={false}
    >
      {today ? (
        <div className="space-y-2.5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-semibold tabular-nums text-fg">{today.energy}</span>
            <span className="text-sm text-muted">/ 10</span>
            {data.energy.average !== null && <span className="ml-auto text-[11px] text-muted">Media del período: {data.energy.average.toFixed(1)}</span>}
          </div>
          <Progress value={today.energy * 10} color="#F2A65A" className="h-2.5" />
          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-lg bg-elevated/60 px-2 py-1.5">
              <div className="text-muted">Fatiga</div>
              <div className="font-semibold tabular-nums text-fg">{today.fatigue}/10</div>
            </div>
            <div className="rounded-lg bg-elevated/60 px-2 py-1.5">
              <div className="text-muted">Motivación</div>
              <div className="font-semibold tabular-nums text-fg">{today.motivation}/10</div>
            </div>
            <div className="rounded-lg bg-elevated/60 px-2 py-1.5">
              <div className="text-muted">Descanso</div>
              <div className="font-semibold tabular-nums text-fg">{today.perceivedRest}/10</div>
            </div>
          </div>
          {series.length > 1 && (
            <div className="pt-1">
              <BarSeries data={series} xKey="label" height={104} showLegend={false} series={[{ key: 'energy', label: 'Energía', color: '#F2A65A' }]} valueFormatter={(v) => `${v}/10`} />
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          compact
          icon={<Zap />}
          title="Sin check-in hoy"
          description="Registra tu energía, fatiga y motivación en menos de un minuto."
          action={<Button asChild size="sm" variant="secondary"><Link to="/salud/estado">Registrar check-in</Link></Button>}
        />
      )}
    </ChartCard>
  );
}

// ───────────── Actividad reciente ─────────────

export function RecentActivityCard({ data }: { data: DashboardData }) {
  const { settings } = useApp();
  return (
    <ChartCard title="Actividad reciente" icon={History} iconColor="#94A6B2" empty={data.recentActivity.length === 0} emptyText="Sin actividad todavía" emptyDescription="Lo que registres aparecerá aquí.">
      <ul className="space-y-1">
        {data.recentActivity.map((a) => {
          const meta = ACTIVITY_META[a.kind] ?? ACTIVITY_META.other;
          const Icon = meta.icon;
          return (
            <li key={a.id}>
              <Link to={a.link} className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-elevated/60">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}>
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] text-fg">{a.title}</span>
                  <span className="block truncate text-[11px] text-muted">{a.subtitle}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-[10px] tabular-nums text-muted">{formatDateTimeLocal(a.at, settings.timezone)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </ChartCard>
  );
}

void ArrowUpRight;
void Circle;
void Minus;
void pctLabel;
void formatDateMedium;
