// Ministry of Health list of health facilities (about 2016), published on
// data.gov.gh under CC BY 4.0. This 2019 copy already drops ~870 points the
// older copy had, mostly district placeholders and geocoder guesses; of the
// rest, only points we can check against their town are kept.
import { createHash } from 'node:crypto';
import { createDb, type LngLat, localities } from '@placesgh/db';
import { parse } from 'csv-parse/sync';
import { defineSource, type SourceRecord } from '../define-source';
import { metresBetween } from '../geo';
import { classifyHealth, hospitalEmergency, type Ownership } from './classify-health';
import { lookup } from './rules';

const CSV_URL = 'https://data.gov.gh/sites/default/files/Health%20Facility%20in%20Ghana.csv';
const DATASET_URL = 'https://data.gov.gh/dataset/health-facility-ghana';

// A point further than this from the town the list names is more likely wrong than the town.
const MAX_KM_FROM_TOWN = 10;

// An RCH (reproductive and child health) unit this close to another facility is part of it.
const RCH_UNIT_WITHIN_M = 100;

type Row = {
  Region: string;
  District: string;
  FacilityName: string;
  Type: string;
  Town: string;
  Ownership: string;
  Latitude: string;
  Longitude: string;
};

export type Facility = { row: Row; name: string; town: string; location: LngLat };

type Town = { name: string; location: LngLat };

// Directorates, training schools and research centres are offices, not places to get care.
const CATEGORY_BY_TYPE: Record<string, string> = {
  clinic: 'health.clinic',
  'health centre': 'health.clinic',
  rch: 'health.clinic',
  chps: 'health.chps',
  cphs: 'health.chps',
  'maternity home': 'health.maternity',
  polyclinic: 'health.polyclinic',
};

// A clinic in the list can still be a dental or eye clinic by name.
const NAMED_KINDS_OF_CLINIC = new Set([
  'health.chps',
  'health.maternity',
  'health.polyclinic',
  'health.dentist',
  'health.eye_clinic',
  'health.laboratory',
]);

const OWNERSHIP_BY_LIST: Record<string, Ownership> = {
  government: 'government',
  'quasi-government': 'quasi_government',
  chag: 'mission',
  islamic: 'mission',
  private: 'private',
};

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

const lowerKey = (text: string) => tidy(text).toLowerCase();

// "Madina (Old Road)" is the town Madina.
export const townName = (town: string) => lowerKey(town.replace(/\(.*?\)/g, ''));

export function categoryOf(type: string, name: string): string | null {
  if (/hospital/i.test(type)) return 'health.hospital';

  const category = lookup(CATEGORY_BY_TYPE, lowerKey(type));
  if (category !== 'health.clinic') return category ?? null;

  const byName = classifyHealth({}, name);

  return byName && NAMED_KINDS_OF_CLINIC.has(byName) ? byName : category;
}

function attributesOf(row: Row, name: string, category: string) {
  const attributes: Record<string, unknown> = { facility_type: tidy(row.Type) };
  const ownership = lookup(OWNERSHIP_BY_LIST, lowerKey(row.Ownership));

  if (ownership) Object.assign(attributes, { ownership, ownership_from: 'moh_list' });

  if (category === 'health.hospital') {
    const emergency = hospitalEmergency({}, `${name} (${row.Type})`);
    if (emergency)
      Object.assign(attributes, { emergency: emergency.emergency, emergency_from: emergency.from });
  }

  return attributes;
}

function toFacility(row: Row): Facility | null {
  const location = { lat: Number(row.Latitude), lng: Number(row.Longitude) };

  if (!row.Latitude || !row.Longitude || !Number.isFinite(location.lat) || !Number.isFinite(location.lng)) {
    return null;
  }

  return { row, name: tidy(row.FacilityName), town: townName(row.Town), location };
}

// The list has no ids, so a facility is known by where the list says it is.
const sourceIdOf = (row: Row) =>
  createHash('sha1')
    .update([row.Region, row.District, row.FacilityName, row.Town].map(lowerKey).join('|'))
    .digest('hex')
    .slice(0, 16);

function toRecord(facility: Facility, category: string): SourceRecord {
  const { row, name, location } = facility;

  return {
    sourceId: sourceIdOf(row),
    name,
    category,
    location,
    attributes: attributesOf(row, name, category),
    license: 'CC-BY-4.0',
    url: DATASET_URL,
    raw: { ...row, FacilityName: name },
  };
}

