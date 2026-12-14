// Shared zero-dependency syntax highlighter used by both the React app
// and the static prerender script (apps/web/scripts/prerender.mjs).

const TSX_TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|<\/?[A-Za-z][A-Za-z0-9._-]*|\b[a-z][A-Za-z0-9]*(?==)|\b(?:import|export|from|function|return|const|let|var|type|interface|as|true|false|null|undefined|new)\b|\b(?:unknown|string|number|boolean|void|Record)\b|\b\d+(?:\.\d+)?\b)/g;

const TSX_TYPE_RE = /^(?:unknown|string|number|boolean|void|Record)$/;
const TSX_STANDALONE_PROP_RE = /^(\s+)([a-z][A-Za-z0-9]+)(\s*)$/;
const TSX_KEYWORD_RE =
  /^(?:import|export|from|function|return|const|let|var|type|interface|as|true|false|null|undefined|new)$/;

const JSON_TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|"(?:\\.|[^"\\])*$|\b(?:true|false)\b|\bnull\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|[{}\[\]:,])/g;

const TRACE_TOKEN_RE =
  /("(?:\\.|[^"\\])*"|\$\.[A-Za-z0-9_.\[\]]+|\b(?:added|green flash)\b|\b(?:updated|amber flash)\b|\b(?:unchanged|no flash)\b|->|\b\d+(?:\.\d+)?\b|[(),])/g;

/**
 * @typedef {'tsx' | 'json' | 'trace'} HighlightLanguage
 * @typedef {{ text: string; cls: string | null }} HighlightToken
 */

/**
 * @param {string} line
 * @returns {HighlightToken[]}
 */
function tokenizeTsxLine(line) {
  const standaloneProp = TSX_STANDALONE_PROP_RE.exec(line);
  if (standaloneProp && !TSX_KEYWORD_RE.test(standaloneProp[2]) && !TSX_TYPE_RE.test(standaloneProp[2])) {
    /** @type {HighlightToken[]} */
    const tokens = [{ text: standaloneProp[1], cls: null }, { text: standaloneProp[2], cls: 'tok-prop' }];
    if (standaloneProp[3]) {
      tokens.push({ text: standaloneProp[3], cls: null });
    }
    return tokens;
  }

  /** @type {HighlightToken[]} */
  const parts = [];
  let lastIndex = 0;
  let match;

  TSX_TOKEN_RE.lastIndex = 0;
  while ((match = TSX_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), cls: null });
    }

    const token = match[0];
    const nextChar = line[match.index + token.length];
    let cls = 'tok-kw';

    if (token.startsWith('//') || token.startsWith('/*')) {
      cls = 'tok-com';
    } else if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
      cls = 'tok-str';
    } else if (token.startsWith('<')) {
      cls = 'tok-tag';
    } else if (nextChar === '=' && /^[a-z][A-Za-z0-9]*$/.test(token)) {
      cls = 'tok-prop';
    } else if (TSX_TYPE_RE.test(token)) {
      cls = 'tok-tag';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    }

    parts.push({ text: token, cls });
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), cls: null });
  }
  return parts;
}

/**
 * @param {string} line
 * @returns {HighlightToken[]}
 */
function tokenizeJsonLine(line) {
  const trimmed = line.trim();
  if (!trimmed) {
    return line ? [{ text: line, cls: null }] : [];
  }

  if (trimmed.startsWith('```')) {
    return [{ text: line, cls: 'tok-com' }];
  }

  // Prose header lines (e.g. "Inspector stats reported via onStatsChange:")
  if (
    !trimmed.startsWith('{') &&
    !trimmed.startsWith('}') &&
    !trimmed.startsWith('[') &&
    !trimmed.startsWith(']') &&
    !trimmed.startsWith('"') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/*')
  ) {
    return [{ text: line, cls: 'tok-com' }];
  }

  /** @type {HighlightToken[]} */
  const parts = [];
  let lastIndex = 0;
  let match;

  JSON_TOKEN_RE.lastIndex = 0;
  while ((match = JSON_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), cls: null });
    }

    const token = match[0];
    const after = line.slice(match.index + token.length);
    let cls = null;

    if (token.startsWith('//') || token.startsWith('/*')) {
      cls = 'tok-com';
    } else if (token.startsWith('"')) {
      const isComplete = token.length >= 2 && token.endsWith('"');
      cls = isComplete && /^[ \t]*:/.test(after) ? 'tok-key' : 'tok-str';
    } else if (token === 'true' || token === 'false') {
      cls = 'tok-kw';
    } else if (token === 'null') {
      cls = 'tok-punc';
    } else if (/^-?\d/.test(token)) {
      cls = 'tok-num';
    } else {
      cls = 'tok-punc';
    }

    parts.push({ text: token, cls });
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), cls: null });
  }
  return parts;
}

/**
 * @param {string} line
 * @returns {HighlightToken[]}
 */
function tokenizeTraceLine(line) {
  const trimmed = line.trim();
  if (!trimmed) {
    return line ? [{ text: line, cls: null }] : [];
  }

  if (!trimmed.startsWith('-')) {
    return [{ text: line, cls: 'tok-com' }];
  }

  /** @type {HighlightToken[]} */
  const parts = [];
  let lastIndex = 0;

  const bulletMatch = /^(\s*-)/.exec(line);
  if (bulletMatch) {
    parts.push({ text: bulletMatch[1], cls: 'tok-punc' });
    lastIndex = bulletMatch[1].length;
  }

  let match;
  TRACE_TOKEN_RE.lastIndex = lastIndex;
  while ((match = TRACE_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), cls: null });
    }

    const token = match[0];
    let cls = null;

    if (token.startsWith('"')) {
      cls = 'tok-str';
    } else if (token.startsWith('$.')) {
      cls = 'tok-tag';
    } else if (token === 'added' || token === 'green flash') {
      cls = 'tok-added';
    } else if (token === 'updated' || token === 'amber flash') {
      cls = 'tok-updated';
    } else if (token === 'unchanged' || token === 'no flash') {
      cls = 'tok-com';
    } else if (/^\d/.test(token)) {
      cls = 'tok-num';
    } else {
      cls = 'tok-punc';
    }

    parts.push({ text: token, cls });
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), cls: null });
  }
  return parts;
}

/**
 * @param {string} line
 * @param {HighlightLanguage} [language]
 * @returns {HighlightToken[]}
 */
export function tokenizeLine(line, language = 'tsx') {
  if (language === 'json') {
    return tokenizeJsonLine(line);
  }
  if (language === 'trace') {
    return tokenizeTraceLine(line);
  }
  return tokenizeTsxLine(line);
}

/**
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Renders syntax-highlighted HTML lines matching CodeBlock.tsx.
 *
 * @param {string} code
 * @param {HighlightLanguage} [language]
 * @returns {string}
 */
export function highlightToHtml(code, language = 'tsx') {
  return code
    .split('\n')
    .map((line) => {
      const tokens = tokenizeLine(line, language);
      const inner = tokens
        .map((tok) =>
          tok.cls ? `<span class="${tok.cls}">${escapeHtml(tok.text)}</span>` : escapeHtml(tok.text),
        )
        .join('');
      return `<div class="min-h-[1.65em]">${inner}</div>`;
    })
    .join('');
}
