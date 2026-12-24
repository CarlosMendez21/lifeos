import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  formatCents,
  labelOf,
  parseAmountToCents,
  PRIORITIES,
  PRIORITY_LABELS,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  centsToNumber,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';

export const PROJECT_STATUS_TONE: Record<string, string> = {
  planning: 'bg-info/15 text-info',
  active: 'bg-primary/15 text-primary',
  paused: 'bg-warning/15 text-warning',
  completed: 'bg-success/15 text-success',
  cancelled: 'bg-elevated text-muted',
};
export const PRIORITY_TONE: Record<string, string> = {
  low: 'bg-elevated text-muted',
  medium: 'bg-warning/15 text-warning',
  high: 'bg-danger/15 text-danger',
};

export function ProjectDialog({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project: any | null }) {
  const { currency, locale } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('active');
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(project?.name ?? '');
    setDescription(project?.description ?? '');
    setCategory(project?.category ?? '');
    setStatus(project?.status ?? 'active');
    setPriority(project?.priority ?? 'medium');
    setStartDate(project?.startDate ?? '');
    setTargetDate(project?.targetDate ?? '');
    setBudget(project?.budgetCents !== null && project?.budgetCents !== undefined ? String(centsToNumber(project.budgetCents)).replace('.', ',') : '');
    setNotes(project?.notes ?? '');
  }, [open, project]);

  const save = useApiMutation(
    (payload: any) => (project ? api.patch(`/api/projects/${project.id}`, payload) : api.post('/api/projects', payload)),
    { invalidate: INVALIDATE.business, successMessage: project ? 'Proyecto actualizado' : 'Proyecto creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    if (startDate && targetDate && targetDate < startDate) return setError('La fecha objetivo no puede ser anterior al inicio.');
    let budgetCents: number | null = null;
    if (budget.trim()) {
      budgetCents = parseAmountToCents(budget);
      if (budgetCents === null || budgetCents < 0) return setError('El presupuesto no es un importe válido.');
    }
    setError('');
    save.mutate({
      name: name.trim(),
      description: description.trim() || null,
      category: category.trim() || null,
      status,
      priority,
      startDate: startDate || null,
      targetDate: targetDate || null,
      budgetCents,
      notes: notes.trim() || null,
    });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={project ? 'Editar proyecto' : 'Nuevo proyecto'}
      description="Define el objetivo, el plazo y el presupuesto. Después podrás organizar sus tareas en lista o Kanban."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="project-form" loading={save.isPending}>
            {project ? 'Guardar cambios' : 'Crear proyecto'}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Rediseño web del estudio" maxLength={120} autoFocus />
        </Field>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} placeholder="¿En qué consiste el proyecto?" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Categoría" hint="Opcional">
            <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Ej.: Cliente, Producto, Personal" maxLength={60} />
          </Field>
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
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
          <Field label="Fecha de inicio" hint="Opcional">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Fecha objetivo" hint="Opcional">
            <Input type="date" value={targetDate} min={startDate || undefined} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
          <Field label={`Presupuesto (${currency})`} hint="Opcional">
            <Input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="0,00" />
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} placeholder="Acuerdos, alcance, contactos…" />
        </Field>
        <p className="text-[11px] text-muted">Referencia de moneda: {currency} ({locale}). Los importes se guardan en céntimos enteros para evitar errores de redondeo.</p>
      </form>
    </DialogContent>
  );
}

export function projectProgress(p: any): number | null {
  const tasks: any[] = p.tasks ?? [];
  if (tasks.length > 0) return Math.round((tasks.filter((t) => t.status === 'done').length / tasks.length) * 100);
  if (p.status === 'completed') return 100;
  return null;
}

