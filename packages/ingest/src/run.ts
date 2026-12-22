// pnpm ingest <task>, or pnpm ingest all
import { createDb, type Db, ingestRuns, newRunId } from '@placesgh/db';
import { eq } from 'drizzle-orm';
import type { TaskResult } from './task';
import { ALL_TASKS, tasks } from './tasks';

const IMPORT_STATEMENT_TIMEOUT_MS = 10 * 60_000;

function selectTasks(argument: string): string[] {
  if (argument === 'all') return ALL_TASKS;
  if (tasks[argument]) return [argument];
  return [];
}

function printUsage() {
  console.error('Usage: pnpm ingest <task>\n');

  for (const [name, task] of Object.entries(tasks)) {
    console.error(`  ${name.padEnd(14)} ${task.description}`);
  }

  console.error(`  ${'all'.padEnd(14)} Everything, in order`);
}

const formatResult = (result: TaskResult) =>
  Object.entries(result)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ');

async function recordSuccess(db: Db, runId: string, result: TaskResult) {
  await db
    .update(ingestRuns)
    .set({
      status: 'succeeded',
      added: result.added ?? result.districts_added ?? 0,
      updated: result.updated ?? result.districts_updated ?? 0,
      unchanged: result.unchanged ?? 0,
      rejected: result.rejected ?? 0,
      finishedAt: new Date(),
    })
    .where(eq(ingestRuns.id, runId));
}

async function recordFailure(db: Db, runId: string, error: unknown) {
  await db
    .update(ingestRuns)
    .set({ status: 'failed', error: String(error), finishedAt: new Date() })
    .where(eq(ingestRuns.id, runId));
}

async function runTask(db: Db, taskName: string): Promise<boolean> {
  const task = tasks[taskName]!;
  const runId = newRunId();

  await db.insert(ingestRuns).values({ id: runId, source: taskName, status: 'running' });
  console.log(`▶ ${taskName}: ${task.description}`);

  try {
    const result = await task.run(db);
    await recordSuccess(db, runId, result);
    console.log(`✔ ${taskName}: ${formatResult(result)}`);
    return true;
  } catch (error) {
    await recordFailure(db, runId, error);
    console.error(`✗ ${taskName} failed:`, error);
    return false;
  }
}

const selected = selectTasks(process.argv[2] ?? '');

if (!selected.length) {
  printUsage();
  process.exit(1);
}

const { db, close } = createDb(process.env.DATABASE_URL!, {
  max: 4,
  statementTimeoutMs: IMPORT_STATEMENT_TIMEOUT_MS,
});

try {
  for (const taskName of selected) {
    const succeeded = await runTask(db, taskName);

    if (!succeeded) {
      process.exitCode = 1;
      break;
    }
  }
} finally {
  await close();
}
