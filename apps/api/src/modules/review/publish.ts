// Posts each new report and suggestion as a GitHub issue. A post that fails
// (GitHub down, a bad token) is retried by the sweep, so none are lost.
import {
  pendingReport,
  pendingSuggestion,
  setReportIssue,
  setSuggestionIssue,
  unpublishedReports,
  unpublishedSuggestions,
} from '@placesgh/db';
import { db } from '../../lib/db';
import { github } from './github';
import { type IssueDraft, reportIssue, suggestionIssue } from './issues';

const SWEEP_EVERY_MS = 10 * 60_000;
const SWEEP_BATCH = 20;

async function openIssue(draft: IssueDraft) {
  const { octokit, owner, repo } = github!;
  const { data } = await octokit.issues.create({ owner, repo, ...draft });

  return data.number;
}

async function publishReport(id: string) {
  const row = await pendingReport(db, id);
  if (!row) return;

  await setReportIssue(db, id, await openIssue(reportIssue(row)));
}

async function publishSuggestion(id: string) {
  const row = await pendingSuggestion(db, id);
  if (!row) return;

  await setSuggestionIssue(db, id, await openIssue(suggestionIssue(row)));
}

// Called after the sender has their answer; never makes them wait or fail.
function inBackground(publish: (id: string) => Promise<void>) {
  return (id: string) => {
    if (!github) return;

    publish(id).catch((error) =>
      console.error(`Posting ${id} to GitHub failed; the sweep retries it.`, error),
    );
  };
}

export const postReport = inBackground(publishReport);
export const postSuggestion = inBackground(publishSuggestion);

let sweeping = false;

async function sweep() {
  if (sweeping) return;
  sweeping = true;

  try {
    for (const { id } of await unpublishedReports(db, SWEEP_BATCH)) await publishReport(id);
    for (const { id } of await unpublishedSuggestions(db, SWEEP_BATCH)) await publishSuggestion(id);
  } catch (error) {
    console.error('GitHub sweep failed; trying again later.', error);
  } finally {
    sweeping = false;
  }
}

// Posts what's still waiting, at start and every ten minutes.
export function startSweeping() {
  if (!github) return () => {};

  const first = setTimeout(sweep, 30_000);
  const timer = setInterval(sweep, SWEEP_EVERY_MS);

  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
