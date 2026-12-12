import { describe, expect, it } from 'vitest';
import {
  StreamingJsonParser,
  classifyStringValue,
  collectAllExpandablePaths,
  computeDiff,
  createInitialExpandedPaths,
  flattenTree,
  formatInlinePreview,
  fromValue,
  parseStreamingJson,
  searchTree,
  toValue,
} from '../src/core/index.js';

describe('fromValue & toValue', () => {
  it('handles circular references, Date, Map, Set, bigint, NaN, and undefined safely', () => {
    const cyclic: Record<string, unknown> = {
      name: 'root',
      createdAt: new Date('2026-12-12T19:00:00.000Z'),
      tags: new Set(['a', 'b']),
      meta: new Map([['env', 'prod']]),
      big: 42n,
      badNum: Number.NaN,
      undef: undefined,
    };
    cyclic.self = cyclic;

    const root = fromValue(cyclic);
    expect(root.kind).toBe('object');
    expect(toValue(root)).toEqual({
      name: 'root',
      createdAt: '2026-12-12T19:00:00.000Z',
      tags: ['a', 'b'],
      meta: { env: 'prod' },
      big: '42n',
      badNum: 'NaN',
      self: '[Circular -> $]',
    });
  });
});

describe('flattenTree & expansion helpers', () => {
  it('projects tree according to expandDepth and generates collapsed previews', () => {
    const root = fromValue({
      id: 'usr_1',
      profile: {
        name: 'Alice',
        links: ['https://a.dev', 'https://b.dev'],
      },
      active: true,
    });

    const expanded = createInitialExpandedPaths(root, 1);
    expect(expanded.has('$')).toBe(true);
    expect(expanded.has('$.profile')).toBe(false);

    const flat = flattenTree(root, expanded);
    expect(flat.rows.map((r) => r.id)).toEqual(['$', '$.id', '$.profile', '$.active']);

    const profileRow = flat.rows[flat.indexByPath.get('$.profile')!]!;
    expect(profileRow.isExpandable).toBe(true);
    expect(profileRow.isExpanded).toBe(false);
    expect(profileRow.preview).toContain('name: "Alice"');
    expect(profileRow.preview).toContain('links: […2]');

    const allExpanded = collectAllExpandablePaths(root);
    const fullFlat = flattenTree(root, allExpanded);
    expect(fullFlat.rows.map((r) => r.id)).toEqual([
      '$',
      '$.id',
      '$.profile',
      '$.profile.name',
      '$.profile.links',
      '$.profile.links[0]',
      '$.profile.links[1]',
      '$.active',
    ]);
  });

  it('renders a synthetic pendingKey row while an object key is streaming', () => {
    const parsed = parseStreamingJson('{"id": 1, "stre');
    const expanded = createInitialExpandedPaths(parsed.root, 2);
    const flat = flattenTree(parsed.root, expanded);

    const lastRow = flat.rows[flat.rows.length - 1]!;
    expect(lastRow.isPendingKey).toBe(true);
    expect(lastRow.pendingKeyText).toBe('stre');
    expect(lastRow.depth).toBe(1);
  });

  it('supports alphabetical key sorting via sortKeys while preserving array order', () => {
    const root = fromValue({
      zebra: 1,
      alpha: { d: 4, b: 2, c: 3 },
      items: ['second', 'first'],
      middle: true,
    });
    const expanded = collectAllExpandablePaths(root);

    const unsorted = flattenTree(root, expanded);
    expect(unsorted.rows.map((r) => r.id)).toEqual([
      '$',
      '$.zebra',
      '$.alpha',
      '$.alpha.d',
      '$.alpha.b',
      '$.alpha.c',
      '$.items',
      '$.items[0]',
      '$.items[1]',
      '$.middle',
    ]);

    const sorted = flattenTree(root, expanded, { sortKeys: true });
    expect(sorted.rows.map((r) => r.id)).toEqual([
      '$',
      '$.alpha',
      '$.alpha.b',
      '$.alpha.c',
      '$.alpha.d',
      '$.items',
      '$.items[0]',
      '$.items[1]',
      '$.middle',
      '$.zebra',
    ]);
  });
});

describe('styles.css shadcn / Tailwind v3 safety', () => {
  it('uses autonomous theme defaults without raw var(--background) substitution', async () => {
    const fsMod = (await import('node:' + 'fs')) as {
      readFileSync: (url: URL, encoding: string) => string;
    };
    const css = fsMod.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/var\(--(?:background|foreground|muted|muted-foreground|accent|border)\b/);
    expect(css).toContain('--jp-bg: #ffffff;');
    expect(css).toContain('--jp-bg: #09090b;');
    expect(css).toContain('--jp-guide:');
  });
});

