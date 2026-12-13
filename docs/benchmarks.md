# `json-pulse` Benchmarks

Reproducible, apples-to-apples benchmarks comparing **`json-pulse`** against real npm alternatives across four dimensions:

1. **Streaming LLM JSON parsing** (`json-pulse/core` vs `jsonrepair + JSON.parse`)
2. **Large tree SSR rendering & DOM footprint** (`json-pulse` vs `react-json-view-lite` vs `@uiw/react-json-view` at 10,000 and 100,000 nodes)
3. **Minified + gzipped bundle size & dependencies**
4. **Honest trade-offs** (where native `JSON.parse` and `react-json-view-lite` win)

All benchmark code lives in [`benchmarks/run.mjs`](../benchmarks/run.mjs) inside an isolated [`benchmarks/package.json`](../benchmarks/package.json) outside the pnpm workspace.

---

## Environment & Reproduction

| Parameter | Value |
| :--- | :--- |
| **Date** | 2026-12-13 |
| **Node.js** | `v22.22.2` (`NODE_ENV=production`) |
| **OS / Arch** | `darwin arm64` (macOS) |
| **CPU / RAM** | Apple M3 (8 cores), 8 GB RAM |
| **React / ReactDOM** | `19.3.1` |
| **Packages tested** | `json-pulse@0.2.1`, `jsonrepair@3.15.0`, `react-json-view-lite@2.5.0`, `@uiw/react-json-view@2.0.0-alpha.46` |

### Reproduce locally

```bash
# 1. Build json-pulse dist artifacts
pnpm --filter json-pulse build

# 2. Install competitors in the isolated benchmarks folder and run
cd benchmarks
npm install
npm run bench
```

Each SSR test runs in its own isolated Node child process (`NODE_ENV=production`, `--max-old-space-size=4096`, 20 s timeout) to eliminate heap/GC cross-contamination between libraries. All streaming benchmarks warm up V8 before measuring and assert 100% deep-equality convergence against `JSON.parse(fullJson)`.

---

## 1. Streaming LLM JSON (`json-pulse/core` vs `jsonrepair + JSON.parse`)

Payloads are realistic LLM agent / MCP tool-call traces containing nested objects, arrays, escaped newlines/quotes, unicode emoji, numbers, booleans, nulls, ISO timestamps, hex colors, and HTTPS URLs, split evenly into incoming SSE/token chunks.

### 1a. 50 KB payload in 250 chunks (`50.3 KB`, median of 5 runs)

| Approach | Total time | Mean / chunk | p95 / chunk | Mid-stream errors | Speedup vs `jsonrepair` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **`json-pulse/core` (`append`)** | **4.77 ms** | **0.019 ms** | **0.016 ms** | **0** | **41.8×** |
| **`json-pulse/core` (`append + computeDiff`)** | **2.92 ms**\* | **0.012 ms** | **0.007 ms** | **0** | **68.2×** |
| `json-pulse/core` (`update(accumulated)`) | 5.27 ms | 0.021 ms | 0.024 ms | 0 | 37.8× |
| `jsonrepair` + `JSON.parse` | 199.31 ms | 0.797 ms | 1.506 ms | 0 | 1.0× |

*\*Note: On the 50 KB run, `append`'s median trial included a brief V8 GC pause, making `append + computeDiff` slightly lower in total time.*

### 1b. 200 KB payload in 500 chunks (`200.1 KB`, median of 3 runs)

| Approach | Total time | Mean / chunk | p95 / chunk | Mid-stream errors | Speedup vs `jsonrepair` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **`json-pulse/core` (`append`)** | **15.46 ms** | **0.031 ms** | **0.046 ms** | **0** | **107.4×** |
| **`json-pulse/core` (`append + computeDiff`)** | **15.07 ms** | **0.030 ms** | **0.041 ms** | **0** | **110.2×** |
| `json-pulse/core` (`update(accumulated)`) | 54.03 ms | 0.108 ms | 0.131 ms | 0 | 30.7× |
| `jsonrepair` + `JSON.parse` | 1,660.48 ms | 3.321 ms | 6.229 ms | **3 throws** | 1.0× |

### Why the gap widens with stream length

