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
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1">
      <div
        className="inline-flex items-center rounded-md bg-[var(--surface-subtle)] p-0.5 shrink-0"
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
              className={`px-2.5 py-1 text-[11px] font-medium rounded-[5px] transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--surface)] text-[var(--foreground)] shadow-2xs border border-[var(--border)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent'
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
        className="group flex items-center justify-between gap-3 flex-1 min-w-0 px-2.5 py-1 rounded-md text-left hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
      >
        <code className="font-mono text-[12px] text-[var(--foreground)] truncate">
          <span className="text-[var(--muted-foreground)] select-none mr-1.5">$</span>
          {command}
        </code>
        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted-foreground)] group-hover:text-[var(--foreground)] shrink-0">
          {copied ? (
            <>
              <CheckIcon className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <CopyIcon className="w-3.5 h-3.5" />
          )}
        </span>
      </button>
    </div>
  );
}
