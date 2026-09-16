import { Link } from 'react-router-dom';
import { useData } from '../store/data';
import { Empty, SectionTitle } from '../components/ui';
import { IconBack } from '../components/icons';
import { restText, targetText } from '../program/program';

export default function Guide() {
  const { program, settings } = useData();
  const back = (
    <Link to="/" className="back-link">
      <IconBack size={18} /> Today
    </Link>
  );
  if (!program) {
    return (
      <div className="page">
        {back}
        <Empty title="No routine selected" />
      </div>
    );
  }
  const guide = program.guide;

  return (
    <div className="page">
      {back}
      <div className="page-head">
        <h1>{program.name}</h1>
      </div>
      {program.summary ? (
        <p className="muted" style={{ margin: '0 2px', lineHeight: 1.5, fontSize: '0.88rem' }}>
          {program.summary}
        </p>
      ) : null}

      <SectionTitle>Weekly schedule</SectionTitle>
      <div className="card">
        {program.days.map((d) => (
          <details key={d.id} className="guide-day">
            <summary>
              <span className="lead">
                {d.weekday !== 'Any day' ? `${d.weekday} · ` : ''}
                {d.name}
                {d.location ? ` · ${d.location}` : ''}
              </span>
              {d.focus ? <span className="meta">{d.focus}</span> : null}
            </summary>
            {d.exercises.map((e) => (
              <div key={e.id} className="kv">
                <span>{e.name}</span>
                <span>
                  {targetText(e, e.sets)}
                  {e.rir ? ` · RIR ${e.rir}` : ''} · {restText(e.sets)}
                </span>
              </div>
            ))}
          </details>
        ))}
      </div>

      {guide ? (
        <>
          <SectionTitle>Training rules</SectionTitle>
          <div className="card">
            {guide.rules.map((r) => (
              <div key={r.topic} className="rule">
                <div className="lead">
                  {r.topic}: {r.rule}
                </div>
                <div className="meta">{r.detail}</div>
              </div>
            ))}
          </div>

          <SectionTitle>Progression &amp; recovery</SectionTitle>
          <div className="card">
            {guide.progression.map((r) => (
              <div key={r.topic} className="rule">
                <div className="lead">{r.topic}</div>
                <div className="meta">
                  {r.rule}. {r.detail}
                </div>
              </div>
            ))}
          </div>

          {guide.pullupStages.length ? (
            <>
              <SectionTitle>Pull-up progression</SectionTitle>
              <div className="card">
                {guide.pullupStages.map((s) => (
                  <div key={s.stage} className={`rule${s.stage === settings.pullupStage ? ' current' : ''}`}>
                    <div className="lead">
                      Stage {s.stage}
                      {s.stage === settings.pullupStage ? ' (you are here)' : ''}
                    </div>
                    <div className="meta">
                      Day 1: {s.day1}
                      <br />
                      Day 3: {s.day3}
                      <br />
                      Home: {s.home}
                      <br />
                      Advance when: {s.advance}. {s.rule}.
                    </div>
                  </div>
                ))}
                <p className="hint">Technique: {guide.pullupTechnique.join(' · ')}</p>
              </div>
            </>
          ) : null}
        </>
      ) : null}

      {program.mobility.length ? (
        <>
          <SectionTitle>Mobility finish</SectionTitle>
          <div className="card">
            {program.mobility.map((m) => (
              <div key={m.id} className="rule">
                <div className="lead">
                  {m.name} · {m.dose}
                </div>
                <div className="meta">
                  {m.area}. {m.how}. Progress: {m.progression}. Avoid: {m.avoid}.
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {guide ? (
        <p className="hint" style={{ marginTop: 18 }}>
          {guide.safety}
        </p>
      ) : null}
    </div>
  );
}
