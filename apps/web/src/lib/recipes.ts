import { REGISTRY_URL } from './constants';

export interface RecipeItem {
  id: string;
  label: string;
  summary: string;
  code: string;
}

export const RECIPES: readonly RecipeItem[] = [
  {
    id: 'quickstart',
    label: 'Quick start',
    summary: 'Inspect any JS value with virtualization, keyboard navigation, and search enabled by default.',
    code: `import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function PayloadViewer({ data }: { data: unknown }) {
  return (
    <JsonInspector
      value={data}
      height={420}
      onCopyPath={(path) => console.log(path)}
    />
  );
}`,
  },
  {
    id: 'ai-sdk',
    label: 'AI SDK stream',
    summary: 'Pass raw unclosed chunks from SSE or Vercel AI SDK. Code fences and incomplete tokens repair live.',
    code: `import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function ToolCallStream({ raw }: { raw: string }) {
  return (
    <JsonInspector
      partial={raw} // e.g. '{"tool":"search","query":"React'
      expandDepth={3}
      followStream
      height={420}
    />
  );
}`,
  },
  {
    id: 'mcp',
    label: 'MCP inspector',
    summary: 'Highlight live tool updates and format domain fields with renderValue.',
    code: `import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function McpTrace({ trace }: { trace: unknown }) {
  return (
    <JsonInspector
      value={trace}
      highlightChanges
      renderValue={(node) =>
        node.kind === 'number' && node.path.endsWith('Ms')
          ? <span className="jp-val-number">{node.value} ms</span>
          : undefined
      }
    />
  );
}`,
  },
  {
    id: 'headless',
    label: 'Headless core',
    summary: 'Use json-pulse/core (6.3 KB gzip, zero React deps) in Node, Workers, RSC, or custom UIs.',
    code: `import {
  StreamingJsonParser,
  computeDiff,
  searchTree,
  toValue,
} from 'json-pulse/core';

const parser = new StreamingJsonParser();
const a = parser.update('{"tool":"sql","query":"SELECT *');
const b = parser.update('{"tool":"sql","query":"SELECT * FROM logs","limit":20}');

const value = toValue(b.root);
const diff = computeDiff(a.root, b.root, 1);
const { matches } = searchTree(b.root, 'logs');`,
  },
  {
    id: 'shadcn',
    label: 'shadcn/ui',
    summary: `Run npx shadcn@latest add ${REGISTRY_URL} to install json-pulse with a thin theme wrapper.`,
    code: `'use client';

import { JsonInspector as Base, type JsonInspectorProps } from 'json-pulse';
import 'json-pulse/styles.css';

export function JsonInspector({ style, ...props }: JsonInspectorProps) {
  return (
    <Base
      theme="auto"
      style={{
        ['--jp-bg' as string]: 'var(--background)',
        ['--jp-fg' as string]: 'var(--foreground)',
        ['--jp-border' as string]: 'var(--border)',
        ...style,
      }}
      {...props}
    />
  );
}`,
  },
];

export const MIGRATION_DIFF = [
  { sign: '-', text: "import ReactJson from 'react-json-view';" },
  { sign: '+', text: "import { JsonInspector } from 'json-pulse';" },
  { sign: '+', text: "import 'json-pulse/styles.css';" },
  { sign: '-', text: '<ReactJson src={data} />' },
  { sign: '+', text: '<JsonInspector value={data} />' },
] as const;

export interface FeatureComparisonRow {
  feature: string;
  pulse: string;
  rjv: string;
  uiw: string;
  lite: string;
}

/**
 * Verified directly via `npm view` (react-json-view@1.21.3,
 * @uiw/react-json-view@2.0.0-alpha.46, react-json-view-lite@2.5.0, json-pulse).
 */
export const COMPARISON_FEATURE_ROWS: readonly FeatureComparisonRow[] = [
  {
    feature: 'Partial / unclosed JSON stream',
    pulse: '✓',
    rjv: '—',
    uiw: '—',
    lite: '—',
  },
  {
    feature: 'Virtualized 100k+ nodes',
    pulse: '✓',
    rjv: '—',
    uiw: '—',
    lite: '—',
  },
  {
    feature: 'Live diff highlights',
    pulse: '✓',
    rjv: '—',
    uiw: '—',
    lite: '—',
  },
  {
    feature: 'Inline value editing',
    pulse: '—',
    rjv: '✓',
    uiw: '✓',
    lite: '—',
  },
  {
    feature: 'Peer React',
    pulse: '≥18',
    rjv: '≤17',
    uiw: '≥18',
    lite: '≥18',
  },
  {
    feature: 'Direct dependencies',
    pulse: '0',
    rjv: '4',
    uiw: '0',
    lite: '0',
  },
];
