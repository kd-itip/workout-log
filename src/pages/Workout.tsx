import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData, type FinishDetails } from '../store/data';
import {
  RECOVERY_FLAGS,
  findSlot,
  restText,
  slotFromLibrary,
  targetText,
  type MobilityItem,
  type Program,
  type ProgramExercise,
  type RecoveryFlag,
} from '../program/program';
import type { LibraryExercise } from '../program/library';
import { logExercise, recoveryHold, suggest, type Suggestion } from '../workout/progression';
import {
  sessionDurationMs,
  setCounts,
  type LoggedExercise,
  type LoggedSet,
  type Session,
} from '../workout/model';
import { beep, primeAudio } from '../lib/sound';
import { useNow, useWakeLock } from '../lib/hooks';
import { fmtClock, fmtDuration } from '../lib/format';
import { calcPlates, formatPlates } from '../lib/plates';
import { IconBack, IconCheck, IconPlay } from '../components/icons';
import { NumInput } from '../components/NumInput';
import { ExercisePicker } from '../components/ExercisePicker';

/** A running countdown: rest after a set, or the work of a timed set. */
interface Timer {
  kind: 'rest' | 'work';
  label: string;
  endsAt: number;
  total: number;
  /** Work timers: the set that completes when time is up, and the rest that follows. */
  exercise?: number;
  set?: number;
  rest?: number;
}

function withSet(s: Session, exercise: number, set: number, patch: Partial<LoggedSet>): Session {
  return {
    ...s,
    exercises: s.exercises.map((e, i) =>
      i !== exercise ? e : { ...e, sets: e.sets.map((x, j) => (j === set ? { ...x, ...patch } : x)) },
    ),
  };
}

function restTimer(seconds: number, label: string): Timer | null {
  return seconds > 0 ? { kind: 'rest', label, endsAt: Date.now() + seconds * 1000, total: seconds * 1000 } : null;
}

/** "8" or "8–12": the planned range, shown as a gray hint inside the input. */
function rangeText(min: number, max: number): string {
  return min === max ? String(min) : `${min}–${max}`;
}

/** "45 + 10 per side", flagging it when the available plates can't hit the exact weight. */
function plateNote(weight: number, barWeight: number, plates: number[], unit: string): string {
  const { perSide, achieved } = calcPlates(weight, barWeight, plates);
  const text = `${formatPlates(perSide)} per side`;
  return Math.abs(achieved - weight) > 0.01 ? `${text} (closest: ${achieved} ${unit})` : text;
}

/** Routine details for a logged exercise; rebuilt from the snapshot for ad-hoc or edited slots. */
function planFor(program: Program | null, logged: LoggedExercise): ProgramExercise {
  const slot = program ? findSlot(program, logged.exerciseId) : undefined;
  if (slot) return slot;
  return {
    id: logged.exerciseId,
    liftId: logged.liftId,
    name: logged.name,
    muscle: logged.muscle,
    kind: logged.kind,
    measure: logged.measure,
    load: logged.load,
    plateCalc: logged.plateCalc,
    sets: logged.sets.map(({ min, max, rest }) => ({ min, max, rest })),
    rir: '',
    step: 5,
    progress: true,
    tempo: '',
    progression: '',
    equipment: '',
    notes: '',
  };
}

