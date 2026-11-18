import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Home,
  Info,
  Menu,
  RotateCcw,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data';
import { CategoryGroup, CategoryMeta, PuzzleProgress, ThemeId } from '../types/crossword';
import { getCategoryProgressSummary } from '../utils/storage';
import { MobileMenuDrawer } from './MobileMenuDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePicker } from './ThemePicker';

interface CategoryBrowserProps {
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  allProgress: Record<string, PuzzleProgress>;
  onSelectCategory: (categoryId: string) => void;
  onResetCategory: (categoryId: string) => void;
  onBackToTitle: () => void;
  onOpenBackup?: () => void;
  onOpenAbout?: () => void;
}

type FilterTab = 'all' | CategoryGroup;

export const CategoryBrowser: React.FC<CategoryBrowserProps> = ({
  theme,
  onThemeChange,
  soundEnabled,
  onToggleSound,
  allProgress,
  onSelectCategory,
  onResetCategory,
  onBackToTitle,
  onOpenBackup,
  onOpenAbout,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');
  const [confirmResetCat, setConfirmResetCat] = useState<CategoryMeta | null>(null);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const generalCategories = useMemo(
    () => CATEGORIES.filter((c) => c.group === 'general'),
    []
  );

  const themedCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CATEGORIES.filter((c) => {
      if (c.group === 'general') return false;
      if (filter !== 'all' && filter !== 'general' && c.group !== filter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q)
      );
    });
  }, [search, filter]);

  const totalStats = useMemo(() => {
    let solved = 0;
    let total = 0;
    for (const c of CATEGORIES) {
      total += c.puzzleCount;
      solved += getCategoryProgressSummary(c.id, allProgress).completedCount;
    }
    return { solved, total };
  }, [allProgress]);

  const showGeneral = filter === 'all' || filter === 'general';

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
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToTitle}
              className="inline-flex items-center justify-center rounded-lg border min-w-[40px] min-h-[40px] px-2.5 transition-colors cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
              aria-label="Back to title screen"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-xl font-bold truncate">
                Crossword Collections
              </h1>
              <div className="text-[11px] sm:text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {totalStats.solved} / {totalStats.total.toLocaleString()} Solved
              </div>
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
            <PWAInstallButton />
            {onOpenBackup && (
              <button
                type="button"
                onClick={onOpenBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border min-h-[40px] px-3 text-xs font-semibold transition-colors cursor-pointer"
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
            {onOpenAbout && (
              <button
                type="button"
                onClick={onOpenAbout}
                className="inline-flex items-center gap-1.5 rounded-lg border min-h-[40px] px-3 text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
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

      <main className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-6 sm:space-y-8">
        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories (Marvel, Physics, Mark Rober...)"
              className="w-full rounded-xl border pl-10 pr-9 py-2.5 text-sm outline-none focus-visible:ring-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto scrollbar-none"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'general', label: 'General' },
              { id: 'popular', label: 'Popular' },
              { id: 'special', label: 'Creators & STEM' },
              { id: 'knowledge', label: 'Knowledge' },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as FilterTab)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* General Crosswords Section */}
        {showGeneral && !search.trim() && (
          <section aria-labelledby="general-heading" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 id="general-heading" className="font-display text-lg font-bold">
                General Crosswords
              </h2>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                3 difficulty tiers · 55 puzzles each
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {generalCategories.map((cat) => {
                const { completedCount, inProgressCount } = getCategoryProgressSummary(
                  cat.id,
                  allProgress
                );
                const pct = Math.round((completedCount / cat.puzzleCount) * 100);
                const hasAnyProgress = completedCount > 0 || inProgressCount > 0;

                return (
                  <div
                    key={cat.id}
                    className="rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className="text-left space-y-1.5 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold group-hover:underline">
                          {cat.name}
                        </span>
                        <span
                          className="text-xs font-mono-num"
                          style={{ color: 'var(--accent)' }}
                        >
                          {completedCount}/{cat.puzzleCount}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {cat.subtitle}
                      </p>
                    </button>

                    <div className="space-y-2.5">
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span style={{ color: 'var(--text-muted)' }}>
                          {completedCount} solved · {inProgressCount} active
                        </span>
                        <div className="flex items-center gap-2">
                          {hasAnyProgress && (
                            <button
                              type="button"
                              onClick={() => setConfirmResetCat(cat)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer"
                              style={{ color: 'var(--text-muted)' }}
                              title={`Reset ${cat.name} progress`}
                            >
                              <RotateCcw className="w-3 h-3" />
                              Reset
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectCategory(cat.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-fg)',
                            }}
                          >
                            Play
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Themed Categories Grid */}
        {filter !== 'general' && (
          <section aria-labelledby="categories-heading" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 id="categories-heading" className="font-display text-lg font-bold">
                {filter === 'all'
                  ? 'All Categories'
                  : filter === 'popular'
                  ? 'Popular & Culture'
                  : filter === 'special'
                  ? 'Creators & STEM Specials'
                  : 'Knowledge, Arts & Everyday'}
              </h2>
              <span className="text-xs font-mono-num" style={{ color: 'var(--text-muted)' }}>
                {themedCategories.length} categories · 50 puzzles each
              </span>
            </div>

            {themedCategories.length === 0 ? (
              <div
                className="rounded-xl border p-8 text-center text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                No categories matched “{search}”.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {themedCategories.map((cat) => {
                  const { completedCount, inProgressCount } = getCategoryProgressSummary(
                    cat.id,
                    allProgress
                  );
                  const pct = Math.round((completedCount / cat.puzzleCount) * 100);
                  const hasAnyProgress = completedCount > 0 || inProgressCount > 0;
                  const allDone = completedCount === cat.puzzleCount;

                  return (
                    <div
                      key={cat.id}
                      className="rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectCategory(cat.id)}
                        className="text-left space-y-1 cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm sm:text-base font-bold group-hover:underline truncate">
                            {cat.name}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 text-xs font-mono-num shrink-0"
                            style={{
                              color: allDone ? 'var(--success)' : 'var(--text-secondary)',
                            }}
                          >
                            {allDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {completedCount}/{cat.puzzleCount}
                          </span>
                        </div>
                        <p
                          className="text-xs leading-relaxed line-clamp-1"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {cat.subtitle}
                        </p>
                      </button>

                      <div className="space-y-2">
                        <div
                          className="h-1 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: allDone ? 'var(--success)' : 'var(--accent)',
                            }}
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                            {completedCount} solved{inProgressCount > 0 ? ` · ${inProgressCount} active` : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {hasAnyProgress && (
                              <button
                                type="button"
                                onClick={() => setConfirmResetCat(cat)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer"
                                style={{ color: 'var(--text-muted)' }}
                                title={`Reset ${cat.name} progress`}
                              >
                                <RotateCcw className="w-3 h-3" />
                                Reset
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectCategory(cat.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Reset Category Confirmation Modal */}
      {confirmResetCat && (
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
              Reset {confirmResetCat.name}?
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              This will clear all saved progress and completed records for every puzzle in{' '}
              <strong>{confirmResetCat.name}</strong> so you can replay them from scratch.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetCat(null)}
                className="px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetCategory(confirmResetCat.id);
                  setConfirmResetCat(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Reset Category
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Hamburger Menu */}
      <MobileMenuDrawer
        open={showMobileMenu}
        onClose={() => setShowMobileMenu(false)}
        title="Crossly Collections"
        subtitle={`${totalStats.solved} / ${totalStats.total.toLocaleString()} solved`}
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
            Quick Filter
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'general', label: 'General' },
              { id: 'popular', label: 'Popular' },
              { id: 'special', label: 'STEM & Creators' },
              { id: 'knowledge', label: 'Knowledge' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id as FilterTab);
                  setShowMobileMenu(false);
                }}
                className="rounded-xl border px-3 min-h-[44px] text-xs font-semibold text-left cursor-pointer"
                style={{
                  backgroundColor: filter === tab.id ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                  borderColor: filter === tab.id ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setShowMobileMenu(false);
              onBackToTitle();
            }}
            className="w-full flex items-center gap-2.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold text-left cursor-pointer mt-2"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <Home className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            Home Screen
          </button>
          <div className="pt-1">
            <PWAInstallButton />
          </div>
        </div>
      </MobileMenuDrawer>
    </div>
  );
};
