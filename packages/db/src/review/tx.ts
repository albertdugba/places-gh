import type { Db } from '../client';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

// A reviewer's mistake, such as accepting a report that was already decided.
// The message is safe to show them.
export class ReviewError extends Error {}
