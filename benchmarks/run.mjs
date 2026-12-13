#!/usr/bin/env node
/**
 * Reproducible benchmark suite for `json-pulse` vs real npm competitors:
 *   1. Streaming LLM JSON parsing: json-pulse/core vs jsonrepair + JSON.parse
 *   2. Large tree SSR rendering (10k & 100k nodes): json-pulse vs react-json-view-lite vs @uiw/react-json-view
 *   3. Minified + gzipped bundle size & runtime dependencies
 *   4. Honest trade-offs (one-shot 1.5 MB static JSON vs native JSON.parse, tiny 50-node tree SSR)
 *
 * Run:
 *   pnpm --filter json-pulse build
 *   cd benchmarks && npm install && npm run bench
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import os from 'node:os';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const JP_DIST_INDEX = resolve(REPO_ROOT, 'packages/json-pulse/dist/index.mjs');
const JP_DIST_CORE = resolve(REPO_ROOT, 'packages/json-pulse/dist/core/index.mjs');
const JP_DIST_CSS = resolve(REPO_ROOT, 'packages/json-pulse/dist/styles.css');
const JP_PKG_JSON = resolve(REPO_ROOT, 'packages/json-pulse/package.json');

// Ensure `../packages/json-pulse/dist/index.mjs` resolves React from `benchmarks/node_modules`
// instead of the workspace root `node_modules` (prevents duplicate React instances).
const localRequire = createRequire(import.meta.url);
const pinnedReact = new Map([
  ['react', pathToFileURL(localRequire.resolve('react')).href],
  ['react/jsx-runtime', pathToFileURL(localRequire.resolve('react/jsx-runtime')).href],
  ['react/jsx-dev-runtime', pathToFileURL(localRequire.resolve('react/jsx-dev-runtime')).href],
  ['react-dom', pathToFileURL(localRequire.resolve('react-dom')).href],
  ['react-dom/server', pathToFileURL(localRequire.resolve('react-dom/server')).href],
]);

if (typeof registerHooks === 'function') {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      const target = pinnedReact.get(specifier);
      if (target) {
        return { url: target, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
}

// ---------------------------------------------------------------------------
// Deterministic Payload Generators
// ---------------------------------------------------------------------------

/**
 * Generates a realistic LLM agent / MCP tool-call trace JSON payload targeting
 * approximately `targetBytes` serialized length.
 */
function generateStreamingLlmPayload(targetBytes) {
  const steps = [];
  let i = 0;
  while (true) {
    steps.push({
      step: i + 1,
      id: `call_${String(i).padStart(4, '0')}`,
      type: i % 2 === 0 ? 'tool_call' : 'tool_result',
      tool: i % 3 === 0 ? 'search_codebase' : i % 3 === 1 ? 'query_metrics' : 'fetch_docs',
      ok: i % 11 !== 0,
      latencyMs: Number((18.4 + ((i * 7.3) % 140)).toFixed(2)),
      timestamp: `2026-12-12T19:${String(i % 60).padStart(2, '0')}:00.000Z`,
      arguments: {
        query: `streaming parser "escape" \\ chunk #${i}\nline two with unicode 🚀`,
        limit: 5 + (i % 10),
        includeSnippets: i % 2 === 0,
        filters: ['react-19', 'streaming', 'devtools'],
      },
      summary: {
        matched: 3 + (i % 20),
        score: Number((0.75 + ((i % 25) * 0.01)).toFixed(3)),
        accent: i % 2 === 0 ? '#7c3aed' : '#0ea5e9',
        url: `https://docs.example.dev/traces/call_${i}?view=full`,
        error: i % 11 === 0 ? 'upstream timeout after 5000ms' : null,
      },
    });
    const candidate = {
      id: 'chatcmpl_bench_stream',
      model: 'claude-sonnet-4',
      status: 'completed',
      usage: { prompt_tokens: 4120, completion_tokens: steps.length * 95 },
      steps,
    };
    const serialized = JSON.stringify(candidate);
    if (serialized.length >= targetBytes) {
      return serialized;
    }
    i++;
  }
}

