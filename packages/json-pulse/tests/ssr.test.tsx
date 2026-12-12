import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { JsonInspector } from '../src/index.js';

describe('<JsonInspector /> SSR safety (pure Node, no window/document)', () => {
  it('renders cleanly via renderToString for both value and partial streaming props', () => {
    expect(typeof window).toBe('undefined');

    const htmlValue = renderToString(
      <JsonInspector
        value={{ ok: true, items: ['alpha', 'beta'] }}
        expandDepth={2}
      />,
    );
    expect(htmlValue).toContain('role="tree"');
    expect(htmlValue).toContain('alpha');
    expect(htmlValue).toContain('beta');

    const htmlPartial = renderToString(
      <JsonInspector partial='{"tool": "search", "query": "ssr_safe' />,
    );
    expect(htmlPartial).toContain('Streaming');
    expect(htmlPartial).toContain('ssr_safe');
  });
});
