import {
  BENCHMARK_REPORT_URL,
  COMPARISON_ROWS,
  type ComparisonCell,
} from '../lib/recipes';

function CellValue({ cell }: { cell: ComparisonCell }) {
  return (
    <div className="flex flex-col items-end">
      <span
        className={`font-mono text-[13px] tabular-nums ${
          cell.muted
            ? 'text-[var(--fg-faint)]'
            : cell.strong
              ? 'font-semibold text-[var(--fg)]'
              : 'text-[var(--fg)]'
        }`}
      >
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
                  <div key={lib.key} className="flex items-baseline justify-between gap-3 py-1.5">
                    <span
                      className={`font-mono text-[13px] ${
                        lib.highlight ? 'font-semibold text-[var(--fg)]' : 'text-[var(--fg-muted)]'
                      }`}
                    >
                      {lib.label}
                    </span>
                    <span
                      className={`font-mono text-[13px] tabular-nums text-right ${
                        cell.muted
                          ? 'text-[var(--fg-faint)]'
                          : cell.strong
                            ? 'font-semibold text-[var(--fg)]'
                            : 'text-[var(--fg)]'
                      }`}
                    >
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
      <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3.5 space-y-1.5">
        <p className="text-[15px] leading-[1.55] text-[var(--fg)]">
          <span className="font-medium">200 KB stream, 500 chunks:</span>{' '}
          <code className="font-mono text-[13px]">json-pulse/core</code>{' '}
          <strong className="font-mono text-[13px] font-semibold">15.5 ms, 0 throws</strong>
          <span className="text-[var(--fg-muted)]">
            {' '}
            vs <code className="font-mono text-[13px]">jsonrepair + JSON.parse</code> 1,660 ms, 3
            throws (107.4× slower)
          </span>
        </p>
        <p className="font-mono text-[13px] text-[var(--fg-muted)]">
          Apple M3 · Node v22 · React 19.3.1 · Reproduce:{' '}
          <a
            href={BENCHMARK_REPORT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--fg)] underline underline-offset-4 hover:opacity-80"
          >
            node benchmarks/run.mjs → docs/benchmarks.md
          </a>
        </p>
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