describe('computeDiff', () => {
  it('detects added keys and mutated completed values while skipping unchanged branches', () => {
    const prev = fromValue({
      unchanged: { deep: [1, 2, 3] },
      count: 1,
      status: 'pending',
      items: ['a'],
    });
    const next = fromValue({
      unchanged: { deep: [1, 2, 3] },
      count: 2,
      status: 'pending',
      items: ['a', 'b'],
      added: { nested: true },
    });

    const diff = computeDiff(prev, next, 7);
    expect(diff.get('$.count')).toEqual({ kind: 'updated', generation: 7 });
    expect(diff.get('$.items[1]')).toEqual({ kind: 'added', generation: 7 });
    expect(diff.get('$.added')).toEqual({ kind: 'added', generation: 7 });
    expect(diff.get('$.added.nested')).toEqual({ kind: 'added', generation: 7 });
    expect(diff.has('$.status')).toBe(false);
    expect(diff.has('$.unchanged')).toBe(false);
    expect(diff.has('$.items[0]')).toBe(false);
  });

  it('suppresses amber mutation flashes for streaming string appends while flashing newly added keys', () => {
    const parser = new StreamingJsonParser();
    const s1 = parser.update('{"a": "hel');
    const s2 = parser.update('{"a": "hello world", "b": 42');

    const diff = computeDiff(s1.root, s2.root, 1);
    // "a" was already streaming -> no noisy 'updated' mutation flash on token append
    expect(diff.has('$.a')).toBe(false);
    // "b" newly appeared -> 'added' flash!
    expect(diff.get('$.b')).toEqual({ kind: 'added', generation: 1 });
  });
});

describe('searchTree', () => {
  it('finds matches inside collapsed branches and returns ancestor paths for auto-expansion', () => {
    const root = fromValue({
      steps: [
        { tool: 'read_file', path: '/app/index.ts' },
        { tool: 'search_web', query: 'React 19 streaming JSON' },
      ],
    });

    const result = searchTree(root, 'react 19');
    expect(result.matches).toHaveLength(1);
    const match = result.matches[0]!;
    expect(match.path).toBe('$.steps[1].query');
    expect(match.ancestorPaths).toEqual(['$', '$.steps', '$.steps[1]']);
    expect(match.valueRanges).toEqual([{ start: 0, end: 8 }]);

    // Filtering flattenTree with matchedBranchPaths shows only the matching branch!
    const expanded = new Set(match.ancestorPaths);
    const filtered = flattenTree(root, expanded, {
      filterPaths: result.matchedBranchPaths,
    });
    expect(filtered.rows.map((r) => r.id)).toEqual([
      '$',
      '$.steps',
      '$.steps[1]',
      '$.steps[1].query',
    ]);
  });

  it('matches both keys and values and supports multiple ranges per string', () => {
    const root = fromValue({ token: 'tok_1_tok_2' });
    const res = searchTree(root, 'tok');
    expect(res.matches).toHaveLength(1);
    expect(res.matches[0]?.keyRanges).toEqual([{ start: 0, end: 3 }]);
    expect(res.matches[0]?.valueRanges).toEqual([
      { start: 0, end: 3 },
      { start: 6, end: 9 },
    ]);
  });
});

describe('classifyStringValue & formatInlinePreview', () => {
  it('classifies URLs, colors, ISO dates, and plain strings accurately', () => {
    expect(classifyStringValue('https://jsonpulse.dev/docs')).toEqual({ kind: 'url' });
    expect(classifyStringValue('#7c3aed')).toEqual({ kind: 'color' });
    expect(classifyStringValue('rgba(34, 197, 94, 0.25)')).toEqual({ kind: 'color' });
    expect(classifyStringValue('oklch(0.7 0.15 240)')).toEqual({ kind: 'color' });
    expect(classifyStringValue('2026-12-12T19:28:05Z')).toEqual({ kind: 'date' });
    expect(classifyStringValue('hello world')).toEqual({ kind: 'plain' });
    expect(classifyStringValue('#12345')).toEqual({ kind: 'plain' });
  });

  it('bounds inline preview cleanly for large objects and arrays', () => {
    const bigObj = fromValue({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 });
    expect(formatInlinePreview(bigObj)).toBe('{ a: 1, b: 2, c: 3, … +3 }');

    const bigArr = fromValue(['alpha', 'beta', 'gamma', 'delta', 'epsilon']);
    expect(formatInlinePreview(bigArr)).toBe('[ "alpha", "beta", "gamma", … +2 ]');
  });
});
