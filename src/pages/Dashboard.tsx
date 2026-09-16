import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useData } from '../store/data';
import { useGate } from '../components/Gate';
import { Stat, SectionTitle } from '../components/ui';
import { IconTrophy } from '../components/icons';
import {
  summarize,
  liftHistories,
  recentPRs,
  weeklyVolume,
  fatigue,
} from '../lib/analytics';
import { fmtCompact, fmtDate, fmtWeight, relativeDays } from '../lib/format';

const STATUS_LABEL: Record<string, string> = {
  detraining: 'Backing off',
  optimal: 'Optimal load',
  high: 'High load',
  spike: 'Load spike',
};
const STATUS_CLASS: Record<string, string> = {
  detraining: 'warn',
  optimal: 'good',
  high: 'warn',
  spike: 'bad',
};

export default function Dashboard() {
  const gate = useGate();
  const { workouts, unit } = useData();

  const d = useMemo(() => {
    const summary = summarize(workouts);
    const hist = liftHistories(workouts);
    const prs = recentPRs(hist);
    const weeks = weeklyVolume(workouts);
    const fat = fatigue(weeks);
    const volSpark = weeks.slice(-12).map((w) => ({ x: w.label, v: Math.round(w.tonnage) }));
    return { summary, prs, weeks, fat, volSpark };
  }, [workouts]);

  if (gate) return gate;

  const { summary, prs, fat, volSpark } = d;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Overview</h1>
          <div className="sub">
            {summary.firstDate ? `Since ${fmtDate(summary.firstDate)}` : ''}
          </div>
        </div>
        <span className="pill accent">{summary.currentStreakWeeks}w streak</span>
      </div>

      <div className="stat-grid">
        <Stat label="Workouts" value={summary.totalWorkouts} foot={`${summary.totalCycles} cycles`} />
        <Stat
          label="Last session"
          value={summary.lastDate ? relativeDays(summary.lastDate) : '-'}
          foot={summary.lastDate ? fmtDate(summary.lastDate) : ''}
        />
        <Stat
          label="Total volume"
          value={fmtCompact(summary.totalTonnage)}
          unit={unit}
          foot={`${summary.totalSets.toLocaleString()} working sets`}
        />
        <Stat
          label="Load status"
          value={
            fat ? (
              <span style={{ fontSize: '1.05rem' }} className={`pill ${STATUS_CLASS[fat.status]}`}>
                {STATUS_LABEL[fat.status]}
              </span>
            ) : (
              '-'
            )
          }
          foot={fat ? `ACWR ${fat.ratio.toFixed(2)}` : ''}
        />
      </div>

      <SectionTitle>Volume trend (12 weeks)</SectionTitle>
      <div className="card" style={{ padding: '14px 8px 6px' }}>
        <ResponsiveContainer width="100%" height={140}>
          <AreaChart data={volSpark} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="volgrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.5} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="x" hide />
            <YAxis hide domain={[0, 'dataMax']} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: 'var(--text-dim)' }}
              formatter={(v) => [`${fmtCompact(Number(v))} ${unit}`, 'Volume']}
            />
            <Area
              type="monotone"
              dataKey="v"
              stroke="var(--accent)"
              strokeWidth={2.5}
              fill="url(#volgrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <SectionTitle>Recent PRs</SectionTitle>
      <div className="card">
        {prs.length === 0 ? (
          <p className="muted center" style={{ padding: '8px 0' }}>
            No PRs detected yet.
          </p>
        ) : (
          prs.slice(0, 5).map((pr, i) => (
            <div className="row" key={i}>
              <div>
                <div className="lead">
                  <span style={{ color: 'var(--accent-2)', marginRight: 6, verticalAlign: '-2px' }}>
                    <IconTrophy />
                  </span>
                  {pr.exercise}
                </div>
                <div className="meta">
                  {pr.reps} x {fmtWeight(pr.weight, unit)} - {fmtDate(pr.date)}
                </div>
              </div>
              <div className="trail">
                {fmtWeight(pr.e1rm, unit)}
                <small>est. 1RM</small>
              </div>
            </div>
          ))
        )}
        <Link
          to="/progress?tab=strength"
          className="muted"
          style={{ display: 'block', textAlign: 'center', marginTop: 10, fontSize: '0.82rem', fontWeight: 600 }}
        >
          View all strength trends -&gt;
        </Link>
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
