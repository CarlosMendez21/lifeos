import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, matchPath } from 'react-router-dom';
import {
  Apple,
  Bell,
  Briefcase,
  CalendarDays,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  Home,
  LayoutGrid,
  ListTodo,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Power,
  Ruler,
  Search,
  Settings,
  Timer,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDateLong, cn } from '@/lib/utils';
import { useApi, useApiMutation, useDebounced, INVALIDATE } from '@/lib/hooks';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { useUiStore } from '@/stores/ui';
import type { NotificationsResponse, SearchResponse } from '@/lib/types';
import { notificationMeta } from '@/lib/ui-maps';
import { Button } from '@/components/ui/button';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDateTimeLocal } from '@/lib/utils';

// ───────────────────────── Navegación ─────────────────────────

interface NavChild {
  to: string;
  label: string;
  end?: boolean;
}

interface NavEntry {
  key: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  base: string;
  children?: NavChild[];
}

const NAV_MAIN: NavEntry[] = [
  { key: 'inicio', label: 'Inicio', icon: Home, base: '/' },
  {
    key: 'salud',
    label: 'Salud',
    icon: HeartPulse,
    base: '/salud',
    children: [
      { to: '/salud', label: 'Resumen', end: true },
      { to: '/salud/entrenamientos', label: 'Entrenamientos' },
      { to: '/salud/ejercicios', label: 'Ejercicios' },
      { to: '/salud/alimentacion', label: 'Alimentación' },
      { to: '/salud/corporal', label: 'Seguimiento corporal' },
      { to: '/salud/estado', label: 'Estado físico' },
    ],
  },
  {
    key: 'estudios',
    label: 'Estudios y conocimientos',
    shortLabel: 'Estudios',
    icon: GraduationCap,
    base: '/estudios',
    children: [
      { to: '/estudios', label: 'Resumen', end: true },
      { to: '/estudios/cursos', label: 'Cursos y asignaturas' },
      { to: '/estudios/modulos', label: 'Módulos' },
      { to: '/estudios/tareas', label: 'Tareas' },
      { to: '/estudios/examenes', label: 'Exámenes' },
      { to: '/estudios/sesiones', label: 'Sesiones de estudio' },
      { to: '/estudios/calificaciones', label: 'Calificaciones' },
    ],
  },
  {
    key: 'negocios',
    label: 'Negocios / Business',
    shortLabel: 'Negocios',
    icon: Briefcase,
    base: '/negocios',
    children: [
      { to: '/negocios', label: 'Resumen', end: true },
      { to: '/negocios/proyectos', label: 'Proyectos' },
      { to: '/negocios/finanzas', label: 'Finanzas' },
      { to: '/negocios/inversiones', label: 'Inversiones' },
    ],
  },
  {
    key: 'habitos',
    label: 'Hábitos',
    icon: CheckCircle2,
    base: '/habitos',
    children: [
      { to: '/habitos', label: 'Resumen', end: true },
      { to: '/habitos/tracker', label: 'Habit tracker' },
    ],
  },
];

const NAV_UTIL: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/calendario', label: 'Calendario', icon: CalendarDays },
  { to: '/notificaciones', label: 'Notificaciones', icon: Bell },
];

