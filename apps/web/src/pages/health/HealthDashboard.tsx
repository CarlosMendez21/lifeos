import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Apple, ChevronRight, Dumbbell, HeartPulse, ListChecks, Ruler, Scale, Timer, TrendingUp, Zap } from 'lucide-react';
import { addDaysISO, BODY_METRIC_LABELS, CHART_COLORS, labelOf, MUSCLE_GROUP_LABELS } from '@lifeos/shared';
import { useApi } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { formatDateShort, hm, pctLabel, unitFromKg, weightLabel } from '@/lib/utils';
import { PageHeader, Stat, ErrorState, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { BarSeries, ChartCard, DonutChart, LineTrend, ScatterPlot } from '@/components/charts';

function pearson(points: { x: number; y: number }[]): number | null {
  const n = points.length;
  if (n < 3) return null;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    dx += (p.x - mx) ** 2;
    dy += (p.y - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

const QUICK_LINKS = [
  { to: '/salud/entrenamientos', label: 'Entrenamientos', desc: 'Sesiones, series y volumen', icon: Dumbbell, color: '#16B8A6' },
  { to: '/salud/ejercicios', label: 'Ejercicios', desc: 'Biblioteca, marcas y progresión', icon: ListChecks, color: '#38BDF8' },
  { to: '/salud/alimentacion', label: 'Alimentación', desc: 'Comidas, calorías y macros', icon: Apple, color: '#34C98A' },
  { to: '/salud/corporal', label: 'Seguimiento corporal', desc: 'Peso y medidas', icon: Ruler, color: '#F2A65A' },
  { to: '/salud/estado', label: 'Estado físico', desc: 'Energía, fatiga y descanso', icon: Zap, color: '#F472B6' },
];

export default function HealthDashboard() {
  const { today, weightUnit, weekStartsOn } = useApp();
  const [periodDays, setPeriodDays] = useState(30);
  const from = addDaysISO(today, -(periodDays - 1));

  const statsQ = useApi<any>(`/api/workouts/stats?from=${from}&to=${today}`);
  const mealsQ = useApi<any>(`/api/meals?from=${from}&to=${today}&limit=200`);
  const bodyQ = useApi<any>('/api/body-measurements?limit=500');
  const checkinsQ = useApi<any>(`/api/checkins?from=${from}&to=${today}&limit=200`);

  const stats = statsQ.data;
  const meals: any[] = mealsQ.data?.items ?? [];
  const measurements: any[] = bodyQ.data?.items ?? [];
  const checkinsAsc: any[] = useMemo(() => [...(checkinsQ.data?.items ?? [])].sort((a, b) => a.date.localeCompare(b.date)), [checkinsQ.data]);

  const weightRecords = useMemo(() => measurements.filter((m) => m.weightKg !== null && m.weightKg !== undefined), [measurements]);
  const lastWeight = weightRecords[0] ?? null;
  const prevWeight = weightRecords[1] ?? null;
  const weightDelta = lastWeight && prevWeight ? lastWeight.weightKg - prevWeight.weightKg : null;

  const weightSeries = useMemo(
    () =>
      weightRecords
        .filter((m) => m.date >= from && m.date <= today)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({ label: formatDateShort(m.date), date: m.date, weight: Math.round(unitFromKg(m.weightKg, weightUnit) * 10) / 10 })),
    [weightRecords, from, today, weightUnit],
  );

  const nutrition = useMemo(() => {
    const byDay = new Map<string, { kcal: number; protein: number; carbs: number; fat: number }>();
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    for (const m of meals) {
      const cur = byDay.get(m.date) ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
      for (const it of m.items) {
        cur.kcal += it.kcal;
        cur.protein += it.protein;
        cur.carbs += it.carbs;
        cur.fat += it.fat;
        protein += it.protein;
        carbs += it.carbs;
        fat += it.fat;
      }
      byDay.set(m.date, cur);
    }
    const daily = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ label: formatDateShort(date), kcal: Math.round(v.kcal), protein: Math.round(v.protein), carbs: Math.round(v.carbs), fat: Math.round(v.fat) }));
    const avgKcal = daily.length > 0 ? daily.reduce((a, d) => a + d.kcal, 0) / daily.length : null;
    const macroDonut = [
      { name: 'Proteínas', value: Math.round(protein * 4), color: '#16B8A6' },
      { name: 'Carbohidratos', value: Math.round(carbs * 4), color: '#F2A65A' },
      { name: 'Grasas', value: Math.round(fat * 9), color: '#38BDF8' },
    ].filter((d) => d.value > 0);
    return { daily, avgKcal, protein, carbs, fat, macroDonut, daysLogged: daily.length };
  }, [meals]);

  const energy = useMemo(() => {
    const points = checkinsAsc.map((c) => ({ label: formatDateShort(c.date), date: c.date, Energía: c.energy, Fatiga: c.fatigue, Motivación: c.motivation }));
    const scatter = checkinsAsc.map((c) => ({ x: c.fatigue, y: c.energy, label: c.date }));
    const r = pearson(scatter);
    const avg = (key: 'energy' | 'fatigue' | 'motivation' | 'perceivedRest') => (checkinsAsc.length > 0 ? checkinsAsc.reduce((a, c) => a + c[key], 0) / checkinsAsc.length : null);
    return { points, scatter, r, avgEnergy: avg('energy'), avgFatigue: avg('fatigue'), avgMotivation: avg('motivation') };
  }, [checkinsAsc]);

  const muscleData = useMemo(() => {
    const groups: any[] = stats?.summary?.muscleGroups ?? [];
    return groups.map((g, i) => ({ name: labelOf(MUSCLE_GROUP_LABELS, g.group), value: g.sets, color: CHART_COLORS[i % CHART_COLORS.length], volume: g.volume }));
  }, [stats]);

  const weeklyVolume = useMemo(() => {
    const weeks: any[] = stats?.weeklyVolume ?? [];
    return weeks.map((w) => ({ label: w.label, volume: Math.round(unitFromKg(w.volume, weightUnit)), sessions: w.sessions }));
  }, [stats, weightUnit]);

  const [metric, setMetric] = useState('weightKg');
  const measureSeries = useMemo(
    () =>
      measurements
        .filter((m) => m[metric] !== null && m[metric] !== undefined)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({ label: formatDateShort(m.date), value: Math.round(unitFromKg(m[metric], metric === 'weightKg' ? weightUnit : 'kg') * 10) / 10 })),
    [measurements, metric, weightUnit],
  );
  const measureStats = useMemo(() => {
    if (measureSeries.length === 0) return null;
    const first = measureSeries[0].value;
    const last = measureSeries[measureSeries.length - 1].value;
    const abs = Math.round((last - first) * 10) / 10;
    const pct = first !== 0 ? (abs / first) * 100 : null;
    return { first, last, abs, pct };
  }, [measureSeries]);
  const metricUnit = metric === 'weightKg' ? weightUnit : 'cm';

  if (statsQ.isLoading || mealsQ.isLoading || bodyQ.isLoading || checkinsQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-6" />
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-6" />
        </div>
      </div>
    );
  }
  const anyError = statsQ.error || mealsQ.error || bodyQ.error || checkinsQ.error;
  if (anyError) {
    return (
      <ErrorState
        message={(anyError as any)?.message || 'Error al cargar el módulo de salud'}
        onRetry={() => {
          statsQ.refetch();
          mealsQ.refetch();
          bodyQ.refetch();
          checkinsQ.refetch();
        }}
      />
    );
  }

  const summary = stats?.summary ?? { sessions: 0, totalVolume: 0, totalSets: 0, totalReps: 0, totalMinutes: 0, avgRpe: null };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Salud y forma física"
        description="Entrenamiento, alimentación y seguimiento corporal. Solo actividad y hábitos: sin diagnósticos ni historial clínico."
        icon={<HeartPulse />}
        actions={
          <>
            <Select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} className="w-[150px]" aria-label="Período">
              <option value="30">Últimos 30 días</option>
              <option value="90">Últimos 90 días</option>
              <option value="365">Último año</option>
            </Select>
            <Button asChild>
              <Link to="/salud/entrenamientos/nuevo">
                <Dumbbell /> Registrar entrenamiento
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat
          label="Peso actual"
          value={lastWeight ? weightLabel(lastWeight.weightKg, weightUnit, 1) : '—'}
          hint={weightDelta !== null ? `${weightDelta > 0 ? '+' : ''}${weightLabel(weightDelta, weightUnit, 1)} vs anterior` : lastWeight ? formatDateShort(lastWeight.date) : 'sin registros'}
          icon={<Scale />}
          color="#16B8A6"
        />
        <Stat label="Entrenamientos" value={summary.sessions} hint={`${hm(summary.totalMinutes)} en el período`} icon={<Dumbbell />} color="#34C98A" />
        <Stat label="Volumen total" value={`${Math.round(unitFromKg(summary.totalVolume, weightUnit)).toLocaleString('es-ES')} ${weightUnit}`} hint={`${summary.totalSets} series · ${summary.totalReps} reps`} icon={<TrendingUp />} color="#38BDF8" />
        <Stat label="RPE medio" value={summary.avgRpe ?? '—'} hint="esfuerzo percibido (1-10)" icon={<Activity />} color="#F2A65A" />
        <Stat label="Calorías medias" value={nutrition.avgKcal !== null ? `${Math.round(nutrition.avgKcal).toLocaleString('es-ES')} kcal` : '—'} hint={`${nutrition.daysLogged} días con comidas registradas`} icon={<Apple />} color="#F5B942" />
        <Stat label="Energía media" value={energy.avgEnergy !== null ? `${energy.avgEnergy.toFixed(1)} / 10` : '—'} hint={energy.avgFatigue !== null ? `Fatiga ${energy.avgFatigue.toFixed(1)} · Motivación ${energy.avgMotivation?.toFixed(1)}` : 'sin check-ins'} icon={<Zap />} color="#F472B6" />
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-6">
          <ChartCard title="Evolución del peso" description={`Peso corporal en ${weightUnit} · ${formatDateShort(from)} – ${formatDateShort(today)}`} icon={Scale} iconColor="#16B8A6" empty={weightSeries.length === 0} emptyText="Sin registros de peso en el período" emptyDescription="Registra tu peso en Seguimiento corporal.">
            <LineTrend data={weightSeries} xKey="label" height={230} series={[{ key: 'weight', label: `Peso (${weightUnit})`, color: '#16B8A6' }]} valueFormatter={(v) => `${v} ${weightUnit}`} showLegend={false} />
          </ChartCard>
        </div>
        <div className="col-span-12 lg:col-span-6">
          <ChartCard title="Volumen de entrenamiento por semana" description={`Repeticiones × peso de series completadas (${weightUnit})`} icon={Dumbbell} iconColor="#38BDF8" empty={summary.sessions === 0} emptyText="Sin entrenamientos en el período">
            <BarSeries data={weeklyVolume} xKey="label" height={230} series={[{ key: 'volume', label: `Volumen (${weightUnit})`, color: '#38BDF8' }]} valueFormatter={(v) => `${Number(v).toLocaleString('es-ES')} ${weightUnit}`} />
          </ChartCard>
        </div>

        <div className="col-span-12 lg:col-span-6">
          <ChartCard title="Calorías diarias" description="Solo días con comidas registradas · kcal" icon={Apple} iconColor="#F5B942" empty={nutrition.daily.length === 0} emptyText="Sin comidas registradas en el período" emptyDescription="Añade comidas en Alimentación o usa «Nuevo registro → Comida».">
            <BarSeries data={nutrition.daily} xKey="label" height={220} series={[{ key: 'kcal', label: 'Calorías (kcal)', color: '#F5B942' }]} valueFormatter={(v) => `${Number(v).toLocaleString('es-ES')} kcal`} showLegend={false} />
          </ChartCard>
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-3">
          <ChartCard title="Reparto calórico" description="Proteínas · carbohidratos · grasas" icon={Apple} iconColor="#34C98A" empty={nutrition.macroDonut.length === 0} emptyText="Sin macros registrados">
            <DonutChart data={nutrition.macroDonut} height={190} centerLabel="kcal" centerValue={Math.round(nutrition.macroDonut.reduce((a, d) => a + d.value, 0)).toLocaleString('es-ES')} valueFormatter={(v) => `${v.toLocaleString('es-ES')} kcal`} />
            <p className="mt-2 px-2 text-[11px] leading-relaxed text-muted">Calculado con 4 kcal/g de proteínas y carbohidratos, y 9 kcal/g de grasas.</p>
          </ChartCard>
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-3">
          <ChartCard title="Series por grupo muscular" description="Series completadas en el período" icon={Dumbbell} iconColor="#A78BFA" empty={muscleData.length === 0} emptyText="Sin series registradas">
            <DonutChart data={muscleData} height={190} centerLabel="series" centerValue={muscleData.reduce((a, d) => a + d.value, 0)} valueFormatter={(v) => `${v} series`} />
          </ChartCard>
        </div>

        <div className="col-span-12 lg:col-span-6">
          <ChartCard
            title="Evolución de medidas corporales"
            description="Cambio absoluto y porcentual entre el primer y el último registro"
            icon={Ruler}
            iconColor="#F2A65A"
            empty={measureSeries.length === 0}
            emptyText="Sin medidas para esta variable"
            action={
              <Select value={metric} onChange={(e) => setMetric(e.target.value)} className="h-8 w-[150px] text-xs" aria-label="Medida">
                {Object.keys(BODY_METRIC_LABELS).map((k) => (
                  <option key={k} value={k}>
                    {BODY_METRIC_LABELS[k]}
                  </option>
                ))}
              </Select>
            }
            footer={
              measureStats ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>Primero: <span className="font-medium text-fg">{measureStats.first} {metricUnit}</span></span>
                  <span>Último: <span className="font-medium text-fg">{measureStats.last} {metricUnit}</span></span>
                  <span>Cambio: <span className="font-medium text-fg">{measureStats.abs > 0 ? '+' : ''}{measureStats.abs} {metricUnit}</span>{measureStats.pct !== null ? ` (${measureStats.pct > 0 ? '+' : ''}${pctLabel(measureStats.pct)})` : ''}</span>
                </div>
              ) : undefined
            }
          >
            <LineTrend data={measureSeries} xKey="label" height={220} series={[{ key: 'value', label: `${labelOf(BODY_METRIC_LABELS, metric)} (${metricUnit})`, color: '#F2A65A' }]} valueFormatter={(v) => `${v} ${metricUnit}`} showLegend={false} />
          </ChartCard>
        </div>
        <div className="col-span-12 lg:col-span-6">
          <ChartCard title="Energía percibida" description="Check-ins diarios (1-10)" icon={Zap} iconColor="#F472B6" empty={energy.points.length === 0} emptyText="Sin check-ins en el período" emptyDescription="Registra cómo te encuentras en Estado físico.">
            <LineTrend
              data={energy.points}
              xKey="label"
              height={220}
              yDomain={[0, 10]}
              series={[
                { key: 'Energía', label: 'Energía', color: '#F472B6' },
                { key: 'Fatiga', label: 'Fatiga', color: '#EF6B73' },
                { key: 'Motivación', label: 'Motivación', color: '#34C98A' },
              ]}
              valueFormatter={(v) => `${v}/10`}
            />
          </ChartCard>
        </div>

        <div className="col-span-12 lg:col-span-5">
          <ChartCard
            title="Energía frente a fatiga"
            description="Diagrama de dispersión de tus check-ins"
            icon={Activity}
            iconColor="#F2A65A"
            empty={energy.scatter.length === 0}
            emptyText="Sin check-ins en el período"
            footer={
              <span>
                Coeficiente de correlación descriptivo r = <span className="font-medium text-fg">{energy.r === null ? '—' : energy.r.toFixed(2)}</span>. Una correlación describe los datos registrados y no implica causalidad.
              </span>
            }
          >
            <ScatterPlot points={energy.scatter} xLabel="Fatiga (1-10)" yLabel="Energía (1-10)" color="#F2A65A" height={220} />
          </ChartCard>
        </div>
        <div className="col-span-12 lg:col-span-7">
          <div className="grid h-full grid-cols-1 gap-3 sm:grid-cols-2">
            {QUICK_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3.5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-pop"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${l.color} 16%, transparent)`, color: l.color }}>
                  <l.icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-fg">{l.label}</span>
                  <span className="block truncate text-xs text-muted">{l.desc}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))}
            <Link to="/salud/estado" className="group flex items-center gap-3 rounded-2xl border border-dashed border-line/70 bg-card/50 px-4 py-3.5 transition-colors hover:border-primary/40">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Timer className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-fg">Check-in de hoy</span>
                <span className="block truncate text-xs text-muted">{energy.points.length > 0 ? 'Registra tu estado diario en 30 segundos' : 'Empieza registrando cómo te sientes hoy'}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          </div>
        </div>
      </div>
      <p className="text-[11px] text-muted">
        Período analizado: {formatDateShort(from)} – {formatDateShort(today)} · rachas y volumen respetan las reglas documentadas (1RM estimado con Epley; volumen = reps × peso de series completadas). Semana iniciada en {weekStartsOn === 1 ? 'lunes' : 'domingo'}.
      </p>
    </div>
  );
}
