import { COMPARISON_ROWS } from '../lib/recipes';

function CellBadge({ text, tone }: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' }) {
  const toneClasses =
    tone === 'good'
      ? 'text-emerald-700 dark:text-[#50e3c2] font-medium'
      : tone === 'warn'
        ? 'text-amber-700 dark:text-[#f5a623]'
        : tone === 'bad'
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-[var(--ds-fg-muted)]';

  return <span className={toneClasses}>{text}</span>;
}

export function ComparisonTable() {
  return (
    <div id="compare" className="divide-y divide-[var(--ds-grid-line)]">
      {/* Header Band */}
      <div className="px-5 sm:px-8 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ds-fg-muted)]">
            Benchmarks & Matrix
          </div>
          <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.035em] leading-[1.12] text-[var(--ds-fg)]">
            Why teams replace <span className="font-mono text-[0.9em]">react-json-view</span>.
          </h2>
        </div>
        <p className="text-[13.5px] text-[var(--ds-fg-secondary)] max-w-[380px] leading-relaxed">
          Honest feature & footprint comparison against the most downloaded React JSON viewers and
          repair parsers.
        </p>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-[12.5px]">
          <thead>
            <tr className="border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] text-[10.5px] font-mono uppercase tracking-[0.08em] text-[var(--ds-fg-muted)]">
              <th className="py-3 px-5 sm:px-8 font-medium">Package</th>
              <th className="py-3 px-3.5 font-medium">React 19</th>
              <th className="py-3 px-3.5 font-medium">Streaming JSON</th>
              <th className="py-3 px-3.5 font-medium">DevTools Diff</th>
              <th className="py-3 px-3.5 font-medium">100k+ Virtualized</th>
              <th className="py-3 px-3.5 font-medium">Deps</th>
              <th className="py-3 px-5 sm:px-8 font-medium text-right">Gzip</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ds-grid-line)]">
            {COMPARISON_ROWS.map((row) => (
              <tr
                key={row.name}
                className={
                  row.highlight
                    ? 'bg-[#0070f3]/[0.045] dark:bg-[#3291ff]/[0.075]'
                    : 'hover:bg-[var(--ds-bg-surface)]/60 transition-colors'
                }
              >
                <td className="py-3.5 px-5 sm:px-8 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono ${
                        row.highlight
                          ? 'font-semibold text-[var(--ds-fg)]'
                          : 'font-medium text-[var(--ds-fg)]'
                      }`}
                    >
                      {row.name}
                    </span>
                    {row.highlight && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-medium bg-[var(--ds-fg)] text-[var(--ds-bg-page)]">
                        v0.1.0
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-[var(--ds-fg-muted)] mt-0.5">{row.note}</div>
                </td>
                <td className="py-3.5 px-3.5 whitespace-nowrap">
                  <CellBadge {...row.react19} />
                </td>
                <td className="py-3.5 px-3.5 whitespace-nowrap">
                  <CellBadge {...row.streaming} />
                </td>
                <td className="py-3.5 px-3.5 whitespace-nowrap">
                  <CellBadge {...row.diffFlash} />
                </td>
                <td className="py-3.5 px-3.5 whitespace-nowrap">
                  <CellBadge {...row.virtualized} />
                </td>
                <td className="py-3.5 px-3.5 font-mono text-[12px] tabular-nums text-[var(--ds-fg-secondary)] whitespace-nowrap">
                  {row.deps}
                </td>
                <td className="py-3.5 px-5 sm:px-8 font-mono text-[12px] tabular-nums text-right text-[var(--ds-fg)] whitespace-nowrap">
                  {row.gzip}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
