import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Density = 'comfortable' | 'compact';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  expandedGroups: Record<string, boolean>;
  density: Density;
  commandOpen: boolean;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleGroup: (key: string) => void;
  setGroup: (key: string, open: boolean) => void;
  setDensity: (density: Density) => void;
  setCommandOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      expandedGroups: { salud: true, estudios: true, negocios: true, habitos: true },
      density: 'comfortable',
      commandOpen: false,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      toggleGroup: (key) => set({ expandedGroups: { ...get().expandedGroups, [key]: !get().expandedGroups[key] } }),
      setGroup: (key, open) => set({ expandedGroups: { ...get().expandedGroups, [key]: open } }),
      setDensity: (density) => set({ density }),
      setCommandOpen: (open) => set({ commandOpen: open }),
    }),
    {
      name: 'lifeos-ui',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        expandedGroups: state.expandedGroups,
        density: state.density,
      }),
    },
  ),
);
