import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Delete,
  GripHorizontal,
  Move,
  Pin,
} from 'lucide-react';
import { loadKeyboardLayout, saveKeyboardLayout } from '../utils/storage';

interface BuiltinKeyboardProps {
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onToggleDirection: () => void;
  canToggleDirection: boolean;
  onLayoutChange?: (info: { floating: boolean; collapsed: boolean; height: number }) => void;
}

const ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['TOGGLE', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const DRAG_THRESHOLD_PX = 6;

export const BuiltinKeyboard: React.FC<BuiltinKeyboardProps> = React.memo(
  ({ onLetter, onBackspace, onToggleDirection, canToggleDirection, onLayoutChange }) => {
    const initialLayoutRef = useRef<ReturnType<typeof loadKeyboardLayout> | null>(null);
    if (initialLayoutRef.current === null) {
      initialLayoutRef.current = loadKeyboardLayout();
    }
    const [isFloating, setIsFloating] = useState(() => initialLayoutRef.current!.isFloating);
    const [collapsed, setCollapsed] = useState(() => initialLayoutRef.current!.collapsed);
    const [offset, setOffset] = useState<{ x: number; y: number }>(
      () => initialLayoutRef.current!.offset
    );
    const panelRef = useRef<HTMLDivElement>(null);
    const offsetRef = useRef(offset);
    offsetRef.current = offset;
    const isFloatingRef = useRef(isFloating);
    isFloatingRef.current = isFloating;
    const collapsedRef = useRef(collapsed);
    collapsedRef.current = collapsed;

    const suppressClickRef = useRef(false);
    const suppressTimerRef = useRef<number | null>(null);
    const cleanupDragListenersRef = useRef<(() => void) | null>(null);

    const clampOffset = useCallback((nx: number, ny: number) => {
      const el = panelRef.current;
      if (!el || typeof window === 'undefined') return { x: nx, y: ny };
      const rect = el.getBoundingClientRect();
      const baseLeft = (window.innerWidth - rect.width) / 2;
      const baseTop = window.innerHeight - rect.height - 8;
      const minX = -baseLeft + 4;
      const maxX = window.innerWidth - rect.width - baseLeft - 4;
      const minY = -baseTop + 8;
      const maxY = window.innerHeight - rect.height - baseTop - 4;
      return {
        x: Math.min(Math.max(nx, Math.min(minX, maxX)), Math.max(minX, maxX)),
        y: Math.min(Math.max(ny, Math.min(minY, maxY)), Math.max(minY, maxY)),
      };
    }, []);

    const lastReportedRef = useRef<{
      floating: boolean;
      collapsed: boolean;
      height: number;
    } | null>(null);

    useEffect(() => {
      const el = panelRef.current;
      if (!el || !onLayoutChange) return;
      const report = () => {
        const h = Math.round(el.getBoundingClientRect().height);
        const prev = lastReportedRef.current;
        if (
          prev &&
          prev.floating === isFloating &&
          prev.collapsed === collapsed &&
          prev.height === h
        ) {
          return;
        }
        const next = { floating: isFloating, collapsed, height: h };
        lastReportedRef.current = next;
        onLayoutChange(next);
      };
      report();
      if (typeof ResizeObserver === 'undefined') return;
      const obs = new ResizeObserver(report);
      obs.observe(el);
      return () => obs.disconnect();
    }, [isFloating, collapsed, onLayoutChange]);

    useEffect(() => {
      if (!isFloating) return;
      setOffset((prev) => {
        const next = clampOffset(prev.x, prev.y);
        return next.x === prev.x && next.y === prev.y ? prev : next;
      });
    }, [isFloating, collapsed, clampOffset]);

    useEffect(() => {
      if (!isFloating) return;
      const onResize = () => {
        setOffset((prev) => {
          const next = clampOffset(prev.x, prev.y);
          return next.x === prev.x && next.y === prev.y ? prev : next;
        });
      };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }, [isFloating, clampOffset]);

    useEffect(() => {
      return () => {
        cleanupDragListenersRef.current?.();
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
      };
    }, []);

    const startDragSession = (e: React.PointerEvent<HTMLDivElement>, immediate: boolean) => {
      if (!isFloating) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      // Clean up any previous drag session
      cleanupDragListenersRef.current?.();

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = offsetRef.current.x;
      const origY = offsetRef.current.y;
      let lastOffset = { x: origX, y: origY };
      let moved = immediate;

      if (immediate) {
        e.preventDefault();
      }

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved) {
          if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
          moved = true;
          suppressClickRef.current = true;
        }
        lastOffset = clampOffset(origX + dx, origY + dy);
        setOffset(lastOffset);
      };

      const finish = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        cleanup();
        if (moved) {
          saveKeyboardLayout({
            isFloating: isFloatingRef.current,
            collapsed: collapsedRef.current,
            offset: lastOffset,
          });
          suppressClickRef.current = true;
          if (suppressTimerRef.current !== null) {
            window.clearTimeout(suppressTimerRef.current);
          }
          suppressTimerRef.current = window.setTimeout(() => {
            suppressClickRef.current = false;
            suppressTimerRef.current = null;
          }, 80);
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        cleanupDragListenersRef.current = null;
      };

      cleanupDragListenersRef.current = cleanup;
      window.addEventListener('pointermove', handleMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    };

    const handlePanelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isFloating) return;
      const target = e.target as HTMLElement;
      // Top handle bar drags immediately; anywhere else on panel drags after threshold
      const isHandle = Boolean(target.closest('[data-drag-handle="true"]'));
      const isControlButton = Boolean(target.closest('[data-no-drag="true"]'));
      if (isControlButton) return;
      startDragSession(e, isHandle && !target.closest('button'));
    };

    const runAction = (fn: () => void) => {
      if (suppressClickRef.current) return;
      fn();
    };

    const containerStyle: React.CSSProperties = isFloating
      ? {
          position: 'fixed',
          bottom: 'max(8px, env(safe-area-inset-bottom))',
          left: '50%',
          width: 'min(calc(100vw - 24px), 520px)',
          transform: `translate3d(calc(-50% + ${offset.x}px), ${offset.y}px, 0)`,
          zIndex: 45,
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          touchAction: 'none',
        }
      : {
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-subtle)',
        };

    return (
      <div
        ref={panelRef}
        onPointerDown={handlePanelPointerDown}
        className={`select-none rounded-2xl border ${
          isFloating
            ? 'shadow-2xl px-1.5 py-1.5 sm:px-2 sm:py-2'
            : 'w-full max-w-xl mx-auto px-1.5 py-1.5 shrink-0'
        }`}
        style={containerStyle}
        role="group"
        aria-label="Inbuilt keyboard"
      >
        {/* Drag & Dock Handle Bar */}
        <div
          data-drag-handle="true"
          className={`flex items-center justify-between px-1.5 py-1 min-h-[30px] ${
            isFloating ? 'cursor-grab active:cursor-grabbing touch-none' : ''
          }`}
        >
          <div
            className="flex items-center gap-1.5 text-[11px] font-medium pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          >
            <GripHorizontal className="w-4 h-4" />
            <span>{isFloating ? 'Drag keyboard' : 'Docked keyboard'}</span>
          </div>

          <div className="flex items-center gap-1" data-no-drag="true">
            {isFloating && (offset.x !== 0 || offset.y !== 0) && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const nextOffset = { x: 0, y: 0 };
                  setOffset(nextOffset);
                  saveKeyboardLayout({
                    isFloating: isFloatingRef.current,
                    collapsed: collapsedRef.current,
                    offset: nextOffset,
                  });
                }}
                className="px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                title="Re-center keyboard"
              >
                Center
              </button>
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const nextFloating = !isFloatingRef.current;
                const nextOffset = { x: 0, y: 0 };
                setIsFloating(nextFloating);
                setOffset(nextOffset);
                setCollapsed(false);
                saveKeyboardLayout({
                  isFloating: nextFloating,
                  collapsed: false,
                  offset: nextOffset,
                });
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
              title={isFloating ? 'Dock keyboard below grid' : 'Float keyboard'}
            >
              {isFloating ? (
                <>
                  <Pin className="w-3 h-3" />
                  Dock
                </>
              ) : (
                <>
                  <Move className="w-3 h-3" />
                  Float
                </>
              )}
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const nextCollapsed = !collapsedRef.current;
                setCollapsed(nextCollapsed);
                saveKeyboardLayout({
                  isFloating: isFloatingRef.current,
                  collapsed: nextCollapsed,
                  offset: offsetRef.current,
                });
              }}
              className="p-1 rounded-md cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label={collapsed ? 'Expand keyboard' : 'Minimize keyboard'}
              title={collapsed ? 'Expand keyboard' : 'Minimize keyboard'}
            >
              {collapsed ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Minimal QWERTY Keys (no hints or predictions) */}
        {!collapsed && (
          <div className="flex flex-col gap-1 sm:gap-1.5 pt-0.5">
            {ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
                {row.map((key) => {
                  if (key === 'BACK') {
                    return (
                      <button
                        key={key}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => runAction(onBackspace)}
                        className="flex-1 max-w-[56px] h-[38px] sm:h-[44px] rounded-lg border flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--key-border)',
                          color: 'var(--text-primary)',
                        }}
                        aria-label="Backspace"
                        title="Delete and move to previous box"
                      >
                        <Delete className="w-4 h-4 sm:w-5 sm:h-5" />
                      </button>
                    );
                  }

                  if (key === 'TOGGLE') {
                    return (
                      <button
                        key={key}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => runAction(onToggleDirection)}
                        disabled={!canToggleDirection}
                        className="flex-1 max-w-[56px] h-[38px] sm:h-[44px] rounded-lg border flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer disabled:opacity-40"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--key-border)',
                          color: 'var(--text-primary)',
                        }}
                        aria-label="Switch Across or Down"
                        title="Switch Across / Down"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                      </button>
                    );
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => runAction(() => onLetter(key))}
                      className="flex-1 max-w-[46px] h-[38px] sm:h-[44px] rounded-lg border text-[13px] sm:text-base font-bold flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                      style={{
                        backgroundColor: 'var(--key-bg)',
                        borderColor: 'var(--key-border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);
