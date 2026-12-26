import type { LngLat } from '@placesgh/db';

export type SourceRecord = {
  sourceId: string;
  name: string;
  altNames?: string[];
  category: string;
  location: LngLat;
  attributes?: Record<string, unknown>;
  digitalAddress?: string;
  license?: string;
  url?: string;
  raw?: unknown;
};

export type Source = {
  id: string;
  name: string;
  description: string;
  license: string;
  baseConfidence: number;
  // An unmatched record this close (metres) to a place of the same kind is held
  // back: two churches 10 m apart are far more often one church spelled twice.
  holdBackWithin?: number;
  fetch(): AsyncIterable<SourceRecord> | Promise<SourceRecord[]>;
};

export const defineSource = (source: Source) => source;
