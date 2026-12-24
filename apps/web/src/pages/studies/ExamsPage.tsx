import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bell, CalendarClock, ChevronRight, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { EXAM_PREP_LABELS, EXAM_PREP_STATUSES, labelOf } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate, numOrNull, relativeDayLabel } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';

const PREP_TONE: Record<string, string> = {
  not_started: 'bg-elevated text-muted',
  studying: 'bg-info/15 text-info',
  review: 'bg-warning/15 text-warning',
  ready: 'bg-success/15 text-success',
};

const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Sin recordatorio' },
  { value: '0', label: 'A la hora del examen' },
  { value: '60', label: '1 hora antes' },
  { value: '180', label: '3 horas antes' },
  { value: '1440', label: '1 día antes' },
  { value: '2880', label: '2 días antes' },
  { value: '10080', label: '7 días antes' },
];

function reminderLabel(minutes: number | null | undefined): string | null {
  if (minutes === null || minutes === undefined) return null;
  return REMINDER_OPTIONS.find((o) => o.value === String(minutes))?.label ?? `${minutes} min antes`;
}

function ExamDialog({
  open,
  onOpenChange,
  exam,
  subjects,
  modules,
  defaults,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  exam: any | null;
  subjects: any[];
  modules: any[];
  defaults: { subjectId?: string; moduleId?: string };
  today: string;
}) {
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('');
  const [location, setLocation] = useState('');
  const [topics, setTopics] = useState('');
  const [prepStatus, setPrepStatus] = useState('not_started');
  const [grade, setGrade] = useState('');
  const [notes, setNotes] = useState('');
  const [reminder, setReminder] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const mod = modules.find((m) => m.id === (exam?.moduleId ?? defaults.moduleId));
    setName(exam?.name ?? '');
    setSubjectId(exam?.subjectId ?? mod?.subjectId ?? defaults.subjectId ?? '');
    setModuleId(exam?.moduleId ?? defaults.moduleId ?? '');
    setDate(exam?.date ?? today);
    setStartTime(exam?.startTime ?? '');
    setLocation(exam?.location ?? '');
    setTopics(exam?.topics ?? '');
    setPrepStatus(exam?.prepStatus ?? 'not_started');
    setGrade(exam?.grade !== null && exam?.grade !== undefined ? String(exam.grade) : '');
    setNotes(exam?.notes ?? '');
    setReminder(exam?.reminderMinutes !== null && exam?.reminderMinutes !== undefined ? String(exam.reminderMinutes) : '');
  }, [open, exam, defaults.subjectId, defaults.moduleId, modules, today]);

  const filteredModules = useMemo(() => (subjectId ? modules.filter((m) => m.subjectId === subjectId) : modules), [modules, subjectId]);

  const save = useApiMutation(
    (payload: any) => (exam ? api.patch(`/api/exams/${exam.id}`, payload) : api.post('/api/exams', payload)),
    { invalidate: INVALIDATE.studies, successMessage: exam ? 'Examen actualizado' : 'Examen creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    if (!subjectId) return setError('Selecciona una asignatura. Si no tienes, crea una en Cursos y asignaturas.');
    const gradeNum = numOrNull(grade);
    if (gradeNum !== null && (gradeNum < 0 || gradeNum > 100)) return setError('La calificación debe estar entre 0 y 100.');
    setError('');
    save.mutate({
      name: name.trim(),
      subjectId,
      moduleId: moduleId || null,
      date,
      startTime: startTime || '',
      location: location.trim() || null,
      topics: topics.trim() || null,
      prepStatus,
      grade: gradeNum,
      notes: notes.trim() || null,
      reminderMinutes: reminder === '' ? null : Number(reminder),
    });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={exam ? 'Editar examen' : 'Nuevo examen'}
      description="Registra fecha, lugar, temario y estado de preparación. LifeOS puede avisarte con antelación mediante notificaciones locales."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="exam-form" loading={save.isPending}>
            {exam ? 'Guardar cambios' : 'Crear examen'}
          </Button>
        </>
      }
    >
      <form id="exam-form" onSubmit={submit} className="space-y-4" noValidate>
        {subjects.length === 0 && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            No tienes asignaturas todavía. <Link to="/estudios/cursos" className="font-medium underline">Crea una asignatura</Link> para poder registrar exámenes.
          </p>
        )}
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Examen final — Cálculo" maxLength={140} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Asignatura" required>
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                const mod = modules.find((m) => m.id === moduleId);
                if (mod && mod.subjectId !== e.target.value) setModuleId('');
              }}
            >
              <option value="">Selecciona…</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Módulo" hint="Opcional">
            <Select value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">Sin módulo</option>
              {filteredModules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Hora" hint="Opcional">
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </Field>
          <Field label="Lugar" hint="Opcional">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Aula 3.2, laboratorio…" maxLength={160} />
          </Field>
          <Field label="Estado de preparación">
            <Select value={prepStatus} onChange={(e) => setPrepStatus(e.target.value)}>
              {EXAM_PREP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {EXAM_PREP_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Calificación obtenida" hint="Opcional · sobre la nota máxima que uses (0-100)">
            <Input type="number" step="any" min={0} max={100} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="Ej.: 8,5" />
          </Field>
          <Field label="Recordatorio local" hint="Antelación del aviso">
            <Select value={reminder} onChange={(e) => setReminder(e.target.value)}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Temas incluidos" hint="Opcional">
          <Textarea value={topics} onChange={(e) => setTopics(e.target.value)} rows={2} maxLength={2000} placeholder="Temas, capítulos, unidades que entran…" />
        </Field>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} placeholder="Material permitido, profesor, observaciones…" />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function ExamsPage() {
  const { today } = useApp();
  const [searchParams] = useSearchParams();
  const [newParam, clearNew] = useNewParam();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);

  const defaults = useMemo(
    () => ({ subjectId: searchParams.get('subjectId') ?? undefined, moduleId: searchParams.get('moduleId') ?? undefined }),
    [searchParams],
  );

  const examsQ = useApi<any>('/api/exams?limit=300');
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const modulesQ = useApi<any>('/api/study-modules?limit=200');

  const exams: any[] = useMemo(() => examsQ.data?.items ?? [], [examsQ.data]);
  const subjects: any[] = subjectsQ.data?.items ?? [];
  const modules: any[] = modulesQ.data?.items ?? [];

  useEffect(() => {
    if (newParam) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/exams/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Examen eliminado', onSuccess: () => setToDelete(null) });

  const upcoming = useMemo(() => exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [exams, today]);
  const past = useMemo(() => exams.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date)), [exams, today]);
  const list = tab === 'upcoming' ? upcoming : tab === 'past' ? past : [...upcoming, ...past].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Exámenes"
        description="Planifica tus exámenes, controla su preparación y registra las calificaciones. Los avisos se generan dentro de LifeOS según la antelación configurada."
        icon={<CalendarClock />}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Nuevo examen
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['upcoming', `Próximos (${upcoming.length})`],
            ['past', `Pasados (${past.length})`],
            ['all', `Todos (${exams.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn('rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors', tab === key ? 'border-primary/40 bg-primary/10 text-primary' : 'border-line/70 bg-card text-muted hover:text-fg')}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted">
          <Bell className="size-3.5" /> Los recordatorios solo se muestran con LifeOS abierto (notificaciones locales y del navegador si lo autorizas).
        </span>
      </div>

      {examsQ.isLoading || subjectsQ.isLoading || modulesQ.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : examsQ.isError ? (
        <ErrorState message={(examsQ.error as any)?.message || 'Error al cargar los exámenes'} onRetry={() => examsQ.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<CalendarClock />}
          title={exams.length === 0 ? 'Sin exámenes registrados' : tab === 'upcoming' ? 'No hay exámenes próximos' : 'Sin exámenes pasados'}
          description="Añade tus exámenes con su fecha y temario para ver cuánto falta y prepararte con tiempo."
          action={
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus /> Nuevo examen
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((e) => {
            const isUpcoming = e.date >= today;
            const days = relativeDayLabel(e.date, today);
            const rem = reminderLabel(e.reminderMinutes);
            return (
              <div key={e.id} className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                <div className="flex items-start gap-3.5">
                  <div className={cn('flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border', isUpcoming ? 'border-secondary/25 bg-secondary/10 text-secondary' : 'border-line/70 bg-elevated/50 text-muted')} style={isUpcoming ? { backgroundColor: 'rgb(var(--c-secondary) / 0.12)' } : undefined}>
                    <span className="text-xl font-bold leading-none tabular-nums">{Number(e.date.slice(8, 10))}</span>
                    <span className="mt-0.5 text-[10px] font-medium uppercase">{formatISODate(e.date).slice(3, 5)}/{e.date.slice(2, 4)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold leading-snug text-fg">{e.name}</h3>
                        <p className="mt-0.5 text-xs text-muted">
                          {e.subject?.name ?? 'Sin asignatura'}
                          {e.moduleId ? (
                            <>
                              {' · '}
                              <Link to={`/estudios/modulos/${e.moduleId}`} className="inline-flex items-center gap-0.5 text-primary hover:underline">
                                {e.module?.name ?? 'Módulo'} <ChevronRight className="size-3" />
                              </Link>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="icon-sm" title="Editar examen" onClick={() => { setEditing(e); setFormOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar examen" className="hover:text-danger" onClick={() => setToDelete(e)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', PREP_TONE[e.prepStatus] ?? 'bg-elevated text-muted')}>Preparación: {labelOf(EXAM_PREP_LABELS, e.prepStatus)}</span>
                      <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', isUpcoming ? 'bg-primary/12 text-primary' : 'bg-elevated text-muted')} style={isUpcoming ? { backgroundColor: 'rgb(var(--c-primary) / 0.12)' } : undefined}>
                        {isUpcoming ? `Faltan ${days.replace('En ', '')}` : days}
                      </span>
                      {e.startTime && <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-fg">{e.startTime}</span>}
                      {e.grade !== null && e.grade !== undefined && (
                        <span className="rounded-md bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">Nota: {e.grade}</span>
                      )}
                      {rem && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-elevated px-2 py-0.5 text-[11px] text-muted">
                          <Bell className="size-3" /> {rem}
                        </span>
                      )}
                    </div>
                    {e.location && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                        <MapPin className="size-3.5" /> {e.location}
                      </p>
                    )}
                    {e.topics && (
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">
                        <span className="font-medium text-fg">Temario:</span> {e.topics}
                      </p>
                    )}
                    {e.notes && <p className="mt-1 whitespace-pre-wrap text-xs italic leading-relaxed text-muted">{e.notes}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExamDialog open={formOpen} onOpenChange={setFormOpen} exam={editing} subjects={subjects} modules={modules} defaults={defaults} today={today} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este examen?"
        description={toDelete ? `Se eliminará «${toDelete.name}» del ${formatISODate(toDelete.date)}. Las calificaciones vinculadas se conservan sin examen.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
