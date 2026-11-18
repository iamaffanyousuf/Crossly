import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Keyboard,
  Lightbulb,
  Menu,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { generatePuzzle } from '../engine/generator';
import {
  CategoryMeta,
  Direction,
  KeyboardMode,
  PlacedClue,
  PuzzleProgress,
  ThemeId,
} from '../types/crossword';
import {
  playBackspace,
  playDirectionToggle,
  playKeyTap,
  playPuzzleComplete,
  playWordComplete,
} from '../utils/sound';
import { BuiltinKeyboard } from './BuiltinKeyboard';
import { FloatingNavControls } from './FloatingNavControls';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { ThemePicker } from './ThemePicker';
import { loadKeyboardLayout } from '../utils/storage';

interface CrosswordGameProps {
  category: CategoryMeta;
  puzzleNumber: number;
  initialProgress: PuzzleProgress | null;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  keyboardMode: KeyboardMode;
  onKeyboardModeChange: (mode: KeyboardMode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onSaveProgress: (progress: PuzzleProgress, immediate?: boolean) => void;
  onResetPuzzle: () => void;
  onSelectPuzzle: (puzzleNumber: number) => void;
  onBackToPuzzles: () => void;
  onOpenBackup?: () => void;
  onOpenAbout?: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface PuzzleTimerProps {
  puzzleKey: string;
  initialSeconds: number;
  paused: boolean;
  elapsedRef: React.MutableRefObject<number>;
}

const PuzzleTimer: React.FC<PuzzleTimerProps> = React.memo(
  ({ puzzleKey, initialSeconds, paused, elapsedRef }) => {
    const [seconds, setSeconds] = useState(initialSeconds);

    useEffect(() => {
      setSeconds(initialSeconds);
      elapsedRef.current = initialSeconds;
    }, [puzzleKey, initialSeconds, elapsedRef]);

    useEffect(() => {
      if (paused) return;
      const id = window.setInterval(() => {
        setSeconds((prev) => {
          const next = prev + 1;
          elapsedRef.current = next;
          return next;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }, [paused, elapsedRef]);

    return <span>{formatTimer(seconds)}</span>;
  }
);

interface GridTileProps {
  row: number;
  col: number;
  cellPx: number;
  letterFontPx: number;
  numFontPx: number;
  number?: number;
  letter: string;
  isSelected: boolean;
  inActiveWord: boolean;
  isPrefilled: boolean;
  isSolvedLocked: boolean;
  isRevealed: boolean;
  isWrong: boolean;
  onSelect: (r: number, c: number) => void;
}

const GridTile: React.FC<GridTileProps> = React.memo(
  ({
    row,
    col,
    cellPx,
    letterFontPx,
    numFontPx,
    number,
    letter,
    isSelected,
    inActiveWord,
    isPrefilled,
    isSolvedLocked,
    isRevealed,
    isWrong,
    onSelect,
  }) => {
    return (
      <button
        type="button"
        data-selected-cell={isSelected ? 'true' : undefined}
        onClick={() => onSelect(row, col)}
        className="relative flex items-center justify-center font-bold cursor-pointer focus:outline-none select-none"
        style={{
          width: `${cellPx}px`,
          height: `${cellPx}px`,
          backgroundColor: isSelected
            ? 'var(--bg-cell-active)'
            : isWrong
            ? 'var(--danger-soft)'
            : isSolvedLocked && !inActiveWord
            ? 'var(--success-soft)'
            : inActiveWord
            ? 'var(--bg-word-active)'
            : isPrefilled
            ? 'var(--bg-cell-prefilled)'
            : 'var(--bg-cell)',
          color: isSelected
            ? 'var(--text-cell-active)'
            : isWrong
            ? 'var(--danger)'
            : isSolvedLocked && !isPrefilled
            ? 'var(--success)'
            : isRevealed
            ? 'var(--accent)'
            : isPrefilled
            ? 'var(--text-secondary)'
            : 'var(--text-primary)',
          fontSize: `${letterFontPx}px`,
        }}
        aria-label={`Row ${row + 1} Column ${col + 1}${
          number ? `, Clue ${number}` : ''
        }${isPrefilled ? ', Starter letter' : isSolvedLocked ? ', Locked correct letter' : ''}, ${
          letter ? `Letter ${letter}` : 'Empty'
        }`}
      >
        {number !== undefined && (
          <span
            className="absolute top-[1px] left-[2px] font-semibold leading-none pointer-events-none"
            style={{
              fontSize: `${numFontPx}px`,
              color: isSelected ? 'var(--text-cell-active)' : 'var(--text-muted)',
            }}
          >
            {number}
          </span>
        )}
        {(isPrefilled || isSolvedLocked) && (
          <span
            className="absolute bottom-[2px] right-[2px] w-1 h-1 rounded-full pointer-events-none"
            style={{
              backgroundColor: isSelected
                ? 'var(--text-cell-active)'
                : isSolvedLocked && !isPrefilled
                ? 'var(--success)'
                : 'var(--text-muted)',
              opacity: 0.75,
            }}
            aria-hidden="true"
          />
        )}
        {isWrong && (
          <span
            className="absolute bottom-[1px] right-[2px] text-[8px] font-bold leading-none pointer-events-none"
            style={{ color: 'var(--danger)' }}
            aria-hidden="true"
          >
            !
          </span>
        )}
        {letter}
      </button>
    );
  }
);

export const CrosswordGame: React.FC<CrosswordGameProps> = ({
  category,
  puzzleNumber,
  initialProgress,
  theme,
  onThemeChange,
  keyboardMode,
  onKeyboardModeChange,
  soundEnabled,
  onToggleSound,
  zoom,
  onZoomChange,
  onSaveProgress,
  onResetPuzzle,
  onSelectPuzzle,
  onBackToPuzzles,
  onOpenBackup,
  onOpenAbout,
}) => {
  const puzzle = useMemo(
    () => generatePuzzle(category.id, puzzleNumber),
    [category.id, puzzleNumber]
  );

  // User-entered cells (starter letters live in puzzle.prefilled so they stay locked & distinct)
  const [cells, setCells] = useState<Record<string, string>>(
    () => initialProgress?.cells ?? {}
  );
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>(
    () => initialProgress?.revealedCells ?? {}
  );
  const [completed, setCompleted] = useState<boolean>(
    () => initialProgress?.completed ?? false
  );
  const [hintsUsed, setHintsUsed] = useState<number>(
    () => initialProgress?.hintsUsed ?? 0
  );
  const [checkedWrongCells, setCheckedWrongCells] = useState<Record<string, boolean>>({});
  const [showVictoryModal, setShowVictoryModal] = useState<boolean>(false);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [showHintMenu, setShowHintMenu] = useState<boolean>(false);
  const [showMobileMenu, setShowMobileMenu] = useState<boolean>(false);
  const [stageWidth, setStageWidth] = useState<number>(0);
  const [kbLayout, setKbLayout] = useState<{
    floating: boolean;
    collapsed: boolean;
    height: number;
  }>(() => {
    const saved = loadKeyboardLayout();
    return {
      floating: saved.isFloating,
      collapsed: saved.collapsed,
      height: saved.collapsed ? 42 : 158,
    };
  });

  const elapsedRef = useRef<number>(initialProgress?.elapsedSeconds ?? 0);
  const systemInputRef = useRef<HTMLInputElement>(null);
  const hintMenuRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const solvedWordsRef = useRef<Set<string>>(new Set());
  const clueItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Helper returning effective visible letter for a cell (starter letter or user-entered)
  const getLetterAt = useCallback(
    (cellMap: Record<string, string>, r: number, c: number): string => {
      const key = `${r},${c}`;
      return puzzle.prefilled[key] ?? cellMap[key] ?? '';
    },
    [puzzle.prefilled]
  );

  // Pick initial selected cell: first non-prefilled cell of first clue
  const initialCell = useMemo(() => {
    const firstClue = puzzle.acrossClues[0] ?? puzzle.downClues[0];
    if (firstClue) {
      for (let i = 0; i < firstClue.length; i++) {
        const rr = firstClue.direction === 'down' ? firstClue.row + i : firstClue.row;
        const cc = firstClue.direction === 'across' ? firstClue.col + i : firstClue.col;
        if (!puzzle.prefilled[`${rr},${cc}`]) {
          return { r: rr, c: cc, dir: firstClue.direction };
        }
      }
      return { r: firstClue.row, c: firstClue.col, dir: firstClue.direction };
    }
    return { r: 0, c: 0, dir: 'across' as Direction };
  }, [puzzle]);

  const [selected, setSelected] = useState<{ r: number; c: number }>({
    r: initialCell.r,
    c: initialCell.c,
  });
  const [direction, setDirection] = useState<Direction>(initialCell.dir);

  const orderedClues = useMemo(
    () => [...puzzle.acrossClues, ...puzzle.downClues],
    [puzzle]
  );

  const initialProgressRef = useRef(initialProgress);
  initialProgressRef.current = initialProgress;

  // Reset local state cleanly ONLY when switching to a different puzzle
  useEffect(() => {
    const savedProg = initialProgressRef.current;
    const savedCells = savedProg?.cells ?? {};
    setCells(savedCells);
    setRevealedCells(savedProg?.revealedCells ?? {});
    setCompleted(savedProg?.completed ?? false);
    setHintsUsed(savedProg?.hintsUsed ?? 0);
    elapsedRef.current = savedProg?.elapsedSeconds ?? 0;
    setCheckedWrongCells({});
    setShowVictoryModal(false);
    setShowResetModal(false);
    setShowHintMenu(false);
    setSelected({ r: initialCell.r, c: initialCell.c });
    setDirection(initialCell.dir);

    const initSolved = new Set<string>();
    for (const cl of orderedClues) {
      let ok = true;
      for (let i = 0; i < cl.length; i++) {
        const rr = cl.direction === 'down' ? cl.row + i : cl.row;
        const cc = cl.direction === 'across' ? cl.col + i : cl.col;
        if ((puzzle.prefilled[`${rr},${cc}`] ?? savedCells[`${rr},${cc}`]) !== cl.word[i]) {
          ok = false;
          break;
        }
      }
      if (ok) initSolved.add(`${cl.direction}:${cl.number}`);
    }
    solvedWordsRef.current = initSolved;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle.id]);

  // Close hint menu on outside click
  useEffect(() => {
    if (!showHintMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (hintMenuRef.current && !hintMenuRef.current.contains(e.target as Node)) {
        setShowHintMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHintMenu]);

  // Active clue lookup
  const activeClue: PlacedClue | undefined = useMemo(() => {
    const cell = puzzle.grid[selected.r]?.[selected.c];
    if (!cell) return undefined;
    const num = direction === 'across' ? cell.acrossNumber : cell.downNumber;
    const list = direction === 'across' ? puzzle.acrossClues : puzzle.downClues;
    return (
      list.find((cl) => cl.number === num) ??
      puzzle.acrossClues.find((cl) => cl.number === cell.acrossNumber) ??
      puzzle.downClues.find((cl) => cl.number === cell.downNumber)
    );
  }, [puzzle, selected, direction]);

  // Keep active clue visible in desktop sidebar
  useEffect(() => {
    if (!activeClue) return;
    const el = clueItemRefs.current[`${activeClue.direction}:${activeClue.number}`];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeClue]);

  // Ordered cells in active word
  const activeWordCells = useMemo(() => {
    if (!activeClue) return [];
    const list: { r: number; c: number }[] = [];
    for (let i = 0; i < activeClue.length; i++) {
      list.push({
        r: activeClue.direction === 'down' ? activeClue.row + i : activeClue.row,
        c: activeClue.direction === 'across' ? activeClue.col + i : activeClue.col,
      });
    }
    return list;
  }, [activeClue]);

  const activeWordKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const p of activeWordCells) {
      set.add(`${p.r},${p.c}`);
    }
    return set;
  }, [activeWordCells]);

  // Solved status per clue and locked cells for right answers
  const { solvedClueKeys, lockedSolvedKeys } = useMemo(() => {
    const clueSet = new Set<string>();
    const cellSet = new Set<string>();
    for (const cl of orderedClues) {
      let ok = true;
      for (let i = 0; i < cl.length; i++) {
        const rr = cl.direction === 'down' ? cl.row + i : cl.row;
        const cc = cl.direction === 'across' ? cl.col + i : cl.col;
        if (getLetterAt(cells, rr, cc) !== cl.word[i]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        clueSet.add(`${cl.direction}:${cl.number}`);
        for (let i = 0; i < cl.length; i++) {
          const rr = cl.direction === 'down' ? cl.row + i : cl.row;
          const cc = cl.direction === 'across' ? cl.col + i : cl.col;
          cellSet.add(`${rr},${cc}`);
        }
      }
    }
    return { solvedClueKeys: clueSet, lockedSolvedKeys: cellSet };
  }, [orderedClues, cells, getLetterAt]);

  const isCellLocked = useCallback(
    (key: string) => Boolean(puzzle.prefilled[key] || lockedSolvedKeys.has(key)),
    [puzzle.prefilled, lockedSolvedKeys]
  );

  const persist = useCallback(
    (
      nextCells: Record<string, string>,
      nextRevealed: Record<string, boolean>,
      nextCompleted: boolean,
      nextHints: number,
      immediate = false
    ) => {
      onSaveProgress(
        {
          cells: nextCells,
          revealedCells: nextRevealed,
          completed: nextCompleted,
          completedAt: nextCompleted ? Date.now() : undefined,
          elapsedSeconds: elapsedRef.current,
          hintsUsed: nextHints,
          updatedAt: Date.now(),
        },
        immediate
      );
    },
    [onSaveProgress]
  );

  const latestFlushRef = useRef({
    cells,
    revealedCells,
    completed,
    hintsUsed,
    persist,
  });
  latestFlushRef.current = { cells, revealedCells, completed, hintsUsed, persist };

  // Flush elapsed timer & active progress on unmount, backgrounding, or PWA update reload
  useEffect(() => {
    const flushNow = () => {
      const cur = latestFlushRef.current;
      if (!cur.completed && Object.keys(cur.cells).length > 0) {
        cur.persist(cur.cells, cur.revealedCells, cur.completed, cur.hintsUsed, true);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
      flushNow();
    };
  }, []);

  const jumpToNextUnsolvedClue = useCallback(
    (nextCells: Record<string, string>) => {
      if (orderedClues.length === 0) return;

      const nextLocked = new Set<string>(Object.keys(puzzle.prefilled));
      const nextSolvedClueSet = new Set<string>();
      for (const cl of orderedClues) {
        let ok = true;
        for (let i = 0; i < cl.length; i++) {
          const rr = cl.direction === 'down' ? cl.row + i : cl.row;
          const cc = cl.direction === 'across' ? cl.col + i : cl.col;
          if (getLetterAt(nextCells, rr, cc) !== cl.word[i]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          nextSolvedClueSet.add(`${cl.direction}:${cl.number}`);
          for (let i = 0; i < cl.length; i++) {
            const rr = cl.direction === 'down' ? cl.row + i : cl.row;
            const cc = cl.direction === 'across' ? cl.col + i : cl.col;
            nextLocked.add(`${rr},${cc}`);
          }
        }
      }

      if (
        activeClue &&
        !nextSolvedClueSet.has(`${activeClue.direction}:${activeClue.number}`)
      ) {
        return;
      }

      const curIdx = activeClue
        ? orderedClues.findIndex(
            (c) => c.number === activeClue.number && c.direction === activeClue.direction
          )
        : -1;

      for (let offset = 1; offset <= orderedClues.length; offset++) {
        const candidate =
          orderedClues[(curIdx + offset + orderedClues.length) % orderedClues.length];
        if (nextSolvedClueSet.has(`${candidate.direction}:${candidate.number}`)) {
          continue;
        }
        let firstUnlocked: { r: number; c: number } | null = null;
        let firstEmptyUnlocked: { r: number; c: number } | null = null;
        for (let i = 0; i < candidate.length; i++) {
          const rr = candidate.direction === 'down' ? candidate.row + i : candidate.row;
          const cc = candidate.direction === 'across' ? candidate.col + i : candidate.col;
          const k = `${rr},${cc}`;
          if (!nextLocked.has(k)) {
            if (!firstUnlocked) firstUnlocked = { r: rr, c: cc };
            if (!nextCells[k] && !firstEmptyUnlocked) {
              firstEmptyUnlocked = { r: rr, c: cc };
              break;
            }
          }
        }
        const target = firstEmptyUnlocked ?? firstUnlocked;
        if (target) {
          setDirection(candidate.direction);
          setSelected(target);
          return;
        }
      }
    },
    [orderedClues, puzzle.prefilled, getLetterAt, activeClue]
  );

  const checkCompletionAndWords = useCallback(
    (nextCells: Record<string, string>, nextRevealed: Record<string, boolean>, nextHints: number) => {
      let newlySolvedWord = false;
      for (const cl of orderedClues) {
        const key = `${cl.direction}:${cl.number}`;
        let ok = true;
        for (let i = 0; i < cl.length; i++) {
          const rr = cl.direction === 'down' ? cl.row + i : cl.row;
          const cc = cl.direction === 'across' ? cl.col + i : cl.col;
          if (getLetterAt(nextCells, rr, cc) !== cl.word[i]) {
            ok = false;
            break;
          }
        }
        if (ok && !solvedWordsRef.current.has(key)) {
          solvedWordsRef.current.add(key);
          newlySolvedWord = true;
        } else if (!ok) {
          solvedWordsRef.current.delete(key);
        }
      }

      let allDone = true;
      for (let r = 0; r < puzzle.rows; r++) {
        for (let c = 0; c < puzzle.cols; c++) {
          const sol = puzzle.grid[r][c].solution;
          if (sol && getLetterAt(nextCells, r, c) !== sol) {
            allDone = false;
            break;
          }
        }
        if (!allDone) break;
      }

      if (allDone && !completed) {
        setCompleted(true);
        setShowVictoryModal(true);
        playPuzzleComplete(soundEnabled);
        persist(nextCells, nextRevealed, true, nextHints, true);
      } else {
        if (newlySolvedWord) {
          playWordComplete(soundEnabled);
          jumpToNextUnsolvedClue(nextCells);
        }
        persist(nextCells, nextRevealed, completed, nextHints, false);
      }
    },
    [
      orderedClues,
      puzzle,
      completed,
      soundEnabled,
      getLetterAt,
      persist,
      jumpToNextUnsolvedClue,
    ]
  );

  const focusSystemInputIfNeeded = useCallback(() => {
    if (keyboardMode === 'system' && systemInputRef.current) {
      const inp = systemInputRef.current;
      inp.value = ' ';
      inp.focus({ preventScroll: true });
      try {
        inp.setSelectionRange(1, 1);
      } catch {
        // Ignore if unsupported
      }
    }
  }, [keyboardMode]);

  // Tap cell: select it, or toggle Across/Down if tapping same cell again
  const handleCellClick = useCallback(
    (r: number, c: number) => {
      const cell = puzzle.grid[r]?.[c];
      if (!cell || cell.solution === null) return;

      const hasAcross = cell.acrossNumber !== undefined;
      const hasDown = cell.downNumber !== undefined;

      if (selected.r === r && selected.c === c) {
        if (hasAcross && hasDown) {
          setDirection((d) => (d === 'across' ? 'down' : 'across'));
          playDirectionToggle(soundEnabled);
        }
      } else {
        setSelected({ r, c });
        setDirection((curDir) => {
          if (curDir === 'across' && !hasAcross && hasDown) return 'down';
          if (curDir === 'down' && !hasDown && hasAcross) return 'across';
          if (hasAcross && hasDown) {
            const acrossSolved =
              cell.acrossNumber !== undefined &&
              solvedClueKeys.has(`across:${cell.acrossNumber}`);
            const downSolved =
              cell.downNumber !== undefined &&
              solvedClueKeys.has(`down:${cell.downNumber}`);
            if (curDir === 'across' && acrossSolved && !downSolved) return 'down';
            if (curDir === 'down' && downSolved && !acrossSolved) return 'across';
          }
          return curDir;
        });
      }

      focusSystemInputIfNeeded();
    },
    [puzzle.grid, selected.r, selected.c, soundEnabled, focusSystemInputIfNeeded, solvedClueKeys]
  );

  const handleToggleDirection = useCallback(() => {
    const cell = puzzle.grid[selected.r]?.[selected.c];
    if (!cell) return;
    if (cell.acrossNumber !== undefined && cell.downNumber !== undefined) {
      setDirection((d) => (d === 'across' ? 'down' : 'across'));
      playDirectionToggle(soundEnabled);
    }
  }, [puzzle.grid, selected, soundEnabled]);

  const canToggleCurrentCell = useMemo(() => {
    const cell = puzzle.grid[selected.r]?.[selected.c];
    return Boolean(cell && cell.acrossNumber !== undefined && cell.downNumber !== undefined);
  }, [puzzle.grid, selected]);

  // Enter letter: fills current unlocked cell (or next unlocked if on locked cell) AND moves to next unlocked box
  const handleLetterInput = useCallback(
    (rawLetter: string) => {
      const ch = rawLetter.toUpperCase();
      if (!/^[A-Z]$/.test(ch)) return;

      const curIdx = activeWordCells.findIndex(
        (p) => p.r === selected.r && p.c === selected.c
      );

      let writePos = { r: selected.r, c: selected.c };
      let writeIdx = curIdx;

      // If positioned on a locked cell (starter or already-right word), jump to next unlocked box in word
      if (isCellLocked(`${writePos.r},${writePos.c}`)) {
        const forwardEditable = activeWordCells
          .slice(Math.max(0, curIdx + 1))
          .find((p) => !isCellLocked(`${p.r},${p.c}`));
        const anyEditable =
          forwardEditable ??
          activeWordCells.find((p) => !isCellLocked(`${p.r},${p.c}`));
        if (!anyEditable) return;
        writePos = anyEditable;
        writeIdx = activeWordCells.findIndex(
          (p) => p.r === anyEditable.r && p.c === anyEditable.c
        );
      }

      const writeKey = `${writePos.r},${writePos.c}`;
      const nextCells = { ...cells, [writeKey]: ch };
      setCells(nextCells);

      if (checkedWrongCells[writeKey]) {
        setCheckedWrongCells((prev) => {
          const copy = { ...prev };
          delete copy[writeKey];
          return copy;
        });
      }

      playKeyTap(soundEnabled);

      // Move to the next unlocked box in the active word after entering a letter
      if (writeIdx !== -1) {
        const nextEditable = activeWordCells
          .slice(writeIdx + 1)
          .find((p) => !isCellLocked(`${p.r},${p.c}`));
        if (nextEditable) {
          setSelected(nextEditable);
        }
      }

      checkCompletionAndWords(nextCells, revealedCells, hintsUsed);
    },
    [
      activeWordCells,
      selected,
      isCellLocked,
      cells,
      checkedWrongCells,
      soundEnabled,
      checkCompletionAndWords,
      revealedCells,
      hintsUsed,
    ]
  );

  // Backspace / Delete: clears unlocked letter and ALWAYS moves to the previous unlocked box
  const handleBackspace = useCallback(() => {
    const curIdx = activeWordCells.findIndex(
      (p) => p.r === selected.r && p.c === selected.c
    );
    const curKey = `${selected.r},${selected.c}`;
    const isCurEditable = !isCellLocked(curKey);
    const hasCurLetter = isCurEditable && Boolean(cells[curKey]);

    // Find nearest previous unlocked cell in the active word
    let prevEditable: { r: number; c: number } | undefined;
    for (let i = curIdx - 1; i >= 0; i--) {
      const p = activeWordCells[i];
      if (!isCellLocked(`${p.r},${p.c}`)) {
        prevEditable = p;
        break;
      }
    }

    const nextCells = { ...cells };

    if (hasCurLetter) {
      delete nextCells[curKey];
      if (prevEditable) {
        setSelected(prevEditable);
      }
    } else if (prevEditable) {
      delete nextCells[`${prevEditable.r},${prevEditable.c}`];
      setSelected(prevEditable);
    }

    setCells(nextCells);
    setCheckedWrongCells({});
    playBackspace(soundEnabled);
    checkCompletionAndWords(nextCells, revealedCells, hintsUsed);
  }, [
    activeWordCells,
    selected,
    isCellLocked,
    cells,
    soundEnabled,
    checkCompletionAndWords,
    revealedCells,
    hintsUsed,
  ]);

  const selectClue = useCallback(
    (clue: PlacedClue) => {
      setDirection(clue.direction);
      let target = { r: clue.row, c: clue.col };
      let fallbackEditable: { r: number; c: number } | null = null;
      for (let i = 0; i < clue.length; i++) {
        const rr = clue.direction === 'down' ? clue.row + i : clue.row;
        const cc = clue.direction === 'across' ? clue.col + i : clue.col;
        const k = `${rr},${cc}`;
        if (!isCellLocked(k)) {
          if (!fallbackEditable) fallbackEditable = { r: rr, c: cc };
          if (!cells[k]) {
            target = { r: rr, c: cc };
            fallbackEditable = null;
            break;
          }
        }
      }
      if (fallbackEditable) target = fallbackEditable;
      setSelected(target);
      focusSystemInputIfNeeded();
    },
    [cells, isCellLocked, focusSystemInputIfNeeded]
  );

  const stepClue = useCallback(
    (delta: number) => {
      if (orderedClues.length === 0) return;
      const curIdx = activeClue
        ? orderedClues.findIndex(
            (c) => c.number === activeClue.number && c.direction === activeClue.direction
          )
        : 0;
      const nextIdx = (curIdx + delta + orderedClues.length) % orderedClues.length;
      selectClue(orderedClues[nextIdx]);
    },
    [orderedClues, activeClue, selectClue]
  );

  // Step cursor box-by-box back or forth within the active word (wrapping to adjacent clue at edges)
  const stepBox = useCallback(
    (delta: -1 | 1) => {
      if (activeWordCells.length === 0) {
        stepClue(delta);
        return;
      }
      const curIdx = activeWordCells.findIndex(
        (p) => p.r === selected.r && p.c === selected.c
      );
      const nextIdx = curIdx + delta;
      if (nextIdx >= 0 && nextIdx < activeWordCells.length) {
        setSelected(activeWordCells[nextIdx]);
        focusSystemInputIfNeeded();
        return;
      }
      if (orderedClues.length === 0) return;
      const clueIdx = activeClue
        ? orderedClues.findIndex(
            (c) => c.number === activeClue.number && c.direction === activeClue.direction
          )
        : 0;
      const targetClueIdx = (clueIdx + delta + orderedClues.length) % orderedClues.length;
      const targetClue = orderedClues[targetClueIdx];
      setDirection(targetClue.direction);
      const posIdx = delta === 1 ? 0 : targetClue.length - 1;
      setSelected({
        r: targetClue.direction === 'down' ? targetClue.row + posIdx : targetClue.row,
        c: targetClue.direction === 'across' ? targetClue.col + posIdx : targetClue.col,
      });
      focusSystemInputIfNeeded();
    },
    [
      activeWordCells,
      selected,
      orderedClues,
      activeClue,
      stepClue,
      focusSystemInputIfNeeded,
    ]
  );

  const moveGrid = useCallback(
    (dr: number, dc: number) => {
      let nr = selected.r + dr;
      let nc = selected.c + dc;
      while (nr >= 0 && nr < puzzle.rows && nc >= 0 && nc < puzzle.cols) {
        const cell = puzzle.grid[nr][nc];
        if (cell.solution !== null) {
          setSelected({ r: nr, c: nc });
          if (dc !== 0 && cell.acrossNumber !== undefined) setDirection('across');
          if (dr !== 0 && cell.downNumber !== undefined) setDirection('down');
          return;
        }
        nr += dr;
        nc += dc;
      }
    },
    [selected, puzzle]
  );

  // Global physical keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showResetModal || showVictoryModal) return;
      const targetEl = e.target as HTMLElement | null;
      const isSystemBridge = targetEl === systemInputRef.current;

      if (
        targetEl &&
        !isSystemBridge &&
        (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleLetterInput(e.key);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveGrid(0, 1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveGrid(0, -1);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveGrid(1, 0);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveGrid(-1, 0);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (targetEl?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleToggleDirection();
        }
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        stepClue(e.shiftKey ? -1 : 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showResetModal,
    showVictoryModal,
    handleLetterInput,
    handleBackspace,
    moveGrid,
    handleToggleDirection,
    stepClue,
  ]);

  // Mobile system keyboard IME fallback
  const handleSystemInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    e.target.value = ' ';
    try {
      e.target.setSelectionRange(1, 1);
    } catch {
      // Ignore if unsupported
    }
    if (val.length === 0) {
      handleBackspace();
      return;
    }
    const letters = val.replace(/[^a-zA-Z]/g, '');
    if (letters.length > 0) {
      handleLetterInput(letters[letters.length - 1]);
    }
  };

  // Hint actions
  const handleRevealLetter = () => {
    let target = selected;
    if (isCellLocked(`${target.r},${target.c}`)) {
      const open = activeWordCells.find(
        (p) => !isCellLocked(`${p.r},${p.c}`) && !cells[`${p.r},${p.c}`]
      );
      if (!open) {
        setShowHintMenu(false);
        return;
      }
      target = open;
    }
    const sol = puzzle.grid[target.r]?.[target.c]?.solution;
    if (!sol) return;
    const key = `${target.r},${target.c}`;
    const nextCells = { ...cells, [key]: sol };
    const nextRevealed = { ...revealedCells, [key]: true };
    const nextHints = hintsUsed + 1;
    setCells(nextCells);
    setRevealedCells(nextRevealed);
    setHintsUsed(nextHints);
    setShowHintMenu(false);
    setCheckedWrongCells((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    checkCompletionAndWords(nextCells, nextRevealed, nextHints);
  };

  const handleRevealWord = () => {
    if (!activeClue) return;
    const nextCells = { ...cells };
    const nextRevealed = { ...revealedCells };
    let changed = false;
    for (let i = 0; i < activeClue.length; i++) {
      const rr = activeClue.direction === 'down' ? activeClue.row + i : activeClue.row;
      const cc = activeClue.direction === 'across' ? activeClue.col + i : activeClue.col;
      const key = `${rr},${cc}`;
      if (!isCellLocked(key)) {
        nextCells[key] = activeClue.word[i];
        nextRevealed[key] = true;
        changed = true;
      }
    }
    if (!changed) {
      setShowHintMenu(false);
      return;
    }
    const nextHints = hintsUsed + 1;
    setCells(nextCells);
    setRevealedCells(nextRevealed);
    setHintsUsed(nextHints);
    setCheckedWrongCells({});
    setShowHintMenu(false);
    checkCompletionAndWords(nextCells, nextRevealed, nextHints);
  };

  const handleCheckGrid = () => {
    const wrong: Record<string, boolean> = {};
    for (let r = 0; r < puzzle.rows; r++) {
      for (let c = 0; c < puzzle.cols; c++) {
        const key = `${r},${c}`;
        if (isCellLocked(key)) continue;
        const sol = puzzle.grid[r][c].solution;
        const val = cells[key];
        if (sol && val && val !== sol) {
          wrong[key] = true;
        }
      }
    }
    setCheckedWrongCells(wrong);
    setShowHintMenu(false);
  };

  const handleConfirmResetPuzzle = () => {
    onResetPuzzle();
    setCells({});
    setRevealedCells({});
    setCompleted(false);
    elapsedRef.current = 0;
    setHintsUsed(0);
    setCheckedWrongCells({});
    solvedWordsRef.current = new Set();
    setShowResetModal(false);
    setShowVictoryModal(false);
    setSelected({ r: initialCell.r, c: initialCell.c });
    setDirection(initialCell.dir);
  };

  // Measure grid stage outer border-box width (excludes scrollbar so scrollbar toggles never loop)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      setStageWidth((prev) => (prev === w ? prev : w));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Keep selected tile visible when zoomed in or jumping words on mobile
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const activeTile = stage.querySelector<HTMLElement>('[data-selected-cell="true"]');
    if (activeTile) {
      activeTile.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }, [selected.r, selected.c, zoom]);

  const handleKbLayoutChange = useCallback(
    (info: { floating: boolean; collapsed: boolean; height: number }) => {
      setKbLayout((prev) =>
        prev.floating === info.floating &&
        prev.collapsed === info.collapsed &&
        prev.height === info.height
          ? prev
          : info
      );
    },
    []
  );

  const baseCellSize = useMemo(() => {
    const maxDim = Math.max(puzzle.rows, puzzle.cols);
    const desktopCap = maxDim <= 9 ? 44 : maxDim <= 11 ? 38 : maxDim <= 13 ? 34 : 30;
    const isMobile =
      typeof window !== 'undefined' ? window.innerWidth < 768 : stageWidth < 640;
    if (stageWidth > 0 && isMobile) {
      const availableW = Math.max(220, stageWidth - 28 - (puzzle.cols + 1));
      const fitCell = Math.floor(availableW / puzzle.cols);
      const prevMobileBase = Math.min(desktopCap, Math.max(22, fitCell));
      return Math.max(18, Math.round(prevMobileBase * 0.85));
    }
    return desktopCap;
  }, [puzzle.rows, puzzle.cols, stageWidth]);

  const cellPx = Math.round(baseCellSize * zoom);
  const letterFontPx = Math.max(10, Math.round(cellPx * 0.54));
  const numFontPx = Math.max(6, Math.round(cellPx * 0.27));

  const floatingNavBottomOffset =
    keyboardMode === 'builtin'
      ? kbLayout.floating
        ? Math.round(kbLayout.height + 14)
        : 16
      : 16;

  const mobileBottomClearance =
    keyboardMode === 'builtin'
      ? kbLayout.floating
        ? Math.round(kbLayout.height + 58)
        : 60
      : 60;

  return (
    <div
      className="h-[100dvh] lg:h-auto lg:min-h-screen flex flex-col overflow-hidden lg:overflow-visible transition-colors duration-150"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Hidden input bridge for phone/system keyboard mode */}
      {keyboardMode === 'system' && (
        <input
          ref={systemInputRef}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          defaultValue=" "
          onChange={handleSystemInputChange}
          aria-label="Crossword letter input"
          className="fixed opacity-0 pointer-events-none w-4 h-6 left-2 top-14"
          style={{ fontSize: '16px' }}
        />
      )}

      {/* Compact Single-Row Top Bar */}
      <header
        className="sticky top-0 z-30 border-b px-2.5 sm:px-5 py-1.5 sm:py-2 shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          paddingTop: 'max(0.375rem, env(safe-area-inset-top))',
        }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                persist(cells, revealedCells, completed, hintsUsed, true);
                onBackToPuzzles();
              }}
              className="inline-flex items-center justify-center rounded-lg border min-w-[38px] min-h-[38px] sm:min-w-[40px] sm:min-h-[40px] px-2 cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              aria-label="Back to puzzles"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm sm:text-base font-bold truncate">
                  {category.name} #{puzzleNumber}
                </span>
                {completed && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold shrink-0"
                    style={{ color: 'var(--success)' }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Solved</span>
                  </span>
                )}
              </div>
              <div
                className="text-[11px] font-mono-num flex items-center gap-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                <PuzzleTimer
                  puzzleKey={puzzle.id}
                  initialSeconds={initialProgress?.elapsedSeconds ?? 0}
                  paused={completed || showResetModal || showVictoryModal}
                  elapsedRef={elapsedRef}
                />
                <span aria-hidden="true">·</span>
                <span>
                  {solvedClueKeys.size}/{orderedClues.length} words
                </span>
              </div>
            </div>
          </div>

          {/* Mobile Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => setShowMobileMenu(true)}
            className="lg:hidden inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2 cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Controls */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            {/* Zoom Controls */}
            <div
              className="inline-flex items-center rounded-lg border overflow-hidden"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              role="group"
              aria-label="Zoom controls"
            >
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.65, Number((zoom - 0.15).toFixed(2))))}
                disabled={zoom <= 0.65}
                className="min-w-[34px] min-h-[38px] flex items-center justify-center cursor-pointer disabled:opacity-40"
                aria-label="Zoom out"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(1)}
                className="px-2 min-h-[38px] text-[11px] font-mono-num font-semibold border-x cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
                title="Reset zoom to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(1.75, Number((zoom + 0.15).toFixed(2))))}
                disabled={zoom >= 1.75}
                className="min-w-[34px] min-h-[38px] flex items-center justify-center cursor-pointer disabled:opacity-40"
                aria-label="Zoom in"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Hint Dropdown */}
            <div className="relative" ref={hintMenuRef}>
              <button
                type="button"
                onClick={() => setShowHintMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <Lightbulb className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Hint</span>
              </button>

              {showHintMenu && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-xl border p-1.5 shadow-xl z-50"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={handleRevealLetter}
                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-left cursor-pointer hover:opacity-80"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Reveal Current Letter
                  </button>
                  <button
                    type="button"
                    onClick={handleRevealWord}
                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-left cursor-pointer hover:opacity-80"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    Reveal Current Word
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckGrid}
                    className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-left cursor-pointer hover:opacity-80"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Check Wrong Letters
                  </button>
                </div>
              )}
            </div>

            {/* Keyboard Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = keyboardMode === 'builtin' ? 'system' : 'builtin';
                onKeyboardModeChange(next);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor:
                  keyboardMode === 'builtin' ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                color:
                  keyboardMode === 'builtin' ? 'var(--accent)' : 'var(--text-primary)',
              }}
              title={
                keyboardMode === 'builtin'
                  ? 'Using inbuilt minimal keyboard. Tap to switch to phone/system keyboard.'
                  : 'Using phone/system keyboard. Tap to show inbuilt keyboard.'
              }
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>{keyboardMode === 'builtin' ? 'Inbuilt Keys' : 'System Keys'}</span>
            </button>

            {/* Reset Puzzle */}
            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2 cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              aria-label="Reset this puzzle"
              title="Reset puzzle"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Sound */}
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2 cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <ThemePicker theme={theme} onChange={onThemeChange} compact />
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        className="flex-1 min-h-0 max-w-7xl w-full mx-auto px-2 sm:px-5 pt-2 sm:pt-3 flex flex-col lg:grid lg:grid-cols-12 gap-2 sm:gap-4 lg:items-start pb-[var(--kb-clearance)] lg:pb-24"
        style={
          {
            '--kb-clearance': `calc(${mobileBottomClearance}px + env(safe-area-inset-bottom))`,
          } as React.CSSProperties
        }
      >
        <div className="flex-1 min-h-0 lg:col-span-8 flex flex-col gap-2 sm:gap-3 min-w-0">
          {/* Active Clue Banner — Compact & Only Clue Visible on Mobile */}
          <div
            className="rounded-xl border px-1.5 py-1 sm:px-3 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => stepClue(-1)}
              className="min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              aria-label="Previous clue"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleDirection}
              className="flex-1 text-left px-1 sm:px-2 min-w-0 cursor-pointer"
              title="Tap to switch Across / Down if available"
            >
              {activeClue ? (
                <div className="space-y-0.5">
                  <div
                    className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span className="font-mono-num">
                      {activeClue.number} {activeClue.direction.toUpperCase()}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{activeClue.length}L</span>
                    {canToggleCurrentCell && (
                      <span className="inline-flex items-center gap-0.5 opacity-80">
                        · <ArrowLeftRight className="w-2.5 h-2.5 inline" />
                        <span className="hidden sm:inline">tap to switch</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm md:text-base font-medium leading-tight sm:leading-snug line-clamp-2">
                    {activeClue.clue}
                  </p>
                </div>
              ) : (
                <span className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  Tap any cell to view its clue
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => stepClue(1)}
              className="min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg flex items-center justify-center shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              aria-label="Next clue"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable / Zoomable Adaptive Grid Stage */}
          <div
            ref={stageRef}
            className="flex-1 min-h-0 rounded-2xl border p-2 sm:p-5 overflow-auto flex justify-center items-start lg:min-h-[340px] lg:max-h-[68vh]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="grid shrink-0 border-2 select-none my-auto"
              style={{
                gridTemplateColumns: `repeat(${puzzle.cols}, ${cellPx}px)`,
                gridTemplateRows: `repeat(${puzzle.rows}, ${cellPx}px)`,
                borderColor: 'var(--bg-cell-block)',
                backgroundColor: 'var(--bg-cell-block)',
                gap: '1px',
              }}
              role="grid"
              aria-label={`${category.name} puzzle ${puzzleNumber}`}
            >
              {puzzle.grid.map((row) =>
                row.map((cell) => {
                  const key = `${cell.row},${cell.col}`;
                  if (cell.solution === null) {
                    return (
                      <div
                        key={key}
                        style={{
                          width: `${cellPx}px`,
                          height: `${cellPx}px`,
                          backgroundColor: 'var(--bg-cell-block)',
                        }}
                        aria-hidden="true"
                      />
                    );
                  }

                  const pre = puzzle.prefilled[key];
                  return (
                    <GridTile
                      key={key}
                      row={cell.row}
                      col={cell.col}
                      cellPx={cellPx}
                      letterFontPx={letterFontPx}
                      numFontPx={numFontPx}
                      number={cell.number}
                      letter={pre ?? cells[key] ?? ''}
                      isSelected={selected.r === cell.row && selected.c === cell.col}
                      inActiveWord={activeWordKeySet.has(key)}
                      isPrefilled={Boolean(pre)}
                      isSolvedLocked={lockedSolvedKeys.has(key)}
                      isRevealed={Boolean(revealedCells[key])}
                      isWrong={Boolean(checkedWrongCells[key])}
                      onSelect={handleCellClick}
                    />
                  );
                })
              )}
            </div>
          </div>

          {/* Inbuilt Simple Minimal QWERTY Keyboard OR System Keyboard Hint */}
          {keyboardMode === 'builtin' ? (
            <BuiltinKeyboard
              onLetter={handleLetterInput}
              onBackspace={handleBackspace}
              onToggleDirection={handleToggleDirection}
              canToggleDirection={canToggleCurrentCell}
              onLayoutChange={handleKbLayoutChange}
            />
          ) : (
            <div className="flex items-center justify-center py-1 shrink-0">
              <button
                type="button"
                onClick={focusSystemInputIfNeeded}
                className="text-xs font-medium px-3.5 py-2 rounded-lg border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                System keyboard active · Tap any square to type
              </button>
            </div>
          )}
        </div>

        {/* Right Side Clue Panel (Desktop) */}
        <aside
          className="hidden lg:grid lg:col-span-4 grid-cols-1 gap-4 rounded-2xl border p-4 max-h-[calc(100vh-100px)] overflow-y-auto"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div>
            <h2 className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              ACROSS
            </h2>
            <div className="space-y-1">
              {puzzle.acrossClues.map((cl) => {
                const active =
                  activeClue?.number === cl.number && activeClue?.direction === 'across';
                const done = solvedClueKeys.has(`across:${cl.number}`);
                return (
                  <button
                    key={`d-a-${cl.number}`}
                    ref={(el) => {
                      clueItemRefs.current[`across:${cl.number}`] = el;
                    }}
                    type="button"
                    onClick={() => selectClue(cl)}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs sm:text-sm flex items-start gap-2 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--bg-word-active)' : 'transparent',
                      opacity: done ? 0.55 : 1,
                    }}
                  >
                    <span className="font-mono-num font-bold shrink-0" style={{ color: 'var(--accent)' }}>
                      {cl.number}.
                    </span>
                    <span className={done ? 'line-through' : ''}>{cl.clue}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-xs font-bold tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              DOWN
            </h2>
            <div className="space-y-1">
              {puzzle.downClues.map((cl) => {
                const active =
                  activeClue?.number === cl.number && activeClue?.direction === 'down';
                const done = solvedClueKeys.has(`down:${cl.number}`);
                return (
                  <button
                    key={`d-d-${cl.number}`}
                    ref={(el) => {
                      clueItemRefs.current[`down:${cl.number}`] = el;
                    }}
                    type="button"
                    onClick={() => selectClue(cl)}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs sm:text-sm flex items-start gap-2 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--bg-word-active)' : 'transparent',
                      opacity: done ? 0.55 : 1,
                    }}
                  >
                    <span className="font-mono-num font-bold shrink-0" style={{ color: 'var(--accent)' }}>
                      {cl.number}.
                    </span>
                    <span className={done ? 'line-through' : ''}>{cl.clue}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </main>

      {/* Reset Single Puzzle Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-6 shadow-xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <h3 className="text-base font-bold">
              Reset {category.name} #{puzzleNumber}?
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              This clears your entered letters and resets the timer back to the starter grid.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmResetPuzzle}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Reset Puzzle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {showVictoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-5 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
              style={{
                backgroundColor: 'var(--success-soft)',
                color: 'var(--success)',
              }}
            >
              <Trophy className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold">Puzzle Complete</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {category.name} · Puzzle #{puzzleNumber}
              </p>
            </div>

            <div
              className="grid grid-cols-2 gap-3 rounded-xl p-3 text-left"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Time
                </div>
                <div className="font-mono-num text-base font-bold">
                  {formatTimer(elapsedRef.current)}
                </div>
              </div>
              <div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Hints Used
                </div>
                <div className="font-mono-num text-base font-bold">{hintsUsed}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {puzzleNumber < category.puzzleCount && (
                <button
                  type="button"
                  onClick={() => onSelectPuzzle(puzzleNumber + 1)}
                  className="w-full rounded-xl py-3 text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  Next Puzzle (#{puzzleNumber + 1})
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleConfirmResetPuzzle}
                  className="rounded-xl border py-2.5 text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Replay Puzzle
                </button>
                <button
                  type="button"
                  onClick={onBackToPuzzles}
                  className="rounded-xl border py-2.5 text-xs font-semibold cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  All Puzzles
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Hamburger Menu Drawer */}
      <MobileMenuDrawer
        open={showMobileMenu}
        onClose={() => setShowMobileMenu(false)}
        title={`${category.name} #${puzzleNumber}`}
        subtitle={`${solvedClueKeys.size}/${orderedClues.length} words solved`}
        theme={theme}
        onThemeChange={onThemeChange}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        onOpenBackup={onOpenBackup}
        onOpenAbout={onOpenAbout}
      >
        {/* Grid Zoom */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Grid Zoom
          </div>
          <div
            className="grid grid-cols-3 rounded-xl border overflow-hidden"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(0.65, Number((zoom - 0.15).toFixed(2))))}
              disabled={zoom <= 0.65}
              className="min-h-[44px] flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <ZoomOut className="w-4 h-4" />
              Out
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(1)}
              className="min-h-[44px] text-xs font-mono-num font-bold border-x cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
              title="Reset zoom to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(1.75, Number((zoom + 0.15).toFixed(2))))}
              disabled={zoom >= 1.75}
              className="min-h-[44px] flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <ZoomIn className="w-4 h-4" />
              In
            </button>
          </div>
        </div>

        {/* Hints */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Hints
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                handleRevealLetter();
                setShowMobileMenu(false);
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Eye className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Reveal Current Letter
            </button>
            <button
              type="button"
              onClick={() => {
                handleRevealWord();
                setShowMobileMenu(false);
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Lightbulb className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Reveal Current Word
            </button>
            <button
              type="button"
              onClick={() => {
                handleCheckGrid();
                setShowMobileMenu(false);
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Check Wrong Letters
            </button>
          </div>
        </div>

        {/* Keyboard Mode */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Keyboard
          </div>
          <button
            type="button"
            onClick={() => {
              const next = keyboardMode === 'builtin' ? 'system' : 'builtin';
              onKeyboardModeChange(next);
              setShowMobileMenu(false);
            }}
            className="w-full flex items-center justify-between rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <span className="flex items-center gap-2.5">
              <Keyboard className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{keyboardMode === 'builtin' ? 'Inbuilt Minimal Keys' : 'Phone / System Keys'}</span>
            </span>
            <span style={{ color: 'var(--accent)' }}>Switch</span>
          </button>
        </div>

        {/* Puzzle Actions */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Puzzle Actions
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setShowMobileMenu(false);
                setShowResetModal(true);
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--danger)',
              }}
            >
              <RotateCcw className="w-4 h-4" />
              Reset This Puzzle
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMobileMenu(false);
                persist(cells, revealedCells, completed, hintsUsed, true);
                onBackToPuzzles();
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              All Puzzles in {category.name}
            </button>
          </div>
        </div>
      </MobileMenuDrawer>

      {/* Floating Back & Forth Controls */}
      <FloatingNavControls
        onStepBox={stepBox}
        onStepClue={stepClue}
        bottomOffsetPx={floatingNavBottomOffset}
      />
    </div>
  );
};
