import { useCallback, useEffect, useRef, useState } from 'react';
import { ComparisonTable } from './components/ComparisonTable';
import { CheckIcon, GitHubIcon, MoonIcon, PulseLogo, SunIcon } from './components/Icons';
import { InstallBar } from './components/InstallBar';
import { Playground } from './components/Playground';
import { RecipesSection } from './components/RecipesSection';
import { DENTRY_URL, GITHUB_URL, HERO_BADGES, NPM_URL } from './lib/constants';

function getInitialDarkMode(): boolean {
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark');
  }
  return true;
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(getInitialDarkMode);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('jp-demo-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--page-bg)]/90 backdrop-blur-md">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 h-13 flex items-center justify-between gap-4">
          <a
            href="#"
            className="inline-flex items-center gap-2 text-[var(--foreground)] no-underline"
          >
            <PulseLogo className="w-5 h-5" />
            <span className="font-mono text-[13.5px] font-semibold tracking-[-0.02em]">
              json-pulse
            </span>
            <span className="px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] font-mono text-[10px] text-[var(--muted-foreground)]">
              0.1.0
            </span>
          </a>

          <nav className="flex items-center gap-1 sm:gap-2 text-[12.5px]">
            <a
              href="#playground"
              className="hidden sm:inline-block px-2 py-1 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              Playground
            </a>
            <a
              href="#recipes"
              className="hidden sm:inline-block px-2 py-1 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              Recipes
            </a>
            <a
              href="#compare"
              className="hidden sm:inline-block px-2 py-1 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              Compare
            </a>
            <a
              href="/llms.txt"
              className="hidden md:inline-block px-2 py-1 rounded-md font-mono text-[11.5px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              llms.txt
            </a>

            <span className="hidden sm:inline-block w-px h-3.5 bg-[var(--border)] mx-1" />

            <a
              href={NPM_URL}
              target="_blank"
              rel="noreferrer"
              className="px-2 py-1 rounded-md font-mono text-[11.5px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              npm
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="json-pulse on GitHub"
              className="inline-flex items-center justify-center w-7.5 h-7.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors"
            >
              <GitHubIcon className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-7.5 h-7.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              {isDark ? <SunIcon className="w-3.5 h-3.5" /> : <MoonIcon className="w-3.5 h-3.5" />}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1060px] w-full mx-auto px-4 sm:px-6 pt-5 pb-16 space-y-12">
        {/* First Screen: Compact Hero + Live Interactive Inspector */}
        <div className="space-y-3.5">
          <div className="space-y-2.5">
            <h1 className="text-[24px] sm:text-[29px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--foreground)]">
              DevTools-grade streaming JSON inspector for React 19.
            </h1>

            <p className="text-[13.5px] text-[var(--ink-secondary)] leading-relaxed">
              Streams unclosed LLM JSON live, flashes changes like Chrome DevTools, and virtualizes
              100k+ nodes — drop-in replacement for{' '}
              <code className="text-[12px] px-1 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)] text-[var(--foreground)]">
                react-json-view
              </code>
              .
            </p>

            {/* Honest Badges + 1-click Install Switcher */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {HERO_BADGES.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--surface)] font-mono text-[11px] text-[var(--ink-secondary)] whitespace-nowrap"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="w-full lg:w-[465px] shrink-0">
                <InstallBar onCopied={showToast} />
              </div>
            </div>
          </div>

          <Playground onToast={showToast} />
        </div>

        {/* Copy-Paste Recipes + Props */}
        <RecipesSection onToast={showToast} />

        {/* Honest Comparison Table */}
        <ComparisonTable />
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]/60">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[var(--muted-foreground)]">
          <div className="flex items-center gap-2">
            <span>
              Built by{' '}
              <a
                href={DENTRY_URL}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--foreground)] hover:underline underline-offset-4"
              >
                dentry.rocks
              </a>
            </span>
            <span className="text-[var(--border-strong)]">·</span>
            <span>MIT License</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11.5px]">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--foreground)] transition-colors"
            >
              GitHub
            </a>
            <a
              href={NPM_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--foreground)] transition-colors"
            >
              npm
            </a>
            <a
              href="/r/json-pulse.json"
              className="hover:text-[var(--foreground)] transition-colors"
            >
              shadcn registry
            </a>
            <a href="/llms.txt" className="hover:text-[var(--foreground)] transition-colors">
              llms.txt
            </a>
            <a href="/llms-full.txt" className="hover:text-[var(--foreground)] transition-colors">
              llms-full.txt
            </a>
          </div>
        </div>
      </footer>

      {/* Live Mini-Toast for Copy Path / Copy Value / Install Command */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="copy-toast"
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 max-w-[min(92vw,420px)] px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--foreground)] text-[var(--background)] shadow-lg font-mono text-[11.5px]"
        >
          <CheckIcon className="w-3.5 h-3.5 shrink-0 text-emerald-400 dark:text-emerald-600" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
