// Constantes y etiquetas compartidas entre API y web.

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'legs',
  'glutes',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'full_body',
  'other',
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export const MUSCLE_GROUP_LABELS: Record<string, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  legs: 'Piernas',
  glutes: 'Glúteos',
  shoulders: 'Hombros',
  arms: 'Brazos',
  core: 'Core',
  cardio: 'Cardio',
  full_body: 'Cuerpo completo',
  other: 'Otro',
};

export const EXERCISE_UNITS = ['kg', 'lb', 'min', 'km', 'reps', 's'] as const;

export const WORKOUT_TYPES = ['strength', 'cardio', 'mobility', 'sport', 'other'] as const;
export const WORKOUT_TYPE_LABELS: Record<string, string> = {
  strength: 'Fuerza',
  cardio: 'Cardio',
  mobility: 'Movilidad',
  sport: 'Deporte',
  other: 'Otro',
};

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const MEAL_TYPE_LABELS: Record<string, string> = {
  breakfast: 'Desayuno',
  lunch: 'Comida',
  dinner: 'Cena',
  snack: 'Snack',
};

export const BODY_METRIC_LABELS: Record<string, string> = {
  weightKg: 'Peso',
  waistCm: 'Cintura',
  chestCm: 'Pecho',
  armCm: 'Brazo',
  legCm: 'Pierna',
  hipCm: 'Cadera',
};

export const COURSE_STATUSES = ['planned', 'active', 'completed', 'archived'] as const;
export const COURSE_STATUS_LABELS: Record<string, string> = {
  planned: 'Planificado',
  active: 'Activo',
  completed: 'Completado',
  archived: 'Archivado',
};
export const MODULE_STATUSES = ['planned', 'active', 'completed', 'paused'] as const;
export const MODULE_STATUS_LABELS: Record<string, string> = {
  planned: 'Planificado',
  active: 'Activo',
  completed: 'Completado',
  paused: 'En pausa',
};
export const STUDY_TASK_STATUSES = ['pending', 'in_progress', 'done'] as const;
export const STUDY_TASK_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  done: 'Completada',
};
export const EXAM_PREP_STATUSES = ['not_started', 'studying', 'review', 'ready'] as const;
export const EXAM_PREP_LABELS: Record<string, string> = {
  not_started: 'Sin empezar',
  studying: 'Estudiando',
  review: 'Repaso',
  ready: 'Preparado',
};
export const PRIORITIES = ['low', 'medium', 'high'] as const;
export const PRIORITY_LABELS: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

export const PROJECT_STATUSES = ['planning', 'active', 'paused', 'completed', 'cancelled'] as const;
export const PROJECT_STATUS_LABELS: Record<string, string> = {
  planning: 'Planificación',
  active: 'Activo',
  paused: 'En pausa',
  completed: 'Completado',
  cancelled: 'Cancelado',
};
export const PROJECT_TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'done'] as const;
export const PROJECT_TASK_STATUS_LABELS: Record<string, string> = {
  backlog: 'Idea',
  todo: 'Por hacer',
  in_progress: 'En curso',
  done: 'Hecho',
};

export const CATEGORY_KINDS = ['income', 'expense', 'both'] as const;
export const CATEGORY_KIND_LABELS: Record<string, string> = {
  income: 'Ingreso',
  expense: 'Gasto',
  both: 'Ambos',
};

export const PAYMENT_METHODS = ['card', 'cash', 'transfer', 'bizum', 'paypal', 'other'] as const;
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  card: 'Tarjeta',
  cash: 'Efectivo',
  transfer: 'Transferencia',
  bizum: 'Bizum',
  paypal: 'PayPal',
  other: 'Otro',
};

export const INVESTMENT_CATEGORIES = ['equity', 'etf', 'fund', 'crypto', 'bond', 'real_estate', 'other'] as const;
export const INVESTMENT_CATEGORY_LABELS: Record<string, string> = {
  equity: 'Acciones',
  etf: 'ETF',
  fund: 'Fondos',
  crypto: 'Cripto',
  bond: 'Bonos',
  real_estate: 'Inmobiliario',
  other: 'Otro',
};
export const INVESTMENT_TXN_TYPES = ['buy', 'sell', 'dividend'] as const;
export const INVESTMENT_TXN_TYPE_LABELS: Record<string, string> = {
  buy: 'Compra',
  sell: 'Venta',
  dividend: 'Dividendo',
};

