import type { Exercise, ExerciseSet, Workout } from '../api/types';
import { muscleGroup, type MuscleGroup } from './muscles';

// ---------- helpers ----------

export function workoutDate(w: Workout): Date | null {
  const d = w.date_started ?? w.date_completed;
  return d ? new Date(d) : null;
}

export function isWorkingSet(s: ExerciseSet): boolean {
  return s.type !== 'warmup' && (s.weight ?? 0) > 0 && (s.reps ?? 0) > 0;
}

export function isLoadedSet(s: ExerciseSet): boolean {
  return (s.weight ?? 0) > 0 && (s.reps ?? 0) > 0;
}

/** Estimated 1-rep-max via Epley. Reliable to ~12 reps. */
export function epley(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}

export function setE1RM(s: ExerciseSet): number {
  if (!isLoadedSet(s)) return 0;
  return epley(s.weight as number, s.reps as number);
}

export function setTonnage(s: ExerciseSet): number {
  if (!isLoadedSet(s)) return 0;
  return (s.weight as number) * (s.reps as number);
}

export function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function mondayOf(d: Date): Date {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = t.getDay() || 7;
  t.setDate(t.getDate() - (day - 1));
  return t;
}

/** ISO-8601 Monday-based week key, e.g. 2026-W07. */
export function weekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ---------- normalized flat view ----------

export interface FlatSet {
  set: ExerciseSet;
  exercise: Exercise;
  workout: Workout;
  date: Date;
  e1rm: number;
  tonnage: number;
  muscle: MuscleGroup;
}

/** Flatten every set, dated and enriched, sorted oldest -> newest. */
export function flattenSets(workouts: Workout[]): FlatSet[] {
  const out: FlatSet[] = [];
  for (const w of workouts) {
    const date = workoutDate(w);
    if (!date) continue;
    for (const ex of w.exercises ?? []) {
      const muscle = (ex.muscle as MuscleGroup | undefined) ?? muscleGroup(ex.name);
      for (const s of ex.exercise_sets ?? []) {
        out.push({
          set: s,
          exercise: ex,
          workout: w,
          date,
          e1rm: setE1RM(s),
          tonnage: setTonnage(s),
          muscle,
        });
      }
    }
  }
  out.sort((a, b) => a.date.getTime() - b.date.getTime());
  return out;
}

// ---------- summary ----------

export interface Summary {
  totalWorkouts: number;
  totalCycles: number;
  totalSets: number;
  totalTonnage: number;
  firstDate: Date | null;
  lastDate: Date | null;
  currentStreakWeeks: number;
}

export function summarize(workouts: Workout[]): Summary {
  const dated = workouts
    .map((w) => workoutDate(w))
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime());
  const cycles = new Set(workouts.map((w) => w.cycle_id).filter(Boolean));
  let totalSets = 0;
  let totalTonnage = 0;
  for (const w of workouts)
    for (const ex of w.exercises ?? [])
      for (const s of ex.exercise_sets ?? []) {
        if (isLoadedSet(s)) {
          totalSets++;
          totalTonnage += setTonnage(s);
        }
      }
  return {
    totalWorkouts: workouts.length,
    totalCycles: cycles.size,
    totalSets,
    totalTonnage,
    firstDate: dated[0] ?? null,
    lastDate: dated[dated.length - 1] ?? null,
    currentStreakWeeks: currentWeeklyStreak(dated),
  };
}

