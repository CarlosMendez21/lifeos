import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, Search, SearchX } from 'lucide-react';
import { useApi, useDebounced } from '@/lib/hooks';
import type { SearchResponse } from '@/lib/types';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc';
import { Skeleton } from '@/components/ui/misc';

const SUGGESTIONS = ['examen', 'proyecto', 'agua', 'press', 'matemáticas', 'presupuesto'];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = searchParams.get('q') ?? '';
  const [input, setInput] = useState(initial);
  const debounced = useDebounced(input.trim(), 250);

  useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (debounced !== current) {
      const next = new URLSearchParams(searchParams);
      if (debounced) next.set('q', debounced);
      else next.delete('q');
      setSearchParams(next, { replace: true });
    }
    // Solo cuando cambia el texto debounced; el resto de parámetros no deben provocar escrituras.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useEffect(() => {
    const urlQ = searchParams.get('q') ?? '';
    if (urlQ !== input && urlQ !== debounced) setInput(urlQ);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const term = debounced;
  const { data, isLoading, isFetching, isError, error, refetch } = useApi<SearchResponse>(term.length >= 2 ? `/api/search?q=${encodeURIComponent(term)}` : null);

  const groups = data?.groups ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-5 animate-fade-in">
      <PageHeader
        title="Búsqueda global"
        description="Encuentra ejercicios, entrenamientos, cursos, módulos, exámenes, tareas, proyectos, hábitos, alimentos, inversiones, eventos, notas y movimientos."
        icon={<Search />}
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe al menos 2 caracteres…"
          aria-label="Buscar en LifeOS"
          autoFocus
          className="h-12 w-full rounded-2xl border border-line bg-card pl-12 pr-4 text-[15px] text-fg shadow-soft placeholder:text-muted/70 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
        />
      </form>

      {term.length < 2 ? (
        <div className="rounded-2xl border border-line/70 bg-card p-6 text-center shadow-soft">
          <Search className="mx-auto size-8 text-muted" />
          <p className="mt-2 font-medium text-fg">¿Qué quieres encontrar?</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">La búsqueda local recorre todos tus módulos y agrupa los resultados por categoría. Haz clic en un resultado para ir a su registro.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => setInput(s)} className="rounded-lg border border-line/70 bg-elevated/40 px-3 py-1.5 text-xs text-muted transition-colors hover:border-primary/40 hover:text-fg">
                {s}
              </button>
            ))}
          </div>
        </div>
      ) : isError ? (
        <ErrorState message={(error as any)?.message || 'Error al buscar'} onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState icon={<SearchX />} title={`Sin resultados para «${term}»`} description="Prueba con otra palabra: nombres de ejercicios, asignaturas, proyectos, hábitos o notas. La búsqueda no distingue mayúsculas ni tildes parciales (usa la palabra tal cual la escribiste en el registro)." />
      ) : (
        <>
          <p className="text-xs text-muted">
            {isFetching ? 'Actualizando…' : `${data?.total ?? 0} resultados para «${data?.query ?? term}» en ${groups.length} ${groups.length === 1 ? 'categoría' : 'categorías'}`}
          </p>
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.category} className="rounded-2xl border border-line/70 bg-card shadow-soft">
                <div className="flex items-center justify-between border-b border-line/60 px-5 py-3">
                  <h3 className="text-sm font-semibold text-fg">{g.category}</h3>
                  <span className="rounded-md bg-elevated px-2 py-0.5 text-[11px] tabular-nums text-muted">{g.items.length}</span>
                </div>
                <ul className="divide-y divide-line/50">
                  {g.items.map((item) => (
                    <li key={item.id}>
                      <Link to={item.link} className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-elevated/40">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-fg group-hover:text-primary">{item.title}</span>
                          {item.subtitle && <span className="block truncate text-[11px] text-muted">{item.subtitle}</span>}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