const PAGE_META: { pattern: string; end?: boolean; title: string; crumbs: string[] }[] = [
  { pattern: '/', end: true, title: 'Inicio', crumbs: ['Inicio'] },
  { pattern: '/salud', end: true, title: 'Salud', crumbs: ['Salud'] },
  { pattern: '/salud/entrenamientos', end: true, title: 'Entrenamientos', crumbs: ['Salud', 'Entrenamientos'] },
  { pattern: '/salud/entrenamientos/nuevo', end: true, title: 'Nuevo entrenamiento', crumbs: ['Salud', 'Entrenamientos', 'Nuevo'] },
  { pattern: '/salud/entrenamientos/:id', title: 'Entrenamiento', crumbs: ['Salud', 'Entrenamientos', 'Detalle'] },
  { pattern: '/salud/ejercicios', title: 'Biblioteca de ejercicios', crumbs: ['Salud', 'Ejercicios'] },
  { pattern: '/salud/alimentacion', title: 'Alimentación', crumbs: ['Salud', 'Alimentación'] },
  { pattern: '/salud/corporal', title: 'Seguimiento corporal', crumbs: ['Salud', 'Corporal'] },
  { pattern: '/salud/estado', title: 'Estado físico', crumbs: ['Salud', 'Estado físico'] },
  { pattern: '/estudios', end: true, title: 'Estudios y conocimientos', crumbs: ['Estudios'] },
  { pattern: '/estudios/cursos', title: 'Cursos y asignaturas', crumbs: ['Estudios', 'Cursos'] },
  { pattern: '/estudios/modulos', end: true, title: 'Módulos', crumbs: ['Estudios', 'Módulos'] },
  { pattern: '/estudios/modulos/:id', title: 'Detalle del módulo', crumbs: ['Estudios', 'Módulos', 'Detalle'] },
  { pattern: '/estudios/tareas', title: 'Tareas de estudio', crumbs: ['Estudios', 'Tareas'] },
  { pattern: '/estudios/examenes', title: 'Exámenes', crumbs: ['Estudios', 'Exámenes'] },
  { pattern: '/estudios/sesiones', title: 'Sesiones de estudio', crumbs: ['Estudios', 'Sesiones'] },
  { pattern: '/estudios/calificaciones', title: 'Calificaciones', crumbs: ['Estudios', 'Calificaciones'] },
  { pattern: '/negocios', end: true, title: 'Negocios / Business', crumbs: ['Negocios'] },
  { pattern: '/negocios/proyectos', end: true, title: 'Proyectos', crumbs: ['Negocios', 'Proyectos'] },
  { pattern: '/negocios/proyectos/:id', title: 'Proyecto', crumbs: ['Negocios', 'Proyectos', 'Detalle'] },
  { pattern: '/negocios/finanzas', title: 'Finanzas', crumbs: ['Negocios', 'Finanzas'] },
  { pattern: '/negocios/inversiones', title: 'Inversiones', crumbs: ['Negocios', 'Inversiones'] },
  { pattern: '/habitos', end: true, title: 'Hábitos', crumbs: ['Hábitos'] },
  { pattern: '/habitos/tracker', title: 'Habit tracker', crumbs: ['Hábitos', 'Tracker'] },
  { pattern: '/calendario', title: 'Calendario', crumbs: ['Calendario'] },
  { pattern: '/notificaciones', title: 'Notificaciones', crumbs: ['Notificaciones'] },
  { pattern: '/configuracion', title: 'Configuración', crumbs: ['Configuración'] },
  { pattern: '/buscar', title: 'Búsqueda global', crumbs: ['Búsqueda'] },
];

function usePageMeta() {
  const { pathname } = useLocation();
  return useMemo(() => {
    for (const m of PAGE_META) {
      if (matchPath({ path: m.pattern, end: m.end ?? true }, pathname)) return m;
    }
    return { title: 'LifeOS', crumbs: ['LifeOS'] };
  }, [pathname]);
}

// ───────────────────────── Sidebar ─────────────────────────

function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/icons/icon-192.png"
      alt="LifeOS"
      draggable={false}
      className={cn(
        'shrink-0 rounded-xl object-cover shadow-[0_6px_18px_-8px_rgba(22,184,166,0.65)] ring-1 ring-white/10 transition-transform duration-300 ease-spring group-hover:-rotate-3 group-hover:scale-105',
        className,
      )}
    />
  );
}

function SidebarArt() {
  return (
    <div className="pointer-events-none relative mx-3 mb-3 h-[104px] overflow-hidden rounded-xl border border-line/50">
      <svg viewBox="0 0 240 110" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#123240" />
            <stop offset="100%" stopColor="#0a1620" />
          </linearGradient>
          <radialGradient id="sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFC27D" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#F2A65A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#17616d" />
            <stop offset="100%" stopColor="#0c2a33" />
          </linearGradient>
          <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f3c48" />
            <stop offset="100%" stopColor="#07171e" />
          </linearGradient>
        </defs>
        <rect width="240" height="110" fill="url(#sky)" />
        <circle cx="170" cy="54" r="40" fill="url(#sun)" />
        <circle cx="170" cy="54" r="15" fill="#F6B26B" />
        <path d="M0 98 L44 48 L78 78 L110 54 L150 92 L182 68 L240 102 L240 110 L0 110 Z" fill="url(#m1)" />
        <path d="M44 48 L56 61 L49 60 L44 66 L38 58 L34 56 Z" fill="#bfe9ec" opacity="0.35" />
        <path d="M0 109 L38 74 L72 99 L102 79 L146 107 L188 88 L240 108 L240 110 L0 110 Z" fill="url(#m2)" />
      </svg>
    </div>
  );
}