/** Consecutive weeks (ending this week or last) with at least one workout. */
export function currentWeeklyStreak(datesAsc: Date[]): number {
  if (datesAsc.length === 0) return 0;
  const weeks = new Set(datesAsc.map((d) => weekKey(d)));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 520; i++) {
    const k = weekKey(cursor);
    if (weeks.has(k)) {
      streak++;
    } else if (i > 0) {
      break;
    }
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

// ---------- strength / e1RM per lift ----------

export interface LiftPoint {
  date: Date;
  e1rm: number;
  bestWeight: number;
  bestReps: number;
}

export interface LiftHistory {
  /** Stable key: the KeyLifts reference exercise id, or the name when absent. */
  id: string;
  /** Display name; same-named variations get a suffix, e.g. "Bench Press · Day 3". */
  name: string;
  isMain: boolean;
  points: LiftPoint[];
  bestE1RM: number;
  latestE1RM: number;
  /** Sessions that beat every earlier session. The first session is the baseline, not a PR. */
  prDates: number[];
}

function mostCommon(values: (string | null | undefined)[]): string {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = '';
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

/**
 * Per-lift session-by-session best e1RM, with PR detection.
 * Lifts are keyed by reference exercise, not name: KeyLifts can run two
 * "Bench Press" variations with separate training maxes, and merging them
 * produces a saw-tooth chart and bogus PRs.
 */
export function liftHistories(workouts: Workout[]): LiftHistory[] {
  const flat = flattenSets(workouts).filter((f) => isWorkingSet(f.set));
  const byLift = new Map<string, FlatSet[]>();
  for (const f of flat) {
    const id = f.exercise.reference_exercise_id || `name:${f.exercise.name || 'Unnamed'}`;
    const arr = byLift.get(id) ?? [];
    arr.push(f);
    byLift.set(id, arr);
  }

  const drafts: { history: LiftHistory; day: string; tier: string }[] = [];
  for (const [id, sets] of byLift) {
    const byDay = new Map<number, FlatSet>();
    for (const f of sets) {
      const key = startOfDay(f.date);
      const cur = byDay.get(key);
      if (!cur || f.e1rm > cur.e1rm) byDay.set(key, f);
    }
    const points: LiftPoint[] = [...byDay.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, f]) => ({
        date: f.date,
        e1rm: f.e1rm,
        bestWeight: f.set.weight as number,
        bestReps: f.set.reps as number,
      }));

    const prDates: number[] = [];
    let running = points[0].e1rm;
    for (const p of points.slice(1)) {
      if (p.e1rm > running + 0.01) {
        prDates.push(startOfDay(p.date));
        running = p.e1rm;
      }
    }

    // One vote per session, not per set.
    const sessions = [...new Map(sets.map((f) => [f.exercise.id, f])).values()];
    const tier = mostCommon(sessions.map((f) => f.exercise.type));
    drafts.push({
      history: {
        id,
        // Newest name wins, so imported "Squat" reads "Back squat" once logged here.
        name: sets[sets.length - 1].exercise.name || 'Unnamed',
        isMain: tier === 'T1',
        points,
        bestE1RM: points.reduce((m, p) => Math.max(m, p.e1rm), 0),
        latestE1RM: points[points.length - 1].e1rm,
        prDates,
      },
      day: mostCommon(sessions.map((f) => f.workout.name)),
      tier,
    });
  }

  // Label same-named variations by their usual day, else their tier, else a number.
  // When split by tier, the T1 variation keeps the plain name: the UI already tags it T1.
  const byName = new Map<string, typeof drafts>();
  for (const d of drafts) {
    const group = byName.get(d.history.name) ?? [];
    group.push(d);
    byName.set(d.history.name, group);
  }
  const isDistinct = (labels: string[]) =>
    labels.every(Boolean) && new Set(labels).size === labels.length;
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const byDay = isDistinct(group.map((d) => d.day));
    const byTier = !byDay && isDistinct(group.map((d) => d.tier));
    group.forEach((d, i) => {
      if (byTier && d.tier === 'T1') return;
      const suffix = byDay ? d.day : byTier ? d.tier : String(i + 1);
      d.history.name = `${d.history.name} · ${suffix}`;
    });
  }

  const histories = drafts.map((d) => d.history);
  histories.sort((a, b) => {
    if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
    return b.points.length - a.points.length;
  });
  return histories;
}

export interface RecentPR {
  exercise: string;
  date: Date;
  e1rm: number;
  weight: number;
  reps: number;
}

/** All e1RM PRs, newest first. */
export function recentPRs(histories: LiftHistory[]): RecentPR[] {
  const prs: RecentPR[] = [];
  for (const h of histories) {
    const prSet = new Set(h.prDates);
    for (const p of h.points) {
      if (prSet.has(startOfDay(p.date))) {
        prs.push({
          exercise: h.name,
          date: p.date,
          e1rm: p.e1rm,
          weight: p.bestWeight,
          reps: p.bestReps,
        });
      }
    }
  }
  prs.sort((a, b) => b.date.getTime() - a.date.getTime());
  return prs;
}

// ---------- volume & fatigue ----------

export interface WeekVolume {
  week: string;
  label: string;
  start: Date;
  tonnage: number;
  sets: number;
  workouts: number;
  byMuscle: Record<string, number>;
}

