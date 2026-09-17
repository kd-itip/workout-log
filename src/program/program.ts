// Routines as data. Built-in templates live in templates.ts; user routines are
// copies (or blank routines) edited in the routine builder and saved on device.

import { uid } from '../lib/id';
import type { MuscleGroup } from '../lib/muscles';
import type { LibraryExercise } from './library';

/** What the load column means: weight added, assistance given, a band, or bodyweight only. */
export type LoadKind = 'weight' | 'assist' | 'band' | 'bodyweight';
export type Measure = 'reps' | 'time';
export type ExerciseKind = 'main' | 'accessory' | 'warmup';

export interface PlannedSet {
  /** Reps, or seconds for timed work. */
  min: number;
  max: number;
  /** Rest after this set in seconds; 0 means no timer. */
  rest: number;
}

export interface ProgramExercise {
  /** Slot id, unique within the routine. */
  id: string;
  /** The movement (a library id). Shared across days and routines so history follows it. */
  liftId: string;
  name: string;
  muscle: MuscleGroup;
  kind: ExerciseKind;
  measure: Measure;
  load: LoadKind;
  sets: PlannedSet[];
  perSide?: 'leg' | 'side';
  /** Extra prescription after the range, e.g. "3–5 sec down". */
  extra?: string;
  rir: string;
  /** Load change once every set reaches the top of its range, in the user's unit. */
  step: number;
  /** Suggest next load and reps from the last session (double progression). */
  progress: boolean;
  /** Show a per-side plate breakdown during the workout (barbell lifts only). */
  plateCalc: boolean;
  tempo: string;
  progression: string;
  equipment: string;
  notes: string;
}

export interface ProgramDay {
  id: string;
  name: string;
  location: string;
  weekday: string;
  focus: string;
  exercises: ProgramExercise[];
}

export interface GuideRow {
  topic: string;
  rule: string;
  detail: string;
}

export interface PullupStage {
  stage: number;
  day1: string;
  day3: string;
  home: string;
  advance: string;
  rule: string;
}

export interface MobilityItem {
  id: string;
  name: string;
  dose: string;
  area: string;
  how: string;
  progression: string;
  avoid: string;
}

export interface Program {
  id: string;
  name: string;
  summary: string;
  blockWeeks: number;
  deloadWeeks: number[];
  days: ProgramDay[];
  /** Mobility finisher offered when a workout is saved. */
  mobility: MobilityItem[];
  guide?: {
    rules: GuideRow[];
    progression: GuideRow[];
    pullupStages: PullupStage[];
    pullupTechnique: string[];
    safety: string;
  };
}

export const RECOVERY_FLAGS = [
  { id: 'joints', label: 'Joint irritation' },
  { id: 'sleep', label: 'Worse sleep' },
  { id: 'performance', label: 'Performance dropping' },
  { id: 'fatigue', label: 'Unusual fatigue' },
] as const;

export type RecoveryFlag = (typeof RECOVERY_FLAGS)[number]['id'];

export const LOAD_LABELS: Record<LoadKind, string> = {
  weight: 'Weight',
  assist: 'Assisted',
  band: 'Band',
  bodyweight: 'Bodyweight',
};

export const KIND_LABELS: Record<ExerciseKind, string> = {
  main: 'Main lift',
  accessory: 'Accessory',
  warmup: 'Warm-up',
};

export const WEEKDAYS = ['Any day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function findDay(program: Program, dayId: string): ProgramDay | undefined {
  return program.days.find((d) => d.id === dayId);
}

export function findSlot(program: Program, slotId: string): ProgramExercise | undefined {
  for (const day of program.days) {
    const hit = day.exercises.find((e) => e.id === slotId);
    if (hit) return hit;
  }
  return undefined;
}

export function dayLabel(day: ProgramDay): string {
  return day.location ? `${day.name} · ${day.location}` : day.name;
}

function wholeMinutes(s: number): boolean {
  return s >= 120 && s % 60 === 0;
}

