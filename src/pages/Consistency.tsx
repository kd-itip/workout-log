import { useMemo, useState } from 'react';
import { useData } from '../store/data';
import { useGate } from '../components/Gate';
import { Stat, SectionTitle } from '../components/ui';
import { consistency, trainingDays, startOfDay } from '../lib/analytics';
import { fmtCompact, fmtDate } from '../lib/format';

const DAY_MS = 86400000;

export default function Consistency() {
  const gate = useGate();
  const { workouts, unit } = useData();
  const [hover, setHover] = useState<{ ts: number; tonnage: number; workouts: number } | null>(null);

  const d = useMemo(() => {
    const stats = consistency(workouts);
    const days = trainingDays(workouts);
    const maxTon = Math.max(1, ...[...days.values()].map((c) => c.tonnage));

    // Build week columns spanning ~53 weeks up to today.
    const today = new Date();
    const end = startOfDay(today);
    const endDay = new Date(end).getDay() || 7; // 1..7 Mon..Sun
    const lastSunday = end + (7 - endDay) * DAY_MS;
    const weeks = 53;
    const cols: { ts: number; level: number; tonnage: number; workouts: number }[][] = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const col: { ts: number; level: number; tonnage: number; workouts: number }[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const ts = lastSunday - w * 7 * DAY_MS - (6 - dow) * DAY_MS;
        const cell = days.get(ts);
        const ton = cell?.tonnage ?? 0;
        const level = ton <= 0 ? 0 : Math.min(4, 1 + Math.floor((ton / maxTon) * 3.999));
        col.push({ ts, level, tonnage: ton, workouts: cell?.workouts ?? 0 });
      }
      cols.push(col);
    }
    return { stats, cols };
  }, [workouts]);

  if (gate) return gate;

  const { stats, cols } = d;
  const levelColor = ['var(--bg-elev-2)', 'rgba(244,81,30,0.35)', 'rgba(244,81,30,0.6)', 'rgba(244,81,30,0.82)', 'var(--accent)'];
  const now = startOfDay(new Date());

  return (
    <div className="page">
      <div className="page-head">
        <h1>Consistency</h1>
        <div className="sub">{stats.activeWeeks} active weeks</div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 12 }}>
        <Stat label="Per week" value={stats.sessionsPerWeek.toFixed(1)} foot="sessions (avg)" />
        <Stat label="Longest streak" value={stats.longestStreakWeeks} foot="consecutive weeks" />
        <Stat label="Last 28 days" value={stats.last28} foot="sessions" />
        <Stat label="Longest gap" value={stats.longestGapDays} foot="days off" />
      </div>

      <SectionTitle>Training calendar</SectionTitle>
      <div className="card" style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', gap: 3, minWidth: 'min-content' }}>
          {cols.map((col, ci) => (
            <div key={ci} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {col.map((cell) => (
                <div
                  key={cell.ts}
                  onMouseEnter={() => cell.tonnage > 0 && setHover(cell)}
                  onMouseLeave={() => setHover(null)}
                  title={cell.tonnage > 0 ? `${fmtDate(new Date(cell.ts))}: ${cell.workouts} session, ${fmtCompact(cell.tonnage)} ${unit}` : ''}
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: 2.5,
                    background: cell.ts > now ? 'transparent' : levelColor[cell.level],
                    outline: cell.ts === now ? '1.5px solid var(--text-dim)' : 'none',
                    outlineOffset: 1,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', minHeight: 16 }}>
            {hover
              ? `${fmtDate(new Date(hover.ts))} - ${fmtCompact(hover.tonnage)} ${unit}`
              : 'Each square is a day; darker = more volume'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-faint)' }}>less</span>
            {levelColor.map((c, i) => (
              <div key={i} style={{ width: 10, height: 10, borderRadius: 2, background: c }} />
            ))}
            <span style={{ fontSize: '0.7rem', color: 'var(--text-faint)' }}>more</span>
          </div>
        </div>
      </div>

      <p className="muted center" style={{ fontSize: '0.72rem', marginTop: 16 }}>
        {stats.activeWeeks} of {stats.totalWeeks} weeks trained since you started
      </p>
    </div>
  );
}