/**
 * Generates a tree with an exact node count (`10 + itemCount * 9` nodes):
 * - root object (1)
 * - sessionId, total, status, ok, model, timestamp, region, version (8 leaves)
 * - items array (1)
 * - each item: object(1) + id(1) + type(1) + tokens(1) + ok(1) + meta(1) + latencyMs(1) + region(1) + tag(1) = 9 nodes
 *
 * Examples:
 * - itemCount = 1,110  -> 10,000 exact nodes
 * - itemCount = 11,110 -> 100,000 exact nodes
 * - itemCount = 12,000 -> 108,010 nodes (~1.5 MB JSON)
 */
function generateExactTreePayload(itemCount) {
  const items = new Array(itemCount);
  for (let i = 0; i < itemCount; i++) {
    items[i] = {
      id: `evt_${i}`,
      type: i % 3 === 0 ? 'tool_call' : 'message',
      tokens: 120 + (i % 500),
      ok: i % 17 !== 0,
      meta: {
        latencyMs: Number((14.5 + (i % 90)).toFixed(1)),
        region: i % 2 === 0 ? 'eu-central-1' : 'us-east-1',
        tag: i === itemCount - 5 ? 'needle_target_999' : 'standard',
      },
    };
  }
  return {
    sessionId: 'sess_bench_tree',
    total: itemCount,
    status: 'complete',
    ok: true,
    model: 'claude-sonnet-4',
    timestamp: '2026-12-12T19:00:00Z',
    region: 'eu-central-1',
    version: '0.1.0',
    items,
  };
}

function generateSmallPayload() {
  // 50 nodes exact: root(1) + 4 scalars + 5 items * 9 = 50 nodes
  return {
    id: 'req_01',
    ok: true,
    latencyMs: 24.5,
    region: 'eu-central-1',
    items: Array.from({ length: 5 }, (_, i) => ({
      id: `evt_${i}`,
      type: i % 2 === 0 ? 'tool_call' : 'message',
      tokens: 120 + i * 15,
      ok: true,
      meta: {
        latencyMs: 12.5 + i,
        region: 'eu-central-1',
        tag: 'standard',
      },
    })),
  };
}