export default function Workout() {
  const { program, active, sessions, settings, updateActive, finishWorkout, discardWorkout } = useData();
  const navigate = useNavigate();
  const now = useNow(500);
  const [timer, setTimer] = useState<Timer | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [picking, setPicking] = useState(false);
  useWakeLock(active != null);

  const sessionProgram = program && active && program.id === active.programId ? program : null;

  const plans = useMemo(() => {
    if (!active) return [];
    const ctx = {
      programId: active.programId,
      sessions,
      deload: active.deload,
      hold: recoveryHold(sessions),
      unit: settings.unit,
    };
    return active.exercises.map((logged) => {
      const plan = planFor(sessionProgram, logged);
      return { plan, suggestion: suggest(plan, ctx) };
    });
  }, [active, sessionProgram, sessions, settings.unit]);

  // At the end of a countdown: beep; a work countdown also completes its set and starts that set's rest.
  useEffect(() => {
    if (!timer) return;
    const id = setTimeout(() => {
      beep();
      const { exercise, set } = timer;
      if (timer.kind !== 'work' || exercise == null || set == null) return;
      updateActive((s) => withSet(s, exercise, set, { done: true, seconds: Math.round(timer.total / 1000) }));
      setTimer(restTimer(timer.rest ?? 0, timer.label));
    }, Math.max(0, timer.endsAt - Date.now()));
    return () => clearTimeout(id);
  }, [timer, updateActive]);

  /** Stop a work countdown early and log the time actually done. */
  function finishWorkEarly(t: Timer) {
    const { exercise, set } = t;
    if (exercise == null || set == null) return;
    const seconds = Math.max(1, Math.round((Date.now() - (t.endsAt - t.total)) / 1000));
    updateActive((s) => withSet(s, exercise, set, { done: true, seconds }));
    setTimer(restTimer(t.rest ?? 0, t.label));
  }

  if (!active) {
    return (
      <div className="page">
        <div className="empty">
          <h2>No workout in progress</h2>
          <Link className="btn primary" to="/">
            Go to Today
          </Link>
        </div>
      </div>
    );
  }

  const session = active;
  const counts = setCounts(session);
  const stages = sessionProgram?.guide?.pullupStages ?? [];
  const stage = stages.find((s) => s.stage === settings.pullupStage);

  const updateExercise = (index: number, fn: (e: LoggedExercise) => LoggedExercise) =>
    updateActive((s) => ({ ...s, exercises: s.exercises.map((e, i) => (i === index ? fn(e) : e)) }));

  function addExercise(x: LibraryExercise): string {
    const plan = slotFromLibrary(x, settings.unit);
    const ctx = {
      programId: session.programId,
      sessions,
      deload: false,
      hold: recoveryHold(sessions),
      unit: settings.unit,
    };
    const logged = logExercise(plan, suggest(plan, ctx), false);
    updateActive((s) => ({ ...s, exercises: [...s.exercises, logged] }));
    return logged.exerciseId;
  }

  function removeAddedExercise(id: string) {
    updateActive((s) => ({ ...s, exercises: s.exercises.filter((e) => e.exerciseId !== id) }));
  }

  function save(details: FinishDetails) {
    const id = session.id;
    finishWorkout(details);
    navigate(`/history/${id}`);
  }

  return (
    <div className="page workout">
      <div className="topbar">
        <Link to="/" className="icon-btn" aria-label="Back to Today">
          <IconBack />
        </Link>
        <div className="topbar-title">
          <div className="lead">{session.dayName}</div>
          <div className="meta">
            {fmtClock(sessionDurationMs(session) / 1000)} · {counts.done}/{counts.total} sets
          </div>
        </div>
        <button className="btn primary small" onClick={() => setFinishing(true)}>
          Finish
        </button>
      </div>
      <div className="progress-track" style={{ marginBottom: 12 }}>
        <div
          className="progress-fill"
          style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }}
        />
      </div>

      {session.deload ? (
        <div className="card note warn">Deload week: fewer sets, lighter loads. Leave feeling fresh.</div>
      ) : null}

      {session.exercises.map((logged, i) => {
        const { plan, suggestion } = plans[i];
        const stageText =
          stage && plan.liftId === 'assisted-pullup'
            ? `Pull-up stage ${stage.stage}: ${session.dayId === 'day3' ? stage.day3 : stage.day1}`
            : null;
        return (
          <ExerciseCard
            key={logged.exerciseId}
            index={i}
            logged={logged}
            plan={plan}
            suggestion={suggestion}
            unit={settings.unit}
            barWeight={settings.barWeight}
            plates={settings.plates}
            stageText={stageText}
            workRunning={timer?.kind === 'work'}
            onChange={(fn) => updateExercise(i, fn)}
            onSetDone={(set) => {
              primeAudio();
              setTimer(restTimer(logged.sets[set].rest, logged.name));
            }}
            onStartWork={(set, seconds) => {
              primeAudio();
              setTimer({
                kind: 'work',
                label: `${logged.name} · set ${set + 1}`,
                endsAt: Date.now() + seconds * 1000,
                total: seconds * 1000,
                exercise: i,
                set,
                rest: logged.sets[set].rest,
              });
            }}
          />
        );
      })}

      <button className="btn block" style={{ marginTop: 12 }} onClick={() => setPicking(true)}>
        + Add exercise
      </button>

      <div style={{ height: timer ? 120 : 24 }} />

      {timer ? (
        <TimerBar
          timer={timer}
          now={now}
          onAdd={() => setTimer((t) => (t ? { ...t, endsAt: t.endsAt + 30_000, total: t.total + 30_000 } : t))}
          onFinishEarly={() => finishWorkEarly(timer)}
          onClose={() => setTimer(null)}
        />
      ) : null}

      {picking ? (
        <ExercisePicker onPick={addExercise} onRemove={removeAddedExercise} onClose={() => setPicking(false)} />
      ) : null}

      {finishing ? (
        <FinishSheet
          session={session}
          mobility={sessionProgram?.mobility ?? []}
          onCancel={() => setFinishing(false)}
          onSave={save}
          onDiscard={() => {
            discardWorkout();
            navigate('/');
          }}
        />
      ) : null}
    </div>
  );
}

