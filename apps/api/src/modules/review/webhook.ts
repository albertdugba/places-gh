// GitHub calls this when someone comments on an issue. A maintainer's
// /accept or /reject on a report's or suggestion's issue decides it; the API
// replies with what changed, labels the issue and closes it.
import { verify } from '@octokit/webhooks-methods';
import {
  acceptReport,
  acceptSuggestion,
  ReviewError,
  rejectReport,
  rejectSuggestion,
  reportIdForIssue,
  suggestionIdForIssue,
} from '@placesgh/db';
import { Hono } from 'hono';
import { db } from '../../lib/db';
import { type Command, isMaintainer, parseCommand } from './commands';
import { type GitHub, github } from './github';
import { ACCEPTED_LABEL, REJECTED_LABEL } from './issues';

type CommentEvent = {
  action: string;
  repository: { full_name: string };
  issue: { number: number; state: string; pull_request?: unknown };
  comment: { body: string; author_association: string };
};

// The report or suggestion an issue was opened for.
type Target = {
  accept: (into?: string) => Promise<string>;
  reject: (reason: string) => Promise<void>;
};

async function targetFor(issue: number): Promise<Target | null> {
  const reportId = await reportIdForIssue(db, issue);

  if (reportId) {
    return {
      accept: (into) => acceptReport(db, reportId, into),
      reject: (reason) => rejectReport(db, reportId, reason),
    };
  }

  const suggestionId = await suggestionIdForIssue(db, issue);

  if (suggestionId) {
    return {
      accept: () => acceptSuggestion(db, suggestionId),
      reject: (reason) => rejectSuggestion(db, suggestionId, reason),
    };
  }

  return null;
}

// Returns what to tell the issue.
async function decide(target: Target, command: Command) {
  if (command.action === 'accept') return `Accepted: ${await target.accept(command.into)}.`;

  await target.reject(command.reason);

  return `Declined. The sender sees: “${command.reason}”`;
}

async function reply(gh: GitHub, issue: number, body: string) {
  await gh.octokit.issues.createComment({ owner: gh.owner, repo: gh.repo, issue_number: issue, body });
}

async function close(gh: GitHub, issue: number, command: Command) {
  const accepted = command.action === 'accept';

  await gh.octokit.issues.addLabels({
    owner: gh.owner,
    repo: gh.repo,
    issue_number: issue,
    labels: [accepted ? ACCEPTED_LABEL : REJECTED_LABEL],
  });
  await gh.octokit.issues.update({
    owner: gh.owner,
    repo: gh.repo,
    issue_number: issue,
    state: 'closed',
    state_reason: accepted ? 'completed' : 'not_planned',
  });
}

async function handleComment(gh: GitHub, event: CommentEvent) {
  if (event.action !== 'created' || event.issue.pull_request) return;
  if (event.repository.full_name.toLowerCase() !== gh.fullName.toLowerCase()) return;

  const command = parseCommand(event.comment.body);
  if (!command || !isMaintainer(event.comment.author_association)) return;

  const issue = event.issue.number;
  const target = await targetFor(issue);
  if (!target) return;

  try {
    await reply(gh, issue, `✅ ${await decide(target, command)}`);
    await close(gh, issue, command);
  } catch (error) {
    if (!(error instanceof ReviewError)) throw error;

    await reply(gh, issue, `⚠️ ${error.message}`);
  }
}

export const webhookRoutes = new Hono();

webhookRoutes.post('/github', async (c) => {
  if (!github) return c.json({ error: 'GitHub review is not set up' }, 404);

  const body = await c.req.text();
  const signature = c.req.header('x-hub-signature-256') ?? '';

  if (!(await verify(github.webhookSecret, body, signature).catch(() => false))) {
    return c.json({ error: 'Bad signature' }, 401);
  }

  if (c.req.header('x-github-event') === 'issue_comment') {
    await handleComment(github, JSON.parse(body) as CommentEvent);
  }

  return c.body(null, 204);
});