function splitIntoChunks(str, numChunks) {
  const chunks = [];
  const baseSize = Math.floor(str.length / numChunks);
  const remainder = str.length % numChunks;
  let offset = 0;
  for (let i = 0; i < numChunks; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    chunks.push(str.slice(offset, offset + size));
    offset += size;
  }
  return chunks;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function mean(values) {
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function countDomElements(html) {
  // In React `renderToString` output, literal `<` in text nodes is escaped as `&lt;`,
  // so every `<tagName` opening tag corresponds to a real rendered DOM element.
  const matches = html.match(/<[a-zA-Z][a-zA-Z0-9-]*(?=[\s/>])/g);
  return matches ? matches.length : 0;
}

// ---------------------------------------------------------------------------
// Isolated SSR Worker Mode (spawned per library/scenario for clean heap & timeout guard)
// ---------------------------------------------------------------------------

async function runSsrWorker(lib, mode, itemCount, forcedIterations) {
  const React = (await import('react')).default;
  const { renderToString } = await import('react-dom/server');
  const { fromValue } = await import(pathToFileURL(JP_DIST_CORE).href);

  const payload =
    itemCount === 'small'
      ? generateSmallPayload()
      : itemCount === 'hugeJson'
        ? JSON.parse(readFileSync(resolve(__dirname, 'fixtures/hugeJson.json'), 'utf8'))
        : generateExactTreePayload(Number(itemCount));
  const totalNodes = fromValue(payload).size;

  let renderFn;
  if (lib === 'json-pulse') {
    const { JsonInspector } = await import(pathToFileURL(JP_DIST_INDEX).href);
    const expandDepth = mode === 'expanded' ? Infinity : 2;
    renderFn = () =>
      renderToString(
        React.createElement(JsonInspector, {
          value: payload,
          expandDepth,
          virtualized: true,
          height: 420,
        }),
      );
  } else if (lib === 'react-json-view-lite') {
    const { JsonView, allExpanded } = await import('react-json-view-lite');
    const shouldExpandNode = mode === 'expanded' ? allExpanded : (level) => level < 2;
    renderFn = () =>
      renderToString(
        React.createElement(JsonView, {
          data: payload,
          shouldExpandNode,
        }),
      );
  } else if (lib === '@uiw/react-json-view') {
    const UiwJsonView = (await import('@uiw/react-json-view')).default;
    const collapsed = mode === 'expanded' ? false : 2;
    renderFn = () =>
      renderToString(
        React.createElement(UiwJsonView, {
          value: payload,
          collapsed,
        }),
      );
  } else {
    throw new Error(`Unknown library: ${lib}`);
  }

  // Warmup (also measures whether single run is slow so we adjust iteration count)
  const w0 = performance.now();
  const warmupHtml = renderFn();
  const warmupMs = performance.now() - w0;

  const iterations = forcedIterations
    ? Number(forcedIterations)
    : warmupMs > 2500
      ? 1
      : warmupMs > 400
        ? 3
        : 5;
  const times = [];
  let html = warmupHtml;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    html = renderFn();
    times.push(performance.now() - t0);
  }

  const domNodes = countDomElements(html);
  const htmlBytes = Buffer.byteLength(html, 'utf8');
  const result = {
    status: 'ok',
    lib,
    mode,
    totalNodes,
    iterations,
    minMs: Math.min(...times),
    maxMs: Math.max(...times),
    meanMs: mean(times),
    medianMs: median(times),
    p90Ms: percentile(times, 90),
    domNodes,
    htmlBytes,
  };
  process.stdout.write(`__SSR_RESULT__${JSON.stringify(result)}\n`);
}

if (process.argv[2] === '--ssr-worker') {
  const [, , , lib, mode, itemCount, forcedIterations] = process.argv;
  await runSsrWorker(lib, mode, itemCount, forcedIterations);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Main Benchmark Runner
// ---------------------------------------------------------------------------

function runSsrIsolated(lib, mode, itemCount, timeoutMs = 20_000, forcedIterations = undefined) {
  try {
    const args = [
      '--max-old-space-size=4096',
      fileURLToPath(import.meta.url),
      '--ssr-worker',
      lib,
      mode,
      String(itemCount),
    ];
    if (forcedIterations !== undefined) {
      args.push(String(forcedIterations));
    }
    const stdout = execFileSync(
      process.execPath,
      args,
      {
        cwd: __dirname,
        env: { ...process.env, NODE_ENV: 'production' },
        timeout: timeoutMs,
        maxBuffer: 16 * 1024 * 1024,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const marker = '__SSR_RESULT__';
    const line = stdout.split('\n').find((l) => l.startsWith(marker));
    if (!line) {
      return { status: 'error', lib, mode, error: 'No worker result emitted' };
    }
    return JSON.parse(line.slice(marker.length));
  } catch (err) {
    if (err.killed && err.signal === 'SIGTERM') {
      return { status: 'timeout', lib, mode, timeoutMs };
    }
    const stderr = String(err.stderr || err.message || '');
    if (stderr.includes('heap out of memory') || stderr.includes('Allocation failed')) {
      return { status: 'oom', lib, mode };
    }
    return { status: 'error', lib, mode, error: stderr.slice(0, 300) };
  }
}

async function benchmarkStreaming() {
  const { StreamingJsonParser, computeDiff, toValue } = await import(pathToFileURL(JP_DIST_CORE).href);
  const { jsonrepair } = await import('jsonrepair');

  const scenarios = [
    { label: '50 KB / 250 chunks', targetBytes: 50 * 1024, numChunks: 250, runs: 5 },
    { label: '200 KB / 500 chunks', targetBytes: 200 * 1024, numChunks: 500, runs: 3 },
  ];

  const results = [];

  for (const sc of scenarios) {
    const json = generateStreamingLlmPayload(sc.targetBytes);
    const chunks = splitIntoChunks(json, sc.numChunks);
    const expectedStr = JSON.stringify(JSON.parse(json));

    const runJpAppend = () => {
      const parser = new StreamingJsonParser();
      const chunkTimes = new Array(chunks.length);
      let lastRes = null;
      const tStart = performance.now();
      for (let i = 0; i < chunks.length; i++) {
        const c0 = performance.now();
        lastRes = parser.append(chunks[i]);
        chunkTimes[i] = performance.now() - c0;
      }
      const totalMs = performance.now() - tStart;
      return { totalMs, chunkTimes, finalValue: toValue(lastRes.root), errors: 0 };
    };

    const runJpAppendWithDiff = () => {
      const parser = new StreamingJsonParser();
      const chunkTimes = new Array(chunks.length);
      let prevRoot = parser.getResult().root;
      let lastRes = null;
      const tStart = performance.now();
      for (let i = 0; i < chunks.length; i++) {
        const c0 = performance.now();
        lastRes = parser.append(chunks[i]);
        computeDiff(prevRoot, lastRes.root, i + 1);
        prevRoot = lastRes.root;
        chunkTimes[i] = performance.now() - c0;
      }
      const totalMs = performance.now() - tStart;
      return { totalMs, chunkTimes, finalValue: toValue(lastRes.root), errors: 0 };
    };

    const runJpUpdate = () => {
      const parser = new StreamingJsonParser();
      const chunkTimes = new Array(chunks.length);
      let acc = '';
      let lastRes = null;
      const tStart = performance.now();
      for (let i = 0; i < chunks.length; i++) {
        acc += chunks[i];
        const c0 = performance.now();
        lastRes = parser.update(acc);
        chunkTimes[i] = performance.now() - c0;
      }
      const totalMs = performance.now() - tStart;
      return { totalMs, chunkTimes, finalValue: toValue(lastRes.root), errors: 0 };
    };

    const runJsonrepair = () => {
      const chunkTimes = new Array(chunks.length);
      let acc = '';
      let parsed = null;
      let errors = 0;
      const sampleErrors = [];
      const tStart = performance.now();
      for (let i = 0; i < chunks.length; i++) {
        acc += chunks[i];
        const c0 = performance.now();
        try {
          parsed = JSON.parse(jsonrepair(acc));
        } catch (err) {
          errors++;
          if (sampleErrors.length < 3) {
            sampleErrors.push({
              chunkIndex: i,
              tail: acc.slice(-24),
              message: err instanceof Error ? err.message : String(err),
            });
          }
        }
        chunkTimes[i] = performance.now() - c0;
      }
      const totalMs = performance.now() - tStart;
      return { totalMs, chunkTimes, finalValue: parsed, errors, sampleErrors };
    };

    const measure = (name, fn, warmups = 3) => {
      // Warmup so V8 TurboFan tiers up hot loops equally for all candidates
      let warm = null;
      for (let w = 0; w < warmups; w++) {
        warm = fn();
      }
      if (JSON.stringify(warm.finalValue) !== expectedStr) {
        throw new Error(`Convergence mismatch for ${name} on ${sc.label}`);
      }
      const trials = [];
      for (let r = 0; r < sc.runs; r++) {
        trials.push(fn());
      }
      trials.sort((a, b) => a.totalMs - b.totalMs);
      const med = trials[Math.floor(trials.length / 2)];
      return {
        name,
        totalMs: med.totalMs,
        meanChunkMs: mean(med.chunkTimes),
        p95ChunkMs: percentile(med.chunkTimes, 95),
        maxChunkMs: Math.max(...med.chunkTimes),
        errors: med.errors,
        sampleErrors: med.sampleErrors || [],
      };
    };

    const jpAppend = measure('json-pulse/core (append)', runJpAppend, 3);
    const jpAppendDiff = measure('json-pulse/core (append + diff)', runJpAppendWithDiff, 3);
    const jpUpdate = measure('json-pulse/core (update)', runJpUpdate, 2);
    const jr = measure('jsonrepair + JSON.parse', runJsonrepair, 1);

    results.push({
      label: sc.label,
      bytes: json.length,
      chunks: chunks.length,
      runs: sc.runs,
      jpAppend,
      jpAppendDiff,
      jpUpdate,
      jsonrepair: jr,
      speedupAppend: jr.totalMs / jpAppend.totalMs,
      speedupAppendDiff: jr.totalMs / jpAppendDiff.totalMs,
      speedupUpdate: jr.totalMs / jpUpdate.totalMs,
    });
  }

  return results;
}

async function benchmarkBundleSizes() {
  const { rollup } = await import('rollup');
  const { default: nodeResolve } = await import('@rollup/plugin-node-resolve');
  const { default: commonjs } = await import('@rollup/plugin-commonjs');
  const { minify } = await import('terser');

  async function bundleAndMeasure(inputPath, externals) {
    const bundle = await rollup({
      input: inputPath,
      external: (id) =>
        externals.some((ext) => id === ext || id.startsWith(`${ext}/`)),
      plugins: [
        nodeResolve({ browser: true, extensions: ['.mjs', '.js', '.json'] }),
        commonjs(),
      ],
      onwarn() {
        // Silence benign circular/directive warnings during size measurement
      },
    });
    const { output } = await bundle.generate({ format: 'esm' });
    await bundle.close();
    const rawCode = output[0].code;
    const min = await minify(rawCode, {
      module: true,
      compress: { passes: 2 },
      mangle: true,
    });
    const minCode = min.code || rawCode;
    const minBuf = Buffer.from(minCode, 'utf8');
    const gzipBuf = gzipSync(minBuf, { level: 9 });
    return {
      rawBytes: Buffer.byteLength(rawCode, 'utf8'),
      minBytes: minBuf.length,
      gzipBytes: gzipBuf.length,
    };
  }

  function measureCss(filePath) {
    if (!filePath) return { rawBytes: 0, gzipBytes: 0 };
    const buf = readFileSync(filePath);
    return {
      rawBytes: buf.length,
      gzipBytes: gzipSync(buf, { level: 9 }).length,
    };
  }

  const reactExternals = ['react', 'react-dom'];

  const jpPkg = JSON.parse(readFileSync(JP_PKG_JSON, 'utf8'));
  const rjvlPkg = JSON.parse(readFileSync(resolve(__dirname, 'node_modules/react-json-view-lite/package.json'), 'utf8'));
  const uiwPkg = JSON.parse(readFileSync(resolve(__dirname, 'node_modules/@uiw/react-json-view/package.json'), 'utf8'));
  const jrPkg = JSON.parse(readFileSync(resolve(__dirname, 'node_modules/jsonrepair/package.json'), 'utf8'));

  const entries = [
    {
      name: 'json-pulse',
      version: jpPkg.version,
      entry: JP_DIST_INDEX,
      css: JP_DIST_CSS,
      externals: reactExternals,
      runtimeDeps: Object.keys(jpPkg.dependencies || {}),
      peerDeps: Object.keys(jpPkg.peerDependencies || {}),
    },
    {
      name: 'json-pulse/core',
      version: jpPkg.version,
      entry: JP_DIST_CORE,
      css: null,
      externals: [],
      runtimeDeps: [],
      peerDeps: [],
    },
    {
      name: 'react-json-view-lite',
      version: rjvlPkg.version,
      entry: resolve(__dirname, 'node_modules/react-json-view-lite/dist/index.modern.js'),
      css: resolve(__dirname, 'node_modules/react-json-view-lite/dist/index.css'),
      externals: reactExternals,
      runtimeDeps: Object.keys(rjvlPkg.dependencies || {}),
      peerDeps: Object.keys(rjvlPkg.peerDependencies || {}),
    },
    {
      name: '@uiw/react-json-view',
      version: uiwPkg.version,
      entry: resolve(__dirname, 'node_modules/@uiw/react-json-view/esm/index.js'),
      css: null,
      externals: reactExternals, // @babel/runtime IS bundled because it's a runtime helper imported by ESM
      runtimeDeps: Object.keys(uiwPkg.dependencies || {}),
      peerDeps: Object.keys(uiwPkg.peerDependencies || {}),
    },
    {
      name: 'jsonrepair',
      version: jrPkg.version,
      entry: resolve(__dirname, 'node_modules/jsonrepair/lib/esm/index.js'),
      css: null,
      externals: [],
      runtimeDeps: Object.keys(jrPkg.dependencies || {}),
      peerDeps: Object.keys(jrPkg.peerDependencies || {}),
    },
  ];

  const rows = [];
  for (const item of entries) {
    const js = await bundleAndMeasure(item.entry, item.externals);
    const css = measureCss(item.css);
    rows.push({
      name: item.name,
      version: item.version,
      jsMinBytes: js.minBytes,
      jsGzipBytes: js.gzipBytes,
      cssRawBytes: css.rawBytes,
      cssGzipBytes: css.gzipBytes,
      totalGzipBytes: js.gzipBytes + css.gzipBytes,
      runtimeDeps: item.runtimeDeps,
      peerDeps: item.peerDeps,
    });
  }

  return rows;
}

async function benchmarkTradeoffs() {
  const { parseStreamingJson, fromValue, searchTree, flattenTree, collectAllExpandablePaths } =
    await import(pathToFileURL(JP_DIST_CORE).href);
  const { jsonrepair } = await import('jsonrepair');

  // 1.5 MB static JSON (~108,010 nodes)
  const payload = generateExactTreePayload(12_000);
  const jsonStr = JSON.stringify(payload);
  const totalNodes = fromValue(payload).size;

  const benchFn = (fn, warmup = 2, runs = 5) => {
    for (let i = 0; i < warmup; i++) fn();
    const times = [];
    for (let i = 0; i < runs; i++) {
      const t0 = performance.now();
      fn();
      times.push(performance.now() - t0);
    }
    return { medianMs: median(times), minMs: Math.min(...times), maxMs: Math.max(...times) };
  };

  const nativeParse = benchFn(() => JSON.parse(jsonStr));
  const nativePlusFromValue = benchFn(() => fromValue(JSON.parse(jsonStr)));
  const jpOneShot = benchFn(() => parseStreamingJson(jsonStr, { isStreaming: false }));
  const jrPlusNative = benchFn(() => JSON.parse(jsonrepair(jsonStr)));

  // Also measure core search & flatten on the 108k tree for reference
  const root = fromValue(payload);
  const allExpanded = collectAllExpandablePaths(root);
  const flatten108k = benchFn(() => flattenTree(root, allExpanded));
  const search108k = benchFn(() => searchTree(root, 'needle_target_999'));

  // Tiny 50-node static SSR comparison
  const smallSsr = [
    runSsrIsolated('json-pulse', 'expanded', 'small'),
    runSsrIsolated('react-json-view-lite', 'expanded', 'small'),
    runSsrIsolated('@uiw/react-json-view', 'expanded', 'small'),
  ];

  return {
    staticBytes: jsonStr.length,
    totalNodes,
    nativeParse,
    nativePlusFromValue,
    jpOneShot,
    jrPlusNative,
    flatten108k,
    search108k,
    smallSsr,
  };
}

// ---------------------------------------------------------------------------
// Execute All Benchmarks & Print Summary
// ---------------------------------------------------------------------------

const envInfo = {
  node: process.version,
  platform: `${os.platform()} ${os.arch()}`,
  cpu: os.cpus()[0]?.model || 'unknown',
  cores: os.cpus().length,
  ramGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
  nodeEnv: process.env.NODE_ENV || 'development',
  date: new Date().toISOString(),
};

console.log('====================================================================');
console.log(' json-pulse Competitive Benchmark Suite');
console.log('====================================================================');
console.log(`Node: ${envInfo.node} | OS: ${envInfo.platform} | NODE_ENV=${envInfo.nodeEnv}`);
console.log(`CPU:  ${envInfo.cpu} (${envInfo.cores} cores, ${envInfo.ramGb} GB RAM)`);
console.log('');

console.log('1. Running Streaming LLM JSON benchmarks...');
const streaming = await benchmarkStreaming();
for (const s of streaming) {
  console.log(`\n  [${s.label}] (${(s.bytes / 1024).toFixed(1)} KB, ${s.chunks} chunks, median of ${s.runs} runs)`);
  for (const row of [s.jpAppend, s.jpAppendDiff, s.jpUpdate, s.jsonrepair]) {
    console.log(
      `    ${row.name.padEnd(34)} total: ${row.totalMs.toFixed(2).padStart(8)} ms | mean: ${row.meanChunkMs.toFixed(3).padStart(7)} ms/ch | p95: ${row.p95ChunkMs.toFixed(3).padStart(7)} ms/ch | errs: ${row.errors}`,
    );
    if (row.sampleErrors && row.sampleErrors.length > 0) {
      for (const se of row.sampleErrors) {
        console.log(`      -> chunk #${se.chunkIndex} error: ${se.message} (tail: ${JSON.stringify(se.tail)})`);
      }
    }
  }
  console.log(
    `    Speedup vs jsonrepair+JSON.parse:  append=${s.speedupAppend.toFixed(1)}x | append+diff=${s.speedupAppendDiff.toFixed(1)}x | update=${s.speedupUpdate.toFixed(1)}x`,
  );
}

console.log('\n2. Running Large Tree SSR benchmarks (isolated processes, 20s timeout)...');
const ssrMatrix = [
  { label: '10,000 nodes (fully expanded)', mode: 'expanded', itemCount: 1110 },
  { label: '10,000 nodes (depth = 2)', mode: 'depth2', itemCount: 1110 },
  { label: '100,000 nodes (fully expanded)', mode: 'expanded', itemCount: 11110 },
  { label: '100,000 nodes (depth = 2)', mode: 'depth2', itemCount: 11110 },
];
const libs = ['json-pulse', 'react-json-view-lite', '@uiw/react-json-view'];
const ssrResults = [];

for (const scenario of ssrMatrix) {
  console.log(`\n  [${scenario.label}]`);
  const entries = [];
  for (const lib of libs) {
    const res = runSsrIsolated(lib, scenario.mode, scenario.itemCount, 20_000);
    entries.push(res);
    if (res.status === 'ok') {
      console.log(
        `    ${lib.padEnd(24)} ${res.medianMs.toFixed(1).padStart(8)} ms | DOM elements: ${String(res.domNodes).padStart(9)} | HTML: ${(res.htmlBytes / 1024).toFixed(1).padStart(9)} KB`,
      );
    } else {
      console.log(`    ${lib.padEnd(24)} FAILED (${res.status.toUpperCase()}) ${res.error || ''}`);
    }
  }
  ssrResults.push({ ...scenario, entries });
}

console.log('\n2b. Running Third-Party Dataset benchmark (react-json-view-lite hugeJson.json, 301 KB, 50 runs)...');
const hugeJsonEntries = [];
for (const lib of libs) {
  const res = runSsrIsolated(lib, 'expanded', 'hugeJson', 60_000, 50);
  hugeJsonEntries.push(res);
  if (res.status === 'ok') {
    console.log(
      `    ${lib.padEnd(24)} min: ${res.minMs.toFixed(1).padStart(6)} ms | max: ${res.maxMs.toFixed(1).padStart(6)} ms | avg: ${res.meanMs.toFixed(1).padStart(6)} ms | med: ${res.medianMs.toFixed(1).padStart(6)} ms | p90: ${res.p90Ms.toFixed(1).padStart(6)} ms | DOM: ${String(res.domNodes).padStart(7)} | HTML: ${(res.htmlBytes / 1024).toFixed(1).padStart(7)} KB`,
    );
  } else {
    console.log(`    ${lib.padEnd(24)} FAILED (${res.status.toUpperCase()}) ${res.error || ''}`);
  }
}

console.log('\n3. Measuring Minified + Gzipped Bundle Sizes (Rollup + Terser, level 9 gzip)...');
const bundles = await benchmarkBundleSizes();
for (const b of bundles) {
  console.log(
    `  ${`${b.name}@${b.version}`.padEnd(32)} JS min: ${(b.jsMinBytes / 1024).toFixed(2).padStart(6)} KB | JS gz: ${(b.jsGzipBytes / 1024).toFixed(2).padStart(6)} KB | CSS gz: ${(b.cssGzipBytes / 1024).toFixed(2).padStart(5)} KB | Total gz: ${(b.totalGzipBytes / 1024).toFixed(2).padStart(6)} KB | deps: ${b.runtimeDeps.length} | peers: [${b.peerDeps.join(', ')}]`,
  );
}

console.log('\n4. Running Honest Trade-offs benchmarks...');
const tradeoffs = await benchmarkTradeoffs();
console.log(
  `  Static 1.5 MB JSON (${(tradeoffs.staticBytes / (1024 * 1024)).toFixed(2)} MB, ${tradeoffs.totalNodes.toLocaleString()} nodes):`,
);
console.log(`    Native JSON.parse (C++):           ${tradeoffs.nativeParse.medianMs.toFixed(2)} ms`);
console.log(`    JSON.parse + fromValue():          ${tradeoffs.nativePlusFromValue.medianMs.toFixed(2)} ms (${(tradeoffs.nativePlusFromValue.medianMs / tradeoffs.nativeParse.medianMs).toFixed(1)}x vs native)`);
console.log(`    json-pulse parseStreamingJson():   ${tradeoffs.jpOneShot.medianMs.toFixed(2)} ms (${(tradeoffs.jpOneShot.medianMs / tradeoffs.nativeParse.medianMs).toFixed(1)}x vs native)`);
console.log(`    jsonrepair + JSON.parse:           ${tradeoffs.jrPlusNative.medianMs.toFixed(2)} ms (${(tradeoffs.jrPlusNative.medianMs / tradeoffs.nativeParse.medianMs).toFixed(1)}x vs native)`);
console.log(`    json-pulse flattenTree (108k all): ${tradeoffs.flatten108k.medianMs.toFixed(2)} ms`);
console.log(`    json-pulse searchTree (108k):      ${tradeoffs.search108k.medianMs.toFixed(2)} ms`);
console.log('\n  Small 50-node static payload SSR:');
for (const r of tradeoffs.smallSsr) {
  if (r.status === 'ok') {
    console.log(
      `    ${r.lib.padEnd(24)} ${r.medianMs.toFixed(3).padStart(8)} ms | DOM elements: ${String(r.domNodes).padStart(5)} | HTML: ${(r.htmlBytes / 1024).toFixed(1).padStart(6)} KB`,
    );
  }
}

const fullReport = { env: envInfo, streaming, ssr: ssrResults, hugeJson: hugeJsonEntries, bundles, tradeoffs };
writeFileSync(resolve(__dirname, 'results.json'), JSON.stringify(fullReport, null, 2));
console.log('\nSaved raw JSON results to benchmarks/results.json');
