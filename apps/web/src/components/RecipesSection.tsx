import { useState, type ReactNode } from 'react';
import { CORE_PROPS, RECIPES } from '../lib/recipes';
import { CodeBlock } from './CodeBlock';

interface RecipesSectionProps {
  onToast: (message: string) => void;
}

function renderInlineCode(text: string): ReactNode[] {
  return text.split(/(`[^`]+`)/g).map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[var(--ds-bg-surface)] border border-[var(--ds-grid-line)] font-mono text-[11px] text-[var(--ds-fg)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function RecipesSection({ onToast }: RecipesSectionProps) {
  const [activeId, setActiveId] = useState<string>(RECIPES[0]!.id);
  const [showProps, setShowProps] = useState<boolean>(false);

  const activeRecipe = RECIPES.find((r) => r.id === activeId) ?? RECIPES[0]!;

  return (
    <div id="recipes" className="divide-y divide-[var(--ds-grid-line)]">
      {/* Header Band */}
      <div className="px-5 sm:px-8 py-8 sm:py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ds-fg-muted)]">
            Integration
          </div>
          <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.035em] leading-[1.12] text-[var(--ds-fg)]">
            Drop-in recipes. Ready in 60 seconds.
          </h2>
        </div>

        <a
          href="/llms-full.txt"
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)] font-mono text-[11.5px] text-[var(--ds-fg-secondary)] hover:text-[var(--ds-fg)] hover:border-[var(--ds-border-strong)] transition-colors shrink-0 self-start sm:self-auto"
        >
          /llms-full.txt →
        </a>
      </div>

      {/* Vercel Two-Column Recipe Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--ds-grid-line)]">
        {/* Left Rail: Recipe Selector */}
        <div
          className="lg:col-span-4 flex lg:flex-col overflow-x-auto lg:overflow-visible divide-x lg:divide-x-0 lg:divide-y divide-[var(--ds-grid-line)] bg-[var(--ds-bg-surface)]/40"
          role="tablist"
          aria-label="Integration recipes"
        >
          {RECIPES.map((recipe, idx) => {
            const active = recipe.id === activeRecipe.id;
            return (
              <button
                key={recipe.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(recipe.id)}
                className={`relative text-left px-5 py-4 transition-colors cursor-pointer shrink-0 lg:shrink flex flex-col gap-1 ${
                  active
                    ? 'bg-[var(--ds-bg-page)] text-[var(--ds-fg)]'
                    : 'text-[var(--ds-fg-muted)] hover:text-[var(--ds-fg)] hover:bg-[var(--ds-bg-surface)]'
                }`}
              >
                {active && (
                  <span
                    className="hidden lg:block absolute left-0 top-0 bottom-0 w-[2px] bg-[var(--ds-fg)]"
                    aria-hidden="true"
                  />
                )}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10.5px] text-[var(--ds-fg-muted)]">
                    0{idx + 1}
                  </span>
                  <span className="text-[13.5px] font-medium">{recipe.label}</span>
                </div>
                <span className="hidden lg:block font-mono text-[11px] text-[var(--ds-fg-muted)]">
                  {recipe.filename}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Pane: Recipe Description + Code */}
        <div className="lg:col-span-8 p-5 sm:p-7 space-y-4 bg-[var(--ds-bg-page)]">
          <p className="text-[13.5px] text-[var(--ds-fg-secondary)] leading-relaxed">
            {renderInlineCode(activeRecipe.summary)}
          </p>
          <CodeBlock
            code={activeRecipe.code}
            filename={activeRecipe.filename}
            onCopied={onToast}
          />
        </div>
      </div>

      {/* Collapsible Props Reference Row */}
      <div>
        <button
          type="button"
          onClick={() => setShowProps((v) => !v)}
          className="w-full flex items-center justify-between px-5 sm:px-8 py-4 bg-[var(--ds-bg-surface)]/50 hover:bg-[var(--ds-bg-surface)] transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[12px] font-medium text-[var(--ds-fg)]">
              {'<JsonInspector />'}
            </span>
            <span className="text-[13px] text-[var(--ds-fg-secondary)]">
              Props Reference ({CORE_PROPS.length} props)
            </span>
          </div>
          <span className="font-mono text-[11.5px] text-[var(--ds-fg-muted)]">
            {showProps ? 'Collapse −' : 'Expand +'}
          </span>
        </button>

        {showProps && (
          <div className="overflow-x-auto border-t border-[var(--ds-grid-line)]">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--ds-grid-line)] text-[10.5px] font-mono uppercase tracking-[0.08em] text-[var(--ds-fg-muted)] bg-[var(--ds-bg-surface)]">
                  <th className="py-2.5 px-5 sm:px-8 font-medium">Prop</th>
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium">Default</th>
                  <th className="py-2.5 px-5 sm:px-8 font-medium">Behavior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-grid-line)]">
                {CORE_PROPS.map((prop) => (
                  <tr key={prop.name} className="hover:bg-[var(--ds-bg-surface)]/60">
                    <td className="py-2.5 px-5 sm:px-8 font-mono font-medium text-[var(--ds-fg)] whitespace-nowrap">
                      {prop.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11.5px] text-[var(--ds-fg-muted)] whitespace-nowrap">
                      {prop.type}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11.5px] text-[var(--ds-fg-muted)] whitespace-nowrap">
                      {prop.defaultValue}
                    </td>
                    <td className="py-2.5 px-5 sm:px-8 text-[var(--ds-fg-secondary)]">
                      {renderInlineCode(prop.description)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
