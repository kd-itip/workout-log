import type { LibraryExercise } from '../program/library';
import type { Program } from '../program/program';
import { DEFAULT_SETTINGS, type Session, type Settings } from './model';

const KEYS = {
  settings: 'wl.settings',
  sessions: 'wl.sessions',
  active: 'wl.active',
  programs: 'wl.programs',
  exercises: 'wl.exercises',
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refuses the write (storage full, private mode). */
function write(key: string, value: unknown): boolean {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEYS.settings, {}) });
export const saveSettings = (v: Settings): boolean => write(KEYS.settings, v);
export const loadSessions = (): Session[] => read<Session[]>(KEYS.sessions, []);
export const saveSessions = (v: Session[]): boolean => write(KEYS.sessions, v);
export const loadActive = (): Session | null => read<Session | null>(KEYS.active, null);
export const saveActive = (v: Session | null): boolean => write(KEYS.active, v);
export const loadPrograms = (): Program[] => read<Program[]>(KEYS.programs, []);
export const savePrograms = (v: Program[]): boolean => write(KEYS.programs, v);
export const loadExercises = (): LibraryExercise[] => read<LibraryExercise[]>(KEYS.exercises, []);
export const saveExercises = (v: LibraryExercise[]): boolean => write(KEYS.exercises, v);

/** Ask the browser not to evict this app's data under storage pressure. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export const BACKUP_KIND = 'workout-log-backup';

export interface Backup {
  kind: typeof BACKUP_KIND;
  version: 1;
  exportedAt: string;
  settings: Settings;
  programs: Program[];
  exercises: LibraryExercise[];
  sessions: Session[];
  active: Session | null;
}

/** Parse and validate a backup file; returns an error message on failure. */
export function parseBackup(text: string): Backup | string {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return 'That file is not valid JSON.';
  }
  const b = data as Partial<Backup> | null;
  if (!b || b.kind !== BACKUP_KIND || !Array.isArray(b.sessions) || !Array.isArray(b.programs)) {
    return 'That file is not a backup from this app.';
  }
  if (b.version !== 1) return `Unsupported backup version: ${String(b.version)}.`;
  return {
    kind: BACKUP_KIND,
    version: 1,
    exportedAt: b.exportedAt ?? '',
    settings: { ...DEFAULT_SETTINGS, ...b.settings },
    programs: b.programs,
    exercises: Array.isArray(b.exercises) ? b.exercises : [],
    sessions: b.sessions,
    active: b.active ?? null,
  };
}

/** Hand a file to the iOS share sheet (Save to Files / iCloud Drive), or download it elsewhere. */
export async function shareOrDownload(
  filename: string,
  text: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], filename, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Otherwise fall through to a plain download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
