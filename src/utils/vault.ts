import { AppSettings, LastPlayedRef, PuzzleProgress } from '../types/crossword';

export interface FloatingOffset {
  x: number;
  y: number;
}

export interface SavedKeyboardLayout {
  isFloating: boolean;
  collapsed: boolean;
  offset: FloatingOffset;
}

export interface FloatingLayoutStore {
  keyboard: SavedKeyboardLayout;
  navOffset: FloatingOffset;
}

export interface VaultSnapshot {
  schemaVersion: 1;
  app: 'crossly';
  revision: number;
  updatedAt: number;
  progress: Record<string, PuzzleProgress>;
  settings: AppSettings;
  lastPlayed: LastPlayedRef | null;
  floatingLayout: FloatingLayoutStore;
}

export interface VaultHealthStatus {
  persisted: boolean | null;
  engines: {
    localStorage: boolean;
    indexedDB: boolean;
    opfs: boolean;
    cacheStorage: boolean;
  };
  revision: number;
  updatedAt: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  keyboardMode: 'builtin',
  soundEnabled: true,
  zoom: 1,
};

export const DEFAULT_FLOATING_LAYOUT: FloatingLayoutStore = {
  keyboard: {
    isFloating: true,
    collapsed: false,
    offset: { x: 0, y: 0 },
  },
  navOffset: { x: 0, y: 0 },
};

const IDB_NAME = 'crossly_permanent_vault_v1';
const IDB_STORE = 'vault';
const IDB_KEY = 'primary';

const OPFS_FILENAME = 'crossly-vault-v1.json';
const CACHE_NAME = 'crossly-user-data-v1';
const CACHE_URL = '/__crossly_vault_snapshot_v1__.json';

export function sanitizeOffset(raw: unknown): FloatingOffset {
  if (!raw || typeof raw !== 'object') return { x: 0, y: 0 };
  const candidate = raw as { x?: unknown; y?: unknown };
  const x = typeof candidate.x === 'number' && Number.isFinite(candidate.x) ? candidate.x : 0;
  const y = typeof candidate.y === 'number' && Number.isFinite(candidate.y) ? candidate.y : 0;
  return { x, y };
}

export function sanitizeFloatingLayout(raw: unknown): FloatingLayoutStore {
  if (!raw || typeof raw !== 'object') {
    return {
      keyboard: { ...DEFAULT_FLOATING_LAYOUT.keyboard, offset: { x: 0, y: 0 } },
      navOffset: { x: 0, y: 0 },
    };
  }
  const obj = raw as Partial<FloatingLayoutStore>;
  const kb = obj.keyboard;
  return {
    keyboard: {
      isFloating:
        typeof kb?.isFloating === 'boolean'
          ? kb.isFloating
          : DEFAULT_FLOATING_LAYOUT.keyboard.isFloating,
      collapsed:
        typeof kb?.collapsed === 'boolean'
          ? kb.collapsed
          : DEFAULT_FLOATING_LAYOUT.keyboard.collapsed,
      offset: sanitizeOffset(kb?.offset),
    },
    navOffset: sanitizeOffset(obj.navOffset),
  };
}

export function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const s = raw as Partial<AppSettings>;
  const theme =
    s.theme === 'paper' || s.theme === 'sepia' || s.theme === 'slate' || s.theme === 'obsidian'
      ? s.theme
      : DEFAULT_SETTINGS.theme;
  const keyboardMode =
    s.keyboardMode === 'builtin' || s.keyboardMode === 'system'
      ? s.keyboardMode
      : DEFAULT_SETTINGS.keyboardMode;
  const soundEnabled =
    typeof s.soundEnabled === 'boolean' ? s.soundEnabled : DEFAULT_SETTINGS.soundEnabled;
  const zoom =
    typeof s.zoom === 'number' && Number.isFinite(s.zoom) && s.zoom >= 0.5 && s.zoom <= 2.5
      ? s.zoom
      : DEFAULT_SETTINGS.zoom;
  return { theme, keyboardMode, soundEnabled, zoom };
}

