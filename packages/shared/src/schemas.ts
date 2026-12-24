import { z } from 'zod';
import {
  CATEGORY_KINDS,
  COURSE_STATUSES,
  CURRENCIES,
  DATE_FORMATS,
  EXAM_PREP_STATUSES,
  HABIT_CATEGORIES,
  HABIT_FREQUENCIES,
  HABIT_GOAL_TYPES,
  HABIT_ICONS,
  HABIT_STATUSES,
  INVESTMENT_CATEGORIES,
  INVESTMENT_TXN_TYPES,
  MEAL_TYPES,
  MODULE_STATUSES,
  MUSCLE_GROUPS,
  PRIORITIES,
  PROJECT_STATUSES,
  PROJECT_TASK_STATUSES,
  STUDY_TASK_STATUSES,
  THEMES,
  WEIGHT_UNITS,
  WORKOUT_TYPES,
  CALENDAR_EVENT_TYPES,
} from './constants';

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato YYYY-MM-DD');
export const isoTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Usa el formato HH:mm');
export const monthKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Usa el formato YYYY-MM');
export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color hexadecimal inválido');
export const optionalText = (max = 2000) => z.string().trim().max(max, `Máximo ${max} caracteres`).optional().nullable();
export const timeOrEmpty = z.union([isoTimeSchema, z.literal(''), z.null()]).optional();
export const colorDefault = hexColorSchema;

// ───────────── Núcleo ─────────────

export const userProfileUpdateSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  email: z.union([z.string().trim().email('Email inválido'), z.literal(''), z.null()]).optional(),
  bio: optionalText(1000),
  avatarColor: hexColorSchema.optional(),
});

export const settingsUpdateSchema = z.object({
  currency: z.enum(CURRENCIES).optional(),
  locale: z.enum(['es-ES', 'en-US', 'en-GB']).optional(),
  timezone: z.string().min(1).max(64).optional(),
  dateFormat: z.enum(DATE_FORMATS).optional(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]).optional(),
  weightUnit: z.enum(WEIGHT_UNITS).optional(),
  measurementUnit: z.enum(['cm', 'in']).optional(),
  theme: z.enum(THEMES).optional(),
  notificationsEnabled: z.boolean().optional(),
  notifyExams: z.boolean().optional(),
  notifyTasks: z.boolean().optional(),
  notifyProjects: z.boolean().optional(),
  notifyEvents: z.boolean().optional(),
  notifyHabits: z.boolean().optional(),
  notifyBudgets: z.boolean().optional(),
  examLeadDays: z.number().int().min(1).max(60).optional(),
  taskLeadDays: z.number().int().min(0).max(30).optional(),
  projectLeadDays: z.number().int().min(0).max(60).optional(),
  eventLeadMinutes: z.number().int().min(0).max(10080).optional(),
  weeklyWorkoutGoal: z.number().int().min(1).max(21).optional(),
  weeklyStudyGoalMin: z.number().int().min(15).max(10080).optional(),
  browserNotifications: z.boolean().optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const dashboardWidgetSchema = z.object({
  widgetKey: z.string().min(1).max(60),
  visible: z.boolean(),
  order: z.number().int().min(0).max(100),
  size: z.enum(['sm', 'md', 'lg', 'full']),
});

export const dashboardUpdateSchema = z.object({
  period: z.enum(['day', 'week', 'month', 'quarter', 'year', '30d', '90d']).optional(),
  widgets: z.array(dashboardWidgetSchema).max(50).optional(),
});

export const quickNoteSchema = z.object({
  text: z.string().trim().min(1, 'Escribe una nota').max(2000),
  pinned: z.boolean().optional(),
});

export const notificationUpdateSchema = z.object({
  read: z.boolean().optional(),
  dismissed: z.boolean().optional(),
});

export const calendarEventSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  description: optionalText(2000),
  startAt: z.string().min(4).max(40),
  endAt: z.union([z.string().max(40), z.literal(''), z.null()]).optional(),
  allDay: z.boolean().optional(),
  type: z.enum(CALENDAR_EVENT_TYPES).optional(),
  location: optionalText(200),
  reminderMinutes: z.number().int().min(0).max(10080).optional().nullable(),
});
export const calendarEventUpdateSchema = calendarEventSchema.partial();

