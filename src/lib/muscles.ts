// Best-effort mapping from exercise name -> muscle group, by keyword.
// KeyLifts exposes free-text exercise names, so we match on substrings.

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Legs'
  | 'Arms'
  | 'Core'
  | 'Other';

const RULES: [RegExp, MuscleGroup][] = [
  // Specific names first: a generic keyword further down would misfile them.
  [/chest-supported row/i, 'Back'],
  [/face pull/i, 'Shoulders'],
  [/incline/i, 'Chest'],
  [/tibialis|tib raise|patrick step|step-down/i, 'Legs'],
  [/carry|farmer/i, 'Core'],
  [/bench|chest|fly|dip|push-?up|pec/i, 'Chest'],
  [/row|pull-?up|chin|lat|pulldown|deadlift|rdl|romanian|shrug|back extension|good ?morning/i, 'Back'],
  [/press|ohp|shoulder|lateral|delt|arnold|upright/i, 'Shoulders'],
  [/squat|lunge|leg|calf|hamstring|quad|glute|hip thrust|split|step-?up|farmer/i, 'Legs'],
  [/curl|tricep|extension|pushdown|skull|preacher|hammer/i, 'Arms'],
  [/sit|crunch|plank|ab|core|leg raise|rollout|hanging|russian/i, 'Core'],
];

const cache = new Map<string, MuscleGroup>();

export function muscleGroup(name: string | null | undefined): MuscleGroup {
  if (!name) return 'Other';
  const key = name.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  let group: MuscleGroup = 'Other';
  for (const [re, g] of RULES) {
    if (re.test(name)) {
      group = g;
      break;
    }
  }
  cache.set(key, group);
  return group;
}

export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  Chest: '#f97316',
  Back: '#3b82f6',
  Shoulders: '#a855f7',
  Legs: '#22c55e',
  Arms: '#eab308',
  Core: '#ec4899',
  Other: '#64748b',
};
