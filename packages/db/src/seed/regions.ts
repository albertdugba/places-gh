import { createDb } from '../client';
import { adminAreas } from '../schema';

const regions = [
  ['GH-AF', 'Ahafo', 'Goaso'],
  ['GH-AH', 'Ashanti', 'Kumasi'],
  ['GH-BO', 'Bono', 'Sunyani'],
  ['GH-BE', 'Bono East', 'Techiman'],
  ['GH-CP', 'Central', 'Cape Coast'],
  ['GH-EP', 'Eastern', 'Koforidua'],
  ['GH-AA', 'Greater Accra', 'Accra'],
  ['GH-NE', 'North East', 'Nalerigu'],
  ['GH-NP', 'Northern', 'Tamale'],
  ['GH-OT', 'Oti', 'Dambai'],
  ['GH-SV', 'Savannah', 'Damongo'],
  ['GH-UE', 'Upper East', 'Bolgatanga'],
  ['GH-UW', 'Upper West', 'Wa'],
  ['GH-TV', 'Volta', 'Ho'],
  ['GH-WP', 'Western', 'Sekondi-Takoradi'],
  ['GH-WN', 'Western North', 'Sefwi Wiawso'],
] as const;

const slugify = (s: string) => s.toLowerCase().replace(/\s+/g, '-');

const regionRows = regions.map(([id, name, capital]) => ({
  id,
  level: 'region' as const,
  name,
  slug: slugify(name),
  capital,
}));

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 1 });

await db.insert(adminAreas).values(regionRows).onConflictDoNothing();
console.log(`seeded ${regions.length} regions`);

await close();
