import { uid } from '../lib/id';
import { fmtClock } from '../lib/format';
import { targetText, type Program, type ProgramDay, type ProgramExercise } from '../program/program';
import {
  finishedNewestFirst,
  type LoggedExercise,
  type Session,
  type Settings,
} from './model';

export type Tone = 'up' | 'hold' | 'down' | 'new' | 'info';

export interface Suggestion {
  sets: number;
  /** Load to pre-fill; null with no history or no load. */
  weight: number | null;
  /** Per-set target used as the placeholder: reps, or seconds for timed work. */
  targets: number[];
  band: string;
  tone: Tone;
  message: string;
}

export interface SuggestContext {
  programId: string;
  sessions: Session[];
  deload: boolean;
  /** Recovery flags say hold progression. */
  hold: boolean;
  unit: Settings['unit'];
}

type Found = { session: Session; logged: LoggedExercise };

/** Deload keeps ~60% of the sets; warm-ups stay as they are. */
export function deloadCount(e: ProgramExercise): number {
  return e.kind === 'warmup' ? e.sets.length : Math.max(1, Math.round(e.sets.length * 0.6));
}

/** Two or more recovery flags on the latest session means hold progression. */
export function recoveryHold(sessions: Session[]): boolean {
  return (finishedNewestFirst(sessions)[0]?.flags.length ?? 0) >= 2;
}

function roundLoad(n: number, unit: Settings['unit']): number {
  const q = unit === 'kg' ? 1.25 : 2.5;
  return Math.max(0, Math.round(n / q) * q);
}

/**
 * The latest normal (non-deload) time this exercise was done. The same routine
 * slot wins over the same movement elsewhere: a routine can use one movement on
 * two days with different equipment.
 */
function lastTime(sessions: Session[], e: ProgramExercise, programId: string): Found | null {
  let sameLift: Found | null = null;
  let deload: Found | null = null;
  for (const session of finishedNewestFirst(sessions)) {
    for (const logged of session.exercises) {
      const sameSlot = session.programId === programId && logged.exerciseId === e.id;
      if (!sameSlot && logged.liftId !== e.liftId) continue;
      if (logged.skipped || !logged.sets.some((s) => s.done)) continue;
      const found = { session, logged };
      if (session.deload) deload ??= found;
      else if (sameSlot) return found;
      else sameLift ??= found;
    }
  }
  return sameLift ?? deload;
}

function amount(e: ProgramExercise, v: number): string {
  if (e.measure === 'reps') return `${v}`;
  if (v >= 120 && v % 60 === 0) return `${v / 60} min`;
  return v >= 60 ? fmtClock(v) : `${v}s`;
}

function firstTime(e: ProgramExercise): string {
  if (e.kind === 'warmup') return 'Keep it smooth and easy.';
  const target = targetText(e, e.sets);
  switch (e.load) {
    case 'weight':
      return `First time: pick a load for ${target}${e.rir ? ` with ${e.rir} reps in reserve` : ''}.`;
    case 'assist':
      return `First time: pick assistance that allows ${target} clean reps.`;
    case 'band':
      return `First time: pick a band that allows ${target} controlled reps.`;
    case 'bodyweight':
      return `First time: aim for ${target} with good control.`;
  }
}

