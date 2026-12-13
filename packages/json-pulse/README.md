# json-pulse

[![Socket Badge](https://socket.dev/api/badge/npm/package/json-pulse)](https://socket.dev/npm/package/json-pulse)

**DevTools-grade streaming JSON inspector for React 19.**  
Streams incomplete JSON live, flashes changes like Chrome DevTools, and virtualizes 100,000+ nodes with **zero runtime dependencies** (`~11.5 KB` gzip).

A modern, drop-in **React 19 alternative to `react-json-view`** built for AI tool-calls, MCP inspectors, SSE streams, eval dashboards, and large API payloads.

---

## Why `json-pulse`?

- **Incremental Streaming JSON Parser:** pass raw partial/unclosed JSON (`partial={streamingString}`) — keys, strings, escapes, numbers, and containers assemble live without crashing or re-parsing completed sibling subtrees. Strips streamed LLM ```` ```json ```` code fences automatically.
- **DevTools Diff Flashes (`highlightChanges`):** newly added keys flash green, mutated completed values flash amber (just like Chrome DevTools Elements), while streaming token appends never spam noisy false flashes.
- **Zero-Dep Virtualization (100k+ nodes @ 60fps):** renders only ~30–50 visible DOM rows regardless of payload size. Tested on 108,000+ nodes in CI.
- **DevTools Keyboard UX:** `↑/↓` navigate, `←/→` collapse/expand & jump to parent, `/` or `⌘F` full-tree search (auto-expands collapsed branches to reveal matches + `Filter` mode), `c` copy value, `p` copy JSONPath (`$.steps[1].query`), `Esc` clear.
- **Smart Value Decorators & Previews:** compact inline previews (`{ id: "usr_1", ... +4 }`), clickable URLs, CSS color swatches (`#hex`, `rgb()`, `oklch()`), ISO date tooltips, and click-to-inspect popover for long/multiline strings.
- **React 19 Native & SSR-Safe:** zero runtime dependencies, `"use client"` scoped only to React entry (headless `json-pulse/core` works in RSC/Node), styled via CSS custom properties for instant Tailwind / shadcn light & dark mode compatibility.
- **Byte-by-Byte Fuzz Tested in CI:** every character prefix `0..length` of real LLM/MCP payloads is verified in CI to never throw and converge 100% to `JSON.parse`.

---

## Install

```bash
npm install json-pulse
# or
pnpm add json-pulse
```

---

## Quick Start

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
      onCopyPath={(path) => console.log('Copied path:', path)}
    />
  );
}
```

### Streaming Partial JSON (LLM Tool Calls / SSE)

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

### Headless Core (`json-pulse/core`, ~6.3 KB gzip, 0 React deps)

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

## Props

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
| `renderValue` | `(node, row) => ReactNode` | — | Custom value renderer escape hatch |
| `onCopyValue` | `(value, path) => void` | — | Called when a node value is copied |
| `onCopyPath` | `(path) => void` | — | Called when a node JSONPath is copied |
| `onSelect` | `(path, node) => void` | — | Called when row selection changes |
| `onStatsChange` | `(stats) => void` | — | Receives `{ totalNodes, visibleRows, renderedRows, status }` |

---

## Theming (Tailwind & shadcn/ui)

`json-pulse/styles.css` automatically inherits standard shadcn/ui variables (`--background`, `--foreground`, `--muted`, `--muted-foreground`, `--accent`, `--border`) and `.dark` class switching. Override any `--jp-*` token to customize syntax colors, row height, or flash colors.

---

## Bundle Size & Benchmarks

Measured on **Apple M3 (8 cores, 8 GB RAM)**, Node `v22.22.2`, React `19.3.1` ([full report](https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md)):

- `json-pulse` (full React 19 UI + core): **11.46 KB gzip** (0 runtime dependencies)
- `json-pulse/core` (headless parser, diff, flatten, search): **6.28 KB gzip**
- `json-pulse/styles.css`: **2.86 KB gzip**
- **Third-party 300 KB `hugeJson.json` (50 runs, from `react-json-view-lite-benchmark`):** median **4.0 ms** (P90 **5.0 ms**, **332 DOM elements**) vs `react-json-view-lite` **40.7 ms** (`10.2×` slower, 53,563 DOM elements) and `@uiw/react-json-view` **155.9 ms** (`39.1×` slower).
- **100,000 expanded nodes:** renders in **28.8 ms** with **333 DOM elements** (`16.8×` faster than `react-json-view-lite`, `81.5×` faster than `@uiw/react-json-view`).
- **200 KB / 500-chunk stream:** incremental `append + diff` in **15.07 ms** with **0 errors** (`110.2×` faster than `jsonrepair + JSON.parse`).
- **108,004 nodes (1.42 MiB JSON):** full-tree search in **7.7 ms**, full flatten in **8.5 ms**.

---

## Links

- GitHub: https://github.com/002love/json-pulse

## License

MIT — built by [dentry.rocks](https://dentry.rocks).
