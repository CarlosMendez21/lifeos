import { describe, expect, it } from 'vitest';
import {
  detectStagnation,
  epley1RM,
  exerciseHistory,
  muscleGroupFrequency,
  personalRecords,
  progressionDelta,
  sessionReps,
  sessionSets,
  sessionVolume,
  weeklySessionCounts,
  weeklyVolumeSeries,
  type WorkoutSessionLike,
} from '../src/workouts';

const session = (date: string, presses: [number, number][], extra: Partial<WorkoutSessionLike> = {}): WorkoutSessionLike => ({
  id: `s-${date}`,
  date,
  durationMin: 60,
  type: 'strength',
  ...extra,
  exercises: [
    {
      exerciseId: 'bench',
      exercise: { name: 'Press banca', muscleGroup: 'chest' },
      sets: presses.map(([reps, weight]) => ({ reps, weight, completed: true })),
    },
  ],
});

describe('volumen y series', () => {
  const s: WorkoutSessionLike = {
    date: '2026-12-07',
    durationMin: 50,
    exercises: [
      {
        exerciseId: 'bench',
        exercise: { name: 'Press banca', muscleGroup: 'chest' },
        sets: [
          { reps: 5, weight: 100, completed: true },
          { reps: 8, weight: 90, completed: true },
          { reps: 10, weight: 80, completed: false },
        ],
      },
      {
        exerciseId: 'row',
        exercise: { name: 'Remo', muscleGroup: 'back' },
        sets: [{ reps: 10, weight: 60, completed: true }],
      },
    ],
  };

  it('calcula volumen, repeticiones y series solo con series completadas', () => {
    expect(sessionVolume(s)).toBe(5 * 100 + 8 * 90 + 10 * 60);
    expect(sessionReps(s)).toBe(5 + 8 + 10);
    expect(sessionSets(s)).toBe(3);
  });

  it('sesión sin ejercicios tiene volumen cero', () => {
    expect(sessionVolume({ date: '2026-12-07', exercises: [] })).toBe(0);
  });
});

describe('1RM estimado (Epley)', () => {
  it('aplica la fórmula peso × (1 + reps / 30)', () => {
    expect(epley1RM(100, 5)).toBeCloseTo(116.67, 2);
    expect(epley1RM(100, 1)).toBe(100);
    expect(epley1RM(0, 5)).toBe(0);
    expect(epley1RM(100, 0)).toBe(0);
  });
});

describe('historial y mejores marcas por ejercicio', () => {
  const sessions = [
    session('2026-12-01', [[5, 80], [8, 70]]),
    session('2026-12-08', [[5, 85], [8, 75]]),
    session('2026-12-15', [[3, 95], [5, 90]]),
  ];

  it('devuelve el historial en orden cronológico', () => {
    const hist = exerciseHistory([...sessions].reverse(), 'bench');
    expect(hist.map((h) => h.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(hist[0].volume).toBe(5 * 80 + 8 * 70);
    expect(hist[0].topWeight).toBe(80);
    expect(hist[0].bestE1RM).toBeCloseTo(80 * (1 + 5 / 30), 1);
  });

  it('calcula mejores marcas históricas', () => {
    const prs = personalRecords(sessions, 'bench');
    expect(prs.maxWeight).toBe(95);
    // Mejor 1RM estimado: 90 × (1 + 5/30) = 105 (mejor que 95 × 1,1 = 104,5).
    expect(prs.bestE1RM).toBeCloseTo(105, 2);
    expect(prs.sessions).toBe(3);
    expect(prs.maxVolume).toBe(5 * 85 + 8 * 75);
  });

  it('progresión media entre primeras y últimas sesiones', () => {
    const hist = exerciseHistory(sessions, 'bench');
    const delta = progressionDelta(hist, 1);
    expect(delta).not.toBeNull();
    expect(delta as number).toBeGreaterThan(0);
    expect(progressionDelta([], 3)).toBeNull();
  });
});

describe('detección descriptiva de estancamiento', () => {
  const flat = Array.from({ length: 5 }, (_, i) => ({
    sessionId: `s${i}`,
    date: `2026-11-0${i + 1}`,
    volume: 1000,
    topWeight: 100,
    bestE1RM: 116.67,
    totalReps: 5,
    sets: 1,
  }));

  it('no evalúa con datos insuficientes', () => {
    const r = detectStagnation(flat.slice(0, 4), 4);
    expect(r.evaluated).toBe(false);
    expect(r.stagnated).toBe(false);
    expect(r.reason).toContain('Datos insuficientes');
  });

  it('marca estancamiento si las últimas sesiones no mejoran al menos un 1 %', () => {
    const r = detectStagnation(flat, 4);
    expect(r.evaluated).toBe(true);
    expect(r.stagnated).toBe(true);
    expect(r.changePct).toBe(0);
  });

  it('no marca estancamiento si hay mejora superior al 1 %', () => {
    const improving = [...flat.slice(0, 3), { ...flat[3], bestE1RM: 118 }, { ...flat[4], bestE1RM: 120 }];
    const r = detectStagnation(improving, 4);
    expect(r.evaluated).toBe(true);
    expect(r.stagnated).toBe(false);
    expect(r.changePct as number).toBeGreaterThan(1);
  });
});

describe('series semanales y grupos musculares', () => {
  const sessions = [
    session('2026-12-07', [[5, 100]]),
    session('2026-12-09', [[5, 100]]),
    session('2026-12-14', [[5, 110]]),
    {
      date: '2026-12-15',
      exercises: [{ exerciseId: 'run', exercise: { name: 'Carrera', muscleGroup: 'cardio' }, sets: [{ reps: 1, weight: 0, completed: true }] }],
    } as WorkoutSessionLike,
  ];

  it('acumula volumen por semana', () => {
    const weekly = weeklyVolumeSeries(sessions, '2026-12-07', '2026-12-20', 1);
    expect(weekly).toEqual([
      { weekStart: '2026-12-07', label: 'S1', volume: 1000, sessions: 2 },
      { weekStart: '2026-12-14', label: 'S2', volume: 550, sessions: 2 },
    ]);
  });

  it('cuenta sesiones por semana incluyendo semanas vacías', () => {
    const counts = weeklySessionCounts(sessions, '2026-12-15', 3, 1);
    expect(counts.map((c) => c.count)).toEqual([0, 2, 2]);
    expect(counts[2].volume).toBe(550);
  });

  it('distribuye series y volumen por grupo muscular', () => {
    const groups = muscleGroupFrequency(sessions, '2026-12-07', '2026-12-20');
    expect(groups[0]).toMatchObject({ group: 'chest', sets: 3, volume: 1550, exercises: 1 });
    const cardio = groups.find((g) => g.group === 'cardio');
    expect(cardio).toMatchObject({ sets: 1, volume: 0 });
  });
});
