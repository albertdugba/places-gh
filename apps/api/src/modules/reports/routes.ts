import { createRoute } from '@hono/zod-openapi';
import { ErrorSchema, errorResponses, json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import { clientHash } from '../suggestions/client-hash';
import { ReportBody, ReportIdParam, ReportPlaceParam, ReportSchema } from './schemas';
import * as service from './service';

const TAGS = ['Contribute'];

const submitRoute = createRoute({
  method: 'post',
  path: '/places/{id}/reports',
  tags: TAGS,
  summary: 'Report a problem with a place',
  description: [
    'Closed for good, in the wrong spot, wrongly named or typed, or listed twice. Send the fix with the report:',
    'a maintainer reviews it, and once accepted, imports never undo it.',
    '',
    'If the place came from OpenStreetMap (see its `sources`), fixing it there too helps every map that uses OSM.',
    '',
    'By sending a report you agree to publish the fix under the ODbL, like the rest of the data.',
    `Each client can send ${service.DAILY_LIMIT} a day.`,
  ].join('\n'),
  request: {
    params: ReportPlaceParam,
    body: { content: { 'application/json': { schema: ReportBody } }, required: true },
  },
  responses: {
    201: json(ReportSchema, 'Received, waiting for review'),
    ...errorResponses,
    429: json(ErrorSchema, 'Too many reports from this client today'),
  },
});

const getRoute = createRoute({
  method: 'get',
  path: '/reports/{id}',
  tags: TAGS,
  summary: 'Check a report',
  description: 'Whether a report is still waiting, was accepted and applied, or was declined, and why.',
  request: { params: ReportIdParam },
  responses: { 200: json(ReportSchema, 'The report'), ...errorResponses },
});

export const reportsRoutes = createRouter()
  .openapi(submitRoute, async (c) => {
    const report = await service.submit(c.req.valid('param').id, c.req.valid('json'), clientHash(c));

    return c.json(report, 201);
  })
  .openapi(getRoute, async (c) => {
    const report = await service.get(c.req.valid('param').id);
    c.header('Cache-Control', 'no-store');

    return c.json(report, 200);
  });
