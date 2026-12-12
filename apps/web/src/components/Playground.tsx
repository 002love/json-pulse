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
  scenario: ScenarioId;
  onScenarioChange: (scenario: ScenarioId) => void;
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

export function Playground({ scenario, onScenarioChange, onToast }: PlaygroundProps) {
  const [stats, setStats] = useState<InspectorStats>({
    totalNodes: 0,
    visibleRows: 0,
    renderedRows: 0,
    status: 'empty',
  });

  // --- Scenario 1: AI Tool-Call Stream ---
  const [streamCursor, setStreamCursor] = useState<number>(32);
  const [streamRunning, setStreamRunning] = useState<boolean>(true);
  const [streamSpeed, setStreamSpeed] = useState<StreamSpeed>(1);
  const [streamRunId, setStreamRunId] = useState<number>(0);
  const wirePreRef = useRef<HTMLPreElement | null>(null);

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

  // Keep raw SSE wire panel scrolled to latest arriving tokens
  useEffect(() => {
    if (scenario === 'stream' && wirePreRef.current) {
      wirePreRef.current.scrollTop = wirePreRef.current.scrollHeight;
    }
  }, [scenario, streamCursor]);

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

  const streamPct = Math.min(100, Math.round((streamCursor / STREAM_TOTAL) * 100));
  const mountedRatio =
    stats.totalNodes > 0 ? ((stats.renderedRows / stats.totalNodes) * 100).toFixed(3) : '0.000';

  return (
    <div id="playground" className="relative">
      {/* Subtle Vercel Prismatic Horizon Glow behind Console */}
      <div
        className="pointer-events-none absolute -inset-x-6 -top-10 h-44 vercel-prism-glow blur-2xl opacity-90"
        aria-hidden="true"
      />

      <div className="relative rounded-xl border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.18)] dark:shadow-[0_28px_80px_-24px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Top 1px Prismatic Progress Beam */}
        <div className="relative h-[2px] w-full bg-[var(--ds-bg-surface)] overflow-hidden">
          <div
            className="h-full vercel-prism-beam transition-[width] duration-150 ease-out"
            style={{
              width: scenario === 'stream' ? `${Math.max(8, streamPct)}%` : '100%',
            }}
          />
        </div>

        {/* Console Header: Scenario Tabs + Contextual Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)]">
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
                  onClick={() => onScenarioChange(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 h-7.5 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--ds-fg)] text-[var(--ds-bg-page)] shadow-xs'
                      : 'text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:bg-[var(--ds-bg-elevated)]'
                  }`}
                >
                  {item.id === 'stream' && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        active
                          ? 'bg-[#3291ff] dark:bg-[#0070f3] animate-pulse'
                          : 'bg-[#0070f3]/70'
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
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11.5px] font-medium text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11.5px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
                >
                  <ReplayIcon className="w-3 h-3" />
                  Replay
                </button>
                <div
                  className="inline-flex items-center rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] p-0.5"
                  aria-label="Stream speed"
                >
                  {SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setStreamSpeed(spd)}
                      className={`px-1.5 h-5.5 rounded-[4px] font-mono text-[10.5px] transition-colors cursor-pointer ${
                        streamSpeed === spd
                          ? 'bg-[var(--ds-fg)] text-[var(--ds-bg-page)] font-medium'
                          : 'text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)]'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
              </>
            )}

            {scenario === 'stress' && (
              <>
                <span
                  data-testid="dom-rows-badge"
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 font-mono text-[11.5px] font-medium tabular-nums text-emerald-700 dark:text-[#50e3c2]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-[#50e3c2]" aria-hidden="true" />
                  DOM rows: {stats.renderedRows.toLocaleString()} /{' '}
                  {stats.totalNodes.toLocaleString()}
                </span>
                {stressData && (
                  <span className="hidden md:inline-flex items-center h-7 px-2.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] font-mono text-[11px] tabular-nums text-[var(--ds-fg-muted)]">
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
                    onToast('Copied "needle_target_999" — press / in the tree to jump to item #11,995');
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] font-mono text-[11px] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
                  title="Copy search needle to test 100k tree search"
                >
                  Try <kbd className="text-[var(--ds-fg)]">/</kbd> →{' '}
                  <span className="text-[var(--ds-fg)]">needle_target_999</span>
                </button>
              </>
            )}

            {scenario === 'diff' && (
              <>
                <span className="hidden md:inline-flex items-center gap-2.5 text-[11px] text-[var(--ds-fg-muted)] pr-1 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#50e3c2]" aria-hidden="true" />
                    added
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#f5a623]" aria-hidden="true" />
                    updated
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setDiffRunning((r) => !r)}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11.5px] font-medium text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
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
                  className="inline-flex items-center h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11.5px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
                >
                  Mutate
                </button>
                <button
                  type="button"
                  onClick={handleAddLiveKey}
                  className="inline-flex items-center h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11.5px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
                >
                  + Add Key
                </button>
                <span className="hidden sm:inline font-mono text-[11px] tabular-nums text-[var(--ds-fg-muted)]">
                  tick #{diffTick}
                </span>
              </>
            )}

            {scenario === 'paste' && (
              <>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.unclosed)}
                  className="h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] transition-colors cursor-pointer"
                >
                  Unclosed LLM
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.fenced)}
                  className="h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] transition-colors cursor-pointer"
                >
                  Fenced JSON
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText(PASTE_PRESETS.api)}
                  className="h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] transition-colors cursor-pointer"
                >
                  API Payload
                </button>
                <button
                  type="button"
                  onClick={() => setPastedText('')}
                  className="h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* 100k Virtual Window Visual Telemetry Strip (Scenario 2) */}
        {scenario === 'stress' && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-code)] font-mono text-[11px]">
            <div className="flex items-center gap-2.5">
              <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--ds-fg-muted)]">
                Virtual Window
              </span>
              <div
                className="relative w-32 sm:w-44 h-2 rounded-full bg-[var(--ds-grid-line)] overflow-hidden"
                aria-hidden="true"
              >
                <div
                  className="absolute inset-y-0 left-1 w-2 rounded-full bg-emerald-500 dark:bg-[#50e3c2] shadow-[0_0_8px_rgba(80,227,194,0.8)]"
                />
              </div>
              <span className="text-[var(--ds-fg)] tabular-nums">
                {mountedRatio}% DOM footprint
              </span>
            </div>
            <span className="text-[var(--ds-fg-muted)] tabular-nums">
              12,000 items · 108,004 AST nodes · O(1) slice virtualization
            </span>
          </div>
        )}

        {/* Main Stage Body */}
        {scenario === 'stream' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--ds-grid-line)]">
            {/* Left: Live Raw Unclosed Wire Stream */}
            <div className="lg:col-span-4 flex flex-col bg-[var(--ds-bg-code)]">
              <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-mono font-medium text-[var(--ds-fg)]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isStreamComplete
                        ? 'bg-emerald-500 dark:bg-[#50e3c2]'
                        : 'bg-[#0070f3] dark:bg-[#3291ff] animate-pulse'
                    }`}
                    aria-hidden="true"
                  />
                  RAW SSE WIRE
                </span>
                <span className="font-mono text-[10.5px] tabular-nums text-[var(--ds-fg-muted)]">
                  {streamCursor.toLocaleString()} / {STREAM_TOTAL.toLocaleString()} B · {streamPct}%
                </span>
              </div>

              <pre
                ref={wirePreRef}
                aria-label="Raw incoming JSON stream"
                className="m-0 p-3.5 h-[160px] lg:h-[404px] overflow-auto font-mono text-[11.5px] leading-[1.6] text-[var(--ds-fg-secondary)] whitespace-pre-wrap break-words"
              >
                {streamChunk}
                {!isStreamComplete && (
                  <span
                    className="inline-block w-1.5 h-3.5 ml-0.5 align-[-2px] bg-[#0070f3] dark:bg-[#3291ff] wire-caret"
                    aria-hidden="true"
                  />
                )}
              </pre>
            </div>

            {/* Right: Live Incremental JsonInspector Tree */}
            <div className="lg:col-span-8 min-w-0">
              <JsonInspector
                key={`scenario-stream-${streamRunId}`}
                partial={streamChunk}
                expandDepth={3}
                highlightChanges
                followStream
                virtualized
                searchable
                height={404}
                theme="auto"
                className="jp-workbench-inspector"
                onCopyPath={handleCopyPath}
                onCopyValue={handleCopyValue}
                onStatsChange={handleStatsChange}
              />
            </div>
          </div>
        ) : scenario === 'paste' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--ds-grid-line)]">
            <div className="lg:col-span-5 flex flex-col bg-[var(--ds-bg-code)]">
              <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] text-[11px] text-[var(--ds-fg-muted)]">
                <span className="font-mono font-medium text-[var(--ds-fg)]">RAW INPUT</span>
                <span className="font-mono tabular-nums">{pastedText.length} chars</span>
              </div>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                spellCheck={false}
                aria-label="Paste JSON or partial streaming JSON"
                placeholder='Paste any JSON or partial stream, e.g. {"tool": "search", "query": "react 19'
                className="w-full h-[240px] lg:h-[404px] p-3.5 bg-transparent font-mono text-[12px] leading-relaxed text-[var(--ds-fg)] placeholder:text-[var(--ds-fg-muted)]/60 resize-none focus:outline-none"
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
                height={404}
                theme="auto"
                className="jp-workbench-inspector"
                onCopyPath={handleCopyPath}
                onCopyValue={handleCopyValue}
                onStatsChange={handleStatsChange}
              />
            </div>
          </div>
        ) : scenario === 'stress' && stressData ? (
          <JsonInspector
            key="scenario-stress"
            value={stressData.payload}
            expandDepth={2}
            highlightChanges={false}
            virtualized
            searchable
            height={404}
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
            height={404}
            theme="auto"
            className="jp-workbench-inspector"
            onCopyPath={handleCopyPath}
            onCopyValue={handleCopyValue}
            onStatsChange={handleStatsChange}
          />
        )}

        {/* Keyboard Shortcut Bar + Live Virtualization Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-t border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] text-[11px] text-[var(--ds-fg-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {KEYBOARD_HINTS.map((hint) => (
              <span key={hint.keys} className="inline-flex items-center gap-1.5">
                <kbd className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] font-mono text-[10px] text-[var(--ds-fg)]">
                  {hint.keys}
                </kbd>
                <span>{hint.label}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <span>
              DOM rows:{' '}
              <strong className="font-medium text-[var(--ds-fg)]">
                {stats.renderedRows.toLocaleString()}
              </strong>{' '}
              / {stats.totalNodes.toLocaleString()}
            </span>
            <span className="hidden sm:inline text-[var(--ds-border-strong)]">·</span>
            <span className="hidden sm:inline">
              Visible: {stats.visibleRows.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
