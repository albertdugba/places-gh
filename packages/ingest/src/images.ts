// Fills in a representative photo for places from open-licensed sources.
//
//   pnpm images                 dry run: show what would be set, change nothing
//   pnpm images --apply         write the images
//   pnpm images --limit=200     cap how many places are looked at
//
// Candidates are places with no image yet that either carry a `wikidata` /
// `wikimedia_commons` tag (resolved from Wikimedia, any category) or are tourist
// sites (category `tourism.*`, which also get a nearby Mapillary photo as a
// fallback). Wiki-tagged places are resolved first. It runs serially with a
// short pause between lookups to stay polite to Wikimedia and Mapillary.
import { setTimeout as sleep } from 'node:timers/promises';
import { createDb, type PlaceImage, places } from '@placesgh/db';
import { eq, sql } from 'drizzle-orm';
import { defaultFetchJson, resolveImage } from './sources/images';

const apply = process.argv.includes('--apply');
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1])) : 5000;
// --category=tourism.heritage narrows the pass to one category or group.
const categoryArg = process.argv.find((a) => a.startsWith('--category='))?.split('=')[1];
const PAUSE_MS = Number(process.env.IMAGE_PAUSE_MS ?? 400);

const mapillaryToken = process.env.MAPILLARY_TOKEN;

// Sights worth a nearby street photo. Lodging (hotels, guest houses) is left to
// wiki images only — a random Mapillary shot near a hotel is usually just road.
const MAPILLARY_CATEGORIES = new Set([
  'tourism.heritage',
  'tourism.attraction',
  'tourism.park',
  'tourism.museum',
  'tourism.beach',
  'tourism.resort',
  'tourism.viewpoint',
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
      // Only sights fall back to Mapillary; everything else stays wiki-only.
      { fetchJson: defaultFetchJson, mapillaryToken: sight ? mapillaryToken : undefined },
    );

    // Pace every candidate, not just the hits: each one made at least one call,
    // and a swallowed rate-limit otherwise looks like "no image". A later re-run
    // retries anything still null, so stragglers are picked up.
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
