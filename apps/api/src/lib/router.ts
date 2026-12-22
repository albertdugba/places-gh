import { OpenAPIHono } from '@hono/zod-openapi';
import type { ZodError } from 'zod';
import { errorBody } from './errors';

// e.g. "level: Invalid option: expected one of …; near: use "lat,lng"…"
function describeIssues(error: ZodError): string {
  return error.issues
    .map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
    .join('; ');
}

// Every module builds its router here so validation errors share one format.
export function createRouter() {
  return new OpenAPIHono({
    defaultHook: (result, c) => {
      if (!result.success) {
        return errorBody(c, 400, 'bad_request', describeIssues(result.error));
      }
    },
  });
}
