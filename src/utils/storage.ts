import { AppSettings, LastPlayedRef, PuzzleProgress } from '../types/crossword';
import {
  DEFAULT_FLOATING_LAYOUT,
  DEFAULT_SETTINGS,
  FloatingLayoutStore,
  FloatingOffset,
  SavedKeyboardLayout,
  VaultHealthStatus,
  VaultSnapshot,
  encodeBackupCode,
  isStoragePersisted,
  mergeProgressMaps,
  parsePortableBackup,
  pickAuthoritativeSnapshot,
  readFromCacheStorage,
  readFromIndexedDB,
  readFromOPFS,
  requestPersistentStorage,
  sanitizeFloatingLayout,
  sanitizeLastPlayed,
  sanitizeOffset,
  sanitizeProgressMap,
  sanitizeSettings,
  writeToCacheStorage,
  writeToIndexedDB,
  writeToOPFS,
} from './vault';

export { DEFAULT_SETTINGS };
export type { FloatingOffset, SavedKeyboardLayout, VaultHealthStatus, VaultSnapshot };

const PROGRESS_KEY = 'lexigrid_v1_progress';
const SETTINGS_KEY = 'lexigrid_v1_settings';
const LAST_PLAYED_KEY = 'lexigrid_v1_last_played';
const FLOATING_LAYOUT_KEY = 'lexigrid_v1_floating_layout';
const VAULT_META_KEY = 'lexigrid_v1_vault_meta';

interface VaultMeta {
  revision: number;
  updatedAt: number;
}

let memoryProgressCache: Record<string, PuzzleProgress> | null = null;
let durableSyncTimer: number | null = null;
let durableWriteChain: Promise<void> = Promise.resolve();
let hydrationStarted = false;
let hydrationCompleted = false;
let preHydrationMutation = false;

let lastEngineStatus = {
  localStorage: true,
  indexedDB: false,
  opfs: false,
  cacheStorage: false,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    lastEngineStatus.localStorage = true;
    return true;
  } catch {
    lastEngineStatus.localStorage = false;
    return false;
  }
}

function readVaultMeta(): VaultMeta {
  const saved = safeReadJson<Partial<VaultMeta>>(VAULT_META_KEY, {});
  const rev =
    typeof saved.revision === 'number' && Number.isFinite(saved.revision) && saved.revision >= 0
      ? Math.floor(saved.revision)
      : 0;
  const updatedAt =
    typeof saved.updatedAt === 'number' && Number.isFinite(saved.updatedAt) && saved.updatedAt >= 0
      ? saved.updatedAt
      : 0;

  if (rev > 0) {
    return { revision: rev, updatedAt };
  }

  // Legacy upgrade: if progress or lastPlayed already exists in localStorage without meta,
  // treat it as revision 1 so it gets backed up into IndexedDB/OPFS/CacheStorage on boot.
  const prog = loadAllProgress();
  const lastPlayed = loadLastPlayed();
  if (Object.keys(prog).length > 0 || lastPlayed !== null) {
    return { revision: 1, updatedAt: Date.now() };
  }

  return { revision: 0, updatedAt: 0 };
}

function bumpVaultMeta(): VaultMeta {
  const current = readVaultMeta();
  const next: VaultMeta = {
    revision: current.revision + 1,
    updatedAt: Date.now(),
  };
  safeWriteJson(VAULT_META_KEY, next);
  if (!hydrationCompleted) {
    preHydrationMutation = true;
  }
  return next;
}

function loadFloatingLayoutStore(): FloatingLayoutStore {
  const saved = safeReadJson<Partial<FloatingLayoutStore>>(FLOATING_LAYOUT_KEY, {});
  return sanitizeFloatingLayout(saved);
}

function buildCurrentSnapshot(): VaultSnapshot {
  const meta = readVaultMeta();
  return {
    schemaVersion: 1,
    app: 'crossly',
    revision: meta.revision,
    updatedAt: meta.updatedAt,
    progress: loadAllProgress(),
    settings: loadSettings(),
    lastPlayed: loadLastPlayed(),
    floatingLayout: loadFloatingLayoutStore(),
  };
}

function enqueueDurableSync(snapshot: VaultSnapshot): Promise<void> {
  durableWriteChain = durableWriteChain
    .catch(() => undefined)
    .then(async () => {
      const [idbOk, opfsOk, cacheOk] = await Promise.all([
        writeToIndexedDB(snapshot),
        writeToOPFS(snapshot),
        writeToCacheStorage(snapshot),
      ]);
      lastEngineStatus = {
        ...lastEngineStatus,
        indexedDB: idbOk || lastEngineStatus.indexedDB,
        opfs: opfsOk || lastEngineStatus.opfs,
        cacheStorage: cacheOk || lastEngineStatus.cacheStorage,
      };
    });
  return durableWriteChain;
}

