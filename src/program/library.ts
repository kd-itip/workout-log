import type { MuscleGroup } from '../lib/muscles';
import type { LoadKind, Measure } from './program';

export interface LibraryExercise {
  /** Also the liftId of every routine slot made from it, so history follows the movement. */
  id: string;
  name: string;
  muscle: MuscleGroup;
  equipment: string;
  measure: Measure;
  load: LoadKind;
  /** Load increase once the top of the range is reached. */
  step: number;
  /** Created by the user rather than built in. */
  custom?: boolean;
}

type Row = [
  id: string,
  name: string,
  muscle: MuscleGroup,
  equipment: string,
  measure?: Measure,
  load?: LoadKind,
  step?: number,
];

const ROWS: Row[] = [
  // Legs
  ['back-squat', 'Back squat', 'Legs', 'Barbell'],
  ['front-squat', 'Front squat', 'Legs', 'Barbell'],
  ['goblet-squat', 'Goblet squat', 'Legs', 'Dumbbell / kettlebell'],
  ['atg-split-squat', 'ATG split squat', 'Legs', 'Dumbbells'],
  ['bulgarian-split-squat', 'Bulgarian split squat', 'Legs', 'Dumbbells'],
  ['lunge', 'Walking lunge', 'Legs', 'Dumbbells'],
  ['step-up', 'Step-up', 'Legs', 'Box + dumbbells'],
  ['patrick-step', 'Patrick step / step-down', 'Legs', 'Step / plate'],
  ['leg-press', 'Leg press', 'Legs', 'Machine', 'reps', 'weight', 10],
  ['leg-extension', 'Leg extension', 'Legs', 'Machine'],
  ['hamstring-curl', 'Hamstring curl', 'Legs', 'Machine'],
  ['romanian-deadlift', 'Romanian deadlift', 'Legs', 'Barbell / dumbbells'],
  ['hip-thrust', 'Hip thrust', 'Legs', 'Barbell / machine'],
  ['glute-bridge', 'Glute bridge', 'Legs', 'Bodyweight / barbell'],
  ['kettlebell-swing', 'Kettlebell swing', 'Legs', 'Kettlebell'],
  ['calf-raise', 'Calf raise (machine)', 'Legs', 'Machine', 'reps', 'weight', 10],
  ['standing-calf-raise', 'Standing calf raise', 'Legs', 'Dumbbell / kettlebell'],
  ['tibialis-raise', 'Tibialis raise', 'Legs', 'Machine / wall'],
  ['tibialis-raise-bodyweight', 'Tibialis raise (bodyweight)', 'Legs', 'Wall / band', 'reps', 'bodyweight'],
  // Chest
  ['bench-press', 'Barbell bench press', 'Chest', 'Barbell + bench'],
  ['db-bench-press', 'Dumbbell bench press', 'Chest', 'Dumbbells + bench'],
  ['incline-db-press', 'Incline dumbbell press', 'Chest', 'Dumbbells + bench'],
  ['chest-press', 'Machine chest press', 'Chest', 'Machine / dumbbells'],
  ['cable-fly', 'Cable fly', 'Chest', 'Cable'],
  ['push-up', 'Push-up', 'Chest', 'Bodyweight', 'reps', 'bodyweight'],
  ['dip', 'Dip', 'Chest', 'Dip bars', 'reps', 'bodyweight'],
  // Back
  ['deadlift', 'Deadlift', 'Back', 'Barbell', 'reps', 'weight', 10],
  ['pull-up', 'Pull-up', 'Back', 'Pull-up bar', 'reps', 'bodyweight'],
  ['chin-up', 'Chin-up', 'Back', 'Pull-up bar', 'reps', 'bodyweight'],
  ['assisted-pullup', 'Assisted pull-up', 'Back', 'Assist machine / band', 'reps', 'assist'],
  ['pullup-eccentric', 'Pull-up eccentric', 'Back', 'Pull-up bar', 'reps', 'bodyweight'],
  ['lat-pulldown', 'Lat pulldown', 'Back', 'Cable'],
  ['band-pulldown', 'Band lat pulldown', 'Back', 'Resistance band', 'reps', 'band'],
  ['barbell-row', 'Barbell row', 'Back', 'Barbell'],
  ['db-row', 'One-arm dumbbell row', 'Back', 'Dumbbell + bench'],
  ['chest-supported-row', 'Chest-supported row', 'Back', 'Machine / dumbbells'],
  ['cable-row', 'Seated cable row', 'Back', 'Cable'],
  ['inverted-row', 'Inverted row', 'Back', 'Rack + bar', 'reps', 'bodyweight'],
  ['back-extension', '45° back extension', 'Back', 'Back-extension bench'],
  ['shrug', 'Shrug', 'Back', 'Dumbbells / barbell'],
  // Shoulders
  ['overhead-press', 'Dumbbell overhead press', 'Shoulders', 'Dumbbells / kettlebell'],
  ['barbell-overhead-press', 'Barbell overhead press', 'Shoulders', 'Barbell'],
  ['lateral-raise', 'Lateral raise', 'Shoulders', 'Dumbbells', 'reps', 'weight', 2.5],
  ['rear-delt-fly', 'Rear delt fly', 'Shoulders', 'Dumbbells / machine', 'reps', 'weight', 2.5],
  ['face-pull', 'Face pull', 'Shoulders', 'Cable'],
  // Arms
  ['barbell-curl', 'Barbell curl', 'Arms', 'Barbell'],
  ['db-curl', 'Dumbbell curl', 'Arms', 'Dumbbells', 'reps', 'weight', 2.5],
  ['hammer-curl', 'Hammer curl', 'Arms', 'Dumbbells', 'reps', 'weight', 2.5],
  ['triceps-pushdown', 'Triceps pushdown', 'Arms', 'Cable'],
  ['overhead-triceps-extension', 'Overhead triceps extension', 'Arms', 'Cable / dumbbell'],
  ['skull-crusher', 'Skull crusher', 'Arms', 'EZ bar / dumbbells'],
  // Core
  ['plank', 'Plank', 'Core', 'Bodyweight', 'time', 'bodyweight'],
  ['side-plank', 'Side plank', 'Core', 'Bodyweight', 'time', 'bodyweight'],
  ['dead-bug', 'Dead bug', 'Core', 'Bodyweight', 'reps', 'bodyweight'],
  ['hanging-leg-raise', 'Hanging leg raise', 'Core', 'Pull-up bar', 'reps', 'bodyweight'],
  ['cable-crunch', 'Cable crunch', 'Core', 'Cable'],
  ['ab-wheel', 'Ab wheel rollout', 'Core', 'Ab wheel', 'reps', 'bodyweight'],
  ['pallof-press', 'Pallof press', 'Core', 'Cable / band'],
  ['farmer-carry', 'Farmer carry', 'Core', 'Dumbbells / kettlebells', 'time'],
  ['suitcase-carry', 'Suitcase carry', 'Core', 'Kettlebell', 'time'],
  // Conditioning and warm-ups
  ['sled', 'Sled push / drag', 'Other', 'Sled', 'time'],
  ['dynamic-warmup', 'Dynamic warm-up', 'Other', 'Bodyweight / bands', 'time', 'bodyweight'],
  ['rower', 'Rowing machine', 'Other', 'Rower', 'time', 'bodyweight'],
  ['bike', 'Stationary bike', 'Other', 'Bike', 'time', 'bodyweight'],
  ['incline-walk', 'Incline walk', 'Other', 'Treadmill', 'time', 'bodyweight'],
  ['jump-rope', 'Jump rope', 'Other', 'Rope', 'time', 'bodyweight'],
];

export const LIBRARY: LibraryExercise[] = ROWS.map(
  ([id, name, muscle, equipment, measure = 'reps', load = 'weight', step = 5]) => ({
    id,
    name,
    muscle,
    equipment,
    measure,
    load,
    step,
  }),
);

export const LIBRARY_BY_ID = new Map(LIBRARY.map((x) => [x.id, x]));
