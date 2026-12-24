import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { INVESTMENT_CATEGORY_LABELS, MEAL_TYPE_LABELS, MUSCLE_GROUP_LABELS, PRIORITY_LABELS, PROJECT_TASK_STATUS_LABELS, WORKOUT_TYPE_LABELS, formatCents, labelOf } from '@lifeos/shared';

interface SearchItem {
  id: string;
  title: string;
  subtitle: string | null;
  link: string;
}

interface SearchGroup {
  category: string;
  items: SearchItem[];
}

export async function registerSearchRoutes(app: FastifyInstance, prisma: PrismaClient): Promise<void> {
  app.get('/api/search', async (req) => {
    const q = (req.query ?? {}) as { q?: string };
    const term = String(q.q ?? '').trim();
    if (term.length < 2) return { query: term, groups: [] as SearchGroup[], total: 0 };
    const like = { contains: term };
    const take = 5;

    const [exercises, workouts, courses, subjects, modules, exams, studyTasks, projects, projectTasks, habits, foods, assets, events, notes, sessions, transactions] = await Promise.all([
      prisma.exercise.findMany({ where: { OR: [{ name: like }, { notes: like }] }, take, orderBy: { name: 'asc' } }),
      prisma.workoutSession.findMany({ where: { OR: [{ routineName: like }, { notes: like }, { exercises: { some: { exercise: { name: like } } } }] }, take, include: { exercises: { include: { exercise: { select: { name: true } } } } }, orderBy: [{ date: 'desc' }] }),
      prisma.course.findMany({ where: { OR: [{ name: like }, { institution: like }] }, take: 3 }),
      prisma.subject.findMany({ where: { name: like }, take, include: { course: { select: { name: true } } } }),
      prisma.studyModule.findMany({ where: { OR: [{ name: like }, { description: like }] }, take, include: { subject: { select: { name: true } } } }),
      prisma.exam.findMany({ where: { OR: [{ name: like }, { topics: like }, { location: like }] }, take, include: { subject: { select: { name: true } } }, orderBy: { date: 'desc' } }),
      prisma.studyTask.findMany({ where: { OR: [{ title: like }, { description: like }] }, take, include: { subject: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.businessProject.findMany({ where: { OR: [{ name: like }, { description: like }, { category: like }, { notes: like }] }, take, orderBy: { updatedAt: 'desc' } }),
      prisma.projectTask.findMany({ where: { OR: [{ title: like }, { description: like }] }, take, include: { project: { select: { id: true, name: true } } }, orderBy: { updatedAt: 'desc' } }),
      prisma.habit.findMany({ where: { OR: [{ name: like }, { description: like }] }, take, orderBy: { createdAt: 'asc' } }),
      prisma.food.findMany({ where: { name: like }, take, orderBy: { name: 'asc' } }),
      prisma.investmentAsset.findMany({ where: { OR: [{ name: like }, { symbol: like }] }, take }),
      prisma.calendarEvent.findMany({ where: { OR: [{ title: like }, { description: like }, { location: like }] }, take, orderBy: { startAt: 'desc' } }),
      prisma.quickNote.findMany({ where: { text: like }, take, orderBy: { createdAt: 'desc' } }),
      prisma.studySession.findMany({ where: { OR: [{ topics: like }, { notes: like }] }, take, include: { subject: { select: { name: true } } }, orderBy: { date: 'desc' } }),
      prisma.financialTransaction.findMany({ where: { OR: [{ notes: like }, { method: like }] }, take, include: { category: { select: { name: true } } }, orderBy: { date: 'desc' } }),
    ]);

    const groups: SearchGroup[] = [];
    const push = (category: string, items: SearchItem[]) => {
      if (items.length > 0) groups.push({ category, items });
    };

    push('Ejercicios', exercises.map((e) => ({ id: e.id, title: e.name, subtitle: labelOf(MUSCLE_GROUP_LABELS, e.muscleGroup), link: `/salud/ejercicios?q=${encodeURIComponent(e.name)}` })));
    push(
      'Entrenamientos',
      workouts.map((w) => ({ id: w.id, title: w.routineName || labelOf(WORKOUT_TYPE_LABELS, w.type), subtitle: `${w.date} · ${w.exercises.map((ex) => ex.exercise.name).slice(0, 3).join(', ') || 'Sin ejercicios'}`, link: `/salud/entrenamientos/${w.id}` })),
    );
    push('Cursos y asignaturas', [
      ...courses.map((c) => ({ id: c.id, title: c.name, subtitle: c.institution || 'Curso', link: '/estudios/cursos' })),
      ...subjects.map((s) => ({ id: s.id, title: s.name, subtitle: s.course ? `Asignatura · ${s.course.name}` : 'Asignatura', link: '/estudios/cursos' })),
    ]);
    push('Módulos', modules.map((m) => ({ id: m.id, title: m.name, subtitle: `Módulo · ${m.subject.name}`, link: `/estudios/modulos/${m.id}` })));
    push('Exámenes', exams.map((e) => ({ id: e.id, title: e.name, subtitle: `${e.subject.name} · ${e.date}`, link: '/estudios/examenes' })));
    push('Tareas de estudio', studyTasks.map((t) => ({ id: t.id, title: t.title, subtitle: [t.subject?.name, t.dueDate ? `vence ${t.dueDate}` : null].filter(Boolean).join(' · ') || null, link: '/estudios/tareas' })));
    push('Proyectos', projects.map((p) => ({ id: p.id, title: p.name, subtitle: p.category || 'Proyecto', link: `/negocios/proyectos/${p.id}` })));
    push('Tareas de proyecto', projectTasks.map((t) => ({ id: t.id, title: t.title, subtitle: `${t.project?.name ?? 'Sin proyecto'} · ${labelOf(PROJECT_TASK_STATUS_LABELS, t.status)} · ${labelOf(PRIORITY_LABELS, t.priority)}`, link: t.projectId ? `/negocios/proyectos/${t.projectId}` : '/negocios/proyectos' })));
    push('Hábitos', habits.map((h) => ({ id: h.id, title: h.name, subtitle: h.description || 'Hábito', link: '/habitos' })));
    push('Alimentación', foods.map((f) => ({ id: f.id, title: f.name, subtitle: `${f.servingLabel} · ${Math.round(f.kcal)} kcal`, link: '/salud/alimentacion' })));
    push('Inversiones', assets.map((a) => ({ id: a.id, title: a.name, subtitle: [a.symbol, labelOf(INVESTMENT_CATEGORY_LABELS, a.category)].filter(Boolean).join(' · '), link: '/negocios/inversiones' })));
    push('Calendario', events.map((e) => ({ id: e.id, title: e.title, subtitle: `${e.allDay ? e.startAt.slice(0, 10) : e.startAt.slice(0, 10)}${e.location ? ` · ${e.location}` : ''}`, link: '/calendario' })));
    push('Sesiones de estudio', sessions.map((s) => ({ id: s.id, title: s.topics || s.subject?.name || 'Sesión de estudio', subtitle: `${s.date} · ${s.durationMin} min`, link: '/estudios/sesiones' })));
    push('Finanzas', transactions.map((t) => ({ id: t.id, title: t.notes || t.category?.name || (t.type === 'income' ? 'Ingreso' : 'Gasto'), subtitle: `${t.date} · ${formatCents(t.amountCents, t.currency, 'es-ES')}`, link: '/negocios/finanzas' })));
    push('Notas rápidas', notes.map((n) => ({ id: n.id, title: n.text.length > 70 ? `${n.text.slice(0, 70)}…` : n.text, subtitle: n.createdAt.toISOString().slice(0, 10), link: '/' })));

    const total = groups.reduce((acc, g) => acc + g.items.length, 0);
    return { query: term, groups, total };
  });
}