export function sanitizeLastPlayed(raw: unknown): LastPlayedRef | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { categoryId?: unknown; puzzleNumber?: unknown };
  if (
    typeof candidate.categoryId === 'string' &&
    candidate.categoryId.length > 0 &&
    typeof candidate.puzzleNumber === 'number' &&
    Number.isInteger(candidate.puzzleNumber) &&
    candidate.puzzleNumber >= 1
  ) {
    return { categoryId: candidate.categoryId, puzzleNumber: candidate.puzzleNumber };
  }
  return null;
}

export function sanitizeProgressMap(raw: unknown): Record<string, PuzzleProgress> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, PuzzleProgress> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!key.includes(':') || !val || typeof val !== 'object') continue;
    const item = val as Partial<PuzzleProgress>;
    const cells: Record<string, string> = {};
    if (item.cells && typeof item.cells === 'object' && !Array.isArray(item.cells)) {
      for (const [ck, cv] of Object.entries(item.cells)) {
        if (typeof cv === 'string' && cv.length > 0) {
          cells[ck] = cv.slice(0, 1).toUpperCase();
        }
      }
    }
    const revealedCells: Record<string, boolean> = {};
    if (
      item.revealedCells &&
      typeof item.revealedCells === 'object' &&
      !Array.isArray(item.revealedCells)
    ) {
      for (const [rk, rv] of Object.entries(item.revealedCells)) {
        if (rv === true) revealedCells[rk] = true;
      }
    }
    const completed = Boolean(item.completed);
    const elapsedSeconds =
      typeof item.elapsedSeconds === 'number' &&
      Number.isFinite(item.elapsedSeconds) &&
      item.elapsedSeconds >= 0
        ? Math.floor(item.elapsedSeconds)
        : 0;
    const hintsUsed =
      typeof item.hintsUsed === 'number' && Number.isFinite(item.hintsUsed) && item.hintsUsed >= 0
        ? Math.floor(item.hintsUsed)
        : 0;
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0;
    const completedAt =
      typeof item.completedAt === 'number' && Number.isFinite(item.completedAt)
        ? item.completedAt
        : undefined;

    result[key] = {
      cells,
      ...(Object.keys(revealedCells).length > 0 ? { revealedCells } : {}),
      completed,
      ...(completedAt !== undefined ? { completedAt } : {}),
      elapsedSeconds,
      hintsUsed,
      updatedAt,
    };
  }
  return result;
}

export function parseVaultSnapshot(raw: unknown): VaultSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const progress = sanitizeProgressMap(obj.progress);
  const revision =
    typeof obj.revision === 'number' && Number.isFinite(obj.revision) && obj.revision >= 0
      ? Math.floor(obj.revision)
      : Object.keys(progress).length > 0
      ? 1
      : 0;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt >= 0
      ? obj.updatedAt
      : 0;

  return {
    schemaVersion: 1,
    app: 'crossly',
    revision,
    updatedAt,
    progress,
    settings: sanitizeSettings(obj.settings),
    lastPlayed: sanitizeLastPlayed(obj.lastPlayed),
    floatingLayout: sanitizeFloatingLayout(obj.floatingLayout),
  };
}

export function mergeProgressMaps(
  base: Record<string, PuzzleProgress>,
  incoming: Record<string, PuzzleProgress>
): Record<string, PuzzleProgress> {
  const merged: Record<string, PuzzleProgress> = { ...base };
  for (const [key, inc] of Object.entries(incoming)) {
    const cur = merged[key];
    if (!cur) {
      merged[key] = inc;
      continue;
    }
    if (inc.completed && !cur.completed) {
      merged[key] = inc;
      continue;
    }
    if (cur.completed && !inc.completed) {
      continue;
    }
    const curCount = Object.keys(cur.cells).length;
    const incCount = Object.keys(inc.cells).length;
    if (incCount > curCount || (incCount === curCount && inc.updatedAt > cur.updatedAt)) {
      merged[key] = inc;
    }
  }
  return merged;
}

