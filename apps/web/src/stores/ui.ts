import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Density = 'comfortable' | 'compact';
export type Contrast = 'normal' | 'high';
export const TEXT_SCALES = [1, 1.1, 1.25, 1.5] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  expandedGroups: Record<string, boolean>;
  density: Density;
  commandOpen: boolean;
  shortcutsOpen: boolean;
  textScale: TextScale;
  contrast: Contrast;
  reduceMotion: boolean;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleGroup: (key: string) => void;
  setGroup: (key: string, open: boolean) => void;
  setDensity: (density: Density) => void;
  setCommandOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setTextScale: (scale: TextScale) => void;
  increaseTextScale: () => void;
  decreaseTextScale: () => void;
  setContrast: (contrast: Contrast) => void;
  setReduceMotion: (reduce: boolean) => void;
  resetAccessibility: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      expandedGroups: { salud: true, estudios: true, negocios: true, habitos: true },
      density: 'comfortable',
      commandOpen: false,
      shortcutsOpen: false,
      textScale: 1,
      contrast: 'normal',
      reduceMotion: false,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      toggleGroup: (key) => set({ expandedGroups: { ...get().expandedGroups, [key]: !get().expandedGroups[key] } }),
      setGroup: (key, open) => set({ expandedGroups: { ...get().expandedGroups, [key]: open } }),
      setDensity: (density) => set({ density }),
      setCommandOpen: (open) => set({ commandOpen: open }),
      setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
      setTextScale: (textScale) => set({ textScale }),
      increaseTextScale: () => {
        const i = TEXT_SCALES.indexOf(get().textScale);
        set({ textScale: TEXT_SCALES[Math.min(TEXT_SCALES.length - 1, i + 1)] });
      },
      decreaseTextScale: () => {
        const i = TEXT_SCALES.indexOf(get().textScale);
        set({ textScale: TEXT_SCALES[Math.max(0, i - 1)] });
      },
      setContrast: (contrast) => set({ contrast }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      resetAccessibility: () => set({ textScale: 1, contrast: 'normal', reduceMotion: false }),
    }),
    {
      name: 'lifeos-ui',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        expandedGroups: state.expandedGroups,
        density: state.density,
        textScale: state.textScale,
        contrast: state.contrast,
        reduceMotion: state.reduceMotion,
      }),
      // Si se guardó un valor antiguo o desconocido, se usa el de por defecto.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<UiState>;
        const textScale = (TEXT_SCALES as readonly number[]).includes(saved.textScale as number) ? (saved.textScale as TextScale) : current.textScale;
        return { ...current, ...saved, textScale, contrast: saved.contrast === 'high' ? 'high' : 'normal', reduceMotion: Boolean(saved.reduceMotion) };
      },
    },
  ),
);
