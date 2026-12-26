import { authClient } from './auth-client';

export type ApiKey = {
  id: string;
  prefix: string | null;
  start: string | null;
  createdAt: string | Date;
  lastRequest: string | Date | null;
};

const DEFAULT_KEY_NAME = 'Default key';
const HIDDEN_PART = '•'.repeat(24);

/** The auth client reports failures in its result instead of throwing. */
type Result<T> = { data: T | null; error: { message?: string } | null };

function unwrap<T>({ data, error }: Result<T>): T {
  if (error || data === null) throw new Error(error?.message ?? 'The API key request failed');
  return data;
}

const createdAt = (key: ApiKey) => new Date(key.createdAt).getTime();

export async function listKeys(): Promise<ApiKey[]> {
  const { apiKeys } = unwrap(await authClient.apiKey.list());
  return apiKeys.toSorted((a, b) => createdAt(b) - createdAt(a));
}

export async function createKey(): Promise<string> {
  const { key } = unwrap(await authClient.apiKey.create({ name: DEFAULT_KEY_NAME }));
  return key;
}

export async function deleteKeys(keys: ApiKey[]) {
  for (const { id } of keys) unwrap(await authClient.apiKey.delete({ keyId: id }));
}

/** Creates the new key first, so a failure leaves the old ones working. */
export async function replaceKeys(keys: ApiKey[]): Promise<string> {
  const created = await createKey();
  await deleteKeys(keys);
  return created;
}

export function maskedKey({ prefix, start }: ApiKey): string {
  return `${`${prefix ?? ''}${start ?? ''}` || 'pgh'}${HIDDEN_PART}`;
}
