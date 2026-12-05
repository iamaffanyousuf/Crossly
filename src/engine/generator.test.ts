import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES, getCategoryWords } from '../data';
import { generatePuzzle } from './generator';

test('All 51 categories generate 50+ unique, non-repetitive intersecting crosswords with max 2 uses per word', () => {
  assert.equal(CATEGORIES.length, 51);

  let totalPuzzles = 0;
  let minWords = Infinity;
  let globalWorstPairOverlap = 0;
  let globalWorstAdjacentOverlap = 0;
  let globalMaxWordRepeat = 0;
  const clueDraftPattern = /(?:\bwait\b(?!er|ress)|already\s+exists|exists!|no—|\boops\b)/i;
  const clueCapsDraftPattern = /\b(?:use|try)\s+[A-Z]{2,}\b/;

  for (const cat of CATEGORIES) {
    const bank = getCategoryWords(cat.id);
    const minExpected =
      cat.id === 'general-easy'
        ? 265
        : cat.id === 'general-normal'
          ? 295
          : cat.id === 'general-hard'
            ? 340
            : 250;
    assert.ok(
      bank.length >= minExpected,
      `${cat.id} bank only has ${bank.length} unique clean words (expected >= ${minExpected})`
    );
    for (const entry of bank) {
      assert.ok(entry.clue.trim().length > 0, `Empty clue for ${cat.id}:${entry.word}`);
      assert.ok(
        !clueDraftPattern.test(entry.clue) && !clueCapsDraftPattern.test(entry.clue),
        `Draft note found in clue for ${cat.id}:${entry.word} -> ${entry.clue}`
      );
    }

    assert.ok(cat.puzzleCount >= 50, `${cat.id} should have at least 50 puzzles`);
    const fullSignatures = new Set<string>();
    const puzzleWordSets: Set<string>[] = [];
    const wordUsage = new Map<string, number>();

    for (let n = 1; n <= cat.puzzleCount; n++) {
      const puzzle = generatePuzzle(cat.id, n);
      totalPuzzles++;
      minWords = Math.min(minWords, puzzle.wordCount);

      assert.ok(puzzle.wordCount >= 6, `${cat.id} #${n} only placed ${puzzle.wordCount} words`);
      assert.ok(puzzle.acrossClues.length >= 2, `${cat.id} #${n} needs >=2 across clues`);
      assert.ok(puzzle.downClues.length >= 2, `${cat.id} #${n} needs >=2 down clues`);

      // Verify every clue matches the grid letters
      for (const clue of puzzle.acrossClues) {
        for (let i = 0; i < clue.length; i++) {
          assert.equal(
            puzzle.grid[clue.row][clue.col + i].solution,
            clue.word[i],
            `Across mismatch in ${cat.id}#${n}`
          );
        }
      }
      for (const clue of puzzle.downClues) {
        for (let i = 0; i < clue.length; i++) {
          assert.equal(
            puzzle.grid[clue.row + i][clue.col].solution,
            clue.word[i],
            `Down mismatch in ${cat.id}#${n}`
          );
        }
      }

      assert.ok(
        Object.keys(puzzle.prefilled).length >= 3,
        `${cat.id} #${n} should have at least 3 starter letters`
      );
      for (const clue of [...puzzle.acrossClues, ...puzzle.downClues]) {
        let preCount = 0;
        for (let i = 0; i < clue.length; i++) {
          const rr = clue.direction === 'down' ? clue.row + i : clue.row;
          const cc = clue.direction === 'across' ? clue.col + i : clue.col;
          const p = puzzle.prefilled[`${rr},${cc}`];
          if (p) {
            assert.equal(p, clue.word[i]);
            preCount++;
          }
        }
        assert.ok(preCount < clue.length, `${cat.id} #${n} fully prefilled ${clue.word}`);
      }

      const words = [...puzzle.acrossClues, ...puzzle.downClues].map((c) => c.word);
      const fullSig = [...words].sort().join(',');
      fullSignatures.add(fullSig);

      const curSet = new Set(words);
      for (const w of curSet) {
        const nextCount = (wordUsage.get(w) ?? 0) + 1;
        wordUsage.set(w, nextCount);
        if (nextCount > globalMaxWordRepeat) globalMaxWordRepeat = nextCount;
        assert.ok(
          nextCount <= 2,
          `Word "${w}" in ${cat.id} repeated ${nextCount} times (max allowed is 2)`
        );
      }

      for (let prevIdx = 0; prevIdx < puzzleWordSets.length; prevIdx++) {
        const prevSet = puzzleWordSets[prevIdx];
        let shared = 0;
        for (const w of curSet) {
          if (prevSet.has(w)) shared++;
        }
        if (shared > globalWorstPairOverlap) globalWorstPairOverlap = shared;
        if (prevIdx === puzzleWordSets.length - 1 && shared > globalWorstAdjacentOverlap) {
          globalWorstAdjacentOverlap = shared;
        }
      }
      puzzleWordSets.push(curSet);
    }

    assert.equal(
      fullSignatures.size,
      cat.puzzleCount,
      `${cat.id} had duplicate word-sets: ${fullSignatures.size}/${cat.puzzleCount}`
    );
  }

  assert.equal(totalPuzzles, 2565);
  assert.ok(minWords >= 6);
  assert.ok(globalMaxWordRepeat <= 2, `Max word repeat across levels was ${globalMaxWordRepeat}`);
  assert.ok(
    globalWorstPairOverlap <= 5,
    `Pairwise overlap too high across a category: ${globalWorstPairOverlap}`
  );
  assert.ok(
    globalWorstAdjacentOverlap <= 3,
    `Adjacent puzzle overlap too high: ${globalWorstAdjacentOverlap}`
  );
});

test('Religion category excludes Jewish and Hinduism terms', () => {
  const words = getCategoryWords('religion');
  const banned = [
    'JEW', 'JEWISH', 'JUDAISM', 'TORAH', 'RABBI', 'SYNAGOGUE', 'KOSHER', 'SHABBAT',
    'HANUKKAH', 'PASSOVER', 'MENORAH', 'TALMUD', 'HEBREW',
    'HINDU', 'HINDUISM', 'VEDA', 'DIWALI', 'BRAHMA', 'VISHNU', 'SHIVA', 'MANDIR',
    'PUJA', 'GITA', 'ASHRAM', 'MANTRA', 'SANSKRIT', 'YOGA',
  ];
  for (const entry of words) {
    const upperText = `${entry.word} ${entry.clue}`.toUpperCase();
    for (const term of banned) {
      assert.ok(
        !new RegExp(`\\b${term}\\b`).test(upperText),
        `Found excluded term "${term}" in religion entry ${entry.word}`
      );
    }
  }
});
