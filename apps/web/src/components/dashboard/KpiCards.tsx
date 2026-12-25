import { Link } from 'react-router-dom';
import { Briefcase, CheckCircle2, GraduationCap, HeartPulse, type LucideIcon } from 'lucide-react';
import { formatCents, formatNumber } from '@lifeos/shared';
import { formatDateMedium, hm, pctLabel, signedKg, weightLabel } from '@/lib/utils';
import { ProgressRing } from '@/components/ui/misc';
import type { DashboardData } from '@/lib/types';

interface KpiCardProps {
  to: string;
  title: string;
  icon: LucideIcon;
  color: string;
  main: React.ReactNode;
  sub: React.ReactNode;
  ringValue: number | null;
  ringLabel?: string;
  index?: number;
}

function KpiCard({ to, title, icon: Icon, color, main, sub, ringValue, ringLabel, index = 0 }: KpiCardProps) {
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
        <p className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</p>
        <ProgressRing value={ringValue} size={42} stroke={4.5} color={color} className="transition-transform duration-300 ease-spring group-hover:scale-105">
          <span className="text-[10px] font-semibold tabular-nums text-fg">{ringValue === null ? '—' : pctLabel(ringValue).replace(' %', '%')}</span>
        </ProgressRing>
      </div>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-tight text-fg">{main}</p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{sub}</p>
      </div>
    </Link>
  );
}

export function KpiCards({ data, weekStartsOn }: { data: DashboardData; weekStartsOn: number }) {
  const { kpis, indicators, currency, locale } = { ...data, currency: data.kpis.business.currency, locale: data.kpis.business.locale };
  const health = kpis.health;
  const studies = kpis.studies;
  const business = kpis.business;
  const habits = kpis.habits;
  const indicatorValue = (key: string): number | null => indicators.find((i) => i.key === key)?.value ?? null;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
