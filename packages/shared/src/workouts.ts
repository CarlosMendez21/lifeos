import { addDaysISO, startOfWeekISO, type ISODate } from './date';

export interface SetLike {
  reps: number;
  weight: number;
  completed?: boolean | null;
  rpe?: number | null;
}

export interface ExerciseRef {
  name: string;
  muscleGroup: string;
  unit?: string;
}

export interface WorkoutExerciseLike {
  exerciseId: string;
  exercise?: ExerciseRef | null;
  sets: SetLike[];
}

export interface WorkoutSessionLike {
  id?: string;
  date: ISODate;
  durationMin?: number | null;
  type?: string;
  exercises: WorkoutExerciseLike[];
}

function isDone(set: SetLike): boolean {
  return set.completed !== false;
}

/** Volumen de una serie = repeticiones × peso (kg). Las series no completadas no suman. */
export function setVolume(set: SetLike): number {
  if (!isDone(set)) return 0;
  if (set.weight <= 0 || set.reps <= 0) return 0;
  return set.reps * set.weight;
}

export function sessionVolume(session: WorkoutSessionLike): number {
  let total = 0;
  for (const ex of session.exercises) {
    for (const s of ex.sets) total += setVolume(s);
  }
  return Math.round(total * 100) / 100;
}

export function sessionReps(session: WorkoutSessionLike): number {
  let total = 0;
  for (const ex of session.exercises) for (const s of ex.sets) if (isDone(s)) total += s.reps || 0;
  return total;
}

export function sessionSets(session: WorkoutSessionLike): number {
  let total = 0;
  for (const ex of session.exercises) for (const s of ex.sets) if (isDone(s)) total += 1;
  return total;
}

/** 1RM estimado con la fórmula de Epley: peso × (1 + reps / 30). Es una estimación, no una medición. */
export function epley1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps) || weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 100) / 100;
}

export function bestSetOfExercise(ex: WorkoutExerciseLike): { topWeight: number; bestE1RM: number; topSetReps: number } {
  let topWeight = 0;
  let topSetReps = 0;
  let bestE1RM = 0;
  for (const s of ex.sets) {
    if (!isDone(s)) continue;
    if (s.weight > topWeight || (s.weight === topWeight && s.reps > topSetReps)) {
      topWeight = s.weight;
      topSetReps = s.reps;
    }
    const est = epley1RM(s.weight, s.reps);
    if (est > bestE1RM) bestE1RM = est;
  }
  return { topWeight, bestE1RM, topSetReps };
}

export interface ExerciseHistoryPoint {
  sessionId: string | null;
  date: ISODate;
  volume: number;
  topWeight: number;
  bestE1RM: number;
  totalReps: number;
  sets: number;
}

/** Historial cronológico (ascendente) de un ejercicio a partir de las sesiones. */
export function exerciseHistory(sessions: WorkoutSessionLike[], exerciseId: string): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = [];
  for (const s of sessions) {
    for (const ex of s.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      let volume = 0;
      let totalReps = 0;
      let sets = 0;
      for (const set of ex.sets) {
        if (!isDone(set)) continue;
        volume += setVolume(set);
        totalReps += set.reps || 0;
        sets += 1;
      }
      const best = bestSetOfExercise(ex);
      points.push({
        sessionId: s.id ?? null,
        date: s.date,
        volume: Math.round(volume * 100) / 100,
        topWeight: best.topWeight,
        bestE1RM: best.bestE1RM,
        totalReps,
        sets,
      });
    }
  }
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export interface PersonalRecords {
  maxWeight: number;
  bestE1RM: number;
  maxVolume: number;
  maxReps: number;
  sessions: number;
}

export function personalRecords(sessions: WorkoutSessionLike[], exerciseId: string): PersonalRecords {
  const hist = exerciseHistory(sessions, exerciseId);
  const rec: PersonalRecords = { maxWeight: 0, bestE1RM: 0, maxVolume: 0, maxReps: 0, sessions: hist.length };
  for (const p of hist) {
    rec.maxWeight = Math.max(rec.maxWeight, p.topWeight);
    rec.bestE1RM = Math.max(rec.bestE1RM, p.bestE1RM);
    rec.maxVolume = Math.max(rec.maxVolume, p.volume);
    rec.maxReps = Math.max(rec.maxReps, p.totalReps);
  }
  return rec;
}

