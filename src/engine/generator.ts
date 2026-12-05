import { getCategoryMeta, getCategoryWords } from '../data';
import {
  CrosswordPuzzle,
  Direction,
  GridCell,
  PlacedClue,
  WordEntry,
} from '../types/crossword';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface Placement {
  entry: WordEntry;
  row: number;
  col: number;
  dir: Direction;
}

interface BoardState {
  size: number;
  letters: (string | null)[][];
  acrossUsed: boolean[][];
  downUsed: boolean[][];
  placements: Placement[];
  intersections: number;
  minR: number;
  maxR: number;
  minC: number;
  maxC: number;
}

function createEmptyBoard(size: number): BoardState {
  return {
    size,
    letters: Array.from({ length: size }, () => Array(size).fill(null)),
    acrossUsed: Array.from({ length: size }, () => Array(size).fill(false)),
    downUsed: Array.from({ length: size }, () => Array(size).fill(false)),
    placements: [],
    intersections: 0,
    minR: size,
    maxR: -1,
    minC: size,
    maxC: -1,
  };
}

function canPlaceWord(
  board: BoardState,
  word: string,
  row: number,
  col: number,
  dir: Direction,
  maxDim: number,
  requireIntersection: boolean
): { ok: boolean; intersections: number; spreadPenalty: number } {
  const len = word.length;
  const dr = dir === 'down' ? 1 : 0;
  const dc = dir === 'across' ? 1 : 0;
  const endR = row + dr * (len - 1);
  const endC = col + dc * (len - 1);

  if (row < 0 || col < 0 || endR >= board.size || endC >= board.size) {
    return { ok: false, intersections: 0, spreadPenalty: 0 };
  }

  const newMinR = Math.min(board.minR, row);
  const newMaxR = Math.max(board.maxR, endR);
  const newMinC = Math.min(board.minC, col);
  const newMaxC = Math.max(board.maxC, endC);
  if (board.placements.length > 0) {
    if (newMaxR - newMinR + 1 > maxDim || newMaxC - newMinC + 1 > maxDim) {
      return { ok: false, intersections: 0, spreadPenalty: 0 };
    }
  }

  // Cap before start and after end must be empty
  const beforeR = row - dr;
  const beforeC = col - dc;
  if (beforeR >= 0 && beforeC >= 0 && board.letters[beforeR][beforeC] !== null) {
    return { ok: false, intersections: 0, spreadPenalty: 0 };
  }
  const afterR = endR + dr;
  const afterC = endC + dc;
  if (afterR < board.size && afterC < board.size && board.letters[afterR][afterC] !== null) {
    return { ok: false, intersections: 0, spreadPenalty: 0 };
  }

  let intersections = 0;

  for (let i = 0; i < len; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    const ch = word[i];
    const existing = board.letters[r][c];

    if (existing !== null) {
      if (existing !== ch) {
        return { ok: false, intersections: 0, spreadPenalty: 0 };
      }
      if (dir === 'across' && board.acrossUsed[r][c]) {
        return { ok: false, intersections: 0, spreadPenalty: 0 };
      }
      if (dir === 'down' && board.downUsed[r][c]) {
        return { ok: false, intersections: 0, spreadPenalty: 0 };
      }
      intersections++;
    } else {
      // Check perpendicular neighbors so we don't create accidental adjacent words
      if (dir === 'across') {
        if (r - 1 >= 0 && board.letters[r - 1][c] !== null) {
          return { ok: false, intersections: 0, spreadPenalty: 0 };
        }
        if (r + 1 < board.size && board.letters[r + 1][c] !== null) {
          return { ok: false, intersections: 0, spreadPenalty: 0 };
        }
      } else {
        if (c - 1 >= 0 && board.letters[r][c - 1] !== null) {
          return { ok: false, intersections: 0, spreadPenalty: 0 };
        }
        if (c + 1 < board.size && board.letters[r][c + 1] !== null) {
          return { ok: false, intersections: 0, spreadPenalty: 0 };
        }
      }
    }
  }

  if (requireIntersection && intersections === 0) {
    return { ok: false, intersections: 0, spreadPenalty: 0 };
  }

  const area =
    board.placements.length === 0
      ? len
      : (newMaxR - newMinR + 1) * (newMaxC - newMinC + 1);

  return { ok: true, intersections, spreadPenalty: area };
}

