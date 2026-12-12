import { useCallback, useEffect, useRef, useState } from 'react';
import { ComparisonTable } from './components/ComparisonTable';
import { MoonIcon, SunIcon } from './components/Icons';
import { InstallBar } from './components/InstallBar';
import { Playground } from './components/Playground';
import { RecipesSection } from './components/RecipesSection';
import { DENTRY_URL, GITHUB_URL, NPM_URL } from './lib/constants';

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
    }, 1600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)]">
      {/* Minimal Nav (960px, h-14 = 56px) */}
      <header className="max-w-[960px] w-full mx-auto px-5 h-14 flex items-center justify-between">
        <a
          href="#"
          className="text-[15px] font-medium tracking-[-0.01em] text-[var(--fg)] no-underline"
        >
          json-pulse
        </a>

        <nav className="flex items-center gap-4">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150"
          >
            GitHub
          </a>
          <a
            href={NPM_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150"
          >
            npm
          </a>
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
          >
            {isDark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
          </button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero (680px editorial column, pt-72px / pb-40px) */}
        <section className="max-w-[680px] mx-auto px-5 pt-14 md:pt-[72px] pb-10 space-y-5">
          <h1
            className="font-semibold tracking-[-0.025em] leading-[1.12] text-[var(--fg)]"
            style={{ fontSize: 'var(--t-xl)' }}
          >
            JSON inspector for data that&apos;s still arriving.
          </h1>

          <p className="text-[15px] leading-[1.6] text-[var(--fg-muted)] max-w-[560px]">
            Renders partial streams, 100k+ nodes and live diffs in one React component. Zero
            dependencies, React ≥18.
          </p>

          <div className="pt-1">
            <InstallBar onCopied={showToast} />
          </div>
        </section>

        {/* Interactive Playground (960px stage directly beneath Hero) */}
        <div className="max-w-[960px] mx-auto px-5">
          <Playground onToast={showToast} />
        </div>

        {/* Recipes + Migration (680px column, 96-128px vertical breathing room) */}
        <div className="max-w-[680px] mx-auto px-5 mt-24 md:mt-32">
          <RecipesSection onToast={showToast} />
        </div>

        {/* Comparison (680px column, 96-128px vertical breathing room) */}
        <div className="max-w-[680px] mx-auto px-5 mt-24 md:mt-32">
          <ComparisonTable />
        </div>
      </main>

      {/* Quiet Single-Line Footer (680px, pt-96px / pb-48px) */}
      <footer className="max-w-[680px] w-full mx-auto px-5 pt-24 pb-12">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-[var(--fg-muted)]">
          <span>
            Built by{' '}
            <a
              href={DENTRY_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--fg)] hover:underline underline-offset-4"
            >
              dentry.rocks
            </a>
          </span>
          <span aria-hidden="true">·</span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--fg)] transition-colors duration-150"
          >
            GitHub
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={NPM_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--fg)] transition-colors duration-150"
          >
            npm
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/r/json-pulse.json"
            className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
          >
            /r/json-pulse.json
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/llms.txt"
            className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
          >
            /llms.txt
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/llms-full.txt"
            className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
          >
            /llms-full.txt
          </a>
        </div>
      </footer>

      {/* Centered Monochrome Copy Toast (1.6s) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="copy-toast"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,440px)] px-3.5 py-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--fg)] text-[var(--bg)] font-mono text-[13px] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
