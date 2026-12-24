import { useForm, type UseFormReturn, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodTypeAny, z } from 'zod';

/** Hook de formulario con validación Zod compartida entre frontend y backend. */
export function useZodForm<T extends FieldValues = any>(schema: ZodTypeAny, defaultValues: Record<string, any> = {}): UseFormReturn<T> {
  return useForm<T>({
    resolver: zodResolver(schema) as any,
    defaultValues: defaultValues as any,
    mode: 'onSubmit',
  });
}

/** setValueAs para inputs numéricos: '' → null, texto → número. */
export const numberOrNull = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? n : null;
};

/** setValueAs para inputs numéricos obligatorios: '' → undefined (para que Zod muestre el error). */
export const numberRequired = (v: unknown): number | undefined => {
  if (v === '' || v === null || v === undefined) return undefined;
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return Number.isFinite(n) ? n : undefined;
};

export type Infer<T extends ZodTypeAny> = z.infer<T>;