function applyPlacement(
  board: BoardState,
  entry: WordEntry,
  row: number,
  col: number,
  dir: Direction
) {
  const dr = dir === 'down' ? 1 : 0;
  const dc = dir === 'across' ? 1 : 0;
  for (let i = 0; i < entry.word.length; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    if (board.letters[r][c] !== null) {
      board.intersections++;
    }
    board.letters[r][c] = entry.word[i];
    if (dir === 'across') {
      board.acrossUsed[r][c] = true;
    } else {
      board.downUsed[r][c] = true;
    }
    if (r < board.minR) board.minR = r;
    if (r > board.maxR) board.maxR = r;
    if (c < board.minC) board.minC = c;
    if (c > board.maxC) board.maxC = c;
  }
  board.placements.push({ entry, row, col, dir });
}

const MAX_WORD_USAGE = 2;

function orderWordsByUsage(
  words: WordEntry[],
  usageCount: Map<string, number>,
  lastUsedPuzzle: Map<string, number>,
  currentPuzzle: number,
  rng: () => number
): WordEntry[] {
  // Group strictly by usage count first, and for usage === 1 sort older-used words earlier
  const fresh: WordEntry[] = [];
  const reusedDistant: WordEntry[] = [];
  const reusedRecent: WordEntry[] = [];
  const overCap: WordEntry[] = [];

  for (const w of words) {
    const count = usageCount.get(w.word) ?? 0;
    if (count === 0) {
      fresh.push(w);
    } else if (count < MAX_WORD_USAGE) {
      const lastP = lastUsedPuzzle.get(w.word) ?? -999;
      if (currentPuzzle - lastP >= 10) {
        reusedDistant.push(w);
      } else {
        reusedRecent.push(w);
      }
    } else {
      overCap.push(w);
    }
  }

  // Sort distant reused words roughly oldest-unseen first with puzzle-bucket jitter so
  // words from the same earlier puzzle do not re-cluster together on their second appearance.
  const jitterScore = new Map<string, number>();
  for (const item of reusedDistant) {
    const staleness = currentPuzzle - (lastUsedPuzzle.get(item.word) ?? -999);
    jitterScore.set(item.word, staleness + rng() * 14);
  }
  const scoredDistant = shuffleWithRng(reusedDistant, rng).sort((a, b) => {
    return (jitterScore.get(b.word) ?? 0) - (jitterScore.get(a.word) ?? 0);
  });

  const eligible = [
    ...shuffleWithRng(fresh, rng),
    ...scoredDistant,
    ...shuffleWithRng(reusedRecent, rng),
  ];

  // Never include words at or above MAX_WORD_USAGE unless bank is nearly exhausted
  if (eligible.length >= 24) {
    return eligible;
  }
  return [...eligible, ...shuffleWithRng(overCap, rng)];
}

