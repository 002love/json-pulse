import { useMemo, useState, type ReactNode } from 'react';
import { CheckIcon, CopyIcon } from './Icons';

interface CodeBlockProps {
  code: string;
  onCopied?: (message: string) => void;
}

const TOKEN_RE =
  /(\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b(?:import|export|from|function|return|const|let|type|as|true|false|null|undefined|new)\b|\b\d+(?:\.\d+)?\b)/g;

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

export function CodeBlock({ code, onCopied }: CodeBlockProps) {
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
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy code"
        title="Copy code"
        className="absolute top-2.5 right-2.5 inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors duration-150 cursor-pointer"
      >
        {copied ? <CheckIcon className="w-4 h-4 text-[var(--fg)]" /> : <CopyIcon className="w-4 h-4" />}
      </button>

      <pre className="m-0 p-4 pr-12 overflow-x-auto font-mono text-[13px] leading-[1.65] text-[var(--fg)]">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="min-h-[1.65em]">
              {highlightLine(line, idx)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
