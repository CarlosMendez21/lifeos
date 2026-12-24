import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import esLocale from '@fullcalendar/core/locales/es';
import type { DatesSetArg, EventClickArg, EventInput } from '@fullcalendar/core';
import { Bell, CalendarDays, Clock, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { addDaysISO, CALENDAR_EVENT_TYPES, CALENDAR_EVENT_TYPE_LABELS, labelOf, type CalendarEventInput } from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateTimeLocal, formatISODate, isoToLocalInput, localInputToISO } from '@/lib/utils';
import type { CalendarItem, CalendarResponse } from '@/lib/types';
import { CALENDAR_TYPE_COLOR, CALENDAR_TYPE_LABEL, EVENT_SOURCE_ICON } from '@/lib/ui-maps';
import { PageHeader, ErrorState, Skeleton } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { ConfirmDialog, DialogContent } from '@/components/ui/dialog';

const TYPE_ORDER = ['event', 'exam', 'task', 'deadline', 'study', 'reminder', 'personal', 'workout'];
const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Sin recordatorio' },
  { value: '0', label: 'A la hora del evento' },
  { value: '15', label: '15 minutos antes' },
  { value: '60', label: '1 hora antes' },
  { value: '180', label: '3 horas antes' },
  { value: '1440', label: '1 día antes' },
  { value: '2880', label: '2 días antes' },
  { value: '10080', label: '7 días antes' },
];

interface EventDialogState {
  open: boolean;
  item: CalendarItem | null;
  defaultDate: string;
  defaultAllDay: boolean;
}

