import { useData } from '../store/data';
import { blockWeek, parseISODate, type Session } from '../workout/model';
import { fmtShortDate } from '../lib/format';

/** Best done set for a lift: heaviest load (least assistance), then most reps. */
function bestSet(sessions: Session[], liftId: string): string {
  let best: { weight: number; reps: number; assist: boolean } | null = null;
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (e.liftId !== liftId || e.skipped) continue;
      const assist = e.load === 'assist';
      for (const x of e.sets) {
        if (!x.done || x.weight == null || x.reps == null) continue;
        const better =
          !best ||
          (assist ? x.weight < best.weight : x.weight > best.weight) ||
          (x.weight === best.weight && x.reps > best.reps);
        if (better) best = { weight: x.weight, reps: x.reps, assist };
      }
    }
  }
  if (!best) return '–';
  return `${best.weight}${best.assist ? ' a' : ''} × ${best.reps}`;
}

export default function Block() {
  const { program, sessions, settings, unit } = useData();

  if (!program || !settings.blockStart) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Block tracker</h1>
        </div>
        <p className="muted center" style={{ marginTop: 32 }}>
          Your training block starts with your first workout.
        </p>
      </div>
    );
  }

  const blockStart = settings.blockStart;
  const nowWeek = blockWeek(blockStart);
  const inBlock = sessions.filter(
    (s) => s.finishedAt && s.blockStart === blockStart && s.programId === program.id,
  );
  // One column per main lift, in routine order.
  const lifts = [
    ...new Map(
      program.days
        .flatMap((d) => d.exercises)
        .filter((e) => e.kind === 'main')
        .map((e) => [e.liftId, e] as const),
    ).values(),
  ];
  const showMobility = program.mobility.length > 0;

  const rows = Array.from({ length: program.blockWeeks }, (_, i) => {
    const week = i + 1;
    const list = inBlock.filter((s) => s.week === week);
    const pains = list.map((s) => s.pain).filter((p): p is number => p != null);
    return {
      week,
      list,
      deload: program.deloadWeeks.includes(week),
      pain: pains.length ? (pains.reduce((a, b) => a + b, 0) / pains.length).toFixed(1) : '–',
      // A session counts as mobility done with all but one item (one is usually optional).
      mobility: list.length
        ? `${list.filter((s) => s.mobility.length >= program.mobility.length - 1).length}/${list.length}`
        : '–',
    };
  });

  return (
    <div className="page">
      <div className="page-head">
        <h1>{program.blockWeeks}-week tracker</h1>
        <div className="sub">from {fmtShortDate(parseISODate(blockStart))}</div>
      </div>
      <div className="card table-card">
        <div className="table-wrap">
          <table className="tracker">
            <thead>
              <tr>
                <th>Wk</th>
                <th>Sessions</th>
                {lifts.map((l) => (
                  <th key={l.liftId}>{l.name}</th>
                ))}
                <th>Pain avg</th>
                {showMobility ? <th>Mobility</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.week} className={r.week === nowWeek ? 'current' : ''}>
                  <td>
                    {r.week}
                    {r.deload ? <span className="deload-tag">D</span> : null}
                  </td>
                  <td>
                    {r.list.length}/{program.days.length}
                  </td>
                  {lifts.map((l) => (
                    <td key={l.liftId}>{bestSet(r.list, l.liftId)}</td>
                  ))}
                  <td>{r.pain}</td>
                  {showMobility ? <td>{r.mobility}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="muted center" style={{ fontSize: '0.72rem', marginTop: 12, lineHeight: 1.5 }}>
        Best set per week for your main lifts, as load ({unit}) × reps. "a" = assistance, lower is
        better. D = deload week.
      </p>
    </div>
  );
}
