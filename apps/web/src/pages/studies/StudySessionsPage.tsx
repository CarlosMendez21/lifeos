import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Pencil, Plus, Timer, Trash2 } from 'lucide-react';
import { addDaysISO, labelOf } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateShort, formatISODate, hm, numOrNull } from '@/lib/utils';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';
import { TableWrap, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { BarSeries, ChartCard, DonutChart } from '@/components/charts';

function SessionDialog({
  open,
  onOpenChange,
  session,
  subjects,
  modules,
  defaults,
  today,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  session: any | null;
  subjects: any[];
  modules: any[];
  defaults: { subjectId?: string; moduleId?: string };
  today: string;
}) {
  const [date, setDate] = useState(today);
  const [subjectId, setSubjectId] = useState('');
  const [moduleId, setModuleId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [durationMin, setDurationMin] = useState('60');
  const [topics, setTopics] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const mod = modules.find((m) => m.id === (session?.moduleId ?? defaults.moduleId));
    setDate(session?.date ?? today);
    setSubjectId(session?.subjectId ?? mod?.subjectId ?? defaults.subjectId ?? '');
    setModuleId(session?.moduleId ?? defaults.moduleId ?? '');
    setStartTime(session?.startTime ?? '');
    setDurationMin(session?.durationMin !== undefined && session?.durationMin !== null ? String(session.durationMin) : '60');
    setTopics(session?.topics ?? '');
    setNotes(session?.notes ?? '');
  }, [open, session, defaults.subjectId, defaults.moduleId, modules, today]);

  const filteredModules = useMemo(() => (subjectId ? modules.filter((m) => m.subjectId === subjectId) : modules), [modules, subjectId]);

  const save = useApiMutation(
    (payload: any) => (session ? api.patch(`/api/study-sessions/${session.id}`, payload) : api.post('/api/study-sessions', payload)),
    { invalidate: INVALIDATE.studies, successMessage: session ? 'Sesión actualizada' : 'Sesión de estudio registrada', onSuccess: () => onOpenChange(false) },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const dur = numOrNull(durationMin);
    if (dur === null || dur < 1) return setError('Indica una duración de al menos 1 minuto.');
    if (dur > 1440) return setError('La duración máxima es de 1440 minutos.');
    setError('');
    save.mutate({
      date,
      subjectId: subjectId || null,
      moduleId: moduleId || null,
      startTime: startTime || '',
      durationMin: Math.round(dur),
      topics: topics.trim() || null,
      notes: notes.trim() || null,
    });
  };

  const presets = [25, 45, 60, 90, 120];

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={session ? 'Editar sesión de estudio' : 'Registrar sesión de estudio'}
      description="Anota el tiempo real que dedicas a estudiar. Las horas por día y por asignatura se calculan con estas sesiones."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="study-session-form" loading={save.isPending}>
            {session ? 'Guardar cambios' : 'Guardar sesión'}
          </Button>
        </>
      }
    >
      <form id="study-session-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" required>
            <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Hora de inicio" hint="Opcional">
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </Field>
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
        </div>
        <Field label="Duración (minutos)" required error={error}>
          <div className="flex flex-wrap items-center gap-1.5">
            <Input type="number" min={1} max={1440} step={1} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className="h-9 w-28" />
            {presets.map((p) => (
              <button key={p} type="button" onClick={() => setDurationMin(String(p))} className={cn('rounded-md border px-2 py-1 text-[11px] transition-colors', durationMin === String(p) ? 'border-primary/50 bg-primary/15 text-primary' : 'border-line text-muted hover:text-fg')}>
                {p} min
              </button>
            ))}
          </div>
        </Field>
        <Field label="Temas estudiados" hint="Opcional">
          <Input value={topics} onChange={(e) => setTopics(e.target.value)} placeholder="Ej.: Tema 4 — contrastes de hipótesis" maxLength={500} />
        </Field>
        <Field label="Notas" hint="Opcional">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} placeholder="Qué tal fue, qué te costó más…" />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function StudySessionsPage() {
  const { today } = useApp();
  const [searchParams] = useSearchParams();
  const [newParam, clearNew] = useNewParam();
  const [periodDays, setPeriodDays] = useState(30);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const from = addDaysISO(today, -(periodDays - 1));

  const defaults = useMemo(
    () => ({ subjectId: searchParams.get('subjectId') ?? undefined, moduleId: searchParams.get('moduleId') ?? undefined }),
    [searchParams],
  );

  const sessionsQ = useApi<any>(`/api/study-sessions?from=${from}&to=${today}&limit=300`);
  const subjectsQ = useApi<any>('/api/subjects?limit=200');
  const modulesQ = useApi<any>('/api/study-modules?limit=200');

  const sessions: any[] = useMemo(() => sessionsQ.data?.items ?? [], [sessionsQ.data]);
  const subjects: any[] = subjectsQ.data?.items ?? [];
  const modules: any[] = modulesQ.data?.items ?? [];

  useEffect(() => {
    if (newParam) {
      setEditing(null);
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const remove = useApiMutation((id: string) => api.delete(`/api/study-sessions/${id}`), { invalidate: INVALIDATE.studies, successMessage: 'Sesión eliminada', onSuccess: () => setToDelete(null) });

  const visible = useMemo(() => {
    return [...sessions]
      .filter((s) => !subjectFilter || s.subjectId === subjectFilter)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.startTime ?? '').localeCompare(a.startTime ?? ''));
  }, [sessions, subjectFilter]);

  const totalMinutes = visible.reduce((a, s) => a + s.durationMin, 0);
  const todayMinutes = visible.filter((s) => s.date === today).reduce((a, s) => a + s.durationMin, 0);
  const avg = visible.length > 0 ? totalMinutes / visible.length : null;

  const daily = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of visible) map.set(s.date, (map.get(s.date) ?? 0) + s.durationMin);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, minutes]) => ({ label: formatDateShort(date), minutes }));
  }, [visible]);

  const bySubject = useMemo(() => {
    const map = new Map<string, { name: string; color?: string; minutes: number }>();
    for (const s of visible) {
      const key = s.subject?.name ?? 'Sin asignatura';
      const cur = map.get(key) ?? { name: key, color: s.subject?.color, minutes: 0 };
      cur.minutes += s.durationMin;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.minutes - a.minutes).map((v) => ({ name: v.name, value: v.minutes, color: v.color }));
  }, [visible]);

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Sesiones de estudio"
        description="Registra cada sesión de estudio con su duración, asignatura, módulo y temas. Es la base de las horas estudiadas y su distribución."
        icon={<Timer />}
        actions={
          <>
            <Select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} className="w-[150px]" aria-label="Período">
              <option value="7">Últimos 7 días</option>
              <option value="30">Últimos 30 días</option>
              <option value="90">Últimos 90 días</option>
              <option value="365">Último año</option>
            </Select>
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus /> Registrar sesión
            </Button>
          </>
        }
      />

      {sessionsQ.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : sessionsQ.isError ? (
        <ErrorState message={(sessionsQ.error as any)?.message || 'Error al cargar las sesiones'} onRetry={() => sessionsQ.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Tiempo estudiado" value={hm(totalMinutes)} hint={`${formatISODate(from)} – ${formatISODate(today)}`} icon={<Clock />} color="#38BDF8" />
            <Stat label="Sesiones" value={visible.length} hint="en el período y filtro actual" icon={<Timer />} color="#16B8A6" />
            <Stat label="Duración media" value={avg === null ? '—' : hm(avg)} hint="por sesión" icon={<Timer />} color="#F2A65A" />
            <Stat label="Hoy" value={hm(todayMinutes)} hint={todayMinutes > 0 ? 'buen trabajo' : 'aún sin sesiones hoy'} icon={<Clock />} color="#34C98A" />
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-8">
              <ChartCard title="Minutos por día" description={`Solo días con sesiones · ${formatISODate(from)} – ${formatISODate(today)}`} icon={Clock} iconColor="#38BDF8" empty={daily.length === 0} emptyText="Sin sesiones en este período" emptyDescription="Registra una sesión o amplía el período.">
                <BarSeries data={daily} xKey="label" height={230} series={[{ key: 'minutes', label: 'Minutos', color: '#38BDF8' }]} valueFormatter={(v) => hm(Number(v))} showLegend={false} />
              </ChartCard>
            </div>
            <div className="col-span-12 lg:col-span-4">
              <ChartCard title="Tiempo por asignatura" description="En el período seleccionado" icon={Clock} iconColor="#16B8A6" empty={bySubject.length === 0} emptyText="Sin datos por asignatura">
                <DonutChart data={bySubject} height={180} centerLabel="total" centerValue={hm(totalMinutes)} valueFormatter={(v) => hm(v)} />
              </ChartCard>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-semibold text-fg">Historial de sesiones</h3>
            <Select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="h-9 w-full text-xs sm:w-[220px]" aria-label="Filtrar por asignatura">
              <option value="">Todas las asignaturas</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          {visible.length === 0 ? (
            <EmptyState icon={<Timer />} title="Sin sesiones en este período" description="Registra una sesión de estudio para empezar a medir tu tiempo y ver tu evolución diaria." action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> Registrar sesión</Button>} />
          ) : (
            <TableWrap>
              <THead>
                <TR className="hover:bg-transparent">
                  <TH>Fecha</TH>
                  <TH>Asignatura / módulo</TH>
                  <TH>Temas</TH>
                  <TH>Duración</TH>
                  <TH>Notas</TH>
                  <TH className="text-right">Acciones</TH>
                </TR>
              </THead>
              <TBody>
                {visible.map((s) => (
                  <TR key={s.id}>
                    <TD className="whitespace-nowrap font-medium tabular-nums">
                      {formatISODate(s.date)}
                      {s.startTime && <span className="ml-1 text-[11px] font-normal text-muted">{s.startTime}</span>}
                    </TD>
                    <TD>
                      <p className="text-[13px]">{s.subject?.name ?? '—'}</p>
                      {s.module?.name && <p className="text-[11px] text-muted">{s.module.name}</p>}
                    </TD>
                    <TD className="max-w-[240px] truncate text-xs text-muted" title={s.topics ?? ''}>{s.topics || '—'}</TD>
                    <TD className="whitespace-nowrap">
                      <span className="rounded-md bg-info/15 px-2 py-0.5 text-xs font-medium tabular-nums text-info">{hm(s.durationMin)}</span>
                    </TD>
                    <TD className="max-w-[200px] truncate text-xs text-muted" title={s.notes ?? ''}>{s.notes || '—'}</TD>
                    <TD>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => { setEditing(s); setFormOpen(true); }}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon-sm" title="Eliminar" className="hover:text-danger" onClick={() => setToDelete(s)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </TableWrap>
          )}
          <p className="text-[11px] text-muted">Solo se muestran las sesiones del período seleccionado. Cambia el período arriba para consultar sesiones anteriores. Lista ordenada por fecha descendente.</p>
        </>
      )}

      <SessionDialog open={formOpen} onOpenChange={setFormOpen} session={editing} subjects={subjects} modules={modules} defaults={defaults} today={today} />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar esta sesión de estudio?"
        description={toDelete ? `Se eliminará la sesión del ${formatISODate(toDelete.date)} (${hm(toDelete.durationMin)}). Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
      <span className="sr-only">{labelOf({}, '')}</span>
    </div>
  );
}
