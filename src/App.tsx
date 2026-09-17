import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useData } from './store/data';
import Today from './pages/Today';
import Workout from './pages/Workout';
import History, { HistoryDetail } from './pages/History';
import Progress from './pages/Progress';
import Guide from './pages/Guide';
import Settings from './pages/Settings';
import Routines, { DayEditor, ExerciseEditor, RoutineEditor } from './pages/Routines';
import { IconHome, IconList, IconSettings, IconStrength, IconTemplate } from './components/icons';

const TABS = [
  { to: '/', label: 'Today', icon: <IconHome />, end: true },
  { to: '/history', label: 'History', icon: <IconList />, end: false },
  { to: '/progress', label: 'Progress', icon: <IconStrength />, end: false },
  { to: '/routines', label: 'Templates', icon: <IconTemplate />, end: false },
  { to: '/settings', label: 'Settings', icon: <IconSettings />, end: false },
];

function BottomNav() {
  return (
    <nav className="nav">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end}>
          {t.icon}
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const { saveError } = useData();
  const inWorkout = pathname === '/workout';
  return (
    <div className={`app${inWorkout ? ' no-nav' : ''}`}>
      {saveError ? <div className="save-error">{saveError}</div> : null}
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/workout" element={<Workout />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<HistoryDetail />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/routines" element={<Routines />} />
        <Route path="/routines/:programId" element={<RoutineEditor />} />
        <Route path="/routines/:programId/day/:dayId" element={<DayEditor />} />
        <Route path="/routines/:programId/day/:dayId/exercise/:slotId" element={<ExerciseEditor />} />
        <Route path="*" element={<Today />} />
      </Routes>
      {inWorkout ? null : <BottomNav />}
    </div>
  );
}
