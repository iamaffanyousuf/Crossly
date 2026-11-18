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