// A point given to facilities in different towns is a placeholder, not a facility.
export function placeholderPoints(facilities: Facility[]): Set<string> {
  const townsByPoint = new Map<string, Set<string>>();

  for (const { row, town } of facilities) {
    const point = `${row.Latitude},${row.Longitude}`;
    townsByPoint.set(point, (townsByPoint.get(point) ?? new Set()).add(town));
  }

  return new Set([...townsByPoint].filter(([, towns]) => towns.size > 1).map(([point]) => point));
}

// The list repeats some facilities, and lists RCH units inside hospitals and
// health centres as facilities of their own.
export function setAside(facilities: Facility[]): Map<Facility, string> {
  const reasons = new Map<Facility, string>();
  const seen = new Set<string>();

  for (const facility of facilities) {
    const key = `${lowerKey(facility.name)}@${facility.row.Latitude},${facility.row.Longitude}`;

    if (seen.has(key)) reasons.set(facility, 'listed twice');
    seen.add(key);
  }

  const isRch = (facility: Facility) => lowerKey(facility.row.Type) === 'rch';
  const others = facilities.filter((facility) => !isRch(facility));

  for (const unit of facilities.filter(isRch)) {
    const host = others.some((other) => metresBetween(unit.location, other.location) <= RCH_UNIT_WITHIN_M);
    if (host) reasons.set(unit, 'RCH unit inside another facility');
  }

  return reasons;
}

// Several towns can share a name, so the nearest one counts.
export function kmFromTown(location: LngLat, sameName: Town[] | undefined): number | null {
  if (!sameName?.length) return null;

  return Math.min(...sameName.map((town) => metresBetween(location, town.location))) / 1000;
}

async function loadTowns(): Promise<Map<string, Town[]>> {
  const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1 });

  try {
    const towns = await db.select({ name: localities.name, location: localities.location }).from(localities);

    return Map.groupBy(towns, (town) => townName(town.name));
  } finally {
    await close();
  }
}

async function downloadRows(): Promise<Row[]> {
  const response = await fetch(CSV_URL);
  if (!response.ok) throw new Error(`data.gov.gh: ${response.status} ${response.statusText}`);

  return parse(await response.text(), {
    columns: (header: string[]) => header.map((column) => column.trim() || false),
    relax_column_count: true,
    skip_empty_lines: true,
  });
}

type Verdict = { record: SourceRecord } | { skipped: string };

type Checks = { placeholders: Set<string>; setAside: Map<Facility, string>; towns: Map<string, Town[]> };

function judge(facility: Facility, { placeholders, setAside, towns }: Checks): Verdict {
  const category = categoryOf(facility.row.Type, facility.name);
  if (!category) return { skipped: 'not a care facility' };

  const reason = setAside.get(facility);
  if (reason) return { skipped: reason };

  if (placeholders.has(`${facility.row.Latitude},${facility.row.Longitude}`)) {
    return { skipped: 'placeholder point' };
  }

  const km = kmFromTown(facility.location, towns.get(facility.town));
  if (km === null) return { skipped: 'town not found' };
  if (km > MAX_KM_FROM_TOWN) return { skipped: `over ${MAX_KM_FROM_TOWN} km from its town` };

  return { record: toRecord(facility, category) };
}

function printSkipped(verdicts: Verdict[], withoutPoint: number) {
  const skipped = verdicts.flatMap((verdict) => ('skipped' in verdict ? [verdict.skipped] : []));
  const counts = Object.groupBy(skipped, (reason) => reason);

  console.log(`moh-health-facilities: skipped ${skipped.length + withoutPoint} rows`);
  console.log(`  no coordinates: ${withoutPoint}`);

  for (const [reason, reasons] of Object.entries(counts)) console.log(`  ${reason}: ${reasons!.length}`);
}

async function readFacilities(): Promise<SourceRecord[]> {
  const [rows, towns] = await Promise.all([downloadRows(), loadTowns()]);
  const facilities = rows.map(toFacility).filter((facility) => facility !== null);
  const checks = { placeholders: placeholderPoints(facilities), setAside: setAside(facilities), towns };
  const verdicts = facilities.map((facility) => judge(facility, checks));

  printSkipped(verdicts, rows.length - facilities.length);

  return verdicts.flatMap((verdict) => ('record' in verdict ? [verdict.record] : []));
}

export default defineSource({
  id: 'moh',
  name: 'moh-health-facilities',
  description: 'Hospitals, clinics and CHPS compounds from the Ministry of Health list (data.gov.gh, ~2016)',
  license: 'CC-BY-4.0',
  baseConfidence: 0.4,
  holdBackWithin: 50,
  fetch: readFacilities,
});
