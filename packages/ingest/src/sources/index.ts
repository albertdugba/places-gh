import type { Source } from '../define-source';
import community from './community';
import mohHealthFacilities from './moh-health-facilities';
import osmCivic from './osm-civic';
import osmEducation from './osm-education';
import osmFinance from './osm-finance';
import osmFuel from './osm-fuel';
import osmHealth from './osm-health';
import osmLeisure from './osm-leisure';
import osmPublic from './osm-public';
import osmWorkspaces from './osm-workspaces';
import osmWorship from './osm-worship';
import overturePlaces, { overtureWorship } from './overture-places';

export const sources: Source[] = [
  osmFinance,
  osmEducation,
  osmWorship,
  osmHealth,
  osmPublic,
  osmLeisure,
  osmWorkspaces,
  osmFuel,
  osmCivic,
  overturePlaces,
  overtureWorship,
  mohHealthFacilities,
  community,
];
