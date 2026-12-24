import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Database, GraduationCap, HeartPulse, Lock, Rocket, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { CURRENCIES, THEMES, THEME_LABELS, WEIGHT_UNITS, todayISO } from '@lifeos/shared';
import { api } from '@/lib/api';
import { invalidatePrefixes, useInvalidate } from '@/lib/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { useApp } from '@/lib/app-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select, Textarea, ColorPicker } from '@/components/ui/form';
import { cn, kgFromUnit, numOrNull, weightLabel } from '@/lib/utils';

const MODULES = [
  { icon: HeartPulse, color: '#16B8A6', title: 'Salud y forma física', text: 'Entrenamientos con series y repeticiones, biblioteca de ejercicios, alimentación, medidas corporales y estado físico diario.' },
  { icon: GraduationCap, color: '#F5B942', title: 'Estudios y conocimientos', text: 'Cursos, asignaturas, módulos con temario, tareas, exámenes con recordatorios, sesiones de estudio y calificaciones.' },
  { icon: Briefcase, color: '#38BDF8', title: 'Negocios / Business', text: 'Proyectos con tablero Kanban, ingresos y gastos en euros, presupuestos, y una cartera de inversiones con valoración manual.' },
  { icon: CheckCircle2, color: '#34C98A', title: 'Hábitos', text: 'Hábitos binarios, numéricos o de duración, con frecuencia configurable, rachas que respetan tu planificación y mapa de calor.' },
];

function Logo({ className }: { className?: string }) {
  return <img src="/icons/icon-192.png" alt="LifeOS" draggable={false} className={cn('shrink-0 rounded-xl object-cover shadow-[0_6px_18px_-8px_rgba(22,184,166,0.65)] ring-1 ring-white/10', className)} />;
}

