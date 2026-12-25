import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export type ErrorCode = 'bad_request' | 'not_found' | 'rate_limited' | 'internal_error' | 'missing_key' | 'invalid_key';

// The one shape every error response has.
const errorJson = (code: ErrorCode, message: string) => ({ error: { code, message } });

export function apiError(status: ContentfulStatusCode, code: ErrorCode, message: string) {
  return new HTTPException(status, { res: Response.json(errorJson(code, message), { status }) });
}

export function errorBody(c: Context, status: ContentfulStatusCode, code: ErrorCode, message: string) {
  return c.json(errorJson(code, message), status);
}