/** Volumen total por semana (semanas que empiezan en weekStartsOn dentro de [from, to]). */
export function weeklyVolumeSeries(sessions: WorkoutSessionLike[], from: ISODate, to: ISODate, weekStartsOn = 1): { weekStart: ISODate; label: string; volume: number; sessions: number }[] {
  const map = new Map<string, { volume: number; sessions: number }>();
  for (const s of sessions) {
    if (s.date < from || s.date > to) continue;
    const wk = startOfWeekISO(s.date, weekStartsOn);
    const cur = map.get(wk) ?? { volume: 0, sessions: 0 };
    cur.volume += sessionVolume(s);
    cur.sessions += 1;
    map.set(wk, cur);
  }
  const sorted = [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  return sorted.map(([weekStart, v], i) => ({
    weekStart,
    label: `S${i + 1}`,
    volume: Math.round(v.volume),
    sessions: v.sessions,
  }));
}

/** Frecuencia por grupo muscular: series completadas y volumen por grupo en un rango. */
export function muscleGroupFrequency(sessions: WorkoutSessionLike[], from?: ISODate, to?: ISODate): { group: string; sets: number; volume: number; exercises: number }[] {
  const map = new Map<string, { sets: number; volume: number; exercises: Set<string> }>();
  for (const s of sessions) {
    if (from && s.date < from) continue;
    if (to && s.date > to) continue;
    for (const ex of s.exercises) {
      const group = ex.exercise?.muscleGroup ?? 'other';
      const cur = map.get(group) ?? { sets: 0, volume: 0, exercises: new Set<string>() };
      for (const set of ex.sets) {
        if (!isDone(set)) continue;
        cur.sets += 1;
        cur.volume += setVolume(set);
      }
      cur.exercises.add(ex.exerciseId);
      map.set(group, cur);
    }
  }
  return [...map.entries()]
    .map(([group, v]) => ({ group, sets: v.sets, volume: Math.round(v.volume), exercises: v.exercises.size }))
    .sort((a, b) => b.sets - a.sets);
}

export interface StagnationResult {
  stagnated: boolean;
  evaluated: boolean;
  sessionsInWindow: number;
  previousBestE1RM: number | null;
  windowBestE1RM: number | null;
  changePct: number | null;
  reason: string;
}

/**
 * Detección descriptiva de estancamiento (regla transparente):
 * con al menos `window + 1` sesiones registradas del ejercicio, se compara el mejor
 * 1RM estimado (Epley) de las últimas `window` sesiones con el mejor de las anteriores.
 * Se marca estancamiento si la mejora es inferior al 1 %. No es una valoración médica
 * ni un diagnóstico; solo describe los datos registrados.
 */
export function detectStagnation(history: ExerciseHistoryPoint[], window = 4): StagnationResult {
  const w = Math.max(2, Math.floor(window));
  if (history.length < w + 1) {
    return {
      stagnated: false,
      evaluated: false,
      sessionsInWindow: history.length,
      previousBestE1RM: null,
      windowBestE1RM: null,
      changePct: null,
      reason: `Datos insuficientes: se necesitan al menos ${w + 1} sesiones de este ejercicio (hay ${history.length}).`,
    };
  }
  const previous = history.slice(0, history.length - w);
  const recent = history.slice(history.length - w);
  const prevBest = Math.max(...previous.map((p) => p.bestE1RM));
  const recentBest = Math.max(...recent.map((p) => p.bestE1RM));
  const changePct = prevBest > 0 ? ((recentBest - prevBest) / prevBest) * 100 : null;
  const stagnated = prevBest > 0 && recentBest <= prevBest * 1.01;
  return {
    stagnated,
    evaluated: true,
    sessionsInWindow: w,
    previousBestE1RM: prevBest,
    windowBestE1RM: recentBest,
    changePct,
    reason: stagnated
      ? `Las últimas ${w} sesiones no mejoran en ≥ 1 % tu mejor 1RM estimado previo (${prevBest} kg → ${recentBest} kg).`
      : `Las últimas ${w} sesiones mejoran tu mejor 1RM estimado previo (${prevBest} kg → ${recentBest} kg).`,
  };
}

export function sessionsInRange(sessions: WorkoutSessionLike[], from: ISODate, to: ISODate): WorkoutSessionLike[] {
  return sessions.filter((s) => s.date >= from && s.date <= to);
}

/** Número de sesiones por semana en las últimas `weeks` semanas. */
export function weeklySessionCounts(sessions: WorkoutSessionLike[], today: ISODate, weeks = 8, weekStartsOn = 1): { weekStart: ISODate; count: number; volume: number }[] {
  const out: { weekStart: ISODate; count: number; volume: number }[] = [];
  const current = startOfWeekISO(today, weekStartsOn);
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const wk = addDaysISO(current, -7 * i);
    const end = addDaysISO(wk, 6);
    const inWeek = sessions.filter((s) => s.date >= wk && s.date <= end);
    out.push({ weekStart: wk, count: inWeek.length, volume: Math.round(inWeek.reduce((a, s) => a + sessionVolume(s), 0)) });
  }
  return out;
}

/** Ritmo de progresión: compara la media de 1RM estimado de los primeros `n` puntos con los últimos `n`. */
export function progressionDelta(history: ExerciseHistoryPoint[], n = 3): number | null {
  if (history.length < 2) return null;
  const k = Math.max(1, Math.min(n, Math.floor(history.length / 2)));
  const first = history.slice(0, k).map((p) => p.bestE1RM);
  const last = history.slice(-k).map((p) => p.bestE1RM);
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const a = avg(first);
  const b = avg(last);
  if (a <= 0) return null;
  return ((b - a) / a) * 100;
}
