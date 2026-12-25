import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Briefcase, CheckCircle2, GraduationCap, HeartPulse, Minus, type LucideIcon } from 'lucide-react';
import { formatCents, formatNumber } from '@lifeos/shared';
import { cn, formatDateMedium, hm, pctLabel, signedKg, weightLabel } from '@/lib/utils';
import { Sparkline } from '@/components/charts';
import { ProgressRing } from '@/components/ui/misc';
import type { DashboardData } from '@/lib/types';

interface KpiDelta {
  dir: 'up' | 'down' | 'flat';
  text: string;
  title: string;
}

interface KpiCardProps {
  to: string;
  title: string;
  icon: LucideIcon;
  color: string;
  main: React.ReactNode;
  sub: React.ReactNode;
  ringValue: number | null;
  ringLabel?: string;
  trend?: number[];
  trendLabel?: string;
  delta?: KpiDelta | null;
  index?: number;
}

function deltaOf(diff: number): KpiDelta['dir'] {
  return diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
}

function KpiCard({ to, title, icon: Icon, color, main, sub, ringValue, ringLabel, trend, trendLabel, delta, index = 0 }: KpiCardProps) {
  return (
    <Link
      to={to}
      title={ringLabel ? `${title} · ${ringLabel}` : title}
      className="shine card-surface group relative flex animate-rise flex-col gap-2 overflow-hidden rounded-2xl border p-4 shadow-soft transition-all duration-300 ease-smooth hover:-translate-y-1 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      style={{
        borderColor: `color-mix(in srgb, ${color} 30%, rgb(var(--c-border)))`,
        background: `linear-gradient(135deg, color-mix(in srgb, ${color} 16%, rgb(var(--c-card) / 0.6)) 0%, rgb(var(--c-card) / 0.62) 58%)`,
        animationDelay: `${index * 70}ms`,
      }}
    >
      <div className="flex items-center gap-2">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-white/[0.06] transition-transform duration-300 ease-spring group-hover:-rotate-3 group-hover:scale-110"
          style={{ backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)`, color }}
        >
          <Icon className="size-[18px]" />
        </span>
        <p className="type-label min-w-0 flex-1 truncate">{title}</p>
        <ProgressRing value={ringValue} size={42} stroke={4.5} color={color} className="transition-transform duration-300 ease-spring group-hover:scale-105">
          <span className="text-[10px] font-semibold tabular-nums text-fg">{ringValue === null ? '—' : pctLabel(ringValue).replace(' %', '%')}</span>
        </ProgressRing>
      </div>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-tight text-fg">{main}</p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{sub}</p>
      </div>
      {(delta || trend) && (
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0 flex-1">
            {delta && (
              <span
                title={delta.title}
                className={cn(
                  'inline-flex max-w-full items-center gap-0.5 truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-4 tabular-nums',
                  delta.dir === 'flat' ? 'bg-elevated text-muted' : delta.dir === 'up' ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger',
                )}
              >
                {delta.dir === 'up' ? <ArrowUpRight className="size-3 shrink-0" /> : delta.dir === 'down' ? <ArrowDownRight className="size-3 shrink-0" /> : <Minus className="size-3 shrink-0" />}
                <span className="truncate">{delta.text}</span>
              </span>
            )}
          </div>
          {trend && <Sparkline values={trend} color={color} width={84} height={26} ariaLabel={trendLabel} className="opacity-90 transition-opacity duration-300 group-hover:opacity-100" />}
        </div>
      )}
    </Link>
  );
}

export function KpiCards({ data, weekStartsOn }: { data: DashboardData; weekStartsOn: number }) {
  void weekStartsOn;
  const { kpis, indicators, currency, locale } = { ...data, currency: data.kpis.business.currency, locale: data.kpis.business.locale };
  const health = kpis.health;
  const studies = kpis.studies;
  const business = kpis.business;
  const habits = kpis.habits;
  const indicatorValue = (key: string): number | null => indicators.find((i) => i.key === key)?.value ?? null;

  // Series diarias del período para los minigráficos (sparklines) de cada tarjeta.
  const evo = data.evolution ?? [];
  const sparkOf = (values: number[]) => (values.some((v) => v > 0) ? values : undefined);
  const healthTrend = sparkOf(evo.map((e) => e.workoutMinutes));
  const studiesTrend = sparkOf(evo.map((e) => e.studyMinutes));
  const businessTrend = sparkOf(evo.map((e) => e.tasksCompleted));
  const habitsTrend = sparkOf(evo.map((e) => (e.habitsScheduled > 0 ? (e.habitsCompleted / e.habitsScheduled) * 100 : 0)));
  const trendLabel = `Tendencia de los últimos ${evo.length} días`;

  // Comparativas entre períodos: semana actual vs anterior (Salud y Estudios) y mes actual vs anterior (Negocios).
  const healthDiff = health.weekWorkouts - (health.prevWeekWorkouts ?? 0);
  const healthDelta: KpiDelta = {
    dir: deltaOf(healthDiff),
    text: `${healthDiff > 0 ? '+' : ''}${healthDiff} vs sem. ant.`,
    title: `Esta semana: ${health.weekWorkouts} entrenamientos. Semana anterior: ${health.prevWeekWorkouts ?? 0}.`,
  };
  const studyDiff = studies.weekStudyMin - (studies.prevWeekStudyMin ?? 0);
  const studyDelta: KpiDelta = {
    dir: deltaOf(studyDiff),
    text: `${studyDiff > 0 ? '+' : studyDiff < 0 ? '−' : ''}${hm(Math.abs(studyDiff))} vs sem. ant.`,
    title: `Esta semana: ${hm(studies.weekStudyMin)} de estudio. Semana anterior: ${hm(studies.prevWeekStudyMin ?? 0)}.`,
  };
  const prevIncome = business.prevIncomeCents ?? 0;
  const incomeDiffPct = prevIncome > 0 ? Math.round(((business.incomeMonthCents - prevIncome) / prevIncome) * 100) : null;
  const businessDelta: KpiDelta | null =
    incomeDiffPct === null
      ? null
      : {
          dir: deltaOf(incomeDiffPct),
          text: `${incomeDiffPct > 0 ? '+' : incomeDiffPct < 0 ? '−' : ''}${Math.abs(incomeDiffPct)} % ingresos vs mes ant.`,
          title: `Ingresos este mes: ${formatCents(business.incomeMonthCents, currency, locale)}. Mes anterior: ${formatCents(prevIncome, currency, locale)}.`,
        };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
      <KpiCard
        to="/salud"
        title="Salud"
        icon={HeartPulse}
        color="#16B8A6"
        main={health.todayWorkouts > 0 ? (health.todayWorkouts === 1 ? 'Entrenamiento completado' : `${health.todayWorkouts} entrenamientos hoy`) : 'Sin entrenamiento hoy'}
        sub={
          health.caloriesLogged
            ? `${health.weekWorkouts}/${health.weekWorkoutGoal} esta semana · ${formatNumber(health.caloriesToday, locale, 0)} kcal`
            : `${health.weekWorkouts}/${health.weekWorkoutGoal} entrenamientos esta semana`
        }
        ringValue={indicatorValue('health')}
        ringLabel="semana"
        trend={healthTrend}
        trendLabel={`Minutos de entrenamiento · ${trendLabel}`}
        delta={healthDelta}
        index={0}
      />
      <KpiCard
        to="/estudios"
        title="Estudios"
        icon={GraduationCap}
        color="#F2A65A"
        main={studies.studiedTodayMin > 0 ? `${hm(studies.studiedTodayMin)} hoy` : 'Sin estudio hoy'}
        sub={`${studies.pendingTasks} ${studies.pendingTasks === 1 ? 'tarea pendiente' : 'tareas pendientes'}${studies.nextExam ? ` · examen ${formatDateMedium(studies.nextExam.date)}` : ''}`}
        ringValue={indicatorValue('studies')}
        ringLabel="objetivo"
        trend={studiesTrend}
        trendLabel={`Minutos de estudio · ${trendLabel}`}
        delta={studyDelta}
        index={1}
      />
      <KpiCard
        to="/negocios"
        title="Negocios"
        icon={Briefcase}
        color="#38BDF8"
        main={`${business.activeProjects} ${business.activeProjects === 1 ? 'proyecto activo' : 'proyectos activos'}`}
        sub={`Balance del mes: ${formatCents(business.balanceMonthCents, currency, locale)}`}
        ringValue={indicatorValue('business')}
        ringLabel="tareas"
        trend={businessTrend}
        trendLabel={`Tareas completadas · ${trendLabel}`}
        delta={businessDelta}
        index={2}
      />
      <KpiCard
        to="/habitos"
        title="Hábitos"
        icon={CheckCircle2}
        color="#34C98A"
        main={habits.scheduledToday > 0 ? `${habits.completedToday} / ${habits.scheduledToday} hoy` : 'Sin hábitos para hoy'}
        sub={
          habits.pendingToday > 0
            ? `${habits.pendingToday} ${habits.pendingToday === 1 ? 'pendiente' : 'pendientes'}${habits.bestStreak ? ` · mejor racha: ${habits.bestStreak.value} ${habits.bestStreak.unit}` : ''}`
            : habits.scheduledToday > 0
              ? `¡Todo hecho! Racha: ${habits.bestStreak ? `${habits.bestStreak.value} ${habits.bestStreak.unit}` : '—'}`
              : 'Crea tu primer hábito'
        }
        ringValue={habits.complianceTodayPct}
        ringLabel="hoy"
        trend={habitsTrend}
        trendLabel={`Cumplimiento diario (%) · ${trendLabel}`}
        index={3}
      />
    </div>
  );
}

export function weightSummary(health: any, unit: string): string {
  if (health.lastWeightKg === null || health.lastWeightKg === undefined) return 'Sin registrar';
  return weightLabel(health.lastWeightKg, unit, 1);
}

export function weightDeltaText(delta: number | null, unit: string): string {
  if (delta === null || delta === undefined) return '';
  return signedKg(delta, unit);
}
