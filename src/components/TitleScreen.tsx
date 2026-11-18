import React, { useEffect, useState } from 'react';
import { ArrowRight, Grid3X3, Info, Menu, Play, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { CATEGORIES, getCategoryMeta } from '../data';
import { LastPlayedRef, ThemeId } from '../types/crossword';
import { playKeyTap, playPuzzleComplete } from '../utils/sound';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePicker } from './ThemePicker';

interface TitleScreenProps {
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  totalSolved: number;
  totalPuzzles: number;
  lastPlayed: LastPlayedRef | null;
  onBrowseCategories: () => void;
  onQuickPlayCategory: (categoryId: string) => void;
  onResumeLast: (ref: LastPlayedRef) => void;
  onOpenBackup?: () => void;
  onOpenAbout?: () => void;
}

const MINI_SOLUTION: (string | null)[][] = [
  ['G', 'A', 'M', 'E'],
  ['R', null, null, 'X'],
  ['I', 'D', 'E', 'A'],
  ['D', null, null, 'M'],
];

const MINI_NUMBERS: Record<string, number> = {
  '0,0': 1,
  '0,3': 2,
  '2,0': 3,
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  theme,
  onThemeChange,
  soundEnabled,
  onToggleSound,
  totalSolved,
  totalPuzzles,
  lastPlayed,
  onBrowseCategories,
  onQuickPlayCategory,
  onResumeLast,
  onOpenBackup,
  onOpenAbout,
}) => {
  const [miniCells, setMiniCells] = useState<Record<string, string>>({
    '0,0': 'G',
    '0,1': 'A',
    '0,2': 'M',
    '0,3': 'E',
    '1,0': 'R',
    '2,0': 'I',
    '3,0': 'D',
  });
  const [miniSelected, setMiniSelected] = useState<{ r: number; c: number } | null>(null);
  const [miniDir, setMiniDir] = useState<'across' | 'down'>('across');
  const [miniSolved, setMiniSolved] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const lastMeta = lastPlayed ? getCategoryMeta(lastPlayed.categoryId) : undefined;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (miniSelected) {
        if (e.key === 'Escape') {
          setMiniSelected(null);
          return;
        }
        if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          const ch = e.key.toUpperCase();
          const next = { ...miniCells, [`${miniSelected.r},${miniSelected.c}`]: ch };
          setMiniCells(next);
          playKeyTap(soundEnabled);

          // Advance in mini grid
          const dr = miniDir === 'down' ? 1 : 0;
          const dc = miniDir === 'across' ? 1 : 0;
          const nr = miniSelected.r + dr;
          const nc = miniSelected.c + dc;
          if (nr < 4 && nc < 4 && MINI_SOLUTION[nr][nc] !== null) {
            setMiniSelected({ r: nr, c: nc });
          }

          // Check solved
          let allMatch = true;
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              if (MINI_SOLUTION[r][c] && next[`${r},${c}`] !== MINI_SOLUTION[r][c]) {
                allMatch = false;
              }
            }
          }
          if (allMatch && !miniSolved) {
            setMiniSolved(true);
            playPuzzleComplete(soundEnabled);
          }
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          const curKey = `${miniSelected.r},${miniSelected.c}`;
          const next = { ...miniCells };
          const dr = miniDir === 'down' ? 1 : 0;
          const dc = miniDir === 'across' ? 1 : 0;
          const pr = miniSelected.r - dr;
          const pc = miniSelected.c - dc;
          const hasPrev = pr >= 0 && pc >= 0 && MINI_SOLUTION[pr][pc] !== null;

          if (next[curKey]) {
            delete next[curKey];
            if (hasPrev) setMiniSelected({ r: pr, c: pc });
          } else if (hasPrev) {
            delete next[`${pr},${pc}`];
            setMiniSelected({ r: pr, c: pc });
          }

          setMiniCells(next);
          setMiniSolved(false);
          return;
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'A') {
          e.preventDefault();
          onBrowseCategories();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [miniSelected, miniCells, miniDir, miniSolved, soundEnabled, onBrowseCategories]);

  const handleMiniClick = (r: number, c: number) => {
    if (MINI_SOLUTION[r][c] === null) return;
    if (miniSelected && miniSelected.r === r && miniSelected.c === c) {
      const hasAcross =
        (c > 0 && MINI_SOLUTION[r][c - 1] !== null) ||
        (c < 3 && MINI_SOLUTION[r][c + 1] !== null);
      const hasDown =
        (r > 0 && MINI_SOLUTION[r - 1][c] !== null) ||
        (r < 3 && MINI_SOLUTION[r + 1][c] !== null);
      if (hasAcross && hasDown) {
        setMiniDir((d) => (d === 'across' ? 'down' : 'across'));
      }
    } else {
      setMiniSelected({ r, c });
      const hasAcross =
        (c > 0 && MINI_SOLUTION[r][c - 1] !== null) ||
        (c < 3 && MINI_SOLUTION[r][c + 1] !== null);
      const hasDown =
        (r > 0 && MINI_SOLUTION[r - 1][c] !== null) ||
        (r < 3 && MINI_SOLUTION[r + 1][c] !== null);
      if (miniDir === 'across' && !hasAcross && hasDown) setMiniDir('down');
      if (miniDir === 'down' && !hasDown && hasAcross) setMiniDir('across');
    }
  };

  const activeMiniClue = (() => {
    if (!miniSelected) return 'Tap any tile in this sample puzzle to try it out';
    const { r, c } = miniSelected;
    if (miniDir === 'across' && r === 0) return '1 Across · Interactive pastime (4)';
    if (miniDir === 'across' && r === 2) return '3 Across · Flash of inspiration (4)';
    if (miniDir === 'down' && c === 0) return '1 Down · Intersecting crossword matrix (4)';
    if (miniDir === 'down' && c === 3) return '2 Down · Final school test (4)';
    return 'Tap a highlighted letter';
  })();

  return (
    <div
      className="min-h-[100dvh] flex flex-col justify-between px-3.5 sm:px-8 py-2 sm:py-5 transition-colors duration-150"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Minimal Utility Row */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0 sm:w-8 sm:h-8"
          >
            <rect x="2" y="2" width="13" height="13" rx="2.5" fill="var(--text-primary)" />
            <rect x="17" y="2" width="13" height="13" rx="2.5" fill="var(--accent)" />
            <rect x="2" y="17" width="13" height="13" rx="2.5" fill="var(--border-cell)" />
            <rect x="17" y="17" width="13" height="13" rx="2.5" fill="var(--text-primary)" />
            <text x="8.5" y="11.5" textAnchor="middle" fill="var(--bg-canvas)" fontSize="9" fontWeight="700">C</text>
            <text x="23.5" y="11.5" textAnchor="middle" fill="var(--accent-fg)" fontSize="9" fontWeight="700">Y</text>
          </svg>
          <span className="font-display text-base sm:text-xl font-bold tracking-tight whitespace-nowrap">
            Crossly
          </span>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setShowMobileMenu(true)}
          className="md:hidden inline-flex items-center justify-center rounded-lg border min-w-[38px] min-h-[38px] px-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Desktop Controls */}
        <div className="hidden md:flex items-center gap-2">
          <PWAInstallButton />
          {onOpenBackup && (
            <button
              type="button"
              onClick={onOpenBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border min-h-[40px] px-3 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Progress Vault & Backup"
            >
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
              <span>Backup</span>
            </button>
          )}
          {onOpenAbout && (
            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex items-center gap-1.5 rounded-lg border min-h-[40px] px-3 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="About Crossly"
            >
              <Info className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>About</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2.5 transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Sound On' : 'Sound Off'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <ThemePicker theme={theme} onChange={onThemeChange} />
        </div>
      </div>

      {/* Main Title Centerpiece */}
      <main className="max-w-6xl w-full mx-auto my-auto py-1.5 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-2.5 sm:space-y-6">
          <div className="text-[11px] sm:text-xs font-medium flex flex-wrap items-center gap-1.5 sm:gap-2" style={{ color: 'var(--text-muted)' }}>
            <span>100% Offline</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{CATEGORIES.length} Collections</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{totalPuzzles.toLocaleString()} Puzzles</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{totalSolved} Solved</span>
          </div>

          <h1
            className="font-display font-bold tracking-tight leading-[1.1] sm:leading-[1.08]"
            style={{ fontSize: 'clamp(1.4rem, 5.2vw, 4rem)', textWrap: 'balance' }}
          >
            Classic crosswords built for calm focus.
          </h1>

          <p className="sm:hidden text-xs leading-snug max-w-md" style={{ color: 'var(--text-secondary)' }}>
            50+ unique puzzles across {CATEGORIES.length} categories—Science, Movies, Marvel, WWE & more—plus Easy, Normal & Hard general tiers.
          </p>

          <p className="hidden sm:block text-lg leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
            Solve 50 themed puzzles in every category—from Science, History, and Astronomy to Movies,
            Marvel, WWE, Mark Rober, and Veritasium—plus Easy, Normal, and Hard general editions.
          </p>

          <div
            className={
              lastPlayed && lastMeta
                ? 'grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1'
                : 'flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-3 pt-0.5 sm:pt-1'
            }
          >
            <button
              type="button"
              onClick={onBrowseCategories}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3.5 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-base font-semibold transition-transform active:scale-[0.98] whitespace-nowrap min-h-[40px] sm:min-h-[46px] cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
              <span className="sm:hidden">All Categories</span>
              <span className="hidden sm:inline">Browse All Categories</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>

            {lastPlayed && lastMeta && (
              <button
                type="button"
                onClick={() => onResumeLast(lastPlayed)}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl border px-3 py-2.5 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[40px] sm:min-h-[46px] cursor-pointer min-w-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="truncate">
                  <span className="sm:hidden">Resume #{lastPlayed.puzzleNumber}</span>
                  <span className="hidden sm:inline">
                    Resume {lastMeta.name} #{lastPlayed.puzzleNumber}
                  </span>
                </span>
              </button>
            )}
          </div>

          {/* Quick Jump to General Difficulty Levels */}
          <div className="pt-0.5 sm:pt-2">
            <div className="text-[11px] sm:text-xs font-medium mb-1.5 sm:mb-2" style={{ color: 'var(--text-muted)' }}>
              <span className="sm:hidden">Quick Start · General (55 each)</span>
              <span className="hidden sm:inline">Quick Start · General Crosswords (55 puzzles each)</span>
            </div>
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2.5">
              {[
                { id: 'general-easy', label: 'Easy' },
                { id: 'general-normal', label: 'Normal' },
                { id: 'general-hard', label: 'Hard' },
              ].map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onQuickPlayCategory(lvl.id)}
                  className="rounded-lg border px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[38px] sm:min-h-[44px] cursor-pointer text-center"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span className="sm:hidden">{lvl.label}</span>
                  <span className="hidden sm:inline">General · {lvl.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Interactive Mini Crossword Centerpiece */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div
            className="w-full max-w-md sm:max-w-sm rounded-2xl border p-2.5 sm:p-6 shadow-sm flex flex-row sm:block items-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {/* Mobile Compact Right-Side Header + Clue Stack (hidden on sm+, shown beside grid on mobile) */}
            <div className="order-2 flex-1 min-w-0 sm:hidden space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Mini Sample Grid
                </span>
                <span className="text-[11px] font-mono-num" style={{ color: miniSolved ? 'var(--success)' : 'var(--text-muted)' }}>
                  {miniSolved ? 'Solved!' : 'Interactive'}
                </span>
              </div>
              <div
                className="text-[11px] font-medium leading-snug rounded-lg px-2.5 py-2"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {activeMiniClue}
              </div>
            </div>

            {/* Desktop Header + Clue */}
            <div className="hidden sm:flex items-center justify-between mb-3">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Mini Sample Grid
              </span>
              <span className="text-xs font-mono-num" style={{ color: miniSolved ? 'var(--success)' : 'var(--text-muted)' }}>
                {miniSolved ? 'Solved!' : 'Interactive'}
              </span>
            </div>

            <div
              className="hidden sm:flex text-xs font-medium rounded-lg px-3 py-2 mb-4 min-h-[36px] items-center"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {activeMiniClue}
            </div>

            <div className="order-1 shrink-0 grid grid-cols-4 gap-1 sm:gap-1.5 w-[124px] sm:w-auto sm:max-w-[256px] sm:mx-auto">
              {MINI_SOLUTION.map((row, r) =>
                row.map((sol, c) => {
                  const key = `${r},${c}`;
                  if (sol === null) {
                    return (
                      <div
                        key={key}
                        className="aspect-square rounded-[4px] sm:rounded-md"
                        style={{ backgroundColor: 'var(--bg-cell-block)' }}
                      />
                    );
                  }
                  const isSelected = miniSelected?.r === r && miniSelected?.c === c;
                  const inWord =
                    miniSelected &&
                    ((miniDir === 'across' && miniSelected.r === r) ||
                      (miniDir === 'down' && miniSelected.c === c));
                  const val = miniCells[key] ?? '';
                  const num = MINI_NUMBERS[key];

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleMiniClick(r, c)}
                      className="relative aspect-square rounded-[4px] sm:rounded-md border flex items-center justify-center text-sm sm:text-xl font-bold select-none transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isSelected
                          ? 'var(--bg-cell-active)'
                          : inWord
                          ? 'var(--bg-word-active)'
                          : 'var(--bg-cell)',
                        borderColor: isSelected ? 'var(--accent)' : 'var(--border-cell)',
                        color: isSelected ? 'var(--text-cell-active)' : 'var(--text-primary)',
                      }}
                    >
                      {num && (
                        <span
                          className="absolute top-0.5 left-0.5 sm:left-1 text-[8px] sm:text-[10px] font-semibold leading-none"
                          style={{
                            color: isSelected ? 'var(--text-cell-active)' : 'var(--text-muted)',
                          }}
                        >
                          {num}
                        </span>
                      )}
                      {val}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Single Flat Control-Hint Line */}
      <footer className="max-w-6xl w-full mx-auto pt-1 sm:pt-2 text-center">
        <p className="text-[10px] sm:text-xs" style={{ color: 'var(--text-muted)' }}>
          Tap cell to select · Tap again to toggle Across/Down · 100% offline
        </p>
      </footer>

      {/* Mobile Hamburger Menu */}
      <MobileMenuDrawer
        open={showMobileMenu}
        onClose={() => setShowMobileMenu(false)}
        title="Crossly"
        subtitle={`${totalSolved} / ${totalPuzzles.toLocaleString()} puzzles solved`}
        theme={theme}
        onThemeChange={onThemeChange}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        onOpenBackup={onOpenBackup}
        onOpenAbout={onOpenAbout}
      >
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Navigate
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setShowMobileMenu(false);
                onBrowseCategories();
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Grid3X3 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Browse All Categories
            </button>
            {lastPlayed && lastMeta && (
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onResumeLast(lastPlayed);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <RotateCcw className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Resume {lastMeta.name} #{lastPlayed.puzzleNumber}
              </button>
            )}
          </div>
          <div className="pt-1">
            <PWAInstallButton />
          </div>
        </div>
      </MobileMenuDrawer>
    </div>
  );
};
