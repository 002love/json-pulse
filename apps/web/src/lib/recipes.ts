import { REGISTRY_URL } from './constants';

export interface RecipeItem {
  id: string;
  label: string;
  filename: string;
  summary: string;
  code: string;
  language: 'tsx' | 'ts' | 'css';
}

export const RECIPES: readonly RecipeItem[] = [
  {
    id: 'quickstart',
    label: 'Quick Start',
    filename: 'payload-viewer.tsx',
    summary: 'Drop-in React 19 replacement for react-json-view with built-in virtualization and search.',
    language: 'tsx',
    code: `import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function PayloadViewer({ data }: { data: unknown }) {
  return (
    <JsonInspector
      value={data}
      expandDepth={2}
      highlightChanges
      virtualized
      searchable
      height={420}
      onCopyPath={(path) => console.log('Copied:', path)}
    />
  );
}`,
  },
  {
    id: 'ai-sdk',
    label: 'Streaming LLM / AI SDK',
    filename: 'tool-call-stream.tsx',
    summary: 'Pass raw unclosed chunks from SSE or Vercel AI SDK — fences and partial tokens repair live.',
    language: 'tsx',
    code: `import { useEffect, useState } from 'react';
import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

// Works with raw SSE chunks or Vercel AI SDK useObject() / streamText()
export function StreamingToolCall({ stream }: { stream: ReadableStream<string> }) {
  const [raw, setRaw] = useState('');

  useEffect(() => {
    const reader = stream.getReader();
    let cancelled = false;
    (async () => {
      while (!cancelled) {
        const { value, done } = await reader.read();
        if (done) break;
        setRaw((prev) => prev + value);
      }
    })();
    return () => { cancelled = true; reader.cancel(); };
  }, [stream]);

  return (
    <JsonInspector
      partial={raw} // e.g. '\`\`\`json\\n{"tool":"search","query":"React 19'
      expandDepth={3}
      highlightChanges
      followStream
      height={420}
    />
  );
}`,
  },
  {
    id: 'mcp',
    label: 'MCP Inspector',
    filename: 'mcp-trace-panel.tsx',
    summary: 'Inspect Model Context Protocol tool arguments and results with diff flashes and JSONPath copy.',
    language: 'tsx',
    code: `import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function McpTracePanel({
  invocation,
  onCopyPath,
}: {
  invocation: { tool: string; args: unknown; result?: unknown; latencyMs?: number };
  onCopyPath: (path: string) => void;
}) {
  return (
    <JsonInspector
      value={invocation}
      expandDepth={3}
      highlightChanges
      flashDurationMs={1000}
      searchable
      onCopyPath={onCopyPath}
      renderValue={(node) => {
        if (node.kind === 'number' && node.path.endsWith('.latencyMs')) {
          return <span className="jp-val-number">{node.value} ms</span>;
        }
        return undefined;
      }}
    />
  );
}`,
  },
  {
    id: 'headless',
    label: 'Headless Core',
    filename: 'stream-engine.ts',
    summary: 'Use json-pulse/core (~5.9 KB gzip, zero React deps) in Node, Workers, RSC, or custom UIs.',
    language: 'ts',
    code: `import {
  StreamingJsonParser,
  computeDiff,
  createInitialExpandedPaths,
  flattenTree,
  searchTree,
  toValue,
} from 'json-pulse/core';

const parser = new StreamingJsonParser();
const snap1 = parser.update('{"tool": "sql", "query": "SELECT *');
const snap2 = parser.update('{"tool": "sql", "query": "SELECT * FROM events", "limit": 20}');

const plain = toValue(snap2.root);
const diff = computeDiff(snap1.root, snap2.root, 1);
// => Map { '$.limit' => { kind: 'added', generation: 1 } }

const expanded = createInitialExpandedPaths(snap2.root, 2);
const { rows } = flattenTree(snap2.root, expanded);
const { matches } = searchTree(snap2.root, 'events');`,
  },
  {
    id: 'shadcn',
    label: 'shadcn/ui & Theming',
    filename: 'components/ui/json-inspector.tsx',
    summary: `Install via \`npx shadcn@latest add ${REGISTRY_URL}\` — pulls json-pulse and maps shadcn tokens.`,
    language: 'tsx',
    code: `'use client';

import {
  JsonInspector as BaseJsonInspector,
  type JsonInspectorProps,
} from 'json-pulse';
import 'json-pulse/styles.css';

export function JsonInspector({ className, style, ...props }: JsonInspectorProps) {
  return (
    <BaseJsonInspector
      theme="auto"
      className={className}
      style={{
        ['--jp-bg' as string]: 'var(--background)',
        ['--jp-bg-subtle' as string]: 'var(--muted)',
        ['--jp-fg' as string]: 'var(--foreground)',
        ['--jp-border' as string]: 'var(--border)',
        ['--jp-radius' as string]: 'var(--radius, 0.5rem)',
        ...style,
      }}
      {...props}
    />
  );
}`,
  },
];

