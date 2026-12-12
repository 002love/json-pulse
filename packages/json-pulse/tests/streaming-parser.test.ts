import { describe, expect, it } from 'vitest';
import {
  StreamingJsonParser,
  parseStreamingJson,
  toValue,
  type ArrayNode,
  type ObjectNode,
} from '../src/core/index.js';
import { isValidJsonNumber } from '../src/core/streaming-parser.js';

describe('StreamingJsonParser', () => {
  it('handles empty and whitespace-only inputs', () => {
    expect(parseStreamingJson('')).toMatchObject({
      root: null,
      status: 'empty',
      totalNodes: 0,
      activePath: null,
    });
    expect(parseStreamingJson('   \n\t  ')).toMatchObject({
      root: null,
      status: 'empty',
      totalNodes: 0,
    });
  });

  it('tracks partial object keys without path jitter until quote closes', () => {
    const parser = new StreamingJsonParser();

    let res = parser.update('{"to');
    expect(res.status).toBe('streaming');
    expect(res.root?.kind).toBe('object');
    expect((res.root as ObjectNode).entries).toHaveLength(0);
    expect((res.root as ObjectNode).pendingKey).toBe('to');
    expect(res.activePath).toBe('$.__jp_pending_key__');

    res = parser.update('{"tool_name');
    expect((res.root as ObjectNode).entries).toHaveLength(0);
    expect((res.root as ObjectNode).pendingKey).toBe('tool_name');

    // Once closing quote arrives, key becomes stable entry with pending value
    res = parser.update('{"tool_name": ');
    const obj = res.root as ObjectNode;
    expect(obj.pendingKey).toBeUndefined();
    expect(obj.entries).toHaveLength(1);
    expect(obj.entries[0]?.key).toBe('tool_name');
    expect(obj.entries[0]?.node.kind).toBe('pending');
    expect(obj.entries[0]?.node.path).toBe('$.tool_name');
    expect(res.activePath).toBe('$.tool_name');

    // Value starts streaming at the exact same path
    res = parser.update('{"tool_name": "web_sea');
    const streamingEntry = (res.root as ObjectNode).entries[0]!;
    expect(streamingEntry.node.kind).toBe('string');
    expect(streamingEntry.node.path).toBe('$.tool_name');
    expect(streamingEntry.node.status).toBe('streaming');
    expect(toValue(res.root)).toEqual({ tool_name: 'web_sea' });

    // Completes cleanly
    res = parser.update('{"tool_name": "web_search"}');
    expect(res.status).toBe('complete');
    expect(res.activePath).toBeNull();
    expect(toValue(res.root)).toEqual({ tool_name: 'web_search' });
  });

  it('handles partial escape sequences and unicode surrogate pairs', () => {
    const parser = new StreamingJsonParser();

    // Trailing backslash should not leak literal backslash
    let res = parser.update('{"msg": "line1\\');
    expect(toValue(res.root)).toEqual({ msg: 'line1' });

    res = parser.update('{"msg": "line1\\nline2 \\u00');
    expect(toValue(res.root)).toEqual({ msg: 'line1\nline2 ' });

    res = parser.update('{"msg": "line1\\nline2 \\u0041 \\uD83D\\uDE80"}');
    expect(res.status).toBe('complete');
    expect(toValue(res.root)).toEqual({ msg: 'line1\nline2 A 🚀' });
  });

  it('handles incomplete numbers safely without emitting NaN', () => {
    const parser = new StreamingJsonParser();

    // Bare minus stays pending
    let res = parser.update('{"n": -');
    expect((res.root as ObjectNode).entries[0]?.node.kind).toBe('pending');

    // Trailing decimal dot parses cleanly as number
    res = parser.update('{"n": -12.');
    expect((res.root as ObjectNode).entries[0]?.node).toMatchObject({
      kind: 'number',
      value: -12,
      raw: '-12.',
      status: 'streaming',
    });

    // Incomplete exponent parses numeric prefix cleanly
    res = parser.update('{"n": -12.5e+');
    expect((res.root as ObjectNode).entries[0]?.node).toMatchObject({
      kind: 'number',
      value: -12.5,
      raw: '-12.5e+',
      status: 'streaming',
    });

    res = parser.update('{"n": -12.5e+2}');
    expect(res.status).toBe('complete');
    expect(toValue(res.root)).toEqual({ n: -1250 });
  });

  it('handles partial literals (true, false, null)', () => {
    expect(toValue(parseStreamingJson('{"a": t').root)).toEqual({ a: true });
    expect(toValue(parseStreamingJson('{"a": tr').root)).toEqual({ a: true });
    expect(toValue(parseStreamingJson('{"a": tru').root)).toEqual({ a: true });
    expect(toValue(parseStreamingJson('{"a": f').root)).toEqual({ a: false });
    expect(toValue(parseStreamingJson('{"a": fals').root)).toEqual({ a: false });
    expect(toValue(parseStreamingJson('{"a": n').root)).toEqual({ a: null });
    expect(toValue(parseStreamingJson('{"a": nul').root)).toEqual({ a: null });
  });

  it('strips streamed markdown ```json code fences from LLM outputs', () => {
    const parser = new StreamingJsonParser();
    const full = '```json\n{"tool": "calc", "args": {"expr": "2+2"}}\n```';

    let last = parser.getResult();
    for (let i = 1; i <= full.length; i++) {
      last = parser.update(full.slice(0, i));
    }
    expect(last.status).toBe('complete');
    expect(toValue(last.root)).toEqual({ tool: 'calc', args: { expr: '2+2' } });
  });

  it('recovers gracefully from trailing commas and duplicate keys', () => {
    const trailing = parseStreamingJson('{"a": [1, 2,], "b": 3,}');
    expect(trailing.status).toBe('repaired');
    expect(toValue(trailing.root)).toEqual({ a: [1, 2], b: 3 });

    const dup = parseStreamingJson('{"a": 1, "b": 2, "a": 99}');
    expect(dup.status).toBe('complete');
    const obj = dup.root as ObjectNode;
    expect(obj.entries).toHaveLength(2);
    expect(toValue(dup.root)).toEqual({ a: 99, b: 2 });
  });

  it('preserves referential equality for completed sibling subtrees during streaming', () => {
    const parser = new StreamingJsonParser();

    const snap1 = parser.update(
      '{"completed": {"nested": [1, 2, 3]}, "streaming": "hel',
    );
    const snap2 = parser.update(
      '{"completed": {"nested": [1, 2, 3]}, "streaming": "hello world"}',
    );

    const obj1 = snap1.root as ObjectNode;
    const obj2 = snap2.root as ObjectNode;

    // Immutable snapshots: root objects are distinct, but completed sibling subtree is identical!
    expect(obj1).not.toBe(obj2);
    expect(obj1.entries[0]?.node).toBe(obj2.entries[0]?.node);
    expect(obj1.entries[1]?.node).not.toBe(obj2.entries[1]?.node);
    expect(toValue(obj1)).toEqual({
      completed: { nested: [1, 2, 3] },
      streaming: 'hel',
    });
    expect(toValue(obj2)).toEqual({
      completed: { nested: [1, 2, 3] },
      streaming: 'hello world',
    });
  });

  it('resets automatically when update() receives a non-prefix string', () => {
    const parser = new StreamingJsonParser();
    const s1 = parser.update('{"first": [1, 2]}');
    expect(toValue(s1.root)).toEqual({ first: [1, 2] });

    const s2 = parser.update('{"second": true}');
    expect(s2.status).toBe('complete');
    expect(toValue(s2.root)).toEqual({ second: true });
  });

  it('finalizes standalone top-level numbers on finish()', () => {
    const parser = new StreamingJsonParser();
    const mid = parser.append('42');
    expect(mid.status).toBe('streaming');
    expect(toValue(mid.root)).toBe(42);

    const done = parser.finish();
    expect(done.status).toBe('complete');
    expect(toValue(done.root)).toBe(42);

    const stateless = parseStreamingJson('3.14', { isStreaming: false });
    expect(stateless.status).toBe('complete');
    expect(toValue(stateless.root)).toBe(3.14);
  });

  it('handles empty string keys and special characters in JSONPath', () => {
    const res = parseStreamingJson('{"": 1, "content-type": "application/json", "a.b": [true]}');
    const obj = res.root as ObjectNode;
    expect(obj.entries[0]?.node.path).toBe('$[""]');
    expect(obj.entries[1]?.node.path).toBe('$["content-type"]');
    expect(obj.entries[2]?.node.path).toBe('$["a.b"]');
    expect((obj.entries[2]?.node as ArrayNode).items[0]?.path).toBe('$["a.b"][0]');
  });

  it('validates RFC 8259 numbers strictly via charCode validator and repairs invalid numbers', () => {
    const validCases: Array<[string, number]> = [
      ['0', 0],
      ['-0', -0],
      ['42', 42],
      ['-99', -99],
      ['0.5', 0.5],
      ['-0.125', -0.125],
      ['1e+5', 1e5],
      ['1E-5', 1e-5],
      ['1.2e-3', 1.2e-3],
      ['1e0', 1],
      ['1e00', 1],
    ];

    for (const [raw, expected] of validCases) {
      expect(isValidJsonNumber(raw)).toBe(true);

      // Delimited inside array (fast path)
      const delimited = parseStreamingJson(`[${raw}]`);
      expect(delimited.status).toBe('complete');
      expect(toValue(delimited.root)).toEqual([expected]);

      // Chunk-split across boundary (consumeNumberToken path)
      const chunked = new StreamingJsonParser();
      chunked.append(`[${raw.slice(0, 1)}`);
      const chunkRes = chunked.append(`${raw.slice(1)}]`);
      expect(chunkRes.status).toBe('complete');
      expect(toValue(chunkRes.root)).toEqual([expected]);

      // Top-level finalized via finish()
      const finalized = parseStreamingJson(raw, { isStreaming: false });
      expect(finalized.status).toBe('complete');
      expect(toValue(finalized.root)).toBe(expected);
    }

    const invalidCases = ['01', '-01', '00', '1.', '1..2', '1.2.3', '1e', '1e+', '1e-', '1e+5e2', '-'];
    for (const raw of invalidCases) {
      expect(isValidJsonNumber(raw)).toBe(false);

      // Delimited inside array -> repaired without crashing
      const delimited = parseStreamingJson(`[${raw}]`);
      expect(delimited.status).toBe('repaired');

      // Standalone finalized via finish() -> repaired without crashing
      const finalized = parseStreamingJson(raw, { isStreaming: false });
      expect(finalized.status).toBe('repaired');
    }

    // Specific value checks for common repaired numbers
    expect(toValue(parseStreamingJson('{"a": 01}').root)).toEqual({ a: 1 });
    expect(toValue(parseStreamingJson('{"a": 1..2}').root)).toEqual({ a: 1 });
  });
});
