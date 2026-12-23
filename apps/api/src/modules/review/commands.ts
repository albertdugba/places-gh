// A maintainer decides by commenting on the issue:
//   /accept
//   /accept into gh_pl_…    (a duplicate)
//   /reject <reason>
export type Command = { action: 'accept'; into?: string } | { action: 'reject'; reason: string };

// Only the first line counts, so a decision can come with a longer comment.
export function parseCommand(comment: string): Command | null {
  const line = comment.trim().split('\n')[0]!.trim();

  const accept = /^\/accept(?:\s+into\s+(gh_pl_[a-z0-9]+))?\s*$/i.exec(line);
  if (accept) return { action: 'accept', into: accept[1]?.toLowerCase() };

  // A bare /reject still counts, so the reply can ask for the reason.
  const reject = /^\/reject(?:\s+(.*))?$/i.exec(line);
  if (reject) return { action: 'reject', reason: reject[1]?.trim() ?? '' };

  return null;
}

// People with write access to the repository. Anyone else's /accept is ignored.
const MAINTAINERS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

export const isMaintainer = (authorAssociation: string) => MAINTAINERS.has(authorAssociation);