export default function Onboarding() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const invalidate = useInvalidate();
  const { settings, profile, today } = useApp();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  // Perfil y preferencias
  const [name, setName] = useState(profile.name || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor || '#16B8A6');
  const [currency, setCurrency] = useState(settings.currency || 'EUR');
  const [weightUnit, setWeightUnit] = useState(settings.weightUnit || 'kg');
  const [weekStartsOn, setWeekStartsOn] = useState(settings.weekStartsOn ?? 1);
  const [theme, setTheme] = useState(settings.theme || 'teal');
  const [nameError, setNameError] = useState('');

  // Primer registro
  const [firstKind, setFirstKind] = useState<'habit' | 'project' | 'subject' | 'weight'>('habit');
  const [firstValue, setFirstValue] = useState('');
  const [firstWeight, setFirstWeight] = useState('');
  const [firstDone, setFirstDone] = useState<string | null>(null);
  const [firstBusy, setFirstBusy] = useState(false);

  const saveProfileAndPrefs = async (): Promise<boolean> => {
    if (!name.trim()) {
      setNameError('Escribe tu nombre para personalizar LifeOS.');
      setStep(1);
      return false;
    }
    setSaving(true);
    try {
      await api.put('/api/profile', { name: name.trim(), bio: bio.trim() || null, avatarColor });
      await api.put('/api/settings', { currency, weightUnit, weekStartsOn, theme });
      return true;
    } catch (err: any) {
      toast.error(err?.message || 'No se pudieron guardar los datos.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const createFirstRecord = async () => {
    const value = firstValue.trim();
    if (!value) {
      toast.error('Escribe un nombre o elige «Más tarde».');
      return;
    }
    setFirstBusy(true);
    try {
      if (firstKind === 'habit') {
        await api.post('/api/habits', {
          name: value,
          category: 'personal',
          icon: 'check',
          color: avatarColor,
          startDate: todayISO(settings.timezone),
          frequency: 'daily',
          goalType: 'binary',
        });
        setFirstDone(`Hábito «${value}» creado. Ya puedes marcarlo hoy en el tracker.`);
      } else if (firstKind === 'project') {
        await api.post('/api/projects', { name: value, status: 'active', priority: 'medium' });
        setFirstDone(`Proyecto «${value}» creado. Añade tareas en su tablero.`);
      } else if (firstKind === 'subject') {
        await api.post('/api/subjects', { name: value, color: '#F2A65A' });
        setFirstDone(`Asignatura «${value}» creada. Ahora puedes añadir módulos y exámenes.`);
      } else {
        const raw = numOrNull(firstWeight);
        const w = raw !== null ? Math.round(kgFromUnit(raw, weightUnit) * 100) / 100 : null;
        if (w === null || w < 20 || w > 400) {
          toast.error(weightUnit === 'lb' ? 'Introduce un peso válido entre 44 y 880 lb.' : 'Introduce un peso válido entre 20 y 400 kg.');
          setFirstBusy(false);
          return;
        }
        await api.post('/api/body-measurements', { date: today, weightKg: w });
        setFirstDone(`Peso inicial de ${weightLabel(w, weightUnit, 1)} registrado.`);
      }
      setFirstValue('');
      setFirstWeight('');
      await invalidatePrefixes(qc, ['/api/dashboard', '/api/habits', '/api/projects', '/api/subjects', '/api/body-measurements']);
      toast.success('Primer registro guardado');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo crear el registro.');
    } finally {
      setFirstBusy(false);
    }
  };

  const finish = async () => {
    if (!name.trim()) {
      setNameError('Escribe tu nombre para personalizar LifeOS.');
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      await api.put('/api/profile', { name: name.trim(), bio: bio.trim() || null, avatarColor });
      await api.put('/api/settings', { currency, weightUnit, weekStartsOn, theme, onboardingCompleted: true });
      await invalidate(['/api/settings', '/api/profile', '/api/meta', '/api/dashboard']);
      toast.success(`¡Todo listo${name.trim() ? `, ${name.trim().split(' ')[0]}` : ''}!`);
      navigate('/', { replace: true });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo completar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  const steps = ['Bienvenida', 'Perfil y preferencias', 'Módulos', 'Primer registro'];

  return (
    <div className="relative min-h-screen px-4 py-8 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 right-[6%] size-[480px] animate-float rounded-full bg-primary/[0.10] blur-[130px]" />
        <div className="absolute -bottom-48 left-[2%] size-[420px] animate-float rounded-full bg-info/[0.07] blur-[130px] [animation-delay:-9s]" />
      </div>
      <div className="relative mx-auto w-full max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Logo className="size-9" />
            <div>
              <p className="text-lg font-semibold leading-tight text-fg">LifeOS</p>
              <p className="text-[11px] text-muted">Configuración inicial</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-1.5">
                <span className={cn('flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-all duration-300 ease-spring', i === step ? 'scale-110 border-primary bg-primary text-primary-fg shadow-[0_0_0_4px_rgb(var(--c-primary)/0.15)]' : i < step ? 'border-primary/40 bg-primary/15 text-primary' : 'border-line text-muted')}>
                  {i + 1}
                </span>
                <span className={cn('hidden transition-colors duration-300 sm:inline', i === step && 'font-medium text-fg')}>{s}</span>
                {i < steps.length - 1 && <span className={cn('mx-1 h-px w-4 transition-colors duration-500 sm:w-6', i < step ? 'bg-primary/60' : 'bg-line')} />}
              </div>
            ))}
          </div>
        </div>

        <Card className="overflow-hidden border-line/80 shadow-pop backdrop-blur-xl">
          <div className="p-6 sm:p-8">
            {step === 0 && (
              <div className="animate-step-in">
                <span className="inline-flex animate-rise items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary shadow-[0_6px_20px_-12px_rgb(var(--c-primary)/0.7)]">
                  <Sparkles className="size-3.5" /> Bienvenido a tu centro de control personal
                </span>
                <h1 className="text-gradient mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Tu vida, organizada y medida en un solo lugar.</h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
                  LifeOS reúne salud, estudios, negocios y hábitos en un dashboard profesional. Todos los datos se guardan en una base de datos SQLite en tu ordenador. La aplicación
                  funciona sin conexión y no envía información a ningún servicio externo.
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  {[
                    { icon: Database, color: '#16B8A6', title: 'Datos persistentes', text: 'SQLite local con migraciones y copias de seguridad.' },
                    { icon: ShieldCheck, color: '#34C98A', title: 'Privacidad por diseño', text: 'Escucha solo en localhost. Sin cuentas ni telemetría.' },
                    { icon: Rocket, color: '#F2A65A', title: '100 % funcional', text: 'Formularios, gráficos y calendarios conectados a datos reales.' },
                  ].map((f, i) => (
                    <div
                      key={f.title}
                      className="animate-rise rounded-xl border border-line/70 bg-elevated/40 p-4 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-line hover:bg-elevated/60 hover:shadow-lift"
                      style={{ animationDelay: `${120 + i * 80}ms` }}
                    >
                      <f.icon className="size-5" style={{ color: f.color }} />
                      <p className="mt-2 text-sm font-semibold text-fg">{f.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{f.text}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-7 flex justify-end">
                  <Button size="lg" onClick={() => setStep(1)}>
                    Empezar <ChevronRight />
                  </Button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="animate-step-in">
                <h2 className="text-xl font-semibold text-fg">¿Cómo quieres usar LifeOS?</h2>
                <p className="mt-1 text-sm text-muted">Estos datos se guardan en tu perfil local. Puedes cambiarlos cuando quieras en Configuración.</p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Field label="Nombre" required error={nameError} htmlFor="ob-name">
                    <Input id="ob-name" value={name} onChange={(e) => { setName(e.target.value); setNameError(''); }} placeholder="Tu nombre" autoFocus maxLength={80} />
                  </Field>
                  <Field label="Color de perfil">
                    <ColorPicker value={avatarColor} onChange={setAvatarColor} colors={['#16B8A6', '#F2A65A', '#38BDF8', '#34C98A', '#A78BFA', '#F472B6']} />
                  </Field>
                  <Field label="Biografía o lema" hint="Opcional" className="sm:col-span-2">
                    <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} maxLength={1000} placeholder="Ej.: Disciplina y constancia, un día a la vez." />
                  </Field>
                  <Field label="Moneda" htmlFor="ob-currency">
                    <Select id="ob-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </Field>
                  <Field label="Unidad de peso" htmlFor="ob-weight">
                    <Select id="ob-weight" value={weightUnit} onChange={(e) => setWeightUnit(e.target.value)}>
                      {WEIGHT_UNITS.map((u) => <option key={u} value={u}>{u === 'kg' ? 'Kilogramos (kg)' : 'Libras (lb)'}</option>)}
                    </Select>
                  </Field>
                  <Field label="La semana empieza en" htmlFor="ob-week">
                    <Select id="ob-week" value={String(weekStartsOn)} onChange={(e) => setWeekStartsOn(Number(e.target.value))}>
                      <option value="1">Lunes</option>
                      <option value="0">Domingo</option>
                    </Select>
                  </Field>
                  <Field label="Tema visual" htmlFor="ob-theme">
                    <Select id="ob-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
                      {THEMES.map((t) => <option key={t} value={t}>{THEME_LABELS[t]}</option>)}
                    </Select>
                  </Field>
                </div>
                <div className="mt-7 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(0)}><ChevronLeft /> Atrás</Button>
                  <Button onClick={async () => { const ok = await saveProfileAndPrefs(); if (ok) setStep(2); }} loading={saving}>
                    Guardar y continuar <ChevronRight />
                  </Button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="animate-step-in">
                <h2 className="text-xl font-semibold text-fg">Cuatro módulos, un solo lugar</h2>
                <p className="mt-1 text-sm text-muted">Cada módulo tiene su propio dashboard, formularios y análisis. El inicio reúne lo más importante de todos.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {MODULES.map((m, i) => (
                    <div
                      key={m.title}
                      className="animate-rise rounded-xl border border-line/70 bg-elevated/30 p-4 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:border-line hover:bg-elevated/60 hover:shadow-lift"
                      style={{ animationDelay: `${90 + i * 70}ms` }}
                    >
                      <span className="flex size-9 items-center justify-center rounded-lg ring-1 ring-inset ring-white/[0.06]" style={{ backgroundColor: `color-mix(in srgb, ${m.color} 16%, transparent)`, color: m.color }}>
                        <m.icon className="size-5" />
                      </span>
                      <p className="mt-2.5 font-semibold text-fg">{m.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{m.text}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-xl border border-line/70 bg-elevated/30 p-4 text-xs leading-relaxed text-muted">
                  <p className="flex items-center gap-2 font-semibold text-fg"><CalendarDays className="size-4 text-primary" /> Cómo empezar</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    <li>Usa <span className="font-medium text-fg">Nuevo registro</span> en la barra superior para crear cualquier entrada en dos clics.</li>
                    <li>El <span className="font-medium text-fg">buscador global</span> encuentra ejercicios, módulos, proyectos, hábitos y registros de todos los módulos.</li>
                    <li>Activa las notificaciones del navegador en Configuración para recibir avisos también fuera de la pestaña (con la app abierta).</li>
                    <li>Haz copias de seguridad periódicas desde Configuración o con <code className="rounded bg-bg/60 px-1">npm run backup</code>.</li>
                  </ul>
                </div>
                <div className="mt-7 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(1)}><ChevronLeft /> Atrás</Button>
                  <Button onClick={() => setStep(3)}>Crear mi primer registro <ChevronRight /></Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="animate-step-in">
                <h2 className="text-xl font-semibold text-fg">Crea tu primer registro</h2>
                <p className="mt-1 text-sm text-muted">Elige qué quieres registrar primero. Puedes omitir este paso y crearlo más tarde desde la aplicación.</p>

                {firstDone ? (
                  <div className="mt-5 rounded-xl border border-success/30 bg-success/10 p-4">
                    <p className="flex items-center gap-2 text-sm font-medium text-success"><CheckCircle2 className="size-4" /> {firstDone}</p>
                    <p className="mt-1 text-xs text-muted">Puedes crear otro registro o finalizar la configuración.</p>
                  </div>
                ) : (
                  <>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {([
                        { key: 'habit', label: 'Hábito' },
                        { key: 'project', label: 'Proyecto' },
                        { key: 'subject', label: 'Asignatura' },
                        { key: 'weight', label: 'Peso corporal' },
                      ] as const).map((k) => (
                        <button
                          key={k.key}
                          type="button"
                          onClick={() => setFirstKind(k.key)}
                          className={cn('rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors', firstKind === k.key ? 'border-primary/50 bg-primary/15 text-primary' : 'border-line text-muted hover:bg-elevated hover:text-fg')}
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {firstKind !== 'weight' ? (
                        <Field
                          label={firstKind === 'habit' ? 'Nombre del hábito' : firstKind === 'project' ? 'Nombre del proyecto' : 'Nombre de la asignatura'}
                          hint="Ej.: Beber 2 L de agua"
                          className="sm:col-span-2"
                        >
                          <Input value={firstValue} onChange={(e) => setFirstValue(e.target.value)} maxLength={120} placeholder={firstKind === 'habit' ? 'Beber agua' : firstKind === 'project' ? 'Mi primer proyecto' : 'Matemáticas'} />
                        </Field>
                      ) : (
                        <>
                          <Field label={`Peso de hoy (${weightUnit})`} hint={`Fecha: ${today}`}>
                            <Input
                              type="number"
                              inputMode="decimal"
                              step="0.1"
                              min={weightUnit === 'lb' ? 44 : 20}
                              max={weightUnit === 'lb' ? 880 : 400}
                              value={firstWeight}
                              onChange={(e) => setFirstWeight(e.target.value)}
                              placeholder="72,5"
                            />
                          </Field>
                        </>
                      )}
                    </div>
                    <div className="mt-4">
                      <Button onClick={createFirstRecord} loading={firstBusy} variant="secondary">
                        Guardar {firstKind === 'habit' ? 'hábito' : firstKind === 'project' ? 'proyecto' : firstKind === 'subject' ? 'asignatura' : 'peso'}
                      </Button>
                    </div>
                  </>
                )}

                <div className="mt-7 flex flex-wrap justify-between gap-2">
                  <Button variant="ghost" onClick={() => setStep(2)}><ChevronLeft /> Atrás</Button>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={finish} disabled={saving}>Más tarde</Button>
                    <Button onClick={finish} loading={saving}><Lock className="hidden" /> Finalizar y abrir LifeOS <ChevronRight /></Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>
        <p className="mt-4 text-center text-[11px] text-muted">Tus datos nunca salen de este ordenador. Puedes exportarlos o restaurarlos desde Configuración.</p>
      </div>
    </div>
  );
}