function TimerBar({
  timer,
  now,
  onAdd,
  onFinishEarly,
  onClose,
}: {
  timer: Timer;
  now: number;
  onAdd: () => void;
  onFinishEarly: () => void;
  onClose: () => void;
}) {
  const left = Math.max(0, timer.endsAt - now);
  const over = left === 0;
  const work = timer.kind === 'work';
  return (
    <div className={`rest-bar${work ? ' work' : ''}${over ? ' over' : ''}`} role="timer" aria-live="polite">
      <div className="rest-track">
        <div className="rest-fill" style={{ width: `${(1 - left / timer.total) * 100}%` }} />
      </div>
      <div className="rest-body">
        <div style={{ minWidth: 0 }}>
          <div className="rest-label">{work ? timer.label : over ? 'Rest done' : 'Rest'}</div>
          <div className="rest-time">{over && !work ? 'Go' : fmtClock(left / 1000)}</div>
        </div>
        <div className="rest-actions">
          {work ? (
            <>
              <button className="btn small primary" onClick={onFinishEarly}>
                Done
              </button>
              <button className="btn small" onClick={onClose}>
                Cancel
              </button>
            </>
          ) : (
            <>
              {over ? null : (
                <button className="btn small" onClick={onAdd}>
                  +30s
                </button>
              )}
              <button className="btn small" onClick={onClose}>
                {over ? 'Dismiss' : 'Skip'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface CardProps {
  index: number;
  logged: LoggedExercise;
  plan: ProgramExercise;
  suggestion: Suggestion;
  unit: string;
  barWeight: number;
  plates: number[];
  stageText: string | null;
  workRunning: boolean;
  onChange: (fn: (e: LoggedExercise) => LoggedExercise) => void;
  onSetDone: (set: number) => void;
  onStartWork: (set: number, seconds: number) => void;
}

function ExerciseCard({
  index,
  logged,
  plan: e,
  suggestion,
  unit,
  barWeight,
  plates,
  stageText,
  workRunning,
  onChange,
  onSetDone,
  onStartWork,
}: CardProps) {
  const [open, setOpen] = useState(false);
  const hasLoad = e.load === 'weight' || e.load === 'assist';
  const timed = e.measure === 'time';
  // Long timed work (e.g. a 10-minute sled) is easier to enter in minutes.
  const minutes = timed && logged.sets.some((s) => s.max >= 120);
  const complete = !logged.skipped && logged.sets.length > 0 && logged.sets.every((s) => s.done);
  const lastSet = logged.sets[logged.sets.length - 1];
  const targetFor = (i: number) => suggestion.targets[i] ?? logged.sets[i]?.min ?? null;

  const setSet = (i: number, patch: Partial<LoggedSet>) =>
    onChange((x) => ({ ...x, sets: x.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  // A changed load carries forward to later sets that still had the old load.
  const setLoad = (i: number, weight: number | null) =>
    onChange((x) => {
      const old = x.sets[i].weight;
      return {
        ...x,
        sets: x.sets.map((s, j) => (j === i || (j > i && !s.done && s.weight === old) ? { ...s, weight } : s)),
      };
    });

  function toggleDone(i: number) {
    const s = logged.sets[i];
    if (s.done) {
      setSet(i, { done: false });
      return;
    }
    // One tap logs the target when nothing was typed.
    const patch: Partial<LoggedSet> = { done: true };
    if (!timed && s.reps == null) patch.reps = targetFor(i);
    if (timed && s.seconds == null) patch.seconds = targetFor(i);
    setSet(i, patch);
    onSetDone(i);
  }

  const addSet = () =>
    onChange((x) => {
      const last = x.sets[x.sets.length - 1];
      const plan = last ? { min: last.min, max: last.max, rest: last.rest } : { min: 8, max: 12, rest: 90 };
      return {
        ...x,
        sets: [...x.sets, { ...plan, weight: last?.weight ?? suggestion.weight, reps: null, seconds: null, rir: null, done: false }],
      };
    });

  return (
    <div className={`card ex-card${logged.skipped ? ' skipped' : ''}${complete ? ' complete' : ''}`}>
      <div className="ex-head">
        <div className="ex-num">{complete ? <IconCheck size={15} /> : index + 1}</div>
        <div className="ex-title">
          <div className="ex-name">
            {e.name}
            {e.kind === 'main' ? <span className="chip-tag">MAIN</span> : null}
          </div>
          <div className="ex-target">
            {targetText(e, logged.sets)}
            {e.rir ? ` · RIR ${e.rir}` : ''} · {restText(logged.sets)}
          </div>
        </div>
      </div>

      {logged.skipped ? (
        <div className="ex-skipped">
          <span className="muted">Skipped</span>
          <button className="link-btn" onClick={() => onChange((x) => ({ ...x, skipped: false }))}>
            Undo
          </button>
        </div>
      ) : (
        <>
          <div className={`sugg ${suggestion.tone}`}>{suggestion.message}</div>
          {stageText ? <div className="sugg info">{stageText}</div> : null}

          {e.load === 'band' ? (
            <label className="band-field">
              <span>Band</span>
              <input
                className="input"
                value={logged.band}
                placeholder="e.g. red, heavy"
                onChange={(ev) => {
                  const band = ev.target.value;
                  onChange((x) => ({ ...x, band }));
                }}
              />
            </label>
          ) : null}

          <div className={`set-grid${hasLoad ? ' with-load' : ''}`}>
            <div className="set-head">Set</div>
            {hasLoad ? <div className="set-head">{e.load === 'assist' ? `Assist ${unit}` : unit}</div> : null}
            <div className="set-head">{timed ? (minutes ? 'Min' : 'Sec') : 'Reps'}</div>
            <div className="set-head">{timed ? 'Timer' : 'Rest'}</div>
            <div className="set-head" />
            {logged.sets.map((s, i) => {
              const target = targetFor(i);
              const done = s.done ? ' done' : '';
              const toDisplay = (secs: number) => (minutes ? Math.round((secs / 60) * 10) / 10 : secs);
              return (
                <Fragment key={i}>
                  <div className={`set-num${done}`}>{i + 1}</div>
                  {hasLoad ? (
                    <NumInput
                      className={done}
                      value={s.weight}
                      decimal
                      placeholder="–"
                      label={`Set ${i + 1} ${e.load === 'assist' ? 'assistance' : 'load'}`}
                      onChange={(v) => setLoad(i, v)}
                    />
                  ) : null}
                  {timed ? (
                    <NumInput
                      className={done}
                      value={s.seconds == null ? null : toDisplay(s.seconds)}
                      decimal={minutes}
                      placeholder={rangeText(toDisplay(s.min), toDisplay(s.max))}
                      label={`Set ${i + 1} ${minutes ? 'minutes' : 'seconds'}`}
                      onChange={(v) => setSet(i, { seconds: v == null ? null : minutes ? Math.round(v * 60) : Math.round(v) })}
                    />
                  ) : (
                    <NumInput
                      className={done}
                      value={s.reps}
                      placeholder={rangeText(s.min, s.max)}
                      label={`Set ${i + 1} reps`}
                      onChange={(v) => setSet(i, { reps: v == null ? null : Math.round(v) })}
                    />
                  )}
                  {timed ? (
                    <button
                      className="play-btn"
                      aria-label={`Start timer for set ${i + 1}`}
                      disabled={s.done || workRunning}
                      onClick={() => onStartWork(i, s.seconds ?? target ?? s.max)}
                    >
                      <IconPlay />
                    </button>
                  ) : (
                    <NumInput
                      className={done}
                      value={s.rest}
                      placeholder="0"
                      label={`Set ${i + 1} rest seconds`}
                      onChange={(v) => setSet(i, { rest: Math.round(v ?? 0) })}
                    />
                  )}
                  <button
                    className={`done-btn${s.done ? ' on' : ''}`}
                    aria-label={s.done ? `Undo set ${i + 1}` : `Complete set ${i + 1}`}
                    aria-pressed={s.done}
                    onClick={() => toggleDone(i)}
                  >
                    <IconCheck />
                  </button>
                  {e.load === 'weight' && e.plateCalc !== false && s.weight != null && s.weight > 0 ? (
                    <div className="plate-note">{plateNote(s.weight, barWeight, plates, unit)}</div>
                  ) : null}
                </Fragment>
              );
            })}
          </div>

          <div className="ex-actions">
            <button className="link-btn" onClick={addSet}>
              + Set
            </button>
            {logged.sets.length > 1 && lastSet && !lastSet.done ? (
              <button className="link-btn" onClick={() => onChange((x) => ({ ...x, sets: x.sets.slice(0, -1) }))}>
                − Set
              </button>
            ) : null}
            <button className="link-btn" onClick={() => setOpen((o) => !o)}>
              {open ? 'Hide notes' : 'Notes'}
            </button>
            <button className="link-btn skip" onClick={() => onChange((x) => ({ ...x, skipped: true }))}>
              Skip
            </button>
          </div>

          {open ? (
            <div className="ex-details">
              {e.tempo ? (
                <div className="kv">
                  <span>Tempo</span>
                  <span>{e.tempo}</span>
                </div>
              ) : null}
              {e.progression ? (
                <div className="kv">
                  <span>Progression</span>
                  <span>{e.progression}</span>
                </div>
              ) : null}
              {e.equipment ? (
                <div className="kv">
                  <span>Equipment</span>
                  <span>{e.equipment}</span>
                </div>
              ) : null}
              {e.notes ? (
                <div className="kv">
                  <span>Notes</span>
                  <span>{e.notes}</span>
                </div>
              ) : null}
              <textarea
                className="input"
                rows={2}
                placeholder="Note for this exercise"
                value={logged.note}
                onChange={(ev) => {
                  const note = ev.target.value;
                  onChange((x) => ({ ...x, note }));
                }}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function FinishSheet({
  session,
  mobility,
  onSave,
  onCancel,
  onDiscard,
}: {
  session: Session;
  mobility: MobilityItem[];
  onSave: (details: FinishDetails) => void;
  onCancel: () => void;
  onDiscard: () => void;
}) {
  const [pain, setPain] = useState<number | null>(null);
  const [flags, setFlags] = useState<RecoveryFlag[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const counts = setCounts(session);

  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Finish workout"
        onClick={(ev) => ev.stopPropagation()}
      >
        <h2>Finish workout</h2>
        <p className="muted" style={{ margin: 0 }}>
          {counts.done} of {counts.total} sets · {fmtDuration(sessionDurationMs(session))}
        </p>

        <div className="field-label">Pain or discomfort today (0–10)</div>
        <div className="pain-grid">
          {Array.from({ length: 11 }, (_, n) => (
            <button key={n} className={`pain-btn${pain === n ? ' on' : ''}`} onClick={() => setPain(n)}>
              {n}
            </button>
          ))}
        </div>
        <p className="hint">Optional. Sharp or worsening pain is a signal to back off.</p>

        <div className="field-label">Recovery flags</div>
        {RECOVERY_FLAGS.map((f) => (
          <label key={f.id} className="check-row">
            <input type="checkbox" checked={flags.includes(f.id)} onChange={() => setFlags((l) => toggle(l, f.id))} />
            {f.label}
          </label>
        ))}
        {flags.length >= 2 ? (
          <p className="hint warn">Two or more flags: the next workout will suggest holding your loads.</p>
        ) : null}

        {mobility.length ? (
          <>
            <div className="field-label">Mobility finish</div>
            {mobility.map((m) => (
              <label key={m.id} className="check-row">
                <input type="checkbox" checked={done.includes(m.id)} onChange={() => setDone((l) => toggle(l, m.id))} />
                <span>
                  {m.name} <span className="muted">· {m.dose}</span>
                </span>
              </label>
            ))}
          </>
        ) : null}

        <div className="field-label">Note</div>
        <textarea
          className="input"
          rows={2}
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
          placeholder="Sleep, energy, anything worth remembering"
        />

        <button
          className="btn primary block"
          style={{ marginTop: 16 }}
          disabled={counts.done === 0}
          onClick={() => onSave({ pain, flags, mobility: done, note: note.trim() })}
        >
          {counts.done === 0 ? 'Log at least one set to save' : 'Save workout'}
        </button>
        <button className="btn block" style={{ marginTop: 8 }} onClick={onCancel}>
          Keep training
        </button>
        <button
          className="link-btn danger"
          style={{ marginTop: 12 }}
          onClick={() => {
            if (window.confirm('Discard this workout? Logged sets will be lost.')) onDiscard();
          }}
        >
          Discard workout
        </button>
      </div>
    </div>
  );
}
