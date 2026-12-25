import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronRight, ListChecks, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { labelOf, PRIORITIES, PRIORITY_LABELS, STUDY_TASK_STATUSES, STUDY_TASK_STATUS_LABELS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useDebounced, useNewParam, buildQuery } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatISODate } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD, SortTH } from '@/components/ui/table';

const STATUS_TONE: Record<string, string> = {
  pending: 'bg-elevated text-muted',
  in_progress: 'bg-info/15 text-info',
  done: 'bg-success/15 text-success',
};
const PRIORITY_TONE: Record<string, string> = {
  low: 'bg-elevated text-muted',
  medium: 'bg-warning/15 text-warning',
  high: 'bg-danger/15 text-danger',
};

function TaskDialog({
  open,
  onOpenChange,
  task,
  subjects,
  modules,
  defaults,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  task: any | null;
  subjects: any[];
  modules: any[];
  defaults: { subjectId?: string; moduleId?: string };
  today: string;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('pending');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const mod = modules.find((m) => m.id === (task?.moduleId ?? defaults.moduleId));
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setModuleId(task?.moduleId ?? defaults.moduleId ?? '');
    setSubjectId(task?.subjectId ?? mod?.subjectId ?? defaults.subjectId ?? '');
    setDueDate(task?.dueDate ?? '');
    setPriority(task?.priority ?? 'medium');
    setStatus(task?.status ?? 'pending');
  }, [open, task, defaults.subjectId, defaults.moduleId, modules]);

  const filteredModules = useMemo(() => (subjectId ? modules.filter((m) => m.subjectId === subjectId) : modules), [modules, subjectId]);

  const save = useApiMutation(
    (payload: any) => (task ? api.patch(`/api/study-tasks/${task.id}`, payload) : api.post('/api/study-tasks', payload)),
    { invalidate: INVALIDATE.studies, successMessage: task ? 'Tarea actualizada' : 'Tarea creada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('El título es obligatorio.');
    setError('');
    save.mutate({
      title: title.trim(),
      description: description.trim() || null,
      subjectId: subjectId || null,
      moduleId: moduleId || null,
      dueDate: dueDate || null,
      priority,
      status,
    });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={task ? 'Editar tarea' : 'Nueva tarea de estudio'}
      description="Organiza tus tareas por asignatura y módulo, con fecha límite y prioridad."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="study-task-form" loading={save.isPending}>
            {task ? 'Guardar cambios' : 'Crear tarea'}
          </Button>
        </>
      }
    >
      <form id="study-task-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Título" required error={error}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Resolver ejercicios del tema 4" maxLength={160} autoFocus />
        </Field>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} placeholder="Detalles, páginas, entregables…" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Asignatura" hint="Opcional">
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                const mod = modules.find((m) => m.id === moduleId);
                if (mod && mod.subjectId !== e.target.value) setModuleId('');
              }}
            >
              <option value="">Sin asignatura</option>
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
          <Field label="Fecha límite" hint="Opcional">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Prioridad">
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STUDY_TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STUDY_TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="text-[11px] text-muted">Referencia de hoy: {formatISODate(today)}. Las tareas con fecha límite aparecerán en el dashboard y generarán alertas locales.</p>
      </form>
    </DialogContent>
  );
}

