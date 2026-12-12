export type NodeStatus = 'complete' | 'streaming' | 'repaired';

export type NodeKind =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'pending'
  | 'circular';

interface BaseNode {
  readonly path: string;
  readonly status: NodeStatus;
  /** Number of nodes in this subtree (including self). */
  readonly size: number;
}

export interface ObjectEntry {
  readonly key: string;
  readonly node: JsonNode;
}

export interface ObjectNode extends BaseNode {
  readonly kind: 'object';
  readonly entries: readonly ObjectEntry[];
  /** Partially streamed object key before closing quote has arrived. */
  readonly pendingKey?: string;
}

export interface ArrayNode extends BaseNode {
  readonly kind: 'array';
  readonly items: readonly JsonNode[];
}

export interface StringNode extends BaseNode {
  readonly kind: 'string';
  readonly value: string;
}

export interface NumberNode extends BaseNode {
  readonly kind: 'number';
  readonly value: number;
  readonly raw: string;
}

export interface BooleanNode extends BaseNode {
  readonly kind: 'boolean';
  readonly value: boolean;
  readonly raw: string;
}

export interface NullNode extends BaseNode {
  readonly kind: 'null';
  readonly value: null;
  readonly raw: string;
}

export interface PendingNode extends BaseNode {
  readonly kind: 'pending';
  readonly raw: string;
}

export interface CircularNode extends BaseNode {
  readonly kind: 'circular';
  readonly refPath: string;
}

export type JsonNode =
  | ObjectNode
  | ArrayNode
  | StringNode
  | NumberNode
  | BooleanNode
  | NullNode
  | PendingNode
  | CircularNode;

export interface ParseResult {
  readonly root: JsonNode | null;
  readonly status: 'empty' | 'streaming' | 'complete' | 'repaired';
  readonly totalNodes: number;
  readonly activePath: string | null;
  readonly bytesParsed: number;
  readonly error?: string;
}

export interface FlatRow {
  readonly id: string;
  readonly parentPath: string | null;
  readonly key: string | number | null;
  readonly depth: number;
  readonly node: JsonNode;
  readonly isExpandable: boolean;
  readonly isExpanded: boolean;
  readonly childCount: number;
  readonly isPendingKey?: boolean;
  readonly pendingKeyText?: string;
  readonly preview?: string;
}

export interface FlattenResult {
  readonly rows: readonly FlatRow[];
  readonly indexByPath: ReadonlyMap<string, number>;
  readonly totalNodes: number;
}

export type DiffKind = 'added' | 'updated';

export interface DiffEntry {
  readonly kind: DiffKind;
  readonly generation: number;
}

export type DiffMap = ReadonlyMap<string, DiffEntry>;

export interface TextRange {
  readonly start: number;
  readonly end: number;
}

export interface SearchMatch {
  readonly path: string;
  readonly ancestorPaths: readonly string[];
  readonly keyRanges: readonly TextRange[];
  readonly valueRanges: readonly TextRange[];
}

export interface SearchResult {
  readonly query: string;
  readonly matches: readonly SearchMatch[];
  readonly matchByPath: ReadonlyMap<string, SearchMatch>;
  readonly matchedBranchPaths: ReadonlySet<string>;
}

export type StringSemanticKind = 'plain' | 'url' | 'color' | 'date';

export interface StringSemanticInfo {
  readonly kind: StringSemanticKind;
  readonly displayHint?: string;
}
