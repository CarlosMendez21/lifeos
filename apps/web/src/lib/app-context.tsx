import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { todayISO } from '@lifeos/shared';
import type { AppSettings, Meta, UserProfile } from './types';
import { api } from './api';
import { useUiStore } from '@/stores/ui';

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

  const density = useUiStore((s) => s.density);
  useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);

  // Accesibilidad: tamaño del texto, alto contraste y movimiento reducido (se recuerdan en este dispositivo).
  const textScale = useUiStore((s) => s.textScale);
  useEffect(() => {
    document.documentElement.style.zoom = textScale === 1 ? '' : String(textScale);
    // El zoom no ajusta las unidades vh/vw: los elementos que usan el tamaño de la ventana dividen por esta variable.
    document.documentElement.style.setProperty('--ui-zoom', String(textScale));
  }, [textScale]);

  const contrast = useUiStore((s) => s.contrast);
  useEffect(() => {
    if (contrast === 'high') document.documentElement.dataset.contrast = 'high';
    else delete document.documentElement.dataset.contrast;
  }, [contrast]);

  const reduceMotion = useUiStore((s) => s.reduceMotion);
  useEffect(() => {
    if (reduceMotion) document.documentElement.dataset.motion = 'reduced';
    else delete document.documentElement.dataset.motion;
  }, [reduceMotion]);

  // App de escritorio: avisa de que la ventana sigue abierta. Si deja de avisar, el servidor se apaga.
  useEffect(() => {
    if (!meta.packaged) return;
    const ping = () => {
      void api.post('/api/presence').catch(() => {});
    };
    ping();
    const id = window.setInterval(ping, 20_000);
    return () => window.clearInterval(id);
  }, [meta.packaged]);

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
