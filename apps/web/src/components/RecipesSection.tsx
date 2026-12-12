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
          className="px-1 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--border)] font-mono text-[11px] text-[var(--foreground)]"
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
  const [showProps, setShowProps] = useState<boolean>(true);

  const activeRecipe = RECIPES.find((r) => r.id === activeId) ?? RECIPES[0]!;

  return (
    <section id="recipes" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
            Copy-paste recipes
          </h2>
          <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">
            Drop into React 19 apps, Vercel AI SDK streams, MCP inspectors, or headless Node workers.
          </p>
        </div>
        <a
          href="/llms-full.txt"
          className="text-[12px] font-mono text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline underline-offset-4 shrink-0"
        >
          Full LLM docs (/llms-full.txt) →
        </a>
      </div>

      {/* Recipe Tabs + Code */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4 space-y-3">
        <div
          className="flex flex-wrap items-center gap-1 border-b border-[var(--border)] pb-3"
          role="tablist"
          aria-label="Integration recipes"
        >
          {RECIPES.map((recipe) => {
            const active = recipe.id === activeRecipe.id;
            return (
              <button
                key={recipe.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(recipe.id)}
                className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--surface-subtle)] text-[var(--foreground)] border border-[var(--border)]'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent'
                }`}
              >
                {recipe.label}
              </button>
            );
          })}
        </div>

        <p className="text-[12.5px] text-[var(--ink-secondary)]">
          {renderInlineCode(activeRecipe.summary)}
        </p>

        <CodeBlock
          code={activeRecipe.code}
          filename={activeRecipe.filename}
          onCopied={onToast}
        />
      </div>

      {/* Compact Props Reference */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowProps((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 bg-[var(--surface-subtle)] border-b border-[var(--border)] text-left cursor-pointer"
        >
          <span className="text-[12.5px] font-medium text-[var(--foreground)]">
            <span className="font-mono">{'<JsonInspector />'}</span> Props Reference
          </span>
          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
            {showProps ? 'Hide' : 'Show'} ({CORE_PROPS.length})
          </span>
        </button>

        {showProps && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] bg-[var(--surface-subtle)]/50">
                  <th className="py-2 px-4 font-medium">Prop</th>
                  <th className="py-2 px-3 font-medium">Type</th>
                  <th className="py-2 px-3 font-medium">Default</th>
                  <th className="py-2 px-4 font-medium">Behavior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {CORE_PROPS.map((prop) => (
                  <tr key={prop.name} className="hover:bg-[var(--surface-subtle)]/50">
                    <td className="py-2 px-4 font-mono font-medium text-[var(--foreground)] whitespace-nowrap">
                      {prop.name}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11.5px] text-[var(--muted-foreground)] whitespace-nowrap">
                      {prop.type}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11.5px] text-[var(--muted-foreground)] whitespace-nowrap">
                      {prop.defaultValue}
                    </td>
                    <td className="py-2 px-4 text-[var(--ink-secondary)]">
                      {renderInlineCode(prop.description)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
