// Clients pass next_cursor back as it is and never parse it.
export const encodeCursor = (lastId: string) => Buffer.from(lastId).toString('base64url');

export function decodeCursor(cursor: string | undefined, prefix = 'gh_pl_'): string | undefined {
  if (!cursor) return undefined;

  const id = Buffer.from(cursor, 'base64url').toString();

  return id.startsWith(prefix) ? id : undefined;
}
