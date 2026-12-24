// Tipos de respuesta de la API usados en el frontend.

export interface ListResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Meta {
  name: string;
  version: string;
  demo: boolean;
  packaged: boolean;
  today: string;
  timezone: string;
  currency: string;
  locale: string;
  weightUnit: string;
  weekStartsOn: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  bio: string | null;
  avatarColor: string;
}

export interface AppSettings {
  id: string;
  currency: string;
  locale: string;
  timezone: string;
  dateFormat: string;
  weekStartsOn: number;
  weightUnit: string;
  measurementUnit: string;
  theme: string;
  notificationsEnabled: boolean;
  notifyExams: boolean;
  notifyTasks: boolean;
  notifyProjects: boolean;
  notifyEvents: boolean;
  notifyHabits: boolean;
  notifyBudgets: boolean;
  examLeadDays: number;
  taskLeadDays: number;
  projectLeadDays: number;
  eventLeadMinutes: number;
  weeklyWorkoutGoal: number;
  weeklyStudyGoalMin: number;
  browserNotifications: boolean;
  onboardingCompleted: boolean;
}

export interface QuickNote {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  unit: string;
  notes: string | null;
  isCustom: boolean;
}

export interface ExerciseSet {
  id?: string;
  setNumber?: number;
  reps: number;
  weight: number;
  restSec: number | null;
  rpe: number | null;
  completed: boolean;
}

export interface WorkoutExercise {
  id?: string;
  exerciseId: string;
  exercise?: Exercise;
  notes: string | null;
  sets: ExerciseSet[];
}

export interface WorkoutSession {
  id: string;
  date: string;
  startTime: string | null;
  durationMin: number | null;
  type: string;
  routineName: string | null;
  rpe: number | null;
  notes: string | null;
  sensations: string | null;
  exercises: WorkoutExercise[];
  createdAt?: string;
}