function buildCandidateBoard(
  words: WordEntry[],
  usageCount: Map<string, number>,
  lastUsedPuzzle: Map<string, number>,
  usedAnchors: Set<string>,
  currentPuzzle: number,
  seedStr: string,
  targetWords: number,
  maxDim: number,
  startDir: Direction
): BoardState {
  const rng = mulberry32(hashString(seedStr));
  const BOARD_SIZE = 25;
  const board = createEmptyBoard(BOARD_SIZE);

  // Order words from unused -> long-unseen once-used -> recent once-used (excluding >=2 used)
  const ordered = orderWordsByUsage(words, usageCount, lastUsedPuzzle, currentPuzzle, rng);

  // Choose an unused anchor word preferentially from least-used medium-length words
  const freshAnchors = ordered.filter(
    (w) => !usedAnchors.has(w.word) && w.word.length >= 5 && w.word.length <= 9
  );
  const fallbackFreshAnchors = ordered.filter(
    (w) => !usedAnchors.has(w.word) && w.word.length >= 4 && w.word.length <= 11
  );
  const mediumAnchors = ordered.filter((w) => w.word.length >= 5 && w.word.length <= 9);
  const anchor =
    freshAnchors[0] ??
    fallbackFreshAnchors[0] ??
    ordered.find((w) => !usedAnchors.has(w.word)) ??
    mediumAnchors[0] ??
    ordered[0];

  if (!anchor) return board;

  const centerR =
    Math.floor(BOARD_SIZE / 2) - (startDir === 'down' ? Math.floor(anchor.word.length / 2) : 0);
  const centerC =
    Math.floor(BOARD_SIZE / 2) - (startDir === 'across' ? Math.floor(anchor.word.length / 2) : 0);
  applyPlacement(board, anchor, centerR, centerC, startDir);

  // Limit initial candidate pool to least-used entries for speed and strong anti-repetition,
  // pulling from reserve if needed to hit targetWords.
  const remainingAll = ordered.filter((w) => w.word !== anchor.word);
  let remaining = remainingAll.slice(0, 95);
  const reserve = remainingAll.slice(95);

  for (let pass = 0; pass < 4 && board.placements.length < targetWords; pass++) {
    if (pass >= 1 && board.placements.length < targetWords && reserve.length > 0) {
      remaining.push(...reserve.splice(0, 50));
    }

    const nextRemaining: WordEntry[] = [];

    for (const candidate of remaining) {
      if (board.placements.length >= targetWords) {
        nextRemaining.push(candidate);
        continue;
      }

      let bestMove: { row: number; col: number; dir: Direction; score: number } | null = null;
      const acrossCount = board.placements.filter((p) => p.dir === 'across').length;
      const downCount = board.placements.length - acrossCount;
      const usagePenalty = (usageCount.get(candidate.word) ?? 0) * 14;

      for (let wi = 0; wi < candidate.word.length; wi++) {
        const targetChar = candidate.word[wi];
        for (let r = board.minR; r <= board.maxR; r++) {
          for (let c = board.minC; c <= board.maxC; c++) {
            if (board.letters[r][c] !== targetChar) continue;

            for (const dir of ['across', 'down'] as Direction[]) {
              const startR = dir === 'down' ? r - wi : r;
              const startC = dir === 'across' ? c - wi : c;
              const check = canPlaceWord(board, candidate.word, startR, startC, dir, maxDim, true);
              if (!check.ok) continue;

              const dirBalanceBonus =
                (dir === 'across' && acrossCount < downCount) ||
                (dir === 'down' && downCount < acrossCount)
                  ? 18
                  : 0;
              const score =
                check.intersections * 45 +
                dirBalanceBonus -
                check.spreadPenalty * 0.45 -
                usagePenalty +
                rng() * 6;

              if (!bestMove || score > bestMove.score) {
                bestMove = { row: startR, col: startC, dir, score };
              }
            }
          }
        }
      }

      if (bestMove) {
        applyPlacement(board, candidate, bestMove.row, bestMove.col, bestMove.dir);
      } else {
        nextRemaining.push(candidate);
      }
    }

    remaining = nextRemaining;
  }

  return board;
}

interface CategoryScheduleState {
  nextPuzzle: number;
  usageCount: Map<string, number>;
  lastUsedPuzzle: Map<string, number>;
  usedAnchors: Set<string>;
  usedWordSets: Set<string>[];
  usedSignatures: Set<string>;
}

const puzzleCache = new Map<string, CrosswordPuzzle>();
const categoryStates = new Map<string, CategoryScheduleState>();

