import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CalendarDays, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { labelOf, MODULE_STATUSES, MODULE_STATUS_LABELS } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatISODate } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';

export const MODULE_STATUS_TONE: Record<string, string> = {
  planned: 'bg-info/15 text-info',
  active: 'bg-primary/15 text-primary',
  completed: 'bg-success/15 text-success',
  paused: 'bg-warning/15 text-warning',
};

export function moduleProgress(m: any): number | null {
  const topics: any[] = m.topics ?? [];
  if (topics.length > 0) return Math.round((topics.filter((t) => t.completed).length / topics.length) * 100);
  if (m.status === 'completed') return 100;
  return null;
}

export function ModuleDialog({
  open,
  onOpenChange,
  module: mod,
  subjects,
  defaultSubjectId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  module: any | null;
  subjects: any[];
  defaultSubjectId?: string;
}) {
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState('active');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(mod?.name ?? '');
    setSubjectId(mod?.subjectId ?? defaultSubjectId ?? subjects[0]?.id ?? '');
    setDescription(mod?.description ?? '');
    setStartDate(mod?.startDate ?? '');
    setTargetDate(mod?.targetDate ?? '');
    setStatus(mod?.status ?? 'active');
    setNotes(mod?.notes ?? '');
  }, [open, mod, defaultSubjectId, subjects]);

  const save = useApiMutation(
    (payload: any) => (mod ? api.patch(`/api/study-modules/${mod.id}`, payload) : api.post('/api/study-modules', payload)),
    { invalidate: INVALIDATE.studies, successMessage: mod ? 'Módulo actualizado' : 'Módulo creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    if (!subjectId) return setError('Selecciona una asignatura. Si no tienes, crea una en Cursos y asignaturas.');
    if (startDate && targetDate && targetDate < startDate) return setError('La fecha objetivo no puede ser anterior al inicio.');
    setError('');
    save.mutate({ name: name.trim(), subjectId, description: description.trim() || null, startDate: startDate || null, targetDate: targetDate || null, status, notes: notes.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={mod ? 'Editar módulo' : 'Nuevo módulo'}
      description="Un módulo pertenece a una asignatura y contiene el temario (temas), tareas, exámenes y sesiones."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="module-form" loading={save.isPending}>
            {mod ? 'Guardar cambios' : 'Crear módulo'}
          </Button>
        </>
      }
    >
      <form id="module-form" onSubmit={submit} className="space-y-4" noValidate>
        {subjects.length === 0 && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            No tienes asignaturas todavía. <Link to="/estudios/cursos" className="font-medium underline">Crea una asignatura</Link> antes de añadir módulos.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" required error={error} className="sm:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Módulo 4 — Estadística inferencial" maxLength={120} autoFocus />
          </Field>
          <Field label="Asignatura" required>
            <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.length === 0 && <option value="">Sin asignaturas</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.course?.name ? ` (${s.course.name})` : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {MODULE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {MODULE_STATUS_LABELS[s]}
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
          <Field label="Descripción" hint="Opcional" className="sm:col-span-2">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} placeholder="De qué trata el módulo…" />
          </Field>
          <Field label="Notas y recursos" hint="Opcional · enlaces, bibliografía, apuntes" className="sm:col-span-2">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} placeholder="Recursos, referencias, ideas clave…" />
          </Field>
        </div>
      </form>
    </DialogContent>
  );
}

export default function ModulesPage() {
  const { today } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);

  const modulesQ = useApi<any>('/api/study-modules?limit=200');
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const modules: any[] = useMemo(() => modulesQ.data?.items ?? [], [modulesQ.data]);
  const subjects: any[] = useMemo(() => subjectsQ.data?.items ?? [], [subjectsQ.data]);

  useEffect(() => {
    if (newParam && subjectsQ.data) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, subjectsQ.data, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/study-modules/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Módulo eliminado', onSuccess: () => setToDelete(null) });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (status !== 'all' && m.status !== status) return false;
      if (subjectFilter && m.subjectId !== subjectFilter) return false;
      if (term && !m.name.toLowerCase().includes(term) && !(m.description ?? '').toLowerCase().includes(term)) return false;
      return true;
    });
  }, [modules, search, status, subjectFilter]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Módulos"
        description="Cada módulo tiene su temario (temas), tareas, exámenes y sesiones. El progreso se calcula con los temas completados."
        icon={<BookOpen />}
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus /> Nuevo módulo
          </Button>
        }
      />

      <div className="flex flex-col gap-2 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar módulo…" className="h-9 pl-9" aria-label="Buscar módulo" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-full text-xs sm:w-[160px]" aria-label="Filtrar por estado">
          <option value="all">Todos los estados</option>
          {MODULE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {MODULE_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-9 w-full text-xs sm:w-[200px]" aria-label="Filtrar por asignatura">
          <option value="">Todas las asignaturas</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <span className="text-xs text-muted sm:ml-auto">{filtered.length} de {modules.length} módulos</span>
      </div>

      {modulesQ.isLoading || subjectsQ.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : modulesQ.isError ? (
        <ErrorState message={(modulesQ.error as any)?.message || 'Error al cargar los módulos'} onRetry={() => modulesQ.refetch()} />
      ) : modules.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="Todavía no hay módulos"
          description="Crea tu primer módulo dentro de una asignatura, añade su temario y empieza a seguir tu progreso."
          action={
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus /> Nuevo módulo
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search />} title="Sin resultados" description="Ningún módulo coincide con los filtros seleccionados." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const pct = moduleProgress(m);
            const topics: any[] = m.topics ?? [];
            const done = topics.filter((t) => t.completed).length;
            return (
              <div key={m.id} className="flex flex-col rounded-2xl border border-line/70 bg-card p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-elevated px-2 py-0.5 text-[11px] text-muted">
                    <span className="size-2 rounded-full" style={{ backgroundColor: m.subject?.color ?? '#16B8A6' }} />
                    {m.subject?.name ?? 'Sin asignatura'}
                  </span>
                  <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[10px] font-medium', MODULE_STATUS_TONE[m.status] ?? 'bg-elevated text-muted')}>{labelOf(MODULE_STATUS_LABELS, m.status)}</span>
                </div>
                <Link to={`/estudios/modulos/${m.id}`} className="mt-2.5 block">
                  <h3 className="line-clamp-2 font-semibold text-fg hover:text-primary">{m.name}</h3>
                </Link>
                {m.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{m.description}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                  {m.startDate && (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3" /> {formatISODate(m.startDate)}
                      {m.targetDate ? ` → ${formatISODate(m.targetDate)}` : ''}
                    </span>
                  )}
                  {m.targetDate && m.targetDate < today && m.status !== 'completed' && <span className="text-danger">Fecha objetivo superada</span>}
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">{topics.length > 0 ? `${done} de ${topics.length} temas` : m.status === 'completed' ? 'Completado' : 'Sin temario'}</span>
                    <span className="font-semibold tabular-nums text-fg">{pct === null ? '—' : `${pct} %`}</span>
                  </div>
                  <Progress value={pct} color={m.subject?.color ?? '#16B8A6'} className="mt-1.5" />
                </div>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
                  <span>{m._count?.tasks ?? 0} tareas</span>
                  <span>{m._count?.exams ?? 0} exámenes</span>
                  <span>{m._count?.sessions ?? 0} sesiones</span>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/50 pt-3">
                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/estudios/modulos/${m.id}`}>
                      Abrir módulo <ChevronRight />
                    </Link>
                  </Button>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" title="Editar módulo" onClick={() => { setEditing(m); setFormOpen(true); }}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Eliminar módulo" className="hover:text-danger" onClick={() => setToDelete(m)}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModuleDialog open={formOpen} onOpenChange={setFormOpen} module={editing} subjects={subjects} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este módulo?"
        description={toDelete ? `Se eliminará «${toDelete.name}» junto con su temario. Las tareas, exámenes y sesiones asociados se conservan sin módulo.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}

