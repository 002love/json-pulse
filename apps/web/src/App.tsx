import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { ComparisonTable } from './components/ComparisonTable';
import { DocsAndFaqSection } from './components/DocsAndFaqSection';
import { GitHubIcon, MoonIcon, StarIcon, SunIcon } from './components/Icons';
import { InstallBar } from './components/InstallBar';
import { Playground } from './components/Playground';
import { RecipesSection } from './components/RecipesSection';
import { DENTRY_URL, GITHUB_REPO, GITHUB_URL, NPM_URL, PACKAGE_VERSION } from './lib/constants';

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

function formatStars(count: number): string {
  if (count >= 1000) {
    const k = count / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return count.toLocaleString();
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(getInitialDarkMode);
  const [stars, setStars] = useState<number | null>(() => {
    try {
      const cached = sessionStorage.getItem('jp-gh-stars');
      if (cached !== null) {
        const parsed = Number(cached);
        if (Number.isFinite(parsed) && parsed >= 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${GITHUB_REPO}`, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stargazers_count?: unknown } | null) => {
        if (data && typeof data.stargazers_count === 'number') {
          setStars(data.stargazers_count);
          try {
            sessionStorage.setItem('jp-gh-stars', String(data.stargazers_count));
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch(() => {
        // ignore network / abort errors
      });
    return () => controller.abort();
  }, []);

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
        <div className="flex items-center gap-2.5">
          <a
            href="#"
            className="font-mono text-[15px] font-medium tracking-[-0.02em] text-[var(--fg)] no-underline"
          >
            json-pulse
          </a>
          <a
            href={NPM_URL}
            target="_blank"
            rel="noreferrer"
            title={`json-pulse v${PACKAGE_VERSION} on npm`}
            className="inline-flex items-center px-1.5 py-0.5 rounded-[5px] border border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[11px] leading-none tabular-nums text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)] transition-colors duration-150 no-underline"
          >
            v{PACKAGE_VERSION}
          </a>
        </div>

        <nav className="flex items-center gap-2">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={stars !== null ? `GitHub (${stars} stars)` : 'GitHub'}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] text-[13px] leading-none text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)] transition-colors duration-150 no-underline"
          >
            <GitHubIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="leading-none">GitHub</span>
            {stars !== null && (
              <>
                <span className="w-px h-3 bg-[var(--border)] mx-0.5" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 text-[13px] leading-none tabular-nums text-[var(--fg)]">
                  <StarIcon className="w-3.5 h-3.5 shrink-0 text-[var(--fg-muted)]" />
                  <span className="leading-none">{formatStars(stars)}</span>
                </span>
              </>
            )}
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

        {/* Documentation, Worked Examples, and FAQ */}
        <div className="mt-24 md:mt-32">
          <DocsAndFaqSection onToast={showToast} />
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
            <a
              href="/sitemap.xml"
              className="font-mono hover:text-[var(--fg)] transition-colors duration-150"
            >
              /sitemap.xml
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
