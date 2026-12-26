export type Outcome = { scenario: string; stage: string; status: number | 'timeout' | 'network'; ms: number; cache: string | null };

const percentile = (sorted: number[], fraction: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;

const count = (outcomes: Outcome[], matches: (outcome: Outcome) => boolean) => outcomes.filter(matches).length;

export function summarize(outcomes: Outcome[]) {
  const succeeded = outcomes
    .filter(({ status }) => status === 200)
    .map(({ ms }) => ms)
    .sort((a, b) => a - b);

  return {
    requests: outcomes.length,
    ok: succeeded.length,
    p50: Math.round(percentile(succeeded, 0.5)),
    p95: Math.round(percentile(succeeded, 0.95)),
    p99: Math.round(percentile(succeeded, 0.99)),
    max: Math.round(succeeded.at(-1) ?? 0),
    limited_429: count(outcomes, ({ status }) => status === 429),
    shed_503: count(outcomes, ({ status }) => status === 503),
    errors_5xx: count(outcomes, ({ status }) => typeof status === 'number' && status >= 500 && status !== 503),
    other_4xx: count(outcomes, ({ status }) => typeof status === 'number' && status >= 400 && status < 500 && status !== 429),
    timeouts: count(outcomes, ({ status }) => status === 'timeout'),
    network: count(outcomes, ({ status }) => status === 'network'),
    cache_hits: count(outcomes, ({ cache }) => cache === 'HIT'),
  };
}

export type Summary = ReturnType<typeof summarize>;

export function summarizeBy(outcomes: Outcome[], key: 'scenario' | 'stage'): Record<string, Summary> {
  const groups = Map.groupBy(outcomes, (outcome) => outcome[key]);

  return Object.fromEntries([...groups].map(([name, group]) => [name, summarize(group)]));
}
