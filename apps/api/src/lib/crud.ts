import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { ZodTypeAny } from 'zod';
import { emptyToNull, HttpError, notFound, parseWith } from './errors';

export interface CrudContext {
  prisma: PrismaClient;
  req: FastifyRequest;
  id?: string;
}

export interface CrudConfig {
  path: string;
  delegate: string;
  createSchema: ZodTypeAny;
  updateSchema: ZodTypeAny;
  include?: unknown;
  orderBy?: unknown;
  searchFields?: string[];
  filterFields?: string[];
  dateField?: string;
  sortFields?: string[];
  defaultLimit?: number;
  maxLimit?: number;
  transformCreate?: (data: any, ctx: CrudContext) => Promise<any> | any;
  transformUpdate?: (data: any, ctx: CrudContext) => Promise<any> | any;
  afterWrite?: (record: any, ctx: CrudContext) => Promise<void> | void;
  beforeDelete?: (record: any, ctx: CrudContext) => Promise<void> | void;
  scope?: (query: Record<string, unknown>) => Record<string, unknown> | undefined;
}

function queryValue(raw: string): unknown {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+$/.test(raw)) return Number(raw);
  return raw;
}

/** Registra un CRUD REST completo (listar, obtener, crear, editar, eliminar) para un modelo Prisma. */
export function registerCrud(app: FastifyInstance, prisma: PrismaClient, cfg: CrudConfig): void {
  const delegate = () => (prisma as any)[cfg.delegate];
  const defaultLimit = cfg.defaultLimit ?? 200;
  const maxLimit = cfg.maxLimit ?? 5000;

  app.get(cfg.path, async (req) => {
    const q = (req.query ?? {}) as Record<string, string | undefined>;
    const where: Record<string, unknown> = {};
    if (cfg.filterFields) {
      for (const f of cfg.filterFields) {
        const v = q[f];
        if (v !== undefined && v !== '' && v !== 'all') where[f] = queryValue(v);
      }
    }
    if (cfg.dateField && (q.from || q.to)) {
      const range: Record<string, string> = {};
      if (q.from) range.gte = q.from;
      if (q.to) range.lte = q.to;
      where[cfg.dateField] = range;
    }
    const term = (q.q ?? q.search ?? '').trim();
    if (term && cfg.searchFields && cfg.searchFields.length > 0) {
      where.OR = cfg.searchFields.map((f) => ({ [f]: { contains: term } }));
    }
    const extra = cfg.scope?.(q);
    if (extra) Object.assign(where, extra);

    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(maxLimit, Math.max(1, Number(q.limit) || defaultLimit));
    let orderBy: unknown = cfg.orderBy ?? { createdAt: 'desc' };
    if (q.sort && cfg.sortFields && cfg.sortFields.includes(q.sort)) {
      orderBy = { [q.sort]: q.order === 'asc' ? 'asc' : 'desc' };
    }

    const args: Record<string, unknown> = { where, orderBy, skip: (page - 1) * limit, take: limit };
    if (cfg.include) args.include = cfg.include;
    const [items, total] = await Promise.all([delegate().findMany(args), delegate().count({ where })]);
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
  });

  app.get(`${cfg.path}/:id`, async (req) => {
    const { id } = req.params as { id: string };
    const args: Record<string, unknown> = { where: { id } };
    if (cfg.include) args.include = cfg.include;
    const record = await delegate().findUnique(args);
    if (!record) throw notFound();
    return record;
  });

  app.post(cfg.path, async (req, reply) => {
    const { id: _ignore, ...body } = (req.body ?? {}) as Record<string, unknown>;
    const parsed = parseWith(cfg.createSchema, body);
    let data = emptyToNull(parsed);
    if (cfg.transformCreate) data = await cfg.transformCreate(data, { prisma, req });
    const args: Record<string, unknown> = { data };
    if (cfg.include) args.include = cfg.include;
    const record = await delegate().create(args);
    if (cfg.afterWrite) await cfg.afterWrite(record, { prisma, req, id: record.id });
    reply.code(201);
    return record;
  });

  app.patch(`${cfg.path}/:id`, async (req) => {
    const { id } = req.params as { id: string };
    const existing = await delegate().findUnique({ where: { id } });
    if (!existing) throw notFound();
    const parsed = parseWith(cfg.updateSchema, req.body ?? {});
    let data = emptyToNull(parsed);
    if (cfg.transformUpdate) data = await cfg.transformUpdate(data, { prisma, req, id });
    const args: Record<string, unknown> = { where: { id }, data };
    if (cfg.include) args.include = cfg.include;
    const record = await delegate().update(args);
    if (cfg.afterWrite) await cfg.afterWrite(record, { prisma, req, id });
    return record;
  });

  app.delete(`${cfg.path}/:id`, async (req) => {
    const { id } = req.params as { id: string };
    const existing = await delegate().findUnique({ where: { id } });
    if (!existing) throw notFound();
    if (cfg.beforeDelete) await cfg.beforeDelete(existing, { prisma, req, id });
    await delegate().delete({ where: { id } });
    return { ok: true, id };
  });
}

export function requireFields(data: Record<string, unknown>, fields: string[], message: string): void {
  for (const f of fields) {
    if (data[f] === undefined || data[f] === null || data[f] === '') throw new HttpError(400, message);
  }
}
