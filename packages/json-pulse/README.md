# json-pulse

[![npm version](https://img.shields.io/npm/v/json-pulse?style=flat&color=0070f3)](https://www.npmjs.com/package/json-pulse)
[![npm downloads](https://img.shields.io/npm/dm/json-pulse?style=flat&color=3f3f46)](https://www.npmjs.com/package/json-pulse)
[![CI](https://img.shields.io/github/actions/workflow/status/002love/json-pulse/ci.yml?branch=main&style=flat&label=CI)](https://github.com/002love/json-pulse/actions/workflows/ci.yml)
[![minzipped size](https://img.shields.io/bundlephobia/minzip/json-pulse?style=flat&label=minzip&color=3f3f46)](https://bundlephobia.com/package/json-pulse)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-3f3f46?style=flat)](https://github.com/002love/json-pulse/blob/main/packages/json-pulse/package.json)
[![Socket Badge](https://socket.dev/api/badge/npm/package/json-pulse)](https://socket.dev/npm/package/json-pulse)
[![License: MIT](https://img.shields.io/npm/l/json-pulse?style=flat&color=3f3f46)](https://github.com/002love/json-pulse/blob/main/LICENSE)

**JSON inspector for data that's still arriving.**  
Streams incomplete LLM JSON live, flashes diffs like Chrome DevTools, and virtualizes 100,000+ nodes at 60fps — with **zero runtime dependencies**, **React 18 & 19** support, and a **`~11.5 KB` gzip** footprint.

[Live Playground](https://json.dentry.rocks) · [GitHub](https://github.com/002love/json-pulse) · [Benchmarks](https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md) · [shadcn/ui Registry](https://json.dentry.rocks/r/json-pulse.json) · [llms.txt](https://json.dentry.rocks/llms.txt)

> A modern, drop-in **React 18 & 19 alternative to `react-json-view`** built for AI tool-calls, MCP inspectors, SSE streams, eval dashboards, and large API payloads.

---

## Install

```bash
npm install json-pulse
# or
pnpm add json-pulse
# or shadcn/ui registry (installs json-pulse + components/ui/json-inspector.tsx)
npx shadcn@latest add https://json.dentry.rocks/r/json-pulse.json
```

---

## Quick Start

### Static or Reactive Object

```tsx
import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function PayloadViewer({ payload }: { payload: unknown }) {
  return (
    <JsonInspector
      value={payload}
      expandDepth={2}
      highlightChanges
      virtualized
      searchable
      height={420}
      onCopyPath={(path) => console.log('Copied path:', path)}
    />
  );
}
```

### Streaming Partial JSON (LLM Tool Calls / SSE / Vercel AI SDK)

```tsx
import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

export function ToolCallStream({ rawStreamChunk }: { rawStreamChunk: string }) {
  return (
    <JsonInspector
      partial={rawStreamChunk} // e.g. '{"tool": "search_docs", "query": "React 19'
      expandDepth={3}
      highlightChanges
      followStream
      height={420}
    />
  );
}
```

### Drop-in Migration from `react-json-view`

```diff
- import ReactJson from 'react-json-view';
+ import { JsonInspector } from 'json-pulse';
+ import 'json-pulse/styles.css';

- <ReactJson src={data} />
+ <JsonInspector value={data} />
```

### Headless Core (`json-pulse/core` — `6.28 KB` gzip, 0 React deps)

Works in Node, Edge/Workers, React Server Components, or custom UIs:

```ts
import {
  StreamingJsonParser,
  computeDiff,
  createInitialExpandedPaths,
  flattenTree,
  searchTree,
  toValue,
} from 'json-pulse/core';

const parser = new StreamingJsonParser();
const snap1 = parser.update('{"tool": "search_docs", "query": "React 19');
const snap2 = parser.update('{"tool": "search_docs", "query": "React 19 streaming", "limit": 5}');

toValue(snap2.root);
// => { tool: 'search_docs', query: 'React 19 streaming', limit: 5 }

computeDiff(snap1.root, snap2.root, 1);
// => Map { '$.limit' => { kind: 'added', generation: 1 } }

const expanded = createInitialExpandedPaths(snap2.root, 2);
const { rows } = flattenTree(snap2.root, expanded);
const matches = searchTree(snap2.root, 'streaming');
```

---

## Why `json-pulse`?

- **Incremental Streaming Parser (`O(N)`):** pass raw unclosed JSON via `partial={stream}` — keys, strings, escapes, numbers, and containers assemble live without re-parsing completed sibling subtrees. Strips streamed LLM ```` ```json ```` code fences automatically.
- **DevTools Diff Flashes (`highlightChanges`):** newly added keys flash green and mutated completed values flash amber (like Chrome DevTools Elements), while in-progress token appends never trigger noisy false flashes.
- **Zero-Dep Virtualization (100k+ nodes @ 60fps):** renders only ~30–50 visible DOM rows regardless of payload size. Constant `333` DOM elements at 100,000 expanded nodes.
- **DevTools Keyboard UX:** `↑/↓` navigate, `←/→` collapse/expand & jump to parent, `/` or `⌘F` full-tree search (auto-expands collapsed ancestors + `Filter` mode), `c` copy value, `p` copy JSONPath (`$.steps[1].query`), `Esc` clear.
- **Smart Value Decorators & Previews:** inline collapsed previews (`{ id: "usr_1", ... +4 }`), clickable URLs, CSS color swatches (`#hex`, `rgb()`, `oklch()`), ISO date tooltips, and click-to-inspect popover for long/multiline strings.
- **React 18 & 19 Native, SSR-Safe:** zero runtime dependencies, `"use client"` scoped only to the React entry, CSS custom properties aligned to Tailwind and shadcn/ui light/dark themes.
- **Byte-by-Byte Fuzz Tested in CI:** every prefix `0..length` of real LLM/MCP payloads is verified in CI to never throw and converge 100% to `JSON.parse`.

---

## Benchmarks & Comparison

Reproducible isolated-process benchmarks ([full methodology & numbers](https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md)):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/002love/json-pulse/main/docs/assets/benchmarks-dark.svg" />
  <img src="https://raw.githubusercontent.com/002love/json-pulse/main/docs/assets/benchmarks-light.svg" alt="json-pulse benchmark comparison: 107x faster streaming LLM JSON parsing, 10x–39x faster on 300 KB hugeJson.json, and 17x–81x faster on 100,000 expanded nodes" width="840" />
</picture>

| Capability / Footprint | `json-pulse` | `react-json-view-lite` | `@uiw/react-json-view` | `react-json-view` |
| :--- | ---: | ---: | ---: | ---: |
| **Streaming partial JSON** | **Yes** | No | No | No |
| **DevTools diff flashes** | **Yes** | No | Shallow | No |
| **Built-in virtualization** | **Yes** | No | No | No |
| **React 18 / 19 peer support** | **Yes** | Yes | Yes | No |
| **Runtime dependencies** | **0** | 0 | 0 *(peer `@babel/runtime`)* | 4 |
| **Bundle (JS + CSS, gzip)** | 14.32 KB *(core 6.28 KB)* | **2.75 KB** | 8.63 KB | ~48 KB |
| **Inline value editing** | No | No | **Yes** | **Yes** |

> **Bundle & trade-offs:** `json-pulse` is `11.46 KB` JS + `2.86 KB` CSS gzipped (`json-pulse/core` is `6.28 KB` gzipped, zero deps). Use `react-json-view-lite` (`2.75 KB` gzip) if you only render small static JSON without streaming, virtualization, search, or diff flashes. For complete static JSON strings, parse with native `JSON.parse()` and pass `value` instead of `partial` ([honest trade-offs](https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md#4-honest-trade-offs-where-json-pulse-is-slower-or-heavier)).

---

## Theming (Tailwind & shadcn/ui)

`json-pulse/styles.css` automatically inherits standard shadcn/ui variables (`--background`, `--foreground`, `--muted`, `--muted-foreground`, `--accent`, `--border`) and `.dark` class switching. Override any `--jp-*` custom property to customize syntax colors, row height, or flash colors:

```css
.jp-root {
  --jp-bg: var(--background);
  --jp-fg: var(--foreground);
  --jp-border: var(--border);
  --jp-string: #297a3a;
  --jp-number: #a35200;
  --jp-boolean: #c41562;
}
```

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `↑` / `↓` | Move selection up / down |
| `→` | Expand node, or move to first child |
| `←` | Collapse node, or jump to parent |
| `Home` / `End` | Jump to first / last visible row |
| `/` or `⌘F` / `Ctrl+F` | Open search bar |
| `Enter` / `Shift+Enter` | Next / previous search match (auto-expands collapsed ancestors) |
| `c` | Copy selected node value |
| `p` | Copy selected node JSONPath (`$.items[3].price`) |
| `Esc` | Close string popover or search bar |

---

## Props (`JsonInspectorProps`)

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `value` | `unknown` | — | JavaScript object, array, or primitive to inspect |
| `partial` | `string` | — | Complete or incomplete streaming JSON string |
| `expandDepth` | `number` | `2` | Initial auto-expansion depth (`0` = root collapsed, `Infinity` = all) |
| `highlightChanges` | `boolean` | `true` | Enable Chrome DevTools-style diff flashes |
| `flashDurationMs` | `number` | `900` | Diff flash duration in milliseconds |
| `virtualized` | `boolean` | `true` | Enable built-in fixed-height virtualization |
| `rowHeight` | `number` | `24` | Fixed row height in pixels |
| `overscan` | `number` | `10` | Extra rows rendered above/below viewport |
| `height` | `number \| string` | `420` | Viewport height when virtualized |
| `searchable` | `boolean` | `true` | Enable `/` search bar and match filtering |
| `showToolbar` | `boolean` | `true` | Show compact header bar (status, node count, controls) |
| `theme` | `'auto' \| 'light' \| 'dark'` | `'auto'` | Auto-inherits CSS vars / `.dark`, or forces light/dark |
| `followStream` | `boolean` | `false` | Auto-scroll viewport to follow active streaming node |
| `sortKeys` | `boolean` | `false` | Sort object keys alphabetically in the tree view |
| `maxPreviewChars` | `number` | `64` | Maximum characters in collapsed container inline previews |
| `renderValue` | `(node, row) => ReactNode` | — | Custom value renderer escape hatch (return `undefined` for built-in) |
| `onCopyValue` | `(value, path) => void` | — | Called when a node value is copied |
| `onCopyPath` | `(path) => void` | — | Called when a node JSONPath is copied |
| `onSelect` | `(path, node) => void` | — | Called when row selection changes |
| `onStatsChange` | `(stats) => void` | — | Receives `{ totalNodes, visibleRows, renderedRows, status }` |
| `aria-label` | `string` | `'JSON Inspector'` | Accessible label for the tree container |
| `className` | `string` | — | Optional class name on the root container |
| `style` | `CSSProperties` | — | Inline styles (e.g. overriding `--jp-*` CSS variables) |
| `ref` | `Ref<HTMLDivElement>` | — | React 19 native ref to the root container element |

---

## Documentation & Links

- **Interactive Playground:** https://json.dentry.rocks
- **GitHub Repository:** https://github.com/002love/json-pulse
- **Full Benchmark Report:** https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md
- **shadcn/ui Registry Item:** https://json.dentry.rocks/r/json-pulse.json
- **LLM Docs:** [`llms.txt`](https://json.dentry.rocks/llms.txt) · [`llms-full.txt`](https://json.dentry.rocks/llms-full.txt)

## License

MIT — built by [dentry.rocks](https://dentry.rocks).
