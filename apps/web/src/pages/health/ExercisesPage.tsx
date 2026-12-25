import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, Dumbbell, Info, Pencil, Plus, Search, Trash2, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { EXERCISE_UNITS, labelOf, MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, unitFromKg } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ChartCard, LineTrend } from '@/components/charts';

function ExerciseFormDialog({ open, onOpenChange, exercise, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; exercise: any | null; onCreated?: (exercise: any) => void }) {
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('chest');
  const [unit, setUnit] = useState('kg');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(exercise?.name ?? '');
    setMuscleGroup(exercise?.muscleGroup ?? 'chest');
    setUnit(exercise?.unit ?? 'kg');
    setNotes(exercise?.notes ?? '');
  }, [open, exercise]);

  const save = useApiMutation(
    (payload: any) => (exercise ? api.patch(`/api/exercises/${exercise.id}`, payload) : api.post('/api/exercises', payload)),
    {
      invalidate: INVALIDATE.health,
      successMessage: exercise ? 'Ejercicio actualizado' : 'Ejercicio creado',
      onSuccess: (created: any) => {
        onOpenChange(false);
        if (!exercise && created?.id) onCreated?.(created);
      },
      onError: (err: any) => setError(err?.message || 'No se pudo guardar el ejercicio.'),
    },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setError('');
    save.mutate({ name: name.trim(), muscleGroup, unit, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={exercise ? 'Editar ejercicio' : 'Nuevo ejercicio'}
      description="Los ejercicios personalizados se añaden a tu biblioteca y se pueden usar en cualquier entrenamiento."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="exercise-form" loading={save.isPending}>
            {exercise ? 'Guardar cambios' : 'Crear ejercicio'}
          </Button>
        </>
      }
    >
      <form id="exercise-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ej.: Press banca con barra"
            maxLength={80}
            autoFocus
            aria-invalid={!!error}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Grupo muscular">
            <Select value={muscleGroup} onChange={(e) => setMuscleGroup(e.target.value)}>
              {MUSCLE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {MUSCLE_GROUP_LABELS[g]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Unidad" hint="Unidad de registro del ejercicio">
            <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {EXERCISE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={500} placeholder="Técnica, ajuste de máquina, referencia…" />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function ExercisesPage() {
  const { weightUnit } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [muscle, setMuscle] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const selectedId = searchParams.get('id');

  const listQ = useApi<any>('/api/exercises?limit=500');
  const statsQ = useApi<any>('/api/workouts/stats?weeks=8');

  const exercises: any[] = useMemo(() => listQ.data?.items ?? [], [listQ.data]);
  const statsById = useMemo(() => {
    const map = new Map<string, any>();
    for (const e of statsQ.data?.exercises ?? []) map.set(e.id, e);
    return map;
  }, [statsQ.data]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return exercises.filter((e) => (!muscle || e.muscleGroup === muscle) && (!term || e.name.toLowerCase().includes(term) || (e.notes ?? '').toLowerCase().includes(term)));
  }, [exercises, search, muscle]);

  const selected = exercises.find((e) => e.id === selectedId) ?? filtered[0] ?? exercises[0] ?? null;
  const selectedStats = selected ? statsById.get(selected.id) : null;
  const selectedIsFiltered = selected ? filtered.some((f) => f.id === selected.id) : false;

  const select = (id: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('id', id);
    setSearchParams(next, { replace: true });
  };

  const remove = useApiMutation((id: string) => api.delete(`/api/exercises/${id}`), {
    invalidate: INVALIDATE.health,
    successMessage: 'Ejercicio eliminado',
    onError: (err: any) => {
      // Si el borrado se bloquea (ejercicio en uso), se avisa y se cierra la confirmación para dejar ver el aviso.
      toast.error(err?.message || 'No se pudo eliminar el ejercicio.');
      setToDelete(null);
    },
    onSuccess: () => {
      setToDelete(null);
      if (selectedId === toDelete?.id) {
        const next = new URLSearchParams(searchParams);
        next.delete('id');
        setSearchParams(next, { replace: true });
      }
    },
  });

  const history: any[] = selectedStats?.history ?? [];
  const historyInDisplay = [...history].map((h) => ({
    label: formatDateShort(h.date),
    date: h.date,
    topWeight: Math.round(unitFromKg(h.topWeight, weightUnit) * 10) / 10,
    e1rm: Math.round(unitFromKg(h.bestE1RM, weightUnit) * 10) / 10,
    volume: Math.round(h.volume),
    sets: h.sets,
    totalReps: h.totalReps,
    sessionId: h.sessionId,
  }));
  const prs = selectedStats?.prs ?? { maxWeight: 0, bestE1RM: 0, maxVolume: 0, maxReps: 0, sessions: 0 };
  const stagnation = selectedStats?.stagnation ?? null;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Biblioteca de ejercicios"
        description="Ejercicios personalizados y de catálogo con su historial, mejores marcas y evolución de cargas. 1RM estimado con la fórmula de Epley (peso × (1 + reps ÷ 30))."
        icon={<Dumbbell />}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Nuevo ejercicio
          </Button>
        }
      />

      {listQ.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl lg:col-span-4" />
          <Skeleton className="h-96 rounded-2xl lg:col-span-8" />
        </div>
      ) : listQ.isError ? (
        <ErrorState message={(listQ.error as any)?.message || 'Error al cargar la biblioteca'} onRetry={() => listQ.refetch()} />
      ) : exercises.length === 0 ? (
        <EmptyState icon={<Dumbbell />} title="Tu biblioteca está vacía" description="Crea un ejercicio personalizado o registra un entrenamiento con un ejercicio nuevo para añadirlo." action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Nuevo ejercicio</Button>} />
      ) : (
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-4 xl:col-span-3">
            <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="space-y-2 border-b border-line/60 p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar ejercicio…" className="h-9 pl-9" aria-label="Buscar ejercicio" />
                </div>
                <Select value={muscle} onChange={(e) => setMuscle(e.target.value)} className="h-9 text-xs" aria-label="Filtrar por grupo muscular">
                  <option value="">Todos los grupos musculares</option>
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {MUSCLE_GROUP_LABELS[g]}
                    </option>
                  ))}
                </Select>
              </div>
              <ul className="scrollbar-thin max-h-[560px] overflow-y-auto p-2">
                {filtered.length === 0 ? (
                  <li className="px-3 py-6 text-center text-xs text-muted">Sin ejercicios que coincidan con el filtro.</li>
                ) : (
                  filtered.map((e) => {
                    const st = statsById.get(e.id);
                    const active = selected?.id === e.id;
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => select(e.id)}
                          className={cn('flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors', active ? 'bg-primary/12 text-fg' : 'text-muted hover:bg-elevated/60 hover:text-fg')}
                          style={active ? { backgroundColor: 'rgb(var(--c-primary) / 0.12)' } : undefined}
                        >
                          <span className={cn('size-2 shrink-0 rounded-full', active ? 'bg-primary' : 'bg-line')} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-fg">{e.name}</span>
                            <span className="block truncate text-[11px] text-muted">
                              {labelOf(MUSCLE_GROUP_LABELS, e.muscleGroup)}
                              {st?.prs?.sessions > 0 ? ` · ${st.prs.sessions} ${st.prs.sessions === 1 ? 'sesión' : 'sesiones'}` : ' · sin historial'}
                            </span>
                          </span>
                          {!e.isCustom && <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted">Catálogo</span>}
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>

          <div className="col-span-12 space-y-4 lg:col-span-8 xl:col-span-9">
            {selected && !selectedIsFiltered && filtered.length > 0 && (
              <p className="text-xs text-muted">
                Mostrando el ejercicio seleccionado: <span className="font-medium text-fg">{selected.name}</span>. Elige otro en la lista para cambiar.
              </p>
            )}
            {selected && (
              <>
                <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-fg">{selected.name}</h2>
                        <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-muted">{labelOf(MUSCLE_GROUP_LABELS, selected.muscleGroup)}</span>
                        <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-muted">Unidad: {selected.unit}</span>
                        {selected.isCustom && <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[11px] text-primary">Personalizado</span>}
                      </div>
                      {selected.notes && <p className="mt-1.5 max-w-2xl text-xs text-muted">{selected.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => { setEditing(selected); setFormOpen(true); }}>
                        <Pencil /> Editar
                      </Button>
                      <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => setToDelete(selected)}>
                        <Trash2 /> Eliminar
                      </Button>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Stat label="Mejor peso" value={prs.maxWeight > 0 ? `${Math.round(unitFromKg(prs.maxWeight, weightUnit) * 10) / 10} ${weightUnit}` : '—'} icon={<Award />} color="#16B8A6" hint="máximo en una serie hecha" />
                    <Stat label="Mejor 1RM estimado" value={prs.bestE1RM > 0 ? `${Math.round(unitFromKg(prs.bestE1RM, weightUnit) * 10) / 10} ${weightUnit}` : '—'} icon={<TrendingUp />} color="#F2A65A" hint="fórmula de Epley" />
                    <Stat label="Mejor volumen" value={prs.maxVolume > 0 ? `${Math.round(unitFromKg(prs.maxVolume, weightUnit)).toLocaleString('es-ES')} ${weightUnit}` : '—'} icon={<Dumbbell />} color="#38BDF8" hint="en una sesión" />
                    <Stat label="Sesiones" value={prs.sessions} icon={<Info />} color="#34C98A" hint={`${prs.maxReps} reps máx. en una sesión`} />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-4">
                  <div className="col-span-12 xl:col-span-8">
                    <ChartCard title="Evolución de cargas" description={`Peso máximo por sesión y 1RM estimado (${weightUnit})`} icon={TrendingUp} iconColor="#16B8A6" empty={historyInDisplay.length === 0} emptyText="Sin historial para este ejercicio" emptyDescription="Registra entrenamientos con este ejercicio para ver su progresión.">
                      <LineTrend
                        data={historyInDisplay}
                        xKey="label"
                        height={250}
                        series={[
                          { key: 'topWeight', label: `Peso máx. (${weightUnit})`, color: '#16B8A6' },
                          { key: 'e1rm', label: `1RM estimado (${weightUnit})`, color: '#F2A65A' },
                        ]}
                        valueFormatter={(v) => `${v} ${weightUnit}`}
                      />
                    </ChartCard>
                  </div>
                  <div className="col-span-12 xl:col-span-4">
                    <div className={cn('h-full rounded-2xl border p-5 shadow-soft', stagnation?.stagnated ? 'border-warning/30 bg-warning/[0.07]' : 'border-line/70 bg-card')}>
                      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
                        <Info className={cn('size-4', stagnation?.stagnated ? 'text-warning' : 'text-primary')} /> Detección de estancamiento
                      </h3>
                      {stagnation ? (
                        <>
                          <p className="mt-2 text-xs leading-relaxed text-muted">{stagnation.reason}</p>
                          {stagnation.evaluated && (
                            <dl className="mt-3 space-y-1.5 text-xs">
                              <div className="flex justify-between gap-2">
                                <dt className="text-muted">Mejor 1RM previo</dt>
                                <dd className="font-medium tabular-nums text-fg">{Math.round(unitFromKg(stagnation.previousBestE1RM, weightUnit) * 10) / 10} {weightUnit}</dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-muted">Mejor 1RM últimas {stagnation.sessionsInWindow} sesiones</dt>
                                <dd className="font-medium tabular-nums text-fg">{Math.round(unitFromKg(stagnation.windowBestE1RM, weightUnit) * 10) / 10} {weightUnit}</dd>
                              </div>
                              <div className="flex justify-between gap-2">
                                <dt className="text-muted">Variación</dt>
                                <dd className={cn('font-medium tabular-nums', stagnation.stagnated ? 'text-warning' : 'text-success')}>{stagnation.changePct === null ? '—' : `${stagnation.changePct > 0 ? '+' : ''}${stagnation.changePct.toFixed(1)} %`}</dd>
                              </div>
                            </dl>
                          )}
                        </>
                      ) : (
                        <p className="mt-2 text-xs text-muted">Sin datos suficientes.</p>
                      )}
                      <p className="mt-3 border-t border-line/50 pt-2.5 text-[11px] leading-relaxed text-muted">Regla descriptiva y transparente: no es una valoración médica ni un diagnóstico. Se necesitan al menos 5 sesiones del ejercicio.</p>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-semibold text-fg">Historial del ejercicio</h3>
                  {historyInDisplay.length === 0 ? (
                    <EmptyState compact icon={<Dumbbell />} title="Sin sesiones registradas" description="Cuando incluyas este ejercicio en un entrenamiento, su historial aparecerá aquí." />
                  ) : (
                    <TableWrap>
                      <THead>
                        <TR className="hover:bg-transparent">
                          <TH>Fecha</TH>
                          <TH>Series</TH>
                          <TH>Reps</TH>
                          <TH>Peso máx. ({weightUnit})</TH>
                          <TH>1RM est. ({weightUnit})</TH>
                          <TH>Volumen ({weightUnit})</TH>
                          <TH className="text-right">Sesión</TH>
                        </TR>
                      </THead>
                      <TBody>
                        {[...historyInDisplay].reverse().map((h, i) => (
                          <TR key={`${h.date}-${i}`}>
                            <TD className="whitespace-nowrap font-medium tabular-nums">{formatISODate(h.date)}</TD>
                            <TD className="tabular-nums">{h.sets}</TD>
                            <TD className="tabular-nums">{h.totalReps}</TD>
                            <TD className="tabular-nums font-medium">{h.topWeight}</TD>
                            <TD className="tabular-nums">{h.e1rm}</TD>
                            <TD className="tabular-nums">{h.volume.toLocaleString('es-ES')}</TD>
                            <TD className="text-right">
                              {h.sessionId ? (
                                <Link to={`/salud/entrenamientos/${h.sessionId}`} className="text-xs font-medium text-primary hover:underline">
                                  Ver sesión
                                </Link>
                              ) : (
                                '—'
                              )}
                            </TD>
                          </TR>
                        ))}
                      </TBody>
                    </TableWrap>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <ExerciseFormDialog open={formOpen} onOpenChange={setFormOpen} exercise={editing} onCreated={(created) => select(created.id)} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este ejercicio?"
        description={toDelete ? `Se eliminará «${toDelete.name}» de la biblioteca. Si está en uso en algún entrenamiento, LifeOS impedirá el borrado para no perder tu historial.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
