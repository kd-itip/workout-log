import { useMemo, useState } from 'react';
import { useData, type NewExercise } from '../store/data';
import { LIBRARY, type LibraryExercise } from '../program/library';
import { LOAD_LABELS, type LoadKind, type Measure } from '../program/program';
import type { MuscleGroup } from '../lib/muscles';
import { Chips } from './Chips';

const MUSCLES: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Other'];
const LOADS: LoadKind[] = ['weight', 'assist', 'band', 'bodyweight'];

/**
 * Bottom sheet for choosing exercises from the library, or creating custom ones.
 * Adding one keeps the sheet open, so several can be added in one pass; the caller
 * only closes it (`onClose`) — configuring sets/reps happens afterward, per exercise.
 */
export function ExercisePicker({ onPick, onClose }: { onPick: (x: LibraryExercise) => void; onClose: () => void }) {
  const { customExercises, addCustomExercise } = useData();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'All'>('All');
  const [creating, setCreating] = useState(false);
  const [added, setAdded] = useState<Set<string>>(new Set());

  function pick(x: LibraryExercise) {
    onPick(x);
    setAdded((prev) => new Set(prev).add(x.id));
  }

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...customExercises, ...LIBRARY]
      .filter((x) => muscle === 'All' || x.muscle === muscle)
      .filter((x) => !q || x.name.toLowerCase().includes(q) || x.equipment.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customExercises, query, muscle]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={creating ? 'Create exercise' : 'Add exercise'}
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="sheet-head">
          <h2>{creating ? 'New exercise' : 'Add exercise'}</h2>
          <button className="link-btn" onClick={onClose}>
            {added.size ? `Close (${added.size} added)` : 'Close'}
          </button>
        </div>

        {creating ? (
          <CustomExerciseForm
            initialName={query}
            onCancel={() => setCreating(false)}
            onSave={(x) => {
              pick(addCustomExercise(x));
              setCreating(false);
            }}
          />
        ) : (
          <>
            <input
              className="input"
              type="search"
              placeholder="Search exercises or equipment"
              value={query}
              onChange={(ev) => setQuery(ev.target.value)}
            />
            <div style={{ marginTop: 10 }}>
              <Chips options={['All', ...MUSCLES] as const} value={muscle} onChange={setMuscle} />
            </div>
            <button className="btn block" style={{ marginTop: 8 }} onClick={() => setCreating(true)}>
              + Create custom exercise
            </button>
            <div className="pick-list">
              {list.map((x) => {
                const isAdded = added.has(x.id);
                return (
                  <div key={x.id} className="row">
                    <div style={{ minWidth: 0 }}>
                      <div className="lead">
                        {x.name}
                        {x.custom ? <span className="chip-tag">CUSTOM</span> : null}
                      </div>
                      <div className="meta">
                        {x.muscle} · {x.equipment}
                        {x.measure === 'time' ? ' · timed' : ''}
                      </div>
                    </div>
                    <button
                      className={`btn small${isAdded ? '' : ' primary'}`}
                      aria-pressed={isAdded}
                      disabled={isAdded}
                      onClick={() => pick(x)}
                    >
                      {isAdded ? '✓ Added' : '+ Add'}
                    </button>
                  </div>
                );
              })}
              {list.length === 0 ? (
                <p className="muted center">No matches. Create it as a custom exercise.</p>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CustomExerciseForm({
  initialName,
  onSave,
  onCancel,
}: {
  initialName: string;
  onSave: (x: NewExercise) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [muscle, setMuscle] = useState<MuscleGroup>('Other');
  const [equipment, setEquipment] = useState('');
  const [measure, setMeasure] = useState<Measure>('reps');
  const [load, setLoad] = useState<LoadKind>('weight');

  return (
    <div>
      <label className="field-label first" htmlFor="cx-name">
        Name
      </label>
      <input
        id="cx-name"
        className="input"
        value={name}
        placeholder="e.g. Landmine press"
        onChange={(ev) => setName(ev.target.value)}
      />
      <div className="field-label">Muscle group</div>
      <Chips options={MUSCLES} value={muscle} onChange={setMuscle} />
      <label className="field-label" htmlFor="cx-equipment">
        Equipment
      </label>
      <input
        id="cx-equipment"
        className="input"
        value={equipment}
        placeholder="e.g. Barbell"
        onChange={(ev) => setEquipment(ev.target.value)}
      />
      <div className="field-label">Measured by</div>
      <Chips options={['reps', 'time'] as const} labels={{ reps: 'Reps', time: 'Time' }} value={measure} onChange={setMeasure} />
      <div className="field-label">Load</div>
      <Chips options={LOADS} labels={LOAD_LABELS} value={load} onChange={setLoad} />
      <button
        className="btn primary block"
        style={{ marginTop: 18 }}
        disabled={!name.trim()}
        onClick={() =>
          onSave({ name: name.trim(), muscle, equipment: equipment.trim() || 'Other', measure, load, step: 5 })
        }
      >
        Save exercise
      </button>
      <button className="btn block" style={{ marginTop: 8 }} onClick={onCancel}>
        Back to library
      </button>
    </div>
  );
}
