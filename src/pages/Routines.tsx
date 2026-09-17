import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../store/data';
import { Card, Empty, SectionTitle } from '../components/ui';
import { Chips } from '../components/Chips';
import { NumInput } from '../components/NumInput';
import { ExercisePicker } from '../components/ExercisePicker';
import { IconBack } from '../components/icons';
import { TEMPLATES } from '../program/templates';
import {
  KIND_LABELS,
  LOAD_LABELS,
  WEEKDAYS,
  blankDay,
  dayLabel,
  move,
  restText,
  slotFromLibrary,
  targetText,
  updateDay,
  updateSlot,
  type ExerciseKind,
  type LoadKind,
  type PlannedSet,
  type Program,
  type ProgramDay,
  type ProgramExercise,
} from '../program/program';

const KINDS: ExerciseKind[] = ['main', 'accessory', 'warmup'];
const LOADS: LoadKind[] = ['weight', 'assist', 'band', 'bodyweight'];

function countExercises(p: Program): number {
  return p.days.reduce((n, d) => n + d.exercises.length, 0);
}

/** The routine, day and slot named in the URL, plus an updater for that routine. */
function useRoutineParams() {
  const { programId = '', dayId = '', slotId = '' } = useParams();
  const { programs, updateProgram } = useData();
  const routine = programs.find((p) => p.id === programId);
  const day = routine?.days.find((d) => d.id === dayId);
  const slot = day?.exercises.find((e) => e.id === slotId);
  const update = (fn: (p: Program) => Program) => updateProgram(programId, fn);
  return { routine, day, slot, update };
}

function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="back-link">
      <IconBack size={18} /> {label}
    </Link>
  );
}

/**
 * Sticky bar for an editing screen: a back arrow plus an explicit "Done" button,
 * so leaving the screen is never just an unlabeled arrow. Every field on these
 * screens saves as you type, so Done and the arrow do the same thing — Done is
 * just there to say so plainly.
 */
function EditorBar({ to }: { to: string }) {
  return (
    <div className="topbar">
      <Link to={to} className="icon-btn" aria-label="Back">
        <IconBack />
      </Link>
      <div className="topbar-title" />
      <Link to={to} className="btn primary small">
        Done
      </Link>
    </div>
  );
}

function NotFound({ to, label }: { to: string; label: string }) {
  return (
    <div className="page">
      <BackLink to={to} label={label} />
      <Empty title="Not found" />
    </div>
  );
}

function ReorderButtons({
  first,
  last,
  onUp,
  onDown,
  onRemove,
}: {
  first: boolean;
  last: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="reorder">
      <button className="icon-btn small" aria-label="Move up" disabled={first} onClick={onUp}>
        ↑
      </button>
      <button className="icon-btn small" aria-label="Move down" disabled={last} onClick={onDown}>
        ↓
      </button>
      <button className="icon-btn small danger" aria-label="Remove" onClick={onRemove}>
        ✕
      </button>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" value={value} placeholder={placeholder} onChange={(ev) => onChange(ev.target.value)} />
    </>
  );
}

