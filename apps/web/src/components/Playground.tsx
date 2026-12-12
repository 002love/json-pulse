import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JsonInspector, type InspectorStats } from 'json-pulse';
import { KEYBOARD_HINTS } from '../lib/constants';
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
import { PauseIcon, PlayIcon, ReplayIcon } from './Icons';

export type ScenarioId = 'stream' | 'stress' | 'diff' | 'paste';
type StreamSpeed = 0.5 | 1 | 2 | 4;

interface PlaygroundProps {
  onToast: (message: string) => void;
}

const SCENARIOS: ReadonlyArray<{ id: ScenarioId; label: string; shortLabel: string }> = [
  { id: 'stream', label: 'AI Tool-Call Stream', shortLabel: 'AI Stream' },
  { id: 'stress', label: 'Stress Test: 100k+ nodes', shortLabel: '100k Nodes' },
  { id: 'diff', label: 'Live State Diff', shortLabel: 'Live Diff' },
  { id: 'paste', label: 'Paste Your JSON', shortLabel: 'Paste JSON' },
];

const SPEEDS: readonly StreamSpeed[] = [0.5, 1, 2, 4];

const STREAM_TOTAL = AI_TOOL_CALL_RAW_STREAM.length;

export function Playground({ onToast }: PlaygroundProps) {
  const [scenario, setScenario] = useState<ScenarioId>('stream');
  const [stats, setStats] = useState<InspectorStats>({
    totalNodes: 0,
    visibleRows: 0,
    renderedRows: 0,
    status: 'empty',
  });

  // --- Scenario 1: AI Tool-Call Stream ---
  const [streamCursor, setStreamCursor] = useState<number>(28);
  const [streamRunning, setStreamRunning] = useState<boolean>(true);
  const [streamSpeed, setStreamSpeed] = useState<StreamSpeed>(1);
  const [streamRunId, setStreamRunId] = useState<number>(0);

  const isStreamComplete = streamCursor >= STREAM_TOTAL;
  const streamChunk = useMemo(
    () => AI_TOOL_CALL_RAW_STREAM.slice(0, streamCursor),
    [streamCursor],
  );

  useEffect(() => {
    if (scenario !== 'stream' || !streamRunning || isStreamComplete) {
      return;
    }

    const baseIntervalMs = 36;
    const stepChars = Math.max(4, Math.round(11 * streamSpeed));

    const timer = window.setInterval(() => {
      setStreamCursor((prev) => {
        const next = Math.min(STREAM_TOTAL, prev + stepChars);
        if (next >= STREAM_TOTAL) {
          setStreamRunning(false);
        }
        return next;
      });
    }, baseIntervalMs);

    return () => window.clearInterval(timer);
  }, [scenario, streamRunning, isStreamComplete, streamSpeed]);

  const handleReplayStream = useCallback(() => {
    setStreamRunId((n) => n + 1);
    setStreamCursor(12);
    setStreamRunning(true);
  }, []);

  const handleToggleStream = useCallback(() => {
    if (isStreamComplete) {
      handleReplayStream();
      return;
    }
    setStreamRunning((r) => !r);
  }, [isStreamComplete, handleReplayStream]);

  // --- Scenario 2: 100k+ Stress Test (lazily generated on first open) ---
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
  const [diffRunning, setDiffRunning] = useState<boolean>(true);
  const [diffTick, setDiffTick] = useState<number>(0);
  const addedKeyCounterRef = useRef<number>(1);

  useEffect(() => {
    if (scenario !== 'diff' || !diffRunning) {
      return;
    }
    const timer = window.setInterval(() => {
      setDiffTick((prevTick) => {
        const nextTick = prevTick + 1;
        setLiveState((prev) => mutateLiveState(prev, nextTick));
        return nextTick;
      });
    }, 1350);

    return () => window.clearInterval(timer);
  }, [scenario, diffRunning]);

  const handleMutateNow = useCallback(() => {
    setDiffTick((prevTick) => {
      const nextTick = prevTick + 1;
      setLiveState((prev) => mutateLiveState(prev, nextTick));
      return nextTick;
    });
  }, []);

  const handleAddLiveKey = useCallback(() => {
    const idx = addedKeyCounterRef.current++;
    setLiveState((prev) => addKeyToLiveState(prev, idx));
  }, []);

  // --- Scenario 4: Paste Your JSON ---
  const [pastedText, setPastedText] = useState<string>(PASTE_PRESETS.unclosed);

  // --- Shared callbacks ---
  const handleCopyPath = useCallback(
    (path: string) => {
      onToast(`Copied JSONPath: ${path}`);
    },
    [onToast],
  );

  const handleCopyValue = useCallback(
    (_value: unknown, path: string) => {
      onToast(`Copied value at ${path}`);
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

  const wireTail = useMemo(() => {
    const normalized = streamChunk.replace(/\s+/g, ' ');
    return normalized.length > 108 ? `…${normalized.slice(-108)}` : normalized;
  }, [streamChunk]);

  const streamPct = Math.min(100, Math.round((streamCursor / STREAM_TOTAL) * 100));

  return (
    <section id="playground" aria-label="Interactive JSON Inspector Playground">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs overflow-hidden">
        {/* Workbench Scenario Tabs + Contextual Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 border-b border-[var(--border)] bg-[var(--surface-subtle)]">
          {/* Scenario Tabs */}
          <div
            className="flex flex-wrap items-center gap-1"
            role="tablist"
            aria-label="Demo scenarios"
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--foreground)] border border-[var(--border)] shadow-2xs'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent'
                  }`}
                >
                  {item.id === 'stream' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        active && !isStreamComplete && streamRunning
                          ? 'bg-blue-500 animate-pulse'
                          : 'bg-blue-500/60'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Contextual Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {scenario === 'stream' && (
              <>
                <button
                  type="button"
                  onClick={handleToggleStream}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px] font-medium text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  {streamRunning && !isStreamComplete ? (
                    <>
                      <PauseIcon className="w-3 h-3" />
                      Pause
                    </>
                  ) : (
                    <>
                      <PlayIcon className="w-3 h-3" />
                      {isStreamComplete ? 'Play' : 'Resume'}
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReplayStream}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  <ReplayIcon className="w-3 h-3" />
                  Replay
                </button>
                <div
                  className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5"
                  aria-label="Stream speed"
                >
                  {SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setStreamSpeed(spd)}
                      className={`px-1.5 h-5.5 rounded-[4px] font-mono text-[10.5px] transition-colors cursor-pointer ${
                        streamSpeed === spd
                          ? 'bg-[var(--accent)] text-[var(--foreground)] font-medium'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
                <span className="hidden md:inline-flex items-center font-mono text-[11px] tabular-nums text-[var(--muted-foreground)] pl-1">
                  {streamCursor.toLocaleString()} / {STREAM_TOTAL.toLocaleString()} B ({streamPct}%)
                </span>
              </>
            )}

            {scenario === 'stress' && (
              <>
                <span
                  data-testid="dom-rows-badge"
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 font-mono text-[11.5px] font-medium tabular-nums text-emerald-700 dark:text-emerald-300"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  DOM rows: {stats.renderedRows.toLocaleString()} /{' '}
                  {stats.totalNodes.toLocaleString()}
                </span>
                {stressData && (
                  <span className="hidden md:inline-flex items-center h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                    Built in {stressData.generationMs.toFixed(0)}ms
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    try {
                      void navigator.clipboard?.writeText('needle_target_999');
                    } catch {
                      // ignore clipboard restriction
                    }
                    onToast('Copied "needle_target_999" — press / in the tree to jump to item 11,995');
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  title="Copy search needle to test 100k tree search"
                >
                  Search: <span className="text-[var(--foreground)]">needle_target_999</span>
                </button>
              </>
            )}

            {scenario === 'diff' && (
              <>
                <span className="hidden md:inline-flex items-center gap-2 text-[11px] text-[var(--muted-foreground)] pr-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-emerald-500/70" aria-hidden="true" />
                    added
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-xs bg-amber-500/80" aria-hidden="true" />
                    updated
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDiffRunning((r) => !r)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px] font-medium text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  {diffRunning ? (
                    <>
                      <PauseIcon className="w-3 h-3" />
                      Pause
                    </>
                  ) : (
                    <>
                      <PlayIcon className="w-3 h-3" />
                      Stream Ticks
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleMutateNow}
                  className="inline-flex items-center h-7 px-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  Mutate
                </button>
                <button
                  type="button"
                  onClick={handleAddLiveKey}
                  className="inline-flex items-center h-7 px-2.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11.5px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                >
                  + Add Key
                </button>
                <span className="hidden sm:inline font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                  #{diffTick}
                </span>
              </>
            )}

            {scenario === 'paste' && (
              <>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.unclosed)}
                  className="h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                >
                  Unclosed LLM
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.fenced)}
                  className="h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                >
                  Fenced JSON
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.api)}
                  className="h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                >
                  API Payload
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText('')}
                  className="h-7 px-2 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Raw Wire Stream Ticker (Scenario 1 only) */}
        {scenario === 'stream' && (
          <div className="flex items-center gap-2.5 px-3 py-1.5 border-b border-[var(--border)] bg-[var(--background)] font-mono text-[11.5px]">
            <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)] text-[10px] font-medium tracking-wide uppercase text-[var(--muted-foreground)] shrink-0">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isStreamComplete ? 'bg-emerald-500' : 'bg-blue-500 animate-pulse'
                }`}
                aria-hidden="true"
              />
              Wire
            </span>
            <div
              className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-[var(--muted-foreground)]"
              aria-label="Raw incoming JSON stream"
            >
              <span>{wireTail}</span>
              {!isStreamComplete && (
                <span
                  className="inline-block w-1.5 h-3 ml-0.5 align-[-2px] bg-blue-500 wire-caret"
                  aria-hidden="true"
                />
              )}
            </div>
            <span className="shrink-0 text-[10.5px] text-[var(--muted-foreground)] hidden sm:inline">
              {isStreamComplete ? 'valid JSON' : 'unclosed stream'}
            </span>
          </div>
        )}

        {/* Inspector Viewport Area */}
        {scenario === 'paste' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border)]">
            <div className="lg:col-span-5 flex flex-col bg-[var(--background)]">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] text-[var(--muted-foreground)]">
                <span className="font-medium">Raw input (valid, unclosed, or fenced)</span>
                <span className="font-mono tabular-nums">{pastedText.length} chars</span>
              </div>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                spellCheck={false}
                aria-label="Paste JSON or partial streaming JSON"
                placeholder='Paste any JSON or partial stream, e.g. {"tool": "search", "query": "react 19'
                className="w-full h-[240px] lg:h-[372px] p-3 bg-transparent font-mono text-[12px] leading-relaxed text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]/60 resize-none focus:outline-none"
              />
            </div>
            <div className="lg:col-span-7 min-w-0">
              <JsonInspector
                key="scenario-paste"
                partial={pastedText}
                expandDepth={4}
                highlightChanges
                virtualized
                searchable
                height={372}
                theme="auto"
                className="jp-workbench-inspector"
                onCopyPath={handleCopyPath}
                onCopyValue={handleCopyValue}
                onStatsChange={handleStatsChange}
              />
            </div>
          </div>
        ) : scenario === 'stream' ? (
          <JsonInspector
            key={`scenario-stream-${streamRunId}`}
            partial={streamChunk}
            expandDepth={3}
            highlightChanges
            followStream
            virtualized
            searchable
            height={372}
            theme="auto"
            className="jp-workbench-inspector"
            onCopyPath={handleCopyPath}
            onCopyValue={handleCopyValue}
            onStatsChange={handleStatsChange}
          />
        ) : scenario === 'stress' && stressData ? (
          <JsonInspector
            key="scenario-stress"
            value={stressData.payload}
            expandDepth={2}
            highlightChanges={false}
            virtualized
            searchable
            height={372}
            theme="auto"
            className="jp-workbench-inspector"
            onCopyPath={handleCopyPath}
            onCopyValue={handleCopyValue}
            onStatsChange={handleStatsChange}
          />
        ) : (
          <JsonInspector
            key="scenario-diff"
            value={liveState}
            expandDepth={3}
            highlightChanges
            flashDurationMs={1100}
            virtualized
            searchable
            height={372}
            theme="auto"
            className="jp-workbench-inspector"
            onCopyPath={handleCopyPath}
            onCopyValue={handleCopyValue}
            onStatsChange={handleStatsChange}
          />
        )}

        {/* Keyboard Shortcut Bar + Live Virtualization Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] text-[var(--muted-foreground)]">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            {KEYBOARD_HINTS.map((hint) => (
              <span key={hint.keys} className="inline-flex items-center gap-1.5">
                <kbd className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] font-mono text-[10px] text-[var(--foreground)]">
                  {hint.keys}
                </kbd>
                <span>{hint.label}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <span>
              DOM rows:{' '}
              <strong className="font-medium text-[var(--foreground)]">
                {stats.renderedRows.toLocaleString()}
              </strong>{' '}
              / {stats.totalNodes.toLocaleString()}
            </span>
            <span className="hidden sm:inline text-[var(--border-strong)]">·</span>
            <span className="hidden sm:inline">
              Visible: {stats.visibleRows.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
