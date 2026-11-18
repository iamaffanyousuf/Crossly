import React, { useEffect } from 'react';
import { Check, Info, ShieldCheck, Volume2, VolumeX, X } from 'lucide-react';
import { APP_INFO } from '../config/appInfo';
import { ThemeId } from '../types/crossword';
import { THEME_OPTIONS } from './ThemePicker';

interface MobileMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenBackup?: () => void;
  onOpenAbout?: () => void;
  children?: React.ReactNode;
}

export const MobileMenuDrawer: React.FC<MobileMenuDrawerProps> = ({
  open,
  onClose,
  title = 'Menu',
  subtitle,
  theme,
  onThemeChange,
  soundEnabled,
  onToggleSound,
  onOpenBackup,
  onOpenAbout,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] cursor-pointer"
        aria-label="Close menu"
      />

      {/* Slide-in Drawer */}
      <div
        className="relative z-10 w-[min(86vw,320px)] h-full border-l shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* Drawer Header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold truncate">{title}</h2>
            {subtitle && (
              <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {children}

          {(onOpenBackup || onOpenAbout) && (
            <div className="space-y-2">
              <div
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                App & Data
              </div>
              <div className="space-y-1.5">
                {onOpenBackup && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBackup();
                    }}
                    className="w-full flex items-center justify-between rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4" style={{ color: 'var(--success)' }} />
                      <span>Progress Vault & Backup</span>
                    </span>
                    <span style={{ color: 'var(--accent)' }}>Open</span>
                  </button>
                )}
                {onOpenAbout && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAbout();
                    }}
                    className="w-full flex items-center justify-between rounded-xl border px-3.5 min-h-[44px] text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="flex items-center gap-2.5">
                      <Info className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>About Crossly</span>
                    </span>
                    <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      v{APP_INFO.version}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Audio Toggle */}
          <div className="space-y-2">
            <div
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              Audio
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              className="w-full flex items-center justify-between rounded-xl border px-3.5 min-h-[44px] text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="flex items-center gap-2.5">
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                ) : (
                  <VolumeX className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
                )}
                <span>Sound Effects</span>
              </span>
              <span
                className="text-xs font-semibold"
                style={{ color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {soundEnabled ? 'On' : 'Off'}
              </span>
            </button>
          </div>

          {/* Reading Themes */}
          <div className="space-y-2">
            <div
              className="text-[11px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              Reading Theme
            </div>
            <div className="grid grid-cols-2 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onThemeChange(opt.id)}
                    className="flex items-center justify-between gap-2 rounded-xl border px-3 min-h-[44px] text-left text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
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
                      <span className="truncate">{opt.label.split(' ')[0]}</span>
                    </span>
                    {active && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
