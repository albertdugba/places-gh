import { adminAreas, localities } from '@placesgh/db';
import { alias } from 'drizzle-orm/pg-core';

export const region = alias(adminAreas, 'region');
export const district = alias(adminAreas, 'district');
export const parent = alias(localities, 'parent');
