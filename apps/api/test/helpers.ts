import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { createPrisma, ensureDefaults } from '../src/db';

export const prisma = createPrisma();
let app: FastifyInstance;

export async function initTestApp(): Promise<FastifyInstance> {
  await prisma.$connect();
  await ensureDefaults(prisma);
  app = await buildApp(prisma, { serveStatic: false });
  return app;
}

export async function closeTestApp(): Promise<void> {
  await app.close();
  await prisma.$disconnect();
}

// Orden: primero hijos, después padres.
const TABLES = [
  'exerciseSet',
  'workoutExercise',
  'workoutSession',
  'workoutRoutine',
  'habitEntry',
  'habitReminder',
  'habit',
  'mealItem',
  'meal',
  'food',
  'grade',
  'exam',
  'studySession',
  'studyTask',
  'studyTopic',
  'studyModule',
  'subject',
  'course',
  'budget',
  'financialTransaction',
  'financialCategory',
  'projectTask',
  'businessProject',
  'investmentValuation',
  'investmentTransaction',
  'investmentAsset',
  'bodyMeasurement',
  'physicalCheckIn',
  'calendarEvent',
  'notification',
  'quickNote',
  'widgetConfiguration',
  'dashboardLayout',
  'appSettings',
  'userProfile',
  'exercise',
];

export async function resetDb(): Promise<void> {
  for (const t of TABLES) await (prisma as any)[t].deleteMany();
  await ensureDefaults(prisma);
}

export interface ApiResult {
  status: number;
  body: any;
  headers: Record<string, unknown>;
  raw: string;
}

export async function api(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, payload?: unknown): Promise<ApiResult> {
  const res = await app.inject({
    method,
    url,
    payload: payload === undefined ? undefined : (payload as any),
  });
  const ct = String(res.headers['content-type'] ?? '');
  let body: any = res.body;
  if (ct.includes('application/json')) {
    try {
      body = JSON.parse(res.body);
    } catch {
      body = res.body;
    }
  }
  return { status: res.statusCode, body, headers: res.headers as Record<string, unknown>, raw: res.body };
}
