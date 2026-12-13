import { BENCHMARKS_URL, REGISTRY_URL } from './constants';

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
    summary:
      'Inspect any JS value with virtualization, keyboard navigation, and search enabled by default.',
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
    summary:
      'Pass raw unclosed chunks from SSE or Vercel AI SDK. Code fences and incomplete tokens repair live.',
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
    summary:
      'Use json-pulse/core (6.3 KB gzip, zero React deps) in Node, Workers, RSC, or custom UIs.',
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

export interface ComparisonCell {
  main?: string;
  sub?: string;
  icon?: 'check' | 'cross';
  strong?: boolean;
  muted?: boolean;
}

export interface ComparisonMetricRow {
  metric: string;
  pulse: ComparisonCell;
  lite: ComparisonCell;
  uiw: ComparisonCell;
  rjv: ComparisonCell;
}

/**
 * Verified from isolated reproducible suite (`docs/benchmarks.md`, Apple M3, Node v22.22.2, React 19.3.1)
 * and live `npm view` metadata.
 */
export const COMPARISON_ROWS: readonly ComparisonMetricRow[] = [
  {
    metric: '300 KB hugeJson (50 runs)',
    pulse: { main: '4.0 ms', sub: 'p90 5.0 ms', strong: true },
    lite: { main: '40.7 ms', sub: '10.2× slower' },
    uiw: { main: '155.9 ms', sub: '39.1× slower' },
    rjv: { main: '—', muted: true },
  },
  {
    metric: '100k nodes render',
    pulse: { main: '28.8 ms', strong: true },
    lite: { main: '484 ms', sub: '16.8× slower' },
    uiw: { main: '2,346 ms', sub: '81.5× slower' },
    rjv: { main: '—', muted: true },
  },
  {
    metric: 'DOM nodes at 100k',
    pulse: { main: '333', strong: true },
    lite: { main: '433,333', sub: '1,301× more' },
    uiw: { main: '1,022,221', sub: '3,070× more' },
    rjv: { main: '—', muted: true },
  },
  {
    metric: 'React 18 / 19',
    pulse: { icon: 'check', strong: true },
    lite: { icon: 'check' },
    uiw: { icon: 'check' },
    rjv: { icon: 'cross', main: 'peer deps', muted: true },
  },
  {
    metric: 'Partial JSON stream',
    pulse: { icon: 'check', strong: true },
    lite: { main: '—', muted: true },
    uiw: { main: '—', muted: true },
    rjv: { main: '—', muted: true },
  },
  {
    metric: 'Live diff highlights',
    pulse: { icon: 'check', strong: true },
    lite: { main: '—', muted: true },
    uiw: { main: '—', muted: true },
    rjv: { main: '—', muted: true },
  },
  {
    metric: 'Direct dependencies',
    pulse: { main: '0', strong: true },
    lite: { main: '0' },
    uiw: { main: '0' },
    rjv: { main: '4' },
  },
  {
    metric: 'Inline value editing',
    pulse: { main: '—', muted: true },
    lite: { main: '—', muted: true },
    uiw: { icon: 'check' },
    rjv: { icon: 'check' },
  },
];

export const BENCHMARK_REPORT_URL = BENCHMARKS_URL;
