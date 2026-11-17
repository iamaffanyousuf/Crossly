import { useCallback, useEffect, useMemo, useState } from 'react';
import { CategoryBrowser } from './components/CategoryBrowser';
import { CrosswordGame } from './components/CrosswordGame';
import { PuzzleSelector } from './components/PuzzleSelector';
import { TitleScreen } from './components/TitleScreen';
import { CATEGORIES, getCategoryMeta } from './data';
import {
  AppSettings,
  KeyboardMode,
  LastPlayedRef,
  PuzzleProgress,
  ThemeId,
} from './types/crossword';
import {
  getCategoryProgressSummary,
  getPuzzleKey,
  loadAllProgress,
  loadLastPlayed,
  loadSettings,
  resetCategoryProgress,
  resetPuzzleProgress,
  saveLastPlayed,
  savePuzzleProgress,
  saveSettings,
} from './utils/storage';

type ScreenView =
  | { view: 'title' }
  | { view: 'categories' }
  | { view: 'puzzles'; categoryId: string }
  | { view: 'playing'; categoryId: string; puzzleNumber: number };

const THEME_META_COLORS: Record<ThemeId, { color: string; isDark: boolean }> = {
  paper: { color: '#f7f7f5', isDark: false },
  sepia: { color: '#f4efe6', isDark: false },
  slate: { color: '#0f172a', isDark: true },
  obsidian: { color: '#09090b', isDark: true },
};

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [allProgress, setAllProgress] = useState<Record<string, PuzzleProgress>>(() =>
    loadAllProgress()
  );
  const [lastPlayed, setLastPlayed] = useState<LastPlayedRef | null>(() => loadLastPlayed());
  const [screen, setScreen] = useState<ScreenView>({ view: 'title' });

  // Sync theme attribute, .dark class, and mobile theme-color meta
  useEffect(() => {
    const root = document.documentElement;
    const info = THEME_META_COLORS[settings.theme] ?? THEME_META_COLORS.paper;
    root.setAttribute('data-theme', settings.theme);
    if (info.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', info.color);
    }
  }, [settings.theme]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleThemeChange = useCallback(
    (theme: ThemeId) => updateSettings({ theme }),
    [updateSettings]
  );

  const handleKeyboardModeChange = useCallback(
    (keyboardMode: KeyboardMode) => updateSettings({ keyboardMode }),
    [updateSettings]
  );

  const handleToggleSound = useCallback(() => {
    updateSettings({ soundEnabled: !settings.soundEnabled });
  }, [settings.soundEnabled, updateSettings]);

  const handleZoomChange = useCallback(
    (zoom: number) => updateSettings({ zoom }),
    [updateSettings]
  );

  const handleSavePuzzleProgress = useCallback(
    (
      categoryId: string,
      puzzleNumber: number,
      progress: PuzzleProgress,
      immediate = false
    ) => {
      savePuzzleProgress(categoryId, puzzleNumber, progress, immediate);
      if (immediate || progress.completed) {
        setAllProgress({ ...loadAllProgress() });
      }
    },
    []
  );

  const handleResetPuzzle = useCallback((categoryId: string, puzzleNumber: number) => {
    resetPuzzleProgress(categoryId, puzzleNumber);
    setAllProgress((prev) => {
      const copy = { ...prev };
      delete copy[getPuzzleKey(categoryId, puzzleNumber)];
      return copy;
    });
  }, []);

  const handleResetCategory = useCallback((categoryId: string) => {
    resetCategoryProgress(categoryId);
    setAllProgress((prev) => {
      const copy = { ...prev };
      const prefix = `${categoryId}:`;
      for (const key of Object.keys(copy)) {
        if (key.startsWith(prefix)) {
          delete copy[key];
        }
      }
      return copy;
    });
  }, []);

  const openPuzzle = useCallback((categoryId: string, puzzleNumber: number) => {
    const ref = { categoryId, puzzleNumber };
    saveLastPlayed(ref);
    setLastPlayed(ref);
    setScreen({ view: 'playing', categoryId, puzzleNumber });
    window.scrollTo({ top: 0 });
  }, []);

  const { totalSolved, totalPuzzles } = useMemo(() => {
    let solved = 0;
    let total = 0;
    for (const c of CATEGORIES) {
      total += c.puzzleCount;
      solved += getCategoryProgressSummary(c.id, allProgress).completedCount;
    }
    return { totalSolved: solved, totalPuzzles: total };
  }, [allProgress]);

  if (screen.view === 'title') {
    return (
      <TitleScreen
        theme={settings.theme}
        onThemeChange={handleThemeChange}
        soundEnabled={settings.soundEnabled}
        onToggleSound={handleToggleSound}
        totalSolved={totalSolved}
        totalPuzzles={totalPuzzles}
        lastPlayed={lastPlayed}
        onBrowseCategories={() => {
          setScreen({ view: 'categories' });
          window.scrollTo({ top: 0 });
        }}
        onQuickPlayCategory={(categoryId) => {
          setScreen({ view: 'puzzles', categoryId });
          window.scrollTo({ top: 0 });
        }}
        onResumeLast={(ref) => openPuzzle(ref.categoryId, ref.puzzleNumber)}
      />
    );
  }

  if (screen.view === 'categories') {
    return (
      <CategoryBrowser
        theme={settings.theme}
        onThemeChange={handleThemeChange}
        soundEnabled={settings.soundEnabled}
        onToggleSound={handleToggleSound}
        allProgress={allProgress}
        onSelectCategory={(categoryId) => {
          setScreen({ view: 'puzzles', categoryId });
          window.scrollTo({ top: 0 });
        }}
        onResetCategory={handleResetCategory}
        onBackToTitle={() => {
          setScreen({ view: 'title' });
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (screen.view === 'puzzles') {
    const category = getCategoryMeta(screen.categoryId) ?? CATEGORIES[0];
    return (
      <PuzzleSelector
        category={category}
        theme={settings.theme}
        onThemeChange={handleThemeChange}
        soundEnabled={settings.soundEnabled}
        onToggleSound={handleToggleSound}
        allProgress={allProgress}
        onSelectPuzzle={(num) => openPuzzle(category.id, num)}
        onResetPuzzle={handleResetPuzzle}
        onResetCategory={handleResetCategory}
        onBack={() => {
          setScreen({ view: 'categories' });
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const activeCategory = getCategoryMeta(screen.categoryId) ?? CATEGORIES[0];
  const initialProg =
    allProgress[getPuzzleKey(activeCategory.id, screen.puzzleNumber)] ?? null;

  return (
    <CrosswordGame
      key={`${activeCategory.id}:${screen.puzzleNumber}`}
      category={activeCategory}
      puzzleNumber={screen.puzzleNumber}
      initialProgress={initialProg}
      theme={settings.theme}
      onThemeChange={handleThemeChange}
      keyboardMode={settings.keyboardMode}
      onKeyboardModeChange={handleKeyboardModeChange}
      soundEnabled={settings.soundEnabled}
      onToggleSound={handleToggleSound}
      zoom={settings.zoom}
      onZoomChange={handleZoomChange}
      onSaveProgress={(prog, immediate) =>
        handleSavePuzzleProgress(activeCategory.id, screen.puzzleNumber, prog, immediate)
      }
      onResetPuzzle={() => handleResetPuzzle(activeCategory.id, screen.puzzleNumber)}
      onSelectPuzzle={(num) => openPuzzle(activeCategory.id, num)}
      onBackToPuzzles={() => {
        setScreen({ view: 'puzzles', categoryId: activeCategory.id });
        window.scrollTo({ top: 0 });
      }}
    />
  );
}
