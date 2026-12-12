# `json-pulse` Launch Kit

Battle-tested launch assets grounded strictly in measured numbers from [`docs/benchmarks.md`](./benchmarks.md).  
Replace `<SITE_URL>` with the final deployed demo/docs domain before publishing.

---

## Verified Numbers Cheat Sheet (Source of Truth)

Use only these measured values across every channel (Node v26.15.0, React 19.3.1, `NODE_ENV=production`, [`benchmarks/run.mjs`](../benchmarks/run.mjs)):

- **Streaming 50 KB / 250 chunks:** `19.40 ms` (`0.038 ms` p95/chunk; `12.93 ms` with `append + computeDiff`) vs `585.68 ms` (`4.325 ms` p95/chunk) for `jsonrepair + JSON.parse` — **30.2× faster** (`45.3×` with warm `append + diff`).
- **Streaming 200 KB / 500 chunks:** `66.69 ms` (`0.236 ms` p95/chunk, **0 throws**) vs `5,114.57 ms` (`21.056 ms` p95/chunk, **3 mid-stream throws** on chunk-split `"url":"https:/`) — **76.7× faster** (**89× lower p95**).
- **10,000 expanded nodes (SSR):** `15.2 ms`, **332 DOM elements** (`20.5 KB` HTML) vs `145.6 ms` / `43,333` DOM (`2.0 MB`) in `react-json-view-lite` vs `623.7 ms` / `102,221` DOM (`9.2 MB`) in `@uiw/react-json-view`.
- **100,000 expanded nodes (SSR):** `112.3 ms`, **332 DOM elements** (`20.5 KB` HTML) vs `1,972.9 ms` / `433,333` DOM (`20.0 MB`, **17.6× slower**, **1,305× more DOM**) in `react-json-view-lite` vs `6,159.2 ms` / `1,022,221` DOM (`92.3 MB`, **54.8× slower**, **3,079× more DOM**) in `@uiw/react-json-view`.
- **100,000 nodes at `depth=2` (SSR):** `85.8 ms`, **344 DOM elements** (`22.6 KB`) vs `248.1 ms` / `66,703` DOM (`3.7 MB`) vs `816.8 ms` / `133,421` DOM (`11.7 MB`).
- **108,010-node full-tree search (`searchTree`):** `14.11 ms`; full `flattenTree`: `31.36 ms`.
- **Bundle size (Rollup + Terser + gzip level 9):**
  - `json-pulse`: `10.70 KB` JS + `2.70 KB` CSS (**13.40 KB total gzip**, `0` runtime deps)
  - `json-pulse/core`: **5.89 KB gzip** (`0` runtime deps, `0` React deps)
- **Honest trade-offs:**
  - One-shot static `1.42 MiB` (`108,010` nodes): `parseStreamingJson` is `117.97 ms` vs `14.76 ms` native C++ `JSON.parse` (`8.0×` slower); `JSON.parse + fromValue` is `60.53 ms` (`4.1×` slower).
  - Tiny `51`-node static payload SSR: `react-json-view-lite` (`1.52 ms`, `2.76 KB` total gzip) is lighter and faster than `json-pulse` (`3.17 ms`, `13.40 KB` total gzip).

---

## 1. Show HN

### Title Options (pick one; all < 80 chars, plain engineering tone)

1. `Show HN: Json-pulse – Streaming JSON inspector for React 19 (0 deps, 100k nodes)`
2. `Show HN: Incremental streaming JSON parser and virtualized React 19 inspector`
3. `Show HN: Json-pulse – DevTools-grade streaming JSON tree for LLM tool calls`

### Author's First Comment (post immediately after submitting)