export default function Routines() {
  const { programs, program, createProgram, updateSettings } = useData();
  const navigate = useNavigate();
  return (
    <div className="page">
      <BackLink to="/settings" label="Settings" />
      <div className="page-head">
        <h1>Routines</h1>
      </div>

      {programs.length === 0 ? (
        <p className="muted" style={{ margin: '0 2px' }}>
          No routines yet. Start from a template or build your own.
        </p>
      ) : (
        <div className="card">
          {programs.map((p) => (
            <div key={p.id} className="row">
              <Link to={`/routines/${p.id}`} className="link-row" style={{ flex: 1, minWidth: 0 }}>
                <div className="lead">{p.name}</div>
                <div className="meta">
                  {p.days.length} {p.days.length === 1 ? 'day' : 'days'} · {countExercises(p)} exercises
                </div>
              </Link>
              {p.id === program?.id ? (
                <span className="pill accent">Active</span>
              ) : (
                <button className="btn small" onClick={() => updateSettings({ programId: p.id })}>
                  Use
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <button className="btn primary block" style={{ marginTop: 12 }} onClick={() => navigate(`/routines/${createProgram()}`)}>
        + New blank routine
      </button>

      <SectionTitle>Templates</SectionTitle>
      <div className="card">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}>
              <div className="lead">{t.name}</div>
              <div className="meta">{t.summary}</div>
            </div>
            <button className="btn small" onClick={() => navigate(`/routines/${createProgram(t)}`)}>
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RoutineEditor() {
  const { routine, update } = useRoutineParams();
  const { program, updateSettings, deleteProgram } = useData();
  const navigate = useNavigate();
  if (!routine) return <NotFound to="/routines" label="Routines" />;

  const toggleDeload = (week: number) =>
    update((p) => ({
      ...p,
      deloadWeeks: p.deloadWeeks.includes(week)
        ? p.deloadWeeks.filter((w) => w !== week)
        : [...p.deloadWeeks, week].sort((a, b) => a - b),
    }));

  return (
    <div className="page">
      <EditorBar to="/routines" />
      <div className="page-head">
        <h1>Edit routine</h1>
        {routine.id === program?.id ? <span className="pill accent">Active</span> : null}
      </div>

      <Card>
        <TextField id="r-name" label="Name" value={routine.name} onChange={(name) => update((p) => ({ ...p, name }))} />
        <div className="field-label">Block length (weeks)</div>
        <NumInput
          className=" wide"
          value={routine.blockWeeks}
          placeholder="12"
          label="Block length in weeks"
          onChange={(v) => {
            const weeks = Math.min(52, Math.max(1, Math.round(v ?? 1)));
            update((p) => ({ ...p, blockWeeks: weeks, deloadWeeks: p.deloadWeeks.filter((w) => w <= weeks) }));
          }}
        />
        <div className="field-label">Deload weeks</div>
        <div className="chip-row wrap">
          {Array.from({ length: routine.blockWeeks }, (_, i) => i + 1).map((w) => (
            <button
              key={w}
              className={`chip ${routine.deloadWeeks.includes(w) ? 'active' : ''}`}
              aria-pressed={routine.deloadWeeks.includes(w)}
              onClick={() => toggleDeload(w)}
            >
              {w}
            </button>
          ))}
        </div>
        <p className="hint">In deload weeks the app plans ~40% fewer sets and ~10% lighter loads.</p>
      </Card>

      <SectionTitle>Days</SectionTitle>
      <div className="card">
        {routine.days.length === 0 ? <p className="muted">No days yet.</p> : null}
        {routine.days.map((d, i) => (
          <div key={d.id} className="row">
            <Link to={`/routines/${routine.id}/day/${d.id}`} className="link-row" style={{ flex: 1, minWidth: 0 }}>
              <div className="lead">{dayLabel(d)}</div>
              <div className="meta">
                {d.weekday !== 'Any day' ? `${d.weekday} · ` : ''}
                {d.exercises.length} exercises
              </div>
            </Link>
            <ReorderButtons
              first={i === 0}
              last={i === routine.days.length - 1}
              onUp={() => update((p) => ({ ...p, days: move(p.days, i, -1) }))}
              onDown={() => update((p) => ({ ...p, days: move(p.days, i, 1) }))}
              onRemove={() => {
                if (window.confirm(`Delete ${d.name}?`)) update((p) => ({ ...p, days: p.days.filter((x) => x.id !== d.id) }));
              }}
            />
          </div>
        ))}
        <button
          className="btn block"
          style={{ marginTop: 10 }}
          onClick={() => {
            const day = blankDay(routine.days.length);
            update((p) => ({ ...p, days: [...p.days, day] }));
            navigate(`/routines/${routine.id}/day/${day.id}`);
          }}
        >
          + Add day
        </button>
      </div>

      {routine.id !== program?.id ? (
        <button className="btn primary block" style={{ marginTop: 16 }} onClick={() => updateSettings({ programId: routine.id })}>
          Use this routine
        </button>
      ) : null}
      <button
        className="link-btn danger"
        style={{ marginTop: 16 }}
        onClick={() => {
          if (!window.confirm(`Delete "${routine.name}"? Past workouts stay in History.`)) return;
          deleteProgram(routine.id);
          navigate('/routines');
        }}
      >
        Delete routine
      </button>
    </div>
  );
}

export function DayEditor() {
  const { routine, day, update } = useRoutineParams();
  const { unit } = useData();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  if (!routine || !day) return <NotFound to={routine ? `/routines/${routine.id}` : '/routines'} label="Back" />;

  const setDay = (fn: (d: ProgramDay) => ProgramDay) => update((p) => updateDay(p, day.id, fn));

  return (
    <div className="page">
      <EditorBar to={`/routines/${routine.id}`} />
      <div className="page-head">
        <h1>Edit day</h1>
      </div>

      <Card>
        <TextField id="d-name" label="Name" value={day.name} onChange={(name) => setDay((d) => ({ ...d, name }))} />
        <TextField
          id="d-location"
          label="Location (optional)"
          value={day.location}
          placeholder="e.g. Gym, Home"
          onChange={(location) => setDay((d) => ({ ...d, location }))}
        />
        <label className="field-label" htmlFor="d-weekday">
          Weekday
        </label>
        <select
          id="d-weekday"
          className="input"
          value={day.weekday}
          onChange={(ev) => {
            const weekday = ev.target.value;
            setDay((d) => ({ ...d, weekday }));
          }}
        >
          {WEEKDAYS.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
        <TextField
          id="d-focus"
          label="Focus (optional)"
          value={day.focus}
          placeholder="e.g. Upper body strength"
          onChange={(focus) => setDay((d) => ({ ...d, focus }))}
        />
      </Card>

      <SectionTitle>Exercises</SectionTitle>
      <div className="card">
        {day.exercises.length === 0 ? <p className="muted">No exercises yet.</p> : null}
        {day.exercises.map((e, i) => (
          <div key={e.id} className="row">
            <Link
              to={`/routines/${routine.id}/day/${day.id}/exercise/${e.id}`}
              className="link-row"
              style={{ flex: 1, minWidth: 0 }}
            >
              <div className="lead">{e.name}</div>
              <div className="meta">
                {targetText(e, e.sets)} · {restText(e.sets)}
              </div>
            </Link>
            <ReorderButtons
              first={i === 0}
              last={i === day.exercises.length - 1}
              onUp={() => setDay((d) => ({ ...d, exercises: move(d.exercises, i, -1) }))}
              onDown={() => setDay((d) => ({ ...d, exercises: move(d.exercises, i, 1) }))}
              onRemove={() => {
                if (window.confirm(`Remove ${e.name}?`)) {
                  setDay((d) => ({ ...d, exercises: d.exercises.filter((x) => x.id !== e.id) }));
                }
              }}
            />
          </div>
        ))}
        <button className="btn primary block" style={{ marginTop: 10 }} onClick={() => setPicking(true)}>
          + Add exercise
        </button>
      </div>

      {picking ? (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(x) => {
            const slot = slotFromLibrary(x, unit);
            setDay((d) => ({ ...d, exercises: [...d.exercises, slot] }));
            setPicking(false);
            navigate(`/routines/${routine.id}/day/${day.id}/exercise/${slot.id}`);
          }}
        />
      ) : null}
    </div>
  );
}

export function ExerciseEditor() {
  const { routine, day, slot, update } = useRoutineParams();
  const { unit } = useData();
  const navigate = useNavigate();
  if (!routine || !day || !slot) {
    return <NotFound to={routine && day ? `/routines/${routine.id}/day/${day.id}` : '/routines'} label="Back" />;
  }

  const back = `/routines/${routine.id}/day/${day.id}`;
  const set = (fn: (e: ProgramExercise) => ProgramExercise) => update((p) => updateSlot(p, day.id, slot.id, fn));
  const patch = (x: Partial<ProgramExercise>) => set((e) => ({ ...e, ...x }));
  const setRow = (i: number, x: Partial<PlannedSet>) =>
    set((e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, ...x } : s)) }));
  const timed = slot.measure === 'time';

  return (
    <div className="page">
      <EditorBar to={back} />
      <div className="page-head">
        <h1>Edit exercise</h1>
      </div>

      <Card>
        <TextField id="x-name" label="Name" value={slot.name} onChange={(name) => patch({ name })} />
        <div className="field-label">Type</div>
        <Chips options={KINDS} labels={KIND_LABELS} value={slot.kind} onChange={(kind) => patch({ kind })} />
        <div className="field-label">Measured by</div>
        <Chips
          options={['reps', 'time'] as const}
          labels={{ reps: 'Reps', time: 'Time' }}
          value={slot.measure}
          onChange={(measure) =>
            set((e) =>
              measure === e.measure
                ? e
                : {
                    ...e,
                    measure,
                    sets: e.sets.map((s) => (measure === 'time' ? { ...s, min: 30, max: 45 } : { ...s, min: 8, max: 12 })),
                  },
            )
          }
        />
        <div className="field-label">Load</div>
        <Chips options={LOADS} labels={LOAD_LABELS} value={slot.load} onChange={(load) => patch({ load })} />
        <div className="field-label">Sides</div>
        <Chips
          options={['both', 'leg', 'side'] as const}
          labels={{ both: 'Both together', leg: 'Per leg', side: 'Per side' }}
          value={slot.perSide ?? 'both'}
          onChange={(v) => patch({ perSide: v === 'both' ? undefined : v })}
        />
      </Card>

      <SectionTitle>Sets</SectionTitle>
      <div className="card">
        <div className="plan-grid with-remove">
          <div className="set-head">Set</div>
          <div className="set-head">{timed ? 'Min sec' : 'Min reps'}</div>
          <div className="set-head">{timed ? 'Max sec' : 'Max reps'}</div>
          <div className="set-head">Rest sec</div>
          <div className="set-head" />
          {slot.sets.map((s, i) => (
            <Fragment key={i}>
              <div className="set-num">{i + 1}</div>
              <NumInput
                value={s.min}
                placeholder="–"
                label={`Set ${i + 1} minimum`}
                onChange={(v) => {
                  const min = Math.round(v ?? 0);
                  setRow(i, { min, max: Math.max(s.max, min) });
                }}
              />
              <NumInput value={s.max} placeholder="–" label={`Set ${i + 1} maximum`} onChange={(v) => setRow(i, { max: Math.round(v ?? 0) })} />
              <NumInput value={s.rest} placeholder="0" label={`Set ${i + 1} rest seconds`} onChange={(v) => setRow(i, { rest: Math.round(v ?? 0) })} />
              <button
                className="icon-btn small danger"
                aria-label={`Remove set ${i + 1}`}
                disabled={slot.sets.length === 1}
                onClick={() => set((e) => ({ ...e, sets: e.sets.filter((_, j) => j !== i) }))}
              >
                ✕
              </button>
            </Fragment>
          ))}
        </div>
        <div className="ex-actions">
          <button
            className="link-btn"
            onClick={() =>
              set((e) => {
                const last = e.sets[e.sets.length - 1] ?? (timed ? { min: 30, max: 45, rest: 60 } : { min: 8, max: 12, rest: 90 });
                return { ...e, sets: [...e.sets, { ...last }] };
              })
            }
          >
            + Add set
          </button>
          {slot.sets.length > 1 ? (
            <button className="link-btn" onClick={() => set((e) => ({ ...e, sets: e.sets.map(() => ({ ...e.sets[0] })) }))}>
              Copy set 1 to all
            </button>
          ) : null}
        </div>
        <p className="hint">
          The rest timer starts after each set; 0 means no timer.
          {timed ? ' Timed sets also get a countdown while you work.' : ''}
        </p>
      </div>

      <SectionTitle>Progression</SectionTitle>
      <Card>
        <label className="check-row" style={{ borderBottom: 'none', paddingTop: 0 }}>
          <input type="checkbox" checked={slot.progress} onChange={(ev) => patch({ progress: ev.target.checked })} />
          <span>
            Suggest next load and reps
            <span className="meta" style={{ display: 'block' }}>
              Adds load once every set reaches the top of its range.
            </span>
          </span>
        </label>
        {slot.load === 'weight' || slot.load === 'assist' ? (
          <>
            <div className="field-label">Load step ({unit})</div>
            <NumInput className=" wide" value={slot.step} decimal placeholder="5" label="Load step" onChange={(v) => patch({ step: v ?? 0 })} />
          </>
        ) : null}
        <TextField id="x-rir" label="Target reps in reserve" value={slot.rir} placeholder="e.g. 2 or 1–2" onChange={(rir) => patch({ rir })} />
      </Card>

      <SectionTitle>Notes</SectionTitle>
      <Card>
        <TextField id="x-tempo" label="Tempo / technique" value={slot.tempo} onChange={(tempo) => patch({ tempo })} />
        <TextField id="x-progression" label="How to progress" value={slot.progression} onChange={(progression) => patch({ progression })} />
        <TextField id="x-equipment" label="Equipment" value={slot.equipment} onChange={(equipment) => patch({ equipment })} />
        <TextField id="x-notes" label="Notes" value={slot.notes} onChange={(notes) => patch({ notes })} />
      </Card>

      <button
        className="link-btn danger"
        style={{ marginTop: 16 }}
        onClick={() => {
          if (!window.confirm(`Remove ${slot.name} from ${day.name}?`)) return;
          update((p) => updateDay(p, day.id, (d) => ({ ...d, exercises: d.exercises.filter((x) => x.id !== slot.id) })));
          navigate(back);
        }}
      >
        Remove exercise
      </button>
    </div>
  );
}
