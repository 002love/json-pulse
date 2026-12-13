import docsContent from '../lib/docs-content.json';

export function DocsAndFaqSection() {
  return (
    <div className="space-y-20">
      {/* Overview, Formats, Concrete Example, Limitations, How to Use */}
      <section id="documentation" className="max-w-[680px] space-y-10">
        <div className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">
            {docsContent.overview.heading}
          </h2>
          {docsContent.overview.paragraphs.map((paragraph, idx) => (
            <p key={idx} className="text-[15px] leading-[1.6] text-[var(--fg-muted)]">
              {paragraph}
            </p>
          ))}
        </div>

        <div className="space-y-4">
          <h3 className="text-[15px] font-semibold text-[var(--fg)]">Input &amp; Output Formats</h3>
          <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {docsContent.formats.map((item) => (
              <div key={item.label} className="py-3.5 space-y-1">
                <dt className="font-mono text-[13px] font-medium text-[var(--fg)]">{item.label}</dt>
                <dd className="text-[14px] leading-[1.6] text-[var(--fg-muted)]">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-4">
          <h3 className="text-[15px] font-semibold text-[var(--fg)]">
            {docsContent.concreteExample.heading}
          </h3>
          <div className="space-y-3">
            <div>
              <p className="mb-1.5 font-mono text-[12px] text-[var(--fg-faint)]">
                {docsContent.concreteExample.inputLabel}
              </p>
              <pre className="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto jp-clean-scroll font-mono text-[13px] leading-[1.6] text-[var(--fg)]">
                <code>{docsContent.concreteExample.input}</code>
              </pre>
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[12px] text-[var(--fg-faint)]">
                {docsContent.concreteExample.outputLabel}
              </p>
              <pre className="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto jp-clean-scroll font-mono text-[13px] leading-[1.6] text-[var(--fg)]">
                <code>{docsContent.concreteExample.output}</code>
              </pre>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--fg)]">How to Use</h3>
          <ol className="list-decimal pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">
            {docsContent.steps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--fg)]">Limits &amp; Constraints</h3>
          <ul className="list-disc pl-5 space-y-2 text-[14px] leading-[1.6] text-[var(--fg-muted)]">
            {docsContent.limitations.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Deterministic Example Pages */}
      <section id="examples" className="space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">
            Worked Examples
          </h2>
          <p className="max-w-[640px] text-[14px] leading-[1.6] text-[var(--fg-muted)]">
            Standalone pages with concrete input-to-output traces and copyable React code.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {docsContent.examples.map((example) => (
            <a
              key={example.slug}
              href={`/examples/${example.slug}/`}
              className="group block p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] transition-colors duration-150 no-underline space-y-1.5"
            >
              <div className="text-[14px] font-medium text-[var(--fg)] group-hover:underline underline-offset-4">
                {example.heading}
              </div>
              <p className="text-[13px] leading-[1.55] text-[var(--fg-muted)]">{example.summary}</p>
            </a>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-[680px] space-y-5">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">FAQ</h2>
        <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {docsContent.faq.map((item) => (
            <div key={item.question} className="py-4 space-y-1.5">
              <h3 className="text-[15px] font-medium text-[var(--fg)]">{item.question}</h3>
              <p className="text-[14px] leading-[1.6] text-[var(--fg-muted)]">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
