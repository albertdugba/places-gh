import { KEYS_URL } from '../config';
import { authClient } from './auth-client';

const KEY_DIALOG_PARAM = 'api-key';

/** Signs in with GitHub, then comes back to `returnTo`. */
export async function signInWithGitHub(returnTo: string) {
  const { error } = await authClient.signIn.social({
    provider: 'github',
    callbackURL: returnTo,
    errorCallbackURL: new URL(KEYS_URL, window.location.origin).href,
  });

  if (error) throw new Error(error.message ?? 'GitHub sign-in failed');
}

/** The keys page shows the key itself, so it never needs the dialog. */
export function isKeysPage(): boolean {
  return window.location.pathname.replace(/\/$/, '') === KEYS_URL;
}

/** This page's address, marked so the API key dialog opens on return. */
export function pageWithKeyDialog(): string {
  const url = new URL(window.location.href);
  url.searchParams.set(KEY_DIALOG_PARAM, 'open');
  return url.href;
}

/** Whether this page was asked to open the dialog. Clears the mark, so a reload doesn't reopen it. */
export function takeKeyDialogRequest(): boolean {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(KEY_DIALOG_PARAM)) return false;

  url.searchParams.delete(KEY_DIALOG_PARAM);
  window.history.replaceState(window.history.state, '', url);
  return true;
}
