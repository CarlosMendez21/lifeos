import { useEffect, useMemo, useState } from 'react';
import { Activity, Battery, CalendarDays, Save, Trash2, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { addDaysISO, physicalCheckInSchema } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateLong, formatDateShort, formatISODate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { ChartCard, LineTrend, ScatterPlot } from '@/components/charts';

const SLIDERS: { key: 'energy' | 'fatigue' | 'motivation' | 'perceivedRest'; label: string; hint: string; color: string }[] = [
  { key: 'energy', label: 'Energía', hint: '1 = agotado · 10 = con mucha energía', color: '#16B8A6' },
  { key: 'fatigue', label: 'Fatiga', hint: '1 = fresca · 10 = muy fatigado', color: '#EF6B73' },
  { key: 'motivation', label: 'Motivación', hint: '1 = sin ganas · 10 = muy motivado', color: '#F2A65A' },
  { key: 'perceivedRest', label: 'Descanso percibido', hint: '1 = nada descansado · 10 = totalmente descansado', color: '#38BDF8' },
];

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

type Values = { energy: number; fatigue: number; motivation: number; perceivedRest: number };

export default function CheckInPage() {
  const { today } = useApp();
  const [date, setDate] = useState(today);
  const [values, setValues] = useState<Values>({ energy: 7, fatigue: 5, motivation: 7, perceivedRest: 6 });
  const [sensations, setSensations] = useState('');
  const [notes, setNotes] = useState('');
  const [toDelete, setToDelete] = useState<any | null>(null);
  const [dirty, setDirty] = useState(false);

  const { data, isLoading, isError, error, refetch } = useApi<any>('/api/checkins?limit=400');
  const checkins: any[] = useMemo(() => data?.items ?? [], [data]);
  const existing = checkins.find((c) => c.date === date) ?? null;
  const todayCheckin = checkins.find((c) => c.date === today) ?? null;

  useEffect(() => {
    if (existing) {
      setValues({ energy: existing.energy, fatigue: existing.fatigue, motivation: existing.motivation, perceivedRest: existing.perceivedRest });
      setSensations(existing.sensations ?? '');
      setNotes(existing.notes ?? '');
    } else {
      setValues({ energy: 7, fatigue: 5, motivation: 7, perceivedRest: 6 });
      setSensations('');
      setNotes('');
    }
    setDirty(false);
  }, [date, existing?.id]);

  const save = useApiMutation(
    (payload: any) => (existing ? api.patch(`/api/checkins/${existing.id}`, payload) : api.post('/api/checkins', payload)),
    {
      invalidate: INVALIDATE.health,
      successMessage: existing ? 'Check-in actualizado' : 'Check-in guardado',
      onSuccess: () => setDirty(false),
    },
  );
  const remove = useApiMutation((id: string) => api.delete(`/api/checkins/${id}`), {
    invalidate: INVALIDATE.health,
    successMessage: 'Check-in eliminado',
    onSuccess: () => {
      setToDelete(null);
      setDate(today);
    },
  });

  const submit = () => {
    const payload = { date, ...values, sensations: sensations.trim() || null, notes: notes.trim() || null };
    const parsed = physicalCheckInSchema.safeParse(payload);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || 'Revisa los valores introducidos.');
      return;
    }
    save.mutate(payload);
  };

  const setVal = (key: keyof Values, v: number) => {
    setValues((prev) => ({ ...prev, [key]: v }));
    setDirty(true);
  };

  const asc = useMemo(() => [...checkins].sort((a, b) => a.date.localeCompare(b.date)), [checkins]);
  const series = asc.slice(-60).map((c) => ({ label: formatDateShort(c.date), date: c.date, Energía: c.energy, Fatiga: c.fatigue, Motivación: c.motivation, Descanso: c.perceivedRest }));
  const scatter = asc.slice(-60).map((c) => ({ x: c.fatigue, y: c.energy, label: formatISODate(c.date) }));
  const r = pearson(scatter);
  const last30From = addDaysISO(today, -29);
  const last30 = asc.filter((c) => c.date >= last30From);
  const avg = (key: keyof Values) => (last30.length > 0 ? last30.reduce((a, c) => a + (c[key] as number), 0) / last30.length : null);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Estado físico"
        description="Check-in diario de cómo te sientes: energía, fatiga, motivación y descanso percibido. Son tus sensaciones, no valoraciones clínicas."
        icon={<Zap />}
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-[460px] rounded-2xl" />
          <Skeleton className="h-[460px] rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState message={(error as any)?.message || 'Error al cargar los check-ins'} onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Energía media (30 días)" value={avg('energy') === null ? '—' : `${avg('energy')!.toFixed(1)} / 10`} icon={<Zap />} color="#16B8A6" />
            <Stat label="Fatiga media (30 días)" value={avg('fatigue') === null ? '—' : `${avg('fatigue')!.toFixed(1)} / 10`} icon={<Activity />} color="#EF6B73" />
            <Stat label="Motivación media (30 días)" value={avg('motivation') === null ? '—' : `${avg('motivation')!.toFixed(1)} / 10`} icon={<Battery />} color="#F2A65A" />
            <Stat label="Check-ins registrados" value={checkins.length} hint={todayCheckin ? 'Hoy ya registrado' : 'Hoy pendiente'} icon={<CalendarDays />} color="#38BDF8" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 xl:col-span-5">
              <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-semibold text-fg">{existing ? 'Editar check-in' : 'Nuevo check-in'}</h3>
                    <p className="text-xs capitalize text-muted">{formatDateLong(date)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-8 w-[150px] text-xs" aria-label="Fecha del check-in" />
                  </div>
                </div>

                <div className="space-y-4">
                  {SLIDERS.map((s) => (
                    <div key={s.key}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2">
                        <label htmlFor={`slider-${s.key}`} className="text-sm font-medium text-fg">
                          {s.label}
                          <span className="ml-2 text-[11px] font-normal text-muted">{s.hint}</span>
                        </label>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular-nums" style={{ backgroundColor: `color-mix(in srgb, ${s.color} 18%, transparent)`, color: s.color }}>
                          {values[s.key]}
                        </span>
                      </div>
                      <input
                        id={`slider-${s.key}`}
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={values[s.key]}
                        onChange={(e) => setVal(s.key, Number(e.target.value))}
                        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-elevated"
                        style={{ accentColor: s.color }}
                      />
                      <div className="mt-1 flex justify-between text-[10px] text-muted">
                        <span>1</span>
                        <span>5</span>
                        <span>10</span>
                      </div>
                    </div>
                  ))}

                  <Field label="Sensaciones musculares" hint="Opcional">
                    <Input value={sensations} onChange={(e) => { setSensations(e.target.value); setDirty(true); }} placeholder="Ej.: piernas cargadas tras piernas, buenas sensaciones" maxLength={1000} />
                  </Field>
                  <Field label="Notas" hint="Opcional">
                    <Textarea value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} rows={3} maxLength={1000} placeholder="Sueño, estrés, alimentación, contexto del día…" />
                  </Field>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Button onClick={submit} loading={save.isPending} disabled={!dirty && !!existing}>
                    <Save /> {existing ? 'Guardar cambios' : 'Guardar check-in'}
                  </Button>
                  {existing && (
                    <Button variant="danger" onClick={() => setToDelete(existing)}>
                      <Trash2 /> Eliminar
                    </Button>
                  )}
                  {existing && !dirty && <span className="text-[11px] text-muted">Registro guardado para esta fecha</span>}
                  {dirty && existing && <span className="text-[11px] text-warning">Cambios sin guardar</span>}
                </div>
                {!existing && (
                  <p className="mt-3 text-[11px] leading-relaxed text-muted">No existe un check-in para esta fecha. Al guardar se creará uno nuevo.</p>
                )}
              </div>
            </div>

            <div className="col-span-12 space-y-4 xl:col-span-7">
              <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12">
                  <ChartCard title="Evolución del estado físico" description="Últimos 60 check-ins · escala 1-10" icon={Activity} empty={series.length === 0} emptyText="Sin check-ins registrados" emptyDescription="Registra tu primer check-in para ver la evolución.">
                    <LineTrend
                      data={series}
                      xKey="label"
                      height={230}
                      yDomain={[0, 10]}
                      series={[
                        { key: 'Energía', label: 'Energía', color: '#16B8A6' },
                        { key: 'Fatiga', label: 'Fatiga', color: '#EF6B73' },
                        { key: 'Motivación', label: 'Motivación', color: '#F2A65A' },
                        { key: 'Descanso', label: 'Descanso', color: '#38BDF8' },
                      ]}
                      valueFormatter={(v) => `${v}/10`}
                    />
                  </ChartCard>
                </div>
                <div className="col-span-12 lg:col-span-6">
                  <ChartCard
                    title="Energía frente a fatiga"
                    description="Cada punto es un check-in"
                    icon={Zap}
                    iconColor="#F2A65A"
                    empty={scatter.length === 0}
                    emptyText="Sin check-ins"
                    footer={<>r = <span className="font-medium text-fg">{r === null ? '—' : r.toFixed(2)}</span> · relación descriptiva entre tus registros; no implica causalidad.</>}
                  >
                    <ScatterPlot points={scatter} xLabel="Fatiga (1-10)" yLabel="Energía (1-10)" color="#F2A65A" height={200} />
                  </ChartCard>
                </div>
                <div className="col-span-12 lg:col-span-6">
                  <div className="h-full rounded-2xl border border-line/70 bg-card shadow-soft">
                    <div className="border-b border-line/60 px-5 py-3.5">
                      <h3 className="text-[15px] font-semibold text-fg">Historial reciente</h3>
                      <p className="text-xs text-muted">Haz clic en un registro para editarlo</p>
                    </div>
                    {checkins.length === 0 ? (
                      <div className="p-4">
                        <EmptyState compact icon={<Zap />} title="Sin registros" description="Los check-ins aparecerán aquí." />
                      </div>
                    ) : (
                      <div className="scrollbar-thin max-h-[290px] overflow-y-auto">
                        <table className="w-full text-xs">
                          <thead className="sticky top-0 bg-card text-left text-[10px] uppercase tracking-wide text-muted">
                            <tr className="border-b border-line/60">
                              <th className="px-4 py-2 font-medium">Fecha</th>
                              <th className="px-2 py-2 text-center font-medium">Ene</th>
                              <th className="px-2 py-2 text-center font-medium">Fat</th>
                              <th className="px-2 py-2 text-center font-medium">Mot</th>
                              <th className="px-2 py-2 text-center font-medium">Des</th>
                              <th className="px-4 py-2 font-medium">Sensaciones / notas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line/40">
                            {checkins.slice(0, 40).map((c) => (
                              <tr key={c.id} className={cn('cursor-pointer transition-colors hover:bg-elevated/50', c.date === date && 'bg-primary/[0.07]')} onClick={() => setDate(c.date)}>
                                <td className="whitespace-nowrap px-4 py-2 font-medium tabular-nums text-fg">{formatISODate(c.date)}</td>
                                <td className="px-2 py-2 text-center font-semibold tabular-nums text-primary">{c.energy}</td>
                                <td className="px-2 py-2 text-center tabular-nums text-danger">{c.fatigue}</td>
                                <td className="px-2 py-2 text-center tabular-nums text-secondary">{c.motivation}</td>
                                <td className="px-2 py-2 text-center tabular-nums text-info">{c.perceivedRest}</td>
                                <td className="max-w-[220px] truncate px-4 py-2 text-muted">{[c.sensations, c.notes].filter(Boolean).join(' · ') || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este check-in?"
        description={toDelete ? `Se eliminará el registro del ${formatISODate(toDelete.date)}. Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
