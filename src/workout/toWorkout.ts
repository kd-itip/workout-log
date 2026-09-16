import type { Workout } from '../api/types';
import type { Session } from './model';

/** A finished session in the flat workout shape the analytics and charts read. */
export function sessionToWorkout(s: Session): Workout {
  return {
    id: s.id,
    name: s.dayName,
    date_started: s.startedAt,
    date_completed: s.finishedAt,
    week: s.week,
    note: s.note || null,
    cycle_id: `block-${s.blockStart}`,
    exercises: s.exercises
      .filter((e) => !e.skipped)
      .map((e, i) => {
        const exerciseId = `${s.id}-${i}`;
        return {
          id: exerciseId,
          name: e.name,
          muscle: e.muscle,
          type: e.kind === 'main' ? 'T1' : 'assistance',
          sequence: i,
          superset: null,
          note: e.note || null,
          date_completed: s.finishedAt,
          reference_exercise_id: e.liftId,
          workout_id: s.id,
          exercise_sets: e.sets
            .filter((x) => x.done)
            .map((x, j) => ({
              id: `${exerciseId}-${j}`,
              type: 'regular',
              // Only added weight on rep work feeds e1RM and volume; assistance would count backwards.
              reps: e.measure === 'reps' ? x.reps : null,
              weight: e.load === 'weight' ? x.weight : null,
              percentage: null,
              sequence: j,
              date_completed: s.finishedAt,
              duration: x.seconds,
              distance: null,
              band_resistance: 0,
              body_weight_for_set: null,
              reps_in_reserve: x.rir,
              rate_perceived_exertion: null,
              exercise_id: exerciseId,
            })),
        };
      }),
  };
}
