import { parseArgs } from 'node:util';
import { seededRandom } from './random';
import { samplePlaces } from './sample';
import { SCENARIO_NAMES, SCENARIOS } from './scenarios';
import { assertSafeTarget } from './target';

type Answer = { status: number; body: string };

const { values: args } = parseArgs({
  options: {
    before: { type: 'string', default: 'http://localhost:3900' },
    after: { type: 'string', default: 'http://localhost:3901' },
    each: { type: 'string', default: '40' },
    seed: { type: 'string', default: '7' },
  },
});

const FIXED_PATHS = [
  '/v1/places?q=st&limit=100',
  '/v1/places?q=school&limit=100',
  '/v1/places?q=icgc%20osu&limit=100',
  '/v1/places?q=church%20of%20pentecost%20kasoa&limit=100',
  '/v1/places?q=100%25&limit=100',
  '/v1/places?q=bank&near=5.6037,-0.187&radius=5000&limit=100',
  '/v1/places?q=school&include_unverified=true&limit=100',
  '/v1/places?category=education&region=ashanti&limit=100',
  '/v1/places?category=business.coworking&limit=100',
  '/v1/churches?denomination=icgc&limit=100',
  '/v1/banks?bank=ecobank&limit=100',
  '/v1/places?include_unverified=true&limit=100',
  '/v1/places?has_image=true&limit=100',
];

assertSafeTarget(args.before);
assertSafeTarget(args.after);

async function ask(base: string, path: string, client: number): Promise<Answer> {
  const response = await fetch(base + path, { headers: { 'X-Forwarded-For': `10.254.${client >> 8}.${client & 255}` } });
  return { status: response.status, body: await response.text() };
}

const random = seededRandom(Number(args.seed));
const sample = await samplePlaces(args.before, random);
const generated = SCENARIO_NAMES.flatMap((name) =>
  Array.from({ length: Number(args.each) }, () => SCENARIOS[name].path(sample, random)),
);
const paths = [...new Set([...FIXED_PATHS, ...generated])];
const different: string[] = [];

for (const [client, path] of paths.entries()) {
  const [before, after] = await Promise.all([ask(args.before, path, client), ask(args.after, path, client)]);
  if (before.status !== after.status || before.body !== after.body) different.push(`${before.status}→${after.status} ${path}`);
}

console.log(`${paths.length - different.length} of ${paths.length} answers are identical.`);
if (different.length) console.log(different.join('\n'));
process.exitCode = different.length ? 1 : 0;
