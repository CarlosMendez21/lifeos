import { useEffect, useState } from 'react';
import { BookOpen, Building2, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react';
import { COURSE_STATUSES, COURSE_STATUS_LABELS, labelOf } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { formatISODate } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';

const STATUS_TONE: Record<string, string> = {
  planned: 'bg-info/15 text-info',
  active: 'bg-primary/15 text-primary',
  completed: 'bg-success/15 text-success',
  archived: 'bg-elevated text-muted',
};

function CourseDialog({ open, onOpenChange, course }: { open: boolean; onOpenChange: (o: boolean) => void; course: any | null }) {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('active');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(course?.name ?? '');
    setInstitution(course?.institution ?? '');
    setStartDate(course?.startDate ?? '');
    setEndDate(course?.endDate ?? '');
    setStatus(course?.status ?? 'active');
    setDescription(course?.description ?? '');
  }, [open, course]);

  const save = useApiMutation(
    (payload: any) => (course ? api.patch(`/api/courses/${course.id}`, payload) : api.post('/api/courses', payload)),
    { invalidate: INVALIDATE.studies, successMessage: course ? 'Curso actualizado' : 'Curso creado', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    if (startDate && endDate && endDate < startDate) return setError('La fecha de fin no puede ser anterior al inicio.');
    setError('');
    save.mutate({ name: name.trim(), institution: institution.trim() || null, startDate: startDate || null, endDate: endDate || null, status, description: description.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={course ? 'Editar curso' : 'Nuevo curso'}
      description="Un curso agrupa asignaturas (por ejemplo, un curso académico o una etapa de aprendizaje)."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="course-form" loading={save.isPending}>
            {course ? 'Guardar cambios' : 'Crear curso'}
          </Button>
        </>
      }
    >
      <form id="course-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Grado en Ingeniería Informática" maxLength={120} autoFocus />
        </Field>
        <Field label="Institución" hint="Opcional">
          <Input value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="Universidad, academia, plataforma…" maxLength={120} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha de inicio" hint="Opcional">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Fecha de fin" hint="Opcional">
            <Input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Estado">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {COURSE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {COURSE_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} placeholder="Objetivo del curso, notas generales…" />
        </Field>
      </form>
    </DialogContent>
  );
}

function SubjectDialog({ open, onOpenChange, subject, courses }: { open: boolean; onOpenChange: (o: boolean) => void; subject: any | null; courses: any[] }) {
  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState('');
  const [status, setStatus] = useState('active');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(subject?.name ?? '');
    setCourseId(subject?.courseId ?? '');
    setStatus(subject?.status ?? 'active');
    setDescription(subject?.description ?? '');
  }, [open, subject]);

  const save = useApiMutation(
    (payload: any) => (subject ? api.patch(`/api/subjects/${subject.id}`, payload) : api.post('/api/subjects', payload)),
    { invalidate: INVALIDATE.studies, successMessage: subject ? 'Asignatura actualizada' : 'Asignatura creada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    setError('');
    save.mutate({ name: name.trim(), courseId: courseId || null, status, description: description.trim() || null });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={subject ? 'Editar asignatura' : 'Nueva asignatura'}
      description="Las asignaturas agrupan módulos, tareas, exámenes, sesiones de estudio y calificaciones."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="subject-form" loading={save.isPending}>
            {subject ? 'Guardar cambios' : 'Crear asignatura'}
          </Button>
        </>
      }
    >
      <form id="subject-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Matemáticas II" maxLength={120} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Curso" hint={courses.length === 0 ? 'Crea primero un curso' : 'Opcional'}>
            <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">Sin curso</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estado">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {COURSE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {COURSE_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function CoursesPage() {
  const { today } = useApp();
  const [tab, setTab] = useState<'courses' | 'subjects'>('courses');
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseEditing, setCourseEditing] = useState<any | null>(null);
  const [courseDelete, setCourseDelete] = useState<any | null>(null);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [subjectEditing, setSubjectEditing] = useState<any | null>(null);
  const [subjectDelete, setSubjectDelete] = useState<any | null>(null);

  const coursesQ = useApi<any>('/api/courses?limit=100');
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const courses: any[] = coursesQ.data?.items ?? [];
  const subjects: any[] = subjectsQ.data?.items ?? [];

  const removeCourse = useApiMutation((id: string) => api.delete(`/api/courses/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Curso eliminado', onSuccess: () => setCourseDelete(null) });
  const removeSubject = useApiMutation((id: string) => api.delete(`/api/subjects/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Asignatura eliminada', onSuccess: () => setSubjectDelete(null) });

  const loading = coursesQ.isLoading || subjectsQ.isLoading;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Cursos y asignaturas"
        description="Organiza tus estudios de arriba abajo: cursos → asignaturas → módulos → temas."
        icon={<GraduationCap />}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setSubjectEditing(null);
                setSubjectOpen(true);
              }}
            >
              <Plus /> Nueva asignatura
            </Button>
            <Button
              onClick={() => {
                setCourseEditing(null);
                setCourseOpen(true);
              }}
            >
              <Plus /> Nuevo curso
            </Button>
          </>
        }
      />

      <div className="flex items-center gap-1 rounded-xl border border-line/70 bg-card/70 p-1">
        {(
          [
            ['courses', `Cursos (${courses.length})`],
            ['subjects', `Asignaturas (${subjects.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={tab === key ? 'rounded-lg bg-elevated px-3 py-1.5 text-xs font-medium text-fg shadow-sm' : 'rounded-lg px-3 py-1.5 text-xs font-medium text-muted hover:text-fg'}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : coursesQ.isError || subjectsQ.isError ? (
        <ErrorState
          message={((coursesQ.error || subjectsQ.error) as any)?.message || 'Error al cargar cursos y asignaturas'}
          onRetry={() => {
            coursesQ.refetch();
            subjectsQ.refetch();
          }}
        />
      ) : tab === 'courses' ? (
        courses.length === 0 ? (
          <EmptyState
            icon={<GraduationCap />}
            title="Sin cursos todavía"
            description="Crea tu primer curso (por ejemplo, «Grado en ADE» o «Curso de alemán B1») y después añade sus asignaturas."
            action={
              <Button onClick={() => { setCourseEditing(null); setCourseOpen(true); }}>
                <Plus /> Nuevo curso
              </Button>
            }
          />
        ) : (
          <TableWrap>
            <THead>
              <TR className="hover:bg-transparent">
                <TH>Curso</TH>
                <TH>Institución</TH>
                <TH>Inicio</TH>
                <TH>Fin</TH>
                <TH>Estado</TH>
                <TH>Asignaturas</TH>
                <TH className="text-right">Acciones</TH>
              </TR>
            </THead>
            <TBody>
              {courses.map((c) => (
                <TR key={c.id}>
                  <TD>
                    <p className="font-medium text-fg">{c.name}</p>
                    {c.description && <p className="max-w-[280px] truncate text-[11px] text-muted">{c.description}</p>}
                  </TD>
                  <TD className="text-muted">
                    <span className="inline-flex items-center gap-1">
                      {c.institution ? (
                        <>
                          <Building2 className="size-3.5" /> {c.institution}
                        </>
                      ) : (
                        '—'
                      )}
                    </span>
                  </TD>
                  <TD className="whitespace-nowrap tabular-nums">{c.startDate ? formatISODate(c.startDate) : '—'}</TD>
                  <TD className="whitespace-nowrap tabular-nums">{c.endDate ? formatISODate(c.endDate) : '—'}</TD>
                  <TD>
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[c.status] ?? 'bg-elevated text-muted'}`}>{labelOf(COURSE_STATUS_LABELS, c.status)}</span>
                  </TD>
                  <TD>
                    <span className="inline-flex flex-wrap gap-1">
                      {(c.subjects ?? []).length === 0 ? (
                        <span className="text-xs text-muted">—</span>
                      ) : (
                        (c.subjects ?? []).map((s: any) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setTab('subjects')}
                            className="inline-flex items-center gap-1 rounded-md bg-elevated px-1.5 py-0.5 text-[11px] text-fg hover:bg-line"
                            title="Ver asignaturas"
                          >
                            <BookOpen className="size-3" /> {s.name}
                          </button>
                        ))
                      )}
                    </span>
                  </TD>
                  <TD>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setCourseEditing(c); setCourseOpen(true); }}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setCourseDelete(c)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </TableWrap>
        )
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title="Sin asignaturas todavía"
          description="Crea asignaturas para poder añadir módulos, tareas, exámenes y calificaciones."
          action={
            <Button onClick={() => { setSubjectEditing(null); setSubjectOpen(true); }}>
              <Plus /> Nueva asignatura
            </Button>
          }
        />
      ) : (
        <TableWrap>
          <THead>
            <TR className="hover:bg-transparent">
              <TH>Asignatura</TH>
              <TH>Curso</TH>
              <TH>Estado</TH>
              <TH>Módulos</TH>
              <TH>Tareas</TH>
              <TH>Exámenes</TH>
              <TH>Sesiones</TH>
              <TH className="text-right">Acciones</TH>
            </TR>
          </THead>
          <TBody>
            {subjects.map((s) => (
              <TR key={s.id}>
                <TD>
                  <p className="font-medium text-fg">{s.name}</p>
                  {s.description && <p className="max-w-[260px] truncate text-[11px] text-muted">{s.description}</p>}
                </TD>
                <TD className="text-muted">{s.course?.name ?? '—'}</TD>
                <TD>
                  <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[s.status] ?? 'bg-elevated text-muted'}`}>{labelOf(COURSE_STATUS_LABELS, s.status)}</span>
                </TD>
                <TD className="tabular-nums">{s._count?.modules ?? 0}</TD>
                <TD className="tabular-nums">{s._count?.tasks ?? 0}</TD>
                <TD className="tabular-nums">{s._count?.exams ?? 0}</TD>
                <TD className="tabular-nums">{s._count?.sessions ?? 0}</TD>
                <TD>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setSubjectEditing(s); setSubjectOpen(true); }}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setSubjectDelete(s)}>
                      <Trash2 />
                    </Button>
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </TableWrap>
      )}
      <p className="text-[11px] text-muted">Al eliminar una asignatura o un curso, LifeOS conserva los registros relacionados sin asignatura para no perder tu historial; revísalo en la configuración de base de datos o reasígnalos antes de borrar.</p>

      <CourseDialog open={courseOpen} onOpenChange={setCourseOpen} course={courseEditing} />
      <SubjectDialog open={subjectOpen} onOpenChange={setSubjectOpen} subject={subjectEditing} courses={courses} />
      <ConfirmDialog
        open={!!courseDelete}
        onOpenChange={(o) => !o && setCourseDelete(null)}
        title="¿Eliminar este curso?"
        description={courseDelete ? `Se eliminará «${courseDelete.name}». Las asignaturas asociadas quedarán sin curso, no se borran.` : ''}
        onConfirm={() => courseDelete && removeCourse.mutate(courseDelete.id)}
        loading={removeCourse.isPending}
      />
      <ConfirmDialog
        open={!!subjectDelete}
        onOpenChange={(o) => !o && setSubjectDelete(null)}
        title="¿Eliminar esta asignatura?"
        description={subjectDelete ? `Se eliminará «${subjectDelete.name}». Sus módulos, tareas, exámenes, sesiones y notas se conservan sin asignatura.` : ''}
        onConfirm={() => subjectDelete && removeSubject.mutate(subjectDelete.id)}
        loading={removeSubject.isPending}
      />
      <span className="sr-only">{today}</span>
    </div>
  );
}
