import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

type DbOptions = {
  max?: number;
  statementTimeoutMs?: number;
};

const DEFAULT_POOL_SIZE = 10;
const DEFAULT_STATEMENT_TIMEOUT_MS = 5000;
const CONNECT_TIMEOUT_S = 5;

export function createDb(url: string, options: DbOptions = {}) {
  const client = postgres(url, {
    max: options.max ?? DEFAULT_POOL_SIZE,
    onnotice: () => {},
    connect_timeout: CONNECT_TIMEOUT_S,
    connection: { statement_timeout: options.statementTimeoutMs ?? DEFAULT_STATEMENT_TIMEOUT_MS, jit: 'off' },
  });

  const db = drizzle(client, { schema, casing: 'snake_case' });

  return { db, close: () => client.end() };
}

export type Db = ReturnType<typeof createDb>['db'];
