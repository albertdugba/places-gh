// Places people add by pull request, as GeoJSON files in data/community/.
// Each pin is placed by hand by the person who sent it, and the pull request
// is the review. The same checks run on every pull request (check-community.ts).
import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getCategory } from '@placesgh/categories';
import { z } from 'zod';
import { defineSource, type SourceRecord } from '../define-source';
import { metresBetween } from '../geo';
import { validate } from '../validate';

export const COMMUNITY_DIR = fileURLToPath(new URL('../../../../data/community', import.meta.url));

// Two places of the same kind this close are almost always one place twice.
const DUPLICATE_WITHIN_M = 50;

const DIGITAL_ADDRESS = /^[A-Z]{2}-\d{3,5}-\d{4}$/;

const value = z.union([z.string().min(1), z.number(), z.boolean(), z.array(z.string().min(1))]);

const featureSchema = z.object({
  type: z.literal('Feature'),
  geometry: z.object({
    type: z.literal('Point', { error: 'geometry must be a Point' }),
    coordinates: z.tuple([z.number(), z.number()], { error: 'coordinates must be [longitude, latitude]' }),
  }),
  properties: z
    .object({
      name: z.string({ error: 'name is required' }).trim().min(1, 'name is required'),
      category: z.string({ error: 'category is required' }),
      id: z
        .string()
        .regex(/^[a-z0-9-]+$/, 'id must be lowercase letters, digits and dashes')
        .optional(),
      digital_address: z
        .string()
        .transform((address) => address.trim().toUpperCase())
        .refine((address) => DIGITAL_ADDRESS.test(address), 'digital_address must look like GA-123-4567')
        .optional(),
    })
    .catchall(value),
});

const NOT_GEOJSON = 'the file must be a GeoJSON FeatureCollection';

const fileSchema = z.object(
  { type: z.literal('FeatureCollection', { error: NOT_GEOJSON }), features: z.array(z.unknown()) },
  { error: NOT_GEOJSON },
);

export type Problem = { file: string; place: string; message: string };

export type CommunityPlaces = { records: SourceRecord[]; problems: Problem[] };

const slug = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const zodMessage = (error: z.ZodError) =>
  error.issues.map((issue) => [issue.path.join('.'), issue.message].filter(Boolean).join(': ')).join('; ');

// Everything but name, category, id and digital_address must be an attribute the category lists.
function toRecord(file: string, feature: z.infer<typeof featureSchema>): SourceRecord | string {
  const { name, category, id, digital_address, ...attributes } = feature.properties;
  const known = getCategory(category);
  if (!known) return `unknown category "${category}"`;

  const extra = Object.keys(attributes).filter((key) => !known.attributes.includes(key));
  if (extra.length > 0) {
    const allowed = known.attributes.length > 0 ? known.attributes.join(', ') : 'none';
    return `${category} has no ${extra.join(', ')} (it takes: ${allowed})`;
  }

  const [lng, lat] = feature.geometry.coordinates;
  const record: SourceRecord = {
    sourceId: `${file}/${id ?? slug(name)}`,
    name,
    category,
    location: { lng, lat },
    attributes,
    digitalAddress: digital_address,
    raw: feature.properties,
  };

  return validate(record) ?? record;
}

export function parseCommunityFile(file: string, text: string): CommunityPlaces {
  const fail = (place: string, message: string): CommunityPlaces => ({
    records: [],
    problems: [{ file, place, message }],
  });

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return fail('the file', `not valid JSON: ${(error as Error).message}`);
  }

  const collection = fileSchema.safeParse(json);
  if (!collection.success) return fail('the file', zodMessage(collection.error));

  const result: CommunityPlaces = { records: [], problems: [] };

  collection.data.features.forEach((raw, index) => {
    const label = `place ${index + 1}`;
    const feature = featureSchema.safeParse(raw);
    if (!feature.success) {
      result.problems.push({ file, place: label, message: zodMessage(feature.error) });
      return;
    }

    const record = toRecord(file, feature.data);
    if (typeof record === 'string') {
      result.problems.push({ file, place: `${label} (${feature.data.properties.name})`, message: record });
    } else {
      result.records.push(record);
    }
  });

  return result;
}

// Across all files: no repeated ids, and no place of the same kind twice in one spot.
export function findDuplicates(records: SourceRecord[]): Problem[] {
  const problems: Problem[] = [];
  const seen = new Map<string, SourceRecord>();

  for (const record of records) {
    const file = record.sourceId.slice(0, record.sourceId.indexOf('/'));
    const place = record.name;

    const sameId = seen.get(record.sourceId);
    if (sameId) {
      problems.push({
        file,
        place,
        message: 'another place has the same name; give each one a different "id"',
      });
      continue;
    }
    seen.set(record.sourceId, record);

    const twin = records.find(
      (other) =>
        other !== record &&
        other.category === record.category &&
        other.sourceId < record.sourceId &&
        metresBetween(other.location, record.location) < DUPLICATE_WITHIN_M,
    );
    if (twin) {
      problems.push({
        file,
        place,
        message: `looks like the same place as "${twin.name}" (${twin.sourceId})`,
      });
    }
  }

  return problems;
}

export async function readCommunityPlaces(dir = COMMUNITY_DIR): Promise<CommunityPlaces> {
  const names = (await readdir(dir).catch(() => [] as string[]))
    .filter((name) => name.endsWith('.geojson'))
    .sort();
  const files = await Promise.all(
    names.map(async (name) =>
      parseCommunityFile(basename(name, '.geojson'), await readFile(join(dir, name), 'utf8')),
    ),
  );

  const records = files.flatMap((file) => file.records);
  const problems = [...files.flatMap((file) => file.problems), ...findDuplicates(records)];

  return { records, problems };
}

export const formatProblem = ({ file, place, message }: Problem) =>
  `data/community/${file}.geojson, ${place}: ${message}`;

async function fetchCommunityPlaces(): Promise<SourceRecord[]> {
  const { records, problems } = await readCommunityPlaces();
  if (problems.length > 0) {
    throw new Error(`Fix data/community first:\n${problems.map(formatProblem).join('\n')}`);
  }
  return records;
}

export default defineSource({
  id: 'community',
  name: 'community',
  description: 'Places people added by pull request (data/community/*.geojson)',
  license: 'ODbL-1.0',
  baseConfidence: 0.5,
  holdBackWithin: DUPLICATE_WITHIN_M,
  fetch: fetchCommunityPlaces,
});
