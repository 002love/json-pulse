import { useState } from 'react';
import { MIGRATION_DIFF, RECIPES } from '../lib/recipes';
import { CodeBlock } from './CodeBlock';

interface RecipesSectionProps {
  onToast: (message: string) => void;
}

export function RecipesSection({ onToast }: RecipesSectionProps) {
  const [activeId, setActiveId] = useState<string>(RECIPES[0]!.id);
  const activeRecipe = RECIPES.find((r) => r.id === activeId) ?? RECIPES[0]!;

  return (
    <section id="recipes" className="space-y-6">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--fg)]">Recipes</h2>

      {/* Text-only underline tabs */}
      <div
        className="flex items-center gap-5 border-b border-[var(--border)] overflow-x-auto"
        role="tablist"
        aria-label="Code recipes"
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
              className={`relative pb-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                active ? 'text-[var(--fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {recipe.label}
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

      <p className="text-[15px] leading-[1.6] text-[var(--fg-muted)]">{activeRecipe.summary}</p>

      <CodeBlock code={activeRecipe.code} onCopied={onToast} />

      {/* 3-line Migration Diff from react-json-view */}
      <div className="pt-4 space-y-3">
        <h3 className="text-[15px] font-semibold text-[var(--fg)]">
          Migrating from react-json-view
        </h3>
        <pre className="m-0 p-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] overflow-x-auto font-mono text-[13px] leading-[1.65]">
          <code>
            {MIGRATION_DIFF.map((line, idx) => (
              <div
                key={idx}
                className={line.sign === '-' ? 'text-[var(--fg-muted)]' : 'text-[var(--fg)]'}
              >
                <span className="inline-block w-4 select-none">
                  {line.sign === '-' ? '−' : '+'}
                </span>
                {line.text}
              </div>
            ))}
          </code>
        </pre>
      </div>
    </section>
  );
}
