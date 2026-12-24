import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, Dumbbell, Pencil, Plus, Search, Timer, Trash2, TrendingUp } from 'lucide-react';
import type { EChartsOption } from 'echarts';
import { addDaysISO, labelOf, MUSCLE_GROUP_LABELS, WORKOUT_TYPE_LABELS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useDebounced, buildQuery } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, hm, unitFromKg } from '@/lib/utils';
import { PageHeader, Stat, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD, Pagination } from '@/components/ui/table';
import { ChartCard, DonutChart, EChart } from '@/components/charts';

const TYPE_COLORS: Record<string, string> = { strength: '#16B8A6', cardio: '#EF6B73', mobility: '#38BDF8', sport: '#F2A65A', other: '#A78BFA' };

export default function WorkoutsPage() {
  const { today, weightUnit, weekStartsOn } = useApp();
  const [periodDays, setPeriodDays] = useState(90);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const q = useDebounced(search, 250);
  const from = addDaysISO(today, -(periodDays - 1));

  const statsQ = useApi<any>(`/api/workouts/stats?from=${from}&to=${today}&weeks=8`);
  const listQ = useApi<any>(`/api/workouts${buildQuery({ page, limit: 8, q })}`);

  const remove = useApiMutation((id: string) => api.delete(`/api/workouts/${id}`), {
    invalidate: INVALIDATE.health,
    successMessage: 'Entrenamiento eliminado',
    onSuccess: () => setToDelete(null),
  });

  const stats = statsQ.data;
  const summary = stats?.summary ?? { sessions: 0, totalVolume: 0, totalSets: 0, totalReps: 0, totalMinutes: 0, avgRpe: null, muscleGroups: [] };

  const weekly = useMemo(() => {
    const weeks: any[] = stats?.weeklyVolume ?? [];
    return weeks.map((w) => ({ label: w.label, week: formatDateShort(w.weekStart), volume: Math.round(unitFromKg(w.volume, weightUnit)), sessions: w.sessions }));
  }, [stats, weightUnit]);

  const echartsOption = useMemo<EChartsOption>(
    () => ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1D2B36',
        borderColor: '#2B3A45',
        textStyle: { color: '#F3F6F8', fontSize: 12 },
        axisPointer: { type: 'shadow' },
      },
      legend: { data: [`Volumen (${weightUnit})`, 'Sesiones'], textStyle: { color: '#94A6B2', fontSize: 11 }, top: 0, itemWidth: 12, itemHeight: 8 },
      grid: { left: 6, right: 6, top: 36, bottom: 0, containLabel: true },
      xAxis: {
        type: 'category',
        data: weekly.map((w) => w.label),
        axisLine: { lineStyle: { color: '#2B3A45' } },
        axisTick: { show: false },
        axisLabel: { color: '#94A6B2', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: `Volumen (${weightUnit})`,
          nameTextStyle: { color: '#94A6B2', fontSize: 11 },
          splitLine: { lineStyle: { color: 'rgba(148,166,178,0.14)' } },
          axisLabel: { color: '#94A6B2', fontSize: 11 },
        },
        {
          type: 'value',
          name: 'Sesiones',
          nameTextStyle: { color: '#94A6B2', fontSize: 11 },
          splitLine: { show: false },
          minInterval: 1,
          axisLabel: { color: '#94A6B2', fontSize: 11 },
        },
      ],
      series: [
        {
          name: `Volumen (${weightUnit})`,
          type: 'bar',
          data: weekly.map((w) => w.volume),
          barMaxWidth: 30,
          itemStyle: { color: '#16B8A6', borderRadius: [6, 6, 0, 0] },
        },
        {
          name: 'Sesiones',
          type: 'line',
          yAxisIndex: 1,
          data: weekly.map((w) => w.sessions),
          smooth: true,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { color: '#F2A65A', width: 2.5 },
          itemStyle: { color: '#F2A65A' },
        },
      ],
    }),
    [weekly, weightUnit],
  );

  const muscleData = useMemo(() => {
    const groups: any[] = summary.muscleGroups ?? [];
    return groups.map((g, i) => ({ name: labelOf(MUSCLE_GROUP_LABELS, g.group), value: g.sets, color: ['#16B8A6', '#F2A65A', '#38BDF8', '#34C98A', '#F5B942', '#EF6B73', '#A78BFA'][i % 7] }));
  }, [summary]);

  const stagnated: any[] = (stats?.exercises ?? []).filter((e: any) => e.stagnation?.stagnated);
  const items: any[] = listQ.data?.items ?? [];

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Entrenamientos"
        description="Registra tus sesiones de gimnasio y actividad física: ejercicios, series, repeticiones, cargas, RPE y sensaciones."
        icon={<Dumbbell />}
        actions={
          <>
            <Select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} className="w-[150px]" aria-label="Período de estadísticas">
              <option value="30">Estadísticas: 30 días</option>
              <option value="90">Estadísticas: 90 días</option>
              <option value="365">Estadísticas: 1 año</option>
            </Select>
            <Button asChild>
              <Link to="/salud/entrenamientos/nuevo">
                <Plus /> Nuevo entrenamiento
              </Link>
            </Button>
          </>
        }
      />

      {statsQ.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : statsQ.isError ? (
        <ErrorState message={(statsQ.error as any)?.message || 'Error al cargar estadísticas'} onRetry={() => statsQ.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Stat label="Sesiones" value={summary.sessions} hint={`${formatISODate(from)} – ${formatISODate(today)}`} icon={<Dumbbell />} color="#16B8A6" />
            <Stat label="Volumen" value={`${Math.round(unitFromKg(summary.totalVolume, weightUnit)).toLocaleString('es-ES')} ${weightUnit}`} hint="reps × peso (series hechas)" icon={<TrendingUp />} color="#38BDF8" />
            <Stat label="Series" value={summary.totalSets} hint={`${summary.totalReps} repeticiones`} icon={<Activity />} color="#34C98A" />
            <Stat label="Tiempo total" value={hm(summary.totalMinutes)} hint={summary.sessions > 0 ? `${Math.round(summary.totalMinutes / summary.sessions)} min de media` : 'sin sesiones'} icon={<Timer />} color="#F2A65A" />
            <Stat label="RPE medio" value={summary.avgRpe ?? '—'} hint="esfuerzo percibido 1-10" icon={<Activity />} color="#F5B942" />
            <Stat label="Ejercicios distintos" value={stats?.exercises?.length ?? 0} hint={`Semana: inicia ${weekStartsOn === 1 ? 'lunes' : 'domingo'}`} icon={<Dumbbell />} color="#A78BFA" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-8">
              <ChartCard
                title="Volumen semanal y frecuencia"
                description={`Últimas 8 semanas · barras: volumen (${weightUnit}); línea: número de sesiones (Apache ECharts)`}
                icon={TrendingUp}
                iconColor="#38BDF8"
                empty={summary.sessions === 0 && weekly.every((w) => w.sessions === 0)}
                emptyText="Sin entrenamientos en las últimas 8 semanas"
                emptyDescription="Registra tu primer entrenamiento para ver la evolución semanal."
              >
                <EChart option={echartsOption} height={280} />
              </ChartCard>
            </div>
            <div className="col-span-12 sm:col-span-6 xl:col-span-4">
              <ChartCard title="Frecuencia por grupo muscular" description="Series completadas en el período" icon={Dumbbell} iconColor="#A78BFA" empty={muscleData.length === 0} emptyText="Sin series registradas">
                <DonutChart data={muscleData} height={180} centerLabel="series" centerValue={muscleData.reduce((a, d) => a + d.value, 0)} valueFormatter={(v) => `${v} series`} />
              </ChartCard>
            </div>
            {muscleData.length > 0 && (
              <div className="col-span-12 sm:col-span-6 xl:col-span-4">
                <ChartCard title="Volumen por grupo muscular" description={`Total en el período (${weightUnit})`} icon={Dumbbell} iconColor="#34C98A" empty={false}>
                  <ul className="space-y-2.5 px-2 py-1">
                    {[...(summary.muscleGroups ?? [])].map((g: any) => {
                      const max = Math.max(...(summary.muscleGroups ?? []).map((x: any) => x.volume), 1);
                      return (
                        <li key={g.group}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-fg">{labelOf(MUSCLE_GROUP_LABELS, g.group)}</span>
                            <span className="tabular-nums text-muted">
                              {Math.round(unitFromKg(g.volume, weightUnit)).toLocaleString('es-ES')} {weightUnit} · {g.sets} series
                            </span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-elevated">
                            <div className="h-full rounded-full bg-info" style={{ width: `${Math.max(3, (g.volume / max) * 100)}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </ChartCard>
              </div>
            )}
            <div className={cn('col-span-12', muscleData.length > 0 ? 'xl:col-span-8' : 'xl:col-span-8')}>
              <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: stagnated.length > 0 ? 'rgba(245,185,66,0.14)' : 'rgba(52,201,138,0.14)', color: stagnated.length > 0 ? '#F5B942' : '#34C98A' }}>
                    {stagnated.length > 0 ? <AlertTriangle className="size-[18px]" /> : <TrendingUp className="size-[18px]" />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-fg">Detección descriptiva de estancamientos</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      Regla transparente: con al menos 5 sesiones de un ejercicio, se compara el mejor 1RM estimado (Epley) de las últimas 4 sesiones con el mejor de las anteriores. Se señala estancamiento si la mejora es inferior al 1 %. No es una valoración médica ni un diagnóstico.
                    </p>
                    {stagnated.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {stagnated.map((e) => (
                          <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-warning/25 bg-warning/10 px-3 py-2 text-xs text-fg">
                            <span className="font-medium">{e.name}</span>
                            <span className="text-muted">{labelOf(MUSCLE_GROUP_LABELS, e.muscleGroup)}</span>
                            <span className="text-muted">·</span>
                            <span className="text-muted">{e.stagnation.reason}</span>
                            <Link to={`/salud/ejercicios?id=${e.id}`} className="ml-auto font-medium text-primary hover:underline">
                              Ver evolución
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-muted">
                        {(stats?.exercises ?? []).some((e: any) => e.stagnation?.evaluated)
                          ? 'Ningún ejercicio cumple la regla de estancamiento con tus datos actuales.'
                          : 'Aún no hay ejercicios con 5 o más sesiones registradas para evaluar esta regla.'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <div>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-fg">Historial de sesiones</h3>
            <p className="text-xs text-muted">{listQ.data?.total ?? 0} entrenamientos registrados</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Buscar por rutina, ejercicio o notas…" className="h-9 pl-9" aria-label="Buscar entrenamientos" />
          </div>
        </div>

        {listQ.isLoading ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : listQ.isError ? (
          <ErrorState message={(listQ.error as any)?.message || 'Error al cargar los entrenamientos'} onRetry={() => listQ.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Dumbbell />}
            title={q ? 'Sin resultados para tu búsqueda' : 'Todavía no hay entrenamientos'}
            description={q ? 'Prueba con otro término de búsqueda.' : 'Registra tu primera sesión: ejercicio a ejercicio, con series, repeticiones y peso.'}
            action={
              !q ? (
                <Button asChild>
                  <Link to="/salud/entrenamientos/nuevo">
                    <Plus /> Nuevo entrenamiento
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <TableWrap>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Fecha</TH>
                  <TH>Rutina / tipo</TH>
                  <TH>Ejercicios</TH>
                  <TH>Duración</TH>
                  <TH>Volumen</TH>
                  <TH>Series · reps</TH>
                  <TH>RPE</TH>
                  <TH className="text-right">Acciones</TH>
                </TR>
              </THead>
              <TBody>
                {items.map((s) => {
                  const volume = s.exercises.reduce((a: number, ex: any) => a + ex.sets.filter((x: any) => x.completed !== false).reduce((b: number, x: any) => b + x.reps * x.weight, 0), 0);
                  const sets = s.exercises.reduce((a: number, ex: any) => a + ex.sets.filter((x: any) => x.completed !== false).length, 0);
                  const reps = s.exercises.reduce((a: number, ex: any) => a + ex.sets.filter((x: any) => x.completed !== false).reduce((b: number, x: any) => b + x.reps, 0), 0);
                  const typeColor = TYPE_COLORS[s.type] ?? '#A78BFA';
                  return (
                    <TR key={s.id}>
                      <TD className="whitespace-nowrap font-medium tabular-nums">
                        {formatISODate(s.date)}
                        {s.startTime && <span className="ml-1 text-[11px] font-normal text-muted">{s.startTime}</span>}
                      </TD>
                      <TD>
                        <div className="flex items-center gap-1.5">
                          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: typeColor }} />
                          <span className="font-medium">{s.routineName || labelOf(WORKOUT_TYPE_LABELS, s.type)}</span>
                        </div>
                        <span className="text-[11px] text-muted">{labelOf(WORKOUT_TYPE_LABELS, s.type)}</span>
                      </TD>
                      <TD className="max-w-[220px]">
                        <span className="block truncate text-xs text-muted" title={s.exercises.map((ex: any) => ex.exercise?.name).join(', ')}>
                          {s.exercises.length === 0 ? '—' : s.exercises.map((ex: any) => ex.exercise?.name).join(', ')}
                        </span>
                      </TD>
                      <TD className="whitespace-nowrap tabular-nums">{s.durationMin ? `${s.durationMin} min` : '—'}</TD>
                      <TD className="whitespace-nowrap tabular-nums font-medium">{volume > 0 ? `${Math.round(unitFromKg(volume, weightUnit)).toLocaleString('es-ES')} ${weightUnit}` : '—'}</TD>
                      <TD className="whitespace-nowrap tabular-nums">
                        {sets} · {reps}
                      </TD>
                      <TD className="tabular-nums">{s.rpe ?? '—'}</TD>
                      <TD>
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="ghost" size="icon-sm" title="Editar">
                            <Link to={`/salud/entrenamientos/${s.id}`}>
                              <Pencil />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setToDelete(s)}>
                            <Trash2 />
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </TableWrap>
            <Pagination page={listQ.data.page} totalPages={listQ.data.totalPages} total={listQ.data.total} limit={listQ.data.limit} onPage={setPage} />
          </>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este entrenamiento?"
        description={toDelete ? `Se eliminará la sesión del ${formatISODate(toDelete.date)} con todos sus ejercicios y series. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
