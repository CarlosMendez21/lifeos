import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Dumbbell, Plus, Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { labelOf, MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, WORKOUT_TYPES, WORKOUT_TYPE_LABELS, workoutSessionSchema } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate, kgFromUnit, numOrNull, unitFromKg } from '@/lib/utils';
import { PageHeader, ErrorState, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';

type SetRow = { reps: string; weight: string; restSec: string; rpe: string; completed: boolean };
type ExRow = { key: string; exerciseId: string; exerciseName: string; muscleGroup: string; notes: string; sets: SetRow[] };

function newSet(): SetRow {
  return { reps: '10', weight: '', restSec: '', rpe: '', completed: true };
}

function newKey(): string {
  return Math.random().toString(36).slice(2, 10);
}

export default function WorkoutEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { today, weightUnit } = useApp();
  const loaded = useRef(false);

  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('');
  const [durationMin, setDurationMin] = useState('');
  const [type, setType] = useState('strength');
  const [routineName, setRoutineName] = useState('');
  const [rpe, setRpe] = useState('');
  const [notes, setNotes] = useState('');
  const [sensations, setSensations] = useState('');
  const [exercises, setExercises] = useState<ExRow[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const sessionQ = useApi<any>(isEdit ? `/api/workouts/${id}` : null);
  const libraryQ = useApi<any>('/api/exercises?limit=500');
  const library: any[] = libraryQ.data?.items ?? [];

  useEffect(() => {
    if (!isEdit) {
      loaded.current = true;
      return;
    }
    const s = sessionQ.data;
    if (!s || loaded.current) return;
    loaded.current = true;
    setDate(s.date);
    setStartTime(s.startTime ?? '');
    setDurationMin(s.durationMin !== null && s.durationMin !== undefined ? String(s.durationMin) : '');
    setType(s.type);
    setRoutineName(s.routineName ?? '');
    setRpe(s.rpe !== null && s.rpe !== undefined ? String(s.rpe) : '');
    setNotes(s.notes ?? '');
    setSensations(s.sensations ?? '');
    setExercises(
      (s.exercises ?? []).map((ex: any) => ({
        key: ex.id ?? newKey(),
        exerciseId: ex.exerciseId,
        exerciseName: ex.exercise?.name ?? '',
        muscleGroup: ex.exercise?.muscleGroup ?? 'other',
        notes: ex.notes ?? '',
        sets: (ex.sets ?? []).map((st: any) => ({
          reps: String(st.reps ?? ''),
          weight: st.weight ? String(Math.round(unitFromKg(st.weight, weightUnit) * 100) / 100) : '',
          restSec: st.restSec !== null && st.restSec !== undefined ? String(st.restSec) : '',
          rpe: st.rpe !== null && st.rpe !== undefined ? String(st.rpe) : '',
          completed: st.completed !== false,
        })),
      })),
    );
  }, [isEdit, sessionQ.data, weightUnit]);

  const save = useApiMutation(
    (payload: any) => (isEdit ? api.patch(`/api/workouts/${id}`, payload) : api.post('/api/workouts', payload)),
    {
      invalidate: INVALIDATE.health,
      successMessage: isEdit ? 'Entrenamiento actualizado' : 'Entrenamiento guardado',
      onSuccess: () => navigate('/salud/entrenamientos'),
    },
  );
  const remove = useApiMutation(() => api.delete(`/api/workouts/${id}`), {
    invalidate: INVALIDATE.health,
    successMessage: 'Entrenamiento eliminado',
    onSuccess: () => navigate('/salud/entrenamientos'),
  });

  const addExercise = () => {
    setExercises((prev) => [...prev, { key: newKey(), exerciseId: '', exerciseName: '', muscleGroup: 'chest', notes: '', sets: [newSet(), newSet(), newSet()] }]);
  };

  const patchEx = (key: string, patch: Partial<ExRow>) => setExercises((prev) => prev.map((ex) => (ex.key === key ? { ...ex, ...patch } : ex)));
  const patchSet = (exKey: string, idx: number, patch: Partial<SetRow>) =>
    setExercises((prev) => prev.map((ex) => (ex.key === exKey ? { ...ex, sets: ex.sets.map((s, i) => (i === idx ? { ...s, ...patch } : s)) } : ex)));

  const totals = useMemo(() => {
    let volume = 0;
    let setsDone = 0;
    let reps = 0;
    for (const ex of exercises) {
      for (const s of ex.sets) {
        if (!s.completed) continue;
        const w = Math.max(0, numOrNull(s.weight) ?? 0);
        const r = Math.max(0, Math.round(numOrNull(s.reps) ?? 0));
        volume += kgFromUnit(w, weightUnit) * r;
        setsDone += 1;
        reps += r;
      }
    }
    return { volumeKg: volume, setsDone, reps };
  }, [exercises, weightUnit]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const rpeNum = numOrNull(rpe);
    const payload = {
      date,
      startTime: startTime || '',
      durationMin: numOrNull(durationMin) !== null ? Math.round(numOrNull(durationMin) as number) : null,
      type,
      routineName: routineName.trim() || null,
      rpe: rpeNum !== null ? Math.round(rpeNum) : null,
      notes: notes.trim() || null,
      sensations: sensations.trim() || null,
      exercises: exercises.map((ex) => ({
        exerciseId: ex.exerciseId && ex.exerciseId !== '__new__' ? ex.exerciseId : null,
        exerciseName: ex.exerciseId === '__new__' ? ex.exerciseName.trim() || null : null,
        muscleGroup: ex.exerciseId === '__new__' ? ex.muscleGroup : undefined,
        notes: ex.notes.trim() || null,
        sets: ex.sets.map((s) => ({
          reps: Math.max(0, Math.round(numOrNull(s.reps) ?? 0)),
          weight: Math.round(kgFromUnit(Math.max(0, numOrNull(s.weight) ?? 0), weightUnit) * 100) / 100,
          restSec: numOrNull(s.restSec) !== null ? Math.max(0, Math.round(numOrNull(s.restSec) as number)) : null,
          rpe: numOrNull(s.rpe),
          completed: s.completed,
        })),
      })),
    };
    const parsed = workoutSessionSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      toast.error(`${issue.path.join(' → ') || 'Formulario'}: ${issue.message}`);
      return;
    }
    const badEx = exercises.findIndex((ex) => ex.exerciseId === '__new__' && !ex.exerciseName.trim());
    if (badEx >= 0) {
      toast.error(`Ejercicio ${badEx + 1}: escribe el nombre del ejercicio nuevo o elige uno de la biblioteca.`);
      return;
    }
    save.mutate(payload);
  };

  if (isEdit && sessionQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  if (isEdit && sessionQ.isError) {
    return (
      <div className="space-y-4">
        <PageHeader title="Editar entrenamiento" icon={<Dumbbell />} />
        <ErrorState message={(sessionQ.error as any)?.message || 'Entrenamiento no encontrado'} onRetry={() => sessionQ.refetch()} />
        <Button asChild variant="secondary">
          <Link to="/salud/entrenamientos">
            <ArrowLeft /> Volver a entrenamientos
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={isEdit ? 'Editar entrenamiento' : 'Nuevo entrenamiento'}
        description={isEdit ? `Sesión del ${formatISODate(date)}` : 'Añade los ejercicios y sus series. Los ejercicios nuevos se crean solos en la biblioteca.'}
        icon={<Dumbbell />}
        actions={
          <Button asChild variant="secondary">
            <Link to="/salud/entrenamientos">
              <ArrowLeft /> Volver
            </Link>
          </Button>
        }
      />

      <form onSubmit={submit} className="grid grid-cols-12 gap-4" noValidate>
        <div className="col-span-12 space-y-4 xl:col-span-8">
          <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
            <h3 className="mb-4 text-[15px] font-semibold text-fg">Datos de la sesión</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Fecha" required>
                <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
              </Field>
              <Field label="Hora de inicio" hint="Opcional">
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </Field>
              <Field label="Duración (min)" hint="Opcional">
                <Input type="number" min={0} max={1440} step={1} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} placeholder="60" />
              </Field>
              <Field label="Tipo de entrenamiento">
                <Select value={type} onChange={(e) => setType(e.target.value)}>
                  {WORKOUT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {WORKOUT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Nombre de la rutina" hint="Opcional">
                <Input value={routineName} onChange={(e) => setRoutineName(e.target.value)} placeholder="Ej.: Push A" maxLength={100} />
              </Field>
              <Field label="RPE de la sesión" hint="Esfuerzo percibido 1-10 · opcional">
                <Input type="number" min={1} max={10} step={1} value={rpe} onChange={(e) => setRpe(e.target.value)} placeholder="8" />
              </Field>
              <Field label="Notas" hint="Opcional" className="sm:col-span-2 lg:col-span-3">
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} placeholder="Cómo fue la sesión, descansos, incidencias…" />
              </Field>
              <Field label="Sensaciones físicas" hint="Opcional" className="sm:col-span-2 lg:col-span-3">
                <Input value={sensations} onChange={(e) => setSensations(e.target.value)} maxLength={1000} placeholder="Ej.: buen bombeo, ligera molestia en hombro derecho…" />
              </Field>
            </div>
          </div>

          <div className="space-y-3">
            {exercises.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line/80 bg-card/60 p-8 text-center">
                <Dumbbell className="mx-auto size-8 text-muted" />
                <p className="mt-2 font-medium text-fg">Sin ejercicios todavía</p>
                <p className="mt-1 text-xs text-muted">Añade al menos un ejercicio para registrar series, repeticiones y peso. También puedes guardar la sesión solo con sus datos (por ejemplo, cardio).</p>
                <Button type="button" variant="secondary" className="mt-4" onClick={addExercise}>
                  <Plus /> Añadir ejercicio
                </Button>
              </div>
            ) : (
              exercises.map((ex, exIdx) => {
                const isNew = ex.exerciseId === '__new__';
                return (
                  <div key={ex.key} className="rounded-2xl border border-line/70 bg-card p-4 shadow-soft sm:p-5">
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-xs font-semibold text-primary">{exIdx + 1}</span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <Select
                          value={ex.exerciseId}
                          onChange={(e) => {
                            const v = e.target.value;
                            const found = library.find((l) => l.id === v);
                            patchEx(ex.key, { exerciseId: v, exerciseName: found?.name ?? '', muscleGroup: found?.muscleGroup ?? 'chest' });
                          }}
                          aria-label={`Ejercicio ${exIdx + 1}`}
                          className="font-medium"
                        >
                          <option value="">Selecciona un ejercicio de la biblioteca…</option>
                          {library.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name} · {labelOf(MUSCLE_GROUP_LABELS, l.muscleGroup)}
                            </option>
                          ))}
                          <option value="__new__">+ Crear ejercicio nuevo…</option>
                        </Select>
                        {isNew && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Field label="Nombre del ejercicio nuevo" required>
                              <Input value={ex.exerciseName} onChange={(e) => patchEx(ex.key, { exerciseName: e.target.value })} placeholder="Ej.: Press inclinado mancuernas" maxLength={80} autoFocus />
                            </Field>
                            <Field label="Grupo muscular">
                              <Select value={ex.muscleGroup} onChange={(e) => patchEx(ex.key, { muscleGroup: e.target.value })}>
                                {MUSCLE_GROUPS.map((g) => (
                                  <option key={g} value={g}>
                                    {MUSCLE_GROUP_LABELS[g]}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                          </div>
                        )}
                        <Input value={ex.notes} onChange={(e) => patchEx(ex.key, { notes: e.target.value })} placeholder="Notas del ejercicio (opcional)" maxLength={500} className="h-8 text-xs" />
                      </div>
                      <Button type="button" variant="ghost" size="icon-sm" title="Quitar ejercicio" className="hover:text-danger" onClick={() => setExercises((prev) => prev.filter((x) => x.key !== ex.key))}>
                        <Trash2 />
                      </Button>
                    </div>

                    <div className="scrollbar-thin mt-4 overflow-x-auto pl-0 sm:pl-10">
                      <table className="w-full min-w-[520px] text-xs">
                        <thead>
                          <tr className="text-left text-[10px] uppercase tracking-wide text-muted">
                            <th className="w-10 pb-1.5 font-medium">Serie</th>
                            <th className="w-24 pb-1.5 font-medium">Reps</th>
                            <th className="w-28 pb-1.5 font-medium">Peso ({weightUnit})</th>
                            <th className="w-28 pb-1.5 font-medium">Descanso (s)</th>
                            <th className="w-20 pb-1.5 font-medium">RPE</th>
                            <th className="w-16 pb-1.5 text-center font-medium">Hecha</th>
                            <th className="w-8 pb-1.5" />
                          </tr>
                        </thead>
                        <tbody>
                          {ex.sets.map((s, i) => (
                            <tr key={i}>
                              <td className="py-1 pr-2 font-semibold tabular-nums text-muted">{i + 1}</td>
                              <td className="py-1 pr-2">
                                <Input type="number" min={0} max={1000} step={1} value={s.reps} onChange={(e) => patchSet(ex.key, i, { reps: e.target.value })} className="h-8 w-20 text-xs" aria-label={`Repeticiones serie ${i + 1}`} />
                              </td>
                              <td className="py-1 pr-2">
                                <Input type="number" min={0} step="0.5" value={s.weight} onChange={(e) => patchSet(ex.key, i, { weight: e.target.value })} className="h-8 w-24 text-xs" placeholder="0" aria-label={`Peso serie ${i + 1}`} />
                              </td>
                              <td className="py-1 pr-2">
                                <Input type="number" min={0} max={3600} step={5} value={s.restSec} onChange={(e) => patchSet(ex.key, i, { restSec: e.target.value })} className="h-8 w-24 text-xs" placeholder="—" aria-label={`Descanso serie ${i + 1}`} />
                              </td>
                              <td className="py-1 pr-2">
                                <Input type="number" min={0} max={10} step="0.5" value={s.rpe} onChange={(e) => patchSet(ex.key, i, { rpe: e.target.value })} className="h-8 w-16 text-xs" placeholder="—" aria-label={`RPE serie ${i + 1}`} />
                              </td>
                              <td className="py-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => patchSet(ex.key, i, { completed: !s.completed })}
                                  aria-pressed={s.completed}
                                  aria-label={`Serie ${i + 1} completada`}
                                  className={cn('inline-flex size-8 items-center justify-center rounded-lg border transition-colors', s.completed ? 'border-transparent bg-primary text-primary-fg' : 'border-line bg-bg/40 text-muted hover:text-fg')}
                                >
                                  {s.completed ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" />}
                                </button>
                              </td>
                              <td className="py-1 text-right">
                                <Button type="button" variant="ghost" size="icon-sm" title="Quitar serie" disabled={ex.sets.length <= 1} onClick={() => setExercises((prev) => prev.map((x) => (x.key === ex.key ? { ...x, sets: x.sets.filter((_, j) => j !== i) } : x)))}>
                                  <Trash2 />
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => setExercises((prev) => prev.map((x) => (x.key === ex.key ? { ...x, sets: [...x.sets, { ...newSet(), reps: x.sets[x.sets.length - 1]?.reps ?? '10', weight: x.sets[x.sets.length - 1]?.weight ?? '', restSec: x.sets[x.sets.length - 1]?.restSec ?? '' }] } : x)))}>
                        <Plus /> Añadir serie
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
            {exercises.length > 0 && (
              <Button type="button" variant="secondary" onClick={addExercise}>
                <Plus /> Añadir ejercicio
              </Button>
            )}
          </div>
        </div>

        <div className="col-span-12 xl:col-span-4">
          <div className="space-y-4 xl:sticky xl:top-20">
            <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
              <h3 className="text-[15px] font-semibold text-fg">Resumen de la sesión</h3>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-line/60 bg-elevated/40 px-2 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-muted">Volumen</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-fg">
                    {Math.round(unitFromKg(totals.volumeKg, weightUnit)).toLocaleString('es-ES')} {weightUnit}
                  </p>
                </div>
                <div className="rounded-xl border border-line/60 bg-elevated/40 px-2 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-muted">Series</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-fg">{totals.setsDone}</p>
                </div>
                <div className="rounded-xl border border-line/60 bg-elevated/40 px-2 py-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-muted">Reps</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-fg">{totals.reps}</p>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted">Volumen = repeticiones × peso de las series marcadas como hechas. Las series no hechas se guardan pero no suman.</p>
              <Button type="submit" className="mt-4 w-full" loading={save.isPending}>
                <Save /> {isEdit ? 'Guardar cambios' : 'Guardar entrenamiento'}
              </Button>
              {isEdit && (
                <Button type="button" variant="danger" className="mt-2 w-full" onClick={() => setConfirmDelete(true)}>
                  <Trash2 /> Eliminar entrenamiento
                </Button>
              )}
            </div>
            <div className="rounded-2xl border border-line/70 bg-card p-4 text-[11px] leading-relaxed text-muted shadow-soft">
              <span className="font-medium text-fg">Consejo:</span> elige ejercicios de la biblioteca para que LifeOS calcule marcas personales, 1RM estimado (Epley: peso × (1 + reps ÷ 30)) y evolución por ejercicio.
            </div>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="¿Eliminar este entrenamiento?"
        description="Se eliminará la sesión completa con sus ejercicios y series. Esta acción no se puede deshacer."
        onConfirm={() => remove.mutate(undefined as never)}
        loading={remove.isPending}
      />
    </div>
  );
}
