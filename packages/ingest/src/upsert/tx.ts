import type { Db } from '@placesgh/db';

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
