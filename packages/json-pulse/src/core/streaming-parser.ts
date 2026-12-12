import {
  ROOT_PATH,
  formatArrayChildPath,
  formatObjectChildPath,
  formatPendingKeyPath,
} from './path.js';
import type {
  ArrayNode,
  BooleanNode,
  JsonNode,
  NodeStatus,
  NullNode,
  NumberNode,
  ObjectEntry,
  ObjectNode,
  ParseResult,
  PendingNode,
  StringNode,
} from './types.js';

interface ObjectFrame {
  readonly kind: 'object';
  readonly path: string;
  expect: 'key_or_end' | 'key' | 'colon' | 'value' | 'comma_or_end';
  entries: ObjectEntry[];
  keyIndex: Map<string, number>;
  childrenSize: number;
  currentKey: string | null;
  pendingKey: string | null;
  repaired: boolean;
}

interface ArrayFrame {
  readonly kind: 'array';
  readonly path: string;
  expect: 'value_or_end' | 'value' | 'comma_or_end';
  items: JsonNode[];
  childrenSize: number;
  repaired: boolean;
}

type ContainerFrame = ObjectFrame | ArrayFrame;

interface ActiveStringToken {
  readonly kind: 'string';
  readonly target: 'key' | 'value';
  readonly path: string;
  decoded: string;
  escapeState: 'none' | 'backslash' | 'unicode';
  unicodeBuf: string;
  repaired: boolean;
}

interface ActiveNumberToken {
  readonly kind: 'number';
  readonly path: string;
  raw: string;
  repaired: boolean;
}

interface ActiveLiteralToken {
  readonly kind: 'literal';
  readonly target: 'true' | 'false' | 'null';
  readonly path: string;
  raw: string;
  repaired: boolean;
}

type ActiveToken = ActiveStringToken | ActiveNumberToken | ActiveLiteralToken;

export interface ParseStreamingOptions {
  /**
   * When true (default), EOF inside an undelimited top-level number keeps status `'streaming'`.
   * When false, the input is treated as finalized (EOF terminates top-level numbers).
   */
  isStreaming?: boolean;
}

function isWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

