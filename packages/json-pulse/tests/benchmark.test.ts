import { describe, expect, it } from 'vitest';
import {
  StreamingJsonParser,
  collectAllExpandablePaths,
  computeDiff,
  createInitialExpandedPaths,
  flattenTree,
  fromValue,
  parseStreamingJson,
  searchTree,
} from '../src/core/index.js';

function generateLargePayload(itemCount: number) {
  const items = new Array(itemCount);
  for (let i = 0; i < itemCount; i++) {
    items[i] = {
      id: `evt_${i}`,
      type: i % 3 === 0 ? 'tool_call' : 'message',
      tokens: 120 + (i % 500),
      ok: i % 17 !== 0,
      meta: {
        latencyMs: 14.5 + (i % 90),
        region: i % 2 === 0 ? 'eu-central-1' : 'us-east-1',
        tag: i === itemCount - 5 ? 'needle_target_999' : 'standard',
      },
    };
  }
  return {
    sessionId: 'sess_bench_100k',
    total: itemCount,
    items,
  };
}

describe('100,000+ node performance benchmarks', () => {
  it('parses, flattens, searches, and diffs a 100,000+ node tree within interactive budgets', () => {
    // 12,000 items * 9 nodes/item + 4 root/container nodes = 108,004 total nodes
    const payload = generateLargePayload(12_000);
    const jsonString = JSON.stringify(payload);

    const t0 = performance.now();
    const parsed = parseStreamingJson(jsonString);
    const parseMs = performance.now() - t0;

    expect(parsed.status).toBe('complete');
    expect(parsed.totalNodes).toBeGreaterThanOrEqual(100_000);

    const t1 = performance.now();
    const fromValRoot = fromValue(payload);
    const fromValMs = performance.now() - t1;
    expect(fromValRoot.size).toBe(parsed.totalNodes);

    const t2 = performance.now();
    const shallowExpanded = createInitialExpandedPaths(parsed.root, 2);
    const shallowFlat = flattenTree(parsed.root, shallowExpanded);
    const shallowFlatMs = performance.now() - t2;
    expect(shallowFlat.rows.length).toBe(12_004);

    const t3 = performance.now();
    const allExpanded = collectAllExpandablePaths(parsed.root);
    const fullFlat = flattenTree(parsed.root, allExpanded);
    const fullFlatMs = performance.now() - t3;
    expect(fullFlat.rows.length).toBe(parsed.totalNodes);

    const t4 = performance.now();
    const searchRes = searchTree(parsed.root, 'needle_target_999');
    const searchMs = performance.now() - t4;
    expect(searchRes.matches).toHaveLength(1);
    expect(searchRes.matches[0]?.path).toBe('$.items[11995].meta.tag');

    // Incremental 50KB stream in 250 chunks
    const streamJson = JSON.stringify(generateLargePayload(250));
    const chunkSize = Math.ceil(streamJson.length / 250);
    const parser = new StreamingJsonParser();
    const t5 = performance.now();
    let prevRoot = parser.getResult().root;
    let totalDiffEntries = 0;
    for (let i = 0; i < streamJson.length; i += chunkSize) {
      const res = parser.append(streamJson.slice(i, i + chunkSize));
      const diff = computeDiff(prevRoot, res.root, i);
      totalDiffEntries += diff.size;
      prevRoot = res.root;
    }
    const streamMs = performance.now() - t5;
    expect(parser.getResult().status).toBe('complete');
    expect(totalDiffEntries).toBeGreaterThan(0);

    console.log(
      [
        `[BENCH ${parsed.totalNodes.toLocaleString()} nodes (${(jsonString.length / 1024).toFixed(0)} KB JSON)]`,
        `  parseStreamingJson:  ${parseMs.toFixed(1)} ms`,
        `  fromValue:           ${fromValMs.toFixed(1)} ms`,
        `  flatten (depth=2):   ${shallowFlatMs.toFixed(1)} ms (${shallowFlat.rows.length.toLocaleString()} visible rows)`,
        `  flatten (all 100k):  ${fullFlatMs.toFixed(1)} ms (${fullFlat.rows.length.toLocaleString()} visible rows)`,
        `  searchTree (100k):   ${searchMs.toFixed(1)} ms`,
        `  stream+diff (250 chunks, ${(streamJson.length / 1024).toFixed(0)} KB): ${streamMs.toFixed(1)} ms`,
      ].join('\n'),
    );

    // Generous CI safety assertions (typical runs are 5-10x faster)
    expect(parseMs).toBeLessThan(1500);
    expect(fullFlatMs).toBeLessThan(1000);
    expect(searchMs).toBeLessThan(500);
    expect(streamMs).toBeLessThan(500);
  });
});