export default function ProjectsPage() {
  const { today, currency, locale } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);

  const projectsQ = useApi<any>('/api/projects?limit=200');
  const projects: any[] = useMemo(() => projectsQ.data?.items ?? [], [projectsQ.data]);

  useEffect(() => {
    if (newParam && projectsQ.data) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, projectsQ.data, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/projects/${id}`), { invalidate: INVALIDATE.business, successMessage: 'Proyecto eliminado', onSuccess: () => setToDelete(null) });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (status !== 'all' && p.status !== status) return false;
      if (term && !p.name.toLowerCase().includes(term) && !(p.category ?? '').toLowerCase().includes(term) && !(p.description ?? '').toLowerCase().includes(term)) return false;
      return true;
    });
  }, [projects, search, status]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Proyectos"
        description="Proyectos personales y trabajos independientes con tareas (lista y Kanban), plazos, presupuesto y notas."
        icon={<FolderKanban />}
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Nuevo proyecto
          </Button>
        }
      />

      <div className="flex flex-col gap-2 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre, categoría…" className="h-9 pl-9" aria-label="Buscar proyectos" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full text-xs sm:w-[170px]" aria-label="Filtrar por estado">
          <option value="all">Todos los estados</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <span className="text-xs text-muted sm:ml-auto">{filtered.length} de {projects.length} proyectos</span>
      </div>

      {projectsQ.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : projectsQ.isError ? (
        <ErrorState message={(projectsQ.error as any)?.message || 'Error al cargar los proyectos'} onRetry={() => projectsQ.refetch()} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="Todavía no hay proyectos"
          description="Crea tu primer proyecto: define objetivo, plazo y presupuesto, y organiza sus tareas con lista o tablero Kanban."
          action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Nuevo proyecto</Button>}
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search />} title="Sin resultados" description="Ningún proyecto coincide con los filtros." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const pct = projectProgress(p);
            const tasks: any[] = p.tasks ?? [];
            const done = tasks.filter((t) => t.status === 'done').length;
            const overdue = tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < today).length;
            return (
              <div key={p.id} className="flex flex-col rounded-2xl border border-line/70 bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[10px] font-medium', PROJECT_STATUS_TONE[p.status] ?? 'bg-elevated text-muted')}>{labelOf(PROJECT_STATUS_LABELS, p.status)}</span>
                    <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[10px] font-medium', PRIORITY_TONE[p.priority] ?? 'bg-elevated text-muted')}>Prioridad {labelOf(PRIORITY_LABELS, p.priority).toLowerCase()}</span>
                  </div>
                  {p.category && <span className="truncate rounded-md bg-elevated px-2 py-0.5 text-[10px] text-muted">{p.category}</span>}
                </div>
                <Link to={`/negocios/proyectos/${p.id}`} className="mt-2.5 block">
                  <h3 className="line-clamp-2 font-semibold text-fg hover:text-primary">{p.name}</h3>
                </Link>
                {p.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{p.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                  {(p.startDate || p.targetDate) && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3" />
                      {p.startDate ? formatISODate(p.startDate) : '—'} → {p.targetDate ? formatISODate(p.targetDate) : '—'}
                    </span>
                  )}
                  {p.targetDate && p.targetDate < today && p.status !== 'completed' && p.status !== 'cancelled' && <span className="font-medium text-danger">Plazo superado</span>}
                </div>
                {p.budgetCents !== null && p.budgetCents !== undefined && (
                  <div className="mt-2">
                    <span className="inline-flex rounded-md bg-elevated px-2 py-0.5 text-[11px] text-fg">Presupuesto: {formatCents(p.budgetCents, currency, locale)}</span>
                  </div>
                )}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">{tasks.length > 0 ? `${done} de ${tasks.length} tareas` : p.status === 'completed' ? 'Completado' : 'Sin tareas'}{overdue > 0 ? ` · ${overdue} vencidas` : ''}</span>
                    <span className="font-semibold tabular-nums text-fg">{pct === null ? '—' : `${pct} %`}</span>
                  </div>
                  <Progress value={pct} color={p.status === 'completed' ? '#34C98A' : '#16B8A6'} className="mt-1.5" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/50 pt-3">
                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/negocios/proyectos/${p.id}`}>
                      Abrir proyecto <ChevronRight />
                    </Link>
                  </Button>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" title="Editar proyecto" onClick={() => { setEditing(p); setFormOpen(true); }}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Eliminar proyecto" className="hover:text-danger" onClick={() => setToDelete(p)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProjectDialog open={formOpen} onOpenChange={setFormOpen} project={editing} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este proyecto?"
        description={toDelete ? `Se eliminará «${toDelete.name}» junto con sus tareas y presupuestos. Los movimientos financieros vinculados se conservan sin proyecto.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