export interface PropDoc {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export const CORE_PROPS: readonly PropDoc[] = [
  {
    name: 'value',
    type: 'unknown',
    defaultValue: '—',
    description: 'Static or live JavaScript object, array, or primitive.',
  },
  {
    name: 'partial',
    type: 'string',
    defaultValue: '—',
    description: 'Complete or unclosed streaming JSON string (strips LLM fences).',
  },
  {
    name: 'expandDepth',
    type: 'number',
    defaultValue: '2',
    description: 'Initial auto-expand depth (0 = collapsed root, Infinity = all).',
  },
  {
    name: 'highlightChanges',
    type: 'boolean',
    defaultValue: 'true',
    description: 'Chrome DevTools-style green (added) and amber (updated) flashes.',
  },
  {
    name: 'virtualized',
    type: 'boolean',
    defaultValue: 'true',
    description: 'Built-in zero-dep fixed-row virtualization for 100k+ nodes.',
  },
  {
    name: 'followStream',
    type: 'boolean',
    defaultValue: 'false',
    description: 'Auto-scroll viewport to track the active streaming cursor.',
  },
  {
    name: 'searchable',
    type: 'boolean',
    defaultValue: 'true',
    description: 'Full-tree `/` search with auto-expand and Filter mode.',
  },
  {
    name: 'theme',
    type: "'auto' | 'light' | 'dark'",
    defaultValue: "'auto'",
    description: 'Auto-inherits `.dark` and shadcn CSS variables, or forces mode.',
  },
  {
    name: 'onCopyPath / onCopyValue',
    type: '(path) => void',
    defaultValue: '—',
    description: 'Fired on `p` / `c` keyboard shortcuts or hover action buttons.',
  },
  {
    name: 'onStatsChange',
    type: '(stats) => void',
    defaultValue: '—',
    description: 'Live `{ totalNodes, visibleRows, renderedRows, status }` telemetry.',
  },
];

export interface ComparisonRow {
  name: string;
  highlight?: boolean;
  note: string;
  react19: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' };
  streaming: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' };
  diffFlash: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' };
  virtualized: { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' };
  deps: string;
  gzip: string;
}

export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    name: 'json-pulse',
    highlight: true,
    note: 'React 19 UI + headless core',
    react19: { text: 'Native', tone: 'good' },
    streaming: { text: 'Incremental + fences', tone: 'good' },
    diffFlash: { text: 'Added + Updated', tone: 'good' },
    virtualized: { text: 'Built-in (108k+)', tone: 'good' },
    deps: '0',
    gzip: '10.7 KB',
  },
  {
    name: 'react-json-view',
    note: 'Unmaintained since Mar 2021',
    react19: { text: 'Broken peer deps', tone: 'bad' },
    streaming: { text: 'No', tone: 'muted' },
    diffFlash: { text: 'No', tone: 'muted' },
    virtualized: { text: 'No (freezes)', tone: 'bad' },
    deps: '7+',
    gzip: '~38 KB',
  },
  {
    name: '@uiw/react-json-view',
    note: 'Modular React tree viewer',
    react19: { text: 'Yes', tone: 'good' },
    streaming: { text: 'No', tone: 'muted' },
    diffFlash: { text: 'No', tone: 'muted' },
    virtualized: { text: 'No', tone: 'muted' },
    deps: '3+',
    gzip: '~18 KB',
  },
  {
    name: 'react-json-view-lite',
    note: 'Minimal static JSON tree',
    react19: { text: 'Yes', tone: 'good' },
    streaming: { text: 'No', tone: 'muted' },
    diffFlash: { text: 'No', tone: 'muted' },
    virtualized: { text: 'No', tone: 'muted' },
    deps: '0',
    gzip: '~4.5 KB',
  },
  {
    name: 'jsonrepair',
    note: 'String repair utility (no UI)',
    react19: { text: 'N/A (parser only)', tone: 'muted' },
    streaming: { text: 'Batch repair', tone: 'warn' },
    diffFlash: { text: 'No UI', tone: 'muted' },
    virtualized: { text: 'No UI', tone: 'muted' },
    deps: '0',
    gzip: '~11 KB',
  },
];
