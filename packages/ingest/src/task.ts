import type { Db } from '@placesgh/db';

export type TaskResult = Record<string, number>;

export type Task = {
  description: string;
  run: (db: Db) => Promise<TaskResult>;
};