function rangeText(measure: Measure, s: PlannedSet): string {
  if (measure === 'reps') return s.min === s.max ? `${s.min}` : `${s.min}–${s.max}`;
  if (wholeMinutes(s.min) && wholeMinutes(s.max)) {
    return s.min === s.max ? `${s.max / 60} min` : `${s.min / 60}–${s.max / 60} min`;
  }
  return s.min === s.max ? `${s.max} sec` : `${s.min}–${s.max} sec`;
}

/** "3 × 8–12 / leg", "12 / 10 / 8", "8–10 min". */
export function targetText(e: Pick<ProgramExercise, 'measure' | 'perSide' | 'extra'>, sets: PlannedSet[]): string {
  if (sets.length === 0) return 'No sets';
  const suffix = `${e.perSide ? ` / ${e.perSide}` : ''}${e.extra ? `, ${e.extra}` : ''}`;
  const uniform = sets.every((s) => s.min === sets[0].min && s.max === sets[0].max);
  if (!uniform) return `${sets.map((s) => rangeText(e.measure, s)).join(' / ')}${suffix}`;
  const count = sets.length === 1 ? '' : `${sets.length} × `;
  return `${count}${rangeText(e.measure, sets[0])}${suffix}`;
}

function restAmount(s: number): string {
  if (s < 60) return `${s} sec`;
  if (s % 60 === 0) return `${s / 60} min`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`;
}

export function restText(sets: PlannedSet[]): string {
  const rests = sets.map((s) => s.rest).filter((r) => r > 0);
  if (rests.length === 0) return 'no rest timer';
  const lo = Math.min(...rests);
  const hi = Math.max(...rests);
  if (lo === hi) return `rest ${restAmount(lo)}`;
  return lo % 60 === 0 && hi % 60 === 0 ? `rest ${lo / 60}–${hi / 60} min` : `rest ${lo}–${hi} sec`;
}

// ---------- editing helpers ----------

export function blankDay(index: number): ProgramDay {
  return { id: uid(), name: `Day ${index + 1}`, location: '', weekday: 'Any day', focus: '', exercises: [] };
}

export function blankProgram(): Program {
  return {
    id: uid(),
    name: 'My routine',
    summary: '',
    blockWeeks: 12,
    deloadWeeks: [],
    days: [blankDay(0)],
    mobility: [],
  };
}

/** A user-owned copy of a template; load steps are halved for kg. */
export function copyProgram(template: Program, unit: 'lb' | 'kg'): Program {
  const copy = structuredClone(template);
  if (unit === 'kg') {
    for (const day of copy.days) for (const e of day.exercises) e.step = e.step / 2;
  }
  return { ...copy, id: uid() };
}

/** Best-effort guess at whether an exercise is loaded with a barbell, from its free-text equipment. */
export function looksLikeBarbell(equipment: string): boolean {
  return /barbell/i.test(equipment);
}

export function slotFromLibrary(x: LibraryExercise, unit: 'lb' | 'kg'): ProgramExercise {
  const timed = x.measure === 'time';
  return {
    id: uid(),
    liftId: x.id,
    name: x.name,
    muscle: x.muscle,
    kind: 'accessory',
    measure: x.measure,
    load: x.load,
    sets: Array.from({ length: 3 }, () => (timed ? { min: 30, max: 45, rest: 60 } : { min: 8, max: 12, rest: 90 })),
    rir: '2',
    step: unit === 'kg' ? x.step / 2 : x.step,
    progress: true,
    plateCalc: x.load === 'weight' && looksLikeBarbell(x.equipment),
    tempo: '',
    progression: '',
    equipment: x.equipment,
    notes: '',
  };
}

export function move<T>(list: T[], index: number, delta: number): T[] {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item);
  return next;
}

export function updateDay(p: Program, dayId: string, fn: (d: ProgramDay) => ProgramDay): Program {
  return { ...p, days: p.days.map((d) => (d.id === dayId ? fn(d) : d)) };
}

export function updateSlot(
  p: Program,
  dayId: string,
  slotId: string,
  fn: (e: ProgramExercise) => ProgramExercise,
): Program {
  return updateDay(p, dayId, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === slotId ? fn(e) : e)) }));
}
