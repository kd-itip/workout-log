// Types mirror the KeyLifts public API (read-only).
// Docs: https://keylifts.com/api/v1/docs

export interface ExerciseSet {
  id: string;
  /** warmup | regular | assistance | pr */
  type: string;
  reps: number | null;
  weight: number | null;
  /** Fraction of training max, e.g. 0.4 = 40%. */
  percentage: number | null;
  sequence?: number;
  date_completed: string | null;
  duration: number | null;
  distance: number | null;
  band_resistance: number;
  body_weight_for_set: number | null;
  reps_in_reserve: number | null;
  rate_perceived_exertion: number | null;
  exercise_id: string;
}

export interface Exercise {
  id: string;
  name: string;
  /** Muscle group when known; otherwise inferred from the name. */
  muscle?: string;
  /** T1 (main lift) | assistance | supplemental */
  type: string;
  sequence: number;
  superset: number | null;
  note: string | null;
  date_completed: string | null;
  reference_exercise_id: string | null;
  workout_id: string;
  exercise_sets: ExerciseSet[];
}

export interface Workout {
  id: string;
  name: string;
  date_started: string | null;
  date_completed: string | null;
  week: number | null;
  note: string | null;
  cycle_id: string;
  /** JSON string of pause intervals. */
  pauses?: string;
  exercises: Exercise[];
}

export interface PaginationMeta {
  total: number;
  limit: number;
  offset: number;
}

export interface WorkoutListResponse {
  data: Workout[];
  meta: PaginationMeta;
}
