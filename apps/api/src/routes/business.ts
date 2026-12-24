import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import {
  budgetSchema,
  budgetUpdateSchema,
  computePosition,
  financialCategorySchema,
  financialCategoryUpdateSchema,
  financialTransactionSchema,
  financialTransactionUpdateSchema,
  investmentAssetSchema,
  investmentAssetUpdateSchema,
  investmentTransactionSchema,
  investmentTransactionUpdateSchema,
  investmentValuationSchema,
  investmentValuationUpdateSchema,
  projectSchema,
  projectTaskSchema,
  projectTaskUpdateSchema,
  projectUpdateSchema,
  summarizePortfolio,
} from '@lifeos/shared';
import { registerCrud } from '../lib/crud';
import { HttpError } from '../lib/errors';

async function validateCategoryKind(prisma: PrismaClient, type?: string | null, categoryId?: string | null): Promise<void> {
  if (!type || !categoryId) return;
  const cat = await prisma.financialCategory.findUnique({ where: { id: categoryId } });
  if (!cat) throw new HttpError(404, 'Categoría no encontrada');
  if (cat.kind !== 'both' && cat.kind !== type) {
    throw new HttpError(400, `La categoría "${cat.name}" no corresponde a un ${type === 'income' ? 'ingreso' : 'gasto'}.`);
  }
}

function validateInvestmentTxn(data: any, existing?: { type: string; quantity: number } | null): void {
  const type = data.type ?? existing?.type;
  const qty = data.quantity ?? existing?.quantity;
  if ((type === 'buy' || type === 'sell') && !(Number(qty) > 0)) {
    throw new HttpError(400, 'La cantidad debe ser mayor que 0 en compras y ventas.');
  }
}

