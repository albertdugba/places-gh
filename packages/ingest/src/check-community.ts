// pnpm check:places: checks data/community/*.geojson without a database.
// Runs on every pull request that touches those files.
import { formatProblem, readCommunityPlaces } from './sources/community';

const { records, problems } = await readCommunityPlaces();

if (problems.length > 0) {
  console.error(problems.map(formatProblem).join('\n'));
  console.error(`\n${problems.length} problem(s). See CONTRIBUTING.md, "Add places in a file".`);
  process.exit(1);
}

console.log(`All good: ${records.length} place(s) in data/community.`);
