import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronsLeft,
  ChevronsRight,
  GripVertical,
} from 'lucide-react';
import { loadNavBarOffset, saveNavBarOffset } from '../utils/storage';

interface FloatingNavControlsProps {
  onStepBox: (delta: -1 | 1) => void;
  onStepClue: (delta: -1 | 1) => void;
  bottomOffsetPx: number;
}

const DRAG_THRESHOLD_PX = 6;

export const FloatingNavControls: React.FC<FloatingNavControlsProps> = React.memo(
  ({ onStepBox, onStepClue, bottomOffsetPx }) => {
    const [offset, setOffset] = useState<{ x: number; y: number }>(() => loadNavBarOffset());
    const barRef = useRef<HTMLDivElement>(null);
    const offsetRef = useRef(offset);
    offsetRef.current = offset;

    const suppressClickRef = useRef(false);
    const suppressTimerRef = useRef<number | null>(null);
    const cleanupDragRef = useRef<(() => void) | null>(null);

    const clampOffset = useCallback(
      (nx: number, ny: number) => {
        const el = barRef.current;
        if (!el || typeof window === 'undefined') return { x: nx, y: ny };
        const rect = el.getBoundingClientRect();
        const baseLeft = window.innerWidth - rect.width - 10;
        const baseTop = window.innerHeight - rect.height - bottomOffsetPx;
        const minX = -baseLeft + 8;
        const maxX = window.innerWidth - rect.width - baseLeft - 8;
        const minY = -baseTop + 8;
        const maxY = window.innerHeight - rect.height - baseTop - 8;
        return {
          x: Math.min(Math.max(nx, Math.min(minX, maxX)), Math.max(minX, maxX)),
          y: Math.min(Math.max(ny, Math.min(minY, maxY)), Math.max(minY, maxY)),
        };
      },
      [bottomOffsetPx]
    );

    useEffect(() => {
      setOffset((prev) => {
        const next = clampOffset(prev.x, prev.y);
        return next.x === prev.x && next.y === prev.y ? prev : next;
      });
    }, [bottomOffsetPx, clampOffset]);

    useEffect(() => {
      const onResize = () =>
        setOffset((prev) => {
          const next = clampOffset(prev.x, prev.y);
          return next.x === prev.x && next.y === prev.y ? prev : next;
        });
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }, [clampOffset]);

    useEffect(() => {
      return () => {
        cleanupDragRef.current?.();
        if (suppressTimerRef.current !== null) {
          window.clearTimeout(suppressTimerRef.current);
        }
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      cleanupDragRef.current?.();

      const target = e.target as HTMLElement;
      const isHandle = Boolean(target.closest('[data-nav-drag-handle="true"]'));
      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = offsetRef.current.x;
      const origY = offsetRef.current.y;
      let lastOffset = { x: origX, y: origY };
      let moved = isHandle;

      if (isHandle) {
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
          saveNavBarOffset(lastOffset);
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
        cleanupDragRef.current = null;
      };

      cleanupDragRef.current = cleanup;
      window.addEventListener('pointermove', handleMove, { passive: true });
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    };

    const runAction = (fn: () => void) => {
      if (suppressClickRef.current) return;
      fn();
    };

    return (
      <div
        ref={barRef}
        onPointerDown={handlePointerDown}
        className="fixed z-45 flex items-center gap-1 rounded-xl border px-1 py-1 sm:px-1.5 sm:py-1.5 shadow-xl select-none"
        style={{
          right: '10px',
          bottom: `calc(${bottomOffsetPx}px + env(safe-area-inset-bottom))`,
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          touchAction: 'none',
        }}
        role="group"
        aria-label="Floating navigation controls"
      >
        {/* Drag Handle */}
        <div
          data-nav-drag-handle="true"
          className="min-w-[26px] min-h-[38px] sm:min-h-[44px] px-1 cursor-grab active:cursor-grabbing touch-none flex items-center justify-center rounded-lg"
          style={{ color: 'var(--text-muted)' }}
          title="Drag Back & Forth bar"
        >
          <GripVertical className="w-4 h-4 pointer-events-none" />
        </div>

        {/* Previous Clue */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runAction(() => onStepClue(-1))}
          className="min-w-[36px] min-h-[38px] sm:min-w-[40px] sm:min-h-[44px] rounded-lg border flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label="Previous clue"
          title="Previous clue"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>

        {/* Back (Previous Box) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runAction(() => onStepBox(-1))}
          className="min-w-[42px] min-h-[38px] sm:min-w-[48px] sm:min-h-[44px] px-2 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer"
          style={{
            backgroundColor: 'var(--key-bg)',
            borderColor: 'var(--key-border)',
            color: 'var(--text-primary)',
          }}
          aria-label="Back to previous box"
          title="Back (previous box)"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Back</span>
        </button>

        {/* Forth (Next Box) */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runAction(() => onStepBox(1))}
          className="min-w-[42px] min-h-[38px] sm:min-w-[48px] sm:min-h-[44px] px-2 sm:px-2.5 rounded-lg border flex items-center justify-center gap-1 text-xs font-semibold active:scale-95 transition-transform duration-75 cursor-pointer"
          style={{
            backgroundColor: 'var(--key-bg)',
            borderColor: 'var(--key-border)',
            color: 'var(--text-primary)',
          }}
          aria-label="Forth to next box"
          title="Forth (next box)"
        >
          <span className="hidden sm:inline">Forth</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {/* Next Clue */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runAction(() => onStepClue(1))}
          className="min-w-[36px] min-h-[38px] sm:min-w-[40px] sm:min-h-[44px] rounded-lg border flex items-center justify-center active:scale-95 transition-transform duration-75 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label="Next clue"
          title="Next clue"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    );
  }
);
