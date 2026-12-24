import {
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  FileText,
  GraduationCap,
  HeartPulse,
  ListTodo,
  Sparkles,
  Timer,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export const NOTIFICATION_META: Record<string, { icon: LucideIcon; color: string; label: string }> = {
  exam: { icon: GraduationCap, color: '#F2A65A', label: 'Examen' },
  task: { icon: ListTodo, color: '#38BDF8', label: 'Tarea' },
  project: { icon: Briefcase, color: '#16B8A6', label: 'Proyecto' },
  event: { icon: CalendarDays, color: '#A78BFA', label: 'Evento' },
  habit: { icon: CheckCircle2, color: '#34C98A', label: 'Hábito' },
  budget: { icon: Wallet, color: '#EF6B73', label: 'Presupuesto' },
  system: { icon: Bell, color: '#94A6B2', label: 'Sistema' },
};

export function notificationMeta(type: string) {
  return NOTIFICATION_META[type] ?? NOTIFICATION_META.system;
}

export const CALENDAR_TYPE_COLOR: Record<string, string> = {
  event: '#16B8A6',
  exam: '#F2A65A',
  task: '#38BDF8',
  deadline: '#EF6B73',
  reminder: '#A78BFA',
  personal: '#F472B6',
  workout: '#34C98A',
  study: '#F5B942',
};

export const CALENDAR_TYPE_LABEL: Record<string, string> = {
  event: 'Eventos',
  exam: 'Exámenes',
  task: 'Tareas',
  deadline: 'Vencimientos',
  reminder: 'Recordatorios',
  personal: 'Personal',
  workout: 'Entrenamientos',
  study: 'Sesiones de estudio',
};

export const ACTIVITY_META: Record<string, { icon: LucideIcon; color: string }> = {
  workout: { icon: Dumbbell, color: '#16B8A6' },
  study: { icon: GraduationCap, color: '#F5B942' },
  finance: { icon: Wallet, color: '#38BDF8' },
  task: { icon: ListTodo, color: '#34C98A' },
  habit: { icon: CheckCircle2, color: '#A78BFA' },
  other: { icon: Sparkles, color: '#94A6B2' },
};

export const INDICATOR_ICONS: Record<string, LucideIcon> = {
  health: HeartPulse,
  energy: TrendingUp,
  studies: GraduationCap,
  business: Briefcase,
  habits: CheckCircle2,
};

export const EVENT_SOURCE_ICON: Record<string, LucideIcon> = {
  event: CalendarDays,
  exam: GraduationCap,
  study_task: FileText,
  project_task: ListTodo,
  project: Briefcase,
  study_session: Timer,
};

void AlertTriangle;
