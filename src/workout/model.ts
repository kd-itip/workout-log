import { mondayOf, startOfDay } from '../lib/analytics';
import type { MuscleGroup } from '../lib/muscles';
import type {
  ExerciseKind,
  LoadKind,
  Measure,
  PlannedSet,
  Program,
  ProgramDay,
  RecoveryFlag,
} from '../program/program';

export interface LoggedSet extends PlannedSet {
  /** Load in the user's unit: weight added, or assistance for assisted lifts. */
  weight: number | null;
  reps: number | null;
  /** Timed work, in seconds. */
  seconds: number | null;
  rir: number | null;
  done: boolean;
}

export interface LoggedExercise {
  /** Routine slot this was logged against (or an ad-hoc id for exercises added mid-workout). */
  exerciseId: string;
  liftId: string;
  name: string;
  // Snapshot of the routine's settings, so history still reads right after the routine changes.
  muscle: MuscleGroup;
  kind: ExerciseKind;
  measure: Measure;
  load: LoadKind;
  plateCalc: boolean;
  sets: LoggedSet[];
  band: string;
  note: string;
  skipped: boolean;
}

export interface Session {
  id: string;
  programId: string;
  dayId: string;
  /** e.g. "Day 1 · Gym" */
  dayName: string;
  /** Monday the training block started, yyyy-mm-dd (local). */
  blockStart: string;
  week: number;
  deload: boolean;
  /** ISO-8601 UTC timestamps. */
  startedAt: string;
  finishedAt: string | null;
  exercises: LoggedExercise[];
  /** 0–10, or null when not recorded. */
  pain: number | null;
  flags: RecoveryFlag[];
  /** Ids of mobility items done after the session. */
  mobility: string[];
  note: string;
}

export interface Settings {
  /** Active routine; null until the user picks or builds one. */
  programId: string | null;
  unit: 'lb' | 'kg';
  blockStart: string | null;
  pullupStage: number;
  lastBackupAt: string | null;
  /** In the current unit; not converted if the unit is later switched. */
  barWeight: number;
  /** Plate sizes the user has, one of each per side. */
  plates: number[];
}

export const DEFAULT_SETTINGS: Settings = {
  programId: null,
  unit: 'lb',
  blockStart: null,
  pullupStage: 1,
  lastBackupAt: null,
  barWeight: 45,
  plates: [45, 25, 10, 5, 2.5],
};

const DAY_MS = 86_400_000;

export function toISODate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function thisMonday(at = new Date()): string {
  return toISODate(mondayOf(at));
}

/** 1-based week of the block containing `at`, or null before any block exists. */
export function blockWeek(blockStart: string | null, at = new Date()): number | null {
  if (!blockStart) return null;
  const start = mondayOf(parseISODate(blockStart)).getTime();
  const days = Math.round((startOfDay(at) - start) / DAY_MS);
  return Math.floor(days / 7) + 1;
}

export function isDeloadWeek(program: Program, week: number | null): boolean {
  return week != null && program.deloadWeeks.includes(week);
}

export function finishedNewestFirst(sessions: Session[]): Session[] {
  return sessions
    .filter((s) => s.finishedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Rotate through the routine's days after its most recent finished session. Needs at least one day. */
export function nextDay(sessions: Session[], program: Program): ProgramDay {
  const last = finishedNewestFirst(sessions).find((s) => s.programId === program.id);
  const i = last ? program.days.findIndex((d) => d.id === last.dayId) : -1;
  return program.days[(i + 1) % program.days.length];
}

export function setCounts(s: Session): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const e of s.exercises) {
    if (e.skipped) continue;
    total += e.sets.length;
    done += e.sets.filter((x) => x.done).length;
  }
  return { done, total };
}

export function sessionDurationMs(s: Session): number {
  const end = s.finishedAt ? new Date(s.finishedAt).getTime() : Date.now();
  return end - new Date(s.startedAt).getTime();
}
