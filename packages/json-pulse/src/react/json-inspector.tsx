import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { computeDiff } from '../core/diff.js';
import {
  collectAllExpandablePaths,
  createInitialExpandedPaths,
  flattenTree,
} from '../core/flatten.js';
import { searchTree } from '../core/search.js';
import { StreamingJsonParser } from '../core/streaming-parser.js';
import type { DiffEntry, FlatRow, JsonNode, ParseResult } from '../core/types.js';
import { fromValue, toValue } from '../core/value.js';
import { InspectorRow } from './row.js';
import type { JsonInspectorProps } from './types.js';
import { useVirtualizer } from './use-virtualizer.js';

function copyToClipboard(text: string): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
  } catch {
    // Ignore clipboard restrictions in non-secure / headless contexts
  }
}

function serializeCopyValue(node: JsonNode): string {
  const val = toValue(node);
  if (typeof val === 'string') {
    return val;
  }
  return JSON.stringify(val, null, 2) ?? String(val);
}

/**
 * DevTools-grade streaming JSON inspector for React 19.
 *
 * Supports both static JS values (`value`) and live partial/streaming JSON strings (`partial`),
 * with built-in zero-dependency virtualization, DevTools diff flashes, full-tree search (`/`),
 * and keyboard navigation (`↑/↓/←/→`, `c`, `p`, `Esc`).
 */