function SidebarContent({ collapsed, onNavigate, onClose }: { collapsed: boolean; onNavigate?: () => void; onClose?: () => void }) {
  const { pathname } = useLocation();
  const { expandedGroups, toggleGroup, toggleSidebar } = useUiStore();
  const { meta } = useApp();
  const [quitBusy, setQuitBusy] = useState(false);
  const [closed, setClosed] = useState(false);

  const quitApp = async () => {
    if (quitBusy) return;
    setQuitBusy(true);
    try {
      await api.post('/api/shutdown');
    } catch {
      // Si el servidor ya no responde, la app está cerrada igualmente.
    }
    setClosed(true);
  };

  const isGroupActive = (entry: NavEntry) => pathname === entry.base || pathname.startsWith(`${entry.base}/`);

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-center gap-2.5 px-4 pb-3 pt-4', collapsed && 'justify-center px-2')}>
        <Link to="/" onClick={onNavigate} className="group flex min-w-0 items-center gap-2.5" title="LifeOS — Inicio">
          <LogoMark className="size-9 shrink-0" />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block text-[19px] font-semibold tracking-tight text-fg">LifeOS</span>
              <span className="block text-[11px] text-muted">Personal Dashboard</span>
            </span>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={onClose ?? toggleSidebar}
            className="ml-auto rounded-lg p-1.5 text-muted transition-colors hover:bg-elevated hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            aria-label={onClose ? 'Cerrar menú' : 'Contraer menú'}
            title={onClose ? 'Cerrar menú' : 'Contraer menú'}
          >
            {onClose ? <X className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        )}
      </div>

      {collapsed && (
        <button
          type="button"
          onClick={toggleSidebar}
          className="mx-auto mb-2 rounded-lg p-2 text-muted transition-colors hover:bg-elevated hover:text-fg"
          aria-label="Expandir menú"
          title="Expandir menú"
        >
          <PanelLeftOpen className="size-4" />
        </button>
      )}

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-2">
        <ul className="space-y-1">
          {NAV_MAIN.map((entry) => {
            const Icon = entry.icon;
            const active = isGroupActive(entry);
            if (!entry.children) {
              return (
                <li key={entry.key}>
                  <NavLink
                    to={entry.base}
                    end
                    onClick={onNavigate}
                    title={collapsed ? entry.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-smooth',
                        collapsed && 'justify-center px-2',
                        isActive
                          ? 'border-primary/25 bg-gradient-to-r from-primary/25 to-primary/5 text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]'
                          : 'border-transparent text-muted hover:translate-x-0.5 hover:bg-elevated/70 hover:text-fg',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px_rgb(var(--c-primary)/0.8)]" />}
                        <Icon className={cn('size-[19px] shrink-0 transition-all duration-200 ease-spring', isActive ? 'scale-105 text-primary' : 'text-muted group-hover:scale-110 group-hover:text-fg')} />
                        {!collapsed && <span className="truncate">{entry.label}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            }

            const open = collapsed ? false : expandedGroups[entry.key] ?? true;
            const summary = entry.children[0];
            if (collapsed) {
              return (
                <li key={entry.key}>
                  <NavLink
                    to={summary.to}
                    end
                    onClick={onNavigate}
                    title={entry.label}
                    className={cn(
                      'flex items-center justify-center rounded-xl border px-2 py-2.5 transition-all',
                      active ? 'border-primary/25 bg-primary/15 text-primary' : 'border-transparent text-muted hover:bg-elevated/70 hover:text-fg',
                    )}
                  >
                    <Icon className="size-[19px] shrink-0" />
                  </NavLink>
                </li>
              );
            }

            return (
              <li key={entry.key}>
                <button
                  type="button"
                  onClick={() => toggleGroup(entry.key)}
                  aria-expanded={open}
                  className={cn(
                    'group relative flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ease-smooth',
                    active
                      ? 'border-primary/25 bg-gradient-to-r from-primary/25 to-primary/5 text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]'
                      : 'border-transparent text-muted hover:translate-x-0.5 hover:bg-elevated/70 hover:text-fg',
                  )}
                >
                  {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px_rgb(var(--c-primary)/0.8)]" />}
                  <Icon className={cn('size-[19px] shrink-0 transition-all duration-200 ease-spring', active ? 'scale-105 text-primary' : 'text-muted group-hover:scale-110 group-hover:text-fg')} />
                  <span className="min-w-0 flex-1 truncate leading-tight">{entry.label}</span>
                  <ChevronRight className={cn('size-4 shrink-0 text-muted transition-transform duration-300 ease-smooth', open && 'rotate-90')} />
                </button>
                {open && (
                  <ul className="mb-1 ml-[21px] mt-1 origin-top animate-fade-in space-y-0.5 border-l border-line/60 pl-3">
                    {entry.children.map((child) => (
                      <li key={child.to}>
                        <NavLink
                          to={child.to}
                          end={child.end}
                          onClick={onNavigate}
                          className={({ isActive }) =>
                            cn(
                              'relative flex items-center rounded-lg px-3 py-1.5 text-[13px] transition-all duration-200 ease-smooth',
                              isActive ? 'bg-elevated/70 font-medium text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]' : 'text-muted hover:translate-x-0.5 hover:bg-elevated/40 hover:text-fg',
                            )
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <span className={cn('absolute -left-[17px] size-1.5 rounded-full transition-all duration-300 ease-spring', isActive ? 'scale-125 bg-primary shadow-[0_0_8px_rgb(var(--c-primary)/0.9)]' : 'bg-line')} />
                              {child.label}
                            </>
                          )}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>

        <div className="my-3 h-px bg-line/60" />

        <ul className="space-y-1">
          {NAV_UTIL.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-smooth',
                      collapsed && 'justify-center px-2',
                      isActive ? 'border-primary/25 bg-gradient-to-r from-primary/25 to-primary/5 text-fg' : 'border-transparent text-muted hover:translate-x-0.5 hover:bg-elevated/70 hover:text-fg',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px_rgb(var(--c-primary)/0.8)]" />}
                      <Icon className={cn('size-[19px] shrink-0 transition-all duration-200 ease-spring', isActive ? 'scale-105 text-primary' : 'text-muted group-hover:scale-110 group-hover:text-fg')} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      {!collapsed && <SidebarArt />}

      <div className="border-t border-line/60 px-3 py-3">
        <NavLink
          to="/configuracion"
          onClick={onNavigate}
          title={collapsed ? 'Configuración' : undefined}
          className={({ isActive }) =>
            cn(
              'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 ease-smooth',
              collapsed && 'justify-center px-2',
              isActive ? 'border-primary/25 bg-primary/15 text-fg' : 'border-transparent text-muted hover:translate-x-0.5 hover:bg-elevated/70 hover:text-fg',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px_rgb(var(--c-primary)/0.8)]" />}
              <Settings className={cn('size-[19px] shrink-0 transition-all duration-200 ease-spring', isActive ? 'scale-105 text-primary' : 'text-muted group-hover:rotate-45 group-hover:text-fg')} />
              {!collapsed && <span>Configuración</span>}
            </>
          )}
        </NavLink>
        {meta.packaged && (
          <button
            type="button"
            onClick={quitApp}
            disabled={quitBusy}
            title={collapsed ? 'Salir de LifeOS' : 'Cierra el servidor local y la aplicación'}
            className={cn(
              'mt-1 flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium text-muted transition-all duration-200 ease-smooth hover:-translate-y-px hover:border-danger/25 hover:bg-danger/10 hover:text-danger active:translate-y-0 disabled:opacity-60',
              collapsed && 'justify-center px-2',
            )}
          >
            <Power className="size-[19px] shrink-0" />
            {!collapsed && <span>Salir de LifeOS</span>}
          </button>
        )}
      </div>
      {closed && (
        <div className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center p-6 text-center" style={{ backgroundColor: 'rgb(var(--c-bg))' }}>
          <div className="max-w-sm animate-rise">
            <LogoMark className="mx-auto size-16" />
            <h2 className="mt-4 text-xl font-semibold text-fg">LifeOS se ha cerrado</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Ya puedes cerrar esta ventana del navegador. Todos tus datos están guardados en <code className="rounded bg-elevated px-1">data/lifeos.db</code>.</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Búsqueda global ─────────────────────────

function GlobalSearch() {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounced(q.trim(), 220);
  const { data, isFetching } = useApi<SearchResponse>(debounced.length >= 2 ? `/api/search?q=${encodeURIComponent(debounced)}` : null);

  useEffect(() => {
    setQ('');
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const go = () => {
    const term = q.trim();
    if (term.length < 2) return;
    setOpen(false);
    navigate(`/buscar?q=${encodeURIComponent(term)}`);
  };

  const groups = useMemo(() => {
    if (!data?.groups) return [];
    const seen: string[] = [];
    const out: { category: string; items: SearchResponse['groups'][number]['items'] }[] = [];
    for (const g of data.groups) {
      if (out.length >= 4) break;
      out.push({ category: g.category, items: g.items.slice(0, 3) });
      seen.push(g.category);
    }
    return out;
  }, [data]);

  return (
    <div ref={containerRef} className="relative hidden w-full max-w-[420px] md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') go();
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder="Buscar en toda la app..."
        aria-label="Búsqueda global"
        className="h-10 w-full rounded-xl border border-line/80 bg-card/80 pl-9 pr-16 text-sm text-fg placeholder:text-muted/70 transition-colors focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[10px] text-muted lg:block">Enter</kbd>

      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-12 z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-card p-2 shadow-pop animate-fade-in scrollbar-thin">
          {isFetching && !data && <p className="px-3 py-4 text-center text-xs text-muted">Buscando…</p>}
          {data && data.total === 0 && <p className="px-3 py-4 text-center text-xs text-muted">Sin resultados para «{data.query}».</p>}
          {groups.map((g) => (
            <div key={g.category} className="mb-1">
              <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{g.category}</p>
              {g.items.map((item) => (
                <button
                  key={`${g.category}-${item.id}`}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate(item.link);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors hover:bg-elevated"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{item.title}</span>
                    {item.subtitle && <span className="block truncate text-[11px] text-muted">{item.subtitle}</span>}
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted" />
                </button>
              ))}
            </div>
          ))}
          {data && data.total > 0 && (
            <button type="button" onClick={go} className="mt-1 w-full rounded-lg border border-line/60 px-3 py-2 text-center text-xs font-medium text-primary transition-colors hover:bg-elevated">
              Ver todos los resultados ({data.total})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Notificaciones ─────────────────────────

function NotificationsBell() {
  const { settings, today } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data } = useApi<NotificationsResponse>('/api/notifications?limit=30', { refetchInterval: 60000 });
  const invalidate = useApiMutation<any, { id: string; read?: boolean; dismissed?: boolean }>((vars) => {
    const { id, ...body } = vars;
    return import('@/lib/api').then((m) => m.api.patch(`/api/notifications/${id}`, body));
  }, { invalidate: ['/api/notifications', '/api/dashboard'] });
  const readAll = useApiMutation(() => import('@/lib/api').then((m) => m.api.post('/api/notifications/read-all')), {
    invalidate: ['/api/notifications', '/api/dashboard'],
    successMessage: 'Todas las notificaciones marcadas como leídas',
  });

  // Notificaciones del sistema operativo (solo con la aplicación abierta y permiso concedido).
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!data) return;
    const canNotify = Boolean(settings.browserNotifications) && typeof Notification !== 'undefined' && Notification.permission === 'granted';
    const items = (data.items ?? []).filter((n) => !n.readAt && !n.dismissedAt);
    const KEY = 'lifeos-seen-notifications';
    let stored: string[] = [];
    try {
      stored = JSON.parse(localStorage.getItem(KEY) || '[]');
    } catch {
      stored = [];
    }
    const seen = new Set(stored);
    // El primer lote siempre se marca como visto, aunque ahora mismo las notificaciones
    // del sistema estén desactivadas: así activarlas después no muestra avisos antiguos.
    const isFirst = firstLoad.current;
    firstLoad.current = false;
    for (const n of items) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      if (isFirst || !canNotify) continue;
      try {
        new Notification(n.title, { body: n.body, tag: n.id });
      } catch {
        // El navegador puede bloquear la notificación; no es crítico.
      }
    }
    localStorage.setItem(KEY, JSON.stringify([...seen].slice(-150)));
  }, [data, settings.browserNotifications]);

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative flex size-9 items-center justify-center rounded-xl border border-transparent text-muted transition-colors hover:border-line hover:bg-elevated hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          aria-label={`Notificaciones${unread > 0 ? ` (${unread} sin leer)` : ''}`}
        >
          <Bell className="size-[19px]" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-[17px] animate-badge-pop items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-[17px] text-white shadow-[0_0_10px_rgb(var(--c-danger)/0.6)]">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(380px,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-line/60 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-fg">Notificaciones</p>
            <p className="text-[11px] text-muted">{unread > 0 ? `${unread} sin leer` : 'Estás al día'}</p>
          </div>
          {unread > 0 && (
            <Button variant="ghost" size="sm" onClick={() => readAll.mutate(undefined as never)} loading={readAll.isPending} title="Marcar todas como leídas">
              <CheckCheck />
              Leídas
            </Button>
          )}
        </div>
        <div className="scrollbar-thin max-h-[380px] overflow-y-auto p-1.5">
          {items.length === 0 && (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto mb-2 size-6 text-muted/60" />
              <p className="text-sm font-medium text-fg">Sin notificaciones</p>
              <p className="mt-1 text-xs text-muted">Aquí verás exámenes próximos, tareas, vencimientos y recordatorios.</p>
            </div>
          )}
          {items.slice(0, 12).map((n) => {
            const meta = notificationMeta(n.type);
            const Icon = meta.icon;
            return (
              <div key={n.id} className={cn('group relative flex gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-elevated/70', !n.readAt && 'bg-primary/[0.06]')}>
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}>
                  <Icon className="size-4" />
                </span>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    setOpen(false);
                    invalidate.mutate({ id: n.id, read: true });
                    if (n.link) navigate(n.link);
                  }}
                >
                  <p className={cn('truncate text-[13px] leading-tight', n.readAt ? 'text-muted' : 'font-medium text-fg')}>{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">{n.body}</p>
                </button>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-[10px] tabular-nums text-muted">{formatDateTimeLocal(n.createdAt, settings.timezone)}</span>
                  <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    {!n.readAt && (
                      <button type="button" className="rounded-md p-1 text-muted hover:bg-elevated hover:text-fg" title="Marcar como leída" onClick={() => invalidate.mutate({ id: n.id, read: true })}>
                        <Check className="size-3.5" />
                      </button>
                    )}
                    <button type="button" className="rounded-md p-1 text-muted hover:bg-elevated hover:text-danger" title="Descartar" onClick={() => invalidate.mutate({ id: n.id, dismissed: true })}>
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="border-t border-line/60 p-1.5">
          <Link to="/notificaciones" onClick={() => setOpen(false)} className="flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-elevated">
            Ver centro de notificaciones
            <ChevronRight className="size-3.5" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ───────────────────────── Topbar ─────────────────────────

const QUICK_LINKS: { to: string; label: string; icon: LucideIcon; color: string }[] = [
  { to: '/salud/entrenamientos/nuevo', label: 'Entrenamiento', icon: Dumbbell, color: '#16B8A6' },
  { to: '/salud/alimentacion?new=1', label: 'Comida', icon: Apple, color: '#34C98A' },
  { to: '/salud/corporal?new=1', label: 'Medida corporal', icon: Ruler, color: '#38BDF8' },
  { to: '/salud/estado', label: 'Check-in de estado físico', icon: HeartPulse, color: '#F472B6' },
  { to: '/estudios/sesiones?new=1', label: 'Sesión de estudio', icon: Timer, color: '#F5B942' },
  { to: '/estudios/tareas?new=1', label: 'Tarea de estudio', icon: ListTodo, color: '#F5B942' },
  { to: '/estudios/examenes?new=1', label: 'Examen', icon: GraduationCap, color: '#F2A65A' },
  { to: '/negocios/proyectos?new=1', label: 'Proyecto', icon: FolderKanban, color: '#38BDF8' },
  { to: '/negocios/finanzas?new=1', label: 'Movimiento financiero', icon: Wallet, color: '#34C98A' },
  { to: '/negocios/inversiones?new=1', label: 'Operación de inversión', icon: TrendingUp, color: '#A78BFA' },
  { to: '/habitos?new=1', label: 'Hábito', icon: CheckCircle2, color: '#16B8A6' },
  { to: '/calendario?new=1', label: 'Evento en el calendario', icon: CalendarDays, color: '#A78BFA' },
];

function Topbar() {
  const meta = usePageMeta();
  const { profile, today, demo, settings } = useApp();
  const navigate = useNavigate();
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line/60 bg-bg/80 px-4 shadow-[0_10px_30px_-24px_rgb(0_0_0/0.9)] backdrop-blur-xl sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        className="flex size-9 items-center justify-center rounded-xl text-muted hover:bg-elevated hover:text-fg lg:hidden"
        aria-label="Abrir menú"
      >
        <Menu className="size-5" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h2 key={meta.title} className="animate-fade-in truncate text-[15px] font-semibold text-fg">
            {meta.title}
          </h2>
          {demo && <span className="rounded-md border border-secondary/40 bg-secondary/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-secondary">DEMO</span>}
        </div>
        <nav aria-label="Ruta de navegación" className="flex items-center gap-1 truncate text-[11px] text-muted">
          {meta.crumbs.map((c, i) => (
            <span key={`${c}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3 opacity-60" />}
              <span className={i === meta.crumbs.length - 1 ? 'text-fg/80' : ''}>{c}</span>
            </span>
          ))}
        </nav>
      </div>

      <GlobalSearch />

      <Link to="/buscar" className="flex size-9 items-center justify-center rounded-xl text-muted hover:bg-elevated hover:text-fg md:hidden" aria-label="Buscar">
        <Search className="size-[19px]" />
      </Link>

      <span className="hidden whitespace-nowrap text-xs text-muted 2xl:block">{formatDateLong(today)}</span>

      <Popover>
        <PopoverTrigger asChild>
          <Button size="sm" className="h-9 px-3">
            <Plus />
            <span className="hidden sm:inline">Nuevo registro</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(300px,calc(100vw-1.5rem))] p-1.5">
          <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">Crear registro</p>
          <div className="grid grid-cols-1 gap-0.5">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <PopoverClose asChild key={item.to}>
                  <Link to={item.to} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg transition-colors hover:bg-elevated">
                    <span className="flex size-7 items-center justify-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${item.color} 16%, transparent)`, color: item.color }}>
                      <Icon className="size-4" />
                    </span>
                    {item.label}
                  </Link>
                </PopoverClose>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <NotificationsBell />

      <Link
        to="/configuracion"
        title="Perfil y configuración"
        className="hidden size-9 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-xs font-semibold text-primary transition-all duration-200 ease-spring hover:-translate-y-px hover:scale-105 hover:shadow-glow sm:flex"
        style={{ backgroundColor: `${settings.theme ? 'rgb(var(--c-primary) / 0.15)' : ''}` }}
      >
        {profile.name ? profile.name.trim().slice(0, 1).toUpperCase() : 'L'}
      </Link>
      <button type="button" className="sr-only" onClick={() => navigate('/')}>
        Inicio
      </button>
    </header>
  );
}

// ───────────────────────── Shell ─────────────────────────

export function Shell() {
  const { sidebarCollapsed, mobileNavOpen, setMobileNavOpen } = useUiStore();
  const location = useLocation();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, setMobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen, setMobileNavOpen]);

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -right-40 -top-52 size-[560px] animate-float rounded-full bg-primary/[0.09] blur-[130px]" />
        <div className="absolute -bottom-56 -left-36 size-[460px] animate-float rounded-full bg-info/[0.06] blur-[130px] [animation-delay:-9s]" />
      </div>
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden border-r border-line/70 bg-sidebar/95 shadow-[10px_0_40px_-24px_rgb(0_0_0/0.9)] backdrop-blur-xl transition-[width] duration-300 ease-smooth lg:block',
          sidebarCollapsed ? 'w-[78px]' : 'w-[268px]',
        )}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <div className="absolute inset-0 animate-overlay-in bg-black/65 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[284px] animate-slide-in-left flex-col border-r border-line bg-sidebar shadow-pop">
            <SidebarContent collapsed={false} onNavigate={() => setMobileNavOpen(false)} onClose={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      <div className={cn('relative z-10 flex min-h-screen flex-col transition-[padding] duration-300 ease-smooth', sidebarCollapsed ? 'lg:pl-[78px]' : 'lg:pl-[268px]')}>
        <Topbar />
        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
        <footer className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-2 px-4 pb-5 pt-2 text-[11px] text-muted sm:px-6 lg:px-8">
          <span>LifeOS · datos locales en tu ordenador · sin telemetría</span>
          <span className="inline-flex items-center gap-1.5">
            <LayoutGrid className="size-3" /> Local-first · SQLite
          </span>
        </footer>
      </div>
    </div>
  );
}

void toast;
void INVALIDATE;