> Hi HN, I built `json-pulse` because inspecting streaming LLM tool calls, MCP payloads, and large API traces in React 19 had three awkward gaps:
>
> 1. `react-json-view` (~1.4M/wk) hasn't been released since March 2021 and fails peer-dep checks on React 18/19.
> 2. Existing React 19 viewers (`react-json-view-lite`, `@uiw/react-json-view`) assume complete `JSON.parse`-able objects and don't virtualize the tree.
> 3. The usual streaming workaround — running `JSON.parse(jsonrepair(buffer))` on every incoming SSE chunk — is `O(N × chunks)` and rebuilds the entire object graph on every token.
>
> **Architecture:**
>
> - **Headless incremental parser (`json-pulse/core`, 5.89 KB gzip, 0 deps):** `StreamingJsonParser` is a stateful byte-cursor + container-stack machine. On each `append(chunk)`, it resumes from the exact saved byte offset (including mid-escape `\uXXXX`, mid-number exponents like `1.2e-`, and streamed ```` ```json ```` markdown fences) and constructs an immutable persistent snapshot by copying only the open container spine. Completed sibling subtrees keep identical object references.
> - **Referential DevTools diffing:** Because unchanged completed subtrees preserve reference equality, `computeDiff(prevRoot, nextRoot)` skips them in `O(1)` and only flags newly added keys (green flash) and mutated completed values (amber flash) without flashing every character appended to an active streaming string.
> - **Zero-dep fixed-row virtualizer (`json-pulse`, 10.70 KB JS + 2.70 KB CSS gzip):** Flattens only expanded branches into a flat row array and renders only the visible viewport + overscan rows, keeping DOM output constant regardless of payload size. Keyboard UX follows DevTools (`↑/↓/←/→`, `/` search with auto-expand, `c` copy value, `p` copy JSONPath).
> - **Byte-by-byte fuzzing in CI:** Every single character prefix `0..length` of real LLM/MCP payloads plus adversarial malformed strings is fuzzed in CI to verify 0 throws, valid subtree node counts, and 100% convergence with `JSON.parse`.
>
> **Reproducible benchmarks** (`benchmarks/run.mjs`, Node v26.15.0, React 19.3.1, `NODE_ENV=production`):
>
> - **Streaming 50 KB / 250 chunks:** `json-pulse/core` (`append`) took `19.40 ms` (`0.038 ms` p95/chunk) vs `585.68 ms` (`4.325 ms` p95/chunk) for `jsonrepair + JSON.parse` (**30.2× faster**).
> - **Streaming 200 KB / 500 chunks:** `json-pulse/core` (`append`) took `66.69 ms` (`0.236 ms` p95/chunk, 0 errors) vs `5,114.57 ms` (`21.056 ms` p95/chunk, **3 mid-stream throws**) for `jsonrepair + JSON.parse` (**76.7× faster**, **89× lower p95**). The 3 throws in `jsonrepair@3.15.0` happened whenever a chunk boundary split an HTTPS URL at `"url":"https:/`.
> - **100,000 expanded nodes (SSR `renderToString`):** `json-pulse` rendered in `112.3 ms` emitting **332 DOM elements** (`20.5 KB` HTML), vs `1,972.9 ms` / `433,333` DOM elements (`20.0 MB` HTML) in `react-json-view-lite` and `6,159.2 ms` / `1,022,221` DOM elements (`92.3 MB` HTML) in `@uiw/react-json-view`.
> - **108k-node full-tree search:** `14.11 ms`.
>
> **Honest trade-offs (where you shouldn't use it):**
>
> - **One-shot static JSON parsing:** For an already-complete `1.42 MiB` (108k-node) JSON string, native C++ `JSON.parse` takes `14.76 ms` vs `117.97 ms` for `parseStreamingJson` (`8.0×` slower) and `60.53 ms` for `JSON.parse` + `fromValue` (`4.1×` slower). If your JSON is already complete, parse with native `JSON.parse` and pass `value={obj}` rather than `partial={str}`.
> - **`update(accumulated)` vs `append(chunk)`:** React's `partial={accumulatedString}` calls `parser.update()`, which verifies `nextInput.startsWith(this.buffer)` (`545.92 ms` on 200 KB / 500 chunks — still `9.4×` faster than `jsonrepair`, vs `66.69 ms` when feeding raw deltas to `append()`). For huge high-frequency streams, batching updates to `requestAnimationFrame` or using `append()` directly avoids that scan.
> - **Tiny static payloads:** For a 51-node static object without streaming, search, or virtualization, `react-json-view-lite` (`2.76 KB` gzip, `1.52 ms` SSR) is smaller and faster than `json-pulse` (`13.40 KB` total gzip, `3.17 ms` SSR).
> - **Fixed row height:** Virtualization uses fixed 24 px rows; long/multiline strings are previewed inline and opened in a popover rather than wrapped inline.
>
> Interactive demo (AI stream + 100k stress test): `<SITE_URL>`  
> Benchmarks & reproduction script: https://github.com/002love/json-pulse/blob/main/docs/benchmarks.md
>
> Happy to answer questions on the state machine, diffing strategy, or benchmark methodology.

---

## 2. Reddit

### 2a. `r/reactjs` — Pain: Broken `react-json-view` on React 19 + 100k-node DOM Meltdown

**Title:** `I built a React 19 replacement for react-json-view with built-in virtualization, live streaming JSON, and DevTools diff flashes (0 deps)`

**Body:**

`react-json-view` hasn't shipped an update since March 2021 and breaks peer dependencies on React 18/19. When I looked at the modern alternatives (`react-json-view-lite`, `@uiw/react-json-view`), they work fine for small static payloads, but two real-world cases kept biting me:

1. **Large API / trace payloads (10k–100k nodes):** Neither virtualizes the tree. On a 100,000-node expanded tree (React 19 `renderToString`, production mode), `react-json-view-lite` emits **433,333 DOM elements** (`20.0 MB` HTML, `1,973 ms`) and `@uiw/react-json-view` emits **1,022,221 DOM elements** (`92.3 MB` HTML, `6,159 ms`).
2. **Live streaming JSON (LLM tool calls, SSE):** Passing partial JSON meant running `JSON.parse(jsonrepair(buf))` on every chunk, which re-parses from byte 0 on every token and still crashes on certain chunk splits.

So I built **`json-pulse`** (MIT, React 19 native, **0 runtime dependencies**, `10.70 KB` JS + `2.70 KB` CSS gzip):

- **Zero-dep virtualization:** renders only the visible viewport + overscan rows. On the exact same 100,000-node expanded tree, it emits **332 DOM elements** (`20.5 KB` HTML) in `112.3 ms` — and full-tree search (`/`) across 108k nodes runs in `14.11 ms`.
- **Incremental streaming parser (`partial={rawChunk}`):** resumes from the saved byte offset without re-parsing completed subtrees. On a 200 KB / 500-chunk stream, `StreamingJsonParser.append` finishes in `66.69 ms` (`0.236 ms` p95/chunk, 0 errors) vs `5,114.57 ms` (`21.056 ms` p95/chunk, 3 throws on chunk-split URLs) for `jsonrepair + JSON.parse` (**76.7× faster**).
- **Chrome DevTools UX:** green/amber diff flashes (`highlightChanges`), `↑/↓/←/→` keyboard navigation, `/` search with auto-expand & filter mode, `c` copy value, `p` copy JSONPath (`$.items[3].price`), inline color swatches / URLs / ISO date tooltips.

**Honest trade-offs:** If you only display tiny (<500-node) static JSON objects and don't need streaming, search, or virtualization, stick with `react-json-view-lite` (`2.76 KB` total gzip, `1.52 ms` SSR on 51 nodes vs `3.17 ms` for `json-pulse`). Also, for already-complete huge JSON strings, always parse with native `JSON.parse` and pass `value={obj}` (`parseStreamingJson` is `8.0×` slower than C++ `JSON.parse` on one-shot static 1.42 MiB input).

Live demo (streaming + 100k stress test): `<SITE_URL>`  
GitHub & reproducible benchmarks: https://github.com/002love/json-pulse

---

### 2b. `r/nextjs` — Pain: Streaming AI Tool Calls / MCP Payloads in App Router & shadcn/ui

**Title:** `Streaming LLM tool-call JSON in Next.js App Router without jsonrepair lag or RSC hydration breaks (json-pulse)`

**Body:**

If you're building AI agent UIs, MCP inspectors, or eval dashboards in Next.js App Router (Vercel AI SDK / SSE streams), inspecting raw streaming JSON usually means either:
- Dumping `<pre>{rawText}</pre>` until the stream closes, or
- Running `JSON.parse(jsonrepair(accumulated))` on every chunk — which gets quadratically slower as the payload grows and occasionally throws mid-stream (in our 200 KB / 500-chunk benchmark, `jsonrepair@3.15.0` hit **21.06 ms p95/chunk** and threw 3 times when chunks split mid-URL at `"url":"https:/`).

I released **`json-pulse`** specifically for Next.js + React 19 + Tailwind/shadcn setups:

```tsx
import { JsonInspector } from 'json-pulse';
import 'json-pulse/styles.css';

<JsonInspector
  partial={rawToolCallStream} // incomplete JSON or ```json fenced LLM output
  expandDepth={3}
  highlightChanges            // DevTools-style green/amber diff flashes
  followStream
  height={420}
/>
```

Why it plays cleanly with Next.js App Router:
- **RSC / SSR split:** `"use client"` is scoped strictly to the React UI entry (`json-pulse`). The headless parser, diff, flatten, and search engine (`json-pulse/core`, **5.89 KB gzip**, 0 React deps) runs directly in Server Components, Route Handlers, and Node workers.
- **Zero-config shadcn/Tailwind theming:** `json-pulse/styles.css` (`2.70 KB` gzip) automatically inherits `--background`, `--foreground`, `--muted`, `--accent`, `--border`, and `.dark` class switching (plus `--jp-*` token overrides).
- **SSR-safe virtualization:** Even a 100,000-node expanded trace renders **332 DOM elements (`20.5 KB` HTML)** via `renderToString` in `112.3 ms` instead of shipping 20–92 MB of HTML from non-virtualized viewers.
- **Measured streaming speed:** `76.7×` faster than `jsonrepair + JSON.parse` on 200 KB / 500 chunks via `append()` (`66.69 ms` vs `5,114.57 ms`, 0 throws) and `9.4×` faster even via the React `partial={accumulated}` `update()` path (`545.92 ms`).

Trade-off to know up front: for already-complete static 1.5 MB JSON strings, parse with native `JSON.parse()` and pass `value={data}` rather than `partial={str}` (native C++ `JSON.parse` is `8×` faster for one-shot complete strings).

Try the interactive AI stream + 100k stress test: `<SITE_URL>`  
Repo + benchmark suite: https://github.com/002love/json-pulse

---

## 3. X / Twitter

### Main Launch Post (paired with the 14-second silent 60fps video)

> `react-json-view` has been dead since 2021, and `jsonrepair + JSON.parse` stalls at 21ms p95/chunk on streaming LLM payloads.
>
> So I built **json-pulse** — a zero-dep streaming JSON inspector for React 19:
>
> • Streams incomplete LLM/MCP JSON (`76.7×` faster than `jsonrepair` on 200 KB streams, 0 throws)
> • Chrome DevTools diff flashes (added = green, mutated = amber)
> • Built-in virtualization: 100,000 expanded nodes = **332 DOM elements** (vs 433k–1.02M in other viewers)
> • `/` full-tree search (`14 ms` on 108k nodes), `↑↓←→`, `p` copy JSONPath
> • 10.7 KB JS gzip, 0 runtime deps, auto-inherits shadcn/Tailwind dark mode
>
> Live demo + reproducible benchmarks: `<SITE_URL>`  
> `npm i json-pulse`

### 3 Non-Spammy Replies for Relevant Threads

#### Reply 1 — Under a Vercel AI SDK / structured outputs streaming thread
> If you're rendering raw partial tool-call arguments live as tokens arrive, we just benchmarked an incremental stateful parser (`json-pulse/core`, 5.9 KB gzip, 0 deps) against `jsonrepair + JSON.parse`: on 200 KB / 500 chunks it drops total parse time from 5.1s (21ms p95/chunk, 3 throws on split `https:/` URLs) to 66.7ms (0.24ms p95, 0 throws). Interactive stream demo if helpful: `<SITE_URL>`

#### Reply 2 — Under an MCP Inspector / agent trace debugging thread
> Big pain point we ran into debugging large MCP tool responses was DOM explosion — expanding a 100k-node payload in non-virtualized viewers emitted 433k–1.02M DOM elements. Built a zero-dep virtualized React 19 inspector (`json-pulse`) that caps it at 332 DOM elements with `/` search across 108k nodes in 14ms and `p` to copy JSONPath. Benchmarks + live 100k test here: `<SITE_URL>`

#### Reply 3 — Under a React 19 migration / `react-json-view` replacement thread
> Ran into the exact same `react-json-view` peer-dep wall on React 19. For tiny static objects (<500 nodes), `react-json-view-lite` (2.8 KB gzip) is super clean. If you also need virtualization (100k+ nodes), streaming partial JSON, or DevTools search/keyboard nav, I just open-sourced `json-pulse` (0 runtime deps, native React 19 + shadcn CSS vars): `<SITE_URL>`

---

## 4. Newsletter Submissions (2–3 Sentences Each)

### This Week in React (Sebastien Lorber)
> **`json-pulse`** is a zero-dependency, React 19-native streaming JSON inspector (`10.7 KB` JS gzip, headless `json-pulse/core` at `5.9 KB` gzip) built as a modern replacement for `react-json-view` and for inspecting live LLM tool calls / MCP payloads. It parses partial JSON incrementally (`76.7×` faster than `jsonrepair + JSON.parse` on 200 KB / 500-chunk streams with 0 mid-stream throws), flashes diffs like Chrome DevTools, and virtualizes 100,000 expanded nodes down to 332 DOM elements (`112 ms` SSR vs `1,973–6,159 ms` in non-virtualized viewers). Live demo & reproducible benchmarks: `<SITE_URL>`.

### Bytes.dev
> `react-json-view` hasn't shipped since 2021, and running `jsonrepair + JSON.parse` on every streaming AI token turns a 200 KB stream into a 5-second main-thread stall. **`json-pulse`** is a zero-dep React 19 JSON inspector that parses incomplete JSON incrementally (`76.7×` faster), virtualizes 100,000 expanded nodes into 332 DOM elements, and brings Chrome DevTools diff flashes + `/` search (`14 ms` across 108k nodes). Try the live 100k stress test: `<SITE_URL>`.

### React Status
> **`json-pulse` — A Virtualized, Streaming JSON Inspector for React 19:** Drop-in modern alternative to `react-json-view` with zero runtime dependencies (`10.7 KB` JS + `2.7 KB` CSS gzip) and Tailwind/shadcn theme inheritance. Supports live incomplete JSON streams (`partial` prop), Chrome DevTools-style diff flashes, `/` full-tree search, and fixed-row virtualization that renders 100,000 expanded nodes in 332 DOM elements (`<SITE_URL>`).

### JavaScript Weekly
> **`json-pulse/core` — Incremental Streaming JSON Parser & Tree Engine (5.9 KB gzip, 0 deps):** A stateful byte-cursor parser for incomplete LLM/SSE JSON streams that resumes from the saved offset without re-parsing completed subtrees, paired with referential tree diffing and a React 19 virtualized UI. In reproducible benchmarks against `jsonrepair + JSON.parse` on a 200 KB / 500-chunk stream, it ran `76.7×` faster (`66.7 ms` vs `5,115 ms`, `0.24 ms` p95/chunk) with zero mid-stream throws (`<SITE_URL>`).

### Codrops Collective
> **`json-pulse`** brings Chrome DevTools ergonomics to React 19 JSON inspection: live streaming partial JSON, subtle green/amber diff flashes on mutations, inline CSS color swatches and clickable URLs, keyboard-first navigation (`↑/↓/←/→`, `/`, `c`, `p`), and zero-dep virtualization that keeps 100,000 expanded nodes at 332 DOM elements (`<SITE_URL>`).

---

## 5. 14-Second Silent Video Storyboard (60 fps)

**Technical spec:** `1920×1080` (or `1600×1000` 16:10 for X/Reddit feed crispness), **60 fps**, **silent (no audio needed)**, dark DevTools theme (`.dark`) with high-contrast syntax colors, tight framing (no browser chrome/bookmarks bar), clean top pill showing live stats (`status`, `totalNodes`, `renderedRows` / `DOM elements`).

| Time | Beat | On-Screen Action | Visual / Text Overlay (minimal, 1 line max) |
| :--- | :--- | :--- | :--- |
| **0.0 – 3.0 s** | **AI Tool-Call Stream** | Click **Simulate AI Stream** (pre-positioned cursor, click happens at `0.15s`). Raw unclosed JSON chunks stream in live: keys, escaped strings, nested `steps[]`, hex swatch `#7c3aed`, and URLs assemble smoothly row-by-row with `followStream` and zero layout jump. | Top-left subtle badge: `Streaming partial JSON · 0.24 ms p95/chunk` |
| **3.0 – 6.0 s** | **DevTools Diff Flash** | Stream completes and triggers a live state update: 2 new keys slide in with crisp **green flash** (`added`), 1 latency/score number mutates with **amber flash** (`updated`), while unchanged sibling subtrees stay completely calm (no flash spam). | Top-left badge transitions: `DevTools diff flashes · added / mutated` |
| **6.0 – 10.0 s** | **100,000-Node Stress Test + DOM Counter** | Click **100,000 Nodes** preset at `6.1s`. Tree expands instantly. Grab scrollbar / wheel-scroll smoothly at 60 fps down through row `#45,000` -> `#98,000`. Highlight live DOM counter pill staying rock-solid at **`332 DOM elements`** (vs subtle ghost sub-caption: *100,000 nodes · 332 DOM elements*). | Pill callout near counter: `100,000 nodes → 332 DOM elements (60fps)` |
| **10.0 – 14.0 s** | **`/` Search + `p` Copy JSONPath + End Card** | Press `/` (keycap overlay flashes `/`), type `needle_target_999` — match jumps immediately (`14 ms`), auto-expanding its collapsed ancestor branch and highlighting the match. Press `p` (keycap overlay flashes `p`) — toast confirms `Copied $.items[11995].meta.tag`. At `12.8s`, crisp 1.2s end overlay: `npm i json-pulse` · `0 deps · 10.7 KB gzip` · `<SITE_URL>`. | Keycap hints: `/` → `p` → toast `Copied $.items[11995].meta.tag` |

**Recording checklist:**
- Disable OS notifications and cursor trails; use clean monospace font (`JetBrains Mono` or `Geist Mono`) at `13–14px` so syntax stays legible on mobile feeds.
- Export MP4 (H.264, `yuv420p`, high bitrate `10–12 Mbps`, 60fps) so X and Reddit don't crush thin monospace strokes.

---

## 6. Distribution PR Snippets

> **Important:** The shadcn registry item MUST declare `"dependencies": ["json-pulse"]` and ship only a thin 20–40 line styled wrapper component so every `npx shadcn add` drives real npm installs of `json-pulse`.

### 6a. `awesome-shadcn-ui` PR Snippet

Add alphabetically under **Components** (or **Data Display / Developer Tools**) in `README.md`:

```markdown
- [json-pulse](<SITE_URL>) - DevTools-grade streaming JSON inspector for React 19 with incremental partial JSON parsing, diff flashes, 100k-node virtualization, and automatic shadcn/ui dark-mode CSS variable inheritance. ([GitHub](https://github.com/002love/json-pulse))
```

**PR Title:** `Add json-pulse (streaming JSON inspector for React 19)`

**PR Description:**
```markdown
Adds [json-pulse](<SITE_URL>) — a zero-dependency React 19 streaming JSON inspector with automatic shadcn/ui CSS variable (`--background`, `--foreground`, `--muted`, `--accent`, `--border`, `.dark`) support and a shadcn registry wrapper (`npx shadcn add <SITE_URL>/r/json-inspector.json`).

- Streams incomplete LLM/MCP JSON live (`partial` prop)
- DevTools diff flashes, `/` full-tree search, `p` copy JSONPath
- Built-in virtualization (100,000 expanded nodes in 332 DOM elements)
- MIT licensed, 0 runtime dependencies
```

### 6b. Official shadcn/ui Registries Directory PR Snippet

#### 1. Entry for `registries.json` (official shadcn registry index)

```json
{
  "@json-pulse": "<SITE_URL>/r/{name}.json"
}
```

#### 2. Registry manifest snippet (`public/r/registry.json` & `public/r/json-inspector.json` on `<SITE_URL>`)

```json
{
  "$schema": "https://ui.shadcn.com/schema/registry-item.json",
  "name": "json-inspector",
  "type": "registry:component",
  "title": "Streaming JSON Inspector",
  "description": "DevTools-grade streaming JSON inspector for React 19 with incremental partial JSON parsing, diff flashes, and 100k-node virtualization.",
  "dependencies": ["json-pulse"],
  "files": [
    {
      "path": "registry/default/json-inspector/json-inspector.tsx",
      "type": "registry:component",
      "target": "components/json-inspector.tsx"
    }
  ]
}
```

#### 3. Thin wrapper component shipped by the registry (`components/json-inspector.tsx`)

```tsx
'use client';

import {
  JsonInspector as JsonPulseInspector,
  type JsonInspectorProps,
} from 'json-pulse';
import 'json-pulse/styles.css';
import { cn } from '@/lib/utils';

export function JsonInspector({ className, ...props }: JsonInspectorProps) {
  return (
    <JsonPulseInspector
      className={cn(
        'rounded-lg border border-border bg-background text-foreground shadow-xs',
        className,
      )}
      {...props}
    />
  );
}
```

**Install command users run once listed:**
```bash
npx shadcn@latest add @json-pulse/json-inspector
# or direct URL before directory merge:
npx shadcn@latest add <SITE_URL>/r/json-inspector.json
```
