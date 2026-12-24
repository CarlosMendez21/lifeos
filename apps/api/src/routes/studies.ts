import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import {
  courseSchema,
  courseUpdateSchema,
  examSchema,
  examUpdateSchema,
  gradeSchema,
  gradeUpdateSchema,
  studyModuleSchema,
  studyModuleUpdateSchema,
  studySessionSchema,
  studySessionUpdateSchema,
  studyTaskSchema,
  studyTaskUpdateSchema,
  studyTopicSchema,
  studyTopicUpdateSchema,
  subjectSchema,
  subjectUpdateSchema,
  todayISO,
} from '@lifeos/shared';
import { registerCrud } from '../lib/crud';
import { HttpError } from '../lib/errors';

export async function registerStudiesRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  registerCrud(app, prisma, {
    path: '/api/courses',
    delegate: 'course',
    createSchema: courseSchema,
    updateSchema: courseUpdateSchema,
    include: { subjects: { orderBy: { name: 'asc' }, select: { id: true, name: true, color: true, status: true } } },
    orderBy: [{ status: 'asc' }, { name: 'asc' }],
    searchFields: ['name', 'description', 'institution'],
    defaultLimit: 100,
  });

  registerCrud(app, prisma, {
    path: '/api/subjects',
    delegate: 'subject',
    createSchema: subjectSchema,
    updateSchema: subjectUpdateSchema,
    include: {
      course: { select: { id: true, name: true } },
      _count: { select: { modules: true, tasks: true, exams: true, sessions: true } },
    },
    orderBy: { name: 'asc' },
    searchFields: ['name', 'description'],
    filterFields: ['courseId', 'status'],
    defaultLimit: 200,
  });

  registerCrud(app, prisma, {
    path: '/api/study-modules',
    delegate: 'studyModule',
    createSchema: studyModuleSchema,
    updateSchema: studyModuleUpdateSchema,
    include: {
      subject: { select: { id: true, name: true, color: true, courseId: true } },
      topics: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
      _count: { select: { tasks: true, exams: true, sessions: true } },
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    searchFields: ['name', 'description', 'notes'],
    filterFields: ['subjectId', 'status'],
    defaultLimit: 200,
  });

  registerCrud(app, prisma, {
    path: '/api/study-topics',
    delegate: 'studyTopic',
    createSchema: studyTopicSchema,
    updateSchema: studyTopicUpdateSchema,
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    filterFields: ['moduleId'],
    defaultLimit: 500,
    transformCreate: async (data, ctx) => {
      if (!data.moduleId) throw new HttpError(400, 'Indica el módulo del tema.');
      let position = data.position;
      if (position === undefined || position === null) {
        position = await ctx.prisma.studyTopic.count({ where: { moduleId: data.moduleId } });
      }
      const settings = await ctx.prisma.appSettings.findUnique({ where: { id: 'default' } });
      const today = todayISO(settings?.timezone || 'Europe/Madrid');
      return { ...data, position, completed: Boolean(data.completed), completedAt: data.completed ? today : null };
    },
    transformUpdate: async (data, ctx) => {
      if (data.completed === undefined) return data;
      // Solo cambia completedAt cuando el estado de completado cambia de verdad.
      const existing = await ctx.prisma.studyTopic.findUnique({ where: { id: ctx.id! } });
      if (!existing || existing.completed === data.completed) return data;
      const settings = await ctx.prisma.appSettings.findUnique({ where: { id: 'default' } });
      return { ...data, completedAt: data.completed ? todayISO(settings?.timezone || 'Europe/Madrid') : null };
    },
  });

  registerCrud(app, prisma, {
    path: '/api/study-tasks',
    delegate: 'studyTask',
    createSchema: studyTaskSchema,
    updateSchema: studyTaskUpdateSchema,
    include: {
      subject: { select: { id: true, name: true, color: true } },
      module: { select: { id: true, name: true, subjectId: true } },
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    searchFields: ['title', 'description'],
    filterFields: ['status', 'subjectId', 'moduleId', 'priority'],
    dateField: 'dueDate',
    sortFields: ['dueDate', 'createdAt', 'priority', 'title', 'status'],
    defaultLimit: 300,
    transformCreate: (data) => ({
      ...data,
      status: data.status ?? 'pending',
      priority: data.priority ?? 'medium',
      completedAt: data.status === 'done' ? new Date() : null,
    }),
    transformUpdate: (data) => {
      if (data.status === undefined) return data;
      return { ...data, completedAt: data.status === 'done' ? new Date() : null };
    },
  });

  registerCrud(app, prisma, {
    path: '/api/exams',
    delegate: 'exam',
    createSchema: examSchema,
    updateSchema: examUpdateSchema,
    include: {
      subject: { select: { id: true, name: true, color: true } },
      module: { select: { id: true, name: true } },
    },
    orderBy: { date: 'asc' },
    searchFields: ['name', 'topics', 'location', 'notes'],
    filterFields: ['subjectId', 'moduleId', 'prepStatus'],
    dateField: 'date',
    sortFields: ['date', 'name', 'createdAt'],
    defaultLimit: 300,
  });

  registerCrud(app, prisma, {
    path: '/api/study-sessions',
    delegate: 'studySession',
    createSchema: studySessionSchema,
    updateSchema: studySessionUpdateSchema,
    include: {
      subject: { select: { id: true, name: true, color: true } },
      module: { select: { id: true, name: true } },
    },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    searchFields: ['topics', 'notes'],
    filterFields: ['subjectId', 'moduleId'],
    dateField: 'date',
    sortFields: ['date', 'durationMin', 'createdAt'],
    defaultLimit: 300,
  });

  registerCrud(app, prisma, {
    path: '/api/grades',
    delegate: 'grade',
    createSchema: gradeSchema,
    updateSchema: gradeUpdateSchema,
    include: {
      subject: { select: { id: true, name: true, color: true } },
      exam: { select: { id: true, name: true } },
    },
    orderBy: { date: 'desc' },
    searchFields: ['name', 'notes'],
    filterFields: ['subjectId', 'examId'],
    dateField: 'date',
    sortFields: ['date', 'score', 'createdAt'],
    defaultLimit: 300,
    transformCreate: (data) => {
      if (data.score > data.maxScore) throw new HttpError(400, 'La nota no puede superar la nota máxima.');
      return { ...data, weight: data.weight ?? 1 };
    },
    transformUpdate: async (data, ctx) => {
      if (data.score === undefined && data.maxScore === undefined) return data;
      const existing = await ctx.prisma.grade.findUnique({ where: { id: ctx.id! } });
      if (!existing) return data;
      const score = data.score ?? existing.score;
      const maxScore = data.maxScore ?? existing.maxScore;
      if (score > maxScore) throw new HttpError(400, 'La nota no puede superar la nota máxima.');
      return data;
    },
  });
}
