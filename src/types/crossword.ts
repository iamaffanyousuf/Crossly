export type ThemeId = 'paper' | 'sepia' | 'slate' | 'obsidian';

export type KeyboardMode = 'builtin' | 'system';

export type Direction = 'across' | 'down';

export type CategoryGroup = 'general' | 'popular' | 'knowledge' | 'special';

export interface WordEntry {
  word: string;
  clue: string;
}

export interface CategoryMeta {
  id: string;
  name: string;
  group: CategoryGroup;
  subtitle: string;
  puzzleCount: number;
  difficulty?: 'easy' | 'normal' | 'hard';
}

export interface PlacedClue {
  number: number;
  direction: Direction;
  word: string;
  clue: string;
  row: number;
  col: number;
  length: number;
}

export interface GridCell {
  row: number;
  col: number;
  solution: string | null; // null = black block
  number?: number;
  acrossNumber?: number;
  downNumber?: number;
}

export interface CrosswordPuzzle {
  id: string;
  categoryId: string;
  puzzleNumber: number; // 1-based
  rows: number;
  cols: number;
  grid: GridCell[][];
  acrossClues: PlacedClue[];
  downClues: PlacedClue[];
  wordCount: number;
  prefilled: Record<string, string>;
}

export interface PuzzleProgress {
  cells: Record<string, string>; // "r,c" => "A"
  revealedCells?: Record<string, boolean>;
  completed: boolean;
  completedAt?: number;
  elapsedSeconds: number;
  hintsUsed: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: ThemeId;
  keyboardMode: KeyboardMode;
  soundEnabled: boolean;
  zoom: number;
}

export interface LastPlayedRef {
  categoryId: string;
  puzzleNumber: number;
}
