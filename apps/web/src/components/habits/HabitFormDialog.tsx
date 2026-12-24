import { useEffect } from 'react';
import {
  HABIT_CATEGORIES,
  HABIT_CATEGORY_LABELS,
  HABIT_FREQUENCIES,
  HABIT_FREQUENCY_LABELS,
  HABIT_GOAL_TYPES,
  HABIT_GOAL_TYPE_LABELS,
  HABIT_ICONS,
  HABIT_ICON_LABELS,
  HABIT_STATUSES,
  HABIT_STATUS_LABELS,
  WEEKDAY_LABELS,
  WEEK_ORDER,
  habitSchema,
  parseDays,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { numberOrNull, useZodForm } from '@/lib/forms';
import { INVALIDATE, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn } from '@/lib/utils';
import type { Habit } from '@/lib/types';
import { DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ColorPicker, Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { HabitIcon } from '@/components/shared/HabitIcon';

function defaultsFor(habit: Habit | null, today: string) {
  if (!habit) {
    return {
      name: '',
      description: '',
      category: 'health',
      icon: 'check',
      color: '#16B8A6',
      startDate: today,
      frequency: 'daily',
      daysOfWeek: [1, 2, 3, 4, 5, 6, 0],
      perWeek: 3,
      goalType: 'binary',
      targetValue: null,
      minValue: null,
      maxValue: null,
      unit: '',
      reminderEnabled: false,
      reminderTime: '',
      status: 'active',
    };
  }
  const rem = habit.reminders?.[0];
  return {
    name: habit.name,
    description: habit.description ?? '',
    category: habit.category,
    icon: habit.icon,
    color: habit.color,
    startDate: habit.startDate,
    frequency: habit.frequency,
    daysOfWeek: parseDays(habit.daysOfWeek),
    perWeek: habit.perWeek ?? 3,
    goalType: habit.goalType,
    targetValue: habit.targetValue,
    minValue: habit.minValue,
    maxValue: habit.maxValue,
    unit: habit.unit ?? '',
    reminderEnabled: rem?.enabled ?? false,
    reminderTime: rem?.time ?? '',
    status: habit.status,
  };
}

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit: Habit | null;
  onSaved?: (habit: Habit) => void;
}) {
  const { today } = useApp();
  const form = useZodForm(habitSchema, defaultsFor(habit, today));
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = form;

  useEffect(() => {
    if (open) reset(defaultsFor(habit, today));
  }, [open, habit, today, reset]);

  const save = useApiMutation<Habit, any>(
    (payload) => (habit ? api.patch<Habit>(`/api/habits/${habit.id}`, payload) : api.post<Habit>('/api/habits', payload)),
    {
      invalidate: INVALIDATE.habits,
      successMessage: habit ? 'Hábito actualizado' : 'Hábito creado',
      onSuccess: (saved) => {
        onOpenChange(false);
        onSaved?.(saved);
      },
    },
  );

  const frequency = watch('frequency');
  const goalType = watch('goalType');
  const icon = watch('icon');
  const color = watch('color') || '#16B8A6';
  const days = (watch('daysOfWeek') as number[]) ?? [];
  const reminderEnabled = Boolean(watch('reminderEnabled'));

  const toggleDay = (d: number) => {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    setValue('daysOfWeek', next, { shouldValidate: true });
  };

  const onSubmit = handleSubmit((values: any) => {
    if (values.reminderEnabled && !values.reminderTime) {
      setError('reminderTime', { message: 'Indica una hora para el recordatorio o desactívalo.' });
      return;
    }
    if (values.frequency === 'specific_days' && (!values.daysOfWeek || values.daysOfWeek.length === 0)) {
      setError('daysOfWeek', { message: 'Selecciona al menos un día.' });
      return;
    }
    const binary = values.goalType === 'binary';
    const payload = {
      name: values.name,
      description: values.description || null,
      category: values.category,
      icon: values.icon,
      color: values.color,
      startDate: values.startDate,
      frequency: values.frequency,
      daysOfWeek: values.daysOfWeek && values.daysOfWeek.length ? values.daysOfWeek : [0, 1, 2, 3, 4, 5, 6],
      perWeek: values.frequency === 'times_per_week' ? values.perWeek ?? null : null,
      goalType: values.goalType,
      targetValue: binary ? null : values.targetValue ?? null,
      minValue: binary ? null : values.minValue ?? null,
      maxValue: binary ? null : values.maxValue ?? null,
      unit: binary ? null : values.unit || null,
      reminderTime: values.reminderEnabled ? values.reminderTime || null : null,
      reminderEnabled: Boolean(values.reminderEnabled),
      status: values.status || 'active',
    };
    save.mutate(payload);
  });

  return (
    <DialogContent
      open={open}
      onOpenChange={onOpenChange}
      title={habit ? 'Editar hábito' : 'Nuevo hábito'}
      description="Define el objetivo, la frecuencia y el recordatorio. Las rachas respetan los días programados."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form="habit-form" loading={save.isPending}>
            {habit ? 'Guardar cambios' : 'Crear hábito'}
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre" required error={errors.name?.message as string} className="sm:col-span-2">
            <Input {...register('name')} placeholder="Ej.: Beber 2 L de agua" maxLength={80} autoFocus aria-invalid={!!errors.name} />
          </Field>
          <Field label="Descripción" hint="Opcional" error={errors.description?.message as string} className="sm:col-span-2">
            <Textarea {...register('description')} rows={2} maxLength={500} placeholder="¿Por qué es importante para ti?" />
          </Field>
          <Field label="Categoría" error={errors.category?.message as string}>
            <Select {...register('category')}>
              {HABIT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {HABIT_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Icono">
            <div className="flex items-center gap-2">
              <Select {...register('icon')} className="flex-1">
                {HABIT_ICONS.map((i) => (
                  <option key={i} value={i}>
                    {HABIT_ICON_LABELS[i]}
                  </option>
                ))}
              </Select>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`, color }}>
                <HabitIcon name={icon} className="size-[18px]" />
              </span>
            </div>
          </Field>
          <Field label="Color" className="sm:col-span-2">
            <ColorPicker value={color} onChange={(c) => setValue('color', c, { shouldValidate: true })} />
            {errors.color?.message && <p className="text-xs text-danger">{errors.color.message as string}</p>}
          </Field>
          <Field label="Fecha de inicio" required error={errors.startDate?.message as string}>
            <Input type="date" {...register('startDate')} aria-invalid={!!errors.startDate} />
          </Field>
          {habit && (
            <Field label="Estado">
              <Select {...register('status')}>
                {HABIT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {HABIT_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Frecuencia</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="¿Cuándo quieres cumplirlo?" error={errors.frequency?.message as string}>
              <Select {...register('frequency')}>
                {HABIT_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {HABIT_FREQUENCY_LABELS[f]}
                  </option>
                ))}
              </Select>
            </Field>
            {frequency === 'times_per_week' && (
              <Field label="Veces por semana" error={errors.perWeek?.message as string} hint="1 a 7">
                <Input type="number" min={1} max={7} step={1} {...register('perWeek', { setValueAs: numberOrNull })} />
              </Field>
            )}
          </div>
          {frequency === 'specific_days' && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-medium text-muted">Días de la semana</p>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_ORDER.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    aria-pressed={days.includes(d)}
                    className={cn(
                      'min-w-[52px] rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
                      days.includes(d) ? 'border-primary/50 bg-primary/15 text-primary' : 'border-line text-muted hover:bg-elevated hover:text-fg',
                    )}
                  >
                    {WEEKDAY_LABELS[d]}
                  </button>
                ))}
              </div>
              {(errors.daysOfWeek as any)?.message && <p className="mt-1 text-xs text-danger">{(errors.daysOfWeek as any).message}</p>}
            </div>
          )}
          {frequency === 'times_per_week' && (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">La racha se mide en semanas consecutivas que alcanzan el objetivo. La semana en curso no rompe la racha hasta que termina.</p>
          )}
        </div>

        <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Objetivo</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo de registro" error={errors.goalType?.message as string}>
              <Select {...register('goalType')}>
                {HABIT_GOAL_TYPES.map((g) => (
                  <option key={g} value={g}>
                    {HABIT_GOAL_TYPE_LABELS[g]}
                  </option>
                ))}
              </Select>
            </Field>
            {goalType !== 'binary' && (
              <Field label="Unidad" hint="Ej.: L, min, páginas">
                <Input {...register('unit')} maxLength={20} placeholder="L" />
              </Field>
            )}
            {goalType !== 'binary' && (
              <>
                <Field label="Objetivo diario" hint="Cantidad a alcanzar" error={errors.targetValue?.message as string}>
                  <Input type="number" step="any" min={0} {...register('targetValue', { setValueAs: numberOrNull })} placeholder="2" />
                </Field>
                <Field label="Mínimo aceptable" hint="Opcional (tiene prioridad sobre el objetivo)" error={errors.minValue?.message as string}>
                  <Input type="number" step="any" min={0} {...register('minValue', { setValueAs: numberOrNull })} placeholder="2" />
                </Field>
                <Field label="Máximo" hint="Opcional: para hábitos de límite" error={errors.maxValue?.message as string}>
                  <Input type="number" step="any" min={0} {...register('maxValue', { setValueAs: numberOrNull })} placeholder="Ej.: 2 (máximo 2 violaciones)" />
                </Field>
              </>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {goalType === 'binary'
              ? 'Se marca como completado o no completado con un clic.'
              : 'Se considera cumplido cuando el valor registrado alcanza el mínimo (u objetivo) y no supera el máximo si lo has definido.'}
          </p>
        </div>

        <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-fg">Recordatorio local</p>
              <p className="text-[11px] text-muted">Genera una notificación dentro de la app cuando llegue la hora y aún no lo hayas marcado.</p>
            </div>
            <Switch checked={reminderEnabled} onCheckedChange={(v) => setValue('reminderEnabled', v)} aria-label="Activar recordatorio" />
          </div>
          {reminderEnabled && (
            <Field label="Hora del recordatorio" error={errors.reminderTime?.message as string} className="mt-3 max-w-[180px]">
              <Input type="time" {...register('reminderTime')} aria-invalid={!!errors.reminderTime} />
            </Field>
          )}
        </div>
      </form>
    </DialogContent>
  );
}
