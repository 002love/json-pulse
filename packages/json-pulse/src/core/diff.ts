import type { DiffEntry, DiffMap, JsonNode } from './types.js';

export interface ComputeDiffOptions {
  /**
   * When true (default), incremental streaming growth on an already-streaming leaf
   * (e.g. a string receiving more streamed tokens) does NOT emit an `'updated'` mutation flash.
   * Newly appearing keys still emit `'added'`, and completed values that mutate emit `'updated'`.
   */
  suppressStreamingTokenFlash?: boolean;
}

function primitivesEqual(a: JsonNode, b: JsonNode): boolean {
  if (a.kind !== b.kind) {
    return false;
  }
  switch (a.kind) {
    case 'string':
      return a.value === (b as typeof a).value;
    case 'number':
      return Object.is(a.value, (b as typeof a).value);
    case 'boolean':
      return a.value === (b as typeof a).value;
    case 'null':
      return true;
    case 'pending':
      return a.raw === (b as typeof a).raw;
    case 'circular':
      return a.refPath === (b as typeof a).refPath;
    case 'object':
    case 'array':
      return false;
  }
}

function markSubtreeAdded(
  node: JsonNode,
  generation: number,
  out: Map<string, DiffEntry>,
): void {
  const stack: JsonNode[] = [node];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    out.set(cur.path, { kind: 'added', generation });
    if (cur.kind === 'object') {
      for (let i = 0; i < cur.entries.length; i++) {
        stack.push(cur.entries[i]!.node);
      }
    } else if (cur.kind === 'array') {
      for (let i = 0; i < cur.items.length; i++) {
        stack.push(cur.items[i]!);
      }
    }
  }
}

/**
 * Compute structural path-level diff between `prevRoot` and `nextRoot`.
 * Skips referentially identical subtrees in O(1), making incremental streaming
 * and large-tree state updates blazing fast.
 */
export function computeDiff(
  prevRoot: JsonNode | null,
  nextRoot: JsonNode | null,
  generation: number,
  options: ComputeDiffOptions = {},
): DiffMap {
  const out = new Map<string, DiffEntry>();

  if (nextRoot === null || prevRoot === null || prevRoot === nextRoot) {
    return out;
  }

  const suppressStreamingTokenFlash = options.suppressStreamingTokenFlash ?? true;

  const stack: Array<{ prev: JsonNode; next: JsonNode }> = [
    { prev: prevRoot, next: nextRoot },
  ];

  while (stack.length > 0) {
    const { prev, next } = stack.pop()!;

    // O(1) structural-sharing shortcut
    if (prev === next) {
      continue;
    }

    // Pending placeholder materializing into a real value during streaming
    if (prev.kind === 'pending' && next.kind !== 'pending') {
      if (!suppressStreamingTokenFlash) {
        out.set(next.path, { kind: 'added', generation });
      }
      if (next.kind === 'object') {
        for (let i = 0; i < next.entries.length; i++) {
          markSubtreeAdded(next.entries[i]!.node, generation, out);
        }
      } else if (next.kind === 'array') {
        for (let i = 0; i < next.items.length; i++) {
          markSubtreeAdded(next.items[i]!, generation, out);
        }
      }
      continue;
    }

    // Kind changed completely (e.g. null -> object, string -> number)
    if (prev.kind !== next.kind) {
      out.set(next.path, { kind: 'updated', generation });
      if (next.kind === 'object') {
        for (let i = 0; i < next.entries.length; i++) {
          markSubtreeAdded(next.entries[i]!.node, generation, out);
        }
      } else if (next.kind === 'array') {
        for (let i = 0; i < next.items.length; i++) {
          markSubtreeAdded(next.items[i]!, generation, out);
        }
      }
      continue;
    }

    // Object vs Object
    if (prev.kind === 'object' && next.kind === 'object') {
      const prevMap = new Map<string, JsonNode>();
      for (let i = 0; i < prev.entries.length; i++) {
        const entry = prev.entries[i]!;
        prevMap.set(entry.key, entry.node);
      }

      for (let i = 0; i < next.entries.length; i++) {
        const nextEntry = next.entries[i]!;
        const prevChild = prevMap.get(nextEntry.key);
        if (prevChild === undefined) {
          markSubtreeAdded(nextEntry.node, generation, out);
        } else if (prevChild !== nextEntry.node) {
          stack.push({ prev: prevChild, next: nextEntry.node });
        }
      }
      continue;
    }

    // Array vs Array
    if (prev.kind === 'array' && next.kind === 'array') {
      const minLen = Math.min(prev.items.length, next.items.length);
      for (let i = 0; i < minLen; i++) {
        const prevItem = prev.items[i]!;
        const nextItem = next.items[i]!;
        if (prevItem !== nextItem) {
          stack.push({ prev: prevItem, next: nextItem });
        }
      }
      for (let i = minLen; i < next.items.length; i++) {
        markSubtreeAdded(next.items[i]!, generation, out);
      }
      continue;
    }

    // Primitives
    if (!primitivesEqual(prev, next)) {
      // Suppress amber mutation flash while a leaf is actively streaming characters/digits
      const isStreamingAppend =
        suppressStreamingTokenFlash &&
        prev.status === 'streaming' &&
        (next.status === 'streaming' || next.status === 'complete');

      if (!isStreamingAppend) {
        out.set(next.path, { kind: 'updated', generation });
      }
    }
  }

  return out;
}