export interface Food {
  id: string;
  name: string;
  servingLabel: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealItem {
  id?: string;
  foodId: string | null;
  foodName: string;
  quantity: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Meal {
  id: string;
  date: string;
  type: string;
  notes: string | null;
  items: MealItem[];
}

export interface BodyMeasurement {
  id: string;
  date: string;
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  legCm: number | null;
  hipCm: number | null;
  custom: { label: string; valueCm: number }[] | null;
  notes: string | null;
}

export interface PhysicalCheckIn {
  id: string;
  date: string;
  energy: number;
  fatigue: number;
  motivation: number;
  perceivedRest: number;
  sensations: string | null;
  notes: string | null;
}

export interface Course {
  id: string;
  name: string;
  description: string | null;
  institution: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  subjects?: { id: string; name: string; color: string; status: string }[];
}

export interface Subject {
  id: string;
  courseId: string | null;
  name: string;
  description: string | null;
  color: string;
  status: string;
  course?: { id: string; name: string } | null;
  _count?: { modules: number; tasks: number; exams: number; sessions: number };
}

export interface StudyTopic {
  id: string;
  moduleId: string;
  title: string;
  position: number;
  completed: boolean;
  completedAt: string | null;
}

export interface StudyModule {
  id: string;
  subjectId: string;
  name: string;
  description: string | null;
  startDate: string | null;
  targetDate: string | null;
  status: string;
  notes: string | null;
  subject?: { id: string; name: string; color: string; courseId?: string | null };
  topics: StudyTopic[];
  _count?: { tasks: number; exams: number; sessions: number };
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  moduleId: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: string;
  status: string;
  completedAt: string | null;
  subject?: { id: string; name: string; color: string } | null;
  module?: { id: string; name: string } | null;
}

export interface Exam {
  id: string;
  subjectId: string;
  moduleId: string | null;
  name: string;
  date: string;
  startTime: string | null;
  location: string | null;
  topics: string | null;
  prepStatus: string;
  grade: number | null;
  notes: string | null;
  reminderMinutes: number | null;
  subject?: { id: string; name: string; color: string };
  module?: { id: string; name: string } | null;
}

export interface StudySession {
  id: string;
  subjectId: string | null;
  moduleId: string | null;
  date: string;
  startTime: string | null;
  durationMin: number;
  topics: string | null;
  notes: string | null;
  subject?: { id: string; name: string; color: string } | null;
  module?: { id: string; name: string } | null;
}

export interface Grade {
  id: string;
  subjectId: string | null;
  examId: string | null;
  name: string;
  score: number;
  maxScore: number;
  weight: number;
  date: string;
  notes: string | null;
  subject?: { id: string; name: string; color: string } | null;
  exam?: { id: string; name: string } | null;
}

export interface ProjectTask {
  id: string;
  projectId: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  position: number;
  completedAt: string | null;
  project?: { id: string; name: string; status?: string } | null;
}

export interface BusinessProject {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  priority: string;
  startDate: string | null;
  targetDate: string | null;
  budgetCents: number | null;
  notes: string | null;
  tasks?: ProjectTask[];
  _count?: { transactions: number };
}

export interface FinancialCategory {
  id: string;
  name: string;
  kind: string;
  color: string;
}

export interface FinancialTransaction {
  id: string;
  type: string;
  categoryId: string | null;
  projectId: string | null;
  amountCents: number;
  currency: string;
  date: string;
  method: string | null;
  notes: string | null;
  category?: { id?: string; name: string; color: string; kind?: string } | null;
  project?: { id: string; name: string } | null;
}

export interface Budget {
  id: string;
  categoryId: string | null;
  projectId: string | null;
  month: string;
  amountCents: number;
  notes: string | null;
  category?: { id?: string; name: string; color: string } | null;
  project?: { id: string; name: string } | null;
}

export interface InvestmentTxn {
  id: string;
  assetId: string;
  date: string;
  type: string;
  quantity: number;
  unitPriceCents: number;
  commissionsCents: number;
  currency: string;
  notes: string | null;
  asset?: { id: string; name: string; symbol: string | null; currency?: string } | null;
}

export interface InvestmentValuation {
  id: string;
  assetId: string;
  date: string;
  unitPriceCents: number;
  notes: string | null;
  asset?: { id: string; name: string; symbol?: string | null } | null;
}

export interface InvestmentAsset {
  id: string;
  name: string;
  symbol: string | null;
  category: string;
  currency: string;
  notes: string | null;
  transactions?: InvestmentTxn[];
  valuations?: InvestmentValuation[];
  position?: any;
}

export interface Habit {
  id: string;
  name: string;
  description: string | null;
  category: string;
  icon: string;
  color: string;
  startDate: string;
  frequency: string;
  daysOfWeek: string;
  perWeek: number | null;
  goalType: string;
  targetValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  unit: string | null;
  status: string;
  reminders?: { id: string; time: string; enabled: boolean; daysOfWeek?: string }[];
  _count?: { entries: number };
  entries?: HabitEntry[];
}

export interface HabitEntry {
  id?: string;
  habitId?: string;
  date: string;
  value: number | null;
  completed: boolean;
  note?: string | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  priority: string;
  dueAt: string | null;
  link: string | null;
  sourceKey?: string | null;
  readAt?: string | null;
  dismissedAt?: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
  activeCount: number;
}

export interface CalendarItem {
  id: string;
  source: 'event' | 'exam' | 'study_task' | 'project_task' | 'project' | 'study_session';
  sourceId: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  start: string;
  end: string | null;
  allDay: boolean;
  type: string;
  color?: string;
  link: string;
  editable: boolean;
  reminderMinutes?: number | null;
  location?: string | null;
}

export interface CalendarResponse {
  from: string;
  to: string;
  today?: string;
  items: CalendarItem[];
}

export interface SearchGroup {
  category: string;
  items: { id: string; title: string; subtitle: string | null; link: string }[];
}

export interface SearchResponse {
  query: string;
  groups: SearchGroup[];
  total: number;
}

export interface WidgetConfig {
  id?: string;
  widgetKey: string;
  visible: boolean;
  order: number;
  size: string;
}

export interface DashboardData {
  today: string;
  period: string;
  bounds: { from: string; to: string; prevFrom: string; prevTo: string; days: number; label: string };
  profile: UserProfile | null;
  settings: AppSettings;
  layout: { id: string; name: string; period: string; widgets: WidgetConfig[] };
  kpis: any;
  indicators: { key: string; label: string; value: number | null; detail: string; color: string }[];
  overallPct: number | null;
  evolution: { date: string; weekday: number; workoutMinutes: number; workoutSessions: number; studyMinutes: number; habitsCompleted: number; habitsScheduled: number; energy: number | null; tasksCompleted: number }[];
  habitsTracker: { id: string; name: string; icon: string; color: string; goalType: string; unit: string | null; targetValue: number | null; minValue: number | null; maxValue: number | null; frequency: string; days: Record<string, { scheduled: boolean; completed: boolean; value: number | null }>; today: { date: string; scheduled: boolean; completed: boolean; value: number | null } | null }[];
  weekDays: string[];
  todayTasks: { id: string; title: string; kind: 'study' | 'project'; dueDate: string; priority: string; subtitle: string; link: string }[];
  upcomingExams: { id: string; name: string; date: string; startTime: string | null; location: string | null; subjectName: string; subjectColor: string; daysLeft: number; prepStatus: string }[];
  energy: { today: PhysicalCheckIn | null; average: number | null; series: { date: string; energy: number | null }[] };
  alerts: { id: string; type: string; title: string; body: string; priority: string; dueAt: string | null; link: string | null; createdAt: string }[];
  notes: QuickNote[];
  recentActivity: { id: string; kind: string; title: string; subtitle: string; at: string; link: string }[];
}