/** Double progression: what to do today, based on the last time. */
export function suggest(e: ProgramExercise, ctx: SuggestContext): Suggestion {
  const plan = ctx.deload ? e.sets.slice(0, deloadCount(e)) : e.sets;
  const mins = plan.map((p) => p.min);
  if (e.sets.length === 0) {
    return { sets: 0, weight: null, targets: [], band: '', tone: 'info', message: 'No sets planned.' };
  }
  const prev = lastTime(ctx.sessions, e, ctx.programId);
  if (!prev) {
    return { sets: plan.length, weight: null, targets: mins, band: '', tone: 'new', message: firstTime(e) };
  }

  const done = prev.logged.sets.filter((s) => s.done);
  const values = done.map((s) => (e.measure === 'reps' ? s.reps : s.seconds) ?? 0);
  const loads = done.map((s) => s.weight).filter((w): w is number => w != null);
  const lastLoad =
    loads.length === 0 ? null : e.load === 'assist' ? Math.min(...loads) : Math.max(...loads);
  const hasLoad = e.load === 'weight' || e.load === 'assist';
  const loadUnit = e.load === 'assist' ? `${ctx.unit} assist` : ctx.unit;
  const lastText =
    values.map((v) => amount(e, v)).join('/') + (hasLoad && lastLoad ? ` @ ${lastLoad} ${loadUnit}` : '');
  const base = {
    sets: plan.length,
    band: prev.logged.band,
    targets: plan.map((_, i) => values[i] ?? values[values.length - 1]),
  };

  if (!e.progress || e.kind === 'warmup') {
    const tip = e.progress && e.progression ? ` ${e.progression}.` : '';
    return { ...base, weight: lastLoad, tone: 'info', message: `Last time: ${lastText}.${tip}` };
  }
  if (ctx.deload) {
    const weight =
      lastLoad == null ? null : e.load === 'assist' ? lastLoad + e.step : roundLoad(lastLoad * 0.9, ctx.unit);
    const at = weight != null && hasLoad ? ` at ${weight} ${loadUnit}` : '';
    return {
      ...base,
      weight,
      tone: 'info',
      message: `Deload: ${plan.length} ${plan.length === 1 ? 'set' : 'sets'}${at}. Last normal session: ${lastText}.`,
    };
  }
  if (ctx.hold) {
    return { ...base, weight: lastLoad, tone: 'hold', message: `Recovery flags last session, so hold: ${lastText}.` };
  }

  const allTop = done.length >= e.sets.length && e.sets.every((p, i) => (values[i] ?? 0) >= p.max);
  const rirs = done.map((s) => s.rir).filter((r): r is number => r != null);
  if (allTop && rirs.length > 0 && Math.min(...rirs) < 1) {
    return {
      ...base,
      weight: lastLoad,
      tone: 'hold',
      message: `Top of range (${lastText}) but at 0 RIR. Repeat it with ~2 in reserve first.`,
    };
  }
  if (allTop) {
    const up = { ...base, targets: mins, tone: 'up' as const };
    if (e.load === 'weight') {
      const weight = (lastLoad ?? 0) + e.step;
      return { ...up, weight, message: `Top of range last time (${lastText}). Add ${e.step} ${ctx.unit} → ${weight}.` };
    }
    if (e.load === 'assist') {
      const weight = Math.max(0, (lastLoad ?? 0) - e.step);
      return { ...up, weight, message: `Top of range last time (${lastText}). ${e.step} ${ctx.unit} less assistance → ${weight}.` };
    }
    const how = e.progression || (e.load === 'band' ? 'use a stronger band' : 'make it harder');
    return { ...up, weight: null, message: `Top of range last time (${lastText}). Progress: ${how}.` };
  }
  const below = values.some((v, i) => v < (e.sets[i] ?? e.sets[e.sets.length - 1]).min);
  if (below) {
    const advice =
      e.load === 'assist'
        ? 'Keep the assistance, or add a little more.'
        : e.load === 'weight'
          ? 'Keep the load, or drop 5–10%.'
          : 'Repeat it, or use an easier variation.';
    return { ...base, weight: lastLoad, tone: 'down', message: `Below the range last time (${lastText}). ${advice}` };
  }
  return { ...base, weight: lastLoad, tone: 'hold', message: `Same load. Beat last time: ${lastText}.` };
}

/** A fresh logged exercise with each planned set pre-filled from the suggestion. */
export function logExercise(e: ProgramExercise, s: Suggestion, deload: boolean): LoggedExercise {
  const plan = deload ? e.sets.slice(0, deloadCount(e)) : e.sets;
  return {
    exerciseId: e.id,
    liftId: e.liftId,
    name: e.name,
    muscle: e.muscle,
    kind: e.kind,
    measure: e.measure,
    load: e.load,
    plateCalc: e.plateCalc,
    sets: plan.map((p) => ({ ...p, weight: s.weight, reps: null, seconds: null, rir: null, done: false })),
    band: s.band,
    note: '',
    skipped: false,
  };
}

export function createSession(
  program: Program,
  day: ProgramDay,
  ctx: SuggestContext,
  block: { blockStart: string; week: number },
): Session {
  return {
    id: uid(),
    programId: program.id,
    dayId: day.id,
    dayName: day.location ? `${day.name} · ${day.location}` : day.name,
    blockStart: block.blockStart,
    week: block.week,
    deload: ctx.deload,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    pain: null,
    flags: [],
    mobility: [],
    note: '',
    exercises: day.exercises.map((e) => logExercise(e, suggest(e, ctx), ctx.deload)),
  };
}
