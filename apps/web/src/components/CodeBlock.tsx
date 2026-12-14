import { useMemo, useState, type ReactNode } from 'react';
import { tokenizeLine, type HighlightLanguage } from '../lib/highlight.mjs';
import { CheckIcon, CopyIcon } from './Icons';

interface CodeBlockProps {
  code: string;
  language?: HighlightLanguage;
  showCopy?: boolean;
  onCopied?: (message: string) => void;
}

function renderHighlightedLine(
  line: string,
  lineIndex: number,
  language: HighlightLanguage,
): ReactNode[] {
  return tokenizeLine(line, language).map((token, tokIndex) =>
    token.cls ? (
      <span key={`${lineIndex}-${tokIndex}`} className={token.cls}>
        {token.text}
      </span>
    ) : (
      token.text
    ),
  );
}

export function CodeBlock({
  code,
  language = 'tsx',
  showCopy = true,
  onCopied,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard errors
    }
    setCopied(true);
    onCopied?.('Copied snippet');
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="relative rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]">
      {showCopy && (
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          title="Copy code"
          className="absolute top-2.5 right-2.5 inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors duration-150 cursor-pointer"
        >
          {copied ? (
            <CheckIcon className="w-4 h-4 text-[var(--fg)]" />
          ) : (
            <CopyIcon className="w-4 h-4" />
          )}
        </button>
      )}

      <pre
        className={`m-0 p-4 ${showCopy ? 'pr-12' : ''} overflow-x-auto jp-clean-scroll font-mono text-[13px] leading-[1.65] text-[var(--fg)]`}
      >
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="min-h-[1.65em]">
              {renderHighlightedLine(line, idx, language)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
