import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, CalendarClock, CheckCircle2, ChevronRight, Clock, GraduationCap, ListChecks, Plus, TrendingUp } from 'lucide-react';
import { addDaysISO } from '@lifeos/shared';
import { useApi } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatDateShort, formatISODate, hm, pctLabel, relativeDayLabel } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { EmptyState, ErrorState, PageHeader, Progress, Skeleton, Stat } from '@/components/ui/misc';
import { BarSeries, ChartCard, DonutChart, LineTrend } from '@/components/charts';

function topicProgress(m: any): number | null {
  const topics: any[] = m.topics ?? [];
  if (topics.length > 0) return Math.round((topics.filter((t) => t.completed).length / topics.length) * 100);
  if (m.status === 'completed') return 100;
  return null;
}

const PRIORITY_COLOR: Record<string, string> = { high: '#EF6B73', medium: '#F5B942', low: '#94A6B2' };

export default function StudiesDashboard() {
  const { today } = useApp();
  const [periodDays, setPeriodDays] = useState(30);
  const from = addDaysISO(today, -(periodDays - 1));

  const modulesQ = useApi<any>('/api/study-modules?limit=200');
  const sessionsQ = useApi<any>(`/api/study-sessions?from=${from}&to=${today}&limit=300`);
  const tasksQ = useApi<any>('/api/study-tasks?limit=300');
  const examsQ = useApi<any>('/api/exams?limit=300');
  const gradesQ = useApi<any>('/api/grades?limit=5');

  const modules: any[] = modulesQ.data?.items ?? [];
  const sessions: any[] = sessionsQ.data?.items ?? [];
  const tasks: any[] = tasksQ.data?.items ?? [];
  const exams: any[] = examsQ.data?.items ?? [];
  const grades: any[] = gradesQ.data?.items ?? [];

  const activeModules = useMemo(() => modules.filter((m) => m.status === 'active'), [modules]);
  const academicProgress = useMemo(() => {
    const tracked = modules.filter((m) => m.status !== 'archived' && topicProgress(m) !== null);
    if (tracked.length === 0) return null;
    return tracked.reduce((a, m) => a + (topicProgress(m) ?? 0), 0) / tracked.length;
  }, [modules]);

  const studiedToday = useMemo(() => sessions.filter((s) => s.date === today).reduce((a, s) => a + s.durationMin, 0), [sessions, today]);
  const periodMinutes = useMemo(() => sessions.reduce((a, s) => a + s.durationMin, 0), [sessions]);

  const daily = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) map.set(s.date, (map.get(s.date) ?? 0) + s.durationMin);
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, minutes]) => ({ label: formatDateShort(date), minutes }));
  }, [sessions]);

  const bySubject = useMemo(() => {
    const map = new Map<string, { name: string; color?: string; minutes: number }>();
    for (const s of sessions) {
      const key = s.subject?.name ?? 'Sin asignatura';
      const cur = map.get(key) ?? { name: key, color: s.subject?.color, minutes: 0 };
      cur.minutes += s.durationMin;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.minutes - a.minutes).map((v) => ({ name: v.name, value: v.minutes, color: v.color }));
  }, [sessions]);

  const pendingTasks = useMemo(() => tasks.filter((t) => t.status !== 'done').sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')), [tasks]);
  const overdue = pendingTasks.filter((t) => t.dueDate && t.dueDate < today).length;
  const upcomingExams = useMemo(() => exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [exams, today]);
  const nextExam = upcomingExams[0] ?? null;

  const gradeSeries = useMemo(
    () =>
      [...grades]
        .reverse()
        .map((g) => ({ label: formatDateShort(g.date), note: Math.round((g.score / g.maxScore) * 100) / 10, name: g.name })),
    [grades],
  );

  const anyLoading = modulesQ.isLoading || sessionsQ.isLoading || tasksQ.isLoading || examsQ.isLoading || gradesQ.isLoading;
  const anyError = modulesQ.error || sessionsQ.error || tasksQ.error || examsQ.error || gradesQ.error;
  if (anyLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-7" />
          <Skeleton className="col-span-12 h-72 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }
  if (anyError) {
    return (
      <ErrorState
        message={(anyError as any)?.message || 'Error al cargar el módulo de estudios'}
        onRetry={() => {
          modulesQ.refetch();
          sessionsQ.refetch();
          tasksQ.refetch();
          examsQ.refetch();
          gradesQ.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Estudios y conocimientos"
        description="Tu sistema académico personal: cursos, asignaturas, módulos, temario, tareas, exámenes, sesiones de estudio y calificaciones."
        icon={<GraduationCap />}
        actions={
          <>
            <Select value={String(periodDays)} onChange={(e) => setPeriodDays(Number(e.target.value))} className="w-[150px]" aria-label="Período de estudio">
              <option value="7">Últimos 7 días</option>
              <option value="30">Últimos 30 días</option>
              <option value="90">Últimos 90 días</option>
            </Select>
            <Button asChild>
              <Link to="/estudios/sesiones?new=1">
                <Plus /> Registrar sesión
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Módulos activos" value={activeModules.length} hint={`${modules.length} módulos en total`} icon={<BookOpen />} color="#16B8A6" />
        <Stat label="Estudiado hoy" value={hm(studiedToday)} hint={`${hm(periodMinutes)} en el período`} icon={<Clock />} color="#38BDF8" />
        <Stat label="Tareas pendientes" value={pendingTasks.length} hint={overdue > 0 ? `${overdue} vencidas` : 'ninguna vencida'} icon={<ListChecks />} color={overdue > 0 ? '#EF6B73' : '#34C98A'} />
        <Stat label="Próximo examen" value={nextExam ? formatISODate(nextExam.date) : '—'} hint={nextExam ? `${nextExam.name} · ${relativeDayLabel(nextExam.date, today)}` : 'sin exámenes próximos'} icon={<CalendarClock />} color="#F2A65A" />
        <Stat label="Progreso académico" value={academicProgress === null ? '—' : pctLabel(academicProgress)} hint="media de progreso de módulos con temario" icon={<TrendingUp />} color="#A78BFA" className="col-span-2 xl:col-span-1" />
      </div>

      {modules.length === 0 && tasks.length === 0 && exams.length === 0 && sessions.length === 0 ? (
        <EmptyState
          icon={<GraduationCap />}
          title="Empieza a organizar tus estudios"
          description="Crea un curso y una asignatura, añade módulos con su temario y registra sesiones de estudio y exámenes. Aquí verás tu progreso, horas estudiadas y próximos exámenes."
          action={
            <Button asChild>
              <Link to="/estudios/cursos">
                <Plus /> Crear curso y asignaturas
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-7">
            <ChartCard title="Horas estudiadas por día" description={`Minutos registrados en sesiones de estudio · ${formatISODate(from)} – ${formatISODate(today)}`} icon={Clock} iconColor="#38BDF8" empty={daily.length === 0} emptyText="Sin sesiones de estudio en el período" emptyDescription="Registra una sesión de estudio o amplía el período.">
              <BarSeries data={daily} xKey="label" height={230} series={[{ key: 'minutes', label: 'Minutos estudiados', color: '#38BDF8' }]} valueFormatter={(v) => hm(Number(v))} showLegend={false} />
            </ChartCard>
          </div>
          <div className="col-span-12 lg:col-span-5">
            <ChartCard title="Tiempo por asignatura" description="Distribución del tiempo estudiado en el período" icon={BookOpen} iconColor="#16B8A6" empty={bySubject.length === 0} emptyText="Sin tiempo por asignatura">
              <DonutChart data={bySubject} height={180} centerLabel="estudiadas" centerValue={hm(periodMinutes)} valueFormatter={(v) => hm(v)} />
            </ChartCard>
          </div>

          <div className="col-span-12 lg:col-span-7">
            <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-fg">Progreso de módulos</h3>
                  <p className="text-xs text-muted">Porcentaje de temas completados (o 100 % si el módulo está completado)</p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/estudios/modulos">
                    Ver todos <ChevronRight />
                  </Link>
                </Button>
              </div>
              {modules.length === 0 ? (
                <div className="p-4">
                  <EmptyState compact icon={<BookOpen />} title="Sin módulos" description="Crea módulos dentro de tus asignaturas para seguir su progreso." action={<Button asChild size="sm"><Link to="/estudios/modulos?new=1">Nuevo módulo</Link></Button>} />
                </div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {modules.slice(0, 6).map((m) => {
                    const pct = topicProgress(m);
                    const topics: any[] = m.topics ?? [];
                    const done = topics.filter((t) => t.completed).length;
                    return (
                      <li key={m.id} className="px-5 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <Link to={`/estudios/modulos/${m.id}`} className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-fg hover:text-primary">{m.name}</p>
                            <p className="truncate text-[11px] text-muted">
                              {m.subject?.name ?? 'Sin asignatura'}
                              {topics.length > 0 ? ` · ${done}/${topics.length} temas` : m.status === 'completed' ? ' · completado' : ' · sin temario'}
                              {m.targetDate ? ` · objetivo ${formatISODate(m.targetDate)}` : ''}
                            </p>
                          </Link>
                          <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-fg">{pct === null ? '—' : `${pct} %`}</span>
                        </div>
                        <Progress value={pct} color={m.subject?.color ?? '#16B8A6'} className="mt-1.5" />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-5">
            <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-fg">Próximos exámenes</h3>
                  <p className="text-xs text-muted">Ordenados por fecha</p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/estudios/examenes">Gestionar</Link>
                </Button>
              </div>
              {upcomingExams.length === 0 ? (
                <div className="p-4">
                  <EmptyState compact icon={<CalendarClock />} title="Sin exámenes próximos" description="Añade tus exámenes para recibir avisos locales." action={<Button asChild size="sm" variant="secondary"><Link to="/estudios/examenes?new=1">Nuevo examen</Link></Button>} />
                </div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {upcomingExams.slice(0, 4).map((e) => (
                    <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary/15 text-secondary" style={{ backgroundColor: 'rgb(var(--c-secondary) / 0.14)' }}>
                        <span className="text-sm font-bold leading-none tabular-nums">{Number(e.date.slice(8, 10))}</span>
                        <span className="text-[9px] uppercase leading-tight">{formatDateShort(e.date).split(' ').slice(-1)[0]}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-fg">{e.name}</p>
                        <p className="truncate text-[11px] text-muted">
                          {e.subject?.name ?? 'Sin asignatura'} · {relativeDayLabel(e.date, today)}
                          {e.startTime ? ` · ${e.startTime}` : ''}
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
          </div>

          <div className="col-span-12 lg:col-span-6">
            <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
              <div className="flex items-center justify-between gap-2 border-b border-line/60 px-5 py-3.5">
                <div>
                  <h3 className="text-[15px] font-semibold text-fg">Tareas pendientes</h3>
                  <p className="text-xs text-muted">{pendingTasks.length} pendientes · {overdue} vencidas</p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to="/estudios/tareas">Ver todas</Link>
                </Button>
              </div>
              {pendingTasks.length === 0 ? (
                <div className="p-4">
                  <EmptyState compact icon={<CheckCircle2 />} title="Sin tareas pendientes" description="Todo al día. Crea una tarea cuando tengas trabajo por hacer." />
                </div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {pendingTasks.slice(0, 6).map((t) => (
                    <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_COLOR[t.priority] ?? '#94A6B2' }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-fg">{t.title}</p>
                        <p className="truncate text-[11px] text-muted">
                          {t.subject?.name ?? 'General'}
                          {t.dueDate ? ` · ${dueLabel(t.dueDate, today)} (${formatISODate(t.dueDate)})` : ' · sin fecha'}
                        </p>
                      </div>
                      <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10px]', t.status === 'in_progress' ? 'bg-info/15 text-info' : 'bg-elevated text-muted')}>{t.status === 'in_progress' ? 'En curso' : 'Pendiente'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="col-span-12 lg:col-span-6">
            <ChartCard
              title="Evolución de calificaciones"
              description="Últimas calificaciones en escala 0-10 (nota ÷ máxima × 10)"
              icon={Award}
              iconColor="#F2A65A"
              empty={gradeSeries.length === 0}
              emptyText="Sin calificaciones registradas"
              emptyDescription="Añade tus notas en Calificaciones para ver la evolución."
            >
              <LineTrend data={gradeSeries} xKey="label" height={190} yDomain={[0, 10]} series={[{ key: 'note', label: 'Nota (0-10)', color: '#F2A65A' }]} valueFormatter={(v) => `${v} / 10`} showLegend={false} />
              <ul className="mt-2 space-y-1 px-2 text-xs">
                {grades.slice(0, 3).map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted">
                      {g.name} <span className="text-[10px]">· {g.subject?.name ?? 'General'}</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-fg">
                      {g.score} / {g.maxScore}
                    </span>
                  </li>
                ))}
              </ul>
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
