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
 * Capability & bundle comparison (speed benchmarks live in BENCHMARK_GROUPS above).
 */
export const COMPARISON_ROWS: readonly ComparisonMetricRow[] = [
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
    uiw: { main: 'Shallow', muted: true },
    rjv: { main: '—', muted: true },
  },
  {
    metric: 'Built-in virtualization',
    pulse: { icon: 'check', strong: true },
    lite: { main: '—', muted: true },
    uiw: { main: '—', muted: true },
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
    metric: 'Direct dependencies',
    pulse: { main: '0', strong: true },
    lite: { main: '0' },
    uiw: { main: '0', sub: 'peer @babel/runtime' },
    rjv: { main: '4' },
  },
  {
    metric: 'Bundle (JS + CSS, gzip)',
    pulse: { main: '14.3 KB', sub: 'core 6.3 KB', strong: true },
    lite: { main: '2.8 KB' },
    uiw: { main: '8.6 KB' },
    rjv: { main: '~48 KB', muted: true },
  },
  {
    metric: 'Inline value editing',
    pulse: { main: '—', muted: true },
    lite: { main: '—', muted: true },
    uiw: { icon: 'check' },
    rjv: { icon: 'check' },
  },
];

export interface BenchmarkBarEntry {
  label: string;
  ms: number;
  valueText: string;
  highlight?: boolean;
}

export interface BenchmarkGroup {
  id: string;
  title: string;
  headline: string;
  subtitle: string;
  footnote?: string;
  entries: readonly BenchmarkBarEntry[];
}

/**
 * Verified from isolated reproducible suite (`docs/benchmarks.md`, Apple M3, Node v22.22.2, React 19.3.1).
 */
export const BENCHMARK_GROUPS: readonly BenchmarkGroup[] = [
  {
    id: 'streaming',
    title: 'Streaming LLM JSON',
    headline: '107×',
    subtitle: '200 KB · 500 chunks · 0 throws',
    footnote: 'jsonrepair threw 3× mid-stream',
    entries: [
      {
        label: 'json-pulse/core',
        ms: 15.46,
        valueText: '15.5 ms',
        highlight: true,
      },
      {
        label: 'jsonrepair + JSON.parse',
        ms: 1660.48,
        valueText: '1,660 ms',
      },
    ],
  },
  {
    id: 'huge-json',
    title: '300 KB hugeJson.json',
    headline: '10×–39×',
    subtitle: '50 runs, median · 332 DOM',
    entries: [
      {
        label: 'json-pulse',
        ms: 4.0,
        valueText: '4.0 ms',
        highlight: true,
      },
      {
        label: 'react-json-view-lite',
        ms: 40.7,
        valueText: '40.7 ms',
      },
      {
        label: '@uiw/react-json-view',
        ms: 155.9,
        valueText: '155.9 ms',
      },
    ],
  },
  {
    id: '100k-nodes',
    title: '100,000 Expanded Nodes',
    headline: '17×–81×',
    subtitle: 'React 19 SSR · 333 DOM',
    entries: [
      {
        label: 'json-pulse',
        ms: 28.8,
        valueText: '28.8 ms',
        highlight: true,
      },
      {
        label: 'react-json-view-lite',
        ms: 484.0,
        valueText: '484 ms',
      },
      {
        label: '@uiw/react-json-view',
        ms: 2345.9,
        valueText: '2,346 ms',
      },
    ],
  },
];

export const BENCHMARK_REPORT_URL = BENCHMARKS_URL;