function scheduleDurableSync(immediate = false): void {
  if (typeof window === 'undefined') return;
  if (immediate) {
    if (durableSyncTimer !== null) {
      window.clearTimeout(durableSyncTimer);
      durableSyncTimer = null;
    }
    void enqueueDurableSync(buildCurrentSnapshot());
    return;
  }
  if (durableSyncTimer !== null) {
    window.clearTimeout(durableSyncTimer);
  }
  durableSyncTimer = window.setTimeout(() => {
    durableSyncTimer = null;
    void enqueueDurableSync(buildCurrentSnapshot());
  }, 120);
}

export function flushProgressWrites(): void {
  if (durableSyncTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(durableSyncTimer);
    durableSyncTimer = null;
  }
  if (memoryProgressCache !== null) {
    safeWriteJson(PROGRESS_KEY, memoryProgressCache);
  }
  if (typeof window !== 'undefined') {
    const snap = buildCurrentSnapshot();
    if (snap.revision > 0 || Object.keys(snap.progress).length > 0) {
      void enqueueDurableSync(snap);
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushProgressWrites);
  window.addEventListener('beforeunload', flushProgressWrites);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushProgressWrites();
    }
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      flushProgressWrites();
    });
  }
}

function applySnapshotToLocalStorage(snapshot: VaultSnapshot): void {
  const cleanProgress = sanitizeProgressMap(snapshot.progress);
  const cleanSettings = sanitizeSettings(snapshot.settings);
  const cleanLastPlayed = sanitizeLastPlayed(snapshot.lastPlayed);
  const cleanLayout = sanitizeFloatingLayout(snapshot.floatingLayout);

  memoryProgressCache = cleanProgress;
  safeWriteJson(PROGRESS_KEY, cleanProgress);
  safeWriteJson(SETTINGS_KEY, cleanSettings);
  if (cleanLastPlayed) {
    safeWriteJson(LAST_PLAYED_KEY, cleanLastPlayed);
  } else if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(LAST_PLAYED_KEY);
    } catch {
      // Ignore storage error
    }
  }
  safeWriteJson(FLOATING_LAYOUT_KEY, cleanLayout);
  safeWriteJson(VAULT_META_KEY, {
    revision: snapshot.revision,
    updatedAt: snapshot.updatedAt,
  });
}

export async function hydratePermanentVault(
  onRestored?: (snapshot: VaultSnapshot) => void
): Promise<VaultSnapshot> {
  if (hydrationStarted) {
    await durableWriteChain;
    return buildCurrentSnapshot();
  }
  hydrationStarted = true;

  // Ask browser/OS to mark storage as persistent (immune to eviction)
  void requestPersistentStorage();

  const [idbSnap, opfsSnap, cacheSnap] = await Promise.all([
    readFromIndexedDB(),
    readFromOPFS(),
    readFromCacheStorage(),
  ]);

  if (idbSnap) lastEngineStatus.indexedDB = true;
  if (opfsSnap) lastEngineStatus.opfs = true;
  if (cacheSnap) lastEngineStatus.cacheStorage = true;

  hydrationCompleted = true;

  const bestDurable = pickAuthoritativeSnapshot([idbSnap, opfsSnap, cacheSnap]);
  const latestLocal = buildCurrentSnapshot();
  const bestOverall = pickAuthoritativeSnapshot([latestLocal, idbSnap, opfsSnap, cacheSnap]);

  if (!bestOverall) {
    return latestLocal;
  }

  const durableIsNewer =
    bestDurable !== null &&
    (bestDurable.revision > latestLocal.revision ||
      (bestDurable.revision === latestLocal.revision &&
        Object.keys(bestDurable.progress).length > Object.keys(latestLocal.progress).length));

  if (durableIsNewer && bestDurable) {
    let restored = bestDurable;
    if (preHydrationMutation) {
      restored = {
        ...bestDurable,
        revision: Math.max(bestDurable.revision, latestLocal.revision) + 1,
        updatedAt: Date.now(),
        progress: mergeProgressMaps(bestDurable.progress, latestLocal.progress),
        lastPlayed: latestLocal.lastPlayed ?? bestDurable.lastPlayed,
      };
    }
    applySnapshotToLocalStorage(restored);
    await enqueueDurableSync(restored);
    onRestored?.(restored);
    return restored;
  }

  // If localStorage is authoritative (e.g., upgraded from legacy version or newer edits),
  // ensure all durable engines have an up-to-date copy.
  const anyDurableMissingOrStale =
    !idbSnap ||
    idbSnap.revision < latestLocal.revision ||
    !opfsSnap ||
    opfsSnap.revision < latestLocal.revision ||
    !cacheSnap ||
    cacheSnap.revision < latestLocal.revision;

  if (anyDurableMissingOrStale && (latestLocal.revision > 0 || Object.keys(latestLocal.progress).length > 0)) {
    if (readVaultMeta().revision > 0) {
      safeWriteJson(VAULT_META_KEY, {
        revision: latestLocal.revision,
        updatedAt: latestLocal.updatedAt || Date.now(),
      });
    }
    await enqueueDurableSync(latestLocal);
  }

  return latestLocal;
}

