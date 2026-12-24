import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CalendarCheck2, Check, CheckCircle2, ChevronRight, Flame, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { addDaysISO, HABIT_CATEGORY_LABELS, HABIT_FREQUENCY_LABELS, HABIT_GOAL_TYPE_LABELS, labelOf } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, numOrNull, pctLabel } from '@/lib/utils';
import type { Habit } from '@/lib/types';
import { PageHeader } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { ChartCard, DonutChart, HeatCalendar, LineTrend, type HeatCell } from '@/components/charts';
import { HabitIcon } from '@/components/shared/HabitIcon';
import { HabitFormDialog } from '@/components/habits/HabitFormDialog';

interface HabitRow extends Habit {
  stats: any;
  todayStats: any;
  statuses: { date: string; scheduled: boolean; completed: boolean; value: number | null }[];
}

interface HabitsDashboardData {
  today: string;
  weekStartsOn: number;
  from: string;
  to: string;
  habits: HabitRow[];
  overall: { completed: number; expected: number; pct: number | null };
  overallToday: { completed: number; expected: number; pct: number | null };
  heatmap: HeatCell[];
  categories: { category: string; count: number }[];
}

function goalText(h: Habit): string {
  if (h.goalType === 'binary') return 'Sí / No';
  const unit = h.unit ? ` ${h.unit}` : '';
  const parts: string[] = [];
  if (h.minValue !== null) parts.push(`mín. ${h.minValue}${unit}`);
  else if (h.targetValue !== null) parts.push(`objetivo ${h.targetValue}${unit}`);
  if (h.maxValue !== null) parts.push(`máx. ${h.maxValue}${unit}`);
  return parts.join(' · ') || 'Cantidad';
}

function frequencyText(h: Habit): string {
  if (h.frequency === 'times_per_week') return `${h.perWeek ?? 1} ${h.perWeek === 1 ? 'vez' : 'veces'} por semana`;
  if (h.frequency === 'specific_days') {
    const names = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const days = h.daysOfWeek.split(',').map(Number);
    return days.map((d) => names[d] ?? '').filter(Boolean).join(', ') || 'Días concretos';
  }
  return labelOf(HABIT_FREQUENCY_LABELS, h.frequency);
}

function TodayControl({ habit }: { habit: HabitRow }) {
  const { today } = useApp();
  const todayStatus = habit.statuses.find((s) => s.date === today);
  const completed = Boolean(todayStatus?.completed);
  const scheduled = todayStatus ? todayStatus.scheduled : Boolean(habit.todayStats?.todayScheduled);
  const [value, setValue] = useState<string>(todayStatus?.value !== null && todayStatus?.value !== undefined ? String(todayStatus.value) : '');
  useEffect(() => {
    if (todayStatus?.value !== null && todayStatus?.value !== undefined) setValue(String(todayStatus.value));
    else setValue('');
  }, [todayStatus?.value]);

  const save = useApiMutation((payload: any) => api.put(`/api/habits/${habit.id}/entries`, payload), { invalidate: INVALIDATE.habits });

  if (!scheduled) return <span className="text-[11px] text-muted">No programado hoy</span>;

  if (habit.goalType === 'binary') {
    return (
      <Button size="sm" variant={completed ? 'success' : 'secondary'} loading={save.isPending} onClick={() => save.mutate({ date: today, completed: !completed })}>
        <Check /> {completed ? 'Completado' : 'Marcar hecho'}
      </Button>
    );
  }

  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        const v = numOrNull(value);
        if (v === null || v < 0) return;
        save.mutate({ date: today, value: v });
      }}
    >
      <div className="relative">
        <input
          type="number"
          step="any"
          min={0}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="0"
          aria-label={`Valor de hoy para ${habit.name}`}
          className="h-8 w-24 rounded-lg border border-line bg-bg/50 px-2 pr-9 text-sm text-fg focus-visible:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        />
        {habit.unit && <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted">{habit.unit}</span>}
      </div>
      <Button type="submit" size="sm" variant={completed ? 'success' : 'secondary'} loading={save.isPending}>
        {completed ? <Check /> : null}
        {completed ? 'Hecho' : 'Guardar'}
      </Button>
    </form>
  );
}

