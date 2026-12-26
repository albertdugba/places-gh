const QUERY_CANCELED = '57014';

const codeOf = (error: unknown) => (error as { code?: string } | undefined)?.code;

/** Drizzle wraps the Postgres error, so its code sits on the cause. */
export const isStatementTimeout = (error: Error) => codeOf(error) === QUERY_CANCELED || codeOf(error.cause) === QUERY_CANCELED;
