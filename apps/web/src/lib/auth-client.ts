import { apiKeyClient } from '@better-auth/api-key/client';
import { createAuthClient } from 'better-auth/client';
import { API_URL } from '../config';

// The API owns auth under /v1/auth; cookies ride cross-origin with credentials.
export const authClient = createAuthClient({
  baseURL: `${API_URL}/v1/auth`,
  fetchOptions: { credentials: 'include' },
  plugins: [apiKeyClient()],
});
