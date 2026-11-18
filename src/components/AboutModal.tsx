import React, { useEffect, useMemo } from 'react';
import { ExternalLink, Sparkles, X } from 'lucide-react';
import { APP_INFO } from '../config/appInfo';
import { CATEGORIES } from '../data';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

function formatHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const totalPuzzles = useMemo(
    () => CATEGORIES.reduce((sum, cat) => sum + cat.puzzleCount, 0),
    []
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="About Crossly"
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-4 sm:p-6 shadow-2xl space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <svg
              width="36"
              height="36"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2" y="2" width="13" height="13" rx="2.5" fill="var(--text-primary)" />
              <rect x="17" y="2" width="13" height="13" rx="2.5" fill="var(--accent)" />
              <rect x="2" y="17" width="13" height="13" rx="2.5" fill="var(--border-cell)" />
              <rect x="17" y="17" width="13" height="13" rx="2.5" fill="var(--text-primary)" />
              <text x="8.5" y="11.5" textAnchor="middle" fill="var(--bg-canvas)" fontSize="9" fontWeight="700">
                C
              </text>
              <text x="23.5" y="11.5" textAnchor="middle" fill="var(--accent-fg)" fontSize="9" fontWeight="700">
                Y
              </text>
            </svg>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                About {APP_INFO.name}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {APP_INFO.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
            }}
            aria-label="Close about dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Version & Atlas Summary */}
        <div
          className="rounded-xl border p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Version
            </span>
            <span
              className="font-mono-num font-bold px-2 py-0.5 rounded-md border text-[11px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
              }}
            >
              v{APP_INFO.version}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Library
            </span>
            <span className="font-mono-num" style={{ color: 'var(--text-primary)' }}>
              {CATEGORIES.length} Categories · {totalPuzzles.toLocaleString()} Puzzles
            </span>
          </div>
          <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--text-muted)' }}>
            Designed for calm, distraction-free crossword solving—100% offline with automatic multi-vault progress protection.
          </p>
        </div>

        {/* Check Out My Other Apps */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>Check out my other Apps</span>
          </div>

          <div className="space-y-1.5">
            {APP_INFO.otherApps.map((item, idx) => {
              if (!item.url) {
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold truncate">{item.name}</span>
                    </div>
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-md border shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {item.status ?? 'Coming soon'}
                    </span>
                  </div>
                );
              }

              return (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded-md text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--accent)' }}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold truncate">{item.name}</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                        {formatHost(item.url)}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                </a>
              );
            })}
          </div>
        </div>

        {/* My GitHub */}
        <div className="space-y-2">
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Developer
          </div>
          <a
            href={APP_INFO.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-colors"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold">My GitHub</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                  {APP_INFO.githubHandle}
                </div>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          </a>
        </div>
      </div>
    </div>
  );
};
