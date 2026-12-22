import { assignAreas } from './areas/assign';
import { importBoundaries } from './areas/boundaries';
import { importLocalities } from './areas/localities';
import { ingestSource } from './ingest-source';
import { sources } from './sources';
import type { Task } from './task';

const sourceTasks = Object.fromEntries(
  sources.map((source): [string, Task] => [
    source.name,
    { description: source.description, run: (db) => ingestSource(db, source) },
  ]),
);

export const tasks: Record<string, Task> = {
  boundaries: { description: 'Region and district (MMDA) boundaries from OSM', run: importBoundaries },
  localities: { description: 'Cities, towns, villages and neighbourhoods from OSM', run: importLocalities },
  'assign-areas': {
    description: 'Assign region, district, town and neighbourhood to places',
    run: assignAreas,
  },
  ...sourceTasks,
};

export const ALL_TASKS = ['boundaries', 'localities', ...sources.map((source) => source.name)];