function isHexDigit(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

function isNumberChar(code: number): boolean {
  return (
    (code >= 48 && code <= 57) ||
    code === 45 || // -
    code === 43 || // +
    code === 46 || // .
    code === 101 || // e
    code === 69 // E
  );
}

/**
 * RFC 8259 compliant charCode JSON number validator.
 * Equivalent to `/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/` without regex overhead.
 */
export function isValidJsonNumber(raw: string): boolean {
  const len = raw.length;
  if (len === 0) {
    return false;
  }
  let i = 0;

  if (raw.charCodeAt(i) === 45) {
    // '-'
    i++;
    if (i >= len) {
      return false;
    }
  }

  const first = raw.charCodeAt(i);
  if (first === 48) {
    // '0' (no leading zeros allowed)
    i++;
  } else if (first >= 49 && first <= 57) {
    // '1'..'9'
    i++;
    while (i < len) {
      const c = raw.charCodeAt(i);
      if (c < 48 || c > 57) {
        break;
      }
      i++;
    }
  } else {
    return false;
  }

  if (i === len) {
    return true;
  }

  if (raw.charCodeAt(i) === 46) {
    // '.' followed by 1+ digits
    i++;
    const fracStart = i;
    while (i < len) {
      const c = raw.charCodeAt(i);
      if (c < 48 || c > 57) {
        break;
      }
      i++;
    }
    if (i === fracStart) {
      return false;
    }
    if (i === len) {
      return true;
    }
  }

  const expChar = raw.charCodeAt(i);
  if (expChar === 101 || expChar === 69) {
    // 'e' | 'E'
    i++;
    if (i < len) {
      const sign = raw.charCodeAt(i);
      if (sign === 43 || sign === 45) {
        i++;
      }
    }
    const expStart = i;
    while (i < len) {
      const c = raw.charCodeAt(i);
      if (c < 48 || c > 57) {
        break;
      }
      i++;
    }
    if (i === expStart) {
      return false;
    }
  }

  return i === len;
}

function parseNumberToken(
  raw: string,
  path: string,
  status: NodeStatus,
): NumberNode | PendingNode {
  if (raw === '' || raw === '-' || raw === '+' || raw === '.') {
    return {
      kind: 'pending',
      path,
      raw,
      status,
      size: 1,
    };
  }

  let candidate = raw;
  // Strip incomplete exponent or trailing dot during streaming (e.g. "12.", "1e", "1e+", "1.2e-")
  if (status === 'streaming') {
    const expIdx = candidate.search(/[eE]/);
    if (expIdx !== -1) {
      const afterExp = candidate.slice(expIdx + 1);
      if (afterExp === '' || afterExp === '+' || afterExp === '-') {
        candidate = candidate.slice(0, expIdx);
      }
    }
    if (candidate.endsWith('.')) {
      candidate = candidate.slice(0, -1);
    }
  }

  if (candidate === '' || candidate === '-' || candidate === '+') {
    return {
      kind: 'pending',
      path,
      raw,
      status,
      size: 1,
    };
  }

  const value = Number(candidate);
  if (Number.isFinite(value)) {
    return {
      kind: 'number',
      path,
      value,
      raw,
      status,
      size: 1,
    };
  }

  // Fallback for malformed numbers (e.g., "1..2" or overflow)
  const fallbackMatch = /^-?(?:0|[1-9]\d*)(?:\.\d+)?/.exec(raw);
  const fallbackVal = fallbackMatch ? Number(fallbackMatch[0]) : 0;
  return {
    kind: 'number',
    path,
    value: Number.isFinite(fallbackVal) ? fallbackVal : 0,
    raw,
    status: 'repaired',
    size: 1,
  };
}

function makeLiteralNode(
  target: 'true' | 'false' | 'null',
  raw: string,
  path: string,
  status: NodeStatus,
): BooleanNode | NullNode {
  if (target === 'null') {
    return {
      kind: 'null',
      path,
      value: null,
      raw,
      status,
      size: 1,
    };
  }
  return {
    kind: 'boolean',
    path,
    value: target === 'true',
    raw,
    status,
    size: 1,
  };
}

/**
 * Stateful incremental streaming JSON parser.
 *
 * Calling `append(chunk)` or `update(fullString)` resumes from the exact saved
 * cursor and container stack without re-parsing completed sibling subtrees.
 * Every `getResult()` returns an immutable snapshot safe for React concurrent
 * rendering and O(1) referential diffing of unchanged subtrees.
 */
export class StreamingJsonParser {
  private buffer = '';
  private pos = 0;
  private frames: ContainerFrame[] = [];
  private activeToken: ActiveToken | null = null;
  private rootNode: JsonNode | null = null;
  private rootDone = false;
  private hadRepair = false;
  private fenceState: 'init' | 'opening_ticks' | 'opening_lang' | 'none' = 'init';
  private openingTicks = 0;
  private cachedSnapshot: ParseResult | null = null;

  reset(): void {
    this.buffer = '';
    this.pos = 0;
    this.frames = [];
    this.activeToken = null;
    this.rootNode = null;
    this.rootDone = false;
    this.hadRepair = false;
    this.fenceState = 'init';
    this.openingTicks = 0;
    this.cachedSnapshot = null;
  }

  /**
   * Append a new streamed chunk and return an immutable ParseResult snapshot.
   */
  append(chunk: string): ParseResult {
    if (chunk.length === 0) {
      return this.getResult();
    }
    this.buffer += chunk;
    this.cachedSnapshot = null;
    this.consume();
    return this.getResult();
  }

  /**
   * Update with the latest accumulated string (ideal for React `partial` prop).
   * If `nextInput` extends the previous buffer, only the newly appended suffix is parsed!
   * Otherwise, the parser resets and parses `nextInput` from scratch.
   */
  update(nextInput: string): ParseResult {
    if (nextInput === this.buffer && this.cachedSnapshot !== null) {
      return this.cachedSnapshot;
    }
    if (
      this.buffer.length > 0 &&
      nextInput.length >= this.buffer.length &&
      nextInput.startsWith(this.buffer)
    ) {
      const delta = nextInput.slice(this.buffer.length);
      return this.append(delta);
    }
    this.reset();
    if (nextInput.length > 0) {
      return this.append(nextInput);
    }
    return this.getResult();
  }

  /**
   * Mark the stream as finished (EOF reached). Finalizes any undelimited top-level number
   * and closes any remaining open tokens/containers cleanly.
   */
  finish(): ParseResult {
    this.cachedSnapshot = null;
    if (this.activeToken !== null) {
      if (this.activeToken.kind === 'number') {
        const token = this.activeToken;
        this.activeToken = null;
        const isValidFinal = isValidJsonNumber(token.raw);
        const node = parseNumberToken(
          token.raw,
          token.path,
          isValidFinal && !token.repaired ? 'complete' : 'repaired',
        );
        if (node.status === 'repaired') {
          this.hadRepair = true;
        }
        this.attachCompletedValue(node);
      }
    }
    return this.getResult(true);
  }

  getResult(finalized = false): ParseResult {
    if (!finalized && this.cachedSnapshot !== null) {
      return this.cachedSnapshot;
    }

    if (this.rootNode === null && this.frames.length === 0 && this.activeToken === null) {
      const emptyResult: ParseResult = {
        root: null,
        status: 'empty',
        totalNodes: 0,
        activePath: null,
        bytesParsed: this.buffer.length,
      };
      if (!finalized) {
        this.cachedSnapshot = emptyResult;
      }
      return emptyResult;
    }

    // Completed top-level value with no open containers or active token
    if (this.frames.length === 0 && this.activeToken === null && this.rootNode !== null) {
      const result: ParseResult = {
        root: this.rootNode,
        status: this.hadRepair || this.rootNode.status === 'repaired' ? 'repaired' : 'complete',
        totalNodes: this.rootNode.size,
        activePath: null,
        bytesParsed: this.buffer.length,
      };
      if (!finalized) {
        this.cachedSnapshot = result;
      }
      return result;
    }

    // Build persistent snapshot from the active leaf up through open container spine
    let activePath: string | null = null;
    let floatingChild: JsonNode | null = null;
    let pendingKeyForTop: string | null = null;

    if (this.activeToken !== null) {
      const tok = this.activeToken;
      if (tok.kind === 'string') {
        if (tok.target === 'key') {
          pendingKeyForTop = tok.decoded;
          activePath = tok.path;
        } else {
          floatingChild = {
            kind: 'string',
            path: tok.path,
            value: tok.decoded,
            status: finalized ? 'repaired' : 'streaming',
            size: 1,
          };
          activePath = tok.path;
        }
      } else if (tok.kind === 'number') {
        floatingChild = parseNumberToken(
          tok.raw,
          tok.path,
          finalized ? 'repaired' : 'streaming',
        );
        activePath = tok.path;
      } else if (tok.kind === 'literal') {
        floatingChild = makeLiteralNode(
          tok.target,
          tok.raw,
          tok.path,
          finalized ? 'repaired' : 'streaming',
        );
        activePath = tok.path;
      }
    }

    let current: JsonNode | null = floatingChild;

    for (let i = this.frames.length - 1; i >= 0; i--) {
      const frame = this.frames[i]!;
      const isTop = i === this.frames.length - 1;
      const frameStatus: NodeStatus = finalized ? 'repaired' : 'streaming';

      if (frame.kind === 'object') {
        const entries = frame.entries.slice();
        let totalSize = 1 + frame.childrenSize;

        if (current !== null && frame.currentKey !== null) {
          const existingIdx = frame.keyIndex.get(frame.currentKey);
          if (existingIdx !== undefined) {
            totalSize -= entries[existingIdx]!.node.size;
            entries[existingIdx] = { key: frame.currentKey, node: current };
          } else {
            entries.push({ key: frame.currentKey, node: current });
          }
          totalSize += current.size;
        } else if (isTop && frame.currentKey !== null && (frame.expect === 'value' || frame.expect === 'colon')) {
          const pendingPath = formatObjectChildPath(frame.path, frame.currentKey);
          const pendingNode: PendingNode = {
            kind: 'pending',
            path: pendingPath,
            raw: '',
            status: frameStatus,
            size: 1,
          };
          const existingIdx = frame.keyIndex.get(frame.currentKey);
          if (existingIdx !== undefined) {
            totalSize -= entries[existingIdx]!.node.size;
            entries[existingIdx] = { key: frame.currentKey, node: pendingNode };
          } else {
            entries.push({ key: frame.currentKey, node: pendingNode });
          }
          totalSize += 1;
          if (activePath === null) {
            activePath = pendingPath;
          }
        }

        const pendingKey = isTop ? (pendingKeyForTop ?? frame.pendingKey ?? undefined) : undefined;
        if (activePath === null) {
          activePath = pendingKey !== undefined ? formatPendingKeyPath(frame.path) : frame.path;
        }

        const objNode: ObjectNode =
          pendingKey !== undefined
            ? {
                kind: 'object',
                path: frame.path,
                entries,
                pendingKey,
                status: frameStatus,
                size: totalSize,
              }
            : {
                kind: 'object',
                path: frame.path,
                entries,
                status: frameStatus,
                size: totalSize,
              };

        current = objNode;
      } else {
        const items = frame.items.slice();
        let totalSize = 1 + frame.childrenSize;

        if (current !== null) {
          items.push(current);
          totalSize += current.size;
        }

        if (activePath === null) {
          activePath = frame.path;
        }

        const arrNode: ArrayNode = {
          kind: 'array',
          path: frame.path,
          items,
          status: frameStatus,
          size: totalSize,
        };
        current = arrNode;
      }
    }

    const root = current;
    const result: ParseResult = {
      root,
      status: finalized || this.hadRepair ? 'repaired' : 'streaming',
      totalNodes: root ? root.size : 0,
      activePath: finalized ? null : activePath,
      bytesParsed: this.buffer.length,
    };

    if (!finalized) {
      this.cachedSnapshot = result;
    }
    return result;
  }

  private consume(): void {
    const buf = this.buffer;
    const len = buf.length;

    while (this.pos < len) {
      // 1. Continue an active leaf token if one is open
      if (this.activeToken !== null) {
        if (this.activeToken.kind === 'string') {
          this.consumeStringToken();
          continue;
        }
        if (this.activeToken.kind === 'number') {
          this.consumeNumberToken();
          continue;
        }
        if (this.activeToken.kind === 'literal') {
          this.consumeLiteralToken();
          continue;
        }
      }

      // 2. Skip leading whitespace & optional markdown ```json fence before root starts
      if (this.rootNode === null && this.frames.length === 0) {
        if (this.fenceState !== 'none') {
          const consumedFence = this.trySkipLeadingFence();
          if (consumedFence === 'need_more') {
            return;
          }
          if (consumedFence === 'skipped') {
            continue;
          }
        }
      }

      // 3. Skip JSON whitespace
      while (this.pos < len && isWhitespace(buf.charCodeAt(this.pos))) {
        this.pos++;
      }
      if (this.pos >= len) {
        return;
      }

      // 4. If root is already complete, ignore trailing whitespace / closing markdown fences
      if (this.rootDone) {
        const ch = buf.charCodeAt(this.pos);
        if (ch === 96) {
          // trailing ``` fence
          this.pos++;
          continue;
        }
        // Ignore unexpected trailing garbage gracefully
        this.pos++;
        continue;
      }

      const top = this.frames.length > 0 ? this.frames[this.frames.length - 1]! : null;
      const code = buf.charCodeAt(this.pos);

      // 5. Handle container-specific expectations
      if (top !== null) {
        if (top.kind === 'object') {
          if (top.expect === 'key_or_end' || top.expect === 'key') {
            if (code === 125) {
              // '}'
              if (top.expect === 'key') {
                // Trailing comma before '}'
                top.repaired = true;
                this.hadRepair = true;
              }
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            if (code === 34) {
              // '"' start object key
              this.pos++;
              const start = this.pos;
              while (this.pos < len) {
                const c = buf.charCodeAt(this.pos);
                if (c === 34 || c === 92) {
                  break;
                }
                this.pos++;
              }
              if (this.pos < len && buf.charCodeAt(this.pos) === 34) {
                top.currentKey = buf.slice(start, this.pos);
                top.pendingKey = null;
                top.expect = 'colon';
                this.pos++;
                continue;
              }
              const decoded = this.pos > start ? buf.slice(start, this.pos) : '';
              const isBackslash = this.pos < len;
              if (isBackslash) {
                this.pos++;
              }
              this.activeToken = {
                kind: 'string',
                target: 'key',
                path: formatPendingKeyPath(top.path),
                decoded,
                escapeState: isBackslash ? 'backslash' : 'none',
                unicodeBuf: '',
                repaired: false,
              };
              continue;
            }
            // Tolerant recovery: skip stray comma or unexpected char
            this.hadRepair = true;
            top.repaired = true;
            this.pos++;
            continue;
          }

          if (top.expect === 'colon') {
            if (code === 58) {
              // ':'
              this.pos++;
              top.expect = 'value';
              continue;
            }
            if (code === 125) {
              // '}' right after key without colon/value
              top.repaired = true;
              this.hadRepair = true;
              top.currentKey = null;
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            this.hadRepair = true;
            top.repaired = true;
            this.pos++;
            continue;
          }

          if (top.expect === 'comma_or_end') {
            if (code === 44) {
              // ','
              this.pos++;
              top.expect = 'key';
              continue;
            }
            if (code === 125) {
              // '}'
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            // Missing comma recovery if next key starts directly with '"'
            if (code === 34) {
              top.repaired = true;
              this.hadRepair = true;
              top.expect = 'key';
              continue;
            }
            this.hadRepair = true;
            top.repaired = true;
            this.pos++;
            continue;
          }

          // top.expect === 'value': fall through to value parser below
        } else {
          // Array frame
          if (top.expect === 'value_or_end') {
            if (code === 93) {
              // ']'
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            // fall through to value parser
          } else if (top.expect === 'value') {
            if (code === 93) {
              // Trailing comma in array
              top.repaired = true;
              this.hadRepair = true;
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            // fall through to value parser
          } else if (top.expect === 'comma_or_end') {
            if (code === 44) {
              // ','
              this.pos++;
              top.expect = 'value';
              continue;
            }
            if (code === 93) {
              // ']'
              this.pos++;
              this.closeTopContainer();
              continue;
            }
            // Missing comma recovery before next element
            top.repaired = true;
            this.hadRepair = true;
            top.expect = 'value';
            continue;
          }
        }
      }

      // 6. Expecting a JSON value (at root, object value, or array element)
      const valuePath = this.computeNextValuePath();

      if (code === 123) {
        // '{'
        this.pos++;
        this.frames.push({
          kind: 'object',
          path: valuePath,
          expect: 'key_or_end',
          entries: [],
          keyIndex: new Map(),
          childrenSize: 0,
          currentKey: null,
          pendingKey: null,
          repaired: false,
        });
        continue;
      }

      if (code === 91) {
        // '['
        this.pos++;
        this.frames.push({
          kind: 'array',
          path: valuePath,
          expect: 'value_or_end',
          items: [],
          childrenSize: 0,
          repaired: false,
        });
        continue;
      }

      if (code === 34) {
        // '"'
        this.pos++;
        const start = this.pos;
        while (this.pos < len) {
          const c = buf.charCodeAt(this.pos);
          if (c === 34 || c === 92) {
            break;
          }
          this.pos++;
        }
        if (this.pos < len && buf.charCodeAt(this.pos) === 34) {
          const value = buf.slice(start, this.pos);
          this.pos++;
          this.attachCompletedValue({
            kind: 'string',
            path: valuePath,
            value,
            status: 'complete',
            size: 1,
          });
          continue;
        }
        const decoded = this.pos > start ? buf.slice(start, this.pos) : '';
        const isBackslash = this.pos < len;
        if (isBackslash) {
          this.pos++;
        }
        this.activeToken = {
          kind: 'string',
          target: 'value',
          path: valuePath,
          decoded,
          escapeState: isBackslash ? 'backslash' : 'none',
          unicodeBuf: '',
          repaired: false,
        };
        continue;
      }

      if (code === 45 || (code >= 48 && code <= 57)) {
        // '-' or '0'..'9'
        const start = this.pos;
        this.pos++;
        while (this.pos < len && isNumberChar(buf.charCodeAt(this.pos))) {
          this.pos++;
        }
        const raw = buf.slice(start, this.pos);
        if (this.pos >= len) {
          this.activeToken = {
            kind: 'number',
            path: valuePath,
            raw,
            repaired: false,
          };
          return;
        }
        const node = parseNumberToken(
          raw,
          valuePath,
          isValidJsonNumber(raw) ? 'complete' : 'repaired',
        );
        if (node.status === 'repaired') {
          this.hadRepair = true;
        }
        this.attachCompletedValue(node);
        continue;
      }

      if (code === 116) {
        // 't' -> true
        if (buf.startsWith('true', this.pos)) {
          this.pos += 4;
          this.attachCompletedValue(makeLiteralNode('true', 'true', valuePath, 'complete'));
          continue;
        }
        this.pos++;
        this.activeToken = {
          kind: 'literal',
          target: 'true',
          path: valuePath,
          raw: 't',
          repaired: false,
        };
        continue;
      }

      if (code === 102) {
        // 'f' -> false
        if (buf.startsWith('false', this.pos)) {
          this.pos += 5;
          this.attachCompletedValue(makeLiteralNode('false', 'false', valuePath, 'complete'));
          continue;
        }
        this.pos++;
        this.activeToken = {
          kind: 'literal',
          target: 'false',
          path: valuePath,
          raw: 'f',
          repaired: false,
        };
        continue;
      }

      if (code === 110) {
        // 'n' -> null
        if (buf.startsWith('null', this.pos)) {
          this.pos += 4;
          this.attachCompletedValue(makeLiteralNode('null', 'null', valuePath, 'complete'));
          continue;
        }
        this.pos++;
        this.activeToken = {
          kind: 'literal',
          target: 'null',
          path: valuePath,
          raw: 'n',
          repaired: false,
        };
        continue;
      }

      // Unexpected character where a value is expected: recover without throwing
      if (top !== null && ((top.kind === 'object' && code === 125) || (top.kind === 'array' && code === 93))) {
        top.repaired = true;
        this.hadRepair = true;
        if (top.kind === 'object') {
          top.currentKey = null;
        }
        this.pos++;
        this.closeTopContainer();
        continue;
      }

      this.hadRepair = true;
      this.pos++;
    }
  }

  private trySkipLeadingFence(): 'none' | 'need_more' | 'skipped' {
    const buf = this.buffer;
    const len = buf.length;

    if (this.fenceState === 'init') {
      while (this.pos < len && isWhitespace(buf.charCodeAt(this.pos))) {
        this.pos++;
      }
      if (this.pos >= len) {
        return 'need_more';
      }
      if (buf.charCodeAt(this.pos) !== 96) {
        this.fenceState = 'none';
        return 'none';
      }
      this.fenceState = 'opening_ticks';
      this.openingTicks = 0;
    }

    if (this.fenceState === 'opening_ticks') {
      while (this.pos < len && buf.charCodeAt(this.pos) === 96 && this.openingTicks < 3) {
        this.pos++;
        this.openingTicks++;
      }
      if (this.openingTicks < 3 && this.pos >= len) {
        return 'need_more';
      }
      this.fenceState = 'opening_lang';
    }

    if (this.fenceState === 'opening_lang') {
      while (this.pos < len) {
        const c = buf.charCodeAt(this.pos);
        if (c === 10) {
          // '\n'
          this.pos++;
          this.fenceState = 'none';
          return 'skipped';
        }
        if (c === 123 || c === 91) {
          // JSON started on same line as fence
          this.fenceState = 'none';
          return 'skipped';
        }
        this.pos++;
      }
      return 'need_more';
    }

    return 'none';
  }

  private consumeStringToken(): void {
    const tok = this.activeToken as ActiveStringToken;
    const buf = this.buffer;
    const len = buf.length;

    while (this.pos < len) {
      if (tok.escapeState === 'none') {
        const start = this.pos;
        while (this.pos < len) {
          const c = buf.charCodeAt(this.pos);
          if (c === 34 || c === 92) {
            break;
          }
          this.pos++;
        }
        if (this.pos > start) {
          tok.decoded += buf.slice(start, this.pos);
        }
        if (this.pos >= len) {
          return;
        }
        const ch = buf.charCodeAt(this.pos);
        this.pos++;
        if (ch === 34) {
          // Closing '"'
          this.activeToken = null;
          if (tok.target === 'key') {
            const top = this.frames[this.frames.length - 1] as ObjectFrame;
            top.currentKey = tok.decoded;
            top.pendingKey = null;
            top.expect = 'colon';
          } else {
            const node: StringNode = {
              kind: 'string',
              path: tok.path,
              value: tok.decoded,
              status: tok.repaired ? 'repaired' : 'complete',
              size: 1,
            };
            this.attachCompletedValue(node);
          }
          return;
        }
        // ch === 92 ('\')
        tok.escapeState = 'backslash';
        continue;
      }

      if (tok.escapeState === 'backslash') {
        const esc = buf.charCodeAt(this.pos);
        this.pos++;
        switch (esc) {
          case 34: // "
            tok.decoded += '"';
            tok.escapeState = 'none';
            break;
          case 92: // \
            tok.decoded += '\\';
            tok.escapeState = 'none';
            break;
          case 47: // /
            tok.decoded += '/';
            tok.escapeState = 'none';
            break;
          case 98: // b
            tok.decoded += '\b';
            tok.escapeState = 'none';
            break;
          case 102: // f
            tok.decoded += '\f';
            tok.escapeState = 'none';
            break;
          case 110: // n
            tok.decoded += '\n';
            tok.escapeState = 'none';
            break;
          case 114: // r
            tok.decoded += '\r';
            tok.escapeState = 'none';
            break;
          case 116: // t
            tok.decoded += '\t';
            tok.escapeState = 'none';
            break;
          case 117: // u
            tok.escapeState = 'unicode';
            tok.unicodeBuf = '';
            break;
          default:
            // Tolerate unknown escape sequence
            tok.decoded += String.fromCharCode(esc);
            tok.repaired = true;
            this.hadRepair = true;
            tok.escapeState = 'none';
            break;
        }
        continue;
      }

      // tok.escapeState === 'unicode'
      const hexCode = buf.charCodeAt(this.pos);
      if (isHexDigit(hexCode)) {
        tok.unicodeBuf += buf[this.pos]!;
        this.pos++;
        if (tok.unicodeBuf.length === 4) {
          tok.decoded += String.fromCharCode(parseInt(tok.unicodeBuf, 16));
          tok.unicodeBuf = '';
          tok.escapeState = 'none';
        }
      } else {
        // Malformed \u escape: flush raw and continue without consuming current char
        tok.decoded += `u${tok.unicodeBuf}`;
        tok.unicodeBuf = '';
        tok.escapeState = 'none';
        tok.repaired = true;
        this.hadRepair = true;
      }
    }
  }

  private consumeNumberToken(): void {
    const tok = this.activeToken as ActiveNumberToken;
    const buf = this.buffer;
    const len = buf.length;
    const start = this.pos;

    while (this.pos < len && isNumberChar(buf.charCodeAt(this.pos))) {
      this.pos++;
    }
    if (this.pos > start) {
      tok.raw += buf.slice(start, this.pos);
    }

    // If we reached EOF, number may still be receiving digits -> stay active/streaming
    if (this.pos >= len) {
      return;
    }

    // Delimiter encountered -> number is complete (do NOT consume the delimiter!)
    this.activeToken = null;
    const isValidComplete = isValidJsonNumber(tok.raw);
    const node = parseNumberToken(
      tok.raw,
      tok.path,
      isValidComplete && !tok.repaired ? 'complete' : 'repaired',
    );
    if (node.status === 'repaired') {
      this.hadRepair = true;
    }
    this.attachCompletedValue(node);
  }

  private consumeLiteralToken(): void {
    const tok = this.activeToken as ActiveLiteralToken;
    const buf = this.buffer;
    const len = buf.length;

    while (this.pos < len && tok.raw.length < tok.target.length) {
      const ch = buf[this.pos]!;
      const expected = tok.target[tok.raw.length]!;
      if (ch === expected) {
        tok.raw += ch;
        this.pos++;
      } else {
        // Malformed literal (e.g. "truX"): complete as repaired without consuming unexpected delimiter
        tok.repaired = true;
        this.hadRepair = true;
        this.activeToken = null;
        this.attachCompletedValue(
          makeLiteralNode(tok.target, tok.raw, tok.path, 'repaired'),
        );
        return;
      }
    }

    if (tok.raw.length === tok.target.length) {
      this.activeToken = null;
      this.attachCompletedValue(
        makeLiteralNode(
          tok.target,
          tok.raw,
          tok.path,
          tok.repaired ? 'repaired' : 'complete',
        ),
      );
    }
  }

  private computeNextValuePath(): string {
    if (this.frames.length === 0) {
      return ROOT_PATH;
    }
    const top = this.frames[this.frames.length - 1]!;
    if (top.kind === 'object') {
      return formatObjectChildPath(top.path, top.currentKey ?? '');
    }
    return formatArrayChildPath(top.path, top.items.length);
  }

  private closeTopContainer(): void {
    const frame = this.frames.pop()!;
    const status: NodeStatus = frame.repaired ? 'repaired' : 'complete';
    if (frame.kind === 'object') {
      const node: ObjectNode = {
        kind: 'object',
        path: frame.path,
        entries: frame.entries,
        status,
        size: 1 + frame.childrenSize,
      };
      this.attachCompletedValue(node);
    } else {
      const node: ArrayNode = {
        kind: 'array',
        path: frame.path,
        items: frame.items,
        status,
        size: 1 + frame.childrenSize,
      };
      this.attachCompletedValue(node);
    }
  }

  private attachCompletedValue(node: JsonNode): void {
    if (this.frames.length === 0) {
      this.rootNode = node;
      this.rootDone = true;
      return;
    }

    const parent = this.frames[this.frames.length - 1]!;
    if (parent.kind === 'object') {
      const key = parent.currentKey ?? '';
      const existingIdx = parent.keyIndex.get(key);
      if (existingIdx !== undefined) {
        parent.childrenSize -= parent.entries[existingIdx]!.node.size;
        parent.entries[existingIdx] = { key, node };
      } else {
        parent.keyIndex.set(key, parent.entries.length);
        parent.entries.push({ key, node });
      }
      parent.childrenSize += node.size;
      parent.currentKey = null;
      parent.expect = 'comma_or_end';
    } else {
      parent.items.push(node);
      parent.childrenSize += node.size;
      parent.expect = 'comma_or_end';
    }
  }
}

/**
 * Stateless convenience helper for parsing a complete or partial JSON string.
 * For repeated streaming updates, prefer keeping a `StreamingJsonParser` instance
 * (or calling `parser.update(partial)`) to avoid re-parsing completed prefixes.
 */
export function parseStreamingJson(
  input: string,
  options: ParseStreamingOptions = {},
): ParseResult {
  const parser = new StreamingJsonParser();
  const result = parser.append(input);
  if (options.isStreaming === false) {
    return parser.finish();
  }
  return result;
}