export async function registerBusinessRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  // ───────── Proyectos ─────────
  registerCrud(app, prisma, {
    path: '/api/projects',
    delegate: 'businessProject',
    createSchema: projectSchema,
    updateSchema: projectUpdateSchema,
    include: {
      tasks: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      _count: { select: { transactions: true } },
    },
    orderBy: [{ updatedAt: 'desc' }],
    searchFields: ['name', 'description', 'category', 'notes'],
    filterFields: ['status', 'priority', 'category'],
    defaultLimit: 200,
    transformCreate: (data) => ({ ...data, status: data.status ?? 'active', priority: data.priority ?? 'medium' }),
  });

  // ───────── Tareas de proyecto ─────────
  registerCrud(app, prisma, {
    path: '/api/project-tasks',
    delegate: 'projectTask',
    createSchema: projectTaskSchema,
    updateSchema: projectTaskUpdateSchema,
    include: { project: { select: { id: true, name: true, status: true } } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    searchFields: ['title', 'description'],
    filterFields: ['projectId', 'status', 'priority'],
    dateField: 'dueDate',
    sortFields: ['position', 'dueDate', 'createdAt', 'title'],
    defaultLimit: 500,
    transformCreate: async (data, ctx) => {
      const status = data.status ?? 'todo';
      let position = data.position;
      if (position === undefined || position === null) {
        position = await ctx.prisma.projectTask.count({ where: { status, ...(data.projectId ? { projectId: data.projectId } : {}) } });
      }
      return { ...data, status, priority: data.priority ?? 'medium', position, completedAt: status === 'done' ? new Date() : null };
    },
    transformUpdate: async (data, ctx) => {
      if (data.status === undefined) return data;
      const existing = await ctx.prisma.projectTask.findUnique({ where: { id: ctx.id! } });
      if (!existing) return data;
      const out: any = { ...data };
      if (data.status !== existing.status) {
        out.completedAt = data.status === 'done' ? new Date() : null;
        if (data.position === undefined) {
          out.position = await ctx.prisma.projectTask.count({
            where: { status: data.status, ...(existing.projectId ? { projectId: existing.projectId } : {}) },
          });
        }
      }
      return out;
    },
  });

  // ───────── Categorías financieras ─────────
  registerCrud(app, prisma, {
    path: '/api/financial-categories',
    delegate: 'financialCategory',
    createSchema: financialCategorySchema,
    updateSchema: financialCategoryUpdateSchema,
    orderBy: [{ name: 'asc' }],
    searchFields: ['name'],
    filterFields: ['kind'],
    defaultLimit: 200,
    transformCreate: (data) => ({ ...data, kind: data.kind ?? 'expense' }),
  });

  // ───────── Movimientos financieros ─────────
  registerCrud(app, prisma, {
    path: '/api/financial-transactions',
    delegate: 'financialTransaction',
    createSchema: financialTransactionSchema,
    updateSchema: financialTransactionUpdateSchema,
    include: { category: { select: { id: true, name: true, color: true, kind: true } }, project: { select: { id: true, name: true } } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    searchFields: ['notes', 'method'],
    filterFields: ['type', 'categoryId', 'projectId', 'method'],
    dateField: 'date',
    sortFields: ['date', 'amountCents', 'createdAt'],
    defaultLimit: 300,
    transformCreate: async (data, ctx) => {
      await validateCategoryKind(ctx.prisma, data.type, data.categoryId);
      return data;
    },
    transformUpdate: async (data, ctx) => {
      if (data.type === undefined && data.categoryId === undefined) return data;
      const existing = await ctx.prisma.financialTransaction.findUnique({ where: { id: ctx.id! } });
      if (!existing) return data;
      const type = data.type ?? existing.type;
      const categoryId = data.categoryId !== undefined ? data.categoryId : existing.categoryId;
      await validateCategoryKind(ctx.prisma, type, categoryId);
      return data;
    },
  });

  // ───────── Presupuestos ─────────
  registerCrud(app, prisma, {
    path: '/api/budgets',
    delegate: 'budget',
    createSchema: budgetSchema,
    updateSchema: budgetUpdateSchema,
    include: { category: { select: { id: true, name: true, color: true } }, project: { select: { id: true, name: true } } },
    orderBy: [{ month: 'desc' }, { createdAt: 'desc' }],
    filterFields: ['month', 'categoryId', 'projectId'],
    defaultLimit: 300,
    transformCreate: (data) => {
      if (!data.categoryId && !data.projectId) throw new HttpError(400, 'Selecciona una categoría o un proyecto para el presupuesto.');
      return data;
    },
    transformUpdate: (data) => {
      if (data.categoryId === null && data.projectId === null) throw new HttpError(400, 'El presupuesto necesita una categoría o un proyecto.');
      return data;
    },
  });

  // ───────── Cartera de inversiones ─────────
  app.get('/api/investments/portfolio', async () => {
    const settings = await prisma.appSettings.findUnique({ where: { id: 'default' } });
    const assets = await prisma.investmentAsset.findMany({
      include: { transactions: { orderBy: { date: 'asc' } }, valuations: { orderBy: { date: 'asc' } } },
      orderBy: { name: 'asc' },
    });
    const withPositions = assets.map((a) => ({
      ...a,
      position: computePosition(
        a.transactions.map((t) => ({ ...t, currency: t.currency })),
        a.valuations,
        a.currency,
      ),
    }));
    return {
      assets: withPositions,
      summary: summarizePortfolio(withPositions.map((a) => a.position)),
      currency: settings?.currency || 'EUR',
      locale: settings?.locale || 'es-ES',
    };
  });

  registerCrud(app, prisma, {
    path: '/api/investment-assets',
    delegate: 'investmentAsset',
    createSchema: investmentAssetSchema,
    updateSchema: investmentAssetUpdateSchema,
    include: { transactions: { orderBy: { date: 'asc' } }, valuations: { orderBy: { date: 'asc' } } },
    orderBy: { name: 'asc' },
    searchFields: ['name', 'symbol', 'notes'],
    filterFields: ['category'],
    defaultLimit: 200,
    transformCreate: (data) => ({ ...data, category: data.category ?? 'equity', currency: data.currency ?? 'EUR' }),
  });

  registerCrud(app, prisma, {
    path: '/api/investment-transactions',
    delegate: 'investmentTransaction',
    createSchema: investmentTransactionSchema,
    updateSchema: investmentTransactionUpdateSchema,
    include: { asset: { select: { id: true, name: true, symbol: true, currency: true } } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    filterFields: ['assetId', 'type'],
    dateField: 'date',
    searchFields: ['notes'],
    defaultLimit: 300,
    transformCreate: (data) => {
      validateInvestmentTxn(data);
      return data;
    },
    transformUpdate: async (data, ctx) => {
      const existing = await ctx.prisma.investmentTransaction.findUnique({ where: { id: ctx.id! } });
      validateInvestmentTxn(data, existing);
      return data;
    },
  });

  registerCrud(app, prisma, {
    path: '/api/investment-valuations',
    delegate: 'investmentValuation',
    createSchema: investmentValuationSchema,
    updateSchema: investmentValuationUpdateSchema,
    include: { asset: { select: { id: true, name: true, symbol: true } } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    filterFields: ['assetId'],
    dateField: 'date',
    defaultLimit: 300,
  });
}
