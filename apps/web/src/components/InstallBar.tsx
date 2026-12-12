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
    onCopied(`Copied · ${command}`);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="flex items-center h-11 max-w-[520px] rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] pl-3.5 pr-1.5 gap-3">
      <div
        className="flex items-center gap-3 h-full shrink-0"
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
              className={`relative h-full inline-flex items-center text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                active
                  ? 'text-[var(--fg)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {item}
              {active && (
                <span
                  className="absolute inset-x-0 bottom-[-1px] h-[1px] bg-[var(--fg)]"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      <span className="w-px h-4 bg-[var(--border)] shrink-0" aria-hidden="true" />

      <code
        title={command}
        className="flex-1 min-w-0 font-mono text-[13px] text-[var(--fg)] truncate select-all"
      >
        {command}
      </code>

      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${command}`}
        title="Copy command"
        className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors duration-150 cursor-pointer shrink-0"
      >
        {copied ? <CheckIcon className="w-4 h-4 text-[var(--fg)]" /> : <CopyIcon className="w-4 h-4" />}
      </button>
    </div>
  );
}
