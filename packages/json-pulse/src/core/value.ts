import { ROOT_PATH, formatArrayChildPath, formatObjectChildPath } from './path.js';
import type {
  ArrayNode,
  BooleanNode,
  CircularNode,
  JsonNode,
  NullNode,
  NumberNode,
  ObjectEntry,
  ObjectNode,
  StringNode,
} from './types.js';

export interface FromValueOptions {
  /** Maximum recursion depth before clamping. Defaults to 128. */
  maxDepth?: number;
}

/**
 * Convert an arbitrary JavaScript value into a `JsonNode` tree.
 * Safely handles circular references (`kind: 'circular'`), `Date`, `Map`, `Set`,
 * `bigint`, `undefined`, `NaN`, and `Infinity`.
 */
export function fromValue(value: unknown, options: FromValueOptions = {}): JsonNode {
  const maxDepth = options.maxDepth ?? 128;
  const activeAncestors = new Map<object, string>();
  return buildNode(value, ROOT_PATH, 0, maxDepth, activeAncestors);
}

function buildNode(
  value: unknown,
  path: string,
  depth: number,
  maxDepth: number,
  activeAncestors: Map<object, string>,
): JsonNode {
  if (value === null) {
    const node: NullNode = {
      kind: 'null',
      path,
      value: null,
      raw: 'null',
      status: 'complete',
      size: 1,
    };
    return node;
  }

  const t = typeof value;

  if (t === 'string') {
    const node: StringNode = {
      kind: 'string',
      path,
      value: value as string,
      status: 'complete',
      size: 1,
    };
    return node;
  }

  if (t === 'number') {
    const num = value as number;
    if (Number.isFinite(num)) {
      const node: NumberNode = {
        kind: 'number',
        path,
        value: num,
        raw: Object.is(num, -0) ? '-0' : String(num),
        status: 'complete',
        size: 1,
      };
      return node;
    }
    // NaN / Infinity -> represent cleanly as string badge
    return {
      kind: 'string',
      path,
      value: String(num),
      status: 'complete',
      size: 1,
    };
  }

  if (t === 'boolean') {
    const bool = value as boolean;
    const node: BooleanNode = {
      kind: 'boolean',
      path,
      value: bool,
      raw: bool ? 'true' : 'false',
      status: 'complete',
      size: 1,
    };
    return node;
  }

  if (t === 'bigint') {
    return {
      kind: 'string',
      path,
      value: `${(value as bigint).toString()}n`,
      status: 'complete',
      size: 1,
    };
  }

  if (t === 'undefined') {
    return {
      kind: 'null',
      path,
      value: null,
      raw: 'undefined',
      status: 'complete',
      size: 1,
    };
  }

  if (t === 'symbol' || t === 'function') {
    return {
      kind: 'string',
      path,
      value: String(value),
      status: 'complete',
      size: 1,
    };
  }

  // Object / Array / built-in instances
  const obj = value as object;

  if (obj instanceof Date) {
    return {
      kind: 'string',
      path,
      value: Number.isNaN(obj.getTime()) ? 'Invalid Date' : obj.toISOString(),
      status: 'complete',
      size: 1,
    };
  }

  const seenPath = activeAncestors.get(obj);
  if (seenPath !== undefined) {
    const circular: CircularNode = {
      kind: 'circular',
      path,
      refPath: seenPath,
      status: 'complete',
      size: 1,
    };
    return circular;
  }

  if (depth >= maxDepth) {
    return {
      kind: 'string',
      path,
      value: '[Max Depth]',
      status: 'complete',
      size: 1,
    };
  }

  activeAncestors.set(obj, path);

  try {
    if (Array.isArray(obj)) {
      const items: JsonNode[] = new Array(obj.length);
      let size = 1;
      for (let i = 0; i < obj.length; i++) {
        const child = buildNode(
          obj[i],
          formatArrayChildPath(path, i),
          depth + 1,
          maxDepth,
          activeAncestors,
        );
        items[i] = child;
        size += child.size;
      }
      const arrNode: ArrayNode = {
        kind: 'array',
        path,
        items,
        status: 'complete',
        size,
      };
      return arrNode;
    }

    if (obj instanceof Set) {
      const items: JsonNode[] = [];
      let size = 1;
      let i = 0;
      for (const entry of obj) {
        const child = buildNode(
          entry,
          formatArrayChildPath(path, i),
          depth + 1,
          maxDepth,
          activeAncestors,
        );
        items.push(child);
        size += child.size;
        i++;
      }
      return {
        kind: 'array',
        path,
        items,
        status: 'complete',
        size,
      };
    }

    if (obj instanceof Map) {
      const entries: ObjectEntry[] = [];
      let size = 1;
      for (const [k, v] of obj) {
        const keyStr = String(k);
        const child = buildNode(
          v,
          formatObjectChildPath(path, keyStr),
          depth + 1,
          maxDepth,
          activeAncestors,
        );
        entries.push({ key: keyStr, node: child });
        size += child.size;
      }
      return {
        kind: 'object',
        path,
        entries,
        status: 'complete',
        size,
      };
    }

    const keys = Object.keys(obj);
    const entries: ObjectEntry[] = [];
    let size = 1;
    const record = obj as Record<string, unknown>;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i]!;
      const propVal = record[key];
      if (propVal === undefined) {
        continue;
      }
      const child = buildNode(
        propVal,
        formatObjectChildPath(path, key),
        depth + 1,
        maxDepth,
        activeAncestors,
      );
      entries.push({ key, node: child });
      size += child.size;
    }
    const objNode: ObjectNode = {
      kind: 'object',
      path,
      entries,
      status: 'complete',
      size,
    };
    return objNode;
  } finally {
    activeAncestors.delete(obj);
  }
}

/**
 * Materialize a `JsonNode` back into a plain JavaScript value.
 * Incomplete `pending` entries in objects are omitted; `circular` nodes become `"[Circular]"`.
 * For any valid complete JSON string, `toValue(parseStreamingJson(str).root)` is deep-equal to `JSON.parse(str)`.
 */
export function toValue(node: JsonNode | null): unknown {
  if (node === null) {
    return undefined;
  }
  switch (node.kind) {
    case 'string':
      return node.value;
    case 'number':
      return node.value;
    case 'boolean':
      return node.value;
    case 'null':
      return null;
    case 'pending':
      return undefined;
    case 'circular':
      return `[Circular -> ${node.refPath}]`;
    case 'array': {
      const out: unknown[] = [];
      for (let i = 0; i < node.items.length; i++) {
        const item = node.items[i]!;
        if (item.kind === 'pending') {
          continue;
        }
        out.push(toValue(item));
      }
      return out;
    }
    case 'object': {
      const out: Record<string, unknown> = {};
      for (let i = 0; i < node.entries.length; i++) {
        const entry = node.entries[i]!;
        if (entry.node.kind === 'pending') {
          continue;
        }
        out[entry.key] = toValue(entry.node);
      }
      return out;
    }
  }
}
