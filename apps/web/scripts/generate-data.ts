// Builds the landing page's data from the database, so the site builds without
// a database or a running API. Run after imports: pnpm --filter @placesgh/web data
import { buildCoverage } from './data/coverage';
import { close, writeData } from './data/db';
import { buildMap } from './data/map';
import { loadProjection } from './data/projection';
import { buildQueries } from './data/queries';
import { buildSamples } from './data/samples';
import { buildStats } from './data/stats';

const projection = await loadProjection();

const map = await buildMap(projection);
writeData('map.json', map);

writeData('coverage.json', await buildCoverage());
writeData('queries.json', await buildQueries(projection));
writeData('samples.json', await buildSamples());

const stats = await buildStats();
writeData('stats.json', stats);

console.log(
  `map: ${map.width}×${map.height}, ${map.places.length} place dots, ${map.settlements.length} settlement dots; stats: ${stats.places} places`,
);

await close();
