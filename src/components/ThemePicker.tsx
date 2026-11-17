import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check } from 'lucide-react';
import { ThemeId } from '../types/crossword';

export const THEME_OPTIONS: {
  id: ThemeId;
  label: string;
  mode: 'Light' | 'Dark';
  swatchBg: string;
  swatchInk: string;
}[] = [
  { id: 'paper', label: 'Paper Light', mode: 'Light', swatchBg: '#f7f7f5', swatchInk: '#1d4ed8' },
  { id: 'sepia', label: 'Warm Sepia', mode: 'Light', swatchBg: '#f4efe6', swatchInk: '#9a3412' },
  { id: 'slate', label: 'Midnight Slate', mode: 'Dark', swatchBg: '#0f172a', swatchInk: '#38bdf8' },
  { id: 'obsidian', label: 'Obsidian Dark', mode: 'Dark', swatchBg: '#09090b', swatchInk: '#34d399' },
];

interface ThemePickerProps {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
  compact?: boolean;
}

export const ThemePicker: React.FC<ThemePickerProps> = ({ theme, onChange, compact = false }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const current = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
        aria-label="Choose color theme"
        title="Theme options"
      >
        <Palette className="w-4 h-4 shrink-0" />
        {!compact && <span>{current.label}</span>}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-52 rounded-xl border p-1.5 shadow-xl z-50"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            Reading Themes
          </div>
          {THEME_OPTIONS.map((opt) => {
            const active = opt.id === theme;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className="w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-subtle)' : 'transparent',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 rounded-sm border shrink-0 flex items-center justify-center"
                    style={{
                      backgroundColor: opt.swatchBg,
                      borderColor: 'var(--border-cell)',
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: opt.swatchInk }}
                    />
                  </span>
                  <span>{opt.label}</span>
                </span>
                <span className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {opt.mode}
                  {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
