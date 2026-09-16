import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
} from 'recharts';
import { useData } from '../store/data';
import { useGate } from '../components/Gate';
import { Stat, SectionTitle } from '../components/ui';
import { weeklyVolume, fatigue } from '../lib/analytics';
import { MUSCLE_COLORS, type MuscleGroup } from '../lib/muscles';
import { fmtCompact, fmtWeight } from '../lib/format';

const STATUS: Record<string, { label: string; cls: string; blurb: string }> = {
  detraining: { label: 'Backing off', cls: 'warn', blurb: 'This week is well below your recent average - a deload or a missed session.' },
  optimal: { label: 'Optimal', cls: 'good', blurb: 'Workload is in the productive zone versus your 4-week average.' },
  high: { label: 'High', cls: 'warn', blurb: 'Pushing above your norm. Fine short-term; watch recovery.' },
  spike: { label: 'Spike', cls: 'bad', blurb: 'Sharp jump over your recent average - elevated overreach/injury risk.' },
};

const MUSCLES: MuscleGroup[] = ['Chest', 'Back', 'Shoulders', 'Legs', 'Arms', 'Core', 'Other'];

export default function Volume() {
  const gate = useGate();
  const { workouts, unit } = useData();

  const d = useMemo(() => {
    const weeks = weeklyVolume(workouts);
    const fat = fatigue(weeks);
    const recent = weeks.slice(-14);
    const bars = recent.map((w) => ({ label: w.label, tonnage: Math.round(w.tonnage) }));

    // muscle split over last 8 weeks
    const last8 = weeks.slice(-8);
    const byMuscle: Record<string, number> = {};
    let totalMuscle = 0;
    for (const w of last8)
      for (const [m, v] of Object.entries(w.byMuscle)) {
        byMuscle[m] = (byMuscle[m] ?? 0) + v;
        totalMuscle += v;
      }
    const split = MUSCLES.map((m) => ({
      muscle: m,
      value: byMuscle[m] ?? 0,
      pct: totalMuscle > 0 ? ((byMuscle[m] ?? 0) / totalMuscle) * 100 : 0,
    })).filter((x) => x.value > 0);

    const avg = recent.length ? recent.reduce((s, w) => s + w.tonnage, 0) / recent.length : 0;
    const lastWk = recent[recent.length - 1];
    return { weeks, fat, bars, split, avg, lastWk };
  }, [workouts]);

  if (gate) return gate;

  const { fat, bars, split, avg, lastWk } = d;
  const st = fat ? STATUS[fat.status] : null;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Volume &amp; Fatigue</h1>
      </div>

      <div className="stat-grid" style={{ marginBottom: 12 }}>
        <Stat label="This week" value={lastWk ? fmtCompact(lastWk.tonnage) : '-'} unit={unit} foot={lastWk ? `${lastWk.sets} sets` : ''} />
        <Stat label="14-wk average" value={fmtCompact(avg)} unit={unit} foot="per week" />
      </div>

      {fat && st ? (
        <div className="card" style={{ borderColor: `var(--${st.cls === 'good' ? 'good' : st.cls === 'bad' ? 'bad' : 'warn'})` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div className="label" style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>
                Acute : Chronic workload
              </div>
              <div style={{ fontSize: '1.9rem', fontWeight: 800, letterSpacing: '-0.02em', marginTop: 2 }}>
                {fat.ratio.toFixed(2)}
              </div>
            </div>
            <span className={`pill ${st.cls}`} style={{ fontSize: '0.82rem' }}>
              {st.label}
            </span>
          </div>
          <p className="muted" style={{ fontSize: '0.8rem', margin: '8px 0 0', lineHeight: 1.5 }}>
            {st.blurb}
          </p>
        </div>
      ) : null}

      <SectionTitle>Weekly volume</SectionTitle>
      <div className="card" style={{ padding: '14px 6px 8px' }}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={bars} margin={{ top: 6, right: 10, bottom: 0, left: -6 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-faint)' }} minTickGap={16} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--text-faint)' }} width={38} tickFormatter={(v) => fmtCompact(v)} />
            <Tooltip
              cursor={{ fill: 'var(--bg-elev-2)' }}
              contentStyle={tooltipStyle}
              formatter={(v) => [`${fmtWeight(Number(v), unit)}`, 'Volume']}
            />
            <Bar dataKey="tonnage" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {bars.map((_, i) => (
                <Cell key={i} fill={i === bars.length - 1 ? 'var(--accent)' : 'var(--accent-2)'} fillOpacity={i === bars.length - 1 ? 1 : 0.55} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <SectionTitle>Muscle balance (last 8 weeks)</SectionTitle>
      <div className="card">
        {split.length === 0 ? (
          <p className="muted center">No volume recorded.</p>
        ) : (
          split
            .sort((a, b) => b.value - a.value)
            .map((s) => (
              <div key={s.muscle} style={{ padding: '8px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', fontWeight: 600, marginBottom: 5 }}>
                  <span>{s.muscle}</span>
                  <span className="muted">
                    {s.pct.toFixed(0)}% - {fmtCompact(s.value)} {unit}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${s.pct}%`, background: MUSCLE_COLORS[s.muscle] }}
                  />
                </div>
              </div>
            ))
        )}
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
