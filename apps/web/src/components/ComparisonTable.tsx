import { COMPARISON_FEATURE_ROWS } from '../lib/recipes';

export function ComparisonTable() {
  return (
    <section id="compare" className="space-y-6">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">Comparison</h2>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="py-3 pr-4 text-[13px] font-normal text-[var(--fg-muted)]" />
              <th className="py-3 px-3 text-right font-mono text-[13px] font-medium text-[var(--fg)] bg-[var(--bg-subtle)] rounded-t-[6px] whitespace-nowrap">
                json-pulse
              </th>
              <th className="py-3 px-3 text-right font-mono text-[13px] font-normal text-[var(--fg-muted)] whitespace-nowrap">
                react-json-view
              </th>
              <th className="py-3 px-3 text-right font-mono text-[13px] font-normal text-[var(--fg-muted)] whitespace-nowrap">
                @uiw/react-json-view
              </th>
              <th className="py-3 pl-3 text-right font-mono text-[13px] font-normal text-[var(--fg-muted)] whitespace-nowrap">
                react-json-view-lite
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {COMPARISON_FEATURE_ROWS.map((row) => (
              <tr key={row.feature}>
                <td className="py-3 pr-4 text-[15px] text-[var(--fg)]">{row.feature}</td>
                <td className="py-3 px-3 text-right font-mono text-[13px] tabular-nums bg-[var(--bg-subtle)] text-[var(--fg)] whitespace-nowrap">
                  <span className={row.pulse === '—' ? 'text-[var(--fg-faint)]' : undefined}>
                    {row.pulse}
                  </span>
                </td>
                <td className="py-3 px-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap">
                  <span className={row.rjv === '—' ? 'text-[var(--fg-faint)]' : 'text-[var(--fg)]'}>
                    {row.rjv}
                  </span>
                </td>
                <td className="py-3 px-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap">
                  <span className={row.uiw === '—' ? 'text-[var(--fg-faint)]' : 'text-[var(--fg)]'}>
                    {row.uiw}
                  </span>
                </td>
                <td className="py-3 pl-3 text-right font-mono text-[13px] tabular-nums whitespace-nowrap">
                  <span
                    className={row.lite === '—' ? 'text-[var(--fg-faint)]' : 'text-[var(--fg)]'}
                  >
                    {row.lite}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 text-[15px] leading-[1.6] text-[var(--fg-muted)]">
        <p>
          Use <code className="font-mono text-[13px] text-[var(--fg)]">react-json-view-lite</code>{' '}
          if you only render small static JSON. Use{' '}
          <code className="font-mono text-[13px] text-[var(--fg)]">json-pulse</code> when JSON
          streams, mutates live, or exceeds thousands of nodes (11.5 KB gzip, or 6.3 KB headless
          core).
        </p>
        <p>
          Need to repair broken JSON server-side? Pair any viewer with{' '}
          <code className="font-mono text-[13px] text-[var(--fg)]">jsonrepair</code>. Peer ranges
          and dependency counts verified via npm registry.
        </p>
      </div>
    </section>
  );
}
