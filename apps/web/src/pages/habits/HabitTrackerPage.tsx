import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, CircleSlash, Grid3x3, Plus, Target, Trash2 } from 'lucide-react';
import {
  addDaysISO,
  endOfWeekISO,
  isScheduledOn,
  monthRange,
  parseDays,
  startOfWeekISO,
  WEEKDAY_LABELS,
  HABIT_GOAL_TYPE_LABELS,
  HABIT_FREQUENCY_LABELS,
  labelOf,
  type HabitConfig,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApi, useApiMutation, useNewParam } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, formatDateLong, formatISODate, numOrNull } from '@/lib/utils';
import type { Habit } from '@/lib/types';
import { PageHeader } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { Select, Field, Input, Textarea } from '@/components/ui/form';
import { DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { HabitIcon } from '@/components/shared/HabitIcon';
import { HabitFormDialog } from '@/components/habits/HabitFormDialog';

interface TrackerEntry {
  id: string;
  habitId: string;
  date: string;
  value: number | null;
  completed: boolean;
  note: string | null;
}

interface TrackerData {
  from: string;
  to: string;
  today: string;
  habits: Habit[];
  entries: TrackerEntry[];
}

function cfgOf(h: Habit): HabitConfig {
  return { frequency: h.frequency, daysOfWeek: h.daysOfWeek, perWeek: h.perWeek, startDate: h.startDate, goalType: h.goalType, targetValue: h.targetValue, minValue: h.minValue, maxValue: h.maxValue };
}

function goalText(h: Habit): string {
  if (h.goalType === 'binary') return 'Sí / No';
  const unit = h.unit ? ` ${h.unit}` : '';
  const parts: string[] = [];
  if (h.minValue !== null) parts.push(`mín. ${h.minValue}${unit}`);
  else if (h.targetValue !== null) parts.push(`objetivo ${h.targetValue}${unit}`);
  if (h.maxValue !== null) parts.push(`máx. ${h.maxValue}${unit}`);
  return parts.join(' · ') || labelOf(HABIT_GOAL_TYPE_LABELS, h.goalType);
}

function ValueDialog({
  open,
  onClose,
  habit,
  date,
  entry,
}: {
  open: boolean;
  onClose: () => void;
  habit: Habit | null;
  date: string;
  entry: TrackerEntry | null;
}) {
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    setValue(entry?.value !== null && entry?.value !== undefined ? String(entry.value) : '');
    setNote(entry?.note ?? '');
  }, [entry, open]);

  const save = useApiMutation((payload: any) => api.put(`/api/habits/${habit?.id}/entries`, payload), { invalidate: INVALIDATE.habits, successMessage: 'Registro guardado', onSuccess: onClose });
  const remove = useApiMutation(() => api.delete(`/api/habits/${habit?.id}/entries/${date}`), { invalidate: INVALIDATE.habits, successMessage: 'Registro eliminado', onSuccess: onClose });
  if (!habit) return null;
  const unit = habit.unit ? ` (${habit.unit})` : '';
  return (
    <DialogContent
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`${habit.name} · ${formatISODate(date)}`}
      description={`${labelOf(HABIT_FREQUENCY_LABELS, habit.frequency)} · ${goalText(habit)}`}
      size="sm"
      footer={
        <>
          {entry && (
            <Button variant="danger" size="sm" onClick={() => remove.mutate(undefined as never)} loading={remove.isPending} className="mr-auto">
              <Trash2 /> Borrar registro
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              const v = numOrNull(value);
              if (v === null || v < 0) return;
              save.mutate({ date, value: v, note: note.trim() || null });
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={`Valor${unit}`} hint={goalText(habit)}>
          <Input type="number" step="any" min={0} value={value} onChange={(e) => setValue(e.target.value)} autoFocus placeholder="0" />
        </Field>
        <Field label="Nota" hint="Opcional">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="¿Cómo fue?" />
        </Field>
        <p className="text-[11px] leading-relaxed text-muted">Se marcará como completado si el valor cumple el objetivo del hábito.</p>
      </div>
    </DialogContent>
  );
}

export default function HabitTrackerPage() {
  const { today, weekStartsOn } = useApp();
  const [newParam, clearNew] = useNewParam();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [anchor, setAnchor] = useState(today);
  const [status, setStatus] = useState('active');
  const [formOpen, setFormOpen] = useState(false);
  const [dialog, setDialog] = useState<{ habit: Habit; date: string } | null>(null);

  useEffect(() => {
    if (newParam) {
      setFormOpen(true);
      clearNew();
    }
  }, [newParam, clearNew]);

  const range = useMemo(() => {
    if (view === 'week') {
      const from = startOfWeekISO(anchor, weekStartsOn);
      return { from, to: endOfWeekISO(anchor, weekStartsOn) };
    }
    return monthRange(anchor.slice(0, 7));
  }, [view, anchor, weekStartsOn]);

  const days = useMemo(() => {
    const out: string[] = [];
    let cur = range.from;
    let guard = 0;
    while (cur <= range.to && guard < 40) {
      out.push(cur);
      cur = addDaysISO(cur, 1);
      guard += 1;
    }
    return out;
  }, [range]);

  const { data, isLoading, isError, error, refetch } = useApi<TrackerData>(`/api/habits/tracker?from=${range.from}&to=${range.to}&status=${status}`);

  const entryMap = useMemo(() => {
    const map = new Map<string, TrackerEntry>();
    for (const e of data?.entries ?? []) map.set(`${e.habitId}|${e.date}`, e);
    return map;
  }, [data]);

  const toggleBinary = useApiMutation(
    (vars: { habit: Habit; date: string; completed: boolean }) => api.put(`/api/habits/${vars.habit.id}/entries`, { date: vars.date, completed: vars.completed }),
    { invalidate: INVALIDATE.habits },
  );

  const move = (dir: -1 | 1) => {
    if (view === 'week') setAnchor(addDaysISO(anchor, dir * 7));
    else {
      const [y, m] = anchor.split('-').map(Number);
      const d = new Date(Date.UTC(y, m - 1 + dir, 1));
      setAnchor(d.toISOString().slice(0, 10));
    }
  };

  const rangeLabel = view === 'week' ? `${formatISODate(range.from)} – ${formatISODate(range.to)}` : capitalize(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${range.from}T00:00:00Z`)));

  const habits = data?.habits ?? [];

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Habit tracker"
        description="Tabla interactiva: filas para tus hábitos y columnas para cada día. Haz clic en una celda para registrar el valor."
        icon={<Grid3x3 />}
        actions={
          <>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-[140px]" aria-label="Estado de hábitos">
              <option value="active">Activos</option>
              <option value="all">Todos</option>
            </Select>
            <Button
              onClick={() => setFormOpen(true)}
            >
              <Plus /> Nuevo hábito
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 bg-card px-4 py-3 shadow-soft">
        <div className="flex items-center gap-1.5">
          <Button variant="secondary" size="icon-sm" onClick={() => move(-1)} aria-label="Período anterior">
            <ChevronLeft />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAnchor(today)}>
            Hoy
          </Button>
          <Button variant="secondary" size="icon-sm" onClick={() => move(1)} aria-label="Período siguiente">
            <ChevronRight />
          </Button>
          <span className="ml-2 text-sm font-medium capitalize text-fg">{rangeLabel}</span>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-line/60 bg-bg/40 p-0.5">
          {(['week', 'month'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn('rounded-md px-3 py-1.5 text-xs font-medium transition-colors', view === v ? 'bg-elevated text-fg shadow-sm' : 'text-muted hover:text-fg')}
            >
              {v === 'week' ? 'Semana' : 'Mes'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : isError || !data ? (
        <ErrorState message={(error as any)?.message || 'Error al cargar el tracker'} onRetry={() => refetch()} />
      ) : habits.length === 0 ? (
        <EmptyState
          icon={<Target />}
          title="No hay hábitos que mostrar"
          description={status === 'active' ? 'Crea un hábito para empezar a registrar tu progreso diario.' : 'No tienes hábitos en este estado.'}
          action={
            <Button onClick={() => setFormOpen(true)}>
              <Plus /> Crear hábito
            </Button>
          }
        />
      ) : (
        <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line/70 bg-elevated/30">
                  <th className="sticky left-0 z-20 min-w-[230px] border-r border-line/60 bg-card px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Hábito
                  </th>
                  {days.map((d) => {
                    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
                    const isToday = d === today;
                    return (
                      <th key={d} className={cn('min-w-[58px] px-1 py-2 text-center', isToday && 'bg-primary/10')}>
                        <span className={cn('block text-[10px] font-medium uppercase', isToday ? 'text-primary' : 'text-muted')}>{WEEKDAY_LABELS[dow]}</span>
                        <span className={cn('mt-0.5 inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums', isToday ? 'bg-primary text-primary-fg' : 'text-fg')}>
                          {Number(d.slice(8, 10))}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {habits.map((h) => {
                  const cfg = cfgOf(h);
                  return (
                    <tr key={h.id} className="group">
                      <td className="sticky left-0 z-10 border-r border-line/60 bg-card px-4 py-2.5 group-hover:bg-[color-mix(in_srgb,var(--c-elevated)_35%,var(--c-card))]">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${h.color} 18%, transparent)`, color: h.color }}>
                            <HabitIcon name={h.icon} className="size-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-fg">{h.name}</p>
                            <p className="truncate text-[10px] text-muted">
                              {labelOf(HABIT_FREQUENCY_LABELS, h.frequency)} · {goalText(h)}
                              {h.status !== 'active' ? ` · ${h.status === 'paused' ? 'En pausa' : 'Archivado'}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      {days.map((d) => {
                        const scheduled = isScheduledOn(cfg, d);
                        const future = d > today;
                        const entry = entryMap.get(`${h.id}|${d}`);
                        const completed = Boolean(entry?.completed);
                        const todayCol = d === today;
                        const disabled = !scheduled || future;
                        const label = `${h.name} · ${formatISODate(d)}${entry?.value !== null && entry?.value !== undefined ? ` · ${entry.value}${h.unit ? ` ${h.unit}` : ''}` : ''}`;
                        return (
                          <td key={d} className={cn('px-1 py-1.5 text-center', todayCol && 'bg-primary/[0.06]')}>
                            <button
                              type="button"
                              disabled={disabled}
                              title={disabled ? (future ? 'Día futuro' : 'No programado') : label}
                              aria-label={label}
                              onClick={() => {
                                if (disabled) return;
                                if (h.goalType === 'binary') {
                                  toggleBinary.mutate({ habit: h, date: d, completed: !completed });
                                } else {
                                  setDialog({ habit: h, date: d });
                                }
                              }}
                              className={cn(
                                'mx-auto flex h-10 min-w-[48px] flex-col items-center justify-center rounded-xl border text-[11px] transition-all',
                                disabled
                                  ? 'cursor-default border-transparent'
                                  : completed
                                    ? 'border-transparent font-semibold shadow-sm hover:brightness-110'
                                    : 'border-line/70 bg-bg/30 text-muted hover:border-primary/50 hover:bg-elevated hover:text-fg',
                              )}
                              style={completed && !disabled ? { backgroundColor: h.color, color: '#07120f' } : undefined}
                            >
                              {!scheduled ? (
                                <span className="size-1 rounded-full bg-line" />
                              ) : future ? (
                                <span className="size-1 rounded-full bg-line/40" />
                              ) : h.goalType === 'binary' ? (
                                completed ? (
                                  <Check className="size-4" strokeWidth={3} />
                                ) : (
                                  <span className="size-4 rounded-full border-2 border-current opacity-60" />
                                )
                              ) : entry && (entry.value !== null || completed) ? (
                                <>
                                  <span className="flex items-center justify-center leading-none tabular-nums">{entry.value ?? (completed ? <Check className="size-3.5" strokeWidth={3} /> : '—')}</span>
                                  <span className="mt-0.5 max-w-[46px] truncate text-[9px] font-normal opacity-80">{h.unit ?? ''}</span>
                                </>
                              ) : (
                                <span className="opacity-50">·</span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/60 px-4 py-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="flex size-4 items-center justify-center rounded-full bg-primary text-primary-fg"><Check className="size-3" /></span> Completado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-4 rounded-full border-2 border-line" /> Programado sin completar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-line" /> No programado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CircleSlash className="size-3.5" /> Día futuro
            </span>
            <span className="ml-auto hidden sm:inline">
              {formatDateLong(range.from)} → {formatDateLong(range.to)}
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          ¿Quieres ver tus estadísticas y rachas? <Link to="/habitos" className="font-medium text-primary hover:underline">Ir al resumen de hábitos</Link>
        </span>
        <span>Haz clic en un día pasado o de hoy para registrar o corregir un valor.</span>
      </div>

      <HabitFormDialog open={formOpen} onOpenChange={setFormOpen} habit={null} />
      <ValueDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        habit={dialog?.habit ?? null}
        date={dialog?.date ?? today}
        entry={dialog ? entryMap.get(`${dialog.habit.id}|${dialog.date}`) ?? null : null}
      />
      {parseDays('') && null}
      <span className="sr-only">{parseDays('1,2')}</span>
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
