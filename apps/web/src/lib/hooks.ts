import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from './api';

/** Consulta GET con clave basada en la URL (incluye query string). */
export function useApi<T = any>(url: string | null, opts: { enabled?: boolean; refetchInterval?: number; staleTime?: number } = {}) {
  return useQuery<T>({
    queryKey: url ? [url] : ['__disabled__', url],
    queryFn: () => api.get<T>(url as string),
    enabled: !!url && (opts.enabled ?? true),
    refetchInterval: opts.refetchInterval,
    staleTime: opts.staleTime,
  });
}

export function invalidatePrefixes(qc: QueryClient, prefixes: string[]): Promise<void> {
  return Promise.all(
    prefixes.map((prefix) =>
      qc.invalidateQueries({
        predicate: (query) => typeof query.queryKey[0] === 'string' && (query.queryKey[0] as string).startsWith(prefix),
      }),
    ),
  ).then(() => undefined);
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (prefixes: string[]) => invalidatePrefixes(qc, prefixes);
}

interface MutationOptions<TData, TVars> {
  onSuccess?: (data: TData, vars: TVars) => void;
  successMessage?: string | ((data: TData, vars: TVars) => string);
  invalidate?: string[];
  onError?: (err: any) => void;
}

export function useApiMutation<TData = any, TVars = any>(fn: (vars: TVars) => Promise<TData>, opts: MutationOptions<TData, TVars> = {}) {
  const qc = useQueryClient();
  return useMutation<TData, any, TVars>({
    mutationFn: fn,
    onSuccess: async (data, vars) => {
      if (opts.invalidate && opts.invalidate.length > 0) await invalidatePrefixes(qc, opts.invalidate);
      if (opts.successMessage) {
        const msg = typeof opts.successMessage === 'function' ? opts.successMessage(data, vars) : opts.successMessage;
        toast.success(msg);
      }
      opts.onSuccess?.(data, vars);
    },
    onError: (err: any) => {
      if (opts.onError) opts.onError(err);
      else toast.error(err?.message || 'No se pudo completar la operación.');
    },
  });
}

/** Detecta ?new=1 (acción «Nuevo registro») y permite limpiar el parámetro. */
export function useNewParam(): [boolean, () => void] {
  const [sp, setSp] = useSearchParams();
  const isNew = sp.get('new') === '1';
  const clear = useCallback(() => {
    const next = new URLSearchParams(sp);
    next.delete('new');
    setSp(next, { replace: true });
  }, [sp, setSp]);
  return [isNew, clear];
}

export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function buildQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** Todas las claves de caché que deben refrescarse tras cambios en datos de un módulo. */
export const INVALIDATE = {
  health: ['/api/workouts', '/api/meals', '/api/body-measurements', '/api/checkins', '/api/foods', '/api/exercises', '/api/dashboard', '/api/notifications', '/api/calendar'],
  studies: ['/api/courses', '/api/subjects', '/api/study-modules', '/api/study-topics', '/api/study-tasks', '/api/exams', '/api/study-sessions', '/api/grades', '/api/dashboard', '/api/notifications', '/api/calendar'],
  business: ['/api/projects', '/api/project-tasks', '/api/financial-categories', '/api/financial-transactions', '/api/budgets', '/api/investment-assets', '/api/investment-transactions', '/api/investment-valuations', '/api/investments/portfolio', '/api/dashboard', '/api/notifications', '/api/calendar'],
  habits: ['/api/habits', '/api/dashboard', '/api/notifications'],
  calendar: ['/api/calendar', '/api/dashboard', '/api/notifications'],
  notes: ['/api/notes', '/api/dashboard'],
  settings: ['/api/settings', '/api/profile', '/api/meta', '/api/dashboard', '/api/notifications'],
};
