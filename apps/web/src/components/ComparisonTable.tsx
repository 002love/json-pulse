import { COMPARISON_ROWS } from '../lib/recipes';

function CellBadge({ text, tone }: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' }) {
  const toneClasses =
    tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-400 font-medium'
      : tone === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'bad'
          ? 'text-rose-600 dark:text-rose-400'
          : 'text-[var(--muted-foreground)]';

  return <span className={toneClasses}>{text}</span>;
}

export function ComparisonTable() {
  return (
    <section id="compare" className="space-y-4">
      <div>
        <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
          Comparison
        </h2>
        <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">
          Built as a modern React 19 replacement for <code className="text-[12px]">react-json-view</code> when payloads stream live or scale past 100k nodes.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
                <th className="py-2.5 px-4 font-medium">Package</th>
                <th className="py-2.5 px-3 font-medium">React 19</th>
                <th className="py-2.5 px-3 font-medium">Streaming JSON</th>
                <th className="py-2.5 px-3 font-medium">DevTools Diff</th>
                <th className="py-2.5 px-3 font-medium">100k+ Virtualized</th>
                <th className="py-2.5 px-3 font-medium">Deps</th>
                <th className="py-2.5 px-4 font-medium text-right">Gzip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {COMPARISON_ROWS.map((row) => (
                <tr
                  key={row.name}
                  className={
                    row.highlight
                      ? 'bg-blue-500/[0.04] dark:bg-blue-400/[0.06]'
                      : 'hover:bg-[var(--surface-subtle)]/50'
                  }
                >
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono ${
                          row.highlight
                            ? 'font-semibold text-[var(--foreground)]'
                            : 'font-medium text-[var(--foreground)]'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.highlight && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-medium bg-blue-500/15 text-blue-600 dark:text-blue-400">
                          this
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--muted-foreground)]">{row.note}</div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <CellBadge {...row.react19} />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <CellBadge {...row.streaming} />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <CellBadge {...row.diffFlash} />
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <CellBadge {...row.virtualized} />
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[12px] tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                    {row.deps}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[12px] tabular-nums text-right text-[var(--ink-secondary)] whitespace-nowrap">
                    {row.gzip}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