export function loadSettings(): AppSettings {
  const saved = safeReadJson<Partial<AppSettings>>(SETTINGS_KEY, {});
  return sanitizeSettings({ ...DEFAULT_SETTINGS, ...saved });
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(SETTINGS_KEY, sanitizeSettings(settings));
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export function loadAllProgress(): Record<string, PuzzleProgress> {
  if (memoryProgressCache === null) {
    memoryProgressCache = sanitizeProgressMap(
      safeReadJson<Record<string, PuzzleProgress>>(PROGRESS_KEY, {})
    );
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
  // Write localStorage synchronously on every edit so forced PWA update reloads never lose keystrokes
  safeWriteJson(PROGRESS_KEY, all);
  bumpVaultMeta();
  scheduleDurableSync(immediate || progress.completed);
}

export function resetPuzzleProgress(categoryId: string, puzzleNumber: number): void {
  const all = loadAllProgress();
  delete all[getPuzzleKey(categoryId, puzzleNumber)];
  safeWriteJson(PROGRESS_KEY, all);
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export function resetCategoryProgress(categoryId: string): void {
  const all = loadAllProgress();
  const prefix = `${categoryId}:`;
  for (const key of Object.keys(all)) {
    if (key.startsWith(prefix)) {
      delete all[key];
    }
  }
  safeWriteJson(PROGRESS_KEY, all);
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export async function resetAllProgress(): Promise<void> {
  memoryProgressCache = {};
  safeWriteJson(PROGRESS_KEY, {});
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(LAST_PLAYED_KEY);
    } catch {
      // Ignore storage error
    }
  }
  bumpVaultMeta();
  await enqueueDurableSync(buildCurrentSnapshot());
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
  return sanitizeLastPlayed(safeReadJson<LastPlayedRef | null>(LAST_PLAYED_KEY, null));
}

export function saveLastPlayed(ref: LastPlayedRef): void {
  safeWriteJson(LAST_PLAYED_KEY, ref);
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export function loadKeyboardLayout(): SavedKeyboardLayout {
  return loadFloatingLayoutStore().keyboard;
}

export function saveKeyboardLayout(layout: SavedKeyboardLayout): void {
  const current = loadFloatingLayoutStore();
  safeWriteJson(FLOATING_LAYOUT_KEY, {
    ...current,
    keyboard: {
      isFloating: layout.isFloating,
      collapsed: layout.collapsed,
      offset: sanitizeOffset(layout.offset),
    },
  });
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export function loadNavBarOffset(): FloatingOffset {
  return loadFloatingLayoutStore().navOffset;
}

export function saveNavBarOffset(offset: FloatingOffset): void {
  const current = loadFloatingLayoutStore();
  safeWriteJson(FLOATING_LAYOUT_KEY, {
    ...current,
    navOffset: sanitizeOffset(offset),
  });
  bumpVaultMeta();
  scheduleDurableSync(true);
}

export function exportVaultSnapshot(): VaultSnapshot {
  return buildCurrentSnapshot();
}

export function exportVaultBackupCode(): string {
  return encodeBackupCode(buildCurrentSnapshot());
}

export async function importVaultBackup(
  rawInput: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<
  | {
      ok: true;
      snapshot: VaultSnapshot;
      importedPuzzles: number;
      importedCategories: number;
    }
  | { ok: false; error: string }
> {
  const parsed = parsePortableBackup(rawInput);
  if (!parsed) {
    return {
      ok: false,
      error: 'Invalid backup file or code. Please use a Crossly .json file or CROSSLY1 backup code.',
    };
  }

  if (!hydrationCompleted) {
    preHydrationMutation = true;
  }

  const current = buildCurrentSnapshot();
  const isFreshVault =
    current.revision === 0 &&
    Object.keys(current.progress).length === 0 &&
    current.lastPlayed === null;
  const nextProgress =
    mode === 'merge' ? mergeProgressMaps(current.progress, parsed.progress) : parsed.progress;

  const importedEntries = Object.keys(parsed.progress);
  const importedCategories = new Set(importedEntries.map((k) => k.split(':')[0])).size;

  const nextSnapshot: VaultSnapshot = {
    schemaVersion: 1,
    app: 'crossly',
    revision: Math.max(current.revision, parsed.revision) + 1,
    updatedAt: Date.now(),
    progress: nextProgress,
    settings: mode === 'replace' || isFreshVault ? parsed.settings : current.settings,
    lastPlayed: parsed.lastPlayed ?? current.lastPlayed,
    floatingLayout:
      mode === 'replace' || isFreshVault
        ? parsed.floatingLayout
        : current.floatingLayout ?? DEFAULT_FLOATING_LAYOUT,
  };

  applySnapshotToLocalStorage(nextSnapshot);
  await enqueueDurableSync(nextSnapshot);
  return {
    ok: true,
    snapshot: nextSnapshot,
    importedPuzzles: importedEntries.length,
    importedCategories,
  };
}

export async function requestVaultPersistence(): Promise<boolean | null> {
  return await requestPersistentStorage();
}

export async function getVaultHealthStatus(): Promise<VaultHealthStatus> {
  const persisted = await isStoragePersisted();
  const snap = buildCurrentSnapshot();
  return {
    persisted,
    engines: { ...lastEngineStatus },
    revision: snap.revision,
    updatedAt: snap.updatedAt,
  };
}
