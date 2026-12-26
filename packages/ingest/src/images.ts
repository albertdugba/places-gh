import { setTimeout as sleep } from 'node:timers/promises';
import { createDb, type PlaceImage, places } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import { defaultFetchJson, resolveImage } from './sources/images';

const apply = process.argv.includes('--apply');
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1])) : 5000;
const categoryArg = process.argv.find((a) => a.startsWith('--category='))?.split('=')[1];
const PAUSE_MS = Number(process.env.IMAGE_PAUSE_MS ?? 400);

const mapillaryToken = process.env.MAPILLARY_TOKEN;

const MAPILLARY_CATEGORIES = new Set([
  'tourism.heritage',
  'tourism.attraction',
  'tourism.park',
  'tourism.museum',
  'tourism.beach',
  'tourism.resort',
  'tourism.viewpoint',
  'business.coworking',
  'business.hub',
  'business.event_space',
]);

type Candidate = {
  id: string;
  name: string;
  category: string;
  attributes: Record<string, unknown>;
  lng: number;
  lat: number;
  image_tag: string | null;
};

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 120_000 });

const asString = (value: unknown): string | null => (typeof value === 'string' ? value : null);

async function main() {
  const rows = (await db.execute(sql`
      select
        p.id,
        p.name,
        p.category,
        p.attributes,
        st_x(p.location::geometry) as lng,
        st_y(p.location::geometry) as lat,
        (
          select ps.raw ->> 'image'
          from place_sources ps
          where ps.place_id = p.id and ps.raw ? 'image'
          limit 1
        ) as image_tag
      from places p
      where p.image is null
        and p.status = 'active'
        and (
          p.attributes ? 'wikidata'
          or p.attributes ? 'wikimedia_commons'
          or p.category like 'tourism.%'
          or p.category like 'business.%'
        )
        ${categoryArg ? sql`and (p.category = ${categoryArg} or p.category like ${`${categoryArg}.%`})` : sql``}
      order by (p.attributes ? 'wikidata' or p.attributes ? 'wikimedia_commons') desc
      limit ${limit}
    `)) as unknown as Candidate[];

  console.log(
    `${rows.length} candidate places${apply ? '' : ' (dry run)'}` +
      `${mapillaryToken ? '' : ' — no MAPILLARY_TOKEN, Mapillary fallback skipped'}`,
  );

  const bySource: Record<string, number> = {};
  let found = 0;

  for (const row of rows) {
    const sight = MAPILLARY_CATEGORIES.has(row.category);
    const image = await resolveImage(
      {
        wikidata: asString(row.attributes.wikidata),
        wikimediaCommons: asString(row.attributes.wikimedia_commons),
        imageTag: row.image_tag,
        lng: row.lng,
        lat: row.lat,
      },
      { fetchJson: defaultFetchJson, mapillaryToken: sight ? mapillaryToken : undefined },
    );

    await sleep(PAUSE_MS);

    if (!image) continue;
    found++;
    bySource[image.source] = (bySource[image.source] ?? 0) + 1;
    console.log(`  [${image.source}] ${row.name} — ${image.license ?? 'licence unknown'}`);

    if (apply) {
      await db
        .update(places)
        .set({ image: image as PlaceImage })
        .where(eq(places.id, row.id));
    }
  }

  const summary = Object.entries(bySource)
    .map(([source, n]) => `${source} ${n}`)
    .join(', ');
  console.log(
    `\n${found} image${found === 1 ? '' : 's'} ${apply ? 'set' : 'resolvable'}` +
      `${summary ? ` (${summary})` : ''}.${apply ? '' : ' Re-run with --apply to write them.'}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => close());