- **`jsonrepair + JSON.parse` is quadratic `O(N × chunks)`:** on every incoming chunk, it re-scans the entire accumulated string from byte 0, allocates a repaired copy, and runs `JSON.parse` to rebuild the entire JS object graph from scratch. By chunk ~400 of a 200 KB stream, `p95` reaches **6.23 ms/chunk** on Apple M3 (and exceeds a 16.6 ms 60 fps frame budget on slower CPUs) on parsing alone before React even renders.
- **`StreamingJsonParser.append(chunk)` is linear `O(N)`:** it resumes from its saved byte offset and container stack, reusing completed sibling subtrees by reference (which also enables `O(changed spine)` referential diffing in `computeDiff`). Its `p95` stays at **0.046 ms/chunk** (**135× lower p95 latency** than `jsonrepair + JSON.parse`).
- **Mid-stream correctness:** on the 200 KB stream, `jsonrepair@3.15.0` threw **3 times** (`Object key expected`) whenever a chunk boundary split right inside a URL at `"url":"https:/` (chunks #27, #103, #448). Because `jsonrepair` uses heuristics for malformed hand-edited JSON and comments, partial URLs can be misread mid-stream. `json-pulse/core` is a dedicated streaming state machine byte-by-byte fuzz tested at every character offset `0..length` in CI and produced **0 errors**.

---

## 2. Large Tree SSR Rendering (`10,000` & `100,000` Nodes)

Payloads contain an exact node count verified by `fromValue(payload).size` (`1,110` items = `10,000` nodes; `11,110` items = `100,000` nodes). Rendered via React 19 `renderToString` in production mode.

DOM elements are counted by matching HTML element opening tags in the rendered HTML output (`<tagName`), since React escapes literal `<` in text nodes as `&lt;`.

### 2a. Fully Expanded Tree (`expandDepth={Infinity}` / `allExpanded` / `collapsed={false}`)

| Payload | Library | SSR Render (median) | Rendered DOM Elements | HTML Output Size | Relative Speed | DOM Footprint |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| **10,000 nodes** | **`json-pulse` (virtualized)** | **4.0 ms** | **333** | **19.5 KB** | **1.0× (fastest)** | **1× (baseline)** |
| 10,000 nodes | `react-json-view-lite` | 37.6 ms | 43,333 | 2,000.7 KB | 9.4× slower | 130× more DOM |
| 10,000 nodes | `@uiw/react-json-view` | 131.8 ms | 102,221 | 9,224.7 KB | 33.0× slower | 307× more DOM |
| **100,000 nodes** | **`json-pulse` (virtualized)** | **28.8 ms** | **333** | **19.5 KB** | **1.0× (fastest)** | **1× (baseline)** |
| 100,000 nodes | `react-json-view-lite` | 484.0 ms | 433,333 | 20,049.4 KB (20.0 MB) | 16.8× slower | 1,301× more DOM |
| 100,000 nodes | `@uiw/react-json-view` | 2,345.9 ms | 1,022,221 | 92,266.6 KB (92.3 MB) | 81.5× slower | 3,070× more DOM |

### 2b. Default Depth = 2 (`expandDepth={2}` / `level < 2` / `collapsed={2}`)

Even when only expanding to depth 2 (root + `items` array showing collapsed item rows), non-virtualized renderers still emit every array element into the DOM:

| Payload | Library | SSR Render (median) | Rendered DOM Elements | HTML Output Size | Relative Speed | DOM Footprint |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| **10,000 nodes** | **`json-pulse` (virtualized)** | **2.4 ms** | **345** | **21.6 KB** | **1.0× (fastest)** | **1× (baseline)** |
| 10,000 nodes | `react-json-view-lite` | 5.7 ms | 6,703 | 368.4 KB | 2.4× slower | 19× more DOM |
| 10,000 nodes | `@uiw/react-json-view` | 21.8 ms | 13,421 | 1,171.5 KB | 9.1× slower | 39× more DOM |
| **100,000 nodes** | **`json-pulse` (virtualized)** | **20.6 ms** | **345** | **21.6 KB** | **1.0× (fastest)** | **1× (baseline)** |
| 100,000 nodes | `react-json-view-lite` | 63.7 ms | 66,703 | 3,669.2 KB (3.7 MB) | 3.1× slower | 193× more DOM |
| 100,000 nodes | `@uiw/react-json-view` | 183.1 ms | 133,421 | 11,651.1 KB (11.7 MB) | 8.9× slower | 387× more DOM |

> **Key takeaway:** On 100,000 expanded nodes, `json-pulse` keeps DOM output constant at **333 elements (19.5 KB HTML)** — rendering only the visible viewport + overscan rows (`height={420}`, `rowHeight={24}`, `overscan={10}`). Meanwhile, `react-json-view-lite` emits **433,333 DOM elements (20.0 MB HTML)** and `@uiw/react-json-view` emits **1,022,221 DOM elements (92.3 MB HTML)** — which in a real browser freezes main-thread layout, style recalc, and hydration.

### 2c. Third-Party Dataset: `react-json-view-lite` `hugeJson.json` (`300.3 KB`, `11,746` nodes, 50 runs)

To eliminate any synthetic-dataset bias, we also benchmarked against the exact [`hugeJson.json`](https://github.com/AnyRoad/react-json-view-lite-benchmark/blob/main/src/hugeJson.json) fixture from [`react-json-view-lite-benchmark`](https://github.com/AnyRoad/react-json-view-lite-benchmark) (vendored in [`benchmarks/fixtures/hugeJson.json`](../benchmarks/fixtures/hugeJson.json)) — fully expanded, **50 measured runs** per library in isolated processes:

| Library | Min | Max | Average | Median (P50) | P90 | Relative (Median) | Rendered DOM Elements | HTML Output |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`json-pulse` (virtualized)** | **2.6 ms** | **7.2 ms** | **3.9 ms** | **4.0 ms** | **5.0 ms** | **1.0× (fastest)** | **332** | **21.5 KB** |
| `react-json-view-lite` | 39.1 ms | 81.3 ms | 46.9 ms | 40.7 ms | 61.2 ms | 10.2× slower | 53,563 (`161×`) | 2,638.5 KB |
| `@uiw/react-json-view` | 151.3 ms | 256.4 ms | 172.2 ms | 155.9 ms | 222.5 ms | 39.1× slower | 121,602 (`366×`) | 11,004.0 KB |

On `react-json-view-lite`'s own benchmark dataset, `json-pulse` is **10.2× faster at median** (**12.2× faster at P90**) and emits **161× fewer DOM elements**.

---

## 3. Bundle Size (Gzip) & Dependencies

Measured apples-to-apples by bundling each package's ESM entry with Rollup + Terser (`compress: { passes: 2 }`, `mangle: true`), externalizing `react` and `react-dom`, and compressing with Node `zlib.gzipSync(..., { level: 9 })`.

| Package | Version | JS (min) | JS (gzip) | CSS (gzip) | **Total (gzip)** | Runtime `dependencies` | `peerDependencies` | Streaming Partial JSON | Built-in Virtualization | DevTools Diff Flashes |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- | :---: | :---: | :---: |
| **`json-pulse`** | `0.2.1` | 39.59 KB | 11.46 KB | 2.86 KB | **14.32 KB** | **0** | `react`, `react-dom` | Yes | Yes | Yes |
| **`json-pulse/core`** | `0.2.1` | 22.92 KB | 6.28 KB | — | **6.28 KB** | **0** | *(none)* | Yes | Headless (`flattenTree`) | Yes (`computeDiff`) |
| `react-json-view-lite` | `2.5.0` | 5.88 KB | 2.10 KB | 0.65 KB | **2.75 KB** | **0** | `react` | No | No | No |
| `@uiw/react-json-view` | `2.0.0-alpha.46` | 32.10 KB\* | 8.63 KB\* | — | **8.63 KB** | **0** | **`@babel/runtime`**, `react`, `react-dom` | No | No | Yes (shallow) |
| `jsonrepair` | `3.15.0` | 7.54 KB | 2.87 KB | — | **2.87 KB** | **0** | *(none)* | Repair-only (non-incremental) | — | — |

*\*`@uiw/react-json-view` imports helpers from `@babel/runtime` (`extends`, `objectWithoutPropertiesLoose`, `objectDestructuringEmpty`) declared as a peer dependency; Rollup inlined those helpers above to reflect real app bundle cost.*

Note: `react-json-view` (the legacy 1.37M/wk package) was intentionally excluded from the runtime harness because it has not been released since March 2021 and fails peer-dependency resolution on React 18/19.

---

## 4. Honest Trade-offs (Where `json-pulse` Is Slower or Heavier)

Engineering credibility means showing where your library is **not** the fastest choice:

### 4a. One-shot static JSON parsing (`1.42 MiB` / `108,010 nodes`)

| Method | Median time | Relative to native `JSON.parse` | Notes |
| :--- | ---: | ---: | :--- |
| **Native `JSON.parse()` (V8 C++)** | **4.38 ms** | **1.0×** | Always fastest for complete static JSON strings |
| `JSON.parse()` + `json-pulse/core` `fromValue()` | 16.81 ms | 3.8× slower | Builds path-indexed immutable AST (`JsonNode`) with subtree sizes |
| `json-pulse/core` `parseStreamingJson()` (one-shot) | 20.35 ms | 4.6× slower | Pure-JS char-by-char state machine; do not use for already-complete huge JSON |
| `jsonrepair()` + `JSON.parse()` | 58.69 ms | 13.4× slower | Full string scan + repair copy + `JSON.parse` |

For reference on that same 108,010-node tree once constructed:
- `flattenTree(root, allExpanded)`: **8.45 ms**
- `searchTree(root, 'needle_target_999')`: **7.70 ms**

**Recommendation:** If you already have a complete, valid static JSON string, parse it with native `JSON.parse()` and pass `<JsonInspector value={parsedObj} />` instead of `partial={hugeStaticJson}`. Reserve `partial` and `StreamingJsonParser` for live streams or unclosed/repaired LLM payloads.

### 4b. `StreamingJsonParser.update(accumulated)` vs `append(chunk)`

In React, `<JsonInspector partial={accumulatedString} />` calls `parser.update(accumulatedString)`. To detect whether `nextInput` is a pure append of the previous buffer (vs a reset to a different payload), `update()` runs `nextInput.startsWith(this.buffer)`.

- At **50 KB / 250 chunks**, `update()` takes **5.27 ms** (**37.8× faster** than `jsonrepair`).
- At **200 KB / 500 chunks**, `update()` takes **54.03 ms** (**30.7× faster** than `jsonrepair`), whereas feeding raw deltas directly into `parser.append(chunk)` takes **15.46 ms** (**107.4× faster** than `jsonrepair`) because it skips the `O(N)` prefix verification on each chunk.

**Recommendation:** For very large, high-frequency streams (>150 KB at >30 chunks/sec), throttle React state updates to animation frames (`requestAnimationFrame`) or feed chunks directly into `StreamingJsonParser.append(chunk)`.

### 4c. Small static payloads (`51 nodes` SSR) & bundle budget

| Library | 51-node SSR (median) | DOM Elements | HTML Size | Total Bundle (gzip) |
| :--- | ---: | ---: | ---: | ---: |
| **`react-json-view-lite`** | **0.59 ms** | **222** | **10.3 KB** | **2.75 KB** |
| `json-pulse` | 0.90 ms | 330 | 19.4 KB | 14.32 KB |
| `@uiw/react-json-view` | 1.61 ms | 521 | 47.2 KB | 8.63 KB |

If you only render small (<500-node), static, already-parsed JSON objects and do **not** need streaming partial JSON, virtualization, DevTools diff flashes, full-tree search (`/`), or keyboard navigation (`↑/↓/←/→/c/p`), **`react-json-view-lite` (`2.75 KB` gzip)** is smaller and faster on initial render.

### 4d. Fixed-row-height virtualization

`json-pulse` uses a zero-dependency fixed-row-height virtualizer (`rowHeight={24}` by default) so scroll position and viewport range stay `O(1)` at 100k+ rows without layout thrashing. Long or multiline string values are previewed inline and opened in a click-to-inspect popover (`Esc` to close) rather than expanding variable-height wrapped rows inline.
