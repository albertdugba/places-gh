import { adminAreas, createDb, type Db, places } from '@placesgh/db';
import { eq } from 'drizzle-orm';
import knownNames from '../data/known-names.json';
import { missingAltNames, withAltNames } from '../upsert/alt-names';
import { createNameLookup, type KnownName } from './match';

const lookup = createNameLookup(knownNames as KnownName[]);

async function findGains(db: Db) {
  const rows = await db
    .select({ id: places.id, name: places.name, altNames: places.altNames, category: places.category, region: adminAreas.name })
    .from(places)
    .leftJoin(adminAreas, eq(adminAreas.id, places.regionId))
    .where(eq(places.status, 'active'));

  return rows.map((place) => ({ place, gained: missingAltNames(place, lookup(place)) })).filter(({ gained }) => gained.length > 0);
}

type Gain = Awaited<ReturnType<typeof findGains>>[number];

async function save(db: Db, gains: Gain[]) {
  await db.transaction(async (tx) => {
    for (const { place, gained } of gains) {
      await tx
        .update(places)
        .set({ altNames: withAltNames(place, gained) })
        .where(eq(places.id, place.id));
    }
  });
}

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1 });

try {
  const gains = await findGains(db);
  const apply = process.argv.includes('--apply');

  for (const { place, gained } of gains) console.log(`${place.name} => ${gained.join(', ')}`);

  if (apply) await save(db, gains);

  console.log(`\n${gains.length} places ${apply ? 'updated' : 'would gain names; run again with --apply to save them'}`);
} finally {
  await close();
}