export function pickAuthoritativeSnapshot(candidates: (VaultSnapshot | null)[]): VaultSnapshot | null {
  let best: VaultSnapshot | null = null;
  for (const cand of candidates) {
    if (!cand) continue;
    const hasContent =
      cand.revision > 0 || Object.keys(cand.progress).length > 0 || cand.lastPlayed !== null;
    if (!hasContent) continue;
    if (!best) {
      best = cand;
      continue;
    }
    if (cand.revision !== best.revision) {
      if (cand.revision > best.revision) best = cand;
      continue;
    }
    if (cand.updatedAt !== best.updatedAt) {
      if (cand.updatedAt > best.updatedAt) best = cand;
      continue;
    }
    if (Object.keys(cand.progress).length > Object.keys(best.progress).length) {
      best = cand;
    }
  }
  return best;
}

// ---------- Engine 1: IndexedDB ----------
function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readFromIndexedDB(): Promise<VaultSnapshot | null> {
  const db = await openVaultDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(IDB_KEY);
      getReq.onsuccess = () => {
        resolve(parseVaultSnapshot(getReq.result));
      };
      getReq.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
      tx.onabort = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function writeToIndexedDB(snapshot: VaultSnapshot): Promise<boolean> {
  const db = await openVaultDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(snapshot, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

// ---------- Engine 2: Origin Private File System (OPFS) ----------
export async function readFromOPFS(): Promise<VaultSnapshot | null> {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.getDirectory !== 'function'
    ) {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_FILENAME);
    const file = await handle.getFile();
    const text = await file.text();
    if (!text) return null;
    return parseVaultSnapshot(JSON.parse(text));
  } catch {
    return null;
  }
}

export async function writeToOPFS(snapshot: VaultSnapshot): Promise<boolean> {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.getDirectory !== 'function'
    ) {
      return false;
    }
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_FILENAME, { create: true });
    if (typeof handle.createWritable !== 'function') {
      return false;
    }
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(snapshot));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

// ---------- Engine 3: Dedicated CacheStorage Vault ----------
export async function readFromCacheStorage(): Promise<VaultSnapshot | null> {
  try {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(CACHE_URL);
    if (!res) return null;
    const json = await res.json();
    return parseVaultSnapshot(json);
  } catch {
    return null;
  }
}

export async function writeToCacheStorage(snapshot: VaultSnapshot): Promise<boolean> {
  try {
    if (typeof caches === 'undefined') return false;
    const cache = await caches.open(CACHE_NAME);
    const response = new Response(JSON.stringify(snapshot), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
    await cache.put(CACHE_URL, response);
    return true;
  } catch {
    return false;
  }
}

// ---------- Persistent Storage API ----------
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage) return null;
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
    return null;
  } catch {
    return null;
  }
}

export async function isStoragePersisted(): Promise<boolean | null> {
  try {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.persisted !== 'function'
    ) {
      return null;
    }
    return await navigator.storage.persisted();
  } catch {
    return null;
  }
}

// ---------- Portable Backup Encoding (File JSON & Copyable Code) ----------
const BACKUP_CODE_PREFIX = 'CROSSLY1:';

export function encodeBackupCode(snapshot: VaultSnapshot): string {
  const json = JSON.stringify(snapshot);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return BACKUP_CODE_PREFIX + btoa(binary);
}

export function parsePortableBackup(input: string): VaultSnapshot | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    let jsonText = trimmed;
    if (trimmed.startsWith(BACKUP_CODE_PREFIX)) {
      const b64 = trimmed.slice(BACKUP_CODE_PREFIX.length).trim();
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      jsonText = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonText) as unknown;
    return parseVaultSnapshot(parsed);
  } catch {
    return null;
  }
}
