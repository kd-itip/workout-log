import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Workout } from '../api/types';
import { uid } from '../lib/id';
import type { LibraryExercise } from '../program/library';
import { blankProgram, copyProgram, findDay, type Program } from '../program/program';
import {
  blockWeek,
  isDeloadWeek,
  thisMonday,
  toISODate,
  type Session,
  type Settings,
} from '../workout/model';
import { createSession, recoveryHold } from '../workout/progression';
import * as store from '../workout/storage';
import { sessionToWorkout } from '../workout/toWorkout';

export type FinishDetails = Pick<Session, 'pain' | 'flags' | 'mobility' | 'note'>;
export type NewExercise = Omit<LibraryExercise, 'id' | 'custom'>;

interface DataState {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  unit: Settings['unit'];
  /** The user's routines. */
  programs: Program[];
  /** The active routine, or null before one is chosen. */
  program: Program | null;
  /** Copy a template (or start blank) and return the new routine's id. */
  createProgram: (template?: Program) => string;
  updateProgram: (id: string, fn: (p: Program) => Program) => void;
  deleteProgram: (id: string) => void;
  customExercises: LibraryExercise[];
  addCustomExercise: (x: NewExercise) => LibraryExercise;
  sessions: Session[];
  active: Session | null;
  startWorkout: (dayId: string) => void;
  updateActive: (fn: (s: Session) => Session) => void;
  finishWorkout: (details: FinishDetails) => void;
  discardWorkout: () => void;
  deleteSession: (id: string) => void;
  exportBackup: () => Promise<'shared' | 'downloaded' | 'cancelled'>;
  restoreBackup: (text: string) => string | null;
  /** Finished sessions in the flat shape the charts read. */
  workouts: Workout[];
  saveError: string | null;
}

const Ctx = createContext<DataState | null>(null);

const SAVE_FAILED = 'Could not save on this device. Export a backup from Settings now.';

export function DataProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(store.loadSettings);
  const [programs, setPrograms] = useState(store.loadPrograms);
  const [customExercises, setCustomExercises] = useState(store.loadExercises);
  const [sessions, setSessions] = useState(store.loadSessions);
  const [active, setActive] = useState(store.loadActive);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Persist on every change, so closing the app mid-workout loses nothing.
  useEffect(() => {
    if (!store.saveSettings(settings)) setSaveError(SAVE_FAILED);
  }, [settings]);
  useEffect(() => {
    if (!store.savePrograms(programs)) setSaveError(SAVE_FAILED);
  }, [programs]);
  useEffect(() => {
    if (!store.saveExercises(customExercises)) setSaveError(SAVE_FAILED);
  }, [customExercises]);
  useEffect(() => {
    if (!store.saveSessions(sessions)) setSaveError(SAVE_FAILED);
  }, [sessions]);
  useEffect(() => {
    if (!store.saveActive(active)) setSaveError(SAVE_FAILED);
  }, [active]);

  const program = useMemo(
    () => programs.find((p) => p.id === settings.programId) ?? null,
    [programs, settings.programId],
  );
  const workouts = useMemo(
    () => sessions.filter((s) => s.finishedAt).map(sessionToWorkout),
    [sessions],
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const createProgram = useCallback(
    (template?: Program) => {
      const p = template ? copyProgram(template, settings.unit) : blankProgram();
      setPrograms((prev) => [...prev, p]);
      // The first routine becomes active; later ones wait until the user picks them.
      if (!program) setSettings((s) => ({ ...s, programId: p.id }));
      return p.id;
    },
    [program, settings.unit],
  );

  const updateProgram = useCallback((id: string, fn: (p: Program) => Program) => {
    setPrograms((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
  }, []);

  const deleteProgram = useCallback((id: string) => {
    setPrograms((prev) => prev.filter((p) => p.id !== id));
    setSettings((s) => (s.programId === id ? { ...s, programId: null } : s));
  }, []);

  const addCustomExercise = useCallback((x: NewExercise) => {
    const exercise: LibraryExercise = { ...x, id: `custom-${uid()}`, custom: true };
    setCustomExercises((prev) => [...prev, exercise]);
    return exercise;
  }, []);

  const startWorkout = useCallback(
    (dayId: string) => {
      const day = program && findDay(program, dayId);
      if (active || !program || !day) return;
      const now = new Date();
      const blockStart = settings.blockStart ?? thisMonday(now);
      if (!settings.blockStart) setSettings((s) => ({ ...s, blockStart }));
      const week = Math.max(1, blockWeek(blockStart, now) ?? 1);
      const ctx = {
        programId: program.id,
        sessions,
        deload: isDeloadWeek(program, week),
        hold: recoveryHold(sessions),
        unit: settings.unit,
      };
      setActive(createSession(program, day, ctx, { blockStart, week }));
      void store.requestPersistence();
    },
    [active, program, settings.blockStart, settings.unit, sessions],
  );

  const updateActive = useCallback((fn: (s: Session) => Session) => {
    setActive((s) => (s ? fn(s) : s));
  }, []);

  const finishWorkout = useCallback(
    (details: FinishDetails) => {
      if (!active) return;
      const finished: Session = { ...active, ...details, finishedAt: new Date().toISOString() };
      setSessions((prev) => [...prev, finished]);
      setActive(null);
    },
    [active],
  );

  const discardWorkout = useCallback(() => setActive(null), []);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const exportBackup = useCallback(async () => {
    const backup: store.Backup = {
      kind: store.BACKUP_KIND,
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      programs,
      exercises: customExercises,
      sessions,
      active,
    };
    const result = await store.shareOrDownload(
      `workout-log-backup-${toISODate(new Date())}.json`,
      JSON.stringify(backup),
    );
    if (result !== 'cancelled') setSettings((s) => ({ ...s, lastBackupAt: new Date().toISOString() }));
    return result;
  }, [settings, programs, customExercises, sessions, active]);

  const restoreBackup = useCallback((text: string): string | null => {
    const backup = store.parseBackup(text);
    if (typeof backup === 'string') return backup;
    setSettings(backup.settings);
    setPrograms(backup.programs);
    setCustomExercises(backup.exercises);
    setSessions(backup.sessions);
    setActive(backup.active);
    return null;
  }, []);

  const value: DataState = {
    settings,
    updateSettings,
    unit: settings.unit,
    programs,
    program,
    createProgram,
    updateProgram,
    deleteProgram,
    customExercises,
    addCustomExercise,
    sessions,
    active,
    startWorkout,
    updateActive,
    finishWorkout,
    discardWorkout,
    deleteSession,
    exportBackup,
    restoreBackup,
    workouts,
    saveError,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData must be used within DataProvider');
  return v;
}
