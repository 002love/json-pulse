import type { CSSProperties, ReactNode, Ref } from 'react';
import type { FlatRow, JsonNode, ParseResult } from '../core/types.js';

export type InspectorTheme = 'auto' | 'light' | 'dark';

export interface InspectorStats {
  readonly totalNodes: number;
  readonly visibleRows: number;
  readonly renderedRows: number;
  readonly status: ParseResult['status'];
}

export interface JsonInspectorProps {
  /** Standard JavaScript value (object, array, primitive) to inspect. */
  value?: unknown;
  /** Raw complete or partial/streaming JSON string parsed incrementally. */
  partial?: string;
  /** Initial auto-expansion depth (0 = collapsed root, Infinity = all). Default: 2 */
  expandDepth?: number;
  /** Highlight added keys and mutated values with Chrome DevTools-style flashes. Default: true */
  highlightChanges?: boolean;
  /** Flash duration in milliseconds. Default: 900 */
  flashDurationMs?: number;
  /** Enable built-in zero-dependency row virtualization. Default: true */
  virtualized?: boolean;
  /** Fixed row height in pixels for O(1) virtualization. Default: 24 */
  rowHeight?: number;
  /** Number of extra rows rendered above and below the viewport. Default: 10 */
  overscan?: number;
  /** Viewport height when virtualized (px or CSS string). Default: 420 */
  height?: number | string;
  /** Enable `/` search bar and match navigation. Default: true */
  searchable?: boolean;
  /** Show compact header toolbar (status, counts, search, expand/collapse). Default: true */
  showToolbar?: boolean;
  /** Theme mode: 'auto' inherits CSS vars / `.dark`, or force 'light' / 'dark'. Default: 'auto' */
  theme?: InspectorTheme;
  /** Auto-scroll to follow the active streaming node. Default: false */
  followStream?: boolean;
  /** Sort object keys alphabetically in the tree view. Default: false */
  sortKeys?: boolean;
  /** Maximum characters in collapsed container inline previews. Default: 64 */
  maxPreviewChars?: number;
  /** Custom value renderer escape hatch; return `undefined` to fall back to built-in rendering. */
  renderValue?: (node: JsonNode, row: FlatRow) => ReactNode;
  /** Fired when a node value is copied (`c` key or hover button). */
  onCopyValue?: (value: unknown, path: string) => void;
  /** Fired when a node JSONPath is copied (`p` key or hover button). */
  onCopyPath?: (path: string) => void;
  /** Fired when row selection changes. */
  onSelect?: (path: string | null, node: JsonNode | null) => void;
  /** Fired when tree / virtualization stats update. */
  onStatsChange?: (stats: InspectorStats) => void;
  /** Accessible label for the tree container. Default: "JSON Inspector" */
  'aria-label'?: string;
  className?: string;
  style?: CSSProperties;
  /** React 19 native ref to the root container element. */
  ref?: Ref<HTMLDivElement>;
}
