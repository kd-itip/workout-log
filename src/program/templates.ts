// Built-in starter routines. Picking one copies it into the user's routines.

import { muscleGroup } from '../lib/muscles';
import { LIBRARY_BY_ID } from './library';
import { looksLikeBarbell, type PlannedSet, type Program, type ProgramExercise } from './program';

const sets = (count: number, min: number, max: number, rest: number): PlannedSet[] =>
  Array.from({ length: count }, () => ({ min, max, rest }));

type SlotInput = Pick<ProgramExercise, 'id' | 'liftId' | 'name' | 'sets'> &
  Partial<Omit<ProgramExercise, 'id' | 'liftId' | 'name' | 'sets'>>;

function slot(e: SlotInput): ProgramExercise {
  const lib = LIBRARY_BY_ID.get(e.liftId);
  const equipment = e.equipment ?? lib?.equipment ?? '';
  const load = e.load ?? lib?.load ?? 'weight';
  return {
    muscle: lib?.muscle ?? muscleGroup(e.name),
    kind: 'accessory',
    measure: lib?.measure ?? 'reps',
    load,
    rir: '2',
    step: lib?.step ?? 5,
    progress: true,
    plateCalc: load === 'weight' && looksLikeBarbell(equipment),
    tempo: '',
    progression: '',
    equipment,
    notes: '',
    ...e,
  };
}