// ───────────── Salud ─────────────

export const exerciseSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  muscleGroup: z.enum(MUSCLE_GROUPS),
  unit: z.string().trim().min(1).max(10).optional(),
  notes: optionalText(500),
});
export const exerciseUpdateSchema = exerciseSchema.partial();

export const workoutSetSchema = z.object({
  reps: z.number().int().min(0, 'Mínimo 0').max(1000),
  weight: z.number().min(0, 'Mínimo 0').max(2000),
  restSec: z.number().int().min(0).max(3600).optional().nullable(),
  rpe: z.number().min(0).max(10).optional().nullable(),
  completed: z.boolean().optional(),
});

export const workoutExerciseSchema = z.object({
  exerciseId: z.string().min(1).optional().nullable(),
  exerciseName: optionalText(80),
  muscleGroup: z.enum(MUSCLE_GROUPS).optional(),
  notes: optionalText(500),
  sets: z.array(workoutSetSchema).max(30),
});

export const workoutSessionSchema = z.object({
  date: isoDateSchema,
  startTime: timeOrEmpty,
  durationMin: z.number().int().min(0).max(1440).optional().nullable(),
  type: z.enum(WORKOUT_TYPES),
  routineName: optionalText(100),
  rpe: z.number().int().min(1).max(10).optional().nullable(),
  notes: optionalText(2000),
  sensations: optionalText(1000),
  exercises: z.array(workoutExerciseSchema).max(60),
});

export const workoutRoutineSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: optionalText(1000),
  notes: optionalText(1000),
});
export const workoutRoutineUpdateSchema = workoutRoutineSchema.partial();

export const foodSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100),
  servingLabel: z.string().trim().min(1).max(40).optional(),
  kcal: z.number().min(0).max(100000),
  protein: z.number().min(0).max(10000),
  carbs: z.number().min(0).max(10000),
  fat: z.number().min(0).max(10000),
});
export const foodUpdateSchema = foodSchema.partial();

export const mealItemSchema = z.object({
  foodId: z.string().min(1).optional().nullable(),
  foodName: optionalText(100),
  quantity: z.number().min(0.01, 'Cantidad mínima 0.01').max(100000),
  kcal: z.number().min(0).max(100000).optional().nullable(),
  protein: z.number().min(0).max(10000).optional().nullable(),
  carbs: z.number().min(0).max(10000).optional().nullable(),
  fat: z.number().min(0).max(10000).optional().nullable(),
});

export const mealSchema = z.object({
  date: isoDateSchema,
  type: z.enum(MEAL_TYPES),
  notes: optionalText(1000),
  items: z.array(mealItemSchema).min(1, 'Añade al menos un alimento').max(80),
});

export const customMeasureSchema = z.object({
  label: z.string().trim().min(1).max(40),
  valueCm: z.number().min(0).max(1000),
});

export const bodyMeasurementSchema = z.object({
  date: isoDateSchema,
  weightKg: z.number().min(20, 'Peso mínimo 20 kg').max(400, 'Peso máximo 400 kg').optional().nullable(),
  waistCm: z.number().min(0).max(300).optional().nullable(),
  chestCm: z.number().min(0).max(300).optional().nullable(),
  armCm: z.number().min(0).max(300).optional().nullable(),
  legCm: z.number().min(0).max(300).optional().nullable(),
  hipCm: z.number().min(0).max(300).optional().nullable(),
  custom: z.array(customMeasureSchema).max(20).optional().nullable(),
  notes: optionalText(1000),
});
export const bodyMeasurementUpdateSchema = bodyMeasurementSchema.partial();

