import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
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

type ViewTransitionDocument = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    ready: Promise<void>;
  };
};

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

  const handleToggleTheme = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const nextDark = !isDark;
      const doc = document as ViewTransitionDocument;
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const applyTheme = () => {
        document.documentElement.classList.toggle('dark', nextDark);
        flushSync(() => setIsDark(nextDark));
      };

      if (!doc.startViewTransition || reducedMotion) {
        applyTheme();
        return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      const transition = doc.startViewTransition(applyTheme);
      void transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 450,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        );
      });
    },
    [isDark],
  );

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
      {/* Minimal Nav — aligned to unified 960px left rail */}
      <header className="max-w-[960px] w-full mx-auto px-6 h-14 flex items-center justify-between">
        <a
          href="#"
          className="font-mono text-[15px] font-medium tracking-[-0.02em] text-[var(--fg)] no-underline"
        >
          json-pulse
        </a>

        <nav className="flex items-center gap-5">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-150"
          >
            GitHub ↗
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
            onClick={handleToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg-subtle)] transition-colors duration-150 cursor-pointer"
          >
            {isDark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
          </button>
        </nav>
      </header>

      {/* Single unified 960px left rail across every section */}
      <main className="flex-1 max-w-[960px] w-full mx-auto px-6">
        {/* Hero */}
        <section className="pt-14 md:pt-[72px] pb-10 space-y-5">
          <h1
            className="max-w-[760px] font-semibold tracking-[-0.025em] leading-[1.12] text-[var(--fg)]"
            style={{ fontSize: 'var(--t-xl)' }}
          >
            JSON inspector for data that&apos;s still arriving.
          </h1>

          <p className="max-w-[600px] text-[15px] leading-[1.6] text-[var(--fg-muted)]">
            Renders partial streams, 100k+ nodes and live diffs in one React component. Zero
            dependencies, React ≥18.
          </p>

          <div className="pt-1">
            <InstallBar onCopied={showToast} />
          </div>
        </section>

        {/* Interactive Playground (full 960px) */}
        <Playground onToast={showToast} />

        {/* Recipes + Migration (aligned to 960px left rail, inner text/code 640-680px) */}
        <div className="mt-24 md:mt-32">
          <RecipesSection onToast={showToast} />
        </div>

        {/* Comparison (full 960px, table-fixed, zero horizontal scroll) */}
        <div className="mt-24 md:mt-32">
          <ComparisonTable />
        </div>
      </main>

      {/* Clean two-sided Footer — no middle dots */}
      <footer className="max-w-[960px] w-full mx-auto px-6 pt-24 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-[13px] text-[var(--fg-muted)]">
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

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--fg)] transition-colors duration-150"
            >
              GitHub
            </a>
            <a
              href={NPM_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--fg)] transition-colors duration-150"
            >
              npm
            </a>
            <a
              href="/r/json-pulse.json"
              className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
            >
              /r/json-pulse.json
            </a>
            <a
              href="/llms.txt"
              className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
            >
              /llms.txt
            </a>
            <a
              href="/llms-full.txt"
              className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
            >
              /llms-full.txt
            </a>
          </div>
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
