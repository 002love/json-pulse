import {
  BENCHMARK_REPORT_URL,
  COMPARISON_ROWS,
  type ComparisonCell,
} from '../lib/recipes';
import { CheckIcon, CrossIcon } from './Icons';

function CellIcon({
  icon,
  strong,
  hasText,
}: {
  icon: 'check' | 'cross';
  strong?: boolean;
  hasText?: boolean;
}) {
  if (icon === 'check') {
    return (
      <span
        className={`inline-flex items-center justify-end ${!hasText ? '-mr-[2px]' : ''} ${
          strong ? 'text-[var(--fg)]' : 'text-[var(--fg-muted)]'
        }`}
      >
        <CheckIcon className="w-4 h-4 shrink-0" />
        <span className="sr-only">Supported</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center justify-end ${!hasText ? '-mr-[2px]' : ''} text-[var(--fg-faint)]`}>
      <CrossIcon className="w-3.5 h-3.5 shrink-0" />
      <span className="sr-only">Not supported</span>
    </span>
  );
}

function CellValue({ cell }: { cell: ComparisonCell }) {
  return (
    <div className="flex flex-col items-end">
      <span
        className={`inline-flex items-center justify-end gap-1 font-mono text-[13px] tabular-nums ${
          cell.muted
            ? 'text-[var(--fg-faint)]'
            : cell.strong
              ? 'font-semibold text-[var(--fg)]'
              : 'text-[var(--fg)]'
        }`}
      >
        {cell.icon && <CellIcon icon={cell.icon} strong={cell.strong} hasText={Boolean(cell.main)} />}
        {cell.main}
      </span>
      {cell.sub && (
        <span className="font-mono text-[13px] tabular-nums text-[var(--fg-faint)]">
          {cell.sub}
        </span>
      )}
    </div>
  );
}

const LIBRARIES = [
  { key: 'pulse', label: 'json-pulse', highlight: true },
  { key: 'lite', label: 'react-json-view-lite', highlight: false },
  { key: 'uiw', label: '@uiw/react-json-view', highlight: false },
  { key: 'rjv', label: 'react-json-view', highlight: false },
] as const;

export function ComparisonTable() {
  return (
    <section id="compare" className="space-y-6">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">Comparison</h2>

      {/* Desktop: full 960px table-fixed — zero horizontal scrollbar */}
      <div className="hidden md:block">
        <table className="w-full table-fixed border-collapse text-left">
          <colgroup>
            <col className="w-[216px]" />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="py-3 pr-4 text-[13px] font-normal text-[var(--fg-muted)]" />
              {LIBRARIES.map((lib) => (
                <th
                  key={lib.key}
                  className={`py-3 px-3.5 text-right font-mono text-[13px] ${
                    lib.highlight
                      ? 'font-semibold text-[var(--fg)] bg-[var(--fg)]/[0.04] rounded-t-[6px]'
                      : 'font-normal text-[var(--fg-muted)]'
                  }`}
                >
                  {lib.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.metric}>
                <td className="py-3.5 pr-4 text-[15px] text-[var(--fg)] align-top">{row.metric}</td>
                <td className="py-3.5 px-3.5 text-right align-top bg-[var(--fg)]/[0.04]">
                  <CellValue cell={row.pulse} />
                </td>
                <td className="py-3.5 px-3.5 text-right align-top">
                  <CellValue cell={row.lite} />
                </td>
                <td className="py-3.5 px-3.5 text-right align-top">
                  <CellValue cell={row.uiw} />
                </td>
                <td className="py-3.5 pl-3.5 text-right align-top">
                  <CellValue cell={row.rjv} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile (< md): stacked metric cards — zero horizontal scrollbar */}
      <div className="md:hidden space-y-3">
        {COMPARISON_ROWS.map((row) => (
          <div
            key={row.metric}
            className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
          >
            <div className="text-[15px] font-medium text-[var(--fg)]">{row.metric}</div>
            <div className="divide-y divide-[var(--border)]">
              {LIBRARIES.map((lib) => {
                const cell = row[lib.key];
                return (
                  <div key={lib.key} className="flex items-center justify-between gap-3 py-1.5">
                    <span
                      className={`font-mono text-[13px] ${
                        lib.highlight ? 'font-semibold text-[var(--fg)]' : 'text-[var(--fg-muted)]'
                      }`}
                    >
                      {lib.label}
                    </span>
                    <span
                      className={`inline-flex items-center justify-end gap-1 font-mono text-[13px] tabular-nums text-right ${
                        cell.muted
                          ? 'text-[var(--fg-faint)]'
                          : cell.strong
                            ? 'font-semibold text-[var(--fg)]'
                            : 'text-[var(--fg)]'
                      }`}
                    >
                      {cell.icon && (
                        <CellIcon icon={cell.icon} strong={cell.strong} hasText={Boolean(cell.main)} />
                      )}
                      {cell.main}
                      {cell.sub ? ` · ${cell.sub}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Separate Streaming Parser Benchmark Callout (parser vs parser) */}
      <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-[13px] font-medium text-[var(--fg)]">
            200 KB stream, 500 chunks
          </span>
          <span className="font-mono text-[12px] tabular-nums text-[var(--fg-faint)]">
            Apple M3 · Node v22 · React 19.3.1
          </span>
        </div>

        <div className="space-y-1.5 font-mono text-[13px] leading-[1.5] tabular-nums">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <span className="text-[var(--fg)] font-medium">json-pulse/core</span>
            <span className="text-[var(--fg)] font-semibold">15.5 ms · 0 throws</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-[var(--fg-muted)]">
            <span>jsonrepair + JSON.parse</span>
            <span>
              1,660 ms · 3 throws{' '}
              <span className="text-[var(--fg-faint)]">(107.4× slower)</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-[var(--border)] pt-3 text-[13px] text-[var(--fg-muted)]">
          <span className="inline-flex items-center gap-2">
            <span>Reproduce</span>
            <code className="px-1.5 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg)] font-mono text-[12px] text-[var(--fg)]">
              node benchmarks/run.mjs
            </code>
          </span>
          <a
            href={BENCHMARK_REPORT_URL}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[12px] text-[var(--fg)] underline underline-offset-4 hover:opacity-80 transition-opacity duration-150"
          >
            docs/benchmarks.md
          </a>
        </div>
      </div>

      {/* Honest trade-off note */}
      <p className="max-w-[640px] text-[15px] leading-[1.6] text-[var(--fg-muted)]">
        Use <code className="font-mono text-[13px] text-[var(--fg)]">react-json-view-lite</code>{' '}
        (2.8 KB gzip) if you only render small static JSON. Use{' '}
        <code className="font-mono text-[13px] text-[var(--fg)]">json-pulse</code> when JSON
        streams, mutates live, or scales to 100k+ nodes.
      </p>
    </section>
  );
}