export const physicalCheckInSchema = z.object({
  date: isoDateSchema,
  energy: z.number().int().min(1).max(10),
  fatigue: z.number().int().min(1).max(10),
  motivation: z.number().int().min(1).max(10),
  perceivedRest: z.number().int().min(1).max(10),
  sensations: optionalText(1000),
  notes: optionalText(1000),
});
export const physicalCheckInUpdateSchema = physicalCheckInSchema.partial();

// ───────────── Estudios ─────────────

export const courseSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  description: optionalText(1000),
  institution: optionalText(120),
  startDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  endDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  status: z.enum(COURSE_STATUSES).optional(),
});
export const courseUpdateSchema = courseSchema.partial();

export const subjectSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  courseId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  description: optionalText(1000),
  color: hexColorSchema.optional(),
  status: z.enum(COURSE_STATUSES).optional(),
});
export const subjectUpdateSchema = subjectSchema.partial();

export const studyModuleSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  subjectId: z.string().min(1, 'Selecciona una asignatura'),
  description: optionalText(1000),
  startDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  targetDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  status: z.enum(MODULE_STATUSES).optional(),
  notes: optionalText(4000),
});
export const studyModuleUpdateSchema = studyModuleSchema.partial();

export const studyTopicSchema = z.object({
  moduleId: z.string().min(1).optional(),
  title: z.string().trim().min(1, 'El título es obligatorio').max(200),
  position: z.number().int().min(0).max(1000).optional(),
  completed: z.boolean().optional(),
});
export const studyTopicUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  position: z.number().int().min(0).max(1000).optional(),
  completed: z.boolean().optional(),
});

export const studyTaskSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(160),
  subjectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  moduleId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  description: optionalText(2000),
  dueDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(STUDY_TASK_STATUSES).optional(),
});
export const studyTaskUpdateSchema = studyTaskSchema.partial();

export const examSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(140),
  subjectId: z.string().min(1, 'Selecciona una asignatura'),
  moduleId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  date: isoDateSchema,
  startTime: timeOrEmpty,
  location: optionalText(160),
  topics: optionalText(2000),
  prepStatus: z.enum(EXAM_PREP_STATUSES).optional(),
  grade: z.number().min(0).max(100).optional().nullable(),
  notes: optionalText(2000),
  reminderMinutes: z.number().int().min(0).max(10080).optional().nullable(),
});
export const examUpdateSchema = examSchema.partial();

export const studySessionSchema = z.object({
  subjectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  moduleId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  date: isoDateSchema,
  startTime: timeOrEmpty,
  durationMin: z.number().int().min(1, 'Mínimo 1 minuto').max(1440),
  topics: optionalText(500),
  notes: optionalText(1000),
});
export const studySessionUpdateSchema = studySessionSchema.partial();

export const gradeSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  subjectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  examId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  score: z.number().min(0).max(100),
  maxScore: z.number().min(0.1).max(100),
  weight: z.number().min(0.01).max(100).optional(),
  date: isoDateSchema,
  notes: optionalText(1000),
});
export const gradeUpdateSchema = gradeSchema.partial();

// ───────────── Negocios ─────────────

export const projectSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(120),
  description: optionalText(2000),
  category: optionalText(60),
  status: z.enum(PROJECT_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  startDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  targetDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  budgetCents: z.number().int().min(0).max(1_000_000_000_00).optional().nullable(),
  notes: optionalText(4000),
});
export const projectUpdateSchema = projectSchema.partial();

export const projectTaskSchema = z.object({
  projectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  title: z.string().trim().min(1, 'El título es obligatorio').max(160),
  description: optionalText(2000),
  status: z.enum(PROJECT_TASK_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: z.union([isoDateSchema, z.literal(''), z.null()]).optional(),
  position: z.number().int().min(0).max(100000).optional(),
});
export const projectTaskUpdateSchema = projectTaskSchema.partial();

export const financialCategorySchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(60),
  kind: z.enum(CATEGORY_KINDS).optional(),
  color: hexColorSchema.optional(),
});
export const financialCategoryUpdateSchema = financialCategorySchema.partial();

