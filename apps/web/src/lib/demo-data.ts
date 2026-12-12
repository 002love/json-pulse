export const AI_TOOL_CALL_PAYLOAD = {
  id: 'call_01JRX9K2M4N8',
  model: 'claude-sonnet-4-5',
  createdAt: '2026-12-12T20:14:38.412Z',
  status: 'streaming_complete',
  tool: {
    name: 'mcp.postgres.analyze_slow_queries',
    server: 'prod-eu-central',
    docsUrl: 'https://json-pulse.dentry.rocks/llms.txt',
    accentColor: '#3b82f6',
  },
  arguments: {
    database: 'analytics_prod',
    windowMinutes: 30,
    minDurationMs: 250,
    includeExplainPlan: true,
    filters: ['events', 'tool_invocations', 'embeddings'],
  },
  steps: [
    {
      step: 1,
      action: 'fetch_pg_stat_statements',
      durationMs: 42.8,
      rowsScanned: 18420,
      cacheHitRatio: 0.984,
    },
    {
      step: 2,
      action: 'rank_bottlenecks',
      query: 'SELECT tool_name, percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms) FROM tool_invocations WHERE created_at > now() - interval \'30 minutes\' GROUP BY 1;',
      severityColor: '#f59e0b',
      recommendation:
        'Add partial composite index (tool_name, created_at DESC) WHERE status = \'ok\'.\nEstimated p95 latency reduction: 412ms -> 19ms across 120k req/min.',
    },
  ],
  usage: {
    inputTokens: 1420,
    outputTokens: 386,
    cachedTokens: 960,
    costUsd: 0.0064,
  },
};

// Wrapped in a streamed LLM markdown fence to show automatic fence stripping in real time
export const AI_TOOL_CALL_RAW_STREAM = `\`\`\`json\n${JSON.stringify(AI_TOOL_CALL_PAYLOAD, null, 2)}\n\`\`\``;

export interface StressItem {
  id: string;
  type: 'tool_call' | 'message';
  tokens: number;
  ok: boolean;
  meta: {
    latencyMs: number;
    region: 'eu-central-1' | 'us-east-1';
    tag: string;
  };
}

export interface StressPayload {
  sessionId: string;
  total: number;
  items: StressItem[];
}

/**
 * Generates 12,000 items * 9 nodes + 4 root/container nodes = 108,004 total JSON nodes.
 * Mirrors packages/json-pulse/tests/benchmark.test.ts.
 */
export function generate100kPayload(itemCount = 12_000): {
  payload: StressPayload;
  generationMs: number;
} {
  const start = performance.now();
  const items = new Array<StressItem>(itemCount);

  for (let i = 0; i < itemCount; i++) {
    items[i] = {
      id: `evt_${i}`,
      type: i % 3 === 0 ? 'tool_call' : 'message',
      tokens: 120 + (i % 500),
      ok: i % 17 !== 0,
      meta: {
        latencyMs: Number((14.5 + (i % 90)).toFixed(1)),
        region: i % 2 === 0 ? 'eu-central-1' : 'us-east-1',
        tag: i === itemCount - 5 ? 'needle_target_999' : 'standard',
      },
    };
  }

  return {
    payload: {
      sessionId: 'sess_bench_100k',
      total: itemCount,
      items,
    },
    generationMs: performance.now() - start,
  };
}

export interface LiveFeedState {
  channel: string;
  seq: number;
  updatedAt: string;
  health: 'healthy' | 'degraded';
  accent: string;
  liveFlags: Record<string, string | number | boolean>;
  metrics: {
    rps: number;
    p95LatencyMs: number;
    activeStreams: number;
    errorRate: number;
  };
  orderbook: {
    symbol: string;
    bid: number;
    ask: number;
    spreadBps: number;
  };
  recentEvents: Array<{
    id: string;
    kind: string;
    ms: number;
  }>;
}

export function createInitialLiveState(): LiveFeedState {
  return {
    channel: 'wss://stream.dentry.rocks/v1/telemetry',
    seq: 1042,
    updatedAt: '2026-12-12T20:15:00.000Z',
    health: 'healthy',
    accent: '#22c55e',
    liveFlags: {
      streamingDiff: true,
    },
    metrics: {
      rps: 4820,
      p95LatencyMs: 21.4,
      activeStreams: 318,
      errorRate: 0.0012,
    },
    orderbook: {
      symbol: 'ETH-USDC',
      bid: 3412.45,
      ask: 3412.6,
      spreadBps: 0.44,
    },
    recentEvents: [
      { id: 'ev_1040', kind: 'tool.result', ms: 19 },
      { id: 'ev_1041', kind: 'sse.flush', ms: 12 },
      { id: 'ev_1042', kind: 'diff.commit', ms: 8 },
    ],
  };
}