function buildPuzzleFromBoard(
  categoryId: string,
  puzzleNumber: number,
  board: BoardState,
  difficulty?: 'easy' | 'normal' | 'hard'
): CrosswordPuzzle {
  const rows = Math.max(1, board.maxR - board.minR + 1);
  const cols = Math.max(1, board.maxC - board.minC + 1);

  const grid: GridCell[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      row: r,
      col: c,
      solution: board.letters[r + board.minR][c + board.minC],
    }))
  );

  const acrossMap = new Map<string, Placement>();
  const downMap = new Map<string, Placement>();

  for (const p of board.placements) {
    const tr = p.row - board.minR;
    const tc = p.col - board.minC;
    const key = `${tr},${tc}`;
    if (p.dir === 'across') {
      acrossMap.set(key, { ...p, row: tr, col: tc });
    } else {
      downMap.set(key, { ...p, row: tr, col: tc });
    }
  }

  let clueNum = 1;
  const acrossClues: PlacedClue[] = [];
  const downClues: PlacedClue[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].solution === null) continue;
      const key = `${r},${c}`;
      const aPlace = acrossMap.get(key);
      const dPlace = downMap.get(key);

      if (aPlace || dPlace) {
        const num = clueNum++;
        grid[r][c].number = num;

        if (aPlace) {
          acrossClues.push({
            number: num,
            direction: 'across',
            word: aPlace.entry.word,
            clue: aPlace.entry.clue,
            row: r,
            col: c,
            length: aPlace.entry.word.length,
          });
          for (let i = 0; i < aPlace.entry.word.length; i++) {
            grid[r][c + i].acrossNumber = num;
          }
        }

        if (dPlace) {
          downClues.push({
            number: num,
            direction: 'down',
            word: dPlace.entry.word,
            clue: dPlace.entry.clue,
            row: r,
            col: c,
            length: dPlace.entry.word.length,
          });
          for (let i = 0; i < dPlace.entry.word.length; i++) {
            grid[r + i][c].downNumber = num;
          }
        }
      }
    }
  }

  const prefilled: Record<string, string> = {};
  const prefillRng = mulberry32(hashString(`lexigrid:prefill:${categoryId}:p${puzzleNumber}`));
  const ratio =
    difficulty === 'easy'
      ? 0.24
      : difficulty === 'hard'
      ? 0.11
      : 0.16;

  const allClues = [...acrossClues, ...downClues];
  const whiteKeys: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].solution !== null) whiteKeys.push(`${r},${c}`);
    }
  }

  const targetStarterCount = Math.max(3, Math.round(whiteKeys.length * ratio));
  const shuffledClues = shuffleWithRng(allClues, prefillRng);

  const canPrefillKey = (r: number, c: number): boolean => {
    const key = `${r},${c}`;
    if (prefilled[key]) return false;
    const cell = grid[r][c];
    if (cell.acrossNumber !== undefined) {
      const cl = acrossClues.find((x) => x.number === cell.acrossNumber);
      if (cl) {
        let count = 0;
        for (let i = 0; i < cl.length; i++) {
          if (prefilled[`${cl.row},${cl.col + i}`]) count++;
        }
        const maxAllowed = Math.max(1, Math.floor(cl.length * 0.4));
        if (count >= maxAllowed) return false;
      }
    }
    if (cell.downNumber !== undefined) {
      const cl = downClues.find((x) => x.number === cell.downNumber);
      if (cl) {
        let count = 0;
        for (let i = 0; i < cl.length; i++) {
          if (prefilled[`${cl.row + i},${cl.col}`]) count++;
        }
        const maxAllowed = Math.max(1, Math.floor(cl.length * 0.4));
        if (count >= maxAllowed) return false;
      }
    }
    return true;
  };

  for (const cl of shuffledClues) {
    if (Object.keys(prefilled).length >= targetStarterCount) break;
    const indices = shuffleWithRng(
      Array.from({ length: cl.length }, (_, i) => i),
      prefillRng
    );
    for (const idx of indices) {
      const rr = cl.direction === 'down' ? cl.row + idx : cl.row;
      const cc = cl.direction === 'across' ? cl.col + idx : cl.col;
      if (canPrefillKey(rr, cc)) {
        prefilled[`${rr},${cc}`] = grid[rr][cc].solution!;
        break;
      }
    }
  }

  if (Object.keys(prefilled).length < targetStarterCount) {
    const shuffledWhite = shuffleWithRng(whiteKeys, prefillRng);
    for (const key of shuffledWhite) {
      if (Object.keys(prefilled).length >= targetStarterCount) break;
      const [rs, cs] = key.split(',');
      const rr = Number(rs);
      const cc = Number(cs);
      if (canPrefillKey(rr, cc)) {
        prefilled[key] = grid[rr][cc].solution!;
      }
    }
  }

  return {
    id: `${categoryId}:${puzzleNumber}`,
    categoryId,
    puzzleNumber,
    rows,
    cols,
    grid,
    acrossClues,
    downClues,
    wordCount: acrossClues.length + downClues.length,
    prefilled,
  };
}

