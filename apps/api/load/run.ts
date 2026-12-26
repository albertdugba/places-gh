import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { monitorDatabase } from './db-monitor';
import { pick, seededRandom } from './random';
import { samplePlaces } from './sample';
import { SCENARIO_NAMES, SCENARIOS, type ScenarioName, weightedDeck } from './scenarios';
import { type Outcome, summarize, summarizeBy } from './stats';
import { assertSafeTarget } from './target';

type Stage = { name: string; rps: number; seconds: number };
type Shot = { scenario: ScenarioName; path: string; client: string };

const { values: args } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3900' },
    stages: { type: 'string', default: 'warm:10x5,ramp1:20x8,ramp2:40x8,sustained:40x20,spike:120x5,recovery:20x10' },
    only: { type: 'string' },
    reuse: { type: 'string', default: '0' },
    clients: { type: 'string', default: '5000' },
    seed: { type: 'string', default: '1' },
    out: { type: 'string' },
  },
});

const TIMEOUT_MS = 10_000;
const MAX_RPS = 1000;
const MAX_SECONDS = 180;
const HOT_PATHS = 25;

function parseStage(text: string): Stage {
  const [, name, rps, seconds] = text.match(/^([\w-]+):(\d+)x(\d+)$/) ?? [];
  if (!name) throw new Error(`Bad stage "${text}". Use name:RPSxSECONDS.`);

  return { name, rps: Number(rps), seconds: Number(seconds) };
}

function assertBounded(stages: Stage[]) {
  const seconds = stages.reduce((sum, stage) => sum + stage.seconds, 0);
  const isTooMuch = seconds > MAX_SECONDS || stages.some((stage) => stage.rps > MAX_RPS);

  if (isTooMuch) throw new Error(`Keep runs under ${MAX_SECONDS} s and ${MAX_RPS} requests a second.`);
}

function parseScenarios(only: string | undefined): ScenarioName[] {
  const names = only ? only.split(',') : SCENARIO_NAMES;
  const unknown = names.find((name) => !(name in SCENARIOS));
  if (unknown) throw new Error(`Unknown scenario "${unknown}". Known: ${SCENARIO_NAMES.join(', ')}`);

  return names as ScenarioName[];
}

const stages = args.stages.split(',').map(parseStage);
const random = seededRandom(Number(args.seed));
const deck = weightedDeck(parseScenarios(args.only));
const outcomes: Outcome[] = [];

assertBounded(stages);
assertSafeTarget(args.base);

const sample = await samplePlaces(args.base, random);

const clientAddress = () => {
  const client = Math.floor(random() * Number(args.clients));
  return `10.${client >> 16}.${(client >> 8) & 255}.${client & 255}`;
};

function freshShot(): Omit<Shot, 'client'> {
  const scenario = pick(deck, random);
  return { scenario, path: SCENARIOS[scenario].path(sample, random) };
}

const hotShots = Array.from({ length: HOT_PATHS }, freshShot);

const nextShot = (): Shot => ({ ...(random() < Number(args.reuse) ? pick(hotShots, random) : freshShot()), client: clientAddress() });

const apiKeys = process.env.LOAD_API_KEYS?.split(',') ?? [];

function requestHeaders(client: string): Record<string, string> {
  return { 'X-Forwarded-For': client, ...(apiKeys.length ? { Authorization: `Bearer ${pick(apiKeys, random)}` } : {}) };
}

async function send(shot: Shot): Promise<Pick<Outcome, 'status' | 'cache'>> {
  try {
    const response = await fetch(args.base + shot.path, {
      headers: requestHeaders(shot.client),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.arrayBuffer();
    return { status: response.status, cache: response.headers.get('x-cache') };
  } catch (error) {
    return { status: (error as Error).name === 'TimeoutError' ? 'timeout' : 'network', cache: null };
  }
}

async function fire(stage: string, dueAt: number) {
  const shot = nextShot();
  const result = await send(shot);
  outcomes.push({ ...result, scenario: shot.scenario, stage, ms: performance.now() - dueAt });
}

async function runStage(stage: Stage) {
  const startedAt = performance.now();
  const shots: Promise<void>[] = [];

  for (let index = 0; index < stage.rps * stage.seconds; index++) {
    const dueAt = startedAt + (index * 1000) / stage.rps;
    const wait = dueAt - performance.now();
    if (wait > 1) await sleep(wait);
    shots.push(fire(stage.name, dueAt));
  }

  return shots;
}

const stopMonitor = process.env.LOAD_DATABASE_URL ? monitorDatabase(process.env.LOAD_DATABASE_URL) : undefined;
const pending: Promise<void>[] = [];
for (const stage of stages) pending.push(...(await runStage(stage)));
await Promise.all(pending);

const report = {
  args: { base: args.base, stages: args.stages, only: args.only ?? 'all', reuse: args.reuse, seed: args.seed },
  overall: summarize(outcomes),
  by_stage: summarizeBy(outcomes, 'stage'),
  by_scenario: summarizeBy(outcomes, 'scenario'),
  database: await stopMonitor?.(),
};

console.table({ overall: report.overall });
console.table(report.by_stage);
console.table(report.by_scenario);
console.log(report.database ?? 'Set LOAD_DATABASE_URL to watch database connections.');
if (args.out) await writeFile(args.out, `${JSON.stringify(report, null, 2)}\n`);
