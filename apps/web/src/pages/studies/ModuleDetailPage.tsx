import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BookOpen, CalendarClock, Check, ChevronRight, Clock, ListChecks, Pencil, Plus, StickyNote, Trash2 } from 'lucide-react';
import { labelOf, MODULE_STATUSES, MODULE_STATUS_LABELS, PRIORITY_LABELS, STUDY_TASK_STATUS_LABELS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatISODate, hm, relativeDayLabel } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { MODULE_STATUS_TONE, ModuleDialog, moduleProgress } from './ModulesPage';

export default function ModuleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { today } = useApp();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [topicTitle, setTopicTitle] = useState('');
  const [topicError, setTopicError] = useState('');

  const moduleQ = useApi<any>(id ? `/api/study-modules/${id}` : null);
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const tasksQ = useApi<any>(id ? `/api/study-tasks?moduleId=${id}&limit=100` : null);
  const examsQ = useApi<any>(id ? `/api/exams?moduleId=${id}&limit=100` : null);
  const sessionsQ = useApi<any>(id ? `/api/study-sessions?moduleId=${id}&limit=200` : null);

  const mod = moduleQ.data;
  const topics: any[] = mod?.topics ?? [];
  const tasks: any[] = tasksQ.data?.items ?? [];
  const exams: any[] = examsQ.data?.items ?? [];
  const sessions: any[] = sessionsQ.data?.items ?? [];

  const addTopic = useApiMutation((title: string) => api.post('/api/study-topics', { moduleId: id, title }), {
    invalidate: INVALIDATE.studies,
    successMessage: 'Tema añadido',
    onSuccess: () => {
      setTopicTitle('');
      setTopicError('');
    },
  });
  const patchTopic = useApiMutation((vars: { topicId: string; payload: any }) => api.patch(`/api/study-topics/${vars.topicId}`, vars.payload), { invalidate: INVALIDATE.studies });
  const deleteTopic = useApiMutation((topicId: string) => api.delete(`/api/study-topics/${topicId}`), { invalidate: INVALIDATE.studies, successMessage: 'Tema eliminado' });
  const patchModule = useApiMutation((payload: any) => api.patch(`/api/study-modules/${id}`, payload), { invalidate: INVALIDATE.studies, successMessage: 'Módulo actualizado' });
  const patchTask = useApiMutation((vars: { taskId: string; payload: any }) => api.patch(`/api/study-tasks/${vars.taskId}`, vars.payload), { invalidate: INVALIDATE.studies });
  const deleteModule = useApiMutation(() => api.delete(`/api/study-modules/${id}`), {
    invalidate: INVALIDATE.studies,
    successMessage: 'Módulo eliminado',
    onSuccess: () => navigate('/estudios/modulos'),
  });

  useEffect(() => {
    document.title = mod ? `${mod.name} · LifeOS` : 'LifeOS';
    return () => {
      document.title = 'LifeOS';
    };
  }, [mod]);

  const submitTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTitle.trim()) {
      setTopicError('Escribe el título del tema.');
      return;
    }
    addTopic.mutate(topicTitle.trim());
  };

  const moveTopic = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= topics.length) return;
    const a = topics[index];
    const b = topics[target];
    patchTopic.mutate({ topicId: a.id, payload: { position: b.position ?? target } });
    patchTopic.mutate({ topicId: b.id, payload: { position: a.position ?? index } });
  };

  if (moduleQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-40 rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }
  if (moduleQ.isError || !mod) {
    return (
      <div className="space-y-4">
        <PageHeader title="Módulo" icon={<BookOpen />} />
        <ErrorState message={(moduleQ.error as any)?.message || 'Módulo no encontrado'} onRetry={() => moduleQ.refetch()} />
        <Button asChild variant="secondary">
          <Link to="/estudios/modulos">
            <ArrowLeft /> Volver a módulos
          </Link>
        </Button>
      </div>
    );
  }

  const pct = moduleProgress(mod);
  const doneTopics = topics.filter((t) => t.completed).length;
  const tasksDone = tasks.filter((t) => t.status === 'done').length;
  const totalMinutes = sessions.reduce((a, s) => a + s.durationMin, 0);
  const nextTask = (t: any) => (t.status === 'pending' ? 'in_progress' : t.status === 'in_progress' ? 'done' : 'pending');

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={mod.name}
        description={mod.description || 'Módulo de estudio'}
        icon={<BookOpen />}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link to="/estudios/modulos">
                <ArrowLeft /> Volver
              </Link>
            </Button>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil /> Editar
            </Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 /> Eliminar
            </Button>
          </>
        }
      />

      <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-elevated px-2 py-0.5 text-xs text-muted">
            <span className="size-2 rounded-full" style={{ backgroundColor: mod.subject?.color ?? '#16B8A6' }} />
            {mod.subject?.name ?? 'Sin asignatura'}
          </span>
          <Select
            value={mod.status}
            onChange={(e) => patchModule.mutate({ status: e.target.value })}
            className={cn('h-7 w-[150px] rounded-md border-transparent py-0 pl-2 text-[11px] font-medium', MODULE_STATUS_TONE[mod.status])}
            aria-label="Estado del módulo"
          >
            {MODULE_STATUSES.map((s) => (
              <option key={s} value={s} className="bg-card text-fg">
                {MODULE_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          {mod.startDate && <span className="text-xs text-muted">Inicio: {formatISODate(mod.startDate)}</span>}
          {mod.targetDate && <span className="text-xs text-muted">Objetivo: {formatISODate(mod.targetDate)}</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Progreso del temario" value={pct === null ? '—' : `${pct} %`} hint={topics.length > 0 ? `${doneTopics} de ${topics.length} temas` : 'sin temas'} icon={<BookOpen />} color="#16B8A6" />
          <Stat label="Tareas" value={`${tasksDone} / ${tasks.length}`} hint="completadas" icon={<ListChecks />} color="#38BDF8" />
          <Stat label="Tiempo estudiado" value={hm(totalMinutes)} hint={`${sessions.length} ${sessions.length === 1 ? 'sesión' : 'sesiones'}`} icon={<Clock />} color="#F2A65A" />
          <Stat label="Exámenes" value={exams.length} hint={exams.length > 0 ? `Próximo: ${formatISODate([...exams].filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]?.date)}` : 'sin exámenes'} icon={<CalendarClock />} color="#A78BFA" />
        </div>
        <Progress value={pct} color={mod.subject?.color ?? '#16B8A6'} className="mt-4" />
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-7">
          <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
            <div className="border-b border-line/60 px-5 py-3.5">
              <h3 className="text-[15px] font-semibold text-fg">Temario</h3>
              <p className="text-xs text-muted">Marca los temas completados para calcular el progreso del módulo. Reordénalos con las flechas.</p>
            </div>
            <form onSubmit={submitTopic} className="flex gap-2 border-b border-line/50 px-5 py-3">
              <Input value={topicTitle} onChange={(e) => { setTopicTitle(e.target.value); setTopicError(''); }} placeholder="Nuevo tema… (ej.: Tema 1 — Introducción)" maxLength={200} className="h-9" aria-label="Título del nuevo tema" />
              <Button type="submit" size="sm" loading={addTopic.isPending}>
                <Plus /> Añadir
              </Button>
            </form>
            {topicError && <p className="px-5 pt-2 text-xs text-danger">{topicError}</p>}
            {topics.length === 0 ? (
              <div className="p-4">
                <EmptyState compact icon={<BookOpen />} title="Sin temas todavía" description="Añade los temas o unidades del módulo para poder marcar su progreso." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {topics.map((t, i) => (
                  <li key={t.id} className="flex items-center gap-2 px-5 py-2.5">
                    <button
                      type="button"
                      onClick={() => patchTopic.mutate({ topicId: t.id, payload: { completed: !t.completed } })}
                      aria-pressed={t.completed}
                      aria-label={`Marcar tema ${t.completed ? 'pendiente' : 'completado'}`}
                      className={cn('flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors', t.completed ? 'border-transparent bg-success text-[#07120f]' : 'border-line bg-bg/40 text-transparent hover:border-success/60')}
                    >
                      <Check className="size-3.5" strokeWidth={3} />
                    </button>
                    <span className={cn('min-w-0 flex-1 text-[13px]', t.completed ? 'text-muted line-through' : 'text-fg')}>{t.title}</span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button type="button" variant="ghost" size="icon-sm" title="Subir" disabled={i === 0} onClick={() => moveTopic(i, -1)}>
                        <ArrowUp />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" title="Bajar" disabled={i === topics.length - 1} onClick={() => moveTopic(i, 1)}>
                        <ArrowDown />
                      </Button>
                      <Button type="button" variant="ghost" size="icon-sm" title="Eliminar tema" className="hover:text-danger" onClick={() => deleteTopic.mutate(t.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="col-span-12 space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
            <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-fg">Tareas del módulo</h3>
                <p className="text-xs text-muted">Haz clic en el estado para avanzar: pendiente → en curso → completada</p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link to={`/estudios/tareas?new=1&moduleId=${mod.id}`}>
                  <Plus /> Añadir
                </Link>
              </Button>
            </div>
            {tasks.length === 0 ? (
              <div className="p-4">
                <EmptyState compact icon={<ListChecks />} title="Sin tareas" description="Crea tareas para este módulo y gestiónalas desde aquí o desde Tareas." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-center gap-2.5 px-5 py-2.5">
                    <button
                      type="button"
                      onClick={() => patchTask.mutate({ taskId: t.id, payload: { status: nextTask(t) } })}
                      className={cn(
                        'shrink-0 rounded-md px-2 py-1 text-[10px] font-medium transition-colors',
                        t.status === 'done' ? 'bg-success/15 text-success' : t.status === 'in_progress' ? 'bg-info/15 text-info' : 'bg-elevated text-muted hover:text-fg',
                      )}
                      title="Cambiar estado"
                    >
                      {labelOf(STUDY_TASK_STATUS_LABELS, t.status)}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={cn('truncate text-[13px]', t.status === 'done' ? 'text-muted line-through' : 'text-fg')}>{t.title}</p>
                      <p className="truncate text-[11px] text-muted">
                        {labelOf(PRIORITY_LABELS, t.priority)} · {t.dueDate ? dueLabel(t.dueDate, today) : 'sin fecha'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
            <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-fg">Exámenes</h3>
                <p className="text-xs text-muted">Exámenes asociados a este módulo</p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link to={`/estudios/examenes?new=1&moduleId=${mod.id}`}>
                  <Plus /> Añadir
                </Link>
              </Button>
            </div>
            {exams.length === 0 ? (
              <div className="p-4">
                <EmptyState compact icon={<CalendarClock />} title="Sin exámenes" description="Añade exámenes con su fecha y estado de preparación." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {exams.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-fg">{e.name}</p>
                      <p className="truncate text-[11px] text-muted">
                        {formatISODate(e.date)}
                        {e.startTime ? ` · ${e.startTime}` : ''} · {relativeDayLabel(e.date, today)}
                      </p>
                    </div>
                    <Button asChild variant="ghost" size="icon-sm" title="Ver exámenes">
                      <Link to="/estudios/examenes">
                        <ChevronRight />
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
            <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-fg">Sesiones de estudio</h3>
                <p className="text-xs text-muted">{sessions.length} sesiones · {hm(totalMinutes)}</p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link to={`/estudios/sesiones?new=1&moduleId=${mod.id}`}>
                  <Plus /> Registrar
                </Link>
              </Button>
            </div>
            {sessions.length === 0 ? (
              <div className="p-4">
                <EmptyState compact icon={<Clock />} title="Sin sesiones" description="Registra el tiempo que dedicas a este módulo." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {[...sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium tabular-nums text-fg">{formatISODate(s.date)}</p>
                      {s.topics && <p className="truncate text-[11px] text-muted">{s.topics}</p>}
                    </div>
                    <span className="shrink-0 rounded-md bg-elevated px-2 py-0.5 text-[11px] font-medium tabular-nums text-fg">{hm(s.durationMin)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-fg">
          <StickyNote className="size-4 text-primary" /> Notas y recursos
        </h3>
        {mod.notes ? (
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{mod.notes}</p>
        ) : (
          <div className="mt-2">
            <p className="text-xs text-muted">Sin notas. Usa «Editar» para añadir enlaces, bibliografía o apuntes del módulo.</p>
          </div>
        )}
      </div>

      <ModuleDialog open={editOpen} onOpenChange={setEditOpen} module={mod} subjects={subjectsQ.data?.items ?? []} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="¿Eliminar este módulo?"
        description={`Se eliminará «${mod.name}» junto con su temario. Las tareas, exámenes y sesiones se conservan sin módulo.`}
        onConfirm={() => deleteModule.mutate(undefined as never)}
        loading={deleteModule.isPending}
      />
      <Textarea className="hidden" readOnly value="" />
    </div>
  );
}
