import { useState } from 'react';
import { INSTALL_COMMANDS, type PackageManager } from '../lib/constants';
import { CheckIcon, CopyIcon } from './Icons';

interface InstallBarProps {
  onCopied: (message: string) => void;
}

const MANAGERS: readonly PackageManager[] = ['npm', 'pnpm', 'shadcn'];

export function InstallBar({ onCopied }: InstallBarProps) {
  const [pm, setPm] = useState<PackageManager>('npm');
  const [copied, setCopied] = useState(false);

  const command = INSTALL_COMMANDS[pm];

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(command);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    setCopied(true);
    onCopied(`Copied: ${command}`);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="inline-flex flex-col sm:flex-row sm:items-center gap-1.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-elevated)] p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04)] max-w-full">
      <div
        className="inline-flex items-center rounded-full bg-[var(--ds-bg-surface)] border border-[var(--ds-grid-line)] p-0.5 shrink-0"
        role="tablist"
        aria-label="Package manager"
      >
        {MANAGERS.map((item) => {
          const active = pm === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPm(item)}
              className={`px-2.5 h-7 text-[11.5px] font-medium rounded-full transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--ds-fg)] text-[var(--ds-bg-page)]'
                  : 'text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)]'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleCopy}
        title="Click to copy install command"
        className="group flex items-center justify-between gap-3 h-8 px-3 rounded-full text-left hover:bg-[var(--ds-bg-surface)] transition-colors cursor-pointer min-w-0 sm:w-[320px] md:w-[360px]"
      >
        <code className="font-mono text-[12px] text-[var(--ds-fg)] truncate">
          <span className="text-[var(--ds-fg-muted)] select-none mr-1.5">▲</span>
          {command}
        </code>
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ds-fg-muted)] group-hover:text-[var(--ds-fg)] shrink-0">
          {copied ? (
            <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <CopyIcon className="w-3.5 h-3.5" />
          )}
        </span>
      </button>
    </div>
  );
}
