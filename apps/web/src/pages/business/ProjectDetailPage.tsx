import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, FolderKanban, ListChecks, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import {
  budgetStatus,
  formatCents,
  labelOf,
  PRIORITIES,
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_TASK_STATUSES,
  PROJECT_TASK_STATUS_LABELS,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatISODate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { PRIORITY_TONE, PROJECT_STATUS_TONE, ProjectDialog, projectProgress } from './ProjectsPage';

const COLUMN_TONE: Record<string, string> = {
  backlog: 'border-t-muted/60',
  todo: 'border-t-info/70',
  in_progress: 'border-t-warning/70',
  done: 'border-t-success/70',
};

function TaskDialog({
  open,
  onOpenChange,
  task,
  projectId,
  defaultStatus,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  task: any | null;
  projectId: string;
  defaultStatus: string;
  today: string;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('todo');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setTitle(task?.title ?? '');
    setDescription(task?.description ?? '');
    setStatus(task?.status ?? defaultStatus);
    setPriority(task?.priority ?? 'medium');
    setDueDate(task?.dueDate ?? '');
  }, [open, task, defaultStatus]);

  const save = useApiMutation(
    (payload: any) => (task ? api.patch(`/api/project-tasks/${task.id}`, payload) : api.post('/api/project-tasks', payload)),
    { invalidate: INVALIDATE.business, successMessage: task ? 'Tarea actualizada' : 'Tarea creada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('El título es obligatorio.');
    setError('');
    save.mutate({ projectId, title: title.trim(), description: description.trim() || null, status, priority, dueDate: dueDate || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={task ? 'Editar tarea' : 'Nueva tarea del proyecto'}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="project-task-form" loading={save.isPending}>
            {task ? 'Guardar cambios' : 'Crear tarea'}
          </Button>
        </>
      }
    >
      <form id="project-task-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Título" required error={error}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Preparar propuesta para el cliente" maxLength={160} autoFocus />
        </Field>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {PROJECT_TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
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
          <Field label="Fecha límite" hint={`Opcional · hoy es ${formatISODate(today)}`}>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
      </form>
    </DialogContent>
  );
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { today, currency, locale } = useApp();
  const money = (cents: number) => formatCents(cents, currency, locale);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [taskDialog, setTaskDialog] = useState<{ open: boolean; task: any | null; status: string }>({ open: false, task: null, status: 'todo' });
  const [taskDelete, setTaskDelete] = useState<any | null>(null);

  const projectQ = useApi<any>(id ? `/api/projects/${id}` : null);
  const txnsQ = useApi<any>(id ? `/api/financial-transactions?projectId=${id}&limit=300` : null);
  const budgetsQ = useApi<any>(id ? `/api/budgets?projectId=${id}` : null);

  const project = projectQ.data;
  const tasks: any[] = useMemo(() => project?.tasks ?? [], [project]);
  const txns: any[] = useMemo(() => txnsQ.data?.items ?? [], [txnsQ.data]);
  const budgets: any[] = useMemo(() => budgetsQ.data?.items ?? [], [budgetsQ.data]);

  const patchTask = useApiMutation((vars: { taskId: string; payload: any }) => api.patch(`/api/project-tasks/${vars.taskId}`, vars.payload), { invalidate: INVALIDATE.business });
  const deleteTask = useApiMutation((taskId: string) => api.delete(`/api/project-tasks/${taskId}`), { invalidate: INVALIDATE.business, successMessage: 'Tarea eliminada', onSuccess: () => setTaskDelete(null) });
  const deleteProject = useApiMutation(() => api.delete(`/api/projects/${id}`), {
    invalidate: INVALIDATE.business,
    successMessage: 'Proyecto eliminado',
    onSuccess: () => navigate('/negocios/proyectos'),
  });

  useEffect(() => {
    document.title = project ? `${project.name} · LifeOS` : 'LifeOS';
    return () => {
      document.title = 'LifeOS';
    };
  }, [project]);

  const finance = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of txns) {
      if (t.type === 'income') income += t.amountCents;
      else expense += t.amountCents;
    }
    return { income, expense, balance: income - expense };
  }, [txns]);

  const budgetRows = useMemo(
    () =>
      budgets.map((b) => {
        const spent = txns
          .filter((t) => t.type === 'expense' && t.date.slice(0, 7) === b.month && (!b.categoryId || t.categoryId === b.categoryId) && (!b.projectId || t.projectId === b.projectId))
          .reduce((a, t) => a + t.amountCents, 0);
        return { ...b, spent, status: budgetStatus(b.amountCents, spent) };
      }),
    [budgets, txns],
  );

  const moveTask = (task: any, dir: -1 | 1) => {
    const order = PROJECT_TASK_STATUSES as readonly string[];
    const idx = order.indexOf(task.status);
    const next = order[Math.min(order.length - 1, Math.max(0, idx + dir))];
    if (next !== task.status) patchTask.mutate({ taskId: task.id, payload: { status: next } });
  };

  if (projectQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }
  if (projectQ.isError || !project) {
    return (
      <div className="space-y-4">
        <PageHeader title="Proyecto" icon={<FolderKanban />} />
        <ErrorState message={(projectQ.error as any)?.message || 'Proyecto no encontrado'} onRetry={() => projectQ.refetch()} />
        <Button asChild variant="secondary">
          <Link to="/negocios/proyectos">
            <ArrowLeft /> Volver a proyectos
          </Link>
        </Button>
      </div>
    );
  }

  const pct = projectProgress(project);
  const done = tasks.filter((t) => t.status === 'done').length;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={project.name}
        description={project.description || 'Proyecto'}
        icon={<FolderKanban />}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link to="/negocios/proyectos">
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
          <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium', PROJECT_STATUS_TONE[project.status] ?? 'bg-elevated text-muted')}>{labelOf(PROJECT_STATUS_LABELS, project.status)}</span>
          <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium', PRIORITY_TONE[project.priority] ?? 'bg-elevated text-muted')}>Prioridad {labelOf(PRIORITY_LABELS, project.priority).toLowerCase()}</span>
          {project.category && <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-muted">{project.category}</span>}
          {(project.startDate || project.targetDate) && (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <CalendarDays className="size-3.5" />
              {project.startDate ? formatISODate(project.startDate) : '—'} → {project.targetDate ? formatISODate(project.targetDate) : '—'}
              {project.targetDate && project.targetDate < today && project.status !== 'completed' && <span className="ml-1 font-medium text-danger">(plazo superado)</span>}
            </span>
          )}
          {project.budgetCents !== null && project.budgetCents !== undefined && <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] text-fg">Presupuesto: {money(project.budgetCents)}</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Progreso de tareas" value={pct === null ? '—' : `${pct} %`} hint={tasks.length > 0 ? `${done} de ${tasks.length} completadas` : 'sin tareas'} icon={<ListChecks />} color="#16B8A6" />
          <Stat label="Ingresos del proyecto" value={money(finance.income)} hint={`${txns.filter((t) => t.type === 'income').length} movimientos`} icon={<Wallet />} color="#34C98A" />
          <Stat label="Gastos del proyecto" value={money(finance.expense)} hint={`${txns.filter((t) => t.type === 'expense').length} movimientos`} icon={<Wallet />} color="#EF6B73" />
          <Stat label="Balance" value={<span className={finance.balance >= 0 ? 'text-success' : 'text-danger'}>{money(finance.balance)}</span>} hint="ingresos − gastos" icon={<Wallet />} color="#F2A65A" />
        </div>
        <Progress value={pct} color={project.status === 'completed' ? '#34C98A' : '#16B8A6'} className="mt-4" />
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-fg">Tablero de tareas (Kanban)</h3>
            <p className="text-xs text-muted">Usa las flechas de cada tarjeta para moverla entre columnas, o edítala para cambiar sus datos.</p>
          </div>
          <Button size="sm" onClick={() => setTaskDialog({ open: true, task: null, status: 'todo' })}>
            <Plus /> Nueva tarea
          </Button>
        </div>
        <div className="grid gap-3 lg:grid-cols-4">
          {PROJECT_TASK_STATUSES.map((status) => {
            const col = tasks.filter((t) => t.status === status);
            return (
              <div key={status} className={cn('flex min-h-[160px] flex-col rounded-2xl border border-t-2 border-line/70 bg-card/70 shadow-soft', COLUMN_TONE[status])}>
                <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3.5 py-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-fg">{PROJECT_TASK_STATUS_LABELS[status]}</h4>
                  <div className="flex items-center gap-1">
                    <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted">{col.length}</span>
                    <Button variant="ghost" size="icon-sm" title={`Añadir tarea en ${PROJECT_TASK_STATUS_LABELS[status]}`} onClick={() => setTaskDialog({ open: true, task: null, status })}>
                      <Plus />
                    </Button>
                  </div>
                </div>
                <div className="flex-1 space-y-2 p-2.5">
                  {col.length === 0 ? (
                    <p className="px-1.5 py-4 text-center text-[11px] text-muted">Sin tareas en esta columna</p>
                  ) : (
                    col.map((t, i) => {
                      const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today;
                      return (
                        <div key={t.id} className="rounded-xl border border-line/70 bg-card p-3 shadow-sm transition-colors hover:border-primary/30">
                          <div className="flex items-start gap-2">
                            <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: t.priority === 'high' ? '#EF6B73' : t.priority === 'medium' ? '#F5B942' : '#94A6B2' }} title={`Prioridad ${labelOf(PRIORITY_LABELS, t.priority).toLowerCase()}`} />
                            <p className={cn('min-w-0 flex-1 text-[13px] font-medium leading-snug', t.status === 'done' ? 'text-muted line-through' : 'text-fg')}>{t.title}</p>
                          </div>
                          {t.description && <p className="mt-1 line-clamp-2 pl-4 text-[11px] text-muted">{t.description}</p>}
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 pl-4">
                            {t.dueDate ? (
                              <span className={cn('rounded-md px-1.5 py-0.5 text-[10px]', overdue ? 'bg-danger/15 font-medium text-danger' : 'bg-elevated text-muted')}>
                                {formatISODate(t.dueDate)} · {overdue ? dueLabel(t.dueDate, today) : labelOf(PRIORITY_LABELS, t.priority)}
                              </span>
                            ) : (
                              <span className="rounded-md bg-elevated px-1.5 py-0.5 text-[10px] text-muted">{labelOf(PRIORITY_LABELS, t.priority)}</span>
                            )}
                            <div className="flex items-center gap-0.5">
                              <button type="button" disabled={i === 0 && status === PROJECT_TASK_STATUSES[0]} onClick={() => moveTask(t, -1)} title="Mover a la columna anterior" className="rounded-md p-1 text-muted transition-colors hover:bg-elevated hover:text-fg disabled:pointer-events-none disabled:opacity-30">
                                <ChevronLeft className="size-3.5" />
                              </button>
                              <button type="button" disabled={status === PROJECT_TASK_STATUSES[PROJECT_TASK_STATUSES.length - 1]} onClick={() => moveTask(t, 1)} title="Mover a la columna siguiente" className="rounded-md p-1 text-muted transition-colors hover:bg-elevated hover:text-fg disabled:pointer-events-none disabled:opacity-30">
                                <ChevronRight className="size-3.5" />
                              </button>
                              <button type="button" onClick={() => setTaskDialog({ open: true, task: t, status: t.status })} title="Editar tarea" className="rounded-md p-1 text-muted transition-colors hover:bg-elevated hover:text-fg">
                                <Pencil className="size-3.5" />
                              </button>
                              <button type="button" onClick={() => setTaskDelete(t)} title="Eliminar tarea" className="rounded-md p-1 text-muted transition-colors hover:bg-danger/15 hover:text-danger">
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-7">
          <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
            <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold text-fg">Presupuestos del proyecto</h3>
                <p className="text-xs text-muted">Presupuestos mensuales por categoría o del proyecto completo</p>
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link to={`/negocios/finanzas?tab=budgets&month=${today.slice(0, 7)}`}>Gestionar en Finanzas</Link>
              </Button>
            </div>
            {budgetRows.length === 0 ? (
              <div className="p-4">
                <EmptyState compact icon={<Wallet />} title="Sin presupuestos para este proyecto" description="Crea presupuestos mensuales desde Finanzas → Presupuestos y asígnalos a este proyecto." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {budgetRows.map((b) => (
                  <li key={b.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-medium text-fg">
                        {b.category?.name ?? 'Proyecto completo'} <span className="text-[11px] font-normal text-muted">· {b.month}</span>
                      </span>
                      <span className={cn('font-semibold tabular-nums', b.status.over ? 'text-danger' : 'text-fg')}>{money(b.spent)} / {money(b.amountCents)}</span>
                    </div>
                    <Progress value={Math.min(100, b.status.pct ?? 0)} color={b.status.over ? '#EF6B73' : (b.status.pct ?? 0) >= 85 ? '#F5B942' : '#34C98A'} className="mt-1.5" />
                    <p className={cn('mt-1 text-[11px]', b.status.over ? 'text-danger' : 'text-muted')}>
                      {b.status.over ? `Superado en ${money(b.status.overByCents)}` : `Quedan ${money(b.status.remainingCents)}`} · {b.status.pct === null ? '—' : `${Math.round(b.status.pct)} % usado`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="col-span-12 lg:col-span-5">
          <div className="rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
            <h3 className="text-[15px] font-semibold text-fg">Notas del proyecto</h3>
            {project.notes ? (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted">{project.notes}</p>
            ) : (
              <p className="mt-2 text-xs text-muted">Sin notas. Usa «Editar» para añadir alcance, acuerdos o contactos.</p>
            )}
            <div className="mt-4 border-t border-line/50 pt-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Últimos movimientos imputados</h4>
              {txns.length === 0 ? (
                <p className="mt-2 text-xs text-muted">Sin ingresos ni gastos asociados. Asígnalos al crear un movimiento en Finanzas.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {txns.slice(0, 5).map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-muted">
                        {formatISODate(t.date)} · {t.notes || t.category?.name || 'Movimiento'}
                      </span>
                      <span className={cn('shrink-0 font-medium tabular-nums', t.type === 'income' ? 'text-success' : 'text-danger')}>
                        {t.type === 'income' ? '+' : '−'}
                        {money(t.amountCents)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Button asChild variant="ghost" size="sm" className="mt-2 px-0">
                <Link to="/negocios/finanzas">Ir a Finanzas →</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ProjectDialog open={editOpen} onOpenChange={setEditOpen} project={project} />
      <TaskDialog open={taskDialog.open} onOpenChange={(o) => setTaskDialog((prev) => ({ ...prev, open: o }))} task={taskDialog.task} projectId={project.id} defaultStatus={taskDialog.status} today={today} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="¿Eliminar este proyecto?"
        description={`Se eliminará «${project.name}» junto con sus tareas y presupuestos. Los movimientos financieros vinculados se conservan sin proyecto.`}
        onConfirm={() => deleteProject.mutate(undefined as never)}
        loading={deleteProject.isPending}
      />
      <ConfirmDialog
        open={!!taskDelete}
        onOpenChange={(o) => !o && setTaskDelete(null)}
        title="¿Eliminar esta tarea?"
        description={taskDelete ? `Se eliminará «${taskDelete.title}». Esta acción no se puede deshacer.` : ''}
        onConfirm={() => taskDelete && deleteTask.mutate(taskDelete.id)}
        loading={deleteTask.isPending}
      />
    </div>
  );
}
