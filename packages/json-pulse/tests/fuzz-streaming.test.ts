import { describe, expect, it } from 'vitest';
import {
  StreamingJsonParser,
  parseStreamingJson,
  toValue,
  type JsonNode,
} from '../src/core/index.js';

function countNodesAndValidateTree(node: JsonNode | null): number {
  if (node === null) return 0;

  let actual = 1;
  if (node.kind === 'object') {
    const seenKeys = new Set<string>();
    const seenPaths = new Set<string>();
    for (const entry of node.entries) {
      expect(seenKeys.has(entry.key)).toBe(false);
      expect(seenPaths.has(entry.node.path)).toBe(false);
      seenKeys.add(entry.key);
      seenPaths.add(entry.node.path);
      actual += countNodesAndValidateTree(entry.node);
    }
  } else if (node.kind === 'array') {
    for (const item of node.items) {
      actual += countNodesAndValidateTree(item);
    }
  } else if (node.kind === 'number') {
    expect(Number.isFinite(node.value)).toBe(true);
  }

  expect(node.size).toBe(actual);
  return actual;
}

const CORPUS: Array<{ name: string; payload: unknown }> = [
  {
    name: 'LLM multi-step tool call with markdown, escapes, and emojis',
    payload: {
      id: 'chatcmpl_01J9X',
      model: 'claude-sonnet-4',
      usage: { prompt_tokens: 1420, completion_tokens: 389, cost_usd: 0.0124 },
      steps: [
        {
          type: 'tool_call',
          name: 'search_docs',
          arguments: {
            query: 'React 19 "use client" \\ streaming\nnewlines\tand unicode 🚀✨',
            filters: { version: '>=19.0.0', tags: ['rsc', 'streaming', 'devtools'] },
            limit: 5,
            include_snippets: true,
          },
        },
        {
          type: 'tool_result',
          ok: true,
          latency_ms: 42.75,
          data: [
            { title: 'Zero-dep virtualizer', url: 'https://example.com/docs?a=1&b=2', score: 0.985 },
            { title: 'Edge cases', error: null, emptyObj: {}, emptyArr: [] },
          ],
        },
      ],
    },
  },
  {
    name: 'Weird keys, empty strings, scientific numbers, booleans, nulls',
    payload: {
      '': 'empty-key',
      'a.b.c': [0, -0, -1, 1e10, -2.5e-4, 9007199254740991],
      'quote"and\\slash': {
        'tab\tkey': [true, false, null, '', '   '],
        '0': 'string-zero-key',
      },
      nested: [[[[[{ leaf: 'deep' }]]]]],
    },
  },
  {
    name: 'Top-level array of heterogeneous values',
    payload: [
      null,
      true,
      false,
      0,
      -42.125,
      'hello "world" \\ / \b \f \n \r \t',
      { a: [1, { b: 'c' }] },
      [],
      {},
    ],
  },
  {
    name: 'MCP inspector payload with ISO dates and hex colors',
    payload: {
      jsonrpc: '2.0',
      id: 7,
      result: {
        tools: [
          {
            name: 'query_metrics',
            inputSchema: {
              type: 'object',
              properties: {
                from: { type: 'string', default: '2026-12-12T19:00:00Z' },
                color: { type: 'string', default: '#7c3aed' },
              },
              required: ['from'],
            },
          },
        ],
      },
    },
  },
];

describe('Byte-by-byte streaming fuzzing', () => {
  for (const sample of CORPUS) {
    it(`converges cleanly at every single character offset: ${sample.name}`, () => {
      const json = JSON.stringify(sample.payload, null, 2);
      const expected = JSON.parse(json);

      // 1. Incremental char-by-char append
      const incParser = new StreamingJsonParser();
      for (let i = 0; i < json.length; i++) {
        const res = incParser.append(json[i]!);
        const counted = countNodesAndValidateTree(res.root);
        expect(res.totalNodes).toBe(counted);
        // Must never throw when materializing partial JS value
        expect(() => toValue(res.root)).not.toThrow();
      }

      const finalInc = incParser.getResult();
      expect(finalInc.status).toBe('complete');
      expect(finalInc.activePath).toBeNull();
      expect(toValue(finalInc.root)).toEqual(expected);

      // 2. Variable chunk-size streaming via update(prefix)
      const chunkParser = new StreamingJsonParser();
      let offset = 0;
      let step = 3;
      while (offset < json.length) {
        offset = Math.min(json.length, offset + step);
        step = ((step * 7) % 19) + 1;
        const res = chunkParser.update(json.slice(0, offset));
        expect(res.totalNodes).toBe(countNodesAndValidateTree(res.root));
      }
      const finalChunk = chunkParser.getResult();
      expect(finalChunk.status).toBe('complete');
      expect(toValue(finalChunk.root)).toEqual(expected);

      // 3. Spot-check stateless parseStreamingJson matches incremental parser identically
      for (const fraction of [0.1, 0.25, 0.5, 0.75, 0.95, 1]) {
        const idx = Math.max(1, Math.floor(json.length * fraction));
        const slice = json.slice(0, idx);
        const stateless = parseStreamingJson(slice);
        expect(stateless.totalNodes).toBe(countNodesAndValidateTree(stateless.root));
        if (idx === json.length) {
          expect(stateless.status).toBe('complete');
          expect(toValue(stateless.root)).toEqual(expected);
        }
      }
    });
  }

  it('never throws or hangs on adversarial malformed inputs', () => {
    const adversarial = [
      '{',
      '}',
      '[',
      ']',
      '"',
      '\\',
      '{"":',
      '{"a":}',
      '{"a":1,,}',
      '[,,,]',
      '{{{{{{{{{{',
      '[[[[[[[[[[',
      '{"a": 1..2, "b": 1e99999, "c": -}',
      '{"a": "\\uZZZZ\\u12"}',
      '[truX, falsY, nulZ]',
      '{"a" "b": 1 "c": 2}',
      '```json\n{"a": 1}\n```',
      '```',
      'random non-json text @#$%^&*()',
      '{"a": 1} trailing junk {{{',
    ];

    for (const bad of adversarial) {
      const parser = new StreamingJsonParser();
      for (let i = 0; i < bad.length; i++) {
        const res = parser.append(bad[i]!);
        expect(res.totalNodes).toBe(countNodesAndValidateTree(res.root));
        expect(() => toValue(res.root)).not.toThrow();
      }
      const finished = parser.finish();
      expect(finished.totalNodes).toBe(countNodesAndValidateTree(finished.root));
    }
  });
});
