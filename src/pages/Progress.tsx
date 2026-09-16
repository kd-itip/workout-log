import { useSearchParams } from 'react-router-dom';
import Dashboard from './Dashboard';
import Strength from './Strength';
import Volume from './Volume';
import Consistency from './Consistency';
import Block from './Block';

const TABS = [
  { id: 'overview', label: 'Overview', Page: Dashboard },
  { id: 'strength', label: 'Strength', Page: Strength },
  { id: 'volume', label: 'Volume', Page: Volume },
  { id: 'calendar', label: 'Calendar', Page: Consistency },
  { id: 'block', label: 'Tracker', Page: Block },
];

export default function Progress() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab')) ?? TABS[0];
  return (
    <>
      <div className="tab-bar chip-row">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`chip ${t.id === tab.id ? 'active' : ''}`}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>
      <tab.Page key={tab.id} />
    </>
  );
}
