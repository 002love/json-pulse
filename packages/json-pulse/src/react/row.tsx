import { memo, type CSSProperties, type ReactNode } from 'react';
import type { DiffEntry, FlatRow, JsonNode, SearchMatch } from '../core/types.js';
import { HighlightText } from './highlight-text.js';
import { ValueRenderer } from './value-renderer.js';

export interface InspectorRowProps {
  readonly row: FlatRow;
  readonly rowHeight: number;
  readonly isSelected: boolean;
  readonly isActiveStream: boolean;
  readonly diffEntry?: DiffEntry;
  readonly searchMatch?: SearchMatch;
  readonly isActiveMatch: boolean;
  readonly renderValue?: (node: JsonNode, row: FlatRow) => ReactNode;
  readonly onSelect: (path: string) => void;
  readonly onToggle: (path: string) => void;
  readonly onCopyValue: (row: FlatRow) => void;
  readonly onCopyPath: (path: string) => void;
  readonly onInspectString: (path: string, value: string) => void;
}

export const InspectorRow = memo(function InspectorRow({
  row,
  rowHeight,
  isSelected,
  isActiveStream,
  diffEntry,
  searchMatch,
  isActiveMatch,
  renderValue,
  onSelect,
  onToggle,
  onCopyValue,
  onCopyPath,
  onInspectString,
}: InspectorRowProps) {
  const rowStyle: CSSProperties = {
    height: rowHeight,
    paddingLeft: `calc(8px + ${row.depth} * var(--jp-indent, 16px))`,
  };

  let className = 'jp-row';
  if (isSelected) className += ' jp-row-selected';
  if (isActiveStream) className += ' jp-row-streaming';
  if (diffEntry) {
    // Alternate animation class on even/odd generation so consecutive mutations always re-flash
    const phase = diffEntry.generation % 2 === 0 ? 'a' : 'b';
    className += ` jp-flash-${diffEntry.kind}-${phase}`;
  }

  return (
    <div
      role="treeitem"
      aria-level={row.depth + 1}
      aria-selected={isSelected}
      aria-expanded={row.isExpandable ? row.isExpanded : undefined}
      data-jp-path={row.id}
      data-jp-diff={diffEntry?.kind}
      data-jp-diff-gen={diffEntry?.generation}
      className={className}
      style={rowStyle}
      onClick={() => onSelect(row.id)}
      onDoubleClick={() => {
        if (row.isExpandable) {
          onToggle(row.id);
        }
      }}
    >
      {/* Tree toggle chevron */}
      {row.isExpandable ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={row.isExpanded ? 'Collapse node' : 'Expand node'}
          className={row.isExpanded ? 'jp-chevron jp-chevron-open' : 'jp-chevron'}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(row.id);
            onToggle(row.id);
          }}
        >
          ▸
        </button>
      ) : (
        <span className="jp-chevron-spacer" aria-hidden="true" />
      )}

      {/* Key or streaming pending key */}
      {row.isPendingKey ? (
        <span className="jp-pending-key">
          &quot;{row.pendingKeyText}
          <span className="jp-caret" aria-hidden="true" />
          <span className="jp-punct">…</span>
        </span>
      ) : (
        <>
          {row.key !== null && (
            <span className="jp-key-wrap">
              {typeof row.key === 'number' ? (
                <span className="jp-index">{row.key}</span>
              ) : (
                <span className="jp-key">
                  <HighlightText
                    text={row.key}
                    ranges={searchMatch?.keyRanges}
                    isActiveMatch={isActiveMatch}
                  />
                </span>
              )}
              <span className="jp-colon">:</span>
            </span>
          )}

          {/* Value */}
          <span className="jp-value-wrap">
            <ValueRenderer
              row={row}
              valueRanges={searchMatch?.valueRanges}
              isActiveMatch={isActiveMatch}
              renderValue={renderValue}
              onInspectString={onInspectString}
            />
          </span>

          {/* Hover quick-copy actions */}
          <span className="jp-row-actions">
            <button
              type="button"
              tabIndex={-1}
              className="jp-action-btn"
              title={`Copy JSONPath (${row.id}) [p]`}
              onClick={(e) => {
                e.stopPropagation();
                onCopyPath(row.id);
              }}
            >
              path
            </button>
            <button
              type="button"
              tabIndex={-1}
              className="jp-action-btn"
              title="Copy value [c]"
              onClick={(e) => {
                e.stopPropagation();
                onCopyValue(row);
              }}
            >
              copy
            </button>
          </span>
        </>
      )}
    </div>
  );
});