function ensureCategoryScheduled(categoryId: string, upToPuzzle: number) {
  const meta = getCategoryMeta(categoryId);
  const words = getCategoryWords(categoryId);
  const targetEnd = Math.max(meta?.puzzleCount ?? 50, upToPuzzle);

  let state = categoryStates.get(categoryId);
  if (!state) {
    state = {
      nextPuzzle: 1,
      usageCount: new Map<string, number>(),
      lastUsedPuzzle: new Map<string, number>(),
      usedAnchors: new Set<string>(),
      usedWordSets: [],
      usedSignatures: new Set<string>(),
    };
    categoryStates.set(categoryId, state);
  }

  for (let p = state.nextPuzzle; p <= targetEnd; p++) {
    const cacheKey = `${categoryId}:${p}`;
    if (puzzleCache.has(cacheKey)) {
      state.nextPuzzle = p + 1;
      continue;
    }

    let targetWords = 9;
    let maxDim = 13;
    if (meta?.difficulty === 'easy') {
      targetWords = 7 + (p % 3); // 7..9 words
      maxDim = 11 + (p % 2); // 11..12
    } else if (meta?.difficulty === 'normal') {
      targetWords = 8 + (p % 3); // 8..10 words
      maxDim = 13 + (p % 2); // 13..14
    } else if (meta?.difficulty === 'hard') {
      targetWords = 10 + (p % 3); // 10..12 words
      maxDim = 14 + (p % 2); // 14..15
    } else {
      targetWords = 7 + (p % 4); // 7..10 words (avg 8.5 -> 425 slots across 50 levels)
      maxDim = 12 + (p % 2); // 12..13
    }

    let bestBoard: BoardState | null = null;
    let bestScore = -Infinity;

    for (let attempt = 0; attempt < 10; attempt++) {
      const startDir: Direction = (p + attempt) % 2 === 0 ? 'across' : 'down';
      const candidate = buildCandidateBoard(
        words,
        state.usageCount,
        state.lastUsedPuzzle,
        state.usedAnchors,
        p,
        `lexigrid:v3:${categoryId}:p${p}:a${attempt}`,
        targetWords,
        maxDim,
        startDir
      );

      const placedWords = candidate.placements.map((pl) => pl.entry.word);
      const anchorWord = placedWords[0] ?? '';
      const sig = [...placedWords].sort().join(',');
      const isDuplicateSig = state.usedSignatures.has(sig);
      const anchorReused = anchorWord ? state.usedAnchors.has(anchorWord) : false;

      let overCapCount = 0;
      let reusePenalty = 0;
      for (const w of placedWords) {
        const curUse = state.usageCount.get(w) ?? 0;
        if (curUse >= MAX_WORD_USAGE) {
          overCapCount++;
        } else if (curUse === 1) {
          const gap = p - (state.lastUsedPuzzle.get(w) ?? -999);
          reusePenalty += gap < 8 ? 220 : 35;
        }
      }

      let maxOverlap = 0;
      let totalSharedSq = 0;
      for (const prevSet of state.usedWordSets) {
        let shared = 0;
        for (const w of placedWords) {
          if (prevSet.has(w)) shared++;
        }
        if (shared > maxOverlap) maxOverlap = shared;
        if (shared > 0) totalSharedSq += shared * shared;
      }

      let recentOverlap = 0;
      const recentStart = Math.max(0, state.usedWordSets.length - 6);
      for (let idx = recentStart; idx < state.usedWordSets.length; idx++) {
        const prevSet = state.usedWordSets[idx];
        for (const w of placedWords) {
          if (prevSet.has(w)) recentOverlap++;
        }
      }

      const acrossCount = candidate.placements.filter((pl) => pl.dir === 'across').length;
      const downCount = candidate.placements.length - acrossCount;
      const area =
        candidate.placements.length === 0
          ? 999
          : (candidate.maxR - candidate.minR + 1) * (candidate.maxC - candidate.minC + 1);

      const score =
        candidate.placements.length * 140 +
        candidate.intersections * 35 -
        Math.abs(acrossCount - downCount) * 20 -
        area * 0.35 -
        (isDuplicateSig ? 50000 : 0) -
        overCapCount * 25000 -
        (anchorReused ? 6000 : 0) -
        reusePenalty -
        maxOverlap * 240 -
        (maxOverlap >= 4 ? (maxOverlap - 3) * 1800 : 0) -
        recentOverlap * 200 -
        totalSharedSq * 18;

      if (score > bestScore) {
        bestScore = score;
        bestBoard = candidate;
      }

      if (
        candidate.placements.length >= targetWords &&
        acrossCount >= 2 &&
        downCount >= 2 &&
        overCapCount === 0 &&
        !isDuplicateSig &&
        !anchorReused &&
        maxOverlap <= 2 &&
        recentOverlap <= 1
      ) {
        break;
      }
    }

    const chosen = bestBoard!;
    const chosenWords = chosen.placements.map((pl) => pl.entry.word);
    if (chosenWords[0]) {
      state.usedAnchors.add(chosenWords[0]);
    }
    for (const w of chosenWords) {
      state.usageCount.set(w, (state.usageCount.get(w) ?? 0) + 1);
      state.lastUsedPuzzle.set(w, p);
    }
    state.usedWordSets.push(new Set(chosenWords));
    state.usedSignatures.add([...chosenWords].sort().join(','));
    state.nextPuzzle = p + 1;

    const puzzle = buildPuzzleFromBoard(categoryId, p, chosen, meta?.difficulty);
    puzzleCache.set(cacheKey, puzzle);
  }
}

export function generatePuzzle(categoryId: string, puzzleNumber: number): CrosswordPuzzle {
  const cacheKey = `${categoryId}:${puzzleNumber}`;
  const cached = puzzleCache.get(cacheKey);
  if (cached) return cached;

  ensureCategoryScheduled(categoryId, puzzleNumber);
  return puzzleCache.get(cacheKey)!;
}