export function JsonInspector({
  value,
  partial,
  expandDepth = 2,
  highlightChanges = true,
  flashDurationMs = 900,
  virtualized = true,
  rowHeight = 24,
  overscan = 10,
  height = 420,
  searchable = true,
  showToolbar = true,
  theme = 'auto',
  followStream = false,
  sortKeys = false,
  maxPreviewChars = 64,
  renderValue,
  onCopyValue,
  onCopyPath,
  onSelect,
  onStatsChange,
  'aria-label': ariaLabel = 'JSON Inspector',
  className,
  style,
  ref,
}: JsonInspectorProps) {
  const parserRef = useRef<StreamingJsonParser | null>(null);
  const treeScrollRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Parse `partial` incrementally or convert `value` into a JsonNode tree
  const parseResult: ParseResult = useMemo(() => {
    if (partial !== undefined) {
      if (parserRef.current === null) {
        parserRef.current = new StreamingJsonParser();
      }
      return parserRef.current.update(partial);
    }
    if (value !== undefined) {
      const root = fromValue(value);
      return {
        root,
        status: 'complete',
        totalNodes: root.size,
        activePath: null,
        bytesParsed: 0,
      };
    }
    return {
      root: null,
      status: 'empty',
      totalNodes: 0,
      activePath: null,
      bytesParsed: 0,
    };
  }, [partial, value]);

  const { root, status, activePath } = parseResult;

  // 2. Expansion state with smart one-time auto-expand for newly streamed containers
  const autoExpandedRef = useRef<Set<string>>(new Set());
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => {
    const initial = createInitialExpandedPaths(root, expandDepth);
    autoExpandedRef.current = new Set(initial);
    return initial;
  });

  useEffect(() => {
    if (root === null) {
      autoExpandedRef.current.clear();
      setExpandedPaths(new Set());
      return;
    }

    const candidates = createInitialExpandedPaths(root, expandDepth);
    let hasNew = false;
    for (const path of candidates) {
      if (!autoExpandedRef.current.has(path)) {
        hasNew = true;
        break;
      }
    }
    if (!hasNew) {
      return;
    }

    setExpandedPaths((prev) => {
      const next = new Set(prev);
      for (const path of candidates) {
        if (!autoExpandedRef.current.has(path)) {
          autoExpandedRef.current.add(path);
          next.add(path);
        }
      }
      return next;
    });
  }, [root, expandDepth]);

  // 3. Structural DevTools diff flashes with automatic expiry
  const prevRootRef = useRef<JsonNode | null>(root);
  const diffGenRef = useRef<number>(0);
  const diffTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const [diffMap, setDiffMap] = useState<ReadonlyMap<string, DiffEntry>>(
    () => new Map(),
  );

  useEffect(() => {
    const prevRoot = prevRootRef.current;
    prevRootRef.current = root;

    if (!highlightChanges || prevRoot === null || root === null || prevRoot === root) {
      return;
    }

    const nextGen = ++diffGenRef.current;
    const changes = computeDiff(prevRoot, root, nextGen);
    if (changes.size === 0) {
      return;
    }

    setDiffMap((prev) => {
      const merged = new Map(prev);
      for (const [path, entry] of changes) {
        merged.set(path, entry);
      }
      return merged;
    });

    const timer = setTimeout(() => {
      diffTimersRef.current.delete(timer);
      setDiffMap((prev) => {
        let changed = false;
        const next = new Map(prev);
        for (const [path, entry] of next) {
          if (entry.generation <= nextGen) {
            next.delete(path);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, flashDurationMs);

    diffTimersRef.current.add(timer);
  }, [root, highlightChanges, flashDurationMs]);

  useEffect(() => {
    return () => {
      for (const timer of diffTimersRef.current) {
        clearTimeout(timer);
      }
      diffTimersRef.current.clear();
    };
  }, []);

  // 4. Search state (deferred so typing in `/` never freezes 100k+ node trees)
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [filterMatchesOnly, setFilterMatchesOnly] = useState(false);
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);

  const searchResult = useMemo(
    () =>
      searchable && deferredSearchQuery.length > 0
        ? searchTree(root, deferredSearchQuery)
        : null,
    [root, searchable, deferredSearchQuery],
  );

  const matches = searchResult?.matches ?? [];
  const activeMatch =
    matches.length > 0 ? matches[activeMatchIndex % matches.length] : undefined;

  // 5. Flat visible rows
  const flatResult = useMemo(
    () =>
      flattenTree(root, expandedPaths, {
        filterPaths:
          filterMatchesOnly && searchResult && deferredSearchQuery.length > 0
            ? searchResult.matchedBranchPaths
            : null,
        maxPreviewChars,
        sortKeys,
      }),
    [
      root,
      expandedPaths,
      filterMatchesOnly,
      searchResult,
      deferredSearchQuery,
      maxPreviewChars,
      sortKeys,
    ],
  );

  const { rows, indexByPath, totalNodes } = flatResult;

  // 6. Selection, copy feedback toast, and long-string inspector popover
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [inspectedString, setInspectedString] = useState<{
    path: string;
    value: string;
  } | null>(null);

  const showFeedback = useCallback((message: string) => {
    setFeedback(message);
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // 7. Virtualizer
  const fallbackHeight = typeof height === 'number' ? height : 420;
  const virtualizer = useVirtualizer({
    count: rows.length,
    rowHeight,
    overscan,
    enabled: virtualized,
    fallbackHeight,
    scrollRef: treeScrollRef,
  });

  const visibleSlice = rows.slice(virtualizer.startIndex, virtualizer.endIndex);

  // Report live stats for demos/telemetry
  useEffect(() => {
    onStatsChange?.({
      totalNodes,
      visibleRows: rows.length,
      renderedRows: visibleSlice.length,
      status,
    });
  }, [onStatsChange, totalNodes, rows.length, visibleSlice.length, status]);

  // Pending scroll target (used when expanding ancestors to reveal a search match)
  const pendingScrollPathRef = useRef<{
    path: string;
    align: 'nearest' | 'center' | 'start';
  } | null>(null);

  useEffect(() => {
    const pending = pendingScrollPathRef.current;
    if (!pending) {
      return;
    }
    const idx = indexByPath.get(pending.path);
    if (idx !== undefined) {
      virtualizer.scrollToIndex(idx, pending.align);
      pendingScrollPathRef.current = null;
    }
  }, [indexByPath, virtualizer]);

  // Smart followStream: pauses automatically when the user scrolls up, resumes at bottom
  const followPausedRef = useRef(false);
  const lastAutoScrollTopRef = useRef<number | null>(null);
  const isEmptyRoot = root === null;

  useEffect(() => {
    if (!followStream || isEmptyRoot) {
      followPausedRef.current = false;
      lastAutoScrollTopRef.current = null;
    }
  }, [followStream, isEmptyRoot]);

  const handleViewportScroll = useCallback(() => {
    virtualizer.onScroll();
    if (!followStream) {
      return;
    }
    const el = treeScrollRef.current;
    if (!el) {
      return;
    }
    const currentTop = el.scrollTop;
    if (
      lastAutoScrollTopRef.current !== null &&
      Math.abs(currentTop - lastAutoScrollTopRef.current) <= 1
    ) {
      lastAutoScrollTopRef.current = null;
      return;
    }
    lastAutoScrollTopRef.current = null;

    const viewHeight = el.clientHeight > 0 ? el.clientHeight : fallbackHeight;
    const contentHeight = Math.max(el.scrollHeight, virtualizer.totalHeight);
    followPausedRef.current = contentHeight - (currentTop + viewHeight) > rowHeight;
  }, [virtualizer, followStream, fallbackHeight, rowHeight]);

  // Optional followStream auto-scroll
  useEffect(() => {
    if (!followStream || followPausedRef.current || status !== 'streaming' || !activePath) {
      return;
    }
    const idx = indexByPath.get(activePath);
    if (idx !== undefined) {
      const el = treeScrollRef.current;
      const prevTop = el?.scrollTop ?? 0;
      virtualizer.scrollToIndex(idx, 'nearest');
      if (el && el.scrollTop !== prevTop) {
        lastAutoScrollTopRef.current = el.scrollTop;
      }
    }
  }, [followStream, status, activePath, indexByPath, virtualizer]);

  // Jump to a specific search match (auto-expands collapsed ancestors!)
  const focusMatchAt = useCallback(
    (index: number, matchList = matches) => {
      if (matchList.length === 0) {
        return;
      }
      const normalized = ((index % matchList.length) + matchList.length) % matchList.length;
      const target = matchList[normalized]!;
      setActiveMatchIndex(normalized);
      setSelectedPath(target.path);

      if (target.ancestorPaths.length > 0) {
        setExpandedPaths((prev) => {
          let needsUpdate = false;
          for (const ancestor of target.ancestorPaths) {
            if (!prev.has(ancestor)) {
              needsUpdate = true;
              break;
            }
          }
          if (!needsUpdate) {
            return prev;
          }
          const next = new Set(prev);
          for (const ancestor of target.ancestorPaths) {
            next.add(ancestor);
          }
          return next;
        });
      }

      const existingIdx = indexByPath.get(target.path);
      if (existingIdx !== undefined) {
        virtualizer.scrollToIndex(existingIdx, 'center');
      } else {
        pendingScrollPathRef.current = { path: target.path, align: 'center' };
      }
    },
    [matches, indexByPath, virtualizer],
  );

  // Reset stale selection / popover cleanly when document changes or selected path disappears
  const prevQueryRef = useRef<string>('');
  useEffect(() => {
    if (selectedPath !== null && !indexByPath.has(selectedPath)) {
      if (deferredSearchQuery !== prevQueryRef.current && matches.length > 0) {
        return;
      }
      setSelectedPath(null);
      onSelect?.(null, null);
    }
  }, [selectedPath, indexByPath, onSelect, deferredSearchQuery, matches.length]);

  useEffect(() => {
    if (inspectedString !== null && (root === null || !indexByPath.has(inspectedString.path))) {
      setInspectedString(null);
    }
  }, [inspectedString, root, indexByPath]);

  useEffect(() => {
    if (root === null) {
      pendingScrollPathRef.current = null;
    }
  }, [root]);

  // Auto-jump to first match when deferred search query changes
  useEffect(() => {
    if (deferredSearchQuery === prevQueryRef.current) {
      return;
    }
    prevQueryRef.current = deferredSearchQuery;
    if (deferredSearchQuery.length > 0 && matches.length > 0) {
      focusMatchAt(0, matches);
    } else {
      setActiveMatchIndex(0);
    }
  }, [deferredSearchQuery, matches, focusMatchAt]);

  // Selection & row callbacks
  const handleSelectPath = useCallback(
    (path: string | null) => {
      setSelectedPath(path);
      if (onSelect) {
        if (path === null) {
          onSelect(null, null);
        } else {
          const idx = indexByPath.get(path);
          onSelect(path, idx !== undefined ? rows[idx]!.node : null);
        }
      }
    },
    [indexByPath, onSelect, rows],
  );

  const handleRowSelect = useCallback(
    (path: string) => {
      handleSelectPath(path);
      const viewport = treeScrollRef.current;
      if (viewport && typeof document !== 'undefined' && document.activeElement !== viewport) {
        viewport.focus({ preventScroll: true });
      }
    },
    [handleSelectPath],
  );

  const handleTogglePath = useCallback((path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const handleCopyValue = useCallback(
    (row: FlatRow) => {
      const text = serializeCopyValue(row.node);
      copyToClipboard(text);
      onCopyValue?.(toValue(row.node), row.id);
      showFeedback('Copied value');
    },
    [onCopyValue, showFeedback],
  );

  const handleCopyPath = useCallback(
    (path: string) => {
      copyToClipboard(path);
      onCopyPath?.(path);
      showFeedback(`Copied ${path}`);
    },
    [onCopyPath, showFeedback],
  );

  const handleInspectString = useCallback((path: string, val: string) => {
    setInspectedString({ path, value: val });
  }, []);

  const openSearch = useCallback(() => {
    if (!searchable) {
      return;
    }
    setIsSearchOpen(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, [searchable]);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
    setSearchQuery('');
    setFilterMatchesOnly(false);
    setActiveMatchIndex(0);
    treeScrollRef.current?.focus();
  }, []);

  const handleCopyAll = useCallback(() => {
    if (root === null) {
      return;
    }
    const val = toValue(root);
    const text = JSON.stringify(val, null, 2) ?? String(val);
    copyToClipboard(text);
    onCopyValue?.(val, root.path);
    showFeedback('Copied JSON');
  }, [root, onCopyValue, showFeedback]);

  const handleExpandAll = useCallback(() => {
    setExpandedPaths(collectAllExpandablePaths(root));
  }, [root]);

  const handleCollapseAll = useCallback(() => {
    // Keep root expanded when depth >= 1 feels nicer, or collapse all to root
    setExpandedPaths(new Set());
  }, []);

  // 8. DevTools Keyboard Navigation
  const handleTreeKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      // Allow Cmd/Ctrl+F or `/` to open search
      if (searchable && (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f'))) {
        e.preventDefault();
        openSearch();
        return;
      }

      if (e.key === 'Escape') {
        if (inspectedString) {
          e.preventDefault();
          setInspectedString(null);
          return;
        }
        if (isSearchOpen) {
          e.preventDefault();
          closeSearch();
          return;
        }
        return;
      }

      if (rows.length === 0) {
        return;
      }

      const currentIdx =
        selectedPath !== null ? (indexByPath.get(selectedPath) ?? -1) : -1;
      const currentRow = currentIdx >= 0 ? rows[currentIdx] : undefined;

      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault();
          const nextIdx = currentIdx < 0 ? 0 : Math.min(rows.length - 1, currentIdx + 1);
          const nextRow = rows[nextIdx]!;
          handleSelectPath(nextRow.id);
          virtualizer.scrollToIndex(nextIdx, 'nearest');
          break;
        }
        case 'ArrowUp': {
          e.preventDefault();
          const prevIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
          const prevRow = rows[prevIdx]!;
          handleSelectPath(prevRow.id);
          virtualizer.scrollToIndex(prevIdx, 'nearest');
          break;
        }
        case 'Home': {
          e.preventDefault();
          const first = rows[0]!;
          handleSelectPath(first.id);
          virtualizer.scrollToIndex(0, 'start');
          break;
        }
        case 'End': {
          e.preventDefault();
          const lastIdx = rows.length - 1;
          const last = rows[lastIdx]!;
          handleSelectPath(last.id);
          virtualizer.scrollToIndex(lastIdx, 'nearest');
          break;
        }
        case 'ArrowRight': {
          if (!currentRow) {
            return;
          }
          e.preventDefault();
          if (currentRow.isExpandable && !currentRow.isExpanded) {
            handleTogglePath(currentRow.id);
          } else if (currentRow.isExpanded && currentIdx + 1 < rows.length) {
            const firstChild = rows[currentIdx + 1]!;
            if (firstChild.parentPath === currentRow.id) {
              handleSelectPath(firstChild.id);
              virtualizer.scrollToIndex(currentIdx + 1, 'nearest');
            }
          }
          break;
        }
        case 'ArrowLeft': {
          if (!currentRow) {
            return;
          }
          e.preventDefault();
          if (currentRow.isExpandable && currentRow.isExpanded) {
            handleTogglePath(currentRow.id);
          } else if (currentRow.parentPath !== null) {
            const parentIdx = indexByPath.get(currentRow.parentPath);
            if (parentIdx !== undefined) {
              handleSelectPath(currentRow.parentPath);
              virtualizer.scrollToIndex(parentIdx, 'nearest');
            }
          }
          break;
        }
        case 'Enter':
        case ' ': {
          if (!currentRow || !currentRow.isExpandable) {
            return;
          }
          e.preventDefault();
          handleTogglePath(currentRow.id);
          break;
        }
        case 'c': {
          if (e.metaKey || e.ctrlKey || e.altKey || !currentRow || currentRow.isPendingKey) {
            return;
          }
          e.preventDefault();
          handleCopyValue(currentRow);
          break;
        }
        case 'p': {
          if (e.metaKey || e.ctrlKey || e.altKey || !currentRow || currentRow.isPendingKey) {
            return;
          }
          e.preventDefault();
          handleCopyPath(currentRow.id);
          break;
        }
      }
    },
    [
      searchable,
      openSearch,
      inspectedString,
      isSearchOpen,
      closeSearch,
      rows,
      selectedPath,
      indexByPath,
      handleSelectPath,
      virtualizer,
      handleTogglePath,
      handleCopyValue,
      handleCopyPath,
    ],
  );

  const handleSearchKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearch();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (matches.length > 0) {
          focusMatchAt(e.shiftKey ? activeMatchIndex - 1 : activeMatchIndex + 1);
        }
      }
    },
    [closeSearch, matches.length, focusMatchAt, activeMatchIndex],
  );

  const rootClassName = className ? `jp-root ${className}` : 'jp-root';
  const themeAttr = theme === 'auto' ? undefined : theme;
  const viewportStyle = virtualized
    ? { height: typeof height === 'number' ? `${height}px` : height }
    : undefined;

  return (
    <div
      ref={ref}
      className={rootClassName}
      data-jp-theme={themeAttr}
      data-jp-status={status}
      style={style}
    >
      {/* Compact DevTools Toolbar */}
      {showToolbar && (
        <div className="jp-toolbar">
          <div className="jp-toolbar-left">
            <span className={`jp-status-pill jp-status-${status}`}>
              <span className="jp-status-dot" aria-hidden="true" />
              {status === 'streaming'
                ? 'Streaming'
                : status === 'repaired'
                  ? 'Repaired'
                  : status === 'empty'
                    ? 'Empty'
                    : 'Ready'}
            </span>
            <span className="jp-meta">
              {totalNodes.toLocaleString()} {totalNodes === 1 ? 'node' : 'nodes'}
            </span>
            {feedback && (
              <span className="jp-feedback" role="status" aria-live="polite">
                {feedback}
              </span>
            )}
          </div>

          <div className="jp-toolbar-right">
            {searchable && (
              <button
                type="button"
                className="jp-tool-btn"
                onClick={openSearch}
                title="Search keys & values [/]"
              >
                Search <kbd className="jp-kbd">/</kbd>
              </button>
            )}
            <button
              type="button"
              className="jp-tool-btn"
              onClick={handleCopyAll}
              disabled={root === null}
              title="Copy full JSON"
            >
              Copy
            </button>
            <button
              type="button"
              className="jp-tool-btn"
              onClick={handleExpandAll}
              title="Expand all nodes"
            >
              Expand
            </button>
            <button
              type="button"
              className="jp-tool-btn"
              onClick={handleCollapseAll}
              title="Collapse all nodes"
            >
              Collapse
            </button>
          </div>
        </div>
      )}

      {/* Search Bar */}
      {searchable && isSearchOpen && (
        <div className="jp-search-bar" role="search">
          <input
            ref={searchInputRef}
            type="text"
            className="jp-search-input"
            placeholder="Search keys or values…"
            aria-label="Search JSON keys and values"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          <span className="jp-search-count" aria-live="polite">
            {deferredSearchQuery.length === 0
              ? ''
              : matches.length === 0
                ? '0 matches'
                : `${(activeMatchIndex % matches.length) + 1} / ${matches.length}`}
          </span>
          <button
            type="button"
            className="jp-tool-btn"
            disabled={matches.length === 0}
            onClick={() => focusMatchAt(activeMatchIndex - 1)}
            aria-label="Previous match"
            title="Previous match [Shift+Enter]"
          >
            ↑
          </button>
          <button
            type="button"
            className="jp-tool-btn"
            disabled={matches.length === 0}
            onClick={() => focusMatchAt(activeMatchIndex + 1)}
            aria-label="Next match"
            title="Next match [Enter]"
          >
            ↓
          </button>
          <button
            type="button"
            className={
              filterMatchesOnly
                ? 'jp-tool-btn jp-tool-btn-active'
                : 'jp-tool-btn'
            }
            onClick={() => setFilterMatchesOnly((v) => !v)}
            aria-pressed={filterMatchesOnly}
            title="Show only matching branches"
          >
            Filter
          </button>
          <button
            type="button"
            className="jp-tool-btn"
            onClick={closeSearch}
            aria-label="Close search"
            title="Close search [Esc]"
          >
            ✕
          </button>
        </div>
      )}

      {/* Virtualized Tree Viewport */}
      <div
        ref={treeScrollRef}
        role="tree"
        aria-label={ariaLabel}
        tabIndex={0}
        className="jp-viewport"
        style={viewportStyle}
        onScroll={handleViewportScroll}
        onKeyDown={handleTreeKeyDown}
      >
        {rows.length === 0 ? (
          <div className="jp-empty">
            {deferredSearchQuery.length > 0 && filterMatchesOnly
              ? `No nodes match "${deferredSearchQuery}"`
              : 'Waiting for JSON…'}
          </div>
        ) : (
          <div
            className="jp-canvas"
            style={virtualized ? { height: virtualizer.totalHeight } : undefined}
          >
            <div
              className="jp-window"
              style={
                virtualized
                  ? { transform: `translateY(${virtualizer.offsetY}px)` }
                  : undefined
              }
            >
              {visibleSlice.map((row) => {
                const match = searchResult?.matchByPath.get(row.id);
                return (
                  <InspectorRow
                    key={row.id}
                    row={row}
                    rowHeight={rowHeight}
                    isSelected={selectedPath === row.id}
                    isActiveStream={status === 'streaming' && activePath === row.id}
                    diffEntry={diffMap.get(row.id)}
                    searchMatch={match}
                    isActiveMatch={activeMatch?.path === row.id}
                    renderValue={renderValue}
                    onSelect={handleRowSelect}
                    onToggle={handleTogglePath}
                    onCopyValue={handleCopyValue}
                    onCopyPath={handleCopyPath}
                    onInspectString={handleInspectString}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Long / Multiline String Inspector Overlay */}
      {inspectedString && (
        <div
          className="jp-popover-backdrop"
          onClick={() => setInspectedString(null)}
        >
          <div
            className="jp-popover"
            role="dialog"
            aria-label={`Full string at ${inspectedString.path}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="jp-popover-head">
              <span className="jp-popover-path">{inspectedString.path}</span>
              <div className="jp-toolbar-right">
                <button
                  type="button"
                  className="jp-tool-btn"
                  onClick={() => {
                    copyToClipboard(inspectedString.value);
                    onCopyValue?.(inspectedString.value, inspectedString.path);
                    showFeedback('Copied string');
                  }}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className="jp-tool-btn"
                  onClick={() => setInspectedString(null)}
                  aria-label="Close string preview"
                >
                  ✕
                </button>
              </div>
            </div>
            <pre className="jp-popover-body">{inspectedString.value}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
