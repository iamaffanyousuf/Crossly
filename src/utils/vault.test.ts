import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FLOATING_LAYOUT,
  DEFAULT_SETTINGS,
  VaultSnapshot,
  encodeBackupCode,
  mergeProgressMaps,
  parsePortableBackup,
  pickAuthoritativeSnapshot,
} from './vault';

test('pickAuthoritativeSnapshot prefers higher revision even after intentional reset', () => {
  const older: VaultSnapshot = {
    schemaVersion: 1,
    app: 'crossly',
    revision: 10,
    updatedAt: 1000,
    progress: {
      'science:1': {
        cells: { '0,0': 'A' },
        completed: true,
        completedAt: 900,
        elapsedSeconds: 40,
        hintsUsed: 0,
        updatedAt: 900,
      },
    },
    settings: DEFAULT_SETTINGS,
    lastPlayed: { categoryId: 'science', puzzleNumber: 1 },
    floatingLayout: DEFAULT_FLOATING_LAYOUT,
  };

  const resetNewer: VaultSnapshot = {
    ...older,
    revision: 11,
    updatedAt: 2000,
    progress: {},
    lastPlayed: null,
  };

  const wipedEmpty: VaultSnapshot = {
    ...older,
    revision: 0,
    updatedAt: 0,
    progress: {},
    lastPlayed: null,
  };

  // When localStorage was wiped on update, older IDB copy beats wiped localStorage
  assert.equal(pickAuthoritativeSnapshot([wipedEmpty, older])?.revision, 10);
  // When user intentionally reset, newer empty revision beats stale copy
  assert.equal(pickAuthoritativeSnapshot([older, resetNewer])?.revision, 11);
  assert.deepEqual(pickAuthoritativeSnapshot([older, resetNewer])?.progress, {});
});

test('encodeBackupCode and parsePortableBackup round-trip full vault snapshot', () => {
  const snap: VaultSnapshot = {
    schemaVersion: 1,
    app: 'crossly',
    revision: 7,
    updatedAt: 123456789,
    progress: {
      'movies:3': {
        cells: { '1,2': 'M', '1,3': 'A' },
        completed: false,
        elapsedSeconds: 85,
        hintsUsed: 1,
        updatedAt: 123456700,
      },
    },
    settings: { ...DEFAULT_SETTINGS, theme: 'obsidian' },
    lastPlayed: { categoryId: 'movies', puzzleNumber: 3 },
    floatingLayout: {
      keyboard: { isFloating: true, collapsed: false, offset: { x: 24, y: -60 } },
      navOffset: { x: -18, y: -120 },
    },
  };

  const code = encodeBackupCode(snap);
  assert.ok(code.startsWith('CROSSLY1:'));

  const decodedFromCode = parsePortableBackup(code);
  assert.deepEqual(decodedFromCode, snap);

  const decodedFromJson = parsePortableBackup(JSON.stringify(snap));
  assert.deepEqual(decodedFromJson, snap);
});

test('mergeProgressMaps preserves completed puzzles and richer active progress', () => {
  const current = {
    'science:1': {
      cells: { '0,0': 'A' },
      completed: true,
      elapsedSeconds: 50,
      hintsUsed: 0,
      updatedAt: 100,
    },
    'science:2': {
      cells: { '0,0': 'B' },
      completed: false,
      elapsedSeconds: 10,
      hintsUsed: 0,
      updatedAt: 100,
    },
  };
  const imported = {
    'science:1': {
      cells: {},
      completed: false,
      elapsedSeconds: 5,
      hintsUsed: 0,
      updatedAt: 200,
    },
    'science:2': {
      cells: { '0,0': 'B', '0,1': 'C', '0,2': 'D' },
      completed: false,
      elapsedSeconds: 30,
      hintsUsed: 0,
      updatedAt: 200,
    },
    'science:3': {
      cells: { '1,1': 'X' },
      completed: true,
      elapsedSeconds: 70,
      hintsUsed: 1,
      updatedAt: 200,
    },
  };

  const merged = mergeProgressMaps(current, imported);
  assert.equal(merged['science:1'].completed, true);
  assert.equal(Object.keys(merged['science:2'].cells).length, 3);
  assert.equal(merged['science:3'].completed, true);
});

