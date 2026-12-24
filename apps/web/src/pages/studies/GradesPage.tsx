import { useEffect, useMemo, useState } from 'react';
import { Award, GraduationCap, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, numOrNull } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ChartCard, LineTrend } from '@/components/charts';

function GradeDialog({
  open,
  onOpenChange,
  grade,
  subjects,
  exams,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  grade: any | null;
  subjects: any[];
  exams: any[];
  today: string;
}) {
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examId, setExamId] = useState('');
  const [score, setScore] = useState('');
  const [maxScore, setMaxScore] = useState('10');
  const [weight, setWeight] = useState('1');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setName(grade?.name ?? '');
    setSubjectId(grade?.subjectId ?? '');
    setExamId(grade?.examId ?? '');
    setScore(grade ? String(grade.score) : '');
    setMaxScore(grade ? String(grade.maxScore) : '10');
    setWeight(grade ? String(grade.weight ?? 1) : '1');
    setDate(grade?.date ?? today);
    setNotes(grade?.notes ?? '');
  }, [open, grade, today]);

  const filteredExams = useMemo(() => (subjectId ? exams.filter((e) => e.subjectId === subjectId) : exams), [exams, subjectId]);

  const save = useApiMutation(
    (payload: any) => (grade ? api.patch(`/api/grades/${grade.id}`, payload) : api.post('/api/grades', payload)),
    { invalidate: INVALIDATE.studies, successMessage: grade ? 'Calificación actualizada' : 'Calificación registrada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    const s = numOrNull(score);
    const m = numOrNull(maxScore);
    const w = numOrNull(weight);
    if (s === null) return setError('Indica la nota obtenida.');
    if (m === null || m <= 0) return setError('La nota máxima debe ser mayor que 0.');
    if (s < 0) return setError('La nota no puede ser negativa.');
    if (s > m) return setError('La nota no puede superar la nota máxima.');
    if (w === null || w <= 0) return setError('El peso debe ser mayor que 0.');
    setError('');
    save.mutate({
      name: name.trim(),
      subjectId: subjectId || null,
      examId: examId || null,
      score: s,
      maxScore: m,
      weight: w,
      date,
      notes: notes.trim() || null,
    });
  };

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={grade ? 'Editar calificación' : 'Nueva calificación'}
      description="La nota se normaliza a escala 0-10 (nota ÷ máxima × 10). La media ponderada usa el peso de cada calificación."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="grade-form" loading={save.isPending}>
            {grade ? 'Guardar cambios' : 'Guardar calificación'}
          </Button>
        </>
      }
    >
      <form id="grade-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Nombre" required error={error}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Parcial 1 — Tema 1 a 3" maxLength={120} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Asignatura" hint="Opcional">
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setExamId('');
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
          <Field label="Examen relacionado" hint="Opcional">
            <Select
              value={examId}
              onChange={(e) => {
                const id = e.target.value;
                setExamId(id);
                const exam = exams.find((x) => x.id === id);
                if (exam) {
                  if (!name.trim()) setName(exam.name);
                  if (!subjectId && exam.subjectId) setSubjectId(exam.subjectId);
                }
              }}
            >
              <option value="">Sin examen</option>
              {filteredExams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({formatISODate(e.date)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nota obtenida" required>
            <Input type="number" step="any" min={0} value={score} onChange={(e) => setScore(e.target.value)} placeholder="Ej.: 8,5" />
          </Field>
          <Field label="Nota máxima" required>
            <Input type="number" step="any" min={0.1} value={maxScore} onChange={(e) => setMaxScore(e.target.value)} placeholder="10" />
          </Field>
          <Field label="Peso" hint="Para la media ponderada (ej.: 1, 2, 0,5)">
            <Input type="number" step="any" min={0.01} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="1" />
          </Field>
          <Field label="Fecha" required>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        </div>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} placeholder="Comentarios, errores a repasar…" />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function GradesPage() {
  const { today } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);

  const gradesQ = useApi<any>('/api/grades?limit=300');
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const examsQ = useApi<any>('/api/exams?limit=300');

  const grades: any[] = useMemo(() => gradesQ.data?.items ?? [], [gradesQ.data]);
  const subjects: any[] = subjectsQ.data?.items ?? [];
  const exams: any[] = examsQ.data?.items ?? [];

  useEffect(() => {
    if (newParam) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/grades/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Calificación eliminada', onSuccess: () => setToDelete(null) });

  const scaled = (g: any) => (g.score / g.maxScore) * 10;
  const stats = useMemo(() => {
    if (grades.length === 0) return { weighted: null as number | null, simple: null as number | null, passed: 0 };
    const totalWeight = grades.reduce((a, g) => a + (g.weight ?? 1), 0);
    const weighted = totalWeight > 0 ? grades.reduce((a, g) => a + scaled(g) * (g.weight ?? 1), 0) / totalWeight : null;
    const simple = grades.reduce((a, g) => a + scaled(g), 0) / grades.length;
    const passed = grades.filter((g) => scaled(g) >= 5).length;
    return { weighted, simple, passed };
  }, [grades]);

  const series = useMemo(
    () =>
      [...grades]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((g) => ({ label: formatDateShort(g.date), date: g.date, note: Math.round(scaled(g) * 100) / 100 })),
    [grades],
  );

  const bySubject = useMemo(() => {
    const map = new Map<string, { name: string; color?: string; sum: number; weight: number; count: number }>();
    for (const g of grades) {
      const key = g.subject?.name ?? 'Sin asignatura';
      const cur = map.get(key) ?? { name: key, color: g.subject?.color, sum: 0, weight: 0, count: 0 };
      cur.sum += scaled(g) * (g.weight ?? 1);
      cur.weight += g.weight ?? 1;
      cur.count += 1;
      map.set(key, cur);
    }
    return [...map.values()]
      .map((v) => ({ name: v.name, color: v.color, avg: v.weight > 0 ? v.sum / v.weight : 0, count: v.count }))
      .sort((a, b) => b.avg - a.avg);
  }, [grades]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Calificaciones"
        description="Registra tus notas (sobre cualquier máximo), pondéralas y sigue su evolución por asignatura. Todo se normaliza a escala 0-10."
        icon={<Award />}
        actions={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus /> Nueva calificación
          </Button>
        }
      />

      {gradesQ.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : gradesQ.isError ? (
        <ErrorState message={(gradesQ.error as any)?.message || 'Error al cargar las calificaciones'} onRetry={() => gradesQ.refetch()} />
      ) : grades.length === 0 ? (
        <EmptyState
          icon={<Award />}
          title="Todavía no hay calificaciones"
          description="Registra tus notas de exámenes, trabajos y prácticas. LifeOS calcula la media simple y la media ponderada por peso."
          action={
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus /> Nueva calificación
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Media ponderada (0-10)" value={stats.weighted === null ? '—' : stats.weighted.toFixed(2)} hint="notas normalizadas × peso" icon={<TrendingUp />} color="#16B8A6" />
            <Stat label="Media simple (0-10)" value={stats.simple === null ? '—' : stats.simple.toFixed(2)} hint="sin ponderar" icon={<Award />} color="#38BDF8" />
            <Stat label="Aprobadas (≥ 5)" value={`${stats.passed} / ${grades.length}`} hint={`${Math.round((stats.passed / grades.length) * 100)} % del total`} icon={<GraduationCap />} color="#34C98A" />
            <Stat label="Asignaturas con notas" value={bySubject.filter((b) => b.name !== 'Sin asignatura').length} hint={`${grades.length} calificaciones registradas`} icon={<GraduationCap />} color="#F2A65A" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-8">
              <ChartCard title="Evolución de calificaciones" description="Nota normalizada a escala 0-10 en orden cronológico" icon={TrendingUp} iconColor="#16B8A6" empty={series.length === 0} emptyText="Sin calificaciones">
                <LineTrend data={series} xKey="label" height={240} yDomain={[0, 10]} series={[{ key: 'note', label: 'Nota (0-10)', color: '#16B8A6' }]} valueFormatter={(v) => `${v} / 10`} showLegend={false} />
              </ChartCard>
            </div>
            <div className="col-span-12 lg:col-span-4">
              <div className="h-full rounded-2xl border border-line/70 bg-card p-5 shadow-soft">
                <h3 className="text-[15px] font-semibold text-fg">Media por asignatura</h3>
                <p className="text-xs text-muted">Media ponderada normalizada (0-10)</p>
                {bySubject.length === 0 ? (
                  <p className="mt-4 text-xs text-muted">Sin datos.</p>
                ) : (
                  <ul className="mt-4 space-y-3.5">
                    {bySubject.map((b) => (
                      <li key={b.name}>
                        <div className="flex items-center justify-between gap-2 text-[13px]">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: b.color ?? '#16B8A6' }} />
                            <span className="truncate text-fg">{b.name}</span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-fg">{b.avg.toFixed(2)} / 10</span>
                        </div>
                        <Progress value={b.avg * 10} color={b.color ?? '#16B8A6'} className="mt-1.5" />
                        <p className="mt-1 text-[10px] text-muted">{b.count} {b.count === 1 ? 'calificación' : 'calificaciones'}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <TableWrap>
            <THead>
              <TR className="hover:bg-transparent">
                <TH>Fecha</TH>
                <TH>Calificación</TH>
                <TH>Asignatura</TH>
                <TH>Nota</TH>
                <TH>Escala 0-10</TH>
                <TH>Peso</TH>
                <TH>Examen</TH>
                <TH className="text-right">Acciones</TH>
              </TR>
            </THead>
            <TBody>
              {grades.map((g) => {
                const note10 = scaled(g);
                return (
                  <TR key={g.id}>
                    <TD className="whitespace-nowrap tabular-nums">{formatISODate(g.date)}</TD>
                    <TD>
                      <p className="font-medium text-fg">{g.name}</p>
                      {g.notes && <p className="max-w-[240px] truncate text-[11px] text-muted">{g.notes}</p>}
                    </TD>
                    <TD>{g.subject?.name ?? '—'}</TD>
                    <TD className="whitespace-nowrap tabular-nums font-medium">
                      {g.score} / {g.maxScore}
                    </TD>
                    <TD>
                      <div className="flex items-center gap-2">
                        <span className={cn('w-11 tabular-nums font-semibold', note10 >= 5 ? 'text-success' : 'text-danger')}>{note10.toFixed(2)}</span>
                        <Progress value={(g.score / g.maxScore) * 100} color={note10 >= 5 ? '#34C98A' : '#EF6B73'} className="w-20" />
                      </div>
                    </TD>
                    <TD className="tabular-nums">{g.weight ?? 1}</TD>
                    <TD className="text-xs text-muted">{g.exam?.name ?? '—'}</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setEditing(g); setFormOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setToDelete(g)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </TableWrap>
          <p className="text-[11px] leading-relaxed text-muted">
            Fórmulas: escala 0-10 = nota ÷ nota máxima × 10. Media ponderada = Σ(escala × peso) ÷ Σ(peso). Aprobado = escala ≥ 5. La media solo resume las calificaciones registradas; no modifica las notas oficiales.
          </p>
        </>
      )}

      <GradeDialog open={formOpen} onOpenChange={setFormOpen} grade={editing} subjects={subjects} exams={exams} today={today} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar esta calificación?"
        description={toDelete ? `Se eliminará «${toDelete.name}» (${toDelete.score} / ${toDelete.maxScore}). Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </div>
  );
}
