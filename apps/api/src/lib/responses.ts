import { z } from '@hono/zod-openapi';

export const ErrorSchema = z
  .object({ error: z.object({ code: z.string(), message: z.string() }) })
  .openapi('Error', { example: { error: { code: 'bad_request', message: 'Unknown region "atlantis".' } } });

export const json = <T>(schema: T, description: string, example?: unknown) => ({
  content: { 'application/json': { schema, ...(example === undefined ? {} : { example }) } },
  description,
});

export const errorResponses = {
  400: json(ErrorSchema, 'Invalid parameters'),
  404: json(ErrorSchema, 'Not found'),
};
