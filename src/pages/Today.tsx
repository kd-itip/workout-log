import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../store/data';
import { SectionTitle } from '../components/ui';
import { Chips } from '../components/Chips';
import { IconCheck } from '../components/icons';
import { TEMPLATES } from '../program/templates';
import { dayLabel, findDay, targetText, type Program } from '../program/program';
import {
  blockWeek,
  finishedNewestFirst,
  isDeloadWeek,
  nextDay,
  sessionDurationMs,
  setCounts,
  thisMonday,
} from '../workout/model';
import { recoveryHold, suggest } from '../workout/progression';
import { mondayOf, startOfDay } from '../lib/analytics';
import { fmtDuration, fmtShortDate } from '../lib/format';

const BACKUP_REMINDER_DAYS = 14;
const DAY_MS = 86_400_000;

export default function Today() {
  const { program } = useData();
  if (!program) return <Welcome />;
  if (program.days.length === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Today</h1>
        </div>
        <div className="empty">
          <h2>{program.name} has no days yet</h2>
          <Link className="btn primary" to={`/routines/${program.id}`}>
            Edit routine
          </Link>
        </div>
      </div>
    );
  }
  return <TodayView program={program} />;
}

function Welcome() {
  const { settings, updateSettings, programs, createProgram } = useData();
  const navigate = useNavigate();
  return (
    <div className="page">
      <div className="page-head">
        <h1>Welcome</h1>
      </div>
      <p className="muted" style={{ lineHeight: 1.5, margin: '0 2px' }}>
        Log your workouts, get a suggestion for what to lift next time, and see your progress.
        Everything stays on this phone.
      </p>

      <SectionTitle>1. Units</SectionTitle>
      <div className="card">
        <Chips
          options={['lb', 'kg'] as const}
          labels={{ lb: 'Pounds (lb)', kg: 'Kilograms (kg)' }}
          value={settings.unit}
          onChange={(unit) => updateSettings({ unit })}
        />
      </div>

      <SectionTitle>2. Pick a routine</SectionTitle>
      {programs.length ? (
        <div className="card" style={{ marginBottom: 12 }}>
          {programs.map((p) => (
            <div key={p.id} className="row">
              <div style={{ minWidth: 0 }}>
                <div className="lead">{p.name}</div>
                <div className="meta">Your routine · {p.days.length} days</div>
              </div>
              <button className="btn small primary" onClick={() => updateSettings({ programId: p.id })}>
                Use
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="card">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}>
              <div className="lead">{t.name}</div>
              <div className="meta">{t.summary}</div>
            </div>
            <button className="btn small primary" onClick={() => createProgram(t)}>
              Start
            </button>
          </div>
        ))}
      </div>
      <button
        className="btn block"
        style={{ marginTop: 12 }}
        onClick={() => navigate(`/routines/${createProgram()}`)}
      >
        Build my own routine
      </button>
    </div>
  );
}

function TodayView({ program }: { program: Program }) {
  const { settings, updateSettings, sessions, active, startWorkout } = useData();
  const navigate = useNavigate();
  const [pickedId, setPickedId] = useState<string | null>(null);

  const now = new Date();
  const week = blockWeek(settings.blockStart, now);
  const deload = isDeloadWeek(program, week);
  const blockDone = week != null && week > program.blockWeeks;
  const day = (pickedId ? findDay(program, pickedId) : undefined) ?? nextDay(sessions, program);
  const finished = finishedNewestFirst(sessions);

  const ctx = { programId: program.id, sessions, deload, hold: recoveryHold(sessions), unit: settings.unit };
  const plan = day.exercises.map((exercise) => ({ exercise, suggestion: suggest(exercise, ctx) }));

  const mondayMs = mondayOf(now).getTime();
  // One row per calendar day actually trained this week (not the routine's planned
  // weekday slots) — flexible use of a routine, e.g. three "Home" days in a row,
  // shouldn't be flattened onto fixed Mon/Wed/Sat columns.
  const byDayThisWeek = new Map<number, string[]>();
  for (const s of finished) {
    if (s.programId !== program.id) continue;
    const started = new Date(s.startedAt);
    if (started.getTime() < mondayMs) continue;
    const ts = startOfDay(started);
    const label = s.dayName.includes(' · ') ? s.dayName.split(' · ')[1] : s.dayName;
    const labels = byDayThisWeek.get(ts) ?? [];
    labels.push(label);
    byDayThisWeek.set(ts, labels);
  }
  const weekEntries = [...byDayThisWeek.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ts, labels]) => ({
      ts,
      weekday: new Date(ts).toLocaleDateString(undefined, { weekday: 'long' }),
      label: labels.join(' + '),
    }));
  const lastBackupMs = settings.lastBackupAt ? new Date(settings.lastBackupAt).getTime() : 0;
  const backupDue = finished.length >= 3 && now.getTime() - lastBackupMs > BACKUP_REMINDER_DAYS * DAY_MS;
  const stages = program.guide?.pullupStages ?? [];
  const stage = stages.find((s) => s.stage === settings.pullupStage) ?? stages[0];

  let weekLabel = `${program.blockWeeks}-week block`;
  if (week != null) {
    if (week < 1) weekLabel = 'Block starts soon';
    else if (blockDone) weekLabel = 'Block complete';
    else weekLabel = `Week ${week} of ${program.blockWeeks}${deload ? ' · deload' : ''}`;
  }

  function start() {
    startWorkout(day.id);
    navigate('/workout');
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Today</h1>
          <div className="sub">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
          </div>
        </div>
        <span className={`pill ${deload ? 'warn' : 'accent'}`}>{weekLabel}</span>
      </div>

      {active ? (
        <div className="card callout">
          <div className="lead">Workout in progress</div>
          <div className="meta">
            {active.dayName} · started {fmtDuration(sessionDurationMs(active))} ago ·{' '}
            {setCounts(active).done}/{setCounts(active).total} sets
          </div>
          <Link className="btn primary block" to="/workout" style={{ marginTop: 12 }}>
            Resume workout
          </Link>
        </div>
      ) : null}

      {deload ? (
        <div className="card note warn">
          <strong>Deload week.</strong> About 40% fewer sets and ~10% lighter loads. Return
          gradually next week.
        </div>
      ) : null}

      {blockDone ? (
        <div className="card note">
          <strong>{program.blockWeeks}-week block complete.</strong> Review your tracker in
          Progress, then start a new block.
          <button
            className="btn block"
            style={{ marginTop: 10 }}
            onClick={() => updateSettings({ blockStart: thisMonday(now) })}
          >
            Start a new block this week
          </button>
        </div>
      ) : null}

      {backupDue ? (
        <div className="card note">
          Your workouts live only on this phone. <Link to="/settings">Back up now</Link>.
        </div>
      ) : null}

      <div className="section-title row-title">
        <span>{pickedId ? 'Selected workout' : 'Next up'}</span>
        <Link to={`/routines/${program.id}/day/${day.id}`}>Edit</Link>
      </div>
      <div className="card">
        {program.days.length > 1 ? (
          <div className="chip-row">
            {program.days.map((d) => (
              <button
                key={d.id}
                className={`chip ${d.id === day.id ? 'active' : ''}`}
                onClick={() => setPickedId(d.id)}
              >
                {dayLabel(d)}
              </button>
            ))}
          </div>
        ) : null}
        <div className="day-title">{dayLabel(day)}</div>
        <div className="meta">
          {program.name}
          {day.weekday !== 'Any day' ? ` · ${day.weekday}` : ''}
          {day.focus ? ` · ${day.focus}` : ''}
        </div>
        {plan.length === 0 ? (
          <p className="muted" style={{ marginTop: 12 }}>
            No exercises on this day yet. Tap Edit to add some.
          </p>
        ) : (
          <div className="ex-preview">
            {plan.map(({ exercise: e, suggestion: s }) => (
              <div key={e.id} className="ex-preview-row">
                <div className="ex-preview-name">{e.name}</div>
                <div className="ex-preview-target">
                  {targetText(e, e.sets.slice(0, s.sets))}
                  {s.weight != null && (e.load === 'weight' || e.load === 'assist')
                    ? ` · ${s.weight} ${settings.unit}${e.load === 'assist' ? ' assist' : ''}`
                    : ''}
                </div>
                <div className={`sugg ${s.tone}`}>{s.message}</div>
              </div>
            ))}
          </div>
        )}
        <button
          className="btn primary block"
          onClick={start}
          disabled={!!active || plan.length === 0}
          style={{ marginTop: 14 }}
        >
          {active ? 'Finish the current workout first' : `Start ${day.name}`}
        </button>
      </div>

      <SectionTitle>This week</SectionTitle>
      <div className="card">
        {weekEntries.length === 0 ? (
          <p className="muted center" style={{ padding: '4px 0' }}>
            No workouts logged yet this week.
          </p>
        ) : (
          weekEntries.map((e) => (
            <div key={e.ts} className="row">
              <span className="week-check">
                <IconCheck size={13} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="lead">{e.label}</div>
                <div className="meta">{e.weekday}</div>
              </div>
            </div>
          ))
        )}
      </div>

      {stage ? (
        <>
          <SectionTitle>Pull-up progression</SectionTitle>
          <div className="card">
            <div className="lead">
              Stage {stage.stage} of {stages.length}
            </div>
            <div className="meta">Advance when: {stage.advance}</div>
            <div className="kv">
              <span>Day 1</span>
              <span>{stage.day1}</span>
            </div>
            <div className="kv">
              <span>Day 3</span>
              <span>{stage.day3}</span>
            </div>
            <div className="kv">
              <span>Home</span>
              <span>{stage.home}</span>
            </div>
          </div>
        </>
      ) : null}

      {finished.length ? (
        <>
          <SectionTitle>Recent</SectionTitle>
          <div className="card">
            {finished.slice(0, 3).map((s) => (
              <Link key={s.id} to={`/history/${s.id}`} className="row link-row">
                <div>
                  <div className="lead">{s.dayName}</div>
                  <div className="meta">
                    {fmtShortDate(new Date(s.startedAt))} · {fmtDuration(sessionDurationMs(s))} ·{' '}
                    {setCounts(s).done} sets
                  </div>
                </div>
                <div className="trail">{s.pain != null ? <small>pain {s.pain}/10</small> : null}</div>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      {program.guide ? (
        <Link to="/guide" className="btn block" style={{ marginTop: 18 }}>
          Program guide
        </Link>
      ) : null}
    </div>
  );
}