export const HABIT_FREQUENCIES = ['daily', 'specific_days', 'times_per_week'] as const;
export const HABIT_FREQUENCY_LABELS: Record<string, string> = {
  daily: 'Diario',
  specific_days: 'Días concretos',
  times_per_week: 'Veces por semana',
};
export const HABIT_GOAL_TYPES = ['binary', 'numeric', 'duration'] as const;
export const HABIT_GOAL_TYPE_LABELS: Record<string, string> = {
  binary: 'Sí / No',
  numeric: 'Cantidad',
  duration: 'Duración',
};
export const HABIT_STATUSES = ['active', 'paused', 'archived'] as const;
export const HABIT_STATUS_LABELS: Record<string, string> = {
  active: 'Activo',
  paused: 'En pausa',
  archived: 'Archivado',
};
export const HABIT_CATEGORIES = ['health', 'study', 'business', 'personal', 'mind', 'finance', 'other'] as const;
export const HABIT_CATEGORY_LABELS: Record<string, string> = {
  health: 'Salud',
  study: 'Estudios',
  business: 'Negocios',
  personal: 'Personal',
  mind: 'Mente',
  finance: 'Finanzas',
  other: 'Otro',
};
export const HABIT_ICONS = [
  'check',
  'droplet',
  'book-open',
  'dumbbell',
  'moon',
  'apple',
  'brain',
  'run',
  'pen',
  'heart',
  'sun',
  'target',
  'wallet',
  'leaf',
] as const;
export const HABIT_ICON_LABELS: Record<string, string> = {
  check: 'Check',
  droplet: 'Agua',
  'book-open': 'Libro',
  dumbbell: 'Pesas',
  moon: 'Sueño',
  apple: 'Comida',
  brain: 'Mente',
  run: 'Correr',
  pen: 'Escribir',
  heart: 'Corazón',
  sun: 'Sol',
  target: 'Objetivo',
  wallet: 'Dinero',
  leaf: 'Natureza',
};

export const WEEKDAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const WEEKDAY_LABELS_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
/** Orden de lunes a domingo. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const THEMES = ['teal', 'indigo', 'emerald', 'sunset'] as const;
export const THEME_LABELS: Record<string, string> = {
  teal: 'Océano (predeterminado)',
  indigo: 'Índigo',
  emerald: 'Esmeralda',
  sunset: 'Atardecer',
};

export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY'] as const;
export const WEIGHT_UNITS = ['kg', 'lb'] as const;
export const DATE_FORMATS = ['dd/MM/yyyy', 'yyyy-MM-dd', 'MM/dd/yyyy'] as const;

export const CALENDAR_EVENT_TYPES = ['event', 'reminder', 'deadline', 'personal', 'workout'] as const;
export const CALENDAR_EVENT_TYPE_LABELS: Record<string, string> = {
  event: 'Evento',
  reminder: 'Recordatorio',
  deadline: 'Vencimiento',
  personal: 'Personal',
  workout: 'Entrenamiento',
};

export const CHART_COLORS = [
  '#16B8A6',
  '#F2A65A',
  '#38BDF8',
  '#34C98A',
  '#F5B942',
  '#EF6B73',
  '#A78BFA',
  '#F472B6',
  '#2DD4BF',
  '#FB923C',
];

export interface DashboardWidgetDef {
  key: string;
  label: string;
  description: string;
  area: 'main' | 'rail';
  defaultSize: 'sm' | 'md' | 'lg';
  resizable: boolean;
}

export const DASHBOARD_WIDGETS: DashboardWidgetDef[] = [
  { key: 'kpis', label: 'Tarjetas de módulos', description: 'Salud, Estudios, Negocios y Hábitos de un vistazo.', area: 'main', defaultSize: 'lg', resizable: false },
  { key: 'indicators', label: 'Indicadores generales', description: 'Cumplimiento por área con fórmula documentada.', area: 'main', defaultSize: 'md', resizable: true },
  { key: 'weekly_evolution', label: 'Evolución semanal', description: 'Minutos de entrenamiento y estudio, hábitos y ánimo por día.', area: 'main', defaultSize: 'md', resizable: true },
  { key: 'health_card', label: 'Salud y forma física', description: 'Entrenamientos, calorías y peso.', area: 'main', defaultSize: 'sm', resizable: true },
  { key: 'studies_card', label: 'Estudios y conocimientos', description: 'Progreso de módulos y tareas.', area: 'main', defaultSize: 'sm', resizable: true },
  { key: 'business_card', label: 'Negocios / Business', description: 'Ingresos, gastos y proyectos activos.', area: 'main', defaultSize: 'sm', resizable: true },
  { key: 'habits_card', label: 'Hábitos', description: 'Cumplimiento y tracker de la semana.', area: 'main', defaultSize: 'lg', resizable: true },
  { key: 'energy_card', label: 'Energía y estado físico', description: 'Check-in diario y evolución.', area: 'main', defaultSize: 'sm', resizable: true },
  { key: 'recent_activity', label: 'Actividad reciente', description: 'Últimos registros creados en cualquier módulo.', area: 'main', defaultSize: 'sm', resizable: true },
  { key: 'today_tasks', label: 'Tareas de hoy', description: 'Tareas de estudios y proyectos para hoy.', area: 'rail', defaultSize: 'md', resizable: false },
  { key: 'calendar', label: 'Calendario', description: 'Mini calendario mensual con eventos.', area: 'rail', defaultSize: 'md', resizable: false },
  { key: 'alerts', label: 'Alertas y recordatorios', description: 'Notificaciones activas.', area: 'rail', defaultSize: 'md', resizable: false },
  { key: 'quick_notes', label: 'Notas rápidas', description: 'Notas personales rápidas.', area: 'rail', defaultSize: 'md', resizable: false },
];

export function labelOf(map: Record<string, string>, key: string | null | undefined): string {
  if (!key) return '—';
  return map[key] ?? key;
}
