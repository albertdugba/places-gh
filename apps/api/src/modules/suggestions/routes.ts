import { createRoute, z } from '@hono/zod-openapi';
import { ErrorSchema, errorResponses, json } from '../../lib/responses';
import { createRouter } from '../../lib/router';
import { clientHash } from './client-hash';
import { CheckQuery, DuplicateSchema, SuggestionBody, SuggestionIdParam, SuggestionSchema } from './schemas';
import * as service from './service';

const TAGS = ['Contribute'];

const submitRoute = createRoute({
  method: 'post',
  path: '/',
  tags: TAGS,
  summary: 'Suggest a missing place',
  description: [
    'Tell us about a place that is missing. A maintainer reviews every suggestion before it is added.',
    '',
    'The response lists places nearby with a similar name, so an app can ask "is it one of these?" before sending.',
    '',
    'By sending a suggestion you agree to publish it under the ODbL, like the rest of the data.',
    `Each client can send ${service.DAILY_LIMIT} a day.`,
  ].join('\n'),
  request: { body: { content: { 'application/json': { schema: SuggestionBody } }, required: true } },
  responses: {
    201: json(
      SuggestionSchema.extend({ possible_duplicates: z.array(DuplicateSchema) }),
      'Received, waiting for review',
    ),
    400: errorResponses[400],
    429: json(ErrorSchema, 'Too many suggestions from this client today'),
  },
});

const checkRoute = createRoute({
  method: 'get',
  path: '/check',
  tags: TAGS,
  summary: 'Is it already here?',
  description: 'Places and pending suggestions near a point with a similar name. Call it before suggesting.',
  request: { query: CheckQuery },
  responses: {
    200: json(z.object({ data: z.array(DuplicateSchema) }), 'Possible matches'),
    400: errorResponses[400],
  },
});

const getRoute = createRoute({
  method: 'get',
  path: '/{id}',
  tags: TAGS,
  summary: 'Check a suggestion',
  description:
    'Whether a suggestion is still waiting, was accepted (with the new place id) or was declined, and why.',
  request: { params: SuggestionIdParam },
  responses: { 200: json(SuggestionSchema, 'The suggestion'), ...errorResponses },
});

export const suggestionsRoutes = createRouter()
  .openapi(submitRoute, async (c) => c.json(await service.submit(c.req.valid('json'), clientHash(c)), 201))
  .openapi(checkRoute, async (c) => {
    c.header('Cache-Control', 'no-store');

    return c.json(await service.check(c.req.valid('query')), 200);
  })
  .openapi(getRoute, async (c) => {
    const suggestion = await service.get(c.req.valid('param').id);
    c.header('Cache-Control', 'no-store');

    return c.json(suggestion, 200);
  });