/** Transcribed from 3_Day_Full_Body_Longevity_ATG_Program.xlsx. */
const LONGEVITY_3DAY: Program = {
  id: 'tpl-longevity-3day',
  name: '3-Day Full Body (Longevity)',
  summary:
    '2 gym days + 1 home rack day: sled work, pull-up progression, mobility and joint-friendly strength. Most sets end ~2 reps in reserve.',
  blockWeeks: 12,
  deloadWeeks: [6, 12],
  days: [
    {
      id: 'day1',
      name: 'Day 1',
      location: 'Gym',
      weekday: 'Monday',
      focus: 'ATG / knee ability + pull-up skill + full body',
      exercises: [
        slot({ id: 'd1-sled', liftId: 'sled', name: 'Sled warm-up: backward drag + forward push', kind: 'warmup', sets: sets(1, 480, 600, 0), rir: '3+', tempo: 'Smooth short steps; no grinding', progression: 'Add load only when pace and form stay smooth', equipment: 'Sled', notes: 'Moderate conditioning; backward work first' }),
        slot({ id: 'd1-split-squat', liftId: 'atg-split-squat', name: 'ATG split squat', sets: sets(3, 8, 12, 105), perSide: 'leg', tempo: 'Controlled deep ROM; heel down where possible', progression: 'Bodyweight → DBs; add load after 3×12 clean', equipment: 'Dumbbells', notes: 'Use support/elevation if needed' }),
        slot({ id: 'd1-assisted-pullup', liftId: 'assisted-pullup', name: 'Assisted pull-up', kind: 'main', sets: sets(3, 5, 8, 150), tempo: 'Full controlled hang to chest-up pull', progression: '3×8 → reduce assistance one step', equipment: 'Assisted pull-up machine / band', notes: 'Primary pull-up skill' }),
        slot({ id: 'd1-incline-press', liftId: 'incline-db-press', name: 'Incline dumbbell press', kind: 'main', sets: sets(2, 6, 10, 120), tempo: '2–3 sec down; controlled press', progression: '2×10 → small load increase', equipment: 'DB + bench', notes: 'Shoulders comfortable; neutral grip okay' }),
        slot({ id: 'd1-rdl', liftId: 'romanian-deadlift', name: 'Romanian deadlift', kind: 'main', sets: sets(2, 6, 10, 150), tempo: 'Hips back; neutral spine; stop at hamstring limit', progression: '2×10 → small load increase', equipment: 'Barbell or DB', notes: 'No need to chase floor depth' }),
        slot({ id: 'd1-chest-supported-row', liftId: 'chest-supported-row', name: 'Chest-supported row', sets: sets(2, 8, 12, 90), tempo: 'Pause briefly at top', progression: '2×12 → small load increase', equipment: 'Machine / DB', notes: 'Balances pressing' }),
        slot({ id: 'd1-tib-raise', liftId: 'tibialis-raise', name: 'Tibialis raise', sets: sets(2, 15, 25, 60), rir: '2–3', tempo: 'Full dorsiflexion', progression: '25 reps → harder angle/load', equipment: 'Machine / wall', notes: 'Lower-leg resilience' }),
        slot({ id: 'd1-calf-raise', liftId: 'calf-raise', name: 'Calf raise', sets: sets(2, 10, 15, 75), tempo: 'Pause stretch and top', progression: '2×15 → add load', equipment: 'Machine', notes: 'Controlled ROM' }),
        slot({ id: 'd1-face-pull', liftId: 'face-pull', name: 'Face pull', sets: sets(2, 12, 20, 60), rir: '2–3', tempo: 'Elbows comfortable; no jerking', progression: '20 → small load increase', equipment: 'Cable', notes: 'Upper-back/shoulder accessory' }),
        slot({ id: 'd1-farmer-carry', liftId: 'farmer-carry', name: 'Farmer carry', sets: sets(3, 30, 45, 75), rir: '2–3', tempo: 'Tall posture; steady steps', progression: '45 sec → add small load', equipment: 'DB / KB', notes: 'Grip + trunk + gait' }),
      ],
    },
    {
      id: 'day2',
      name: 'Day 2',
      location: 'Home',
      weekday: 'Wednesday',
      focus: 'Traditional strength + horizontal pulling',
      exercises: [
        slot({ id: 'd2-warmup', liftId: 'dynamic-warmup', name: 'Dynamic warm-up', kind: 'warmup', sets: sets(1, 360, 480, 0), rir: '—', tempo: 'Easy movement; gradually increase ROM', progression: 'Keep easy', equipment: 'Bands / bodyweight', notes: 'Hip, ankle, shoulder movement' }),
        slot({ id: 'd2-back-squat', liftId: 'back-squat', name: 'Back squat', kind: 'main', sets: sets(3, 5, 8, 150), tempo: '2–3 sec down; controlled depth', progression: '3×8 → add 2.5–5 lb', equipment: 'Rack + barbell', notes: 'Main home strength lift' }),
        slot({ id: 'd2-bench-press', liftId: 'bench-press', name: 'Barbell bench press', kind: 'main', sets: sets(3, 5, 8, 150), tempo: 'Controlled touch; no bouncing', progression: '3×8 → add 2.5–5 lb', equipment: 'Rack + bench + barbell', notes: 'Main press' }),
        slot({ id: 'd2-inverted-row', liftId: 'inverted-row', name: 'Barbell inverted row', sets: sets(3, 8, 12, 105), tempo: 'Rigid body; chest toward bar', progression: '12s → lower bar / elevate feet', equipment: 'Rack + barbell', notes: 'Home substitute for pull-ups' }),
        slot({ id: 'd2-rdl', liftId: 'romanian-deadlift', name: 'Romanian deadlift', kind: 'main', sets: sets(2, 6, 10, 150), tempo: 'Hinge; controlled stretch', progression: '2×10 → small load increase', equipment: 'Barbell', notes: 'Posterior chain' }),
        slot({ id: 'd2-band-pulldown', liftId: 'band-pulldown', name: 'Band lat pulldown / kneeling pulldown', sets: sets(2, 10, 15, 75), tempo: 'Drive elbows down; slow return', progression: '15s → stronger band / more tension', equipment: 'Resistance band', notes: 'Vertical-pull pattern at home' }),
        slot({ id: 'd2-overhead-press', liftId: 'overhead-press', name: 'DB or kettlebell overhead press', sets: sets(2, 8, 10, 90), tempo: 'No excessive back arch', progression: '2×10 → small load increase', equipment: 'DB / kettlebell', notes: 'Use neutral grip if preferred' }),
        slot({ id: 'd2-suitcase-carry', liftId: 'suitcase-carry', name: 'Kettlebell suitcase carry', sets: sets(2, 30, 45, 60), perSide: 'side', rir: '2–3', tempo: 'Stay upright; resist leaning', progression: '45 sec → add load', equipment: 'Kettlebell', notes: 'Lateral core + grip' }),
        slot({ id: 'd2-tib-raise', liftId: 'tibialis-raise-bodyweight', name: 'Band tibialis raise / bodyweight tib raise', sets: sets(2, 15, 25, 60), rir: '2–3', tempo: 'Controlled ankle motion', progression: '25 → harder setup', equipment: 'Band / wall', notes: 'Lower-leg work' }),
        slot({ id: 'd2-calf-raise', liftId: 'standing-calf-raise', name: 'Standing calf raise', sets: sets(2, 10, 15, 60), tempo: 'Full comfortable ROM', progression: '15 → add DB/KB load', equipment: 'DB / KB', notes: 'Use rack for balance' }),
      ],
    },
    {
      id: 'day3',
      name: 'Day 3',
      location: 'Gym',
      weekday: 'Saturday',
      focus: 'Pull-up emphasis + joint-friendly full body',
      exercises: [
        slot({ id: 'd3-sled', liftId: 'sled', name: 'Sled warm-up: backward drag + forward push', kind: 'warmup', sets: sets(1, 480, 600, 0), rir: '3+', tempo: 'Smooth continuous steps', progression: 'Gradually increase load or distance', equipment: 'Sled', notes: 'Do not turn it into a max-effort sprint' }),
        slot({ id: 'd3-patrick-step', liftId: 'patrick-step', name: 'Patrick step / controlled step-down', sets: sets(2, 10, 15, 75), perSide: 'leg', rir: '2–3', tempo: 'Slow lower; knee tracks over toes', progression: '15s → increase step height/load gradually', equipment: 'Step / plate', notes: 'Knee control' }),
        slot({ id: 'd3-assisted-pullup', liftId: 'assisted-pullup', name: 'Assisted pull-up', kind: 'main', sets: sets(4, 4, 8, 150), rir: '1–2', tempo: 'Strict reps; controlled bottom', progression: '4×8 → reduce assistance', equipment: 'Assisted machine / band', notes: 'Highest pull-up volume day' }),
        slot({ id: 'd3-pullup-eccentric', liftId: 'pullup-eccentric', name: 'Pull-up eccentric', sets: sets(2, 2, 3, 90), extra: '3–5 sec down', rir: '3', tempo: 'Step to top; lower under control', progression: 'Longer controlled eccentric before adding reps', equipment: 'Pull-up bar', notes: 'Skip if elbows/shoulders feel irritated' }),
        slot({ id: 'd3-chest-press', liftId: 'chest-press', name: 'Machine or DB chest press', sets: sets(2, 8, 12, 105), tempo: 'Comfortable shoulder path', progression: '2×12 → add small load', equipment: 'Machine / DB', notes: 'Moderate pressing' }),
        slot({ id: 'd3-cable-row', liftId: 'cable-row', name: 'Cable row', sets: sets(2, 8, 12, 90), tempo: 'Controlled squeeze', progression: '2×12 → add load', equipment: 'Cable', notes: 'Horizontal pull' }),
        slot({ id: 'd3-back-extension', liftId: 'back-extension', name: '45° back extension', sets: sets(2, 10, 15, 90), tempo: 'Move through hips; neutral spine', progression: '15 → light external load', equipment: 'Back-extension bench', notes: 'Posterior chain without heavy axial loading' }),
        slot({ id: 'd3-hamstring-curl', liftId: 'hamstring-curl', name: 'Hamstring curl', sets: sets(2, 10, 15, 75), tempo: 'Smooth full ROM', progression: '15 → small load increase', equipment: 'Machine', notes: 'Knee flexor strength' }),
        slot({ id: 'd3-face-pull', liftId: 'face-pull', name: 'Face pull', sets: sets(2, 15, 20, 60), rir: '2–3', tempo: 'Controlled', progression: '20 → small load increase', equipment: 'Cable', notes: 'Shoulder/upper back' }),
        slot({ id: 'd3-farmer-carry', liftId: 'farmer-carry', name: 'Farmer carry', sets: sets(3, 30, 45, 75), rir: '2–3', tempo: 'Tall posture', progression: '45 sec → add load', equipment: 'DB / KB', notes: 'Grip + trunk' }),
      ],
    },
  ],
  mobility: [
    { id: 'couch-stretch', name: 'Couch stretch', dose: '30–45 sec / side', area: 'Hip flexor / quad', how: 'Glute lightly squeezed; ribs down', progression: 'Move closer to wall gradually', avoid: 'Forcing knee flexion' },
    { id: 'elephant-walk', name: 'Elephant walk', dose: '10 reps / side', area: 'Hamstrings', how: 'Alternate knees; hinge at hips', progression: 'Straighter legs over time', avoid: 'Rounding aggressively' },
    { id: 'deep-squat-hold', name: 'Supported deep squat hold', dose: '2 × 20–30 sec', area: 'Ankles / hips', how: 'Hold rack for support', progression: 'Less hand support / longer hold', avoid: 'Painful depth' },
    { id: 'wall-slide', name: 'Shoulder wall slide', dose: '8–12 reps', area: 'Shoulders / thoracic', how: 'Keep movement controlled', progression: 'Improve range without shrugging', avoid: 'Forcing hands to wall' },
    { id: 'dead-hang', name: 'Dead hang (gym, optional)', dose: '2 × 10–20 sec', area: 'Shoulder / grip', how: 'Active, comfortable hang', progression: 'Gradually increase time', avoid: 'Pain/numbness' },
  ],
  guide: {
    rules: [
      { topic: 'Main lift reps', rule: '5–8 or 6–10', detail: 'Strength + muscle without needing maximal loads. Stop ~2 RIR.' },
      { topic: 'Accessory reps', rule: '8–15', detail: 'Good balance of muscle stimulus and manageable joint loading. Controlled reps.' },
      { topic: 'Joint/ATG work', rule: '10–25', detail: 'Lower loads and controlled range of motion. Pain-free ROM.' },
      { topic: 'Failure', rule: 'Avoid routine failure', detail: 'Reduces unnecessary fatigue and technique breakdown. Usually 1–3 RIR.' },
      { topic: 'Tempo', rule: '2–3 sec lowering; controlled turn; strong lift', detail: 'Control without extremely long sets. No bouncing.' },
      { topic: 'Rest', rule: '2–3 min compounds; 60–120 sec accessories', detail: 'Preserve quality. Take longer if needed.' },
      { topic: 'Pain rule', rule: 'No sharp or worsening joint pain', detail: 'Longevity priority. Regress ROM/load or stop the exercise.' },
      { topic: 'Progression', rule: 'Double progression', detail: 'Small sustainable increases. Reach top reps, then add small load.' },
    ],
    progression: [
      { topic: 'Double progression', rule: 'Keep weight until all sets reach the top of the rep range with ~2 RIR', detail: 'Example: 3×5–8 at 8/8/8 → add small load next time. If reps fall below range, keep or reduce load.' },
      { topic: 'Load jumps', rule: 'Use the smallest practical increase', detail: 'Upper body ~2.5–5 lb total; lower body ~5–10 lb when appropriate. Smaller jumps are fine.' },
      { topic: 'Sled', rule: 'Progress distance/time first, load second; keep it smooth', detail: '8 min → 10 min before making it much heavier. Avoid grinding.' },
      { topic: 'Deload', rule: 'Around week 6 and/or 12, or earlier if recovery flags appear', detail: 'Reduce sets ~30–50% and/or load ~10–15%. Return gradually.' },
      { topic: 'Recovery flags', rule: 'Joint irritation, worsening sleep, declining performance, unusual fatigue', detail: 'Two or more flags = hold progression. Reduce volume before intensity.' },
      { topic: 'Pain', rule: '0–2/10 mild discomfort may be monitored; sharp or worsening pain is not a target', detail: 'Regress ROM/load. Stop and assess persistent symptoms.' },
    ],
    pullupStages: [
      { stage: 1, day1: 'Assisted 3×5–8', day3: 'Assisted 4×4–8 + optional 2×2 eccentrics', home: 'Inverted row 3×8–12 + band pulldown 2×10–15', advance: 'All sets clean at top of range', rule: 'No swinging or neck reaching' },
      { stage: 2, day1: 'Less assistance 3×5–8', day3: 'Less assistance 4×4–8 + eccentrics', home: 'Progress row angle + band tension', advance: 'Repeat top reps cleanly', rule: 'Reduce assistance gradually' },
      { stage: 3, day1: '1–3 unassisted singles, then assisted work', day3: 'Unassisted singles + assisted back-off sets', home: 'Maintain rows', advance: 'Singles are smooth and repeatable', rule: 'Never grind a first pull-up' },
      { stage: 4, day1: 'Unassisted 3×2–5', day3: 'Unassisted 4×2–5', home: 'Rows 2–3 sets', advance: '3–4 sets reach 5 clean reps', rule: 'Build reps before adding weight' },
    ],
    pullupTechnique: [
      'Start from a controlled hang',
      'Shoulders stay active',
      'Drive elbows down',
      'Chin clears the bar without craning',
      'Stop before form breaks',
    ],
    safety:
      'This is a training plan, not medical rehabilitation. New or persistent pain, swelling, instability, numbness, chest pain, or unusual shortness of breath should be assessed before pushing training.',
  },
};

