// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JsonInspector } from '../src/index.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('<JsonInspector />', () => {
  it('renders static JS values with inline previews and semantic decorators', () => {
    render(
      <JsonInspector
        expandDepth={2}
        value={{
          id: 'usr_1',
          website: 'https://jsonpulse.dev',
          accent: '#7c3aed',
          createdAt: '2026-12-12T19:28:05Z',
          nested: { a: 1, b: 2, c: 3, d: 4 },
        }}
      />,
    );

    expect(screen.getByText('Ready')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://jsonpulse.dev' })).toBeTruthy();
    expect(screen.getByText('#7c3aed')).toBeTruthy();
    expect(screen.getByText('2026-12-12T19:28:05Z')).toBeTruthy();
    // nested is at depth 1 (expanded because expandDepth=2) -> its children are visible
    expect(screen.getByText('a')).toBeTruthy();
  });

  it('streams incomplete partial JSON live and highlights newly added keys without crashing', () => {
    const { rerender } = render(
      <JsonInspector partial='{"tool": "search_docs", "query": "React 19' />,
    );

    expect(screen.getByText('Streaming')).toBeTruthy();
    expect(screen.getByText('React 19')).toBeTruthy();

    rerender(
      <JsonInspector partial='{"tool": "search_docs", "query": "React 19 streaming", "limit": 10}' />,
    );

    expect(screen.getByText('Ready')).toBeTruthy();
    expect(screen.getByText('React 19 streaming')).toBeTruthy();
    const limitRow = document.querySelector('[data-jp-path="$.limit"]');
    expect(limitRow?.getAttribute('data-jp-diff')).toBe('added');
    // Streaming string append should not fire noisy 'updated' flash
    const queryRow = document.querySelector('[data-jp-path="$.query"]');
    expect(queryRow?.getAttribute('data-jp-diff')).toBeNull();
  });

  it('flashes mutated completed values and clears flash after flashDurationMs', () => {
    vi.useFakeTimers();

    const { rerender } = render(
      <JsonInspector
        value={{ count: 1, status: 'idle' }}
        flashDurationMs={500}
      />,
    );

    rerender(
      <JsonInspector
        value={{ count: 2, status: 'idle' }}
        flashDurationMs={500}
      />,
    );

    const countRow = document.querySelector('[data-jp-path="$.count"]');
    const statusRow = document.querySelector('[data-jp-path="$.status"]');
    expect(countRow?.getAttribute('data-jp-diff')).toBe('updated');
    expect(statusRow?.getAttribute('data-jp-diff')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(550);
    });

    expect(countRow?.getAttribute('data-jp-diff')).toBeNull();
  });

  it('virtualizes large trees to render only a small bounded window of DOM nodes', () => {
    const bigArray = Array.from({ length: 5000 }, (_, i) => ({ id: i }));
    const onStats = vi.fn();

    render(
      <JsonInspector
        value={bigArray}
        expandDepth={1}
        height={240}
        rowHeight={24}
        overscan={5}
        onStatsChange={onStats}
      />,
    );

    const renderedRows = document.querySelectorAll('[role="treeitem"]');
    // Viewport 240px / 24px = 10 visible + overscan 5 = ~15 DOM rows out of 5,001 visible rows!
    expect(renderedRows.length).toBeGreaterThan(0);
    expect(renderedRows.length).toBeLessThan(30);
    expect(onStats).toHaveBeenCalledWith(
      expect.objectContaining({
        visibleRows: 5001,
        renderedRows: renderedRows.length,
      }),
    );
  });

  it('supports DevTools keyboard navigation (arrows, collapse/expand, parent jump, c copy, p JSONPath)', () => {
    const onCopyValue = vi.fn();
    const onCopyPath = vi.fn();

    render(
      <JsonInspector
        expandDepth={1}
        value={{
          user: { name: 'Ada', role: 'admin' },
          active: true,
        }}
        onCopyValue={onCopyValue}
        onCopyPath={onCopyPath}
      />,
    );

    const tree = screen.getByRole('tree');
    tree.focus();

    // Down -> root '$'
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    expect(document.querySelector('[data-jp-path="$"]')?.getAttribute('aria-selected')).toBe('true');

    // Down -> '$.user' (collapsed because expandDepth=1)
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    expect(document.querySelector('[data-jp-path="$.user"]')?.getAttribute('aria-selected')).toBe('true');
    expect(document.querySelector('[data-jp-path="$.user"]')?.getAttribute('aria-expanded')).toBe('false');

    // Right -> expands '$.user'
    fireEvent.keyDown(tree, { key: 'ArrowRight' });
    expect(document.querySelector('[data-jp-path="$.user"]')?.getAttribute('aria-expanded')).toBe('true');

    // Right again -> moves into first child '$.user.name'
    fireEvent.keyDown(tree, { key: 'ArrowRight' });
    expect(document.querySelector('[data-jp-path="$.user.name"]')?.getAttribute('aria-selected')).toBe('true');

    // 'c' copies value, 'p' copies JSONPath
    fireEvent.keyDown(tree, { key: 'c' });
    expect(onCopyValue).toHaveBeenCalledWith('Ada', '$.user.name');

    fireEvent.keyDown(tree, { key: 'p' });
    expect(onCopyPath).toHaveBeenCalledWith('$.user.name');

    // Left on leaf -> jumps to parent '$.user'
    fireEvent.keyDown(tree, { key: 'ArrowLeft' });
    expect(document.querySelector('[data-jp-path="$.user"]')?.getAttribute('aria-selected')).toBe('true');

    // Left on expanded parent -> collapses '$.user'
    fireEvent.keyDown(tree, { key: 'ArrowLeft' });
    expect(document.querySelector('[data-jp-path="$.user"]')?.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens search on `/`, auto-expands collapsed branches to reveal deep matches, and cycles matches', () => {
    render(
      <JsonInspector
        expandDepth={1}
        value={{
          first: { deep: { secret: 'needle_one' } },
          second: { deep: { secret: 'needle_two' } },
        }}
      />,
    );

    const tree = screen.getByRole('tree');
    // Deep nodes are initially collapsed
    expect(document.querySelector('[data-jp-path="$.first.deep.secret"]')).toBeNull();

    // Press `/` to open search bar
    fireEvent.keyDown(tree, { key: '/' });
    const searchInput = screen.getByRole('textbox', {
      name: /search json keys and values/i,
    });

    fireEvent.change(searchInput, { target: { value: 'needle' } });

    expect(screen.getByText('1 / 2')).toBeTruthy();
    // Ancestors of first match auto-expanded!
    expect(document.querySelector('[data-jp-path="$.first.deep.secret"]')).toBeTruthy();

    // Press Enter -> jumps to second match and auto-expands its collapsed ancestors!
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(screen.getByText('2 / 2')).toBeTruthy();
    expect(document.querySelector('[data-jp-path="$.second.deep.secret"]')).toBeTruthy();

    // Escape closes search
    fireEvent.keyDown(searchInput, { key: 'Escape' });
    expect(screen.queryByRole('search')).toBeNull();
  });

  it('supports long-string preview popover and custom renderValue escape hatch', () => {
    const longText = 'A'.repeat(200);
    render(
      <JsonInspector
        value={{
          prompt: longText,
          score: 99,
        }}
        renderValue={(node) =>
          node.kind === 'number' ? <span data-testid="custom-score">SCORE:{node.value}</span> : undefined
        }
      />,
    );

    expect(screen.getByTestId('custom-score').textContent).toBe('SCORE:99');

    const expandBtn = screen.getByRole('button', { name: /\+200 chars/i });
    fireEvent.click(expandBtn);
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain(longText);

    fireEvent.click(screen.getByRole('button', { name: /close string preview/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('preserves exact 1-to-1 search highlight indices in multiline strings with control characters', () => {
    render(
      <JsonInspector
        value={{
          note: 'line1\n\n  \t  target_a\r\n   target_b',
        }}
      />,
    );

    const tree = screen.getByRole('tree');
    fireEvent.keyDown(tree, { key: '/' });
    const searchInput = screen.getByRole('textbox', {
      name: /search json keys and values/i,
    });
    fireEvent.change(searchInput, { target: { value: 'target' } });

    const marks = Array.from(document.querySelectorAll('mark.jp-match'));
    expect(marks).toHaveLength(2);
    expect(marks.map((m) => m.textContent)).toEqual(['target', 'target']);

    const noteRow = document.querySelector('[data-jp-path="$.note"]');
    expect(noteRow?.textContent).toContain('↵');
    expect(noteRow?.textContent).toContain('␍');
    expect(noteRow?.textContent).toContain('⇥');
  });

  it('sorts object keys alphabetically when sortKeys is enabled', () => {
    render(
      <JsonInspector
        sortKeys
        expandDepth={3}
        value={{
          zebra: 1,
          alpha: { b: 2, a: 1 },
          middle: 3,
        }}
      />,
    );

    const paths = Array.from(document.querySelectorAll('[role="treeitem"]')).map((el) =>
      el.getAttribute('data-jp-path'),
    );
    expect(paths).toEqual([
      '$',
      '$.alpha',
      '$.alpha.a',
      '$.alpha.b',
      '$.middle',
      '$.zebra',
    ]);
  });

  it('copies full formatted JSON from the toolbar Copy button and shows Copied JSON toast', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const onCopyValue = vi.fn();
    const payload = { hello: 'world', count: 3 };

    const { rerender } = render(
      <JsonInspector value={payload} onCopyValue={onCopyValue} />,
    );

    const copyBtn = screen.getByRole('button', { name: 'Copy' });
    expect((copyBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(copyBtn);

    expect(writeText).toHaveBeenCalledWith(JSON.stringify(payload, null, 2));
    expect(onCopyValue).toHaveBeenCalledWith(payload, '$');
    expect(screen.getByRole('status').textContent).toBe('Copied JSON');

    rerender(<JsonInspector partial="" />);
    expect((screen.getByRole('button', { name: 'Copy' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('focuses the viewport when clicking a row, but not when clicking a link or popover button', () => {
    const onCopyPath = vi.fn();
    render(
      <JsonInspector
        expandDepth={2}
        value={{
          first: 'one',
          website: 'https://jsonpulse.dev',
          long: 'X'.repeat(200),
        }}
        onCopyPath={onCopyPath}
      />,
    );

    const tree = screen.getByRole('tree');
    expect(document.activeElement).not.toBe(tree);

    // Clicking a row selects it and focuses `.jp-viewport` so shortcuts work immediately
    const firstRow = document.querySelector('[data-jp-path="$.first"]')!;
    fireEvent.click(firstRow);
    expect(document.activeElement).toBe(tree);

    fireEvent.keyDown(tree, { key: 'p' });
    expect(onCopyPath).toHaveBeenCalledWith('$.first');

    // Clicking a link should not steal focus onto `.jp-viewport`
    tree.blur();
    expect(document.activeElement).not.toBe(tree);
    fireEvent.click(screen.getByRole('link', { name: 'https://jsonpulse.dev' }));
    expect(document.activeElement).not.toBe(tree);

    // Clicking the string inspect popover button should not focus `.jp-viewport`
    fireEvent.click(screen.getByRole('button', { name: /\+200 chars/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(document.activeElement).not.toBe(tree);
  });

  it('pauses followStream when user scrolls up and resumes when scrolling back to bottom', () => {
    const makeStream = (count: number) =>
      `[${Array.from({ length: count }, (_, i) => `"item_${i}"`).join(',')}, "streaming_tail`;

    const { rerender } = render(
      <JsonInspector
        partial={makeStream(12)}
        followStream
        expandDepth={2}
        height={120}
        rowHeight={24}
      />,
    );

    const tree = screen.getByRole('tree');
    Object.defineProperty(tree, 'clientHeight', { value: 120, configurable: true });

    // Advance stream: followStream scrolls down toward the active streaming item
    rerender(
      <JsonInspector
        partial={makeStream(20)}
        followStream
        expandDepth={2}
        height={120}
        rowHeight={24}
      />,
    );
    const followedTop = tree.scrollTop;
    expect(followedTop).toBeGreaterThan(200);

    // User scrolls up manually -> followStream pauses
    tree.scrollTop = 24;
    fireEvent.scroll(tree);

    rerender(
      <JsonInspector
        partial={makeStream(30)}
        followStream
        expandDepth={2}
        height={120}
        rowHeight={24}
      />,
    );
    expect(tree.scrollTop).toBe(24);

    // User scrolls back to bottom -> followStream resumes
    // 32 rows (root + 30 items + streaming tail) * 24px = 768px; bottom scrollTop = 768 - 120 = 648
    tree.scrollTop = 648;
    fireEvent.scroll(tree);

    rerender(
      <JsonInspector
        partial={makeStream(40)}
        followStream
        expandDepth={2}
        height={120}
        rowHeight={24}
      />,
    );
    expect(tree.scrollTop).toBeGreaterThan(648);
  });

  it('resets selectedPath cleanly when switching documents if selected path disappears', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <JsonInspector
        value={{ oldKey: 'alpha', shared: 1 }}
        onSelect={onSelect}
      />,
    );

    const oldRow = document.querySelector('[data-jp-path="$.oldKey"]')!;
    fireEvent.click(oldRow);
    expect(oldRow.getAttribute('aria-selected')).toBe('true');

    rerender(
      <JsonInspector
        value={{ brandNew: 'beta' }}
        onSelect={onSelect}
      />,
    );

    expect(onSelect).toHaveBeenLastCalledWith(null, null);
    expect(document.querySelector('[aria-selected="true"]')).toBeNull();

    // Keyboard navigation still works cleanly from the top of the new document
    const tree = screen.getByRole('tree');
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    expect(document.querySelector('[data-jp-path="$"]')?.getAttribute('aria-selected')).toBe('true');
  });
});
