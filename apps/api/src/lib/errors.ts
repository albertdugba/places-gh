import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export type ErrorCode = 'bad_request' | 'not_found' | 'rate_limited' | 'overloaded' | 'internal_error';

// The one shape every error response has.
const errorJson = (code: ErrorCode, message: string) => ({ error: { code, message } });

export function apiError(status: ContentfulStatusCode, code: ErrorCode, message: string) {
  return new HTTPException(status, { res: Response.json(errorJson(code, message), { status }) });
}

const RETRY_AFTER_S = '2';

export function overloadedBody(c: Context) {
  c.header('Retry-After', RETRY_AFTER_S);

  return errorBody(c, 503, 'overloaded', 'The API is busy. Try again in a couple of seconds.');
}

export function errorBody(c: Context, status: ContentfulStatusCode, code: ErrorCode, message: string) {
  return c.json(errorJson(code, message), status);
}
