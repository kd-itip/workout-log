import { Link } from 'react-router-dom';
import { useData } from '../store/data';
import { Empty } from './ui';

/** A placeholder page to render instead of a chart page when there is nothing to chart, or null. */
export function useGate(): React.ReactNode | null {
  const { workouts } = useData();
  if (workouts.length > 0) return null;
  return (
    <div className="page">
      <Empty title="Nothing to chart yet">
        <p style={{ marginBottom: 16 }}>
          Finish a workout, or import your KeyLifts history in Settings.
        </p>
        <Link className="btn primary" to="/settings">
          Open Settings
        </Link>
      </Empty>
    </div>
  );
}