export function weeklyVolume(workouts: Workout[]): WeekVolume[] {
  const flat = flattenSets(workouts);
  const map = new Map<string, WeekVolume>();
  const seenPerWeek = new Map<string, Set<string>>();

  for (const f of flat) {
    if (!isLoadedSet(f.set)) continue;
    const wk = weekKey(f.date);
    let wv = map.get(wk);
    if (!wv) {
      const monday = mondayOf(f.date);
      wv = {
        week: wk,
        label: monday.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        start: monday,
        tonnage: 0,
        sets: 0,
        workouts: 0,
        byMuscle: {},
      };
      map.set(wk, wv);
      seenPerWeek.set(wk, new Set());
    }
    wv.tonnage += f.tonnage;
    wv.sets += 1;
    wv.byMuscle[f.muscle] = (wv.byMuscle[f.muscle] ?? 0) + f.tonnage;
    const seen = seenPerWeek.get(wk) as Set<string>;
    if (!seen.has(f.workout.id)) {
      seen.add(f.workout.id);
      wv.workouts += 1;
    }
  }
  return [...map.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
}

export interface FatigueState {
  acute: number;
  chronic: number;
  ratio: number;
  status: 'detraining' | 'optimal' | 'high' | 'spike';
}

/** Acute:chronic workload ratio (ACWR) from the most recent weeks. */
export function fatigue(weeks: WeekVolume[]): FatigueState | null {
  if (weeks.length < 2) return null;
  const last = weeks[weeks.length - 1];
  const prior = weeks.slice(Math.max(0, weeks.length - 5), weeks.length - 1);
  const chronic = prior.reduce((s, w) => s + w.tonnage, 0) / (prior.length || 1);
  const acute = last.tonnage;
  const ratio = chronic > 0 ? acute / chronic : 0;
  let status: FatigueState['status'];
  if (ratio < 0.8) status = 'detraining';
  else if (ratio <= 1.3) status = 'optimal';
  else if (ratio <= 1.5) status = 'high';
  else status = 'spike';
  return { acute, chronic, ratio, status };
}

// ---------- calendar / consistency ----------

export interface DayCell {
  date: Date;
  ts: number;
  tonnage: number;
  workouts: number;
}

export function trainingDays(workouts: Workout[]): Map<number, DayCell> {
  const map = new Map<number, DayCell>();
  for (const w of workouts) {
    const d = workoutDate(w);
    if (!d) continue;
    const ts = startOfDay(d);
    let cell = map.get(ts);
    if (!cell) {
      cell = { date: new Date(ts), ts, tonnage: 0, workouts: 0 };
      map.set(ts, cell);
    }
    cell.workouts += 1;
    for (const ex of w.exercises ?? [])
      for (const s of ex.exercise_sets ?? []) cell.tonnage += setTonnage(s);
  }
  return map;
}

export interface ConsistencyStats {
  sessionsPerWeek: number;
  longestStreakWeeks: number;
  activeWeeks: number;
  totalWeeks: number;
  longestGapDays: number;
  last28: number;
}

export function consistency(workouts: Workout[]): ConsistencyStats {
  const dates = workouts
    .map((w) => workoutDate(w))
    .filter((d): d is Date => d != null)
    .sort((a, b) => a.getTime() - b.getTime());
  if (dates.length === 0)
    return {
      sessionsPerWeek: 0,
      longestStreakWeeks: 0,
      activeWeeks: 0,
      totalWeeks: 0,
      longestGapDays: 0,
      last28: 0,
    };

  const weeks = new Set(dates.map((d) => weekKey(d)));
  const spanDays = (dates[dates.length - 1].getTime() - dates[0].getTime()) / 86400000;
  const totalWeeks = Math.max(1, Math.ceil(spanDays / 7));

  const weekList = [...weeks].sort();
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const wk of weekList) {
    const monday = mondayFromMember(dates, wk);
    if (prev && Math.round((monday.getTime() - prev.getTime()) / 86400000) === 7) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    prev = monday;
  }

  let longestGap = 0;
  for (let i = 1; i < dates.length; i++) {
    const gap = (startOfDay(dates[i]) - startOfDay(dates[i - 1])) / 86400000;
    longestGap = Math.max(longestGap, gap);
  }

  const now = Date.now();
  const last28 = dates.filter((d) => now - d.getTime() <= 28 * 86400000).length;

  return {
    sessionsPerWeek: dates.length / totalWeeks,
    longestStreakWeeks: longest,
    activeWeeks: weeks.size,
    totalWeeks,
    longestGapDays: Math.round(longestGap),
    last28,
  };
}

function mondayFromMember(dates: Date[], wk: string): Date {
  const member = dates.find((d) => weekKey(d) === wk) as Date;
  return mondayOf(member);
}
