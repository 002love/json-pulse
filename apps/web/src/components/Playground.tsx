import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JsonInspector, type InspectorStats } from 'json-pulse';
import {
  AI_TOOL_CALL_RAW_STREAM,
  PASTE_PRESETS,
  addKeyToLiveState,
  createInitialLiveState,
  generate100kPayload,
  mutateLiveState,
  type LiveFeedState,
  type StressPayload,
} from '../lib/demo-data';
import { PauseIcon, PlayIcon } from './Icons';

export type ScenarioId = 'stream' | 'stress' | 'diff' | 'paste';

interface PlaygroundProps {
  onToast: (message: string) => void;
}

const SCENARIOS: ReadonlyArray<{ id: ScenarioId; label: string }> = [
  { id: 'stream', label: 'Stream' },
  { id: 'stress', label: '108k nodes' },
  { id: 'diff', label: 'Live diff' },
  { id: 'paste', label: 'Paste' },
];

const STREAM_TOTAL = AI_TOOL_CALL_RAW_STREAM.length;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Playground({ onToast }: PlaygroundProps) {
  const [scenario, setScenario] = useState<ScenarioId>('stream');
  const [stats, setStats] = useState<InspectorStats>({
    totalNodes: 0,
    visibleRows: 0,
    renderedRows: 0,
    status: 'empty',
  });
  const [showMobileKeys, setShowMobileKeys] = useState(false);

  const reducedMotion = useMemo(() => prefersReducedMotion(), []);
  const inspectorContainerRef = useRef<HTMLDivElement | null>(null);
  const rawScrollRef = useRef<HTMLPreElement | null>(null);

  // --- Scenario 1: Stream + Byte-by-Byte Timeline Scrubber ---
  const [streamCursor, setStreamCursor] = useState<number>(() =>
    reducedMotion ? STREAM_TOTAL : 36,
  );
  const [streamRunning, setStreamRunning] = useState<boolean>(() => !reducedMotion);
  const [streamRunId, setStreamRunId] = useState<number>(0);

  const isStreamComplete = streamCursor >= STREAM_TOTAL;
  const streamPrefix = useMemo(
    () => AI_TOOL_CALL_RAW_STREAM.slice(0, streamCursor),
    [streamCursor],
  );
  const streamRemaining = useMemo(
    () => AI_TOOL_CALL_RAW_STREAM.slice(streamCursor),
    [streamCursor],
  );

  useEffect(() => {
    if (scenario !== 'stream' || !streamRunning || isStreamComplete) {
      return;
    }
    const timer = window.setInterval(() => {
      setStreamCursor((prev) => {
        const next = Math.min(STREAM_TOTAL, prev + 12);
        if (next >= STREAM_TOTAL) {
          setStreamRunning(false);
        }
        return next;
      });
    }, 36);
    return () => window.clearInterval(timer);
  }, [scenario, streamRunning, isStreamComplete]);

  // Keep the active byte boundary scrolled into view during playback
  useEffect(() => {
    if (scenario !== 'stream' || !rawScrollRef.current) {
      return;
    }
    const el = rawScrollRef.current;
    const ratio = streamCursor / STREAM_TOTAL;
    const targetTop = Math.max(0, el.scrollHeight * ratio - el.clientHeight * 0.65);
    el.scrollTop = targetTop;
  }, [scenario, streamCursor]);

  const handleToggleStream = useCallback(() => {
    if (isStreamComplete) {
      setStreamRunId((n) => n + 1);
      setStreamCursor(12);
      setStreamRunning(true);
      return;
    }
    setStreamRunning((r) => !r);
  }, [isStreamComplete]);

  const handleScrub = useCallback((nextByte: number) => {
    setStreamRunning(false);
    setStreamCursor(nextByte);
  }, []);

  // --- Scenario 2: 108k Stress Test (lazy on first activation) ---
  const stressCacheRef = useRef<{ payload: StressPayload; generationMs: number } | null>(null);
  const stressData = useMemo(() => {
    if (scenario !== 'stress') {
      return stressCacheRef.current;
    }
    if (!stressCacheRef.current) {
      stressCacheRef.current = generate100kPayload(12_000);
    }
    return stressCacheRef.current;
  }, [scenario]);

  // --- Scenario 3: Live State Diff ---
  const [liveState, setLiveState] = useState<LiveFeedState>(() => createInitialLiveState());
  const [diffAuto, setDiffAuto] = useState<boolean>(() => !reducedMotion);
  const [diffCounts, setDiffCounts] = useState<{ added: number; updated: number }>({
    added: 0,
    updated: 0,
  });
  const diffTickRef = useRef<number>(0);
  const addedKeyCounterRef = useRef<number>(1);

  const triggerMutation = useCallback(() => {
    const nextTick = ++diffTickRef.current;
    const appendsEvent = nextTick % 2 === 0;
    setLiveState((prev) => mutateLiveState(prev, nextTick));
    setDiffCounts((c) => ({
      added: c.added + (appendsEvent ? 1 : 0),
      updated: c.updated + 5,
    }));
  }, []);

  const triggerAddKey = useCallback(() => {
    const idx = addedKeyCounterRef.current++;
    setLiveState((prev) => addKeyToLiveState(prev, idx));
    setDiffCounts((c) => ({
      added: c.added + 1,
      updated: c.updated + 1,
    }));
  }, []);

  useEffect(() => {
    if (scenario !== 'diff' || !diffAuto) {
      return;
    }
    const timer = window.setInterval(triggerMutation, 1400);
    return () => window.clearInterval(timer);
  }, [scenario, diffAuto, triggerMutation]);

  // --- Scenario 4: Paste Your JSON ---
  const [pastedText, setPastedText] = useState<string>(PASTE_PRESETS.unclosed);

  // --- Shared callbacks ---
  const handleCopyPath = useCallback(
    (path: string) => {
      onToast(`Copied path · ${path}`);
    },
    [onToast],
  );

  const handleCopyValue = useCallback(
    (_value: unknown, path: string) => {
      onToast(`Copied value · ${path}`);
    },
    [onToast],
  );

  const handleStatsChange = useCallback((next: InspectorStats) => {
    setStats((prev) =>
      prev.totalNodes === next.totalNodes &&
      prev.visibleRows === next.visibleRows &&
      prev.renderedRows === next.renderedRows &&
      prev.status === next.status
        ? prev
        : next,
    );
  }, []);

  const handleOpenSearch = useCallback(() => {
    const tree = inspectorContainerRef.current?.querySelector<HTMLElement>('[role="tree"]');
    if (!tree) {
      return;
    }
    tree.focus();
    tree.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
  }, []);

  // Header right single contextual readout
  const headerMetric = useMemo(() => {
    if (scenario === 'stream') {
      return `${streamCursor.toLocaleString()} / ${STREAM_TOTAL.toLocaleString()} B`;
    }
    if (scenario === 'stress') {
      return `DOM rows ${stats.renderedRows.toLocaleString()} / ${stats.totalNodes.toLocaleString()}`;
    }
    if (scenario === 'diff') {
      return `+${diffCounts.added} added · ${diffCounts.updated} updated`;
    }
    if (stats.status === 'empty') {
      return 'empty';
    }
    return `${stats.status} · ${stats.totalNodes.toLocaleString()} nodes`;
  }, [scenario, streamCursor, stats, diffCounts]);

  return (
    <section id="playground" aria-label="Interactive JSON Inspector">
      <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        {/* Single Header Bar (40px) */}
        <div className="flex items-center justify-between gap-3 h-10 px-3.5 border-b border-[var(--border)] bg-[var(--bg)]">
          <div
            className="flex items-center gap-5 h-full overflow-x-auto overflow-y-hidden no-scrollbar"
            role="tablist"
            aria-label="Inspector scenarios"
          >
            {SCENARIOS.map((item) => {
              const active = scenario === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScenario(item.id)}
                  className={`relative h-full inline-flex items-center text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'text-[var(--fg)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[var(--fg)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <span
            data-testid="playground-metric"
            className="font-mono text-[13px] tabular-nums text-[var(--fg-muted)] whitespace-nowrap shrink-0"
          >
            {headerMetric}
          </span>
        </div>

        {/* Main Panel Body (404px desktop, split 40/60 for Stream & Paste) */}
        <div ref={inspectorContainerRef}>
          {scenario === 'stream' ? (
            <div className="grid grid-cols-1 md:grid-cols-10 divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
              <pre
                ref={rawScrollRef}
                aria-label="Raw incoming JSON stream"
                className="md:col-span-4 m-0 p-3.5 h-[160px] md:h-[404px] overflow-auto jp-clean-scroll bg-[var(--bg-subtle)] font-mono text-[13px] leading-[1.6] whitespace-pre-wrap break-words"
              >
                <span className="text-[var(--fg)]">{streamPrefix}</span>
                {!isStreamComplete && (
                  <span
                    className="inline-block w-[2px] h-[14px] align-[-2px] bg-[var(--accent)] mx-[1px]"
                    aria-hidden="true"
                  />
                )}
                <span className="text-[var(--fg-faint)] opacity-40">{streamRemaining}</span>
              </pre>

              <div className="md:col-span-6 min-w-0">
                <JsonInspector
                  key={`stream-${streamRunId}`}
                  partial={streamPrefix}
                  expandDepth={3}
                  highlightChanges={!reducedMotion}
                  followStream={streamRunning}
                  virtualized
                  searchable
                  showToolbar={false}
                  height={404}
                  theme="auto"
                  className="jp-demo-inspector"
                  onCopyPath={handleCopyPath}
                  onCopyValue={handleCopyValue}
                  onStatsChange={handleStatsChange}
                />
              </div>
            </div>
          ) : scenario === 'paste' ? (
            <div className="grid grid-cols-1 md:grid-cols-10 divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                spellCheck={false}
                aria-label="Paste JSON or partial streaming JSON"
                placeholder='{"tool": "search", "query": "unclosed string'
                className="md:col-span-4 w-full h-[160px] md:h-[404px] p-3.5 jp-clean-scroll bg-[var(--bg-subtle)] font-mono text-[13px] leading-[1.6] text-[var(--fg)] placeholder:text-[var(--fg-faint)] resize-none focus:outline-none"
              />

              <div className="md:col-span-6 min-w-0">
                <JsonInspector
                  key="paste"
                  partial={pastedText}
                  expandDepth={4}
                  highlightChanges={!reducedMotion}
                  virtualized
                  searchable
                  showToolbar={false}
                  height={404}
                  theme="auto"
                  className="jp-demo-inspector"
                  onCopyPath={handleCopyPath}
                  onCopyValue={handleCopyValue}
                  onStatsChange={handleStatsChange}
                />
              </div>
            </div>
          ) : scenario === 'stress' && stressData ? (
            <JsonInspector
              key="stress"
              value={stressData.payload}
              expandDepth={2}
              highlightChanges={false}
              virtualized
              searchable
              showToolbar={false}
              height={404}
              theme="auto"
              className="jp-demo-inspector"
              onCopyPath={handleCopyPath}
              onCopyValue={handleCopyValue}
              onStatsChange={handleStatsChange}
            />
          ) : (
            <JsonInspector
              key="diff"
              value={liveState}
              expandDepth={3}
              highlightChanges={!reducedMotion}
              flashDurationMs={1000}
              virtualized
              searchable
              showToolbar={false}
              height={404}
              theme="auto"
              className="jp-demo-inspector"
              onCopyPath={handleCopyPath}
              onCopyValue={handleCopyValue}
              onStatsChange={handleStatsChange}
            />
          )}
        </div>

        {/* Single Footer Line (36px): Scenario Controls Left + Keyboard Hints Right */}
        <div className="flex items-center justify-between gap-4 h-9 px-3.5 border-t border-[var(--border)] bg-[var(--bg)]">
          {/* Scenario-specific controls */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {scenario === 'stream' && (
              <>
                <button
                  type="button"
                  onClick={handleToggleStream}
                  aria-label={
                    streamRunning && !isStreamComplete
                      ? 'Pause stream'
                      : isStreamComplete
                        ? 'Replay stream'
                        : 'Resume stream'
                  }
                  className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] text-[var(--fg)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer shrink-0"
                >
                  {streamRunning && !isStreamComplete ? (
                    <PauseIcon className="w-3.5 h-3.5" />
                  ) : (
                    <PlayIcon className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={STREAM_TOTAL}
                  step={1}
                  value={streamCursor}
                  onChange={(e) => handleScrub(Number(e.target.value))}
                  aria-label="Scrub JSON stream byte by byte"
                  className="jp-scrubber flex-1 min-w-[80px]"
                />
              </>
            )}

            {scenario === 'stress' && (
              <>
                <button
                  type="button"
                  onClick={handleOpenSearch}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Press <span className="font-mono text-[var(--fg)]">/</span> to search
                </button>
                <span className="text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      void navigator.clipboard?.writeText('needle_target_999');
                    } catch {
                      // ignore clipboard restriction
                    }
                    onToast('Copied · needle_target_999');
                  }}
                  className="font-mono text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer truncate"
                >
                  needle_target_999
                </button>
              </>
            )}

            {scenario === 'diff' && (
              <>
                <button
                  type="button"
                  onClick={triggerMutation}
                  className="text-[13px] font-medium text-[var(--fg)] hover:text-[var(--fg-muted)] transition-colors duration-150 cursor-pointer"
                >
                  Mutate
                </button>
                <span className="text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={triggerAddKey}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Add key
                </button>
                <span className="text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setDiffAuto((v) => !v)}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Auto {diffAuto ? '●' : '○'}
                </button>
              </>
            )}

            {scenario === 'paste' && (
              <>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.unclosed)}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Reset sample
                </button>
                <span className="text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.fenced)}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Fenced
                </button>
                <span className="text-[var(--border-strong)]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setPastedText('')}
                  className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150 cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>

          {/* Keyboard hints right */}
          <div className="shrink-0">
            <span
              className="hidden md:inline font-mono text-[13px] text-[var(--fg-faint)] tracking-[0.04em]"
              title="Arrow keys navigate and fold, / searches, c copies value, p copies JSONPath, Esc clears"
            >
              ↑↓←→ / c p esc
            </span>
            <button
              type="button"
              onClick={() => setShowMobileKeys((v) => !v)}
              aria-expanded={showMobileKeys}
              aria-label="Toggle keyboard shortcuts"
              className="md:hidden inline-flex items-center justify-center w-6 h-6 rounded-[6px] font-mono text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              ?
            </button>
          </div>
        </div>

        {/* Mobile keyboard shortcuts disclosure */}
        {showMobileKeys && (
          <div className="md:hidden px-3.5 py-2 border-t border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[13px] text-[var(--fg-muted)]">
            ↑↓ navigate · ←→ fold · / search · c copy value · p copy path · esc clear
          </div>
        )}
      </div>
    </section>
  );
}
