import { AppSettings, LastPlayedRef, PuzzleProgress } from '../types/crossword';

const PROGRESS_KEY = 'lexigrid_v1_progress';
const SETTINGS_KEY = 'lexigrid_v1_settings';
const LAST_PLAYED_KEY = 'lexigrid_v1_last_played';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  keyboardMode: 'builtin',
  soundEnabled: true,
  zoom: 1,
};

let memoryProgressCache: Record<string, PuzzleProgress> | null = null;
let flushTimer: number | null = null;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function flushProgressWrites(): void {
  if (flushTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (memoryProgressCache !== null) {
    safeWriteJson(PROGRESS_KEY, memoryProgressCache);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushProgressWrites);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushProgressWrites();
    }
  });
}

export function loadSettings(): AppSettings {
  const saved = safeReadJson<Partial<AppSettings>>(SETTINGS_KEY, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(SETTINGS_KEY, settings);
}

export function loadAllProgress(): Record<string, PuzzleProgress> {
  if (memoryProgressCache === null) {
    memoryProgressCache = safeReadJson<Record<string, PuzzleProgress>>(PROGRESS_KEY, {});
  }
  return memoryProgressCache;
}

export function getPuzzleKey(categoryId: string, puzzleNumber: number): string {
  return `${categoryId}:${puzzleNumber}`;
}

export function savePuzzleProgress(
  categoryId: string,
  puzzleNumber: number,
  progress: PuzzleProgress,
  immediate = false
): void {
  const all = loadAllProgress();
  all[getPuzzleKey(categoryId, puzzleNumber)] = progress;
  if (immediate || progress.completed || typeof window === 'undefined') {
    flushProgressWrites();
    return;
  }
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    safeWriteJson(PROGRESS_KEY, all);
  }, 250);
}

export function resetPuzzleProgress(categoryId: string, puzzleNumber: number): void {
  const all = loadAllProgress();
  delete all[getPuzzleKey(categoryId, puzzleNumber)];
  flushProgressWrites();
}

export function resetCategoryProgress(categoryId: string): void {
  const all = loadAllProgress();
  const prefix = `${categoryId}:`;
  for (const key of Object.keys(all)) {
    if (key.startsWith(prefix)) {
      delete all[key];
    }
  }
  flushProgressWrites();
}

export function getCategoryProgressSummary(
  categoryId: string,
  allProgress?: Record<string, PuzzleProgress>
): { completedCount: number; inProgressCount: number } {
  const store = allProgress ?? loadAllProgress();
  const prefix = `${categoryId}:`;
  let completedCount = 0;
  let inProgressCount = 0;

  for (const [key, prog] of Object.entries(store)) {
    if (!key.startsWith(prefix)) continue;
    if (prog.completed) {
      completedCount++;
    } else if (Object.keys(prog.cells).length > 0) {
      inProgressCount++;
    }
  }

  return { completedCount, inProgressCount };
}

export function loadLastPlayed(): LastPlayedRef | null {
  return safeReadJson<LastPlayedRef | null>(LAST_PLAYED_KEY, null);
}

export function saveLastPlayed(ref: LastPlayedRef): void {
  safeWriteJson(LAST_PLAYED_KEY, ref);
}
