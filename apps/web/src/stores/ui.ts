import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  expandedGroups: Record<string, boolean>;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  toggleGroup: (key: string) => void;
  setGroup: (key: string, open: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      expandedGroups: { salud: true, estudios: true, negocios: true, habitos: true },
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      toggleGroup: (key) => set({ expandedGroups: { ...get().expandedGroups, [key]: !get().expandedGroups[key] } }),
      setGroup: (key, open) => set({ expandedGroups: { ...get().expandedGroups, [key]: open } }),
    }),
    { name: 'lifeos-ui' },
  ),
);
