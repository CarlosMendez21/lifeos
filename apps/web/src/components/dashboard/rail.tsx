import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight, ListTodo, Pin, Plus, StickyNote, Trash2 } from 'lucide-react';
import { WEEKDAY_LABELS, addMonthsToKey, monthRange, startOfWeekISO, addDaysISO, rangeDays, utcToZoned } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useInvalidate } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, dueLabel, formatDateShort, formatDateTimeLocal, formatISODate, relativeDayLabel } from '@/lib/utils';
import type { CalendarItem, CalendarResponse, DashboardData, NotificationItem, QuickNote } from '@/lib/types';
import { CALENDAR_TYPE_COLOR, notificationMeta } from '@/lib/ui-maps';
import { SectionCard } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox, Input } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/misc';

// ───────────── Tareas de hoy ─────────────

export function TodayTasksWidget({ data }: { data: DashboardData }) {
  const toggle = useApiMutation<any, DashboardData['todayTasks'][number]>(
    (task) => (task.kind === 'study' ? api.patch(`/api/study-tasks/${task.id}`, { status: 'done' }) : api.patch(`/api/project-tasks/${task.id}`, { status: 'done' })),
    {
      invalidate: ['/api/dashboard', '/api/study-tasks', '/api/project-tasks', '/api/projects', '/api/notifications', '/api/calendar'],
      successMessage: 'Tarea completada',
    },
  );

  return (
    <SectionCard
      title="Tareas de hoy"
      description={data.todayTasks.length > 0 ? `${data.todayTasks.length} ${data.todayTasks.length === 1 ? 'tarea pendiente' : 'tareas pendientes'}` : 'Al día'}
      icon={<ListTodo />}
      iconColor="#34C98A"
      action={
        <Button asChild variant="ghost" size="icon-sm" title="Nueva tarea de estudio">
          <Link to="/estudios/tareas?new=1">
            <Plus />
          </Link>
        </Button>
      }
    >
      {data.todayTasks.length === 0 ? (
        <EmptyState compact icon={<Check />} title="Nada pendiente para hoy" description="Cuando tengas tareas con vencimiento hoy o atrasadas, aparecerán aquí." />
      ) : (
        <ul className="space-y-1">
          {data.todayTasks.map((t) => {
            const overdue = t.dueDate < data.today;
            return (
              <li key={`${t.kind}-${t.id}`} className="group flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-elevated/60">
                <Checkbox checked={false} onCheckedChange={() => toggle.mutate(t)} aria-label={`Completar ${t.title}`} />
                <Link to={t.link} className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-fg">{t.title}</span>
                  <span className="block truncate text-[11px] text-muted">
                    {t.kind === 'study' ? 'Estudios' : 'Proyecto'} · {t.subtitle}
                  </span>
                </Link>
                <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium', overdue ? 'bg-danger/15 text-danger' : 'bg-secondary/15 text-secondary')}>
                  {overdue ? dueLabel(t.dueDate, data.today) : 'Hoy'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

// ───────────── Mini calendario ─────────────

export function MiniCalendarWidget({ data }: { data: DashboardData }) {
  const { today, weekStartsOn, settings } = useApp();
  const navigate = useNavigate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const range = monthRange(month);
  const { data: cal } = useApi<CalendarResponse>(`/api/calendar?from=${range.from}&to=${range.to}`);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    for (const item of cal?.items ?? []) {
      const date = item.allDay ? item.start.slice(0, 10) : utcToZoned(item.start, settings.timezone).date;
      const list = map.get(date) ?? [];
      list.push(item);
      map.set(date, list);
    }
    return map;
  }, [cal, settings.timezone]);

  const gridStart = startOfWeekISO(range.from, weekStartsOn);
  const cells = rangeDays(gridStart, addDaysISO(gridStart, 41));
  const monthLabel = (() => {
    try {
      const [y, m] = month.split('-').map(Number);
      const s = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
      return s.charAt(0).toUpperCase() + s.slice(1);
    } catch {
      return month;
    }
  })();
  const headerDays = Array.from({ length: 7 }, (_, i) => WEEKDAY_LABELS[(weekStartsOn + i) % 7]);

  return (
    <SectionCard
      title="Calendario"
      icon={<CalendarDays />}
      iconColor="#A78BFA"
      to="/calendario"
      toLabel="Abrir"
      contentClassName="pt-1"
    >
      <div className="mb-2 flex items-center justify-between">
        <Button variant="ghost" size="icon-sm" onClick={() => setMonth(addMonthsToKey(month, -1))} aria-label="Mes anterior">
          <ChevronLeft />
        </Button>
        <span className="text-sm font-medium text-fg">{monthLabel}</span>
        <Button variant="ghost" size="icon-sm" onClick={() => setMonth(addMonthsToKey(month, 1))} aria-label="Mes siguiente">
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {headerDays.map((d) => (
          <span key={d} className="pb-1 text-[10px] font-medium text-muted">
            {d}
          </span>
        ))}
        {cells.map((date) => {
          const inMonth = date.slice(0, 7) === month;
          const isToday = date === today;
          const events = eventsByDate.get(date) ?? [];
          const colors = [...new Set(events.map((e) => CALENDAR_TYPE_COLOR[e.type] ?? '#16B8A6'))].slice(0, 3);
          return (
            <button
              key={date}
              type="button"
              onClick={() => navigate(`/calendario?date=${date}`)}
              title={events.length > 0 ? `${events.length} ${events.length === 1 ? 'elemento' : 'elementos'}: ${events.slice(0, 4).map((e) => e.title).join(' · ')}` : formatISODate(date)}
              className={cn(
                'relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors',
                isToday ? 'bg-primary font-semibold text-primary-fg' : inMonth ? 'text-fg hover:bg-elevated' : 'text-muted/40 hover:bg-elevated/50',
              )}
            >
              <span className="leading-none">{Number(date.slice(8, 10))}</span>
              <span className="mt-1 flex h-1 items-center justify-center gap-0.5">
                {colors.map((c) => (
                  <span key={c} className="size-1 rounded-full" style={{ backgroundColor: isToday ? 'rgb(var(--c-primary-fg))' : c }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-[10px] text-muted">Hoy: {formatDateShort(today)} · {cal?.items.length ?? 0} elementos este mes</p>
    </SectionCard>
  );
}

// ───────────── Alertas ─────────────

export function AlertsWidget({ data }: { data: DashboardData }) {
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const markRead = useApiMutation<any, NotificationItem>((n) => api.patch(`/api/notifications/${n.id}`, { read: true }), {
    invalidate: ['/api/notifications', '/api/dashboard'],
  });

  const alerts = data.alerts;
  return (
    <SectionCard title="Alertas y recordatorios" icon={<Bell />} iconColor="#F2A65A" to="/notificaciones" toLabel="Ver todas">
      {alerts.length === 0 ? (
        <EmptyState compact icon={<Bell />} title="Sin alertas pendientes" description="Generamos avisos de exámenes, tareas, proyectos, hábitos y presupuestos." />
      ) : (
        <ul className="space-y-1.5">
          {alerts.slice(0, 5).map((n) => {
            const meta = notificationMeta(n.type);
            const Icon = meta.icon;
            const when = n.dueAt ? (/^\d{4}-\d{2}-\d{2}$/.test(n.dueAt) ? relativeDayLabel(n.dueAt, data.today) : formatDateTimeLocal(n.dueAt, data.settings.timezone)) : '';
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    markRead.mutate({ ...n, createdAt: n.createdAt } as any);
                    if (n.link) navigate(n.link);
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-elevated/70"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-fg">{n.title}</span>
                    <span className="block truncate text-[11px] text-muted">{n.body}</span>
                    {when && <span className="mt-0.5 block text-[10px] text-muted/80">{when}</span>}
                  </span>
                  {n.priority === 'high' && <span className="mt-1 size-2 shrink-0 rounded-full bg-danger" title="Prioridad alta" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

// ───────────── Notas rápidas ─────────────

export function QuickNotesWidget({ data }: { data: DashboardData }) {
  const [text, setText] = useState('');
  const [toDelete, setToDelete] = useState<QuickNote | null>(null);
  const create = useApiMutation((payload: { text: string }) => api.post('/api/notes', payload), { invalidate: INVALIDATE.notes, successMessage: 'Nota guardada', onSuccess: () => setText('') });
  const update = useApiMutation((vars: { id: string; pinned: boolean }) => api.patch(`/api/notes/${vars.id}`, { pinned: vars.pinned }), { invalidate: INVALIDATE.notes });
  const remove = useApiMutation((id: string) => api.delete(`/api/notes/${id}`), { invalidate: INVALIDATE.notes, successMessage: 'Nota eliminada', onSuccess: () => setToDelete(null) });

  const notes = data.notes ?? [];
  return (
    <SectionCard title="Notas rápidas" icon={<StickyNote />} iconColor="#F5B942" contentClassName="pt-1">
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const value = text.trim();
          if (!value) return;
          create.mutate({ text: value });
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe una nota rápida…" maxLength={2000} aria-label="Nueva nota rápida" />
        <Button type="submit" size="icon" loading={create.isPending} aria-label="Añadir nota" title="Añadir nota">
          <Plus />
        </Button>
      </form>
      {notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line/60 px-3 py-4 text-center text-xs text-muted">Sin notas. Apunta aquí ideas, recordatorios o temario pendiente.</p>
      ) : (
        <ul className="scrollbar-thin max-h-[230px] space-y-1 overflow-y-auto pr-0.5">
          {notes.map((n) => (
            <li key={n.id} className="group flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-elevated/60">
              <span className={cn('mt-[7px] size-1.5 shrink-0 rounded-full', n.pinned ? 'bg-secondary' : 'bg-primary')} />
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[13px] leading-snug text-fg">{n.text}</span>
              <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                <button type="button" onClick={() => update.mutate({ id: n.id, pinned: !n.pinned })} className={cn('rounded-md p-1 hover:bg-elevated', n.pinned ? 'text-secondary' : 'text-muted hover:text-fg')} title={n.pinned ? 'Desfijar' : 'Fijar arriba'}>
                  <Pin className="size-3.5" />
                </button>
                <button type="button" onClick={() => setToDelete(n)} className="rounded-md p-1 text-muted hover:bg-elevated hover:text-danger" title="Eliminar nota">
                  <Trash2 className="size-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar esta nota?"
        description={toDelete ? `«${toDelete.text.slice(0, 120)}${toDelete.text.length > 120 ? '…' : ''}» se eliminará de forma permanente.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        loading={remove.isPending}
      />
    </SectionCard>
  );
}
