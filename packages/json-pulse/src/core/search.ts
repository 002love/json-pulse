import type { JsonNode, SearchMatch, SearchResult, TextRange } from './types.js';

export interface SearchOptions {
  caseSensitive?: boolean;
  matchKeys?: boolean;
  matchValues?: boolean;
  /** Cap total recorded matches to avoid huge allocations on degenerate 1-char queries. Default: 10000 */
  maxMatches?: number;
}

function findRanges(
  haystack: string,
  needle: string,
  caseSensitive: boolean,
): TextRange[] {
  if (needle.length === 0 || haystack.length < needle.length) {
    return [];
  }
  const target = caseSensitive ? haystack : haystack.toLowerCase();
  const ranges: TextRange[] = [];
  let idx = target.indexOf(needle);
  while (idx !== -1) {
    ranges.push({ start: idx, end: idx + needle.length });
    idx = target.indexOf(needle, idx + needle.length);
  }
  return ranges;
}

function getSearchableValueText(node: JsonNode): string | null {
  switch (node.kind) {
    case 'string':
      return node.value;
    case 'number':
      return node.raw;
    case 'boolean':
      return node.value ? 'true' : 'false';
    case 'null':
      return node.raw;
    case 'circular':
      return node.refPath;
    case 'object':
    case 'array':
    case 'pending':
      return null;
  }
}

/**
 * Full-tree search across keys and values (including collapsed branches).
 * Returns ordered matches, quick path lookup, ancestor paths for auto-expansion,
 * and `matchedBranchPaths` for optional match-only filtering.
 */
export function searchTree(
  root: JsonNode | null,
  query: string,
  options: SearchOptions = {},
): SearchResult {
  const matches: SearchMatch[] = [];
  const matchByPath = new Map<string, SearchMatch>();
  const matchedBranchPaths = new Set<string>();

  const trimmed = query;
  if (root === null || trimmed.length === 0) {
    return {
      query: trimmed,
      matches,
      matchByPath,
      matchedBranchPaths,
    };
  }

  const caseSensitive = options.caseSensitive ?? false;
  const matchKeys = options.matchKeys ?? true;
  const matchValues = options.matchValues ?? true;
  const maxMatches = options.maxMatches ?? 10_000;
  const needle = caseSensitive ? trimmed : trimmed.toLowerCase();

  interface StackFrame {
    node: JsonNode;
    keyText: string | null;
    depth: number;
  }

  // Maintain current ancestor path chain alongside iterative DFS
  const ancestorChain: string[] = [];
  const stack: StackFrame[] = [{ node: root, keyText: null, depth: 0 }];

  while (stack.length > 0 && matches.length < maxMatches) {
    const { node, keyText, depth } = stack.pop()!;
    ancestorChain.length = depth;

    const keyRanges =
      matchKeys && keyText !== null ? findRanges(keyText, needle, caseSensitive) : [];
    const valueText = matchValues ? getSearchableValueText(node) : null;
    const valueRanges =
      valueText !== null ? findRanges(valueText, needle, caseSensitive) : [];

    if (keyRanges.length > 0 || valueRanges.length > 0) {
      const ancestorsCopy = ancestorChain.slice();
      const match: SearchMatch = {
        path: node.path,
        ancestorPaths: ancestorsCopy,
        keyRanges,
        valueRanges,
      };
      matches.push(match);
      matchByPath.set(node.path, match);
      matchedBranchPaths.add(node.path);
      for (let i = 0; i < ancestorsCopy.length; i++) {
        matchedBranchPaths.add(ancestorsCopy[i]!);
      }
    }

    if (node.kind === 'object' && node.entries.length > 0) {
      ancestorChain[depth] = node.path;
      for (let i = node.entries.length - 1; i >= 0; i--) {
        const entry = node.entries[i]!;
        stack.push({
          node: entry.node,
          keyText: entry.key,
          depth: depth + 1,
        });
      }
    } else if (node.kind === 'array' && node.items.length > 0) {
      ancestorChain[depth] = node.path;
      for (let i = node.items.length - 1; i >= 0; i--) {
        stack.push({
          node: node.items[i]!,
          keyText: null,
          depth: depth + 1,
        });
      }
    }
  }

  return {
    query: trimmed,
    matches,
    matchByPath,
    matchedBranchPaths,
  };
}
