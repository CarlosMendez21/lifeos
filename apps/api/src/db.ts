import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { DASHBOARD_WIDGETS } from '@lifeos/shared';
import { DATABASE_URL, resolveSqlitePath } from './env';

export function createPrisma(url: string = DATABASE_URL): PrismaClient {
  if (url.startsWith('file:')) {
    const file = resolveSqlitePath(url);
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  return new PrismaClient({
    datasources: { db: { url } },
    log: ['warn', 'error'],
  });
}

const DEFAULT_CATEGORIES: { name: string; kind: 'income' | 'expense' | 'both'; color: string }[] = [
  { name: 'Alimentación', kind: 'expense', color: '#16B8A6' },
  { name: 'Transporte', kind: 'expense', color: '#38BDF8' },
  { name: 'Vivienda', kind: 'expense', color: '#F2A65A' },
  { name: 'Ocio', kind: 'expense', color: '#A78BFA' },
  { name: 'Salud y deporte', kind: 'expense', color: '#34C98A' },
  { name: 'Educación', kind: 'expense', color: '#F5B942' },
  { name: 'Suscripciones', kind: 'expense', color: '#F472B6' },
  { name: 'Material y equipo', kind: 'expense', color: '#FB923C' },
  { name: 'Otros gastos', kind: 'expense', color: '#94A6B2' },
  { name: 'Ingresos por proyectos', kind: 'income', color: '#34C98A' },
  { name: 'Salario', kind: 'income', color: '#16B8A6' },
  { name: 'Otros ingresos', kind: 'income', color: '#38BDF8' },
];

const STARTER_EXERCISES: { name: string; muscleGroup: string }[] = [
  { name: 'Press banca', muscleGroup: 'chest' },
  { name: 'Press inclinado con mancuernas', muscleGroup: 'chest' },
  { name: 'Sentadilla trasera', muscleGroup: 'legs' },
  { name: 'Prensa de piernas', muscleGroup: 'legs' },
  { name: 'Peso muerto rumano', muscleGroup: 'legs' },
  { name: 'Zancadas', muscleGroup: 'legs' },
  { name: 'Dominadas', muscleGroup: 'back' },
  { name: 'Remo con barra', muscleGroup: 'back' },
  { name: 'Jalón al pecho', muscleGroup: 'back' },
  { name: 'Press militar', muscleGroup: 'shoulders' },
  { name: 'Elevaciones laterales', muscleGroup: 'shoulders' },
  { name: 'Curl de bíceps', muscleGroup: 'arms' },
  { name: 'Extensión de tríceps', muscleGroup: 'arms' },
  { name: 'Plancha abdominal', muscleGroup: 'core' },
  { name: 'Hip thrust', muscleGroup: 'glutes' },
  { name: 'Carrera continua', muscleGroup: 'cardio' },
];

/** Crea los registros base si no existen (perfil, ajustes, layout, widgets, categorías, catálogo de ejercicios). */
export async function ensureDefaults(prisma: PrismaClient): Promise<void> {
  await prisma.userProfile.upsert({ where: { id: 'default' }, create: { id: 'default', name: '' }, update: {} });
  await prisma.appSettings.upsert({ where: { id: 'default' }, create: { id: 'default' }, update: {} });
  await prisma.dashboardLayout.upsert({ where: { id: 'default' }, create: { id: 'default', name: 'Principal', period: 'week' }, update: {} });

  for (let i = 0; i < DASHBOARD_WIDGETS.length; i += 1) {
    const def = DASHBOARD_WIDGETS[i];
    const size = def.key === 'kpis' ? 'full' : def.defaultSize;
    await prisma.widgetConfiguration.upsert({
      where: { layoutId_widgetKey: { layoutId: 'default', widgetKey: def.key } },
      create: { layoutId: 'default', widgetKey: def.key, visible: true, order: i, size },
      update: {},
    });
  }

  const categoryCount = await prisma.financialCategory.count();
  if (categoryCount === 0) {
    for (const c of DEFAULT_CATEGORIES) await prisma.financialCategory.create({ data: c });
  }

  const exerciseCount = await prisma.exercise.count();
  if (exerciseCount === 0) {
    for (const e of STARTER_EXERCISES) {
      await prisma.exercise.create({ data: { ...e, unit: 'kg', isCustom: false } });
    }
  }
}