test('parsePortableBackup loads previous-version backup codes with missing fields, line wraps, quotes, and URL-safe base64', () => {
  // Older backup before floatingLayout and zoom existed, containing only older categories
  const legacyPayload = {
    schemaVersion: 1,
    app: 'crossly',
    revision: 4,
    updatedAt: 1700000000000,
    progress: {
      'movies:1': {
        cells: { '0,0': 's', '0,1': 't' },
        completed: true,
        elapsedSeconds: 42,
        hintsUsed: 0,
        updatedAt: 1700000000000,
      },
      'general-easy:2': {
        cells: { '1,0': 'A' },
        completed: false,
        elapsedSeconds: 15,
        hintsUsed: 1,
        updatedAt: 1700000000000,
      },
    },
    settings: {
      theme: 'sepia',
      keyboardMode: 'builtin',
      soundEnabled: false,
    },
    lastPlayed: { categoryId: 'movies', puzzleNumber: 1 },
  };

  const b64 = Buffer.from(JSON.stringify(legacyPayload), 'utf8').toString('base64');
  // Simulate mobile copy-paste: lowercase prefix, label text, quotes, newlines, zero-width space, missing '=' padding, URL-safe chars
  const mangledCode = `"Crossly Backup: crossly1:${b64
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/(.{16})/g, '$1\n\u200B ')}"`;

  const restored = parsePortableBackup(mangledCode);
  assert.ok(restored !== null);
  assert.equal(restored.progress['movies:1']?.completed, true);
  assert.equal(restored.progress['movies:1']?.cells['0,0'], 'S');
  assert.equal(restored.progress['general-easy:2']?.elapsedSeconds, 15);
  assert.equal(restored.settings.theme, 'sepia');
  assert.equal(restored.settings.zoom, DEFAULT_SETTINGS.zoom);
  assert.deepEqual(restored.floatingLayout, DEFAULT_FLOATING_LAYOUT);

  // Also supports flat progress map and rejects unrelated JSON
  const flat = parsePortableBackup(JSON.stringify(legacyPayload.progress));
  assert.ok(flat !== null);
  assert.equal(flat.progress['movies:1']?.completed, true);
  assert.equal(parsePortableBackup('{"hello":"world"}'), null);
  assert.equal(parsePortableBackup('not a backup code'), null);
});

test('merging a previous-version backup leaves new categories as untouched/new while restoring included categories', () => {
  const freshOrPartialCurrent = {
    'rubik-cube:1': {
      cells: { '0,0': 'C' },
      completed: false,
      elapsedSeconds: 12,
      hintsUsed: 0,
      updatedAt: 500,
    },
  };
  const previousVersionBackup = {
    'movies:1': {
      cells: { '0,0': 'M' },
      completed: true,
      elapsedSeconds: 30,
      hintsUsed: 0,
      updatedAt: 100,
    },
    'islamic:2': {
      cells: { '2,1': 'Q' },
      completed: true,
      elapsedSeconds: 60,
      hintsUsed: 0,
      updatedAt: 100,
    },
  };

  const merged = mergeProgressMaps(freshOrPartialCurrent, previousVersionBackup);
  assert.equal(merged['movies:1']?.completed, true);
  assert.equal(merged['islamic:2']?.completed, true);
  assert.equal(merged['rubik-cube:1']?.cells['0,0'], 'C');
  // Unplayed new categories (like gta-5, memes-trends, babycare) remain absent (status = New)
  assert.equal(merged['gta-5:1'], undefined);
  assert.equal(merged['memes-trends:1'], undefined);
  assert.equal(merged['babycare:1'], undefined);
});
