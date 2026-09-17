import { useRef, useState } from 'react';
import { useData } from '../store/data';
import { Card, SectionTitle } from '../components/ui';
import { Chips } from '../components/Chips';
import { NumInput } from '../components/NumInput';
import { APP_NAME } from '../appInfo';
import { blockWeek, thisMonday } from '../workout/model';
import { fmtDate } from '../lib/format';

type Msg = { tone: 'ok' | 'err'; text: string } | null;

const PLATE_CANDIDATES: Record<'lb' | 'kg', number[]> = {
  lb: [45, 35, 25, 20, 15, 10, 5, 2.5],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
};

export default function Settings() {
  const { program, settings, updateSettings, sessions, exportBackup, restoreBackup } = useData();
  const [backupMsg, setBackupMsg] = useState<Msg>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const week = blockWeek(settings.blockStart);
  const finishedCount = sessions.filter((s) => s.finishedAt).length;
  const stages = program?.guide?.pullupStages ?? [];
  const stage = stages.find((s) => s.stage === settings.pullupStage) ?? stages[0];

  async function backup() {
    const result = await exportBackup();
    if (result === 'shared') setBackupMsg({ tone: 'ok', text: 'Backup saved.' });
    if (result === 'downloaded') setBackupMsg({ tone: 'ok', text: 'Backup downloaded.' });
  }

  async function restore(file: File) {
    const text = await file.text();
    if (!window.confirm('Replace everything on this device with this backup?')) return;
    const error = restoreBackup(text);
    setBackupMsg(error ? { tone: 'err', text: error } : { tone: 'ok', text: 'Backup restored.' });
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Settings</h1>
      </div>

      {program ? (
        <>
          <SectionTitle>Training block</SectionTitle>
          <Card>
            <label className="field-label first" htmlFor="block-start">
              Block start (week 1)
            </label>
            <input
              id="block-start"
              type="date"
              className="input"
              value={settings.blockStart ?? ''}
              onChange={(ev) => updateSettings({ blockStart: ev.target.value || null })}
            />
            <p className="hint">
              {settings.blockStart
                ? `This is week ${week} of ${program.blockWeeks}. Weeks run Monday to Sunday.`
                : 'Set automatically when you start your first workout.'}
            </p>
            <button
              className="btn block"
              style={{ marginTop: 10 }}
              onClick={() => {
                if (window.confirm('Start a new block? Week 1 begins this Monday.')) {
                  updateSettings({ blockStart: thisMonday() });
                }
              }}
            >
              Start a new block this week
            </button>

            {stage ? (
              <>
                <div className="field-label">Pull-up stage</div>
                <Chips
                  options={stages.map((s) => String(s.stage))}
                  labels={Object.fromEntries(stages.map((s) => [String(s.stage), `Stage ${s.stage}`]))}
                  value={String(stage.stage)}
                  onChange={(v) => updateSettings({ pullupStage: Number(v) })}
                />
                <p className="hint">Advance when: {stage.advance}.</p>
              </>
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>Units</SectionTitle>
      <Card>
        <Chips
          options={['lb', 'kg'] as const}
          labels={{ lb: 'Pounds (lb)', kg: 'Kilograms (kg)' }}
          value={settings.unit}
          onChange={(unit) => updateSettings({ unit })}
        />
        <p className="hint">Changes labels and new routines. Numbers you already logged are not converted.</p>
      </Card>

      <SectionTitle>Plates</SectionTitle>
      <Card>
        <label className="field-label first" htmlFor="bar-weight">
          Barbell weight
        </label>
        <NumInput
          className=" wide"
          value={settings.barWeight}
          decimal
          placeholder="45"
          label="Barbell weight"
          onChange={(v) => updateSettings({ barWeight: v ?? 0 })}
        />
        <div className="field-label">Plates you have (per side)</div>
        <div className="chip-row wrap">
          {PLATE_CANDIDATES[settings.unit].map((p) => (
            <button
              key={p}
              className={`chip ${settings.plates.includes(p) ? 'active' : ''}`}
              aria-pressed={settings.plates.includes(p)}
              onClick={() =>
                updateSettings({
                  plates: settings.plates.includes(p)
                    ? settings.plates.filter((x) => x !== p)
                    : [...settings.plates, p].sort((a, b) => b - a),
                })
              }
            >
              {p}
            </button>
          ))}
        </div>
        <p className="hint">
          For barbell exercises, shows what to load per side during a workout. In {settings.unit}; not
          converted if you switch units.
        </p>
      </Card>

      <SectionTitle>Backup</SectionTitle>
      <Card>
        <div className="lead">
          {settings.lastBackupAt ? `Last backup ${fmtDate(new Date(settings.lastBackupAt))}` : 'No backup yet'}
        </div>
        <div className="meta">
          Your workouts live only on this phone. Save a backup to Files or iCloud Drive every week or two.
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn primary" style={{ flex: 1 }} onClick={() => void backup()}>
            Export backup
          </button>
          <button className="btn" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
            Restore
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(ev) => {
            const file = ev.target.files?.[0];
            ev.target.value = '';
            if (file) void restore(file);
          }}
        />
        {backupMsg ? (
          <p className="msg" style={{ color: backupMsg.tone === 'ok' ? 'var(--good)' : 'var(--bad)' }}>
            {backupMsg.text}
          </p>
        ) : null}
      </Card>

      <p className="center muted" style={{ fontSize: '0.72rem', marginTop: 24 }}>
        {APP_NAME} · {finishedCount} workouts logged · data stays on this device
      </p>
    </div>
  );
}
