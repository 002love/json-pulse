# json-pulse

DevTools-grade streaming JSON inspector for React 19 — zero runtime dependencies, incremental partial-JSON parser, DevTools diff flashes, and 100k+ node virtualization.

> **Early Preview (`0.0.1`):** The zero-dependency core engine (`json-pulse/core`) is ready and tested (5.9 KB gzip, byte-by-byte fuzz tested, 100k+ node benchmarked). The React 19 virtualized `<JsonInspector />` component and interactive playground are shipping in `0.1.0`.

## Install

```bash
npm install json-pulse
# or
pnpm add json-pulse
```

## Quick Start (`json-pulse/core`)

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

console.log(toValue(snap2.root));
// { tool: 'search_docs', query: 'React 19 streaming', limit: 5 }

const diff = computeDiff(snap1.root, snap2.root, 1);
// Map { '$.limit' => { kind: 'added', generation: 1 } }

const expanded = createInitialExpandedPaths(snap2.root, 2);
const { rows } = flattenTree(snap2.root, expanded);
const matches = searchTree(snap2.root, 'streaming');
```

## Core Features

- **Incremental Streaming JSON Parser (`StreamingJsonParser`):** parses incomplete/partial JSON chunk by chunk without re-parsing completed sibling subtrees. Handles partial keys, truncated escapes/unicode, incomplete numbers/literals, trailing commas, and LLM ```` ```json ```` code fences.
- **Byte-by-Byte Fuzz Verified:** tested across every single character offset `0..length` on real LLM/MCP payloads and adversarial malformed inputs.
- **O(1) Structural Diff (`computeDiff`):** skips unchanged subtrees via referential equality and distinguishes newly added keys, mutated completed values, and streaming token appends.
- **Flat-Tree Projection & Full-Tree Search:** projects 100,000+ nodes into flat virtualizable rows with bounded inline previews and searches collapsed branches with ancestor expansion paths.
- **Zero Runtime Dependencies:** pure TypeScript ESM (`~5.9 KB` gzip for `json-pulse/core`).

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm size
```

## License

MIT
