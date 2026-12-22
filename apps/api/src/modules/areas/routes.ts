import { createRoute, z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import { errorResponses, json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import {
  DistrictParam,
  DistrictQuery,
  DistrictSchema,
  DistrictsQuery,
  LocalitiesQuery,
  LocalityParam,
  LocalitySchema,
  RegionParam,
  RegionSchema,
  WhereQuery,
  WhereSchema,
} from './schemas';
import * as service from './service';

const errors = errorResponses;

const regions = ['Regions and districts'];
const towns = ['Towns and neighbourhoods'];
const coordinates = ['Coordinates'];

const regionsRoute = createRoute({
  method: 'get',
  path: '/regions',
  tags: regions,
  summary: "Ghana's 16 regions",
  responses: { 200: json(z.object({ data: z.array(RegionSchema) }), 'All regions') },
});

const regionDistrictsRoute = createRoute({
  method: 'get',
  path: '/regions/{id}/districts',
  tags: regions,
  summary: 'Districts (MMDAs) in a region',
  request: { params: RegionParam, query: DistrictsQuery.omit({ region: true }) },
  responses: { 200: json(z.object({ data: z.array(DistrictSchema) }), 'Districts'), ...errors },
});

const districtsRoute = createRoute({
  method: 'get',
  path: '/districts',
  tags: regions,
  summary: 'All 261 districts (MMDAs)',
  description: 'Metropolitan, municipal and district assemblies. Filter by region, type or name.',
  request: { query: DistrictsQuery },
  responses: { 200: json(z.object({ data: z.array(DistrictSchema) }), 'Districts'), ...errors },
});

const districtRoute = createRoute({
  method: 'get',
  path: '/districts/{id}',
  tags: regions,
  summary: 'A district, by id or slug',
  request: { params: DistrictParam, query: DistrictQuery },
  responses: { 200: json(DistrictSchema, 'The district'), ...errors },
});

const localitiesRoute = createRoute({
  method: 'get',
  path: '/localities',
  tags: towns,
  summary: 'Cities, towns, villages and neighbourhoods',
  description: 'Search by name with `q`, or list by region, district and type.',
  request: { query: LocalitiesQuery },
  responses: {
    200: json(z.object({ data: z.array(LocalitySchema), next_cursor: z.string().nullable() }), 'Localities'),
    ...errors,
  },
});

const localityRoute = createRoute({
  method: 'get',
  path: '/localities/{id}',
  tags: towns,
  summary: 'A locality',
  request: { params: LocalityParam },
  responses: { 200: json(LocalitySchema, 'The locality'), ...errors },
});

const whereRoute = createRoute({
  method: 'get',
  path: '/where',
  tags: coordinates,
  summary: 'Where is this point?',
  description: 'Region, district, town and neighbourhood for a coordinate (reverse geocoding).',
  request: { query: WhereQuery },
  responses: { 200: json(WhereSchema, 'The areas containing the point'), ...errors },
});

// Boundaries change rarely, so CDNs may keep this reference data for a day.
const CACHE_FOR_A_DAY = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

const cacheForADay = (c: Context) => c.header('Cache-Control', CACHE_FOR_A_DAY);

export const areasRoutes = createRouter()
  .openapi(regionsRoute, async (c) => {
    cacheForADay(c);
    return c.json(await service.regions(), 200);
  })
  .openapi(regionDistrictsRoute, async (c) => {
    cacheForADay(c);
    return c.json(await service.districts({ ...c.req.valid('query'), region: c.req.valid('param').id }), 200);
  })
  .openapi(districtsRoute, async (c) => {
    cacheForADay(c);
    return c.json(await service.districts(c.req.valid('query')), 200);
  })
  .openapi(districtRoute, async (c) => {
    cacheForADay(c);
    return c.json(await service.district(c.req.valid('param').id, c.req.valid('query').include), 200);
  })
  .openapi(localitiesRoute, async (c) => c.json(await service.localities(c.req.valid('query')), 200))
  .openapi(localityRoute, async (c) => c.json(await service.locality(c.req.valid('param').id), 200))
  .openapi(whereRoute, async (c) => {
    const { lat, lng } = c.req.valid('query');

    return c.json(await service.where(lat, lng), 200);
  });
