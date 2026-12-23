// The repository reports and suggestions are posted to. Off (null) unless
// GITHUB_TOKEN and GITHUB_WEBHOOK_SECRET are set, as in local development.
import { Octokit } from '@octokit/rest';
import { env } from '../../env';

export type GitHub = {
  octokit: Octokit;
  owner: string;
  repo: string;
  fullName: string;
  webhookSecret: string;
};

function connect(): GitHub | null {
  if (!env.GITHUB_TOKEN || !env.GITHUB_WEBHOOK_SECRET) return null;

  const [owner, repo] = env.GITHUB_REPO.split('/') as [string, string];

  return {
    octokit: new Octokit({ auth: env.GITHUB_TOKEN, baseUrl: env.GITHUB_API_URL, userAgent: 'placesgh-api' }),
    owner,
    repo,
    fullName: env.GITHUB_REPO,
    webhookSecret: env.GITHUB_WEBHOOK_SECRET,
  };
}

export const github = connect();
