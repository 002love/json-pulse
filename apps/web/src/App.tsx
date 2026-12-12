import { useCallback, useEffect, useRef, useState } from 'react';
import { ComparisonTable } from './components/ComparisonTable';
import { EngineeringGrid } from './components/EngineeringGrid';
import { GridSection } from './components/GridSection';
import {
  BoltIcon,
  CheckIcon,
  GitHubIcon,
  MoonIcon,
  PulseLogo,
  SunIcon,
} from './components/Icons';
import { InstallBar } from './components/InstallBar';
import { Playground, type ScenarioId } from './components/Playground';
import { RecipesSection } from './components/RecipesSection';
import { DENTRY_URL, GITHUB_URL, HERO_METRICS, NPM_URL } from './lib/constants';

function getInitialDarkMode(): boolean {
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark');
  }
  return true;
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(getInitialDarkMode);
  const [scenario, setScenario] = useState<ScenarioId>('stream');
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

  const handleJumpToStress = useCallback(() => {
    setScenario('stress');
    document.getElementById('playground')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--ds-bg-page)] text-[var(--ds-fg)]">
      {/* Vercel-style Glassmorphic Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)]/80 backdrop-blur-xl">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <a
              href="#"
              className="inline-flex items-center gap-2.5 text-[var(--ds-fg)] no-underline group"
            >
              <PulseLogo className="w-5 h-5" />
              <span className="font-mono text-[14px] font-semibold tracking-[-0.03em]">
                json-pulse
              </span>
              <span className="px-1.5 py-0.5 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] font-mono text-[10px] text-[var(--ds-fg-muted)]">
                0.1.0
              </span>
            </a>

            <nav className="hidden md:flex items-center gap-1 text-[13px]">
              {[
                { href: '#playground', label: 'Playground' },
                { href: '#architecture', label: 'Architecture' },
                { href: '#recipes', label: 'Recipes' },
                { href: '#compare', label: 'Compare' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="px-3 py-1.5 rounded-full text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:bg-[var(--ds-bg-surface)] transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 text-[12.5px]">
            <a
              href="/llms.txt"
              className="hidden sm:inline-flex items-center h-8 px-2.5 rounded-full font-mono text-[11.5px] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:bg-[var(--ds-bg-surface)] transition-colors"
            >
              llms.txt
            </a>
            <a
              href={NPM_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center h-8 px-2.5 rounded-full font-mono text-[11.5px] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:bg-[var(--ds-bg-surface)] transition-colors"
            >
              npm
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="json-pulse on GitHub"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors"
            >
              <GitHubIcon className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-page)] text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors cursor-pointer"
            >
              {isDark ? <SunIcon className="w-3.5 h-3.5" /> : <MoonIcon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Architectural Grid Container */}
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-3 sm:px-6">
        {/* HERO + LIVE WORKBENCH SECTION */}
        <GridSection noTopBorder className="relative overflow-hidden">
          {/* Subtle Dot Matrix Backdrop in Hero Header */}
          <div className="relative vercel-dot-grid">
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[var(--ds-bg-page)]/40 to-[var(--ds-bg-page)]"
              aria-hidden="true"
            />

            <div className="relative px-5 sm:px-10 pt-10 sm:pt-14 pb-8 sm:pb-10 text-center flex flex-col items-center">
              {/* Top Release Pill */}
              <a
                href="#compare"
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-elevated)]/90 backdrop-blur-xs text-[12px] text-[var(--ds-fg-secondary)] hover:border-[var(--ds-border-strong)] transition-colors mb-5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0070f3] dark:bg-[#3291ff]" />
                <span>React 19 alternative to</span>
                <code className="font-mono text-[11.5px] text-[var(--ds-fg)]">react-json-view</code>
                <span className="text-[var(--ds-fg-muted)]">→</span>
              </a>

              {/* Sculptural Vercel Display Headline */}
              <h1 className="vercel-hero-title text-[36px] sm:text-[52px] lg:text-[60px] font-semibold tracking-[-0.045em] leading-[1.04] max-w-[820px]">
                Stream JSON at the speed of tokens.
              </h1>

              {/* Crisp Technical Subtitle */}
              <p className="mt-4 text-[15px] sm:text-[17px] text-[var(--ds-fg-secondary)] max-w-[650px] leading-[1.55]">
                DevTools-grade streaming JSON inspector for React 19. Renders unclosed LLM
                tool-calls live, flashes mutations like Chrome DevTools, and virtualizes 100,000+
                nodes with zero dependencies.
              </p>

              {/* Primary Action + Vercel Command Pill */}
              <div className="mt-7 flex flex-col md:flex-row items-center justify-center gap-3 w-full">
                <button
                  type="button"
                  onClick={handleJumpToStress}
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-full bg-[var(--ds-fg)] text-[var(--ds-bg-page)] text-[13.5px] font-medium hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                >
                  <BoltIcon className="w-3.5 h-3.5" />
                  Run 108k Stress Test
                </button>

                <InstallBar onCopied={showToast} />
              </div>
            </div>
          </div>

          {/* Live Interactive Console */}
          <div className="px-3 sm:px-6 pb-7 sm:pb-9">
            <Playground
              scenario={scenario}
              onScenarioChange={setScenario}
              onToast={showToast}
            />
          </div>

          {/* 4-Column Architectural Metrics Band */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[var(--ds-grid-line)] divide-x divide-y lg:divide-y-0 divide-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)]/45">
            {HERO_METRICS.map((metric) => (
              <div key={metric.label} className="px-5 sm:px-7 py-5">
                <div className="font-mono text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] tabular-nums text-[var(--ds-fg)]">
                  {metric.value}
                </div>
                <div className="text-[12px] text-[var(--ds-fg-muted)] mt-0.5">{metric.label}</div>
              </div>
            ))}
          </div>
        </GridSection>

        {/* ENGINE ARCHITECTURE BENTO (4 Interactive Engineering Modules) */}
        <GridSection>
          <EngineeringGrid onJumpToStress={handleJumpToStress} />
        </GridSection>

        {/* COPY-PASTE RECIPES + PROPS REFERENCE */}
        <GridSection>
          <RecipesSection onToast={showToast} />
        </GridSection>

        {/* COMPARISON MATRIX */}
        <GridSection showBottomCrosshairs className="border-b">
          <ComparisonTable />
        </GridSection>
      </main>

      {/* Clean Vercel-style Minimal Footer */}
      <footer className="max-w-[1120px] w-full mx-auto px-3 sm:px-6">
        <div className="px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-[var(--ds-fg-muted)]">
          <div className="flex items-center gap-2.5">
            <PulseLogo className="w-4 h-4 text-[var(--ds-fg)]" />
            <span>
              Built by{' '}
              <a
                href={DENTRY_URL}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--ds-fg)] hover:underline underline-offset-4"
              >
                dentry.rocks
              </a>
            </span>
            <span className="text-[var(--ds-border-strong)]">·</span>
            <span>MIT License</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11.5px]">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--ds-fg)] transition-colors"
            >
              GitHub
            </a>
            <a
              href={NPM_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--ds-fg)] transition-colors"
            >
              npm
            </a>
            <a
              href="/r/json-pulse.json"
              className="hover:text-[var(--ds-fg)] transition-colors"
            >
              shadcn registry
            </a>
            <a href="/llms.txt" className="hover:text-[var(--ds-fg)] transition-colors">
              llms.txt
            </a>
            <a href="/llms-full.txt" className="hover:text-[var(--ds-fg)] transition-colors">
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
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 max-w-[min(92vw,440px)] px-3.5 py-2.5 rounded-full border border-[var(--ds-border-strong)] bg-[var(--ds-fg)] text-[var(--ds-bg-page)] shadow-2xl font-mono text-[11.5px]"
        >
          <CheckIcon className="w-3.5 h-3.5 shrink-0 text-emerald-400 dark:text-emerald-600" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
