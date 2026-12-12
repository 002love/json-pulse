import { formatPendingKeyPath } from './path.js';
import { formatInlinePreview } from './preview.js';
import type { FlatRow, FlattenResult, JsonNode, PendingNode } from './types.js';

export interface FlattenOptions {
  /** Include a synthetic muted tail row when an object has an in-progress streamed key. Default: true */
  showPendingKey?: boolean;
  /** Optional filter set (e.g. `searchResult.matchedBranchPaths`) to render only matching branches. */
  filterPaths?: ReadonlySet<string> | null;
  /** Maximum characters in collapsed inline previews. Default: 64 */
  maxPreviewChars?: number;
  /** Sort object keys alphabetically when projecting rows. Default: false */
  sortKeys?: boolean;
}

export function isExpandableNode(node: JsonNode): boolean {
  if (node.kind === 'object') {
    return node.entries.length > 0 || node.pendingKey !== undefined;
  }
  if (node.kind === 'array') {
    return node.items.length > 0;
  }
  return false;
}

export function getChildCount(node: JsonNode): number {
  if (node.kind === 'object') {
    return node.entries.length;
  }
  if (node.kind === 'array') {
    return node.items.length;
  }
  return 0;
}

/**
 * Project a `JsonNode` tree + `expandedPaths` into a flat list of visible rows
 * ready for O(1) virtualized rendering.
 */
export function flattenTree(
  root: JsonNode | null,
  expandedPaths: ReadonlySet<string>,
  options: FlattenOptions = {},
): FlattenResult {
  const rows: FlatRow[] = [];
  const indexByPath = new Map<string, number>();

  if (root === null) {
    return { rows, indexByPath, totalNodes: 0 };
  }

  const showPendingKey = options.showPendingKey ?? true;
  const filterPaths = options.filterPaths ?? null;
  const maxPreviewChars = options.maxPreviewChars ?? 64;
  const sortKeys = options.sortKeys ?? false;

  // Iterative DFS stack to avoid call-stack overflow on deeply nested JSON
  interface WalkItem {
    node: JsonNode;
    parentPath: string | null;
    key: string | number | null;
    depth: number;
    pendingKeyParent?: string;
    pendingKeyText?: string;
  }

  const stack: WalkItem[] = [
    {
      node: root,
      parentPath: null,
      key: null,
      depth: 0,
    },
  ];

  while (stack.length > 0) {
    const item = stack.pop()!;

    // Synthetic streaming pending-key ghost row
    if (item.pendingKeyParent !== undefined) {
      const id = formatPendingKeyPath(item.pendingKeyParent);
      indexByPath.set(id, rows.length);
      rows.push({
        id,
        parentPath: item.pendingKeyParent,
        key: item.pendingKeyText ?? '',
        depth: item.depth,
        node: item.node,
        isExpandable: false,
        isExpanded: false,
        childCount: 0,
        isPendingKey: true,
        pendingKeyText: item.pendingKeyText ?? '',
      });
      continue;
    }

    const { node, parentPath, key, depth } = item;

    if (filterPaths !== null && !filterPaths.has(node.path)) {
      continue;
    }

    const expandable = isExpandableNode(node);
    const expanded = expandable && expandedPaths.has(node.path);
    const childCount = getChildCount(node);

    const row: FlatRow =
      expandable && !expanded
        ? {
            id: node.path,
            parentPath,
            key,
            depth,
            node,
            isExpandable: true,
            isExpanded: false,
            childCount,
            preview: formatInlinePreview(node, maxPreviewChars),
          }
        : {
            id: node.path,
            parentPath,
            key,
            depth,
            node,
            isExpandable: expandable,
            isExpanded: expanded,
            childCount,
          };

    indexByPath.set(node.path, rows.length);
    rows.push(row);

    if (!expanded) {
      continue;
    }

    if (node.kind === 'object') {
      if (showPendingKey && node.pendingKey !== undefined && filterPaths === null) {
        const pendingNode: PendingNode = {
          kind: 'pending',
          path: formatPendingKeyPath(node.path),
          raw: '',
          status: 'streaming',
          size: 1,
        };
        stack.push({
          node: pendingNode,
          parentPath: node.path,
          key: node.pendingKey,
          depth: depth + 1,
          pendingKeyParent: node.path,
          pendingKeyText: node.pendingKey,
        });
      }
      const entries =
        sortKeys && node.entries.length > 1
          ? node.entries
              .slice()
              .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
          : node.entries;
      // Push children in reverse order so they pop in original (or sorted) order
      for (let i = entries.length - 1; i >= 0; i--) {
        const entry = entries[i]!;
        stack.push({
          node: entry.node,
          parentPath: node.path,
          key: entry.key,
          depth: depth + 1,
        });
      }
    } else if (node.kind === 'array') {
      for (let i = node.items.length - 1; i >= 0; i--) {
        stack.push({
          node: node.items[i]!,
          parentPath: node.path,
          key: i,
          depth: depth + 1,
        });
      }
    }
  }

  return {
    rows,
    indexByPath,
    totalNodes: root.size,
  };
}

/**
 * Compute initial set of expanded paths up to `expandDepth`.
 * `expandDepth = 0` collapses root; `expandDepth = 1` expands root only; `expandDepth = Infinity` expands all.
 */
export function createInitialExpandedPaths(
  root: JsonNode | null,
  expandDepth: number,
): Set<string> {
  const expanded = new Set<string>();
  if (root === null || expandDepth <= 0) {
    return expanded;
  }

  const stack: Array<{ node: JsonNode; depth: number }> = [{ node: root, depth: 0 }];

  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    if (depth >= expandDepth || !isExpandableNode(node)) {
      continue;
    }
    expanded.add(node.path);

    if (depth + 1 >= expandDepth) {
      continue;
    }

    if (node.kind === 'object') {
      for (let i = node.entries.length - 1; i >= 0; i--) {
        const child = node.entries[i]!.node;
        if (child.kind === 'object' || child.kind === 'array') {
          stack.push({ node: child, depth: depth + 1 });
        }
      }
    } else if (node.kind === 'array') {
      for (let i = node.items.length - 1; i >= 0; i--) {
        const child = node.items[i]!;
        if (child.kind === 'object' || child.kind === 'array') {
          stack.push({ node: child, depth: depth + 1 });
        }
      }
    }
  }

  return expanded;
}

/**
 * Collect every expandable container path in the tree (used for Expand All).
 */
export function collectAllExpandablePaths(root: JsonNode | null): Set<string> {
  return createInitialExpandedPaths(root, Number.POSITIVE_INFINITY);
}
