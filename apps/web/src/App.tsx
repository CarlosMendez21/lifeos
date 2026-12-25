import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import { useApi } from '@/lib/hooks';
import { AppProvider } from '@/lib/app-context';
import type { AppSettings, Meta, UserProfile } from '@/lib/types';
import { Shell } from '@/components/layout/Shell';
import { Button } from '@/components/ui/button';

// Las páginas se cargan bajo demanda: la primera pantalla abre antes.
const Onboarding = lazy(() => import('@/pages/Onboarding'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const NotFound = lazy(() => import('@/pages/NotFound'));
const CalendarPage = lazy(() => import('@/pages/CalendarPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const HealthDashboard = lazy(() => import('@/pages/health/HealthDashboard'));
const WorkoutsPage = lazy(() => import('@/pages/health/WorkoutsPage'));
const WorkoutEditorPage = lazy(() => import('@/pages/health/WorkoutEditorPage'));
const ExercisesPage = lazy(() => import('@/pages/health/ExercisesPage'));
const NutritionPage = lazy(() => import('@/pages/health/NutritionPage'));
const BodyPage = lazy(() => import('@/pages/health/BodyPage'));
const CheckInPage = lazy(() => import('@/pages/health/CheckInPage'));
const StudiesDashboard = lazy(() => import('@/pages/studies/StudiesDashboard'));
const CoursesPage = lazy(() => import('@/pages/studies/CoursesPage'));
const ModulesPage = lazy(() => import('@/pages/studies/ModulesPage'));
const ModuleDetailPage = lazy(() => import('@/pages/studies/ModuleDetailPage'));
const StudyTasksPage = lazy(() => import('@/pages/studies/StudyTasksPage'));
const ExamsPage = lazy(() => import('@/pages/studies/ExamsPage'));
const StudySessionsPage = lazy(() => import('@/pages/studies/StudySessionsPage'));
const GradesPage = lazy(() => import('@/pages/studies/GradesPage'));
const BusinessDashboard = lazy(() => import('@/pages/business/BusinessDashboard'));
const ProjectsPage = lazy(() => import('@/pages/business/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('@/pages/business/ProjectDetailPage'));
const FinancePage = lazy(() => import('@/pages/business/FinancePage'));
const InvestmentsPage = lazy(() => import('@/pages/business/InvestmentsPage'));
const HabitsDashboard = lazy(() => import('@/pages/habits/HabitsDashboard'));
const HabitTrackerPage = lazy(() => import('@/pages/habits/HabitTrackerPage'));

function FullScreenMessage({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-40 size-[460px] animate-float rounded-full bg-primary/[0.10] blur-[120px]" />
        <div className="absolute -bottom-44 -left-28 size-[400px] animate-float rounded-full bg-info/[0.07] blur-[120px] [animation-delay:-8s]" />
      </div>
      <div className="card-surface relative w-full max-w-md animate-rise rounded-2xl border border-line/80 bg-card/95 p-7 text-center shadow-pop backdrop-blur-xl">
        {error ? (
          <>
            <p className="text-base font-semibold text-fg">No se pudo iniciar LifeOS</p>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <Button className="mt-4" onClick={onRetry}>
              <RefreshCw /> Reintentar
            </Button>
          </>
        ) : (
          <>
            <div className="relative mx-auto flex size-16 items-center justify-center">
              <span className="absolute inset-0 animate-pulse rounded-2xl border border-primary/25 bg-primary/10" />
              <img src="/icons/icon-192.png" alt="" className="relative size-11 rounded-xl object-cover shadow-[0_8px_22px_-10px_rgba(22,184,166,0.7)] ring-1 ring-white/10" />
            </div>
            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
              <Loader2 className="size-4 animate-spin text-primary" />
              Cargando LifeOS…
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function PageFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-muted">
      <Loader2 className="size-4 animate-spin text-primary" />
      Cargando…
    </div>
  );
}

export default function App() {
  const settingsQ = useApi<AppSettings>('/api/settings');
  const profileQ = useApi<UserProfile>('/api/profile');
  const metaQ = useApi<Meta>('/api/meta');

  if (settingsQ.isLoading || profileQ.isLoading || metaQ.isLoading) return <FullScreenMessage />;
  if (settingsQ.isError || profileQ.isError || metaQ.isError || !settingsQ.data || !profileQ.data || !metaQ.data) {
    return (
      <FullScreenMessage
        error="Comprueba que el servidor local de LifeOS esté en marcha (npm start o npm run dev) y vuelve a intentarlo."
        onRetry={() => {
          settingsQ.refetch();
          profileQ.refetch();
          metaQ.refetch();
        }}
      />
    );
  }

  const onboarded = settingsQ.data.onboardingCompleted;

  return (
    <AppProvider settings={settingsQ.data} profile={profileQ.data} meta={metaQ.data}>
      <Suspense fallback={<FullScreenMessage />}>
        <Routes>
          <Route path="/onboarding" element={onboarded ? <Navigate to="/" replace /> : <Onboarding />} />
          <Route element={onboarded ? <Shell /> : <Navigate to="/onboarding" replace />}>
            <Route index element={<Suspense fallback={<PageFallback />}><Dashboard /></Suspense>} />
            <Route path="salud" element={<Suspense fallback={<PageFallback />}><HealthDashboard /></Suspense>} />
            <Route path="salud/entrenamientos" element={<Suspense fallback={<PageFallback />}><WorkoutsPage /></Suspense>} />
            <Route path="salud/entrenamientos/nuevo" element={<Suspense fallback={<PageFallback />}><WorkoutEditorPage /></Suspense>} />
            <Route path="salud/entrenamientos/:id" element={<Suspense fallback={<PageFallback />}><WorkoutEditorPage /></Suspense>} />
            <Route path="salud/ejercicios" element={<Suspense fallback={<PageFallback />}><ExercisesPage /></Suspense>} />
            <Route path="salud/alimentacion" element={<Suspense fallback={<PageFallback />}><NutritionPage /></Suspense>} />
            <Route path="salud/corporal" element={<Suspense fallback={<PageFallback />}><BodyPage /></Suspense>} />
            <Route path="salud/estado" element={<Suspense fallback={<PageFallback />}><CheckInPage /></Suspense>} />
            <Route path="estudios" element={<Suspense fallback={<PageFallback />}><StudiesDashboard /></Suspense>} />
            <Route path="estudios/cursos" element={<Suspense fallback={<PageFallback />}><CoursesPage /></Suspense>} />
            <Route path="estudios/modulos" element={<Suspense fallback={<PageFallback />}><ModulesPage /></Suspense>} />
            <Route path="estudios/modulos/:id" element={<Suspense fallback={<PageFallback />}><ModuleDetailPage /></Suspense>} />
            <Route path="estudios/tareas" element={<Suspense fallback={<PageFallback />}><StudyTasksPage /></Suspense>} />
            <Route path="estudios/examenes" element={<Suspense fallback={<PageFallback />}><ExamsPage /></Suspense>} />
            <Route path="estudios/sesiones" element={<Suspense fallback={<PageFallback />}><StudySessionsPage /></Suspense>} />
            <Route path="estudios/calificaciones" element={<Suspense fallback={<PageFallback />}><GradesPage /></Suspense>} />
            <Route path="negocios" element={<Suspense fallback={<PageFallback />}><BusinessDashboard /></Suspense>} />
            <Route path="negocios/proyectos" element={<Suspense fallback={<PageFallback />}><ProjectsPage /></Suspense>} />
            <Route path="negocios/proyectos/:id" element={<Suspense fallback={<PageFallback />}><ProjectDetailPage /></Suspense>} />
            <Route path="negocios/finanzas" element={<Suspense fallback={<PageFallback />}><FinancePage /></Suspense>} />
            <Route path="negocios/inversiones" element={<Suspense fallback={<PageFallback />}><InvestmentsPage /></Suspense>} />
            <Route path="habitos" element={<Suspense fallback={<PageFallback />}><HabitsDashboard /></Suspense>} />
            <Route path="habitos/tracker" element={<Suspense fallback={<PageFallback />}><HabitTrackerPage /></Suspense>} />
            <Route path="calendario" element={<Suspense fallback={<PageFallback />}><CalendarPage /></Suspense>} />
            <Route path="notificaciones" element={<Suspense fallback={<PageFallback />}><NotificationsPage /></Suspense>} />
            <Route path="configuracion" element={<Suspense fallback={<PageFallback />}><SettingsPage /></Suspense>} />
            <Route path="buscar" element={<Suspense fallback={<PageFallback />}><SearchPage /></Suspense>} />
            <Route path="*" element={<Suspense fallback={<PageFallback />}><NotFound /></Suspense>} />
          </Route>
        </Routes>
      </Suspense>
    </AppProvider>
  );
}
