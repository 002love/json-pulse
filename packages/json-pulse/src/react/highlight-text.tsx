import type { ReactNode } from 'react';
import type { TextRange } from '../core/types.js';

export interface HighlightTextProps {
  readonly text: string;
  readonly ranges?: readonly TextRange[];
  readonly isActiveMatch?: boolean;
}

export function HighlightText({
  text,
  ranges,
  isActiveMatch = false,
}: HighlightTextProps): ReactNode {
  if (!ranges || ranges.length === 0) {
    return text;
  }

  const parts: ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i]!;
    if (r.start >= text.length) {
      break;
    }
    if (r.start > cursor) {
      parts.push(text.slice(cursor, r.start));
    }
    const end = Math.min(text.length, r.end);
    parts.push(
      <mark
        key={i}
        className={isActiveMatch ? 'jp-match jp-match-active' : 'jp-match'}
      >
        {text.slice(r.start, end)}
      </mark>,
    );
    cursor = end;
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts;
}
