import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { todayISO } from '@lifeos/shared';
import type { AppSettings, Meta, UserProfile } from './types';

export interface AppContextValue {
  settings: AppSettings;
  profile: UserProfile;
  meta: Meta;
  today: string;
  currency: string;
  locale: string;
  weekStartsOn: number;
  weightUnit: string;
  demo: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ settings, profile, meta, children }: { settings: AppSettings; profile: UserProfile; meta: Meta; children: ReactNode }) {
  const theme = settings.theme || 'teal';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const value = useMemo<AppContextValue>(() => {
    const tz = settings.timezone || 'Europe/Madrid';
    return {
      settings,
      profile,
      meta,
      today: todayISO(tz),
      currency: settings.currency || 'EUR',
      locale: settings.locale || 'es-ES',
      weekStartsOn: settings.weekStartsOn ?? 1,
      weightUnit: settings.weightUnit || 'kg',
      demo: Boolean(meta.demo),
    };
  }, [settings, profile, meta]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