export default function HabitsDashboard() {
  const { today } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [rangeDaysCount, setRangeDaysCount] = useState(30);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [toDelete, setToDelete] = useState<HabitRow | null>(null);

  const from = addDaysISO(today, -(rangeDaysCount - 1));
  const { data, isLoading, isError, error, refetch } = useApi<HabitsDashboardData>(`/api/habits/dashboard?from=${from}&to=${today}`);

  useEffect(() => {
    if (newParam && data) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, data, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/habits/${id}`), {
    invalidate: INVALIDATE.habits,
    successMessage: 'Hábito eliminado',
    onSuccess: () => setToDelete(null),
  });

  const breakdown = useMemo(() => {
    if (!data) return [];
    const cols = ['#16B8A6', '#F2A65A', '#38BDF8', '#F5B942', '#EF6B73', '#A78BFA', '#34C98A'];
    return data.categories.map((c, i) => ({ name: labelOf(HABIT_CATEGORY_LABELS, c.category), value: c.count, color: cols[i % cols.length] }));
  }, [data]);

  const dailyCompliance = useMemo(() => {
    if (!data) return [];
    return data.heatmap
      .filter((c) => c.date >= data.from && c.date <= data.to)
      .map((c) => ({ label: formatDateShort(c.date), pct: c.ratio === null ? null : Math.round(c.ratio * 100) }));
  }, [data]);

  const heatCells = useMemo<HeatCell[]>(() => (data ? data.heatmap.map((c) => ({ ...c })) : []), [data]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (isError || !data) return <ErrorState message={(error as any)?.message || 'Error al cargar hábitos'} onRetry={() => refetch()} />;

  const habits = data.habits;
  const bestStreak = habits.reduce<{ value: number; unit: string; name: string; color: string } | null>((acc, h) => {
    const s = h.stats.currentStreak as number;
    if (s > 0 && (!acc || s > acc.value)) return { value: s, unit: h.stats.streakUnit, name: h.name, color: h.color };
    return acc;
  }, null);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Hábitos"
        description="Construye rutinas sostenibles. Las rachas y porcentajes respetan la frecuencia programada de cada hábito."
        icon={<CheckCircle2 />}
        actions={
          <>
            <Select value={String(rangeDaysCount)} onChange={(e) => setRangeDaysCount(Number(e.target.value))} className="w-[160px]" aria-label="Período de análisis">
              <option value="7">Últimos 7 días</option>
              <option value="30">Últimos 30 días</option>
              <option value="90">Últimos 90 días</option>
            </Select>
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> Nuevo hábito
            </Button>
          </>
        }
      />

      {habits.length === 0 ? (
        <EmptyState
          icon={<Target />}
          title="Todavía no tienes hábitos activos"
          description="Crea tu primer hábito: binario (hecho / no hecho), numérico (litros, páginas) o de duración (minutos). Define su frecuencia y LifeOS calculará rachas y cumplimiento."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus /> Crear mi primer hábito
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Hábitos activos" value={habits.length} icon={<Target />} />
            <Stat label="Completados hoy" value={`${data.overallToday.completed} / ${data.overallToday.expected}`} icon={<CheckCircle2 />} color="#34C98A" hint="según lo programado para hoy" />
            <Stat label="Cumplimiento hoy" value={data.overallToday.pct === null ? '—' : pctLabel(data.overallToday.pct)} icon={<Activity />} color="#16B8A6" hint="completados ÷ esperados" />
            <Stat label="Cumplimiento del período" value={data.overall.pct === null ? '—' : pctLabel(data.overall.pct)} icon={<CalendarCheck2 />} color="#F2A65A" hint={`${Math.round(data.overall.completed)} / ${Math.round(data.overall.expected)} registros`} />
            <Stat
              label="Mejor racha actual"
              value={bestStreak ? `${bestStreak.value} ${bestStreak.unit}` : '—'}
              icon={<Flame />}
              color={bestStreak?.color ?? '#F2A65A'}
              hint={bestStreak ? bestStreak.name : 'Marca hábitos para empezar'}
              className="col-span-2 lg:col-span-1"
            />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-8">
              <ChartCard
                title="Evolución del cumplimiento diario"
                description="Porcentaje de hábitos programados completados cada día (diarios y de días concretos)"
                icon={Activity}
                empty={dailyCompliance.every((d) => d.pct === null)}
                emptyText="Sin días programados en este período"
                emptyDescription="Los hábitos «veces por semana» no tienen día fijo y se miden por semanas."
              >
                <LineTrend
                  data={dailyCompliance}
                  xKey="label"
                  height={230}
                  yDomain={[0, 100]}
                  series={[{ key: 'pct', label: 'Cumplimiento (%)', color: '#34C98A' }]}
                  valueFormatter={(v) => (v === null || v === undefined ? 'Sin datos' : `${v} %`)}
                />
              </ChartCard>
            </div>
            <div className="col-span-12 lg:col-span-4">
              <ChartCard title="Distribución por categorías" description="Hábitos activos" icon={Target} empty={breakdown.length === 0}>
                <DonutChart data={breakdown} height={190} centerValue={habits.length} centerLabel="activos" valueFormatter={(v) => `${v} ${v === 1 ? 'hábito' : 'hábitos'}`} />
              </ChartCard>
            </div>
            <div className="col-span-12">
              <ChartCard title="Calendario de actividad" description="Últimos 6 meses · proporción de hábitos cumplidos sobre los programados cada día" icon={CalendarCheck2} empty={heatCells.length === 0}>
                <HeatCalendar cells={heatCells} valueNoun="completados" />
              </ChartCard>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
                <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                  <div>
                    <h3 className="text-[15px] font-semibold text-fg">Tus hábitos</h3>
                    <p className="text-xs text-muted">Registra el día de hoy o edita cada hábito</p>
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link to="/habitos/tracker">
                      Abrir tracker <ChevronRight />
                    </Link>
                  </Button>
                </div>
                <ul className="divide-y divide-line/50">
                  {habits.map((h) => (
                    <li key={h.id} className="flex flex-col gap-3 px-5 py-3.5 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${h.color} 18%, transparent)`, color: h.color }}>
                          <HabitIcon name={h.icon} className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-medium text-fg">{h.name}</p>
                            <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] text-muted">{labelOf(HABIT_CATEGORY_LABELS, h.category)}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {frequencyText(h)} · {goalText(h)} · {labelOf(HABIT_GOAL_TYPE_LABELS, h.goalType)}
                            {h.reminders?.[0] ? ` · Recordatorio ${h.reminders[0].time}` : ''}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                            <span className="inline-flex items-center gap-1" style={{ color: h.color }}>
                              <Flame className="size-3.5" /> {h.stats.currentStreak} {h.stats.streakUnit} (actual)
                            </span>
                            <span>Mejor: {h.stats.bestStreak}</span>
                            <span>
                              Cumplimiento: <span className="font-medium text-fg">{h.stats.compliancePct === null ? '—' : pctLabel(h.stats.compliancePct)}</span>
                            </span>
                            {h.goalType !== 'binary' && h.stats.valueTotal > 0 && (
                              <span>
                                Total: {Math.round(h.stats.valueTotal * 100) / 100} {h.unit ?? ''}
                              </span>
                            )}
                          </div>
                          <div className="mt-2 max-w-[260px]">
                            <Progress value={h.stats.compliancePct} color={h.color} />
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pl-[52px] lg:justify-end lg:pl-0">
                        <TodayControl habit={h} />
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Editar hábito"
                          onClick={() => {
                            setEditing(h);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar hábito" onClick={() => setToDelete(h)} className="hover:text-danger">
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="col-span-12 xl:col-span-4">
              <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                <h3 className="text-[15px] font-semibold text-fg">Comparativa del período</h3>
                <p className="text-xs text-muted">
                  {formatISODate(data.from)} – {formatISODate(data.to)} · rachas y cumplimiento por hábito
                </p>
                <ul className="mt-4 space-y-3.5">
                  {habits.map((h) => (
                    <li key={h.id}>
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="flex min-w-0 items-center gap-2" style={{ color: h.color }}>
                          <HabitIcon name={h.icon} className="size-3.5 shrink-0" />
                          <span className="truncate text-fg">{h.name}</span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums text-fg">{h.stats.compliancePct === null ? '—' : pctLabel(h.stats.compliancePct)}</span>
                      </div>
                      <Progress value={h.stats.compliancePct} color={h.color} className="mt-1.5" />
                      <p className="mt-1 text-[10px] text-muted">
                        {Math.round(h.stats.completedCount)} de {Math.round(h.stats.expectedCount)} esperados · racha actual {h.stats.currentStreak} {h.stats.streakUnit}
                      </p>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-xl border border-line/60 bg-elevated/40 p-3 text-[11px] leading-relaxed text-muted">
                  <span className="font-medium text-fg">Fórmulas:</span> cumplimiento = completados ÷ esperados según la frecuencia. En hábitos semanales se promedia min(1, completados ÷ objetivo) por semana. La racha actual no se rompe si hoy aún está pendiente.
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <HabitFormDialog open={formOpen} onOpenChange={setFormOpen} habit={editing} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este hábito?"
        description={toDelete ? `Se eliminará «${toDelete.name}» junto con todos sus registros e historial. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
      <span className="sr-only">{cn('')}</span>
    </div>
  );
}
