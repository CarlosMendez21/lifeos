import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Accessibility, Bell, BellRing, Check, Contrast, Database, Download, FileJson, FileSpreadsheet, HardDriveDownload, Info, Keyboard, LayoutGrid, Palette, RotateCcw, Save, ShieldCheck, Type, Upload, User, Wind } from 'lucide-react';
import { toast } from 'sonner';
import {
  CHART_COLORS,
  CURRENCIES,
  DATE_FORMATS,
  THEMES,
  THEME_LABELS,
  WEIGHT_UNITS,
  type SettingsUpdate,
} from '@lifeos/shared';
import { api } from '@/lib/api';
import { INVALIDATE, useApiMutation } from '@/lib/hooks';
import { useApp } from '@/lib/app-context';
import { cn, numOrNull } from '@/lib/utils';
import { TEXT_SCALES, useUiStore, type TextScale } from '@/stores/ui';
import { SHORTCUT_GROUPS } from '@/lib/shortcuts';
import { ErrorState, PageHeader, Stat } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { ColorPicker, Field, Input, Select, Switch, Textarea } from '@/components/ui/form';
import { DialogContent } from '@/components/ui/dialog';

const TABS = [
  { key: 'perfil', label: 'Perfil', icon: User },
  { key: 'preferencias', label: 'Apariencia y preferencias', icon: Palette },
  { key: 'accesibilidad', label: 'Accesibilidad', icon: Accessibility },
  { key: 'notificaciones', label: 'Notificaciones', icon: Bell },
  { key: 'datos', label: 'Datos y copias de seguridad', icon: Database },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const THEME_SWATCH: Record<string, string> = { teal: '#16B8A6', indigo: '#818CF8', emerald: '#34C98A', sunset: '#FB923C' };

const TIMEZONES = [
  'Europe/Madrid',
  'Atlantic/Canary',
  'Europe/London',
  'Europe/Lisbon',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'UTC',
];

const CSV_ENTITIES: { value: string; label: string }[] = [
  { value: 'transactions', label: 'Movimientos financieros' },
  { value: 'workouts', label: 'Entrenamientos (series)' },
  { value: 'meals', label: 'Comidas y alimentos' },
  { value: 'habits', label: 'Registros de hábitos' },
  { value: 'study_sessions', label: 'Sesiones de estudio' },
  { value: 'exams', label: 'Exámenes' },
  { value: 'study_tasks', label: 'Tareas de estudio' },
  { value: 'project_tasks', label: 'Tareas de proyecto' },
  { value: 'body_measurements', label: 'Medidas corporales' },
  { value: 'checkins', label: 'Check-ins de estado físico' },
  { value: 'grades', label: 'Calificaciones' },
  { value: 'investment_transactions', label: 'Operaciones de inversión' },
  { value: 'summary', label: 'Resumen de gastos por categoría' },
];

function Card({ title, description, icon, children, footer }: { title: string; description?: string; icon?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line/70 bg-card shadow-soft">
      <div className="flex items-start gap-3 border-b border-line/60 px-5 py-3.5">
        {icon && <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary [&_svg]:size-4" style={{ backgroundColor: 'rgb(var(--c-primary) / 0.12)' }}>{icon}</span>}
        <div>
          <h3 className="text-[15px] font-semibold text-fg">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
      {footer && <div className="flex items-center justify-end gap-2 border-t border-line/60 px-5 py-3">{footer}</div>}
    </div>
  );
}

/* ───────────── Perfil ───────────── */

function ProfileSection() {
  const { profile, settings } = useApp();
  const [name, setName] = useState(profile.name ?? '');
  const [email, setEmail] = useState(profile.email ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor || '#16B8A6');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(profile.name ?? '');
    setEmail(profile.email ?? '');
    setBio(profile.bio ?? '');
    setAvatarColor(profile.avatarColor || '#16B8A6');
  }, [profile]);

  const save = useApiMutation((payload: any) => api.put('/api/profile', payload), { invalidate: INVALIDATE.settings, successMessage: 'Perfil guardado' });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('El nombre es obligatorio.');
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('El email no es válido.');
    setError('');
    save.mutate({ name: name.trim(), email: email.trim() || null, bio: bio.trim() || null, avatarColor });
  };

  const dirty = name !== (profile.name ?? '') || email !== (profile.email ?? '') || bio !== (profile.bio ?? '') || avatarColor !== (profile.avatarColor || '#16B8A6');
  const initial = (name.trim() || 'L').slice(0, 1).toUpperCase();

  return (
    <form onSubmit={submit} className="grid grid-cols-12 gap-4" noValidate>
      <div className="col-span-12 lg:col-span-8">
        <Card
          title="Datos personales"
          description="Tu nombre se usa en el saludo del dashboard. Nada de esto sale de tu ordenador."
          icon={<User />}
          footer={
            <>
              {dirty && <span className="mr-auto text-[11px] text-warning">Cambios sin guardar</span>}
              <Button type="submit" loading={save.isPending} disabled={!dirty}>
                <Save /> Guardar perfil
              </Button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" required error={error}>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="¿Cómo quieres que te llame?" autoComplete="name" />
            </Field>
            <Field label="Email" hint="Opcional · solo informativo, no se envía nada">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} placeholder="tu@email.com" autoComplete="email" />
            </Field>
            <Field label="Sobre ti" hint="Opcional" className="sm:col-span-2">
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={1000} placeholder="Objetivos, contexto personal…" />
            </Field>
            <Field label="Color del avatar" className="sm:col-span-2">
              <ColorPicker value={avatarColor} onChange={setAvatarColor} colors={CHART_COLORS.slice(0, 8)} />
            </Field>
          </div>
        </Card>
      </div>
      <div className="col-span-12 space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-line/70 bg-card p-5 text-center shadow-soft">
          <div className="mx-auto flex size-20 items-center justify-center rounded-full text-2xl font-bold" style={{ backgroundColor: `color-mix(in srgb, ${avatarColor} 20%, transparent)`, color: avatarColor, boxShadow: `0 0 0 3px color-mix(in srgb, ${avatarColor} 35%, transparent)` }}>
            {initial}
          </div>
          <p className="mt-3 font-semibold text-fg">{name.trim() || 'Tu perfil'}</p>
          <p className="text-xs text-muted">{profile.email || 'Sin email'}</p>
          {bio && <p className="mt-2 text-xs leading-relaxed text-muted">{bio}</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-[11px]">
            <span className="rounded-md bg-elevated px-2 py-0.5 text-muted">Tema: {THEME_LABELS[settings.theme] ?? settings.theme}</span>
            <span className="rounded-md bg-elevated px-2 py-0.5 text-muted">{settings.currency}</span>
            <span className="rounded-md bg-elevated px-2 py-0.5 text-muted">{settings.timezone}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-line/70 bg-card p-5 text-xs leading-relaxed text-muted shadow-soft">
          <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-fg">
            <ShieldCheck className="size-4 text-primary" /> Privacidad
          </p>
          LifeOS funciona solo en tu ordenador (127.0.0.1). No hay cuentas, nube, telemetría ni envío de datos. Si quieres acceder desde otros dispositivos en el futuro será necesario añadir autenticación.
        </div>
      </div>
    </form>
  );
}

