import { useMemo, useState } from 'react';
import { JsonInspector } from 'json-pulse';
import { parseStreamingJson, toValue } from 'json-pulse/core';
import { ArrowRightIcon } from './Icons';

interface EngineeringGridProps {
  onJumpToStress: () => void;
}

const SCRUB_SAMPLE = `{"tool":"sql.exec","sql":"SELECT * FROM \\"events\\"","limit":25,"ok":true,"tags":["edge","mcp"]}`;

interface MiniDiffState {
  symbol: string;
  price: number;
  status: 'streaming' | 'synced';
  latencyMs: number;
  [extra: string]: string | number | boolean;
}

export function EngineeringGrid({ onJumpToStress }: EngineeringGridProps) {
  // Interactive byte-by-byte scrubber powered by real json-pulse/core
  const [byteOffset, setByteOffset] = useState<number>(47);

  const scrubbed = useMemo(() => {
    const slice = SCRUB_SAMPLE.slice(0, byteOffset);
    const parsed = parseStreamingJson(slice);
    const materialized = parsed.root ? toValue(parsed.root) : null;
    return {
      slice,
      remaining: SCRUB_SAMPLE.slice(byteOffset),
      status: parsed.status,
      totalNodes: parsed.totalNodes,
      preview:
        materialized !== null ? JSON.stringify(materialized, null, 2) : '// awaiting first token…',
    };
  }, [byteOffset]);

  // Interactive DevTools Diff Simulator
  const [miniState, setMiniState] = useState<MiniDiffState>({
    symbol: 'NVDA',
    price: 142.8,
    status: 'streaming',
    latencyMs: 14,
  });
  const [extraCount, setExtraCount] = useState<number>(1);

  return (
    <div id="architecture" className="divide-y divide-[var(--ds-grid-line)]">
      {/* Section Heading Band */}
      <div className="px-5 sm:px-8 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ds-fg-muted)]">
            Engine Architecture
          </div>
          <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.035em] leading-[1.12] text-[var(--ds-fg)]">
            Built like browser DevTools. Verified byte by byte.
          </h2>
        </div>
        <p className="text-[13.5px] text-[var(--ds-fg-secondary)] max-w-[380px] leading-relaxed">
          Interact directly with the parser, virtualization math, and diff engine powering{' '}
          <code className="font-mono text-[12px] text-[var(--ds-fg)]">json-pulse</code>.
        </p>
      </div>

      {/* Row 1: 2/3 Byte-by-Byte Scrubber + 1/3 Virtualization Contrast */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--ds-grid-line)]">
        {/* Module 01: Interactive Byte-by-Byte Fuzz Scrubber */}
        <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--ds-fg-muted)]">01</span>
                <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--ds-fg)]">
                  Byte-by-Byte Streaming Parser
                </h3>
              </div>
              <p className="text-[13px] text-[var(--ds-fg-secondary)] mt-1">
                Scrub across any byte boundary — mid-key, mid-escape, or unclosed container. Zero
                exceptions thrown.
              </p>
            </div>

            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="px-2 py-0.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] text-[var(--ds-fg)] tabular-nums">
                byte {byteOffset}/{SCRUB_SAMPLE.length}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full border tabular-nums ${
                  scrubbed.status === 'complete'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-[#50e3c2]'
                    : 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-[#3291ff]'
                }`}
              >
                {scrubbed.status}
              </span>
            </div>
          </div>

          {/* Scrubber Control */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={SCRUB_SAMPLE.length}
                value={byteOffset}
                onChange={(e) => setByteOffset(Number(e.target.value))}
                aria-label="Scrub JSON stream byte offset"
                className="geist-slider flex-1"
              />
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setByteOffset(41)}
                  className="px-2 h-6 rounded border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] font-mono text-[10.5px] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] cursor-pointer"
                >
                  Mid-escape
                </button>
                <button
                  type="button"
                  onClick={() => setByteOffset((b) => Math.min(SCRUB_SAMPLE.length, b + 1))}
                  className="px-2 h-6 rounded border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] font-mono text-[10.5px] text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] cursor-pointer"
                >
                  +1 B
                </button>
              </div>
            </div>

            {/* Split Raw Prefix -> Live Repaired AST Output */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-[var(--ds-grid-line)] bg-[var(--ds-bg-code)] p-3 font-mono text-[11.5px] leading-[1.6] break-all">
                <div className="text-[10px] uppercase tracking-wider text-[var(--ds-fg-muted)] mb-1.5">
                  Wire Prefix (Live Input)
                </div>
                <span className="text-[var(--ds-fg)]">{scrubbed.slice}</span>
                <span
                  className="inline-block w-[2px] h-3.5 align-[-2px] bg-[#0070f3] dark:bg-[#3291ff] mx-[1px]"
                  aria-hidden="true"
                />
                <span className="text-[var(--ds-fg-muted)]/35">{scrubbed.remaining}</span>
              </div>

              <div className="rounded-lg border border-[var(--ds-grid-line)] bg-[var(--ds-bg-code)] p-3 font-mono text-[11.5px] leading-[1.55] overflow-auto max-h-[152px]">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[var(--ds-fg-muted)] mb-1.5">
                  <span>toValue(root)</span>
                  <span className="text-emerald-600 dark:text-[#50e3c2]">0 throws</span>
                </div>
                <pre className="m-0 text-[var(--ds-fg-secondary)] whitespace-pre-wrap">
                  {scrubbed.preview}
                </pre>
              </div>
            </div>
          </div>
        </div>

        {/* Module 02: 108,004 Nodes vs 28 DOM Rows */}
        <div className="lg:col-span-4 p-5 sm:p-7 flex flex-col justify-between gap-6 bg-[var(--ds-bg-surface)]/40">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[var(--ds-fg-muted)]">02</span>
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--ds-fg)]">
                O(1) Row Virtualization
              </h3>
            </div>
            <p className="text-[13px] text-[var(--ds-fg-secondary)] mt-1">
              Mounts only visible rows regardless of payload depth or size. Full-tree search stays
              under ~35ms.
            </p>
          </div>

          <div className="space-y-4 font-mono text-[11.5px]">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[var(--ds-fg)] font-medium">json-pulse</span>
                <span className="text-emerald-600 dark:text-[#50e3c2] tabular-nums">
                  28 DOM rows
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--ds-grid-line)] overflow-hidden">
                <div className="h-full w-[3%] min-w-[8px] rounded-full bg-emerald-500 dark:bg-[#50e3c2]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[var(--ds-fg-muted)]">
                <span>react-json-view</span>
                <span className="text-rose-500 dark:text-rose-400 tabular-nums">
                  108,004 DOM rows
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--ds-grid-line)] overflow-hidden">
                <div className="h-full w-full rounded-full bg-rose-500/45" />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onJumpToStress}
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[12.5px] font-medium text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
          >
            Launch 108k Stress Test
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 2: 1/3 Zero-Dep Footprint + 2/3 Interactive DevTools Diff Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--ds-grid-line)]">
        {/* Module 03: Zero-Dep Bundle Budget */}
        <div className="lg:col-span-4 p-5 sm:p-7 flex flex-col justify-between gap-6 bg-[var(--ds-bg-surface)]/40">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[var(--ds-fg-muted)]">03</span>
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--ds-fg)]">
                Zero Runtime Dependencies
              </h3>
            </div>
            <p className="text-[13px] text-[var(--ds-fg-secondary)] mt-1">
              Tree-shakeable ESM. Headless <code className="font-mono text-[12px]">/core</code>{' '}
              runs anywhere — Node, Workers, or RSC.
            </p>
          </div>

          <div className="space-y-3 font-mono text-[11.5px]">
            {[
              { name: 'json-pulse (UI + Core)', kb: '10.75 KB', pct: '89%' },
              { name: 'json-pulse/core', kb: '5.90 KB', pct: '49%' },
              { name: 'json-pulse/styles.css', kb: '2.70 KB', pct: '22%' },
            ].map((bar) => (
              <div key={bar.name} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ds-fg-secondary)]">{bar.name}</span>
                  <span className="text-[var(--ds-fg)] tabular-nums">{bar.kb}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--ds-grid-line)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--ds-fg)]/80"
                    style={{ width: bar.pct }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--ds-grid-line)] font-mono text-[11px] text-[var(--ds-fg-muted)] flex items-center justify-between">
            <span>CI size budget enforced</span>
            <span className="text-emerald-600 dark:text-[#50e3c2]">PASS</span>
          </div>
        </div>

        {/* Module 04: Interactive DevTools Diff Flash Playground */}
        <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--ds-fg-muted)]">04</span>
                <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--ds-fg)]">
                  Chrome DevTools Diff Flashes
                </h3>
              </div>
              <p className="text-[13px] text-[var(--ds-fg-secondary)] mt-1">
                Trigger mutations below to see alternating keyframe flashes with zero layout
                reflows.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMiniState((prev) => ({
                    ...prev,
                    price: Number((prev.price + (Math.random() > 0.5 ? 1.45 : -1.15)).toFixed(2)),
                    latencyMs: Math.max(4, Math.round(8 + Math.random() * 22)),
                  }))
                }
                className="h-7 px-2.5 rounded-md border border-amber-500/35 bg-amber-500/10 font-mono text-[11px] text-amber-700 dark:text-[#f5a623] hover:bg-amber-500/15 transition-colors cursor-pointer"
              >
                Update price
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = extraCount;
                  setExtraCount((c) => c + 1);
                  setMiniState((prev) => ({
                    ...prev,
                    [`signal_${id}`]: id % 2 === 0 ? 'buy_wall' : 98.4,
                  }));
                }}
                className="h-7 px-2.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 font-mono text-[11px] text-emerald-700 dark:text-[#50e3c2] hover:bg-emerald-500/15 transition-colors cursor-pointer"
              >
                + Add field
              </button>
              <button
                type="button"
                onClick={() =>
                  setMiniState((prev) => ({
                    ...prev,
                    status: prev.status === 'streaming' ? 'synced' : 'streaming',
                  }))
                }
                className="h-7 px-2.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] font-mono text-[11px] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] transition-colors cursor-pointer"
              >
                Toggle status
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ds-grid-line)] overflow-hidden">
            <JsonInspector
              value={miniState}
              expandDepth={2}
              highlightChanges
              flashDurationMs={1000}
              showToolbar={false}
              searchable={false}
              height={158}
              theme="auto"
              className="jp-workbench-inspector"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
