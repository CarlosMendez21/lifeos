import type { ZodTypeAny, z } from 'zod';

export interface ValidationIssue {
  path: string;
  message: string;
}

export class HttpError extends Error {
  statusCode: number;
  issues?: ValidationIssue[];

  constructor(statusCode: number, message: string, issues?: ValidationIssue[]) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.issues = issues;
  }
}

export function parseWith<T extends ZodTypeAny>(schema: T, data: unknown, label = 'Datos inválidos'): z.infer<T> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const issues = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    const first = issues[0];
    throw new HttpError(400, first ? `${label}: ${first.message}` : label, issues);
  }
  return result.data;
}

export function notFound(entity = 'Registro'): HttpError {
  return new HttpError(404, `${entity} no encontrado`);
}

/**
 * Convierte cadenas vacías en null de forma recursiva. Se usa antes de escribir
 * en la base de datos porque los formularios envían "" para campos opcionales.
 */
export function emptyToNull<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((v) => (v && typeof v === 'object' ? emptyToNull(v) : v)) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v === '') out[k] = null;
      else if (Array.isArray(v)) out[k] = v.map((item) => (item && typeof item === 'object' ? emptyToNull(item) : item));
      else if (v && typeof v === 'object' && !(v instanceof Date)) out[k] = emptyToNull(v);
      else out[k] = v;
    }
    return out as T;
  }
  return input;
}

export function assertISODateOrDateTime(value: string, field: string): void {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    if (Number.isNaN(Date.parse(`${value}T00:00:00Z`))) throw new HttpError(400, `${field}: fecha inválida`);
    return;
  }
  const t = Date.parse(value);
  if (Number.isNaN(t)) throw new HttpError(400, `${field}: fecha u hora inválida`);
}