export const financialTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  categoryId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  projectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  amountCents: z.number().int().min(1, 'El importe debe ser mayor que 0').max(1_000_000_000_00),
  currency: z.enum(CURRENCIES).optional(),
  date: isoDateSchema,
  method: optionalText(40),
  notes: optionalText(1000),
});
export const financialTransactionUpdateSchema = financialTransactionSchema.partial();

export const budgetSchema = z.object({
  categoryId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  projectId: z.union([z.string().min(1), z.literal(''), z.null()]).optional(),
  month: monthKeySchema,
  amountCents: z.number().int().min(1, 'El importe debe ser mayor que 0').max(1_000_000_000_00),
  notes: optionalText(500),
});
export const budgetUpdateSchema = budgetSchema.partial();

export const investmentAssetSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100),
  symbol: optionalText(20),
  category: z.enum(INVESTMENT_CATEGORIES).optional(),
  currency: z.enum(CURRENCIES).optional(),
  notes: optionalText(1000),
});
export const investmentAssetUpdateSchema = investmentAssetSchema.partial();

export const investmentTransactionSchema = z.object({
  assetId: z.string().min(1, 'Selecciona un activo'),
  date: isoDateSchema,
  type: z.enum(INVESTMENT_TXN_TYPES),
  quantity: z.number().min(0).max(1e12),
  unitPriceCents: z.number().int().min(0).max(1_000_000_000_00),
  commissionsCents: z.number().int().min(0).max(1_000_000_000).optional(),
  currency: z.enum(CURRENCIES).optional(),
  notes: optionalText(1000),
});
export const investmentTransactionUpdateSchema = investmentTransactionSchema.partial();

export const investmentValuationSchema = z.object({
  assetId: z.string().min(1, 'Selecciona un activo'),
  date: isoDateSchema,
  unitPriceCents: z.number().int().min(1, 'El precio debe ser mayor que 0').max(1_000_000_000_00),
  notes: optionalText(500),
});
export const investmentValuationUpdateSchema = investmentValuationSchema.partial();

// ───────────── Hábitos ─────────────

export const habitSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(80),
  description: optionalText(500),
  category: z.enum(HABIT_CATEGORIES),
  icon: z.enum(HABIT_ICONS),
  color: hexColorSchema,
  startDate: isoDateSchema,
  frequency: z.enum(HABIT_FREQUENCIES),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  perWeek: z.number().int().min(1).max(7).optional().nullable(),
  goalType: z.enum(HABIT_GOAL_TYPES),
  targetValue: z.number().min(0).max(100000).optional().nullable(),
  minValue: z.number().min(0).max(100000).optional().nullable(),
  maxValue: z.number().min(0).max(100000).optional().nullable(),
  unit: optionalText(20),
  reminderTime: timeOrEmpty,
  reminderEnabled: z.boolean().optional(),
  status: z.enum(HABIT_STATUSES).optional(),
});
export const habitUpdateSchema = habitSchema.partial();

export const habitEntrySchema = z.object({
  date: isoDateSchema,
  value: z.number().min(0).max(1_000_000).optional().nullable(),
  completed: z.boolean().optional(),
  note: optionalText(500),
});

// ───────────── Backup ─────────────

export const backupRestoreSchema = z.object({
  confirm: z.literal(true),
  data: z.record(z.any()),
});

export type UserProfileUpdate = z.infer<typeof userProfileUpdateSchema>;
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
export type HabitInput = z.infer<typeof habitSchema>;
export type WorkoutSessionInput = z.infer<typeof workoutSessionSchema>;
export type MealInput = z.infer<typeof mealSchema>;
export type CalendarEventInput = z.infer<typeof calendarEventSchema>;
