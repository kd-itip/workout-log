import { useMemo, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../store/data';
import { Empty, Stat } from '../components/ui';
import { IconBack } from '../components/icons';
import { RECOVERY_FLAGS } from '../program/program';
import {
  finishedNewestFirst,
  sessionDurationMs,
  setCounts,
  type LoggedExercise,
  type LoggedSet,
  type Session,
} from '../workout/model';
import { fmtClock, fmtDate, fmtDuration, fmtShortDate } from '../lib/format';

export default function History() {
  const { sessions } = useData();

  const months = useMemo(() => {
    const byMonth = new Map<string, Session[]>();
    for (const s of finishedNewestFirst(sessions)) {
      const key = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const list = byMonth.get(key) ?? [];
      list.push(s);
      byMonth.set(key, list);
    }
    return [...byMonth];
  }, [sessions]);
  const count = months.reduce((n, [, list]) => n + list.length, 0);

  return (
    <div className="page">
      <div className="page-head">
        <h1>History</h1>
        <div className="sub">{count} workouts</div>
      </div>
      {count === 0 ? (
        <Empty title="No workouts yet">
          <p>Finished workouts show up here.</p>
        </Empty>
      ) : (
        months.map(([month, list]) => (
          <div key={month}>
            <div className="section-title">{month}</div>
            <div className="card">
              {list.map((s) => (
                <Link key={s.id} to={`/history/${s.id}`} className="row link-row">
                  <div>
                    <div className="lead">{s.dayName}</div>
                    <div className="meta">
                      {fmtShortDate(new Date(s.startedAt))} · {setCounts(s).done} sets ·{' '}
                      {fmtDuration(sessionDurationMs(s))}
                      {s.deload ? ' · deload' : ''}
                    </div>
                  </div>
                  <div className="trail">{s.pain != null ? <small>pain {s.pain}/10</small> : null}</div>
                </Link>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function HistoryDetail() {
  const { id } = useParams();
  const { sessions, programs, deleteSession, unit } = useData();
  const navigate = useNavigate();
  const session = sessions.find((s) => s.id === id && s.finishedAt);

  const back = (
    <Link to="/history" className="back-link">
      <IconBack size={18} /> History
    </Link>
  );

  if (!session) {
    return (
      <div className="page">
        {back}
        <Empty title="Workout not found" />
      </div>
    );
  }
  const mobilityTotal = programs.find((p) => p.id === session.programId)?.mobility.length ?? 0;
  return (
    <SessionView
      session={session}
      unit={unit}
      mobilityTotal={mobilityTotal}
      back={back}
      onDelete={() => {
        if (!window.confirm('Delete this workout? This cannot be undone.')) return;
        deleteSession(session.id);
        navigate('/history');
      }}
    />
  );
}

function formatSet(s: LoggedSet, e: LoggedExercise, unit: string): string {
  let value = `${s.reps ?? 0} reps`;
  if (e.measure === 'time') {
    const secs = s.seconds ?? 0;
    value = secs >= 60 ? fmtClock(secs) : `${secs} sec`;
  }
  let load = '';
  if (s.weight != null && e.load === 'weight') load = `${s.weight} ${unit} × `;
  if (s.weight != null && e.load === 'assist') load = `${s.weight} ${unit} assist × `;
  return `${load}${value}${s.rir != null ? ` · RIR ${s.rir}` : ''}`;
}

function SessionView({
  session: s,
  unit,
  mobilityTotal,
  back,
  onDelete,
}: {
  session: Session;
  unit: string;
  mobilityTotal: number;
  back: ReactNode;
  onDelete: () => void;
}) {
  const counts = setCounts(s);
  return (
    <div className="page">
      {back}
      <div className="page-head">
        <div>
          <h1>{s.dayName}</h1>
          <div className="sub">
            {fmtDate(new Date(s.startedAt))} · week {s.week}
            {s.deload ? ' (deload)' : ''}
          </div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 12 }}>
        <Stat label="Duration" value={fmtDuration(sessionDurationMs(s))} />
        <Stat label="Sets" value={counts.done} foot={`of ${counts.total} planned`} />
      </div>

      <div className="card">
        {s.exercises.map((e) => {
          const done = e.sets.filter((x) => x.done);
          return (
            <div key={e.exerciseId} className="row" style={{ alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <div className="lead">{e.name}</div>
                <div className="meta">
                  {e.skipped
                    ? 'Skipped'
                    : done.length === 0
                      ? 'No sets logged'
                      : done.map((x, i) => <div key={i}>{formatSet(x, e, unit)}</div>)}
                </div>
                {e.band ? <div className="meta">Band: {e.band}</div> : null}
                {e.note ? <div className="meta">Note: {e.note}</div> : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="section-title">Check-in</div>
      <div className="card">
        <div className="kv">
          <span>Pain</span>
          <span>{s.pain != null ? `${s.pain}/10` : 'Not recorded'}</span>
        </div>
        <div className="kv">
          <span>Recovery flags</span>
          <span>
            {s.flags.length ? s.flags.map((f) => RECOVERY_FLAGS.find((x) => x.id === f)?.label ?? f).join(', ') : 'None'}
          </span>
        </div>
        {mobilityTotal ? (
          <div className="kv">
            <span>Mobility</span>
            <span>
              {s.mobility.length}/{mobilityTotal} done
            </span>
          </div>
        ) : null}
        {s.note ? (
          <div className="kv">
            <span>Note</span>
            <span>{s.note}</span>
          </div>
        ) : null}
      </div>

      <button className="link-btn danger" style={{ marginTop: 20 }} onClick={onDelete}>
        Delete workout
      </button>
    </div>
  );
}
