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
    <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border)] bg-[var(--surface-subtle)]">
        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
          {filename ?? 'snippet.tsx'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <CheckIcon className="w-3 h-3 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto font-mono text-[12px] leading-[1.6] text-[var(--foreground)] m-0">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="min-h-[1.6em]">
              {highlightLine(line, idx)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