/* ───────────── Preferencias ───────────── */

function PreferencesSection() {
  const { settings } = useApp();
  const density = useUiStore((s) => s.density);
  const setDensity = useUiStore((s) => s.setDensity);
  const [theme, setTheme] = useState(settings.theme || 'teal');
  const [currency, setCurrency] = useState(settings.currency || 'EUR');
  const [locale, setLocale] = useState(settings.locale || 'es-ES');
  const [timezone, setTimezone] = useState(settings.timezone || 'Europe/Madrid');
  const [dateFormat, setDateFormat] = useState(settings.dateFormat || 'dd/MM/yyyy');
  const [weekStartsOn, setWeekStartsOn] = useState(String(settings.weekStartsOn ?? 1));
  const [weightUnit, setWeightUnit] = useState(settings.weightUnit || 'kg');
  const [measurementUnit, setMeasurementUnit] = useState(settings.measurementUnit || 'cm');
  const [weeklyWorkoutGoal, setWeeklyWorkoutGoal] = useState(String(settings.weeklyWorkoutGoal ?? 4));
  const [weeklyStudyGoalMin, setWeeklyStudyGoalMin] = useState(String(settings.weeklyStudyGoalMin ?? 600));
  const [error, setError] = useState('');

  useEffect(() => {
    setTheme(settings.theme || 'teal');
    setCurrency(settings.currency || 'EUR');
    setLocale(settings.locale || 'es-ES');
    setTimezone(settings.timezone || 'Europe/Madrid');
    setDateFormat(settings.dateFormat || 'dd/MM/yyyy');
    setWeekStartsOn(String(settings.weekStartsOn ?? 1));
    setWeightUnit(settings.weightUnit || 'kg');
    setMeasurementUnit(settings.measurementUnit || 'cm');
    setWeeklyWorkoutGoal(String(settings.weeklyWorkoutGoal ?? 4));
    setWeeklyStudyGoalMin(String(settings.weeklyStudyGoalMin ?? 600));
  }, [settings]);

  const save = useApiMutation((payload: SettingsUpdate) => api.put('/api/settings', payload), { invalidate: INVALIDATE.settings, successMessage: 'Preferencias guardadas' });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const workoutGoal = numOrNull(weeklyWorkoutGoal);
    const studyGoal = numOrNull(weeklyStudyGoalMin);
    if (!timezone.trim()) return setError('Indica una zona horaria IANA, por ejemplo Europe/Madrid.');
    if (workoutGoal === null || workoutGoal < 1 || workoutGoal > 21) return setError('El objetivo semanal de entrenamientos debe estar entre 1 y 21.');
    if (studyGoal === null || studyGoal < 15 || studyGoal > 10080) return setError('El objetivo semanal de estudio debe estar entre 15 y 10080 minutos.');
    setError('');
    save.mutate({
      theme: theme as any,
      currency: currency as any,
      locale: locale as any,
      timezone: timezone.trim(),
      dateFormat: dateFormat as any,
      weekStartsOn: Number(weekStartsOn) === 0 ? 0 : 1,
      weightUnit: weightUnit as any,
      measurementUnit: measurementUnit as any,
      weeklyWorkoutGoal: Math.round(workoutGoal),
      weeklyStudyGoalMin: Math.round(studyGoal),
    });
  };

  const tzList = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Card title="Tema de colores" description="Tokens CSS intercambiables. El tema se aplica al guardar y se recuerda entre sesiones." icon={<Palette />}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {THEMES.map((t) => {
            const active = theme === t;
            const swatch = THEME_SWATCH[t] ?? '#16B8A6';
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                aria-pressed={active}
                className={cn('flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all', active ? 'border-primary/50 bg-primary/[0.07] shadow-soft' : 'border-line/70 bg-elevated/30 hover:border-line')}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${swatch} 20%, transparent)`, color: swatch }}>
                  <span className="size-3.5 rounded-full" style={{ backgroundColor: swatch }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{THEME_LABELS[t]}</span>
                  <span className="block text-[11px] text-muted">Acento {swatch}</span>
                </span>
                {active && <Check className="size-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Densidad de la interfaz" description="Compacta muestra más información en pantalla; cómoda añade aire entre tarjetas y filas. Se aplica al instante." icon={<LayoutGrid />}>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            { value: 'comfortable', label: 'Cómoda', desc: 'Más espacio entre tarjetas y filas.' },
            { value: 'compact', label: 'Compacta', desc: 'Más contenido visible de un vistazo.' },
          ] as const).map((d) => {
            const active = density === d.value;
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => setDensity(d.value)}
                aria-pressed={active}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all',
                  active ? 'border-primary/50 bg-primary/[0.07] shadow-soft' : 'border-line/70 bg-elevated/30 hover:border-line',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{d.label}</span>
                  <span className="block text-[11px] text-muted">{d.desc}</span>
                </span>
                {active && <Check className="size-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-muted">El color de acento se elige arriba con el tema. La densidad se recuerda en este dispositivo.</p>
      </Card>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-7">
          <Card title="Región, moneda y unidades" description="Se aplican a formatos de fecha, números, importes y medidas en toda la app.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Moneda">
                <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Idioma y formato regional">
                <Select value={locale} onChange={(e) => setLocale(e.target.value)}>
                  <option value="es-ES">Español (España)</option>
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                </Select>
              </Field>
              <Field label="Formato de fecha">
                <Select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
                  {DATE_FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f === 'dd/MM/yyyy' ? 'DD/MM/AAAA (24/12/2026)' : f === 'yyyy-MM-dd' ? 'AAAA-MM-DD (2026-12-24)' : 'MM/DD/AAAA (12/24/2026)'}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Inicio de la semana">
                <Select value={weekStartsOn} onChange={(e) => setWeekStartsOn(e.target.value)}>
                  <option value="1">Lunes</option>
                  <option value="0">Domingo</option>
                </Select>
              </Field>
              <Field label="Unidad de peso" hint="Entrenamientos, peso corporal y volumen">
                <Select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)}>
                  {WEIGHT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u === 'kg' ? 'Kilogramos (kg)' : 'Libras (lb)'}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Unidad de longitud">
                <Select value={measurementUnit} onChange={(e) => setMeasurementUnit(e.target.value)}>
                  <option value="cm">Centímetros (cm)</option>
                  <option value="in">Pulgadas (in)</option>
                </Select>
              </Field>
              <Field label="Zona horaria" hint="Formato IANA. Determina el «hoy» y los límites de semana y día." className="sm:col-span-2">
                <Input list="tz-list" value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Europe/Madrid" maxLength={64} />
                <datalist id="tz-list">
                  {tzList.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </Field>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">Los datos se guardan en kg, cm, EUR y fechas YYYY-MM-DD; estas preferencias solo cambian cómo se muestran y qué objetivo semanal se usa en los indicadores.</p>
          </Card>
        </div>

        <div className="col-span-12 xl:col-span-5">
          <Card title="Objetivos semanales" description="Metas honestas para los indicadores del dashboard de Inicio.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Entrenamientos por semana" hint="1 a 21 sesiones">
                <Input type="number" min={1} max={21} step={1} value={weeklyWorkoutGoal} onChange={(e) => setWeeklyWorkoutGoal(e.target.value)} />
              </Field>
              <Field label="Estudio semanal (minutos)" hint="15 a 10080 · 600 = 10 h">
                <Input type="number" min={15} max={10080} step={15} value={weeklyStudyGoalMin} onChange={(e) => setWeeklyStudyGoalMin(e.target.value)} />
              </Field>
            </div>
            <div className="mt-3 rounded-xl border border-line/60 bg-elevated/40 p-3 text-[11px] leading-relaxed text-muted">
              <span className="font-medium text-fg">Indicadores:</span> Salud = entrenos de la semana ÷ objetivo; Estudios = minutos de estudio de la semana ÷ objetivo; Hábitos = completados ÷ programados; Negocios = tareas hechas ÷ totales en proyectos activos. No existe ningún índice de bienestar inventado.
            </div>
            {error && <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
            <Button type="submit" className="mt-4 w-full" loading={save.isPending}>
              <Save /> Guardar preferencias
            </Button>
          </Card>
        </div>
      </div>
    </form>
  );
}

/* ───────────── Accesibilidad ───────────── */

const TEXT_SCALE_OPTIONS: { value: TextScale; label: string; desc: string }[] = [
  { value: 1, label: 'Normal', desc: '100 %' },
  { value: 1.1, label: 'Grande', desc: '110 %' },
  { value: 1.25, label: 'Muy grande', desc: '125 %' },
  { value: 1.5, label: 'Enorme', desc: '150 %' },
];

function OptionButton({ active, title, desc, onClick }: { active: boolean; title: string; desc: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all',
        active ? 'border-primary/50 bg-primary/[0.07] shadow-soft' : 'border-line/70 bg-elevated/30 hover:border-line',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-fg">{title}</span>
        <span className="block text-[11px] text-muted">{desc}</span>
      </span>
      {active && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
}

function AccessibilitySection() {
  const textScale = useUiStore((s) => s.textScale);
  const setTextScale = useUiStore((s) => s.setTextScale);
  const increaseTextScale = useUiStore((s) => s.increaseTextScale);
  const decreaseTextScale = useUiStore((s) => s.decreaseTextScale);
  const contrast = useUiStore((s) => s.contrast);
  const setContrast = useUiStore((s) => s.setContrast);
  const reduceMotion = useUiStore((s) => s.reduceMotion);
  const setReduceMotion = useUiStore((s) => s.setReduceMotion);
  const resetAccessibility = useUiStore((s) => s.resetAccessibility);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const isDefault = textScale === 1 && contrast === 'normal' && !reduceMotion;
  const scaleIndex = TEXT_SCALES.indexOf(textScale);

  return (
    <div className="grid grid-cols-12 gap-4">
      <div className="col-span-12 space-y-4 xl:col-span-7">
        <Card title="Tamaño del texto" description="Amplía toda la interfaz sin cambiar la configuración de Windows. Se recuerda en este dispositivo." icon={<Type />}>
          <div className="grid gap-3 sm:grid-cols-2">
            {TEXT_SCALE_OPTIONS.map((o) => (
              <OptionButton key={o.value} active={textScale === o.value} title={o.label} desc={o.desc} onClick={() => setTextScale(o.value)} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted">Atajos: Ctrl + Shift + «+» para aumentar, «−» para reducir y «0» para volver a 100 %.</p>
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="secondary" size="sm" onClick={decreaseTextScale} disabled={scaleIndex <= 0} aria-label="Reducir el tamaño del texto">
                Reducir
              </Button>
              <span className="min-w-[52px] text-center text-xs font-medium tabular-nums text-fg">{Math.round(textScale * 100)} %</span>
              <Button type="button" variant="secondary" size="sm" onClick={increaseTextScale} disabled={scaleIndex >= TEXT_SCALES.length - 1} aria-label="Aumentar el tamaño del texto">
                Aumentar
              </Button>
            </div>
          </div>
        </Card>

        <Card title="Contraste" description="El alto contraste usa fondo negro, bordes marcados, texto más claro y quita los efectos de cristal." icon={<Contrast />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <OptionButton active={contrast === 'normal'} title="Contraste normal" desc="Colores y transparencias de siempre" onClick={() => setContrast('normal')} />
            <OptionButton active={contrast === 'high'} title="Alto contraste" desc="Máxima legibilidad" onClick={() => setContrast('high')} />
          </div>
          <p className="mt-3 text-[11px] text-muted">Atajo: Ctrl + Shift + H.</p>
        </Card>

        <Card title="Movimiento" description="Quita animaciones, destellos y el fondo animado para una lectura más tranquila." icon={<Wind />}>
          <div className="flex items-start justify-between gap-3 rounded-xl border border-line/60 bg-elevated/30 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-fg">Reducir animaciones</p>
              <p className="text-[11px] text-muted">También se aplica solo si tienes activado «Reducir movimiento» en Windows.</p>
            </div>
            <Switch checked={reduceMotion} onCheckedChange={setReduceMotion} aria-label="Reducir animaciones" />
          </div>
          <p className="mt-3 text-[11px] text-muted">Atajo: Ctrl + Shift + M.</p>
        </Card>
      </div>

      <div className="col-span-12 space-y-4 xl:col-span-5">
        <Card title="Atajos de teclado" description="Muévete por LifeOS sin ratón. Pulsa «?» o F1 en cualquier pantalla." icon={<Keyboard />}>
          <ul className="space-y-1.5">
            {SHORTCUT_GROUPS.flatMap((g) => g.items)
              .slice(0, 6)
              .map((item) => (
                <li key={item.label} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-fg">{item.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((k) => (
                      <kbd key={k} className="whitespace-nowrap rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[10px] text-muted">
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
          <Button type="button" variant="secondary" className="mt-4 w-full" onClick={() => setShortcutsOpen(true)}>
            <Keyboard /> Ver todos los atajos
          </Button>
        </Card>

        <Card title="Restablecer accesibilidad" description="Vuelve al texto normal, contraste normal y animaciones activas." icon={<RotateCcw />}>
          <Button type="button" variant="secondary" className="w-full" onClick={resetAccessibility} disabled={isDefault}>
            <RotateCcw /> Volver a los valores por defecto
          </Button>
        </Card>
      </div>
    </div>
  );
}

/* ───────────── Notificaciones ───────────── */

const NOTIFICATION_TOGGLES: { key: 'notificationsEnabled' | 'notifyExams' | 'notifyTasks' | 'notifyProjects' | 'notifyEvents' | 'notifyHabits' | 'notifyBudgets'; label: string; desc: string }[] = [
  { key: 'notificationsEnabled', label: 'Activar notificaciones locales', desc: 'Interruptor general: si está desactivado, no se generan avisos.' },
  { key: 'notifyExams', label: 'Exámenes próximos', desc: 'Avisos según los días de antelación indicados.' },
  { key: 'notifyTasks', label: 'Tareas de estudio y de proyecto', desc: 'Tareas pendientes próximas a vencer o vencidas.' },
  { key: 'notifyProjects', label: 'Vencimiento de proyectos', desc: 'Fecha objetivo del proyecto y próximos vencimientos.' },
  { key: 'notifyEvents', label: 'Eventos del calendario', desc: 'Eventos propios con recordatorio y antelación global.' },
  { key: 'notifyHabits', label: 'Recordatorios de hábitos', desc: 'Hábitos programados para hoy con hora de recordatorio.' },
  { key: 'notifyBudgets', label: 'Presupuestos', desc: 'Aviso cuando el gasto del mes supera el importe presupuestado.' },
];

function NotificationsSection() {
  const { settings } = useApp();
  const [form, setForm] = useState({
    notificationsEnabled: settings.notificationsEnabled,
    notifyExams: settings.notifyExams,
    notifyTasks: settings.notifyTasks,
    notifyProjects: settings.notifyProjects,
    notifyEvents: settings.notifyEvents,
    notifyHabits: settings.notifyHabits,
    notifyBudgets: settings.notifyBudgets,
    examLeadDays: String(settings.examLeadDays ?? 7),
    taskLeadDays: String(settings.taskLeadDays ?? 2),
    projectLeadDays: String(settings.projectLeadDays ?? 7),
    eventLeadMinutes: String(settings.eventLeadMinutes ?? 60),
    browserNotifications: settings.browserNotifications,
  });
  const [error, setError] = useState('');
  const [permission, setPermission] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');

  useEffect(() => {
    setForm({
      notificationsEnabled: settings.notificationsEnabled,
      notifyExams: settings.notifyExams,
      notifyTasks: settings.notifyTasks,
      notifyProjects: settings.notifyProjects,
      notifyEvents: settings.notifyEvents,
      notifyHabits: settings.notifyHabits,
      notifyBudgets: settings.notifyBudgets,
      examLeadDays: String(settings.examLeadDays ?? 7),
      taskLeadDays: String(settings.taskLeadDays ?? 2),
      projectLeadDays: String(settings.projectLeadDays ?? 7),
      eventLeadMinutes: String(settings.eventLeadMinutes ?? 60),
      browserNotifications: settings.browserNotifications,
    });
  }, [settings]);

  const save = useApiMutation((payload: SettingsUpdate) => api.put('/api/settings', payload), { invalidate: INVALIDATE.settings, successMessage: 'Preferencias de notificaciones guardadas' });

  const askPermission = async () => {
    if (typeof Notification === 'undefined') {
      toast.error('Este navegador no soporta notificaciones del sistema.');
      return;
    }
    try {
      const p = await Notification.requestPermission();
      setPermission(p);
      if (p === 'granted') toast.success('Permiso concedido para notificaciones del navegador.');
      else if (p === 'denied') toast.error('El navegador ha bloqueado las notificaciones. Puedes cambiarlo en los ajustes del sitio.');
    } catch {
      toast.error('No se pudo pedir el permiso de notificaciones.');
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const exam = numOrNull(form.examLeadDays);
    const task = numOrNull(form.taskLeadDays);
    const project = numOrNull(form.projectLeadDays);
    const event = numOrNull(form.eventLeadMinutes);
    if (exam === null || exam < 1 || exam > 60) return setError('Antelación de exámenes: entre 1 y 60 días.');
    if (task === null || task < 0 || task > 30) return setError('Antelación de tareas: entre 0 y 30 días.');
    if (project === null || project < 0 || project > 60) return setError('Antelación de proyectos: entre 0 y 60 días.');
    if (event === null || event < 0 || event > 10080) return setError('Antelación de eventos: entre 0 y 10080 minutos.');
    setError('');
    save.mutate({
      notificationsEnabled: form.notificationsEnabled,
      notifyExams: form.notifyExams,
      notifyTasks: form.notifyTasks,
      notifyProjects: form.notifyProjects,
      notifyEvents: form.notifyEvents,
      notifyHabits: form.notifyHabits,
      notifyBudgets: form.notifyBudgets,
      examLeadDays: Math.round(exam),
      taskLeadDays: Math.round(task),
      projectLeadDays: Math.round(project),
      eventLeadMinutes: Math.round(event),
      browserNotifications: form.browserNotifications,
    });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-12 gap-4" noValidate>
      <div className="col-span-12 xl:col-span-7">
        <Card title="Qué avisos quieres recibir" description="Los avisos se calculan en tu ordenador al abrir la app y cada minuto mientras está abierta. No se envían correos ni mensajes." icon={<Bell />}>
          <ul className="space-y-3">
            {NOTIFICATION_TOGGLES.map((t) => (
              <li key={t.key} className="flex items-start justify-between gap-3 rounded-xl border border-line/60 bg-elevated/30 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-fg">{t.label}</p>
                  <p className="text-[11px] text-muted">{t.desc}</p>
                </div>
                <Switch checked={Boolean(form[t.key])} onCheckedChange={(v) => setForm((prev) => ({ ...prev, [t.key]: v }))} aria-label={t.label} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="col-span-12 space-y-4 xl:col-span-5">
        <Card title="Antelación de los avisos" description="Cuánto antes quieres que aparezca cada alerta.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Exámenes (días antes)" hint="1 a 60">
              <Input type="number" min={1} max={60} step={1} value={form.examLeadDays} onChange={(e) => setForm((prev) => ({ ...prev, examLeadDays: e.target.value }))} />
            </Field>
            <Field label="Tareas (días antes)" hint="0 a 30 · 0 = el mismo día">
              <Input type="number" min={0} max={30} step={1} value={form.taskLeadDays} onChange={(e) => setForm((prev) => ({ ...prev, taskLeadDays: e.target.value }))} />
            </Field>
            <Field label="Proyectos (días antes)" hint="0 a 60">
              <Input type="number" min={0} max={60} step={1} value={form.projectLeadDays} onChange={(e) => setForm((prev) => ({ ...prev, projectLeadDays: e.target.value }))} />
            </Field>
            <Field label="Eventos (minutos antes)" hint="0 a 10080 · 60 = 1 hora">
              <Input type="number" min={0} max={10080} step={15} value={form.eventLeadMinutes} onChange={(e) => setForm((prev) => ({ ...prev, eventLeadMinutes: e.target.value }))} />
            </Field>
          </div>
          <p className="mt-2 text-[11px] text-muted">Cada examen puede definir además su propia antelación individual.</p>
        </Card>
        <Card title="Notificaciones del sistema operativo" description="Usan la API del navegador (Notification)." icon={<BellRing />}>
          <div className="flex items-start justify-between gap-3 rounded-xl border border-line/60 bg-elevated/30 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-fg">Mostrar también en el sistema</p>
              <p className="text-[11px] text-muted">Solo con LifeOS abierto en una pestaña y permiso concedido.</p>
            </div>
            <Switch checked={form.browserNotifications} onCheckedChange={(v) => setForm((prev) => ({ ...prev, browserNotifications: v }))} aria-label="Notificaciones del navegador" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span className="rounded-md bg-elevated px-2 py-0.5">
              Estado del permiso:{' '}
              <span className="font-medium text-fg">{permission === 'granted' ? 'concedido' : permission === 'denied' ? 'bloqueado' : permission === 'unsupported' ? 'no soportado' : 'sin decidir'}</span>
            </span>
            {permission !== 'granted' && permission !== 'unsupported' && (
              <Button type="button" variant="secondary" size="sm" onClick={askPermission}>
                Pedir permiso
              </Button>
            )}
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-line/60 bg-elevated/30 p-3 text-[11px] leading-relaxed text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Limitación: si LifeOS o el navegador están cerrados no se muestran avisos del sistema. Las alertas internas (campana y centro de notificaciones) sí se generan en cuanto vuelves a abrir la aplicación.
          </p>
        </Card>
        {error && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}
        <Button type="submit" className="w-full" loading={save.isPending}>
          <Save /> Guardar notificaciones
        </Button>
      </div>
    </form>
  );
}

/* ───────────── Datos y copias ───────────── */

interface PendingRestore {
  fileName: string;
  exportedAt: string | null;
  total: number;
  counts: { key: string; count: number }[];
  data: Record<string, any[]>;
}

function DataSection() {
  const { demo } = useApp();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [entity, setEntity] = useState('transactions');
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState('');

  const restore = useApiMutation((payload: { confirm: true; data: Record<string, any[]> }) => api.post('/api/backup/restore', payload), {
    successMessage: 'Copia restaurada. Los datos se han recargado.',
    onSuccess: async () => {
      setPending(null);
      setConfirmText('');
      await qc.invalidateQueries();
    },
  });

  const download = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = '';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const onFile = async (file: File | null) => {
    setError('');
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || parsed.meta?.app !== 'LifeOS' || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error('El archivo no tiene el formato de copia de seguridad de LifeOS.');
      }
      if (!Array.isArray(parsed.data.userProfile) || !Array.isArray(parsed.data.appSettings)) {
        throw new Error('La copia no contiene los datos básicos de LifeOS (perfil y configuración).');
      }
      const counts = Object.entries(parsed.data).map(([key, rows]) => ({ key, count: Array.isArray(rows) ? rows.length : -1 }));
      if (counts.some((c) => c.count < 0)) throw new Error('Alguna colección de la copia no es una lista válida.');
      setPending({
        fileName: file.name,
        exportedAt: typeof parsed.meta?.exportedAt === 'string' ? parsed.meta.exportedAt : null,
        total: counts.reduce((a, c) => a + c.count, 0),
        counts,
        data: parsed.data,
      });
      setConfirmText('');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo leer el archivo.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const nonEmpty = useMemo(() => pending?.counts.filter((c) => c.count > 0) ?? [], [pending]);

  return (
    <div className="space-y-4">
      {demo && (
        <p className="rounded-xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-xs text-secondary">
          Estás en el entorno DEMO (base de datos separada). Puedes probar aquí la restauración sin afectar a tus datos reales.
        </p>
      )}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-6">
          <Card title="Exportar copia completa (JSON)" description="Incluye todas las colecciones de la base de datos y metadatos del formato. Sirve para restaurar después." icon={<FileJson />}>
            <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted">
              <li>Perfil, configuración, widgets y notas rápidas.</li>
              <li>Salud, estudios, negocios, hábitos, calendario y notificaciones.</li>
              <li>Formato versionado (<code className="rounded bg-elevated px-1">formatVersion: 1</code>) con fecha de exportación.</li>
            </ul>
            <Button className="mt-4" onClick={() => download('/api/backup/export?download=1')}>
              <Download /> Descargar copia JSON
            </Button>
          </Card>
        </div>
        <div className="col-span-12 xl:col-span-6">
          <Card title="Copia directa de SQLite" description="Descarga el archivo de base de datos tal cual, tras volcar los cambios pendientes." icon={<HardDriveDownload />}>
            <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted">
              <li>Archivo binario <code className="rounded bg-elevated px-1">lifeos.db</code> listo para guardar en otro sitio.</li>
              <li>Para restaurarlo, cierra LifeOS, sustituye <code className="rounded bg-elevated px-1">data/lifeos.db</code> y vuelve a abrir.</li>
              <li>Los scripts <code className="rounded bg-elevated px-1">npm run backup</code> y <code className="rounded bg-elevated px-1">npm run restore</code> automatizan copias en la carpeta <code className="rounded bg-elevated px-1">backups/</code>.</li>
            </ul>
            <Button className="mt-4" variant="secondary" onClick={() => download('/api/backup/sqlite')}>
              <Download /> Descargar SQLite (.db)
            </Button>
          </Card>
        </div>

        <div className="col-span-12 xl:col-span-6">
          <Card title="Exportar a CSV" description="Un archivo CSV (UTF-8 con BOM, compatible con Excel) por tipo de datos." icon={<FileSpreadsheet />}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={entity} onChange={(e) => setEntity(e.target.value)} className="flex-1" aria-label="Datos a exportar">
                {CSV_ENTITIES.map((e) => (
                  <option key={e.value} value={e.value}>
                    {e.label}
                  </option>
                ))}
              </Select>
              <Button variant="secondary" onClick={() => download(`/api/backup/export.csv?entity=${encodeURIComponent(entity)}`)}>
                <Download /> Descargar CSV
              </Button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">Los importes se exportan en unidades decimales (0.00) para facilitar su uso en hojas de cálculo; en la base de datos siguen en céntimos enteros.</p>
          </Card>
        </div>

        <div className="col-span-12 xl:col-span-6">
          <Card title="Restaurar desde copia JSON" description="Reemplaza TODOS los datos actuales por los de la copia. Esta acción es destructiva." icon={<Upload />}>
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <Upload /> Elegir archivo de copia…
            </Button>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Se valida el archivo antes de mostrar la confirmación. La restauración se ejecuta en una transacción: o se aplica completa, o no cambia nada. Asegúrate de que el archivo procede de <span className="font-medium text-fg">LifeOS</span>.
            </p>
            {error && <p className="mt-2 text-xs text-danger">{error}</p>}
          </Card>
        </div>
      </div>

      <div className="rounded-2xl border border-line/70 bg-card p-5 text-xs leading-relaxed text-muted shadow-soft">
        <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-fg">
          <Database className="size-4 text-primary" /> Dónde están tus datos
        </p>
        En instalación local la base de datos SQLite está en <code className="rounded bg-elevated px-1">C:\LifeOS\data\lifeos.db</code> y las copias de los scripts en <code className="rounded bg-elevated px-1">C:\LifeOS\backups\</code>. La base de datos de demostración es <code className="rounded bg-elevated px-1">data\lifeos-demo.db</code> y nunca se mezcla con la real. Localhost no cifra los datos en reposo: protege tu equipo y tus copias.
      </div>

      <DialogContent
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Confirmar restauración de copia"
        description="Se borrarán todos los datos actuales y se sustituirán por los de la copia. No se puede deshacer."
        footer={
          <>
            <Button variant="ghost" onClick={() => setPending(null)} disabled={restore.isPending}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => pending && restore.mutate({ confirm: true, data: pending.data })} loading={restore.isPending} disabled={confirmText.trim().toUpperCase() !== 'RESTAURAR'}>
              <RotateCcw /> Restaurar copia
            </Button>
          </>
        }
      >
        {pending && (
          <div className="space-y-4">
            <div className="rounded-xl border border-line/70 bg-elevated/30 p-4 text-xs">
              <p className="font-medium text-fg">{pending.fileName}</p>
              <p className="mt-0.5 text-muted">
                Exportada: {pending.exportedAt ? new Date(pending.exportedAt).toLocaleString('es-ES') : 'fecha desconocida'} · {pending.total.toLocaleString('es-ES')} registros en total
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {nonEmpty.slice(0, 12).map((c) => (
                  <li key={c.key} className="rounded-md bg-card px-2 py-0.5 text-[11px] text-muted">
                    {c.key}: <span className="font-medium text-fg">{c.count}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Field label="Escribe RESTAURAR para confirmar">
              <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESTAURAR" autoComplete="off" aria-label="Texto de confirmación" />
            </Field>
            <p className="text-[11px] leading-relaxed text-muted">Recomendación: descarga antes una copia JSON o SQLite de tus datos actuales (botones de arriba).</p>
          </div>
        )}
      </DialogContent>
    </div>
  );
}

/* ───────────── Página ───────────── */

function tabFromKey(value: string | null): TabKey | null {
  return TABS.some((t) => t.key === value) ? (value as TabKey) : null;
}

export default function SettingsPage() {
  const { meta, profile, settings, demo } = useApp();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<TabKey>(() => tabFromKey(params.get('tab')) ?? 'perfil');

  useEffect(() => {
    const fromUrl = tabFromKey(params.get('tab'));
    if (fromUrl) setTab(fromUrl);
  }, [params]);

  const selectTab = (key: TabKey) => {
    setTab(key);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', key);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Configuración"
        description="Perfil, tema, formato regional, unidades, notificaciones, objetivos semanales, exportación y copias de seguridad."
        icon={<Info />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Versión de LifeOS" value={meta.version} hint={demo ? 'Entorno DEMO (base separada)' : 'Datos locales reales'} icon={<Info />} color="#16B8A6" />
        <Stat label="Perfil" value={profile.name || '—'} hint={profile.email || 'Sin email'} icon={<User />} color="#38BDF8" />
        <Stat label="Zona horaria" value={settings.timezone} hint={`Semana inicia ${settings.weekStartsOn === 0 ? 'domingo' : 'lunes'}`} icon={<Bell />} color="#F2A65A" />
        <Stat label="Base de datos" value="SQLite local" hint={demo ? 'data/lifeos-demo.db' : 'data/lifeos.db'} icon={<Database />} color="#34C98A" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => selectTab(t.key)}
              aria-pressed={tab === t.key}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors [&_svg]:size-3.5',
                tab === t.key ? 'border-primary/40 bg-primary/10 text-primary' : 'border-line/70 bg-card text-muted hover:text-fg',
              )}
            >
              <Icon /> {t.label}
            </button>
          );
        })}
        <Link to="/" className="ml-auto self-center text-xs text-muted hover:text-primary">
          ← Volver al inicio
        </Link>
      </div>

      {tab === 'perfil' ? (
        <ProfileSection />
      ) : tab === 'preferencias' ? (
        <PreferencesSection />
      ) : tab === 'accesibilidad' ? (
        <AccessibilitySection />
      ) : tab === 'notificaciones' ? (
        <NotificationsSection />
      ) : (
        <div className="space-y-4">
          <DataSection />
        </div>
      )}
    </div>
  );
}

void ErrorState;
