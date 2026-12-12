import { useCallback, useEffect, useState, type RefObject } from 'react';

export interface VirtualizerOptions {
  readonly count: number;
  readonly rowHeight: number;
  readonly overscan: number;
  readonly enabled: boolean;
  readonly fallbackHeight: number;
  readonly scrollRef: RefObject<HTMLDivElement | null>;
}

export interface VirtualizerResult {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly totalHeight: number;
  readonly offsetY: number;
  readonly onScroll: () => void;
  readonly scrollToIndex: (
    index: number,
    align?: 'nearest' | 'center' | 'start',
  ) => void;
}

interface VisibleRange {
  start: number;
  end: number;
}

function computeRange(
  scrollTop: number,
  viewportHeight: number,
  count: number,
  rowHeight: number,
  overscan: number,
): VisibleRange {
  if (count <= 0) {
    return { start: 0, end: 0 };
  }
  const safeHeight = viewportHeight > 0 ? viewportHeight : 420;
  const firstVisible = Math.floor(scrollTop / rowHeight);
  const visibleCount = Math.ceil(safeHeight / rowHeight);
  const start = Math.max(0, firstVisible - overscan);
  const end = Math.min(count, firstVisible + visibleCount + overscan);
  return { start, end };
}

/**
 * Zero-dependency fixed-row-height virtualizer.
 * Only triggers a React state update when the integer visible range `[start, end)`
 * actually changes, keeping sub-row scroll ticks at zero React re-renders.
 */
export function useVirtualizer({
  count,
  rowHeight,
  overscan,
  enabled,
  fallbackHeight,
  scrollRef,
}: VirtualizerOptions): VirtualizerResult {
  const [viewportHeight, setViewportHeight] = useState<number>(fallbackHeight);
  const [scrollTop, setScrollTop] = useState<number>(0);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const el = scrollRef.current;
    if (!el) {
      return;
    }

    const syncHeight = () => {
      const next = el.clientHeight;
      if (next > 0) {
        setViewportHeight((prev) => (prev === next ? prev : next));
      }
    };

    syncHeight();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, scrollRef]);

  // Keep local range state so minor pixel scrolls inside the same row don't re-render
  const currentRange = enabled
    ? computeRange(scrollTop, viewportHeight, count, rowHeight, overscan)
    : { start: 0, end: count };

  const onScroll = useCallback(() => {
    if (!enabled) {
      return;
    }
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const nextScrollTop = el.scrollTop;
    setScrollTop((prev) => {
      const prevR = computeRange(prev, viewportHeight, count, rowHeight, overscan);
      const nextR = computeRange(nextScrollTop, viewportHeight, count, rowHeight, overscan);
      if (prevR.start === nextR.start && prevR.end === nextR.end) {
        return prev;
      }
      return nextScrollTop;
    });
  }, [count, enabled, overscan, rowHeight, scrollRef, viewportHeight]);

  const scrollToIndex = useCallback(
    (index: number, align: 'nearest' | 'center' | 'start' = 'nearest') => {
      const el = scrollRef.current;
      if (!el || count <= 0) {
        return;
      }
      const clamped = Math.max(0, Math.min(count - 1, index));
      const itemTop = clamped * rowHeight;
      const itemBottom = itemTop + rowHeight;
      const viewHeight = el.clientHeight > 0 ? el.clientHeight : viewportHeight;
      const curTop = el.scrollTop;
      const curBottom = curTop + viewHeight;

      let targetTop = curTop;
      if (align === 'center') {
        targetTop = Math.max(0, itemTop - viewHeight / 2 + rowHeight / 2);
      } else if (align === 'start') {
        targetTop = itemTop;
      } else {
        if (itemTop < curTop) {
          targetTop = itemTop;
        } else if (itemBottom > curBottom) {
          targetTop = itemBottom - viewHeight;
        }
      }

      if (targetTop !== curTop) {
        el.scrollTop = targetTop;
        setScrollTop(targetTop);
      }
    },
    [count, rowHeight, scrollRef, viewportHeight],
  );

  return {
    startIndex: currentRange.start,
    endIndex: currentRange.end,
    totalHeight: count * rowHeight,
    offsetY: currentRange.start * rowHeight,
    onScroll,
    scrollToIndex,
  };
}
