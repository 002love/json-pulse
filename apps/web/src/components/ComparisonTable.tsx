import {
  BENCHMARK_GROUPS,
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
    <span
      className={`inline-flex items-center justify-end ${!hasText ? '-mr-[2px]' : ''} text-[var(--fg-faint)]`}
    >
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
        {cell.icon && (
          <CellIcon icon={cell.icon} strong={cell.strong} hasText={Boolean(cell.main)} />
        )}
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
    <section id="compare" className="space-y-8">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">
        Benchmarks &amp; Comparison
      </h2>

      {/* 3-Column Small Multiples — clean trackless bars, zero extra chrome */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
          {BENCHMARK_GROUPS.map((group) => {
            const maxMs = Math.max(...group.entries.map((entry) => entry.ms));
            return (
              <div key={group.id} className="p-5 flex flex-col justify-between gap-5">
                <div className="space-y-1.5">
                  <h3 className="text-[13px] font-medium text-[var(--fg-muted)]">{group.title}</h3>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[26px] font-semibold tracking-[-0.03em] leading-none tabular-nums text-[var(--fg)]">
                      {group.headline}
                    </span>
                    <span className="text-[13px] text-[var(--fg-faint)]">faster</span>
                  </div>
                  <p className="font-mono text-[13px] tabular-nums text-[var(--fg-faint)]">
                    {group.subtitle}
                  </p>
                </div>

                <div className="space-y-3.5">
                  {group.entries.map((entry) => {
                    const widthPct = maxMs > 0 ? (entry.ms / maxMs) * 100 : 0;
                    return (
                      <div key={entry.label} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 font-mono text-[13px] leading-none tabular-nums">
                          <span
                            className={`truncate ${
                              entry.highlight
                                ? 'font-semibold text-[var(--fg)]'
                                : 'text-[var(--fg-muted)]'
                            }`}
                          >
                            {entry.label}
                          </span>
                          <span
                            className={`shrink-0 ${
                              entry.highlight
                                ? 'font-semibold text-[var(--fg)]'
                                : 'text-[var(--fg-muted)]'
                            }`}
                          >
                            {entry.valueText}
                          </span>
                        </div>
                        <div
                          className={`h-[6px] rounded-[2px] min-w-[6px] ${
                            entry.highlight
                              ? 'bg-[var(--accent)]'
                              : 'bg-[var(--border-strong)]/35'
                          }`}
                          style={{ width: `${widthPct}%` }}
                          aria-hidden="true"
                        />
                      </div>
                    );
                  })}

                  {group.footnote && (
                    <p className="font-mono text-[13px] text-[var(--fg-faint)] pt-1">
                      {group.footnote}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[13px] tabular-nums text-[var(--fg-faint)]">
          <span>Lower is better · Apple M3 · Node v22 · React 19.3.1 · node benchmarks/run.mjs</span>
          <a
            href={BENCHMARK_REPORT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[var(--fg-muted)] hover:text-[var(--fg)] underline underline-offset-4 transition-colors duration-150"
          >
            Full report
          </a>
        </div>
      </div>

      {/* Capabilities & Bundle Matrix (Desktop: full 960px table-fixed) */}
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

      {/* Capabilities & Bundle Matrix (Mobile < md) */}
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
                        <CellIcon
                          icon={cell.icon}
                          strong={cell.strong}
                          hasText={Boolean(cell.main)}
                        />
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