const TWO_DAY_FULL_BODY: Program = {
  id: 'tpl-2day-full-body',
  name: '2-Day Full Body',
  summary: 'Two balanced full-body sessions a week for general strength. A simple place to start.',
  blockWeeks: 8,
  deloadWeeks: [],
  days: [
    {
      id: 'day-a',
      name: 'Day A',
      location: '',
      weekday: 'Monday',
      focus: 'Squat, push, pull',
      exercises: [
        slot({ id: 'a-goblet-squat', liftId: 'goblet-squat', name: 'Goblet squat', kind: 'main', sets: sets(3, 8, 12, 120) }),
        slot({ id: 'a-db-bench', liftId: 'db-bench-press', name: 'Dumbbell bench press', kind: 'main', sets: sets(3, 8, 12, 120) }),
        slot({ id: 'a-cable-row', liftId: 'cable-row', name: 'Seated cable row', sets: sets(3, 10, 12, 90) }),
        slot({ id: 'a-rdl', liftId: 'romanian-deadlift', name: 'Romanian deadlift', sets: sets(2, 8, 10, 120) }),
        slot({ id: 'a-plank', liftId: 'plank', name: 'Plank', sets: sets(3, 30, 45, 60) }),
      ],
    },
    {
      id: 'day-b',
      name: 'Day B',
      location: '',
      weekday: 'Thursday',
      focus: 'Hinge, pull, press',
      exercises: [
        slot({ id: 'b-leg-press', liftId: 'leg-press', name: 'Leg press', kind: 'main', sets: sets(3, 10, 12, 120) }),
        slot({ id: 'b-lat-pulldown', liftId: 'lat-pulldown', name: 'Lat pulldown', kind: 'main', sets: sets(3, 8, 12, 90) }),
        slot({ id: 'b-overhead-press', liftId: 'overhead-press', name: 'Dumbbell overhead press', sets: sets(3, 8, 10, 90) }),
        slot({ id: 'b-hip-thrust', liftId: 'hip-thrust', name: 'Hip thrust', sets: sets(3, 8, 12, 90) }),
        slot({ id: 'b-farmer-carry', liftId: 'farmer-carry', name: 'Farmer carry', sets: sets(3, 30, 40, 60) }),
      ],
    },
  ],
  mobility: [],
};

export const TEMPLATES: Program[] = [LONGEVITY_3DAY, TWO_DAY_FULL_BODY];