const EVENT_KINDS = ['tool.result', 'sse.flush', 'diff.commit', 'mcp.call', 'cache.hit'] as const;

export function mutateLiveState(prev: LiveFeedState, tick: number): LiveFeedState {
  const nextSeq = prev.seq + 1;
  const jitter = ((tick * 37) % 19) - 9;
  const bidDelta = (((tick * 13) % 11) - 5) * 0.15;
  const nextBid = Number((prev.orderbook.bid + bidDelta).toFixed(2));
  const nextAsk = Number((nextBid + 0.15 + ((tick % 3) * 0.05)).toFixed(2));
  const spreadBps = Number((((nextAsk - nextBid) / nextBid) * 10_000).toFixed(2));
  const p95 = Number(Math.max(11.2, prev.metrics.p95LatencyMs + jitter * 0.4).toFixed(1));
  const degraded = p95 > 28;
  const appendEvent = tick % 2 === 0;

  const nextEvents = appendEvent
    ? [
        ...prev.recentEvents.slice(-5),
        {
          id: `ev_${nextSeq}`,
          kind: EVENT_KINDS[tick % EVENT_KINDS.length] ?? 'sse.flush',
          ms: 7 + ((tick * 7) % 24),
        },
      ]
    : prev.recentEvents;

  const baseDate = Date.parse('2026-12-12T20:15:00.000Z') + tick * 1400;

  return {
    ...prev,
    seq: nextSeq,
    updatedAt: new Date(baseDate).toISOString(),
    health: degraded ? 'degraded' : 'healthy',
    accent: degraded ? '#f59e0b' : '#22c55e',
    metrics: {
      rps: Math.max(2100, prev.metrics.rps + jitter * 18),
      p95LatencyMs: p95,
      activeStreams: Math.max(120, prev.metrics.activeStreams + (jitter > 0 ? 7 : -5)),
      errorRate: Number((degraded ? 0.0084 : 0.001 + (tick % 4) * 0.0002).toFixed(4)),
    },
    orderbook: {
      ...prev.orderbook,
      bid: nextBid,
      ask: nextAsk,
      spreadBps,
    },
    recentEvents: nextEvents,
  };
}

export function addKeyToLiveState(prev: LiveFeedState, keyIndex: number): LiveFeedState {
  const flagKey = `canary_feature_${keyIndex}`;
  return {
    ...prev,
    seq: prev.seq + 1,
    liveFlags: {
      ...prev.liveFlags,
      [flagKey]: keyIndex % 2 === 0 ? 'enabled' : 100 + keyIndex * 5,
    },
  };
}

export const PASTE_PRESETS = {
  unclosed: `{
  "agent": "code-reviewer",
  "status": "streaming",
  "docs": "https://github.com/002love/json-pulse",
  "accent": "#6366f1",
  "findings": [
    {
      "file": "src/parser.ts",
      "severity": "info",
      "message": "Unclosed string and missing closing brackets are repaired live without throwing`,
  fenced: `\`\`\`json
{
  "tool": "search_registry",
  "timestamp": "2026-12-12T20:18:00.000Z",
  "results": [
    { "name": "json-pulse", "gzipKb": 10.7, "deps": 0 },
    { "name": "json-pulse/core", "gzipKb": 5.9, "deps": 0 }
  ],
  "notes": "Markdown code fences from LLM outputs are stripped automatically."
}
\`\`\``,
  api: `{
  "id": "req_98a7c1",
  "ok": true,
  "region": "eu-central-1",
  "links": {
    "repository": "https://github.com/002love/json-pulse",
    "package": "https://www.npmjs.com/package/json-pulse"
  },
  "palette": {
    "added": "#22c55e",
    "updated": "#f59e0b",
    "streaming": "#3b82f6"
  },
  "trace": [
    { "span": "parse", "ms": 0.4 },
    { "span": "diff", "ms": 0.1 },
    { "span": "virtualize", "ms": 0.2 }
  ]
}`,
} as const;
