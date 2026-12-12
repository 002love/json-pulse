import { useMemo, useState, type ReactNode } from 'react';
import { CheckIcon, CopyIcon } from './Icons';

interface CodeBlockProps {
  code: string;
  filename?: string;
  onCopied?: (message: string) => void;
}

const TOKEN_RE =
  /(\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b(?:import|export|from|function|return|const|let|async|await|while|if|break|type|as|true|false|null|undefined|new)\b|<\/?[A-Za-z][A-Za-z0-9._-]*|\b\d+(?:\.\d+)?\b)/g;

function highlightLine(line: string, lineIndex: number): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokIndex = 0;

  TOKEN_RE.lastIndex = 0;
  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let cls = '';
    if (token.startsWith('//')) {
      cls = 'tok-com';
    } else if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
      cls = 'tok-str';
    } else if (token.startsWith('<')) {
      cls = 'tok-tag';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    } else {
      cls = 'tok-kw';
    }
    parts.push(
      <span key={`${lineIndex}-${tokIndex++}`} className={cls}>
        {token}
      </span>,
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export function CodeBlock({ code, filename, onCopied }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => code.split('\n'), [code]);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard errors
    }
    setCopied(true);
    onCopied?.(filename ? `Copied ${filename}` : 'Copied snippet');
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="rounded-lg border border-[var(--ds-grid-line)] bg-[var(--ds-bg-code)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2 h-2 rounded-full bg-[var(--ds-border-strong)]" />
            <span className="w-2 h-2 rounded-full bg-[var(--ds-border-strong)]" />
            <span className="w-2 h-2 rounded-full bg-[var(--ds-border-strong)]" />
          </span>
          <span className="font-mono text-[11.5px] text-[var(--ds-fg-muted)] truncate pl-1">
            {filename ?? 'snippet.tsx'}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 h-6.5 rounded-md border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[11px] font-medium text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer shrink-0"
        >
          {copied ? (
            <>
              <CheckIcon className="w-3 h-3 text-emerald-500" />
              <span className="text-emerald-600 dark:text-[#50e3c2]">Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[12px] leading-[1.68] text-[var(--ds-fg)] m-0">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="flex min-h-[1.68em]">
              <span
                className="select-none w-7 pr-3 text-right text-[11px] tabular-nums text-[var(--ds-fg-muted)]/45 shrink-0"
                aria-hidden="true"
              >
                {idx + 1}
              </span>
              <span className="flex-1">{highlightLine(line, idx)}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
