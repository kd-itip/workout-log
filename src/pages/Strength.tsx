import { useMemo, useState } from 'react';
import {
  ComposedChart,
  Line,
  Scatter,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useData } from '../store/data';
import { useGate } from '../components/Gate';
import { Stat } from '../components/ui';
import { liftHistories, startOfDay } from '../lib/analytics';
import { fmtWeight, fmtDate, fmtShortDate } from '../lib/format';

export default function Strength() {
  const gate = useGate();
  const { workouts, unit } = useData();
  const histories = useMemo(() => liftHistories(workouts), [workouts]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (gate) return gate;

  const lifts = histories.filter((h) => h.points.length >= 2);
  if (lifts.length === 0) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Strength</h1>
        </div>
        <p className="muted center" style={{ marginTop: 40 }}>
          Need at least two sessions of a lift to chart a trend.
        </p>
      </div>
    );
  }

  const lift = lifts.find((h) => h.id === selectedId) ?? lifts[0];
  const prSet = new Set(lift.prDates);

  const chartData = lift.points.map((p) => {
    const day = startOfDay(p.date);
    return {
      ts: day,
      e1rm: Math.round(p.e1rm * 10) / 10,
      pr: prSet.has(day) ? Math.round(p.e1rm * 10) / 10 : null,
      reps: p.bestReps,
      weight: p.bestWeight,
    };
  });

  const first = lift.points[0].e1rm;
  const last = lift.latestE1RM;
  const change = first > 0 ? ((last - first) / first) * 100 : 0;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Strength</h1>
        <div className="sub">{lifts.length} lifts tracked</div>
      </div>

      <div className="chip-row">
        {lifts.map((h) => (
          <button
            key={h.id}
            className={`chip ${h.id === lift.id ? 'active' : ''}`}
            onClick={() => setSelectedId(h.id)}
          >
            {h.name}
            {h.isMain ? <span className="chip-tag">T1</span> : null}
          </button>
        ))}
      </div>

      <div className="stat-grid" style={{ marginBottom: 12 }}>
        <Stat label="Best est. 1RM" value={fmtWeight(lift.bestE1RM, unit).split(' ')[0]} unit={unit} />
        <Stat label="Latest est. 1RM" value={fmtWeight(last, unit).split(' ')[0]} unit={unit} />
        <Stat
          label="All-time change"
          value={`${change >= 0 ? '+' : ''}${change.toFixed(0)}%`}
          foot={`over ${lift.points.length} sessions`}
        />
        <Stat label="PRs set" value={lift.prDates.length} />
      </div>

      <div className="card" style={{ padding: '14px 6px 8px' }}>
        <ResponsiveContainer width="100%" height={230}>
          <ComposedChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -6 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="ts"
              type="number"
              domain={['dataMin', 'dataMax']}
              scale="time"
              tickFormatter={(t) => fmtShortDate(new Date(t))}
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              minTickGap={40}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              domain={['auto', 'auto']}
              width={38}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelFormatter={(t) => fmtDate(new Date(t as number))}
              formatter={(val, name, item) => {
                const v = Number(val);
                if (name === 'PR') return [`${fmtWeight(v, unit)}`, 'PR'];
                const p = (item as { payload?: { reps: number; weight: number } }).payload;
                return [
                  `${fmtWeight(v, unit)}  (${p?.reps} x ${fmtWeight(p?.weight ?? 0, unit)})`,
                  'est. 1RM',
                ];
              }}
            />
            <Line
              type="monotone"
              dataKey="e1rm"
              name="est. 1RM"
              stroke="var(--accent)"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: 'var(--accent)' }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
            <Scatter dataKey="pr" name="PR" fill="var(--accent-2)" shape="star" isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
        <p className="muted center" style={{ fontSize: '0.72rem', margin: '4px 0 0' }}>
          Stars mark personal records - estimated 1RM from best working set each session
        </p>
      </div>
    </div>
  );
}

const tooltipStyle: React.CSSProperties = {
  background: 'var(--bg-elev-2)',
  border: '1px solid var(--border)',
  borderRadius: 10,
  fontSize: '0.8rem',
  color: 'var(--text)',
};
