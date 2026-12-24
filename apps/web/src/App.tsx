import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import { useApi } from '@/lib/hooks';
import { AppProvider } from '@/lib/app-context';
import type { AppSettings, Meta, UserProfile } from '@/lib/types';
import { Shell } from '@/components/layout/Shell';
import { Button } from '@/components/ui/button';
import Onboarding from '@/pages/Onboarding';
import Dashboard from '@/pages/Dashboard';
import SearchPage from '@/pages/SearchPage';
import NotFound from '@/pages/NotFound';
import CalendarPage from '@/pages/CalendarPage';
import NotificationsPage from '@/pages/NotificationsPage';
import SettingsPage from '@/pages/SettingsPage';
import HealthDashboard from '@/pages/health/HealthDashboard';
import WorkoutsPage from '@/pages/health/WorkoutsPage';
import WorkoutEditorPage from '@/pages/health/WorkoutEditorPage';
import ExercisesPage from '@/pages/health/ExercisesPage';
import NutritionPage from '@/pages/health/NutritionPage';
import BodyPage from '@/pages/health/BodyPage';
import CheckInPage from '@/pages/health/CheckInPage';
import StudiesDashboard from '@/pages/studies/StudiesDashboard';
import CoursesPage from '@/pages/studies/CoursesPage';
import ModulesPage from '@/pages/studies/ModulesPage';
import ModuleDetailPage from '@/pages/studies/ModuleDetailPage';
import StudyTasksPage from '@/pages/studies/StudyTasksPage';
import ExamsPage from '@/pages/studies/ExamsPage';
import StudySessionsPage from '@/pages/studies/StudySessionsPage';
import GradesPage from '@/pages/studies/GradesPage';
import BusinessDashboard from '@/pages/business/BusinessDashboard';
import ProjectsPage from '@/pages/business/ProjectsPage';
import ProjectDetailPage from '@/pages/business/ProjectDetailPage';
import FinancePage from '@/pages/business/FinancePage';
import InvestmentsPage from '@/pages/business/InvestmentsPage';
import HabitsDashboard from '@/pages/habits/HabitsDashboard';
import HabitTrackerPage from '@/pages/habits/HabitTrackerPage';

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
      <Routes>
        <Route path="/onboarding" element={onboarded ? <Navigate to="/" replace /> : <Onboarding />} />
        <Route element={onboarded ? <Shell /> : <Navigate to="/onboarding" replace />}>
          <Route index element={<Dashboard />} />
          <Route path="salud" element={<HealthDashboard />} />
          <Route path="salud/entrenamientos" element={<WorkoutsPage />} />
          <Route path="salud/entrenamientos/nuevo" element={<WorkoutEditorPage />} />
          <Route path="salud/entrenamientos/:id" element={<WorkoutEditorPage />} />
          <Route path="salud/ejercicios" element={<ExercisesPage />} />
          <Route path="salud/alimentacion" element={<NutritionPage />} />
          <Route path="salud/corporal" element={<BodyPage />} />
          <Route path="salud/estado" element={<CheckInPage />} />
          <Route path="estudios" element={<StudiesDashboard />} />
          <Route path="estudios/cursos" element={<CoursesPage />} />
          <Route path="estudios/modulos" element={<ModulesPage />} />
          <Route path="estudios/modulos/:id" element={<ModuleDetailPage />} />
          <Route path="estudios/tareas" element={<StudyTasksPage />} />
          <Route path="estudios/examenes" element={<ExamsPage />} />
          <Route path="estudios/sesiones" element={<StudySessionsPage />} />
          <Route path="estudios/calificaciones" element={<GradesPage />} />
          <Route path="negocios" element={<BusinessDashboard />} />
          <Route path="negocios/proyectos" element={<ProjectsPage />} />
          <Route path="negocios/proyectos/:id" element={<ProjectDetailPage />} />
          <Route path="negocios/finanzas" element={<FinancePage />} />
          <Route path="negocios/inversiones" element={<InvestmentsPage />} />
          <Route path="habitos" element={<HabitsDashboard />} />
          <Route path="habitos/tracker" element={<HabitTrackerPage />} />
          <Route path="calendario" element={<CalendarPage />} />
          <Route path="notificaciones" element={<NotificationsPage />} />
          <Route path="configuracion" element={<SettingsPage />} />
          <Route path="buscar" element={<SearchPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </AppProvider>
  );
}
