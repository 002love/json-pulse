import type { ReactNode } from 'react';
import { classifyStringValue } from '../core/preview.js';
import type { FlatRow, JsonNode, TextRange } from '../core/types.js';
import { HighlightText } from './highlight-text.js';

const MAX_INLINE_STRING_LEN = 120;
const CONTROL_CHAR_RE = /[\n\r\t]/g;

function replaceControlChar(ch: string): string {
  if (ch === '\n') return '↵';
  if (ch === '\r') return '␍';
  return '⇥';
}

export interface ValueRendererProps {
  readonly row: FlatRow;
  readonly valueRanges?: readonly TextRange[];
  readonly isActiveMatch?: boolean;
  readonly renderValue?: (node: JsonNode, row: FlatRow) => ReactNode;
  readonly onInspectString?: (path: string, value: string) => void;
}

export function ValueRenderer({
  row,
  valueRanges,
  isActiveMatch = false,
  renderValue,
  onInspectString,
}: ValueRendererProps): ReactNode {
  const { node } = row;

  if (renderValue) {
    const custom = renderValue(node, row);
    if (custom !== undefined) {
      return custom;
    }
  }

  const isStreaming = node.status === 'streaming';

  switch (node.kind) {
    case 'object': {
      const countLabel =
        row.childCount === 1 ? '1 key' : `${row.childCount} keys`;
      if (!row.isExpandable) {
        return (
          <span className="jp-punct">
            {'{}'}
            {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
          </span>
        );
      }
      if (row.isExpanded) {
        return (
          <span className="jp-container-head">
            <span className="jp-punct">{'{'}</span>
            <span className="jp-badge">{countLabel}</span>
            {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
          </span>
        );
      }
      return (
        <span className="jp-container-head">
          <span className="jp-preview">{row.preview ?? '{…}'}</span>
          <span className="jp-badge">{countLabel}</span>
          {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
        </span>
      );
    }

    case 'array': {
      const countLabel =
        row.childCount === 1 ? '1 item' : `${row.childCount} items`;
      if (!row.isExpandable) {
        return (
          <span className="jp-punct">
            {'[]'}
            {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
          </span>
        );
      }
      if (row.isExpanded) {
        return (
          <span className="jp-container-head">
            <span className="jp-punct">{'['}</span>
            <span className="jp-badge">{countLabel}</span>
            {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
          </span>
        );
      }
      return (
        <span className="jp-container-head">
          <span className="jp-preview">{row.preview ?? '[…]'}</span>
          <span className="jp-badge">{countLabel}</span>
          {isStreaming && <span className="jp-stream-dot" aria-hidden="true" />}
        </span>
      );
    }

    case 'string': {
      const semantic = classifyStringValue(node.value);
      const isTruncated = node.value.length > MAX_INLINE_STRING_LEN;
      const hasNewline = node.value.includes('\n') || node.value.includes('\r');
      const isInspectable = isTruncated || hasNewline;
      const rawSlice = isTruncated
        ? node.value.slice(0, MAX_INLINE_STRING_LEN)
        : node.value;
      // Strict 1-to-1 control character mapping preserves exact string length & search valueRanges indices
      const displayStr = rawSlice.replace(CONTROL_CHAR_RE, replaceControlChar);

      const content = (
        <HighlightText
          text={displayStr}
          ranges={valueRanges}
          isActiveMatch={isActiveMatch}
        />
      );

      return (
        <span className="jp-val-string">
          {semantic.kind === 'color' && (
            <span
              className="jp-color-swatch"
              style={{ backgroundColor: node.value }}
              aria-hidden="true"
            />
          )}
          <span className="jp-quote">&quot;</span>
          {semantic.kind === 'url' ? (
            <a
              className="jp-url"
              href={node.value}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              {content}
            </a>
          ) : semantic.kind === 'date' ? (
            <span
              className="jp-date"
              title={new Date(node.value).toLocaleString()}
            >
              {content}
            </span>
          ) : (
            content
          )}
          {isTruncated && <span className="jp-ellipsis">…</span>}
          {!isStreaming && <span className="jp-quote">&quot;</span>}
          {isStreaming && <span className="jp-caret" aria-hidden="true" />}
          {isInspectable && onInspectString && (
            <button
              type="button"
              className="jp-expand-str-btn"
              onClick={(e) => {
                e.stopPropagation();
                onInspectString(row.id, node.value);
              }}
              title="Inspect full string"
            >
              +{isTruncated ? `${node.value.length} chars` : 'multiline'}
            </button>
          )}
        </span>
      );
    }

    case 'number':
      return (
        <span className="jp-val-number">
          <HighlightText
            text={node.raw}
            ranges={valueRanges}
            isActiveMatch={isActiveMatch}
          />
          {isStreaming && <span className="jp-caret" aria-hidden="true" />}
        </span>
      );

    case 'boolean':
      return (
        <span className="jp-val-boolean">
          <HighlightText
            text={node.value ? 'true' : 'false'}
            ranges={valueRanges}
            isActiveMatch={isActiveMatch}
          />
          {isStreaming && <span className="jp-caret" aria-hidden="true" />}
        </span>
      );

    case 'null':
      return (
        <span className="jp-val-null">
          <HighlightText
            text={node.raw}
            ranges={valueRanges}
            isActiveMatch={isActiveMatch}
          />
          {isStreaming && <span className="jp-caret" aria-hidden="true" />}
        </span>
      );

    case 'pending':
      return (
        <span className="jp-val-pending">
          {node.raw || '…'}
          <span className="jp-caret" aria-hidden="true" />
        </span>
      );

    case 'circular':
      return (
        <span className="jp-val-circular">
          [Circular →{' '}
          <HighlightText
            text={node.refPath}
            ranges={valueRanges}
            isActiveMatch={isActiveMatch}
          />
          ]
        </span>
      );
  }
}
