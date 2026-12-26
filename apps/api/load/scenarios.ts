import { between, pick, type Random } from './random';
import type { Sample } from './sample';

type Scenario = { weight: number; path: (sample: Sample, random: Random) => string };

const COMMON_NAMES = ['school', 'church', 'bank', 'hospital', 'st', 'presby', 'methodist', 'police', 'total', 'gcb'];
const CHURCH_SEARCHES = ['icgc', 'icgc osu', 'church of pentecost kasoa', 'assemblies of god'];
const RADII = [500, 1000, 2000, 2000, 5000, 10_000];
const LISTS = ['schools', 'atms', 'pharmacies', 'churches', 'libraries', 'workspaces', 'hospitals', 'fuel-stations'];
const REGIONS = ['greater-accra', 'ashanti', 'northern', 'volta', 'western'];
const JITTER_DEGREES = 0.02;

const query = (path: string, params: Record<string, string | number>) =>
  `${path}?${new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))}`;

function nearbyPoint(sample: Sample, random: Random) {
  const { lat, lng } = pick(sample.points, random);
  const jitter = () => between(-JITTER_DEGREES, JITTER_DEGREES, random);

  return { lat: (lat + jitter()).toFixed(5), lng: (lng + jitter()).toFixed(5) };
}

function near(sample: Sample, random: Random) {
  const { lat, lng } = nearbyPoint(sample, random);
  return `${lat},${lng}`;
}

export const SCENARIOS = {
  place_by_id: { weight: 30, path: (sample, random) => `/v1/places/${pick(sample.ids, random)}` },
  search_name: { weight: 8, path: (sample, random) => query('/v1/places', { q: pick(sample.names, random) }) },
  search_common: { weight: 6, path: (_, random) => query('/v1/places', { q: pick(COMMON_NAMES, random) }) },
  search_alt: { weight: 3, path: (sample, random) => query('/v1/places', { q: pick(sample.altNames, random).slice(0, 100) }) },
  search_church: { weight: 3, path: (_, random) => query('/v1/places', { q: pick(CHURCH_SEARCHES, random) }) },
  nearby: { weight: 18, path: (sample, random) => query('/v1/places', { near: near(sample, random), radius: pick(RADII, random) }) },
  nearby_filtered: {
    weight: 6,
    path: (sample, random) => query('/v1/atms', { near: near(sample, random), radius: pick(RADII, random) }),
  },
  nearby_50km: { weight: 1, path: (sample, random) => query('/v1/places', { near: near(sample, random), radius: 50_000 }) },
  where: { weight: 10, path: (sample, random) => query('/v1/where', nearbyPoint(sample, random)) },
  list_page: {
    weight: 8,
    path: (sample, random) => query('/v1/places', { limit: 50, cursor: Buffer.from(pick(sample.ids, random)).toString('base64url') }),
  },
  list_filtered: { weight: 7, path: (_, random) => query(`/v1/${pick(LISTS, random)}`, { region: pick(REGIONS, random) }) },
} satisfies Record<string, Scenario>;

export type ScenarioName = keyof typeof SCENARIOS;

export const SCENARIO_NAMES = Object.keys(SCENARIOS) as ScenarioName[];

export function weightedDeck(names: readonly ScenarioName[]): ScenarioName[] {
  return names.flatMap((name) => Array<ScenarioName>(SCENARIOS[name].weight).fill(name));
}
