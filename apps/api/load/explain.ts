import { createDb } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import { closeDb } from '../src/lib/db';
import type { PlaceFilters } from '../src/modules/places/filters';
import { type FindOptions, findPlaces } from '../src/modules/places/repository';

const EXPLAIN_TIMEOUT_MS = 60_000;
const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1, statementTimeoutMs: EXPLAIN_TIMEOUT_MS });

type PlanNode = { 'Node Type': string; 'Index Name'?: string; 'Relation Name'?: string; Plans?: PlanNode[] };
type Plan = { Plan: PlanNode & Record<string, number>; 'Planning Time': number; 'Execution Time': number };
type QueryCase = { name: string; filters?: PlaceFilters; options: FindOptions };

const ACCRA = { lat: 5.6037, lng: -0.187 };
const KUMASI = { lat: 6.6885, lng: -1.6244 };
const RURAL = { lat: 9.9, lng: -1.9 };
const LIMIT = 21;

const CASES: QueryCase[] = [
  { name: 'q=ecobank', options: { q: 'ecobank', limit: LIMIT } },
  { name: 'q=school (common)', options: { q: 'school', limit: LIMIT } },
  { name: 'q=st (two letters)', options: { q: 'st', limit: LIMIT } },
  { name: 'q=korle-bu (alternative name)', options: { q: 'korle-bu', limit: LIMIT } },
  { name: 'q=achimotta (typo)', options: { q: 'achimotta', limit: LIMIT } },
  { name: 'q=zzqx (no match)', options: { q: 'zzqx', limit: LIMIT } },
  { name: 'q=icgc (church body)', options: { q: 'icgc', limit: LIMIT } },
  { name: 'q=church of pentecost kasoa (church + area)', options: { q: 'church of pentecost kasoa', limit: LIMIT } },
  { name: 'q=school in education', filters: { category: 'education' }, options: { q: 'school', limit: LIMIT } },
  { name: 'near Accra 500 m', options: { near: { ...ACCRA, radius: 500 }, limit: LIMIT } },
  { name: 'near Accra 2 km', options: { near: { ...ACCRA, radius: 2000 }, limit: LIMIT } },
  { name: 'near Accra 50 km', options: { near: { ...ACCRA, radius: 50_000 }, limit: LIMIT } },
  { name: 'near Kumasi 10 km, limit 100', options: { near: { ...KUMASI, radius: 10_000 }, limit: 101 } },
  { name: 'near rural 50 km', options: { near: { ...RURAL, radius: 50_000 }, limit: LIMIT } },
  { name: 'near Accra 5 km, ATMs', filters: { category: 'finance.atm' }, options: { near: { ...ACCRA, radius: 5000 }, limit: LIMIT } },
  {
    name: 'near rural 50 km, ATMs',
    filters: { category: 'finance.atm' },
    options: { near: { ...RURAL, radius: 50_000 }, limit: LIMIT },
  },
  { name: 'near Accra 5 km, q=bank', options: { near: { ...ACCRA, radius: 5000 }, q: 'bank', limit: LIMIT } },
  { name: 'first page', options: { limit: LIMIT } },
  { name: 'deep page', options: { afterId: 'gh_pl_v00000000000', limit: LIMIT } },
  { name: 'category page', filters: { category: 'education' }, options: { limit: LIMIT } },
  { name: 'rare category page', filters: { category: 'business.coworking' }, options: { limit: LIMIT } },
  { name: 'libraries page', filters: { categories: ['civic.library'] }, options: { limit: LIMIT } },
  { name: 'churches by body', filters: { category: 'religion.church', denominations: ['icgc'] }, options: { limit: LIMIT } },
  { name: 'region page', filters: { regionId: 'GH-AA' }, options: { limit: 101 } },
  { name: 'brand page', filters: { category: 'finance.bank', brand: 'ecobank' }, options: { limit: LIMIT } },
];

function indexesIn(node: PlanNode): string[] {
  const own = node['Index Name'] ? [node['Index Name']] : [];
  const scan = node['Node Type'] === 'Seq Scan' ? [`SEQ:${node['Relation Name']}`] : [];

  return [...own, ...scan, ...(node.Plans ?? []).flatMap(indexesIn)];
}

async function explain({ filters = {}, options }: QueryCase) {
  const [row] = await db.execute<{ 'QUERY PLAN': Plan[] }>(
    sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${findPlaces(filters, options).getSQL()}`,
  );

  return row!['QUERY PLAN'][0]!;
}

function summarize(name: string, plan: Plan) {
  return {
    query: name,
    plan_ms: plan['Planning Time'].toFixed(1),
    exec_ms: plan['Execution Time'].toFixed(1),
    buffers: plan.Plan['Shared Hit Blocks']! + plan.Plan['Shared Read Blocks']!,
    rows: plan.Plan['Actual Rows'],
    scans: [...new Set(indexesIn(plan.Plan))].filter((scan) => scan.includes('places') || scan.includes('place_')).join(' '),
  };
}

async function run() {
  const only = process.argv[2];
  const cases = only ? CASES.filter((item) => item.name.includes(only)) : CASES;

  if (only) {
    for (const item of cases) console.log(JSON.stringify(await explain(item), null, 1));
    return;
  }

  const rows = [];
  for (const item of cases) {
    await explain(item);
    rows.push(summarize(item.name, await explain(item)));
  }
  console.table(rows);
}

await run();
await close();
await closeDb();
