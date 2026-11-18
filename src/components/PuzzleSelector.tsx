import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Menu,
  Play,
  RotateCcw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CategoryMeta, PuzzleProgress, ThemeId } from '../types/crossword';
import { getCategoryProgressSummary, getPuzzleKey } from '../utils/storage';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { ThemePicker } from './ThemePicker';

interface PuzzleSelectorProps {
  category: CategoryMeta;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  allProgress: Record<string, PuzzleProgress>;
  onSelectPuzzle: (puzzleNumber: number) => void;
  onResetPuzzle: (categoryId: string, puzzleNumber: number) => void;
  onResetCategory: (categoryId: string) => void;
  onBack: () => void;
  onOpenBackup?: () => void;
  onOpenAbout?: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PuzzleSelector: React.FC<PuzzleSelectorProps> = ({
  category,
  theme,
  onThemeChange,
  soundEnabled,
  onToggleSound,
  allProgress,
  onSelectPuzzle,
  onResetPuzzle,
  onResetCategory,
  onBack,
  onOpenBackup,
  onOpenAbout,
}) => {
  const [confirmResetCategory, setConfirmResetCategory] = useState(false);
  const [confirmResetSingle, setConfirmResetSingle] = useState<number | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const { completedCount, inProgressCount } = getCategoryProgressSummary(
    category.id,
    allProgress
  );

  // Find first non-completed puzzle
  let nextUnsolved = 1;
  for (let n = 1; n <= category.puzzleCount; n++) {
    const p = allProgress[getPuzzleKey(category.id, n)];
    if (!p?.completed) {
      nextUnsolved = n;
      break;
    }
  }

  const numbers = Array.from({ length: category.puzzleCount }, (_, i) => i + 1);

  return (
    <div
      className="min-h-screen pb-14 transition-colors duration-150"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b px-3 sm:px-6 py-2.5 sm:py-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        }}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2.5 cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
              aria-label="Back to categories"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-xl font-bold truncate">
                {category.name}
              </h1>
              <p className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {category.subtitle}
              </p>
            </div>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setShowMobileMenu(true)}
            className="md:hidden inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2 cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
            }}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Controls */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border min-h-[40px] px-3 text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                }}
                title="Progress Vault & Backup"
              >
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
                <span>Backup</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2.5 cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <ThemePicker theme={theme} onChange={onThemeChange} compact />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-5 sm:space-y-6">
        {/* Summary & Actions Bar */}
        <div
          className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="space-y-1">
            <div className="text-sm font-semibold font-mono-num">
              {completedCount} / {category.puzzleCount} Puzzles Completed
            </div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {inProgressCount > 0
                ? `${inProgressCount} puzzle${inProgressCount === 1 ? '' : 's'} in progress · Progress auto-saves locally`
                : 'Select any puzzle below to begin · Progress auto-saves locally'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(completedCount > 0 || inProgressCount > 0) && (
              <button
                type="button"
                onClick={() => setConfirmResetCategory(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Category
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectPuzzle(nextUnsolved)}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Play Puzzle #{nextUnsolved}
            </button>
          </div>
        </div>

        {/* Numbered Puzzles Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3">
          {numbers.map((num) => {
            const prog = allProgress[getPuzzleKey(category.id, num)];
            const isCompleted = Boolean(prog?.completed);
            const filledCount = prog ? Object.keys(prog.cells).length : 0;
            const isInProgress = !isCompleted && filledCount > 0;

            return (
              <div
                key={num}
                className="relative rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors"
                style={{
                  backgroundColor: isCompleted
                    ? 'var(--success-soft)'
                    : isInProgress
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface)',
                  borderColor: isCompleted
                    ? 'var(--success)'
                    : isInProgress
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectPuzzle(num)}
                  className="text-left space-y-1.5 cursor-pointer w-full"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono-num text-base font-bold">#{num}</span>
                    {isCompleted && (
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        style={{ color: 'var(--success)' }}
                      />
                    )}
                    {isInProgress && (
                      <Clock
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--accent)' }}
                      />
                    )}
                  </div>
                  <div
                    className="text-xs font-medium"
                    style={{
                      color: isCompleted
                        ? 'var(--success)'
                        : isInProgress
                        ? 'var(--accent)'
                        : 'var(--text-muted)',
                    }}
                  >
                    {isCompleted
                      ? `Solved · ${formatTime(prog.elapsedSeconds)}`
                      : isInProgress
                      ? `Resume · ${formatTime(prog.elapsedSeconds)}`
                      : 'New'}
                  </div>
                </button>

                {(isCompleted || isInProgress) && (
                  <div className="pt-1 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => setConfirmResetSingle(num)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                      title={`Reset Puzzle #${num}`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {/* Reset Category Confirmation */}
      {confirmResetCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="w-full max-w-sm rounded-2xl border p-6 shadow-xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <h3 className="text-base font-bold">Reset {category.name}?</h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              All {category.puzzleCount} puzzles in this category will be reset so you can replay them.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetCategory(false)}
                className="px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetCategory(category.id);
                  setConfirmResetCategory(false);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Reset All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Single Puzzle Confirmation */}
      {confirmResetSingle !== null && (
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
              Reset {category.name} #{confirmResetSingle}?
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Clear all filled letters and completion status for Puzzle #{confirmResetSingle}?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetSingle(null)}
                className="px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetPuzzle(category.id, confirmResetSingle);
                  setConfirmResetSingle(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Reset Puzzle
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Hamburger Menu */}
      <MobileMenuDrawer
        open={showMobileMenu}
        onClose={() => setShowMobileMenu(false)}
        title={category.name}
        subtitle={`${completedCount}/${category.puzzleCount} completed`}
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
            Category Actions
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                setShowMobileMenu(false);
                onSelectPuzzle(nextUnsolved);
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <Play className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              Play Next Unsolved (#{nextUnsolved})
            </button>
            {(completedCount > 0 || inProgressCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  setConfirmResetCategory(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--danger)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
                Reset Category Progress
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowMobileMenu(false);
                onBack();
              }}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              All Categories
            </button>
          </div>
        </div>
      </MobileMenuDrawer>
    </div>
  );
};
