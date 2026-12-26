import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRight, CornerDownLeft, Search } from 'lucide-react';
import { useApi, useDebounced } from '@/lib/hooks';
import { useUiStore } from '@/stores/ui';
import type { SearchResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

const QUICK_LINKS: { label: string; to: string; hint: string }[] = [
  { label: 'Inicio', to: '/', hint: 'Dashboard general' },
  { label: 'Salud', to: '/salud', hint: 'Entrenamientos, alimentación, medidas' },
  { label: 'Estudios', to: '/estudios', hint: 'Cursos, módulos, exámenes' },
  { label: 'Negocios', to: '/negocios', hint: 'Proyectos, finanzas, inversiones' },
  { label: 'Hábitos', to: '/habitos', hint: 'Tracker y estadísticas' },
  { label: 'Calendario', to: '/calendario', hint: 'Eventos y vencimientos' },
  { label: 'Notificaciones', to: '/notificaciones', hint: 'Centro de avisos' },
  { label: 'Configuración', to: '/configuracion', hint: 'Perfil y preferencias' },
];

interface Entry {
  key: string;
  group: string;
  title: string;
  subtitle?: string;
  to: string;
  action?: () => void;
}

/**
 * Buscador global tipo comando: se abre con Ctrl+K (o Cmd+K), agrupa los resultados
 * por módulo y permite moverse con las flechas y abrir con Enter.
 */
export function CommandPalette() {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const debounced = useDebounced(q.trim(), 180);
  const { data, isFetching } = useApi<SearchResponse>(open && debounced.length >= 2 ? `/api/search?q=${encodeURIComponent(debounced)}` : null);

  useEffect(() => {
    if (!open) {
      setQ('');
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useUiStore.getState().commandOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const entries = useMemo<Entry[]>(() => {
    if (debounced.length < 2) {
      const nav: Entry[] = QUICK_LINKS.map((l) => ({ key: `nav-${l.to}`, group: 'Ir a', title: l.label, subtitle: l.hint, to: l.to }));
      const actions: Entry[] = [
        { key: 'action-shortcuts', group: 'Acciones', title: 'Ver atajos de teclado', subtitle: '? o F1', to: '#', action: () => setShortcutsOpen(true) },
        { key: 'action-a11y', group: 'Acciones', title: 'Ajustes de accesibilidad', subtitle: 'Tamaño de texto, contraste, movimiento', to: '/configuracion?tab=accesibilidad' },
      ];
      return [...nav, ...actions];
    }
    const out: Entry[] = [];
    for (const g of data?.groups ?? []) {
      for (const item of g.items.slice(0, 6)) {
        out.push({ key: `${g.category}-${item.id}`, group: g.category, title: item.title, subtitle: item.subtitle ?? undefined, to: item.link });
      }
    }
    return out;
  }, [debounced, data, setShortcutsOpen]);

  const groups = useMemo(() => {
    const out: { name: string; items: { entry: Entry; index: number }[] }[] = [];
    entries.forEach((entry, index) => {
      const last = out[out.length - 1];
      if (last && last.name === entry.group) last.items.push({ entry, index });
      else out.push({ name: entry.group, items: [{ entry, index }] });
    });
    return out;
  }, [entries]);

  useEffect(() => {
    setActive(0);
  }, [debounced]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, open, groups]);

  const go = (entry: Entry) => {
    setOpen(false);
    if (entry.action) entry.action();
    else navigate(entry.to);
  };

  const goAll = () => {
    const term = q.trim();
    if (term.length < 2) return;
    setOpen(false);
    navigate(`/buscar?q=${encodeURIComponent(term)}`);
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (entries.length > 0) setActive((i) => (i + 1) % entries.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (entries.length > 0) setActive((i) => (i - 1 + entries.length) % entries.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const entry = entries[active];
      if (entry) go(entry);
      else goAll();
    }
  };

  const searching = debounced.length >= 2;
  const total = data?.total ?? 0;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-sm data-[state=open]:animate-overlay-in" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="fixed left-1/2 top-[10vh] z-[80] w-[min(640px,calc(100vw-1.5rem))] -translate-x-1/2 animate-palette-in overflow-hidden rounded-2xl border border-line bg-card shadow-pop focus:outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Buscador global</DialogPrimitive.Title>
          <div className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
            <Search className="size-[18px] shrink-0 text-muted" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
              }}
              onKeyDown={onInputKeyDown}
              placeholder="Buscar en LifeOS o ir a un módulo…"
              aria-label="Buscar en LifeOS"
              autoComplete="off"
              spellCheck={false}
              className="h-8 min-w-0 flex-1 bg-transparent text-[15px] text-fg placeholder:text-muted/70 focus:outline-none"
            />
            <kbd className="hidden shrink-0 rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[10px] text-muted sm:block">Esc</kbd>
          </div>

          <div ref={listRef} className="scrollbar-thin max-h-[min(56vh,440px)] overflow-y-auto p-2">
            {searching && isFetching && !data && <p className="px-3 py-6 text-center text-xs text-muted">Buscando…</p>}
            {searching && data && total === 0 && !isFetching && (
              <p className="px-3 py-6 text-center text-xs text-muted">Sin resultados para «{data.query}».</p>
            )}
            {groups.map((g) => (
              <div key={g.name} className="mb-1 last:mb-0">
                <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{g.name}</p>
                {g.items.map(({ entry, index }) => (
                  <button
                    key={entry.key}
                    type="button"
                    data-index={index}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => go(entry)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                      active === index ? 'bg-elevated text-fg' : 'text-fg hover:bg-elevated/60',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{entry.title}</span>
                      {entry.subtitle && <span className="block truncate text-[11px] text-muted">{entry.subtitle}</span>}
                    </span>
                    <ArrowRight className={cn('size-3.5 shrink-0 transition-opacity', active === index ? 'text-primary opacity-100' : 'opacity-0')} />
                  </button>
                ))}
              </div>
            ))}
            {searching && data && total > 0 && (
              <button
                type="button"
                onClick={goAll}
                className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl border border-line/60 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-elevated"
              >
                <span>Ver todos los resultados ({total})</span>
                <CornerDownLeft className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/70 bg-bg/30 px-4 py-2.5 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px]">↑</kbd>
              <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px]">↓</kbd>
              Navegar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px]">Enter</kbd>
              Abrir
            </span>
            <span className="ml-auto hidden items-center gap-1.5 sm:inline-flex">
              Abrir en cualquier momento con <kbd className="rounded border border-line bg-elevated px-1.5 py-0.5 text-[10px]">Ctrl K</kbd>
            </span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
