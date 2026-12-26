import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useUiStore } from '@/stores/ui';
import { GO_TO_ROUTES } from './shortcuts';

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

/**
 * Atajos globales: Ctrl+K (buscador, en CommandPalette), ? / F1 (ayuda),
 * G + letra (navegar), Ctrl+B (menú), Ctrl+Shift+D (densidad) y los de accesibilidad.
 * No se activan cuando escribes en un campo (salvo las combinaciones con Ctrl).
 */
export function useGlobalShortcuts(): void {
  const navigate = useNavigate();

  useEffect(() => {
    let gAt = 0;

    const onKey = (e: KeyboardEvent) => {
      const s = useUiStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const typing = isTyping(e.target);

      // Ctrl + Shift: accesibilidad e interfaz
      if (mod && e.shiftKey && !e.altKey) {
        const plus = e.code === 'Equal' || e.code === 'NumpadAdd' || key === '+' || key === '*';
        const minus = e.code === 'Minus' || e.code === 'NumpadSubtract' || key === '_';
        const zero = e.code === 'Digit0' || e.code === 'Numpad0' || key === ')';
        if (plus) {
          e.preventDefault();
          s.increaseTextScale();
          toast.message(`Tamaño del texto: ${Math.round(useUiStore.getState().textScale * 100)} %`);
          return;
        }
        if (minus) {
          e.preventDefault();
          s.decreaseTextScale();
          toast.message(`Tamaño del texto: ${Math.round(useUiStore.getState().textScale * 100)} %`);
          return;
        }
        if (zero) {
          e.preventDefault();
          s.setTextScale(1);
          toast.message('Tamaño del texto: 100 %');
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          const next = s.density === 'compact' ? 'comfortable' : 'compact';
          s.setDensity(next);
          toast.message(next === 'compact' ? 'Densidad compacta' : 'Densidad cómoda');
          return;
        }
        if (key === 'h') {
          e.preventDefault();
          const next = s.contrast === 'high' ? 'normal' : 'high';
          s.setContrast(next);
          toast.message(next === 'high' ? 'Alto contraste activado' : 'Contraste normal');
          return;
        }
        if (key === 'm') {
          e.preventDefault();
          const next = !s.reduceMotion;
          s.setReduceMotion(next);
          toast.message(next ? 'Animaciones reducidas' : 'Animaciones normales');
          return;
        }
      }

      // Ctrl sin Shift
      if (mod && !e.shiftKey && !e.altKey) {
        if (key === 'b') {
          e.preventDefault();
          s.toggleSidebar();
          return;
        }
        if (e.code === 'Slash' || e.key === '/') {
          e.preventDefault();
          s.setShortcutsOpen(true);
          return;
        }
      }

      if (typing) return;

      // Ayuda de atajos
      if (e.key === 'F1' || (e.key === '?' && !mod && !e.altKey)) {
        e.preventDefault();
        s.setShortcutsOpen(true);
        return;
      }

      // G seguida de una letra: navegación rápida
      if (!mod && !e.altKey && !e.shiftKey && key === 'g') {
        gAt = Date.now();
        return;
      }
      if (gAt && Date.now() - gAt < 1200 && !mod && !e.altKey) {
        gAt = 0;
        const to = GO_TO_ROUTES[key];
        if (to) {
          e.preventDefault();
          navigate(to);
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}