function EventDialog({
  state,
  onClose,
  timezone,
}: {
  state: EventDialogState;
  onClose: () => void;
  timezone: string;
}) {
  const { item } = state;
  const isEdit = Boolean(item);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState('event');
  const [allDay, setAllDay] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [reminder, setReminder] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!state.open) return;
    setError('');
    if (item) {
      setTitle(item.title);
      setDescription(item.description ?? '');
      setType(item.type || 'event');
      setAllDay(item.allDay);
      if (item.allDay) {
        setStartDate(item.start.slice(0, 10));
        setEndDate(item.end ? item.end.slice(0, 10) : '');
        setStartTime('');
        setEndTime('');
      } else {
        const s = isoToLocalInput(item.start, timezone);
        const e = item.end ? isoToLocalInput(item.end, timezone) : '';
        setStartDate(s.slice(0, 10));
        setStartTime(s.slice(11, 16));
        setEndDate(e.slice(0, 10));
        setEndTime(e.slice(11, 16));
      }
      setLocation(item.location ?? '');
      setReminder(item.reminderMinutes !== null && item.reminderMinutes !== undefined ? String(item.reminderMinutes) : '');
    } else {
      setTitle('');
      setDescription('');
      setType('event');
      setAllDay(state.defaultAllDay);
      setStartDate(state.defaultDate);
      setStartTime('09:00');
      setEndDate('');
      setEndTime('');
      setLocation('');
      setReminder('');
    }
  }, [state.open, item, state.defaultDate, state.defaultAllDay, timezone]);

  const save = useApiMutation(
    (payload: any) => (isEdit ? api.patch(`/api/calendar/events/${item!.sourceId}`, payload) : api.post('/api/calendar/events', payload)),
    { invalidate: INVALIDATE.calendar, successMessage: isEdit ? 'Evento actualizado' : 'Evento creado', onSuccess: onClose },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('El título es obligatorio.');
    if (!startDate) return setError('Indica la fecha de inicio.');
    let startAt: string;
    let endAt: string | null = null;
    if (allDay) {
      startAt = startDate;
      if (endDate) {
        if (endDate < startDate) return setError('La fecha de fin no puede ser anterior al inicio.');
        endAt = endDate;
      }
    } else {
      if (!startTime) return setError('Indica la hora de inicio o marca «Todo el día».');
      startAt = localInputToISO(`${startDate}T${startTime}`, timezone);
      if (endDate || endTime) {
        if (!endDate) return setError('Indica la fecha de fin o déjala vacía.');
        if (!endTime) return setError('Indica la hora de fin o déjala vacía.');
        endAt = localInputToISO(`${endDate}T${endTime}`, timezone);
        if (endAt <= startAt) return setError('El fin debe ser posterior al inicio.');
      }
    }
    setError('');
    const payload: CalendarEventInput = {
      title: title.trim(),
      description: description.trim() || null,
      type: type as any,
      allDay,
      startAt,
      endAt,
      location: location.trim() || null,
      reminderMinutes: reminder === '' ? null : Number(reminder),
    };
    save.mutate(payload);
  };

  return (
    <DialogContent
      open={state.open}
      onOpenChange={(o) => !o && onClose()}
      title={isEdit ? 'Editar evento' : 'Nuevo evento'}
      description="Los eventos propios se crean aquí. Los exámenes, tareas, vencimientos y sesiones se muestran desde sus módulos sin duplicarse."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="event-form" loading={save.isPending}>
            {isEdit ? 'Guardar cambios' : 'Crear evento'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Título" required error={error} className="sm:col-span-2">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Reunión con cliente, revisión médica…" maxLength={120} autoFocus />
          </Field>
          <Field label="Tipo">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {CALENDAR_EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {CALENDAR_EVENT_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-elevated/30 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-fg">Todo el día</p>
            <p className="text-[11px] text-muted">Desactívalo para eventos con hora de inicio y fin (zona {timezone}).</p>
          </div>
          <Switch checked={allDay} onCheckedChange={setAllDay} aria-label="Todo el día" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={allDay ? 'Fecha de inicio' : 'Inicio'} required>
            <div className="flex gap-2">
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              {!allDay && <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-[120px]" aria-label="Hora de inicio" />}
            </div>
          </Field>
          <Field label={allDay ? 'Fecha de fin' : 'Fin'} hint="Opcional">
            <div className="flex gap-2">
              <Input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
              {!allDay && <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-[120px]" aria-label="Hora de fin" />}
            </div>
          </Field>
          <Field label="Lugar" hint="Opcional">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Dirección, sala, enlace…" maxLength={200} />
          </Field>
          <Field label="Recordatorio local" hint="Aviso dentro de LifeOS">
            <Select value={reminder} onChange={(e) => setReminder(e.target.value)}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Descripción" hint="Opcional">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} />
        </Field>
      </form>
    </DialogContent>
  );
}

export default function CalendarPage() {
  const { today, settings, weekStartsOn } = useApp();
  const timezone = settings.timezone || 'Europe/Madrid';
  const [newParam, clearNew] = useNewParam();
  const calendarRef = useRef<FullCalendar | null>(null);
  const [range, setRange] = useState({ from: addDaysISO(today, -45), to: addDaysISO(today, 120) });
  const [visibleTypes, setVisibleTypes] = useState<Record<string, boolean>>(() => Object.fromEntries(TYPE_ORDER.map((t) => [t, true])));
  const [dialog, setDialog] = useState<EventDialogState>({ open: false, item: null, defaultDate: today, defaultAllDay: true });
  const [detail, setDetail] = useState<CalendarItem | null>(null);
  const [toDelete, setToDelete] = useState<CalendarItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useApi<CalendarResponse>(`/api/calendar?from=${range.from}&to=${range.to}`, { refetchInterval: 120000 });

  useEffect(() => {
    if (newParam) {
      setDialog({ open: true, item: null, defaultDate: today, defaultAllDay: true });
      clearNew();
    }
  }, [newParam, clearNew, today]);

  const remove = useApiMutation((sourceId: string) => api.delete(`/api/calendar/events/${sourceId}`), {
    invalidate: INVALIDATE.calendar,
    successMessage: 'Evento eliminado',
    onSuccess: () => {
      setToDelete(null);
      setDetail(null);
    },
  });

  const items = useMemo(() => data?.items ?? [], [data]);
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of items) map[it.type] = (map[it.type] ?? 0) + 1;
    return map;
  }, [items]);

  const events = useMemo<EventInput[]>(
    () =>
      items
        .filter((it) => visibleTypes[it.type] !== false)
        .map((it) => {
          const color = it.color || CALENDAR_TYPE_COLOR[it.type] || '#16B8A6';
          let end: string | undefined;
          if (it.end) end = it.allDay ? addDaysISO(it.end.slice(0, 10), 1) : it.end;
          return {
            id: it.id,
            title: it.title,
            start: it.allDay ? it.start.slice(0, 10) : it.start,
            end,
            allDay: it.allDay,
            backgroundColor: color,
            borderColor: color,
            textColor: '#06151c',
            extendedProps: { item: it },
          };
        }),
    [items, visibleTypes],
  );

  const onDatesSet = (arg: DatesSetArg) => {
    const from = arg.startStr.slice(0, 10);
    const to = addDaysISO(arg.endStr.slice(0, 10), -1);
    setRange((prev) => (prev.from === from && prev.to === to ? prev : { from, to }));
  };

  const onEventClick = (arg: EventClickArg) => {
    const item = arg.event.extendedProps.item as CalendarItem | undefined;
    if (item) setDetail(item);
  };

  const openNew = (date?: string, allDay = true) => setDialog({ open: true, item: null, defaultDate: date ?? today, defaultAllDay: allDay });

  const detailColor = detail ? detail.color || CALENDAR_TYPE_COLOR[detail.type] || '#16B8A6' : '#16B8A6';

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Calendario"
        description="Vista centralizada de exámenes, tareas, vencimientos, sesiones de estudio y tus eventos personales, con colores por tipo."
        icon={<CalendarDays />}
        actions={
          <>
            <Button variant="secondary" asChild>
              <Link to="/estudios/examenes">Exámenes</Link>
            </Button>
            <Button onClick={() => openNew(today, true)}>
              <Plus /> Nuevo evento
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Filtrar por tipo</span>
        {TYPE_ORDER.map((t) => {
          const on = visibleTypes[t] !== false;
          const color = CALENDAR_TYPE_COLOR[t] ?? '#16B8A6';
          return (
            <button
              key={t}
              type="button"
              onClick={() => setVisibleTypes((prev) => ({ ...prev, [t]: !on }))}
              aria-pressed={on}
              className={cn('inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all', on ? 'border-line bg-elevated/60 text-fg' : 'border-transparent bg-transparent text-muted/60 line-through hover:text-muted')}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: on ? color : 'rgb(var(--c-muted) / 0.5)' }} />
              {CALENDAR_TYPE_LABEL[t] ?? t}
              <span className="tabular-nums text-muted">{counts[t] ?? 0}</span>
            </button>
          );
        })}
        <span className="ml-auto text-[11px] text-muted">Haz clic en un evento para ver detalles, editarlo o eliminarlo.</span>
      </div>

      {isError ? (
        <ErrorState message={(error as any)?.message || 'Error al cargar el calendario'} onRetry={() => refetch()} />
      ) : (
        <div className="relative rounded-2xl border border-line/70 bg-card p-2 shadow-soft sm:p-3">
          {isLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-card/70">
              <Skeleton className="h-10 w-40" />
            </div>
          )}
          <div className="lifeos-calendar">
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              locale={esLocale}
              firstDay={weekStartsOn}
              headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listMonth' }}
              buttonText={{ today: 'Hoy', month: 'Mes', week: 'Semana', day: 'Día', list: 'Agenda' }}
              height="auto"
              events={events}
              datesSet={onDatesSet}
              eventClick={onEventClick}
              dateClick={(arg) => openNew(arg.dateStr.slice(0, 10), arg.allDay)}
              selectable={false}
              editable={false}
              dayMaxEvents={3}
              nowIndicator
              eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
              eventDisplay="block"
              displayEventTime
              fixedWeekCount={false}
              showNonCurrentDates
              expandRows
              stickyHeaderDates={false}
              allDayText="Todo el día"
              moreLinkText={(n) => `+${n} más`}
              noEventsText="Sin eventos en este período"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
        {TYPE_ORDER.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: CALENDAR_TYPE_COLOR[t] ?? '#16B8A6' }} /> {CALENDAR_TYPE_LABEL[t] ?? t}
          </span>
        ))}
        <span className="ml-auto">Rango cargado: {formatISODate(range.from)} – {formatISODate(range.to)} · zona {timezone}</span>
      </div>

      {/* Detalle del evento o registro */}
      <DialogContent
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.title ?? ''}
        description={detail ? `${CALENDAR_TYPE_LABEL[detail.type] ?? detail.type} · ${detail.editable ? 'Evento propio' : 'Procedente de otro módulo'}` : ''}
        size="sm"
        footer={
          detail ? (
            <>
              {detail.editable ? (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    className="mr-auto"
                    onClick={() => {
                      if (!detail) return;
                      setToDelete(detail);
                    }}
                  >
                    <Trash2 /> Eliminar
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDialog({ open: true, item: detail, defaultDate: detail.start.slice(0, 10), defaultAllDay: detail.allDay });
                      setDetail(null);
                    }}
                  >
                    <Pencil /> Editar
                  </Button>
                </>
              ) : (
                <Button asChild variant="secondary" className="w-full">
                  <Link to={detail.link}>Abrir en su módulo</Link>
                </Button>
              )}
              <Button variant="ghost" onClick={() => setDetail(null)}>
                Cerrar
              </Button>
            </>
          ) : undefined
        }
      >
        {detail && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: `color-mix(in srgb, ${detailColor} 18%, transparent)`, color: detailColor }}>
                {CALENDAR_TYPE_LABEL[detail.type] ?? detail.type}
              </span>
              {detail.subtitle && <span className="truncate text-xs text-muted">{detail.subtitle}</span>}
            </div>
            <div className="space-y-1.5 text-xs text-muted">
              <p className="flex items-center gap-2">
                <Clock className="size-3.5 shrink-0" />
                {detail.allDay
                  ? `${formatISODate(detail.start.slice(0, 10))}${detail.end ? ` → ${formatISODate(addDaysISO(detail.end.slice(0, 10), -1))}` : ''} · todo el día`
                  : `${formatDateTimeLocal(detail.start, timezone)}${detail.end ? ` → ${formatDateTimeLocal(detail.end, timezone)}` : ''}`}
              </p>
              {detail.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="size-3.5 shrink-0" /> {detail.location}
                </p>
              )}
              {detail.reminderMinutes !== null && detail.reminderMinutes !== undefined && (
                <p className="flex items-center gap-2">
                  <Bell className="size-3.5 shrink-0" /> Recordatorio: {REMINDER_OPTIONS.find((o) => o.value === String(detail.reminderMinutes))?.label ?? `${detail.reminderMinutes} min antes`}
                </p>
              )}
            </div>
            {detail.description && <p className="whitespace-pre-wrap rounded-xl border border-line/60 bg-elevated/30 p-3 text-xs leading-relaxed text-fg">{detail.description}</p>}
            {!detail.editable && (
              <p className="flex items-start gap-2 rounded-xl border border-line/60 bg-elevated/30 p-3 text-[11px] leading-relaxed text-muted">
                <span className="mt-0.5 shrink-0">{(() => { const Icon = EVENT_SOURCE_ICON[detail.source] ?? CalendarDays; return <Icon className="size-4 text-primary" />; })()}</span>
                Este registro se gestiona en su módulo para evitar duplicidades. Ábrelo para editarlo o completarlo.
              </p>
            )}
          </div>
        )}
      </DialogContent>

      <EventDialog state={dialog} onClose={() => setDialog((prev) => ({ ...prev, open: false }))} timezone={timezone} />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="¿Eliminar este evento?"
        description={toDelete ? `Se eliminará «${toDelete.title}». Esta acción no se puede deshacer.` : ''}
        onConfirm={() => toDelete && remove.mutate(toDelete.sourceId)}
        loading={remove.isPending}
      />
    </div>
  );
}