export default function StudyTasksPage() {
  const { today } = useApp();
  const [searchParams] = useSearchParams();
  const [newParam, clearNew] = useNewParam();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('pending_all');
  const [priority, setPriority] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const q = useDebounced(search, 250);

  const defaults = useMemo(
    () => ({ subjectId: searchParams.get('subjectId') ?? undefined, moduleId: searchParams.get('moduleId') ?? undefined }),
    [searchParams],
  );

  const listQ = useApi<any>(`/api/study-tasks${buildQuery({ limit: 300, q, subjectId: subjectFilter || undefined, status: status === 'pending_all' || status === 'all' ? undefined : status })}`);
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const modulesQ = useApi<any>('/api/study-modules?limit=200');

  const subjects: any[] = subjectsQ.data?.items ?? [];
  const modules: any[] = modulesQ.data?.items ?? [];
  const tasks: any[] = listQ.data?.items ?? [];

  useEffect(() => {
    if (newParam) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/study-tasks/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Tarea eliminada', onSuccess: () => setToDelete(null) });
  const patch = useApiMutation((vars: { id: string; payload: any }) => api.patch(`/api/study-tasks/${vars.id}`, vars.payload), { invalidate: INVALIDATE.studies });

  const visible = useMemo(() => {
    return tasks.filter((t) => {
      if (status === 'pending_all' && t.status === 'done') return false;
      if (status === 'overdue' && !(t.status !== 'done' && t.dueDate && t.dueDate < today)) return false;
      if (priority && t.priority !== priority) return false;
      return true;
    });
  }, [tasks, status, priority, today]);

  const counts = useMemo(
    () => ({
      pending: tasks.filter((t) => t.status === 'pending').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      done: tasks.filter((t) => t.status === 'done').length,
      overdue: tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < today).length,
    }),
    [tasks, today],
  );

  // Ordenación por columna (clic en la cabecera). Sin orden activo se respeta el orden de la API.
  const [sort, setSort] = useState<{ key: 'title' | 'dueDate' | 'priority'; dir: 'asc' | 'desc' } | null>(null);
  const toggleSort = (key: 'title' | 'dueDate' | 'priority') =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  const sorted = useMemo(() => {
    if (!sort) return visible;
    const factor = sort.dir === 'asc' ? 1 : -1;
    const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return [...visible].sort((a, b) => {
      if (sort.key === 'title') return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }) * factor;
      if (sort.key === 'priority') return ((priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9)) * factor;
      return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') * factor;
    });
  }, [visible, sort]);

  const nextStatus = (t: any) => (t.status === 'pending' ? 'in_progress' : t.status === 'in_progress' ? 'done' : 'pending');

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Tareas de estudio"
        description="Tareas y entregas por asignatura y módulo. Las vencidas y próximas aparecen en el dashboard y en las alertas."
        icon={<ListChecks />}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Nueva tarea
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button type="button" onClick={() => setStatus('pending_all')} className={cn('rounded-xl border px-4 py-3 text-left transition-colors', status === 'pending_all' ? 'border-primary/40 bg-primary/[0.07]' : 'border-line/60 bg-card hover:bg-elevated/40')}>
          <p className="text-[11px] uppercase tracking-wide text-muted">Por hacer / en curso</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-fg">{counts.pending + counts.in_progress}</p>
        </button>
        <button type="button" onClick={() => setStatus('overdue')} className={cn('rounded-xl border px-4 py-3 text-left transition-colors', status === 'overdue' ? 'border-danger/40 bg-danger/[0.07]' : 'border-line/60 bg-card hover:bg-elevated/40')}>
          <p className="text-[11px] uppercase tracking-wide text-muted">Vencidas</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-danger">{counts.overdue}</p>
        </button>
        <button type="button" onClick={() => setStatus('done')} className={cn('rounded-xl border px-4 py-3 text-left transition-colors', status === 'done' ? 'border-success/40 bg-success/[0.07]' : 'border-line/60 bg-card hover:bg-elevated/40')}>
          <p className="text-[11px] uppercase tracking-wide text-muted">Completadas</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-success">{counts.done}</p>
        </button>
        <button type="button" onClick={() => setStatus('all')} className={cn('rounded-xl border px-4 py-3 text-left transition-colors', status === 'all' ? 'border-primary/40 bg-primary/[0.07]' : 'border-line/60 bg-card hover:bg-elevated/40')}>
          <p className="text-[11px] uppercase tracking-wide text-muted">Todas</p>
          <p className="mt-0.5 text-xl font-semibold tabular-nums text-fg">{tasks.length}</p>
        </button>
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar tarea…" className="h-9 pl-9" aria-label="Buscar tareas" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full text-xs sm:w-[170px]" aria-label="Filtrar por estado">
          <option value="pending_all">Por hacer y en curso</option>
          <option value="overdue">Vencidas</option>
          <option value="pending">Pendientes</option>
          <option value="in_progress">En curso</option>
          <option value="done">Completadas</option>
          <option value="all">Todas</option>
        </Select>
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-9 w-full text-xs sm:w-[150px]" aria-label="Filtrar por prioridad">
          <option value="">Toda prioridad</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>
        <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-9 w-full text-xs sm:w-[190px]" aria-label="Filtrar por asignatura">
          <option value="">Todas las asignaturas</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <span className="text-xs text-muted sm:ml-auto">{visible.length} tareas</span>
      </div>

      {listQ.isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : listQ.isError ? (
        <ErrorState message={(listQ.error as any)?.message || 'Error al cargar las tareas'} onRetry={() => listQ.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 />}
          title={tasks.length === 0 ? 'Sin tareas de estudio' : 'Sin tareas con estos filtros'}
          description={tasks.length === 0 ? 'Crea tareas para tus asignaturas y módulos, con fecha límite y prioridad.' : 'Cambia los filtros o crea una nueva tarea.'}
          action={
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus /> Nueva tarea
            </Button>
          }
        />
      ) : (
        <TableWrap>
          <THead>
            <TR className="hover:bg-transparent">
              <TH>Estado</TH>
              <SortTH label="Tarea" active={sort?.key === 'title'} dir={sort?.dir ?? 'asc'} onSort={() => toggleSort('title')} />
              <TH>Asignatura / módulo</TH>
              <SortTH label="Vencimiento" active={sort?.key === 'dueDate'} dir={sort?.dir ?? 'asc'} onSort={() => toggleSort('dueDate')} />
              <SortTH label="Prioridad" active={sort?.key === 'priority'} dir={sort?.dir ?? 'asc'} onSort={() => toggleSort('priority')} />
              <TH className="text-right">Acciones</TH>
            </TR>
          </THead>
          <TBody>
            {sorted.map((t) => {
              const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today;
              return (
                <TR key={t.id}>
                  <TD>
                    <button
                      type="button"
                      onClick={() => patch.mutate({ id: t.id, payload: { status: nextStatus(t) } })}
                      title="Haz clic para cambiar el estado"
                      className={cn('whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors hover:brightness-110', STATUS_TONE[t.status] ?? 'bg-elevated text-muted')}
                    >
                      {labelOf(STUDY_TASK_STATUS_LABELS, t.status)}
                    </button>
                  </TD>
                  <TD>
                    <p className={cn('font-medium', t.status === 'done' ? 'text-muted line-through' : 'text-fg')}>{t.title}</p>
                    {t.description && <p className="max-w-[320px] truncate text-[11px] text-muted">{t.description}</p>}
                  </TD>
                  <TD>
                    <p className="text-xs text-fg">{t.subject?.name ?? '—'}</p>
                    {t.moduleId ? (
                      <Link to={`/estudios/modulos/${t.moduleId}`} className="inline-flex items-center gap-0.5 text-[11px] text-primary hover:underline">
                        {t.module?.name ?? 'Abrir módulo'} <ChevronRight className="size-3" />
                      </Link>
                    ) : (
                      <span className="text-[11px] text-muted">Sin módulo</span>
                    )}
                  </TD>
                  <TD>
                    {t.dueDate ? (
                      <>
                        <p className="whitespace-nowrap tabular-nums text-fg">{formatISODate(t.dueDate)}</p>
                        <p className={cn('text-[11px]', overdue ? 'font-medium text-danger' : 'text-muted')}>{overdue && t.status !== 'done' ? dueLabel(t.dueDate, today) : t.status === 'done' ? 'Completada' : dueLabel(t.dueDate, today)}</p>
                      </>
                    ) : (
                      <span className="text-xs text-muted">Sin fecha</span>
                    )}
                  </TD>
                  <TD>
                    <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-medium', PRIORITY_TONE[t.priority] ?? 'bg-elevated text-muted')}>{labelOf(PRIORITY_LABELS, t.priority)}</span>
                  </TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setEditing(t); setFormOpen(true); }}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setToDelete(t)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </TableWrap>
      )}

      <TaskDialog open={formOpen} onOpenChange={setFormOpen} task={editing} subjects={subjects} modules={modules} defaults={defaults} today={today} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar esta tarea?"
        description={toDelete ? `Se eliminará «${toDelete.title}». Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
