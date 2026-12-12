import type { JsonNode, StringSemanticInfo } from './types.js';

const URL_RE = /^https?:\/\/[^\s<>"{}|\\^`[\]]+$/i;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const FUNC_COLOR_RE =
  /^(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.%+\-\s,/]+\s*\)$/i;
const ISO_DATE_RE =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * Fast, length-guarded semantic classifier for string values.
 * Skips strings longer than 2048 chars in O(1) to keep rendering instant.
 */
export function classifyStringValue(value: string): StringSemanticInfo {
  const len = value.length;
  if (len === 0 || len > 2048) {
    return { kind: 'plain' };
  }

  const first = value.charCodeAt(0);

  // URL check ('h' or 'H')
  if ((first === 104 || first === 72) && len >= 10 && URL_RE.test(value)) {
    return { kind: 'url' };
  }

  // Hex color check ('#')
  if (first === 35 && len <= 9 && HEX_COLOR_RE.test(value)) {
    return { kind: 'color' };
  }

  // Functional CSS color check ('r', 'h', 'o' case-insensitive)
  if (
    len <= 64 &&
    (first === 114 ||
      first === 82 ||
      first === 104 ||
      first === 72 ||
      first === 111 ||
      first === 79) &&
    FUNC_COLOR_RE.test(value)
  ) {
    return { kind: 'color' };
  }

  // ISO-8601 date check (starts with digit '1' or '2', length 10..35)
  if ((first === 49 || first === 50) && len >= 10 && len <= 35 && ISO_DATE_RE.test(value)) {
    const ts = Date.parse(value);
    if (!Number.isNaN(ts)) {
      return { kind: 'date' };
    }
  }

  return { kind: 'plain' };
}

function formatMiniValue(node: JsonNode, maxStrLen = 20): string {
  switch (node.kind) {
    case 'string': {
      const compact = node.value.replace(/\s+/g, ' ');
      if (compact.length > maxStrLen) {
        return `"${compact.slice(0, maxStrLen - 1)}…"`;
      }
      return `"${compact}"`;
    }
    case 'number':
      return node.raw;
    case 'boolean':
      return node.value ? 'true' : 'false';
    case 'null':
      return node.raw;
    case 'pending':
      return '…';
    case 'circular':
      return '[Circular]';
    case 'object':
      return node.entries.length === 0 ? '{}' : `{…${node.entries.length}}`;
    case 'array':
      return node.items.length === 0 ? '[]' : `[…${node.items.length}]`;
  }
}

/**
 * Generate a compact bounded DevTools-style inline preview for a collapsed container.
 * Runs in O(1) regardless of container size (inspects at most `maxEntries` children).
 *
 * Examples:
 * - `{ id: "usr_1", role: "tool", … +4 }`
 * - `[ "alpha", "beta", … +12 ]`
 */
export function formatInlinePreview(
  node: JsonNode,
  maxChars = 64,
  maxEntries = 3,
): string {
  if (node.kind === 'object') {
    const total = node.entries.length;
    if (total === 0) {
      return node.pendingKey !== undefined ? `{ "${node.pendingKey}…": … }` : '{}';
    }
    const parts: string[] = [];
    let usedChars = 4; // "{ " + " }"
    let shown = 0;

    for (let i = 0; i < total && shown < maxEntries; i++) {
      const entry = node.entries[i]!;
      const part = `${entry.key}: ${formatMiniValue(entry.node)}`;
      if (shown > 0 && usedChars + part.length + 2 > maxChars) {
        break;
      }
      parts.push(part);
      usedChars += part.length + 2;
      shown++;
    }

    const remaining = total - shown;
    if (remaining > 0) {
      parts.push(`… +${remaining}`);
    }
    return `{ ${parts.join(', ')} }`;
  }

  if (node.kind === 'array') {
    const total = node.items.length;
    if (total === 0) {
      return '[]';
    }
    const parts: string[] = [];
    let usedChars = 4;
    let shown = 0;

    for (let i = 0; i < total && shown < maxEntries; i++) {
      const part = formatMiniValue(node.items[i]!);
      if (shown > 0 && usedChars + part.length + 2 > maxChars) {
        break;
      }
      parts.push(part);
      usedChars += part.length + 2;
      shown++;
    }

    const remaining = total - shown;
    if (remaining > 0) {
      parts.push(`… +${remaining}`);
    }
    return `[ ${parts.join(', ')} ]`;
  }

  return formatMiniValue(node, maxChars);
}
