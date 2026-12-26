import { Dialog } from '@base-ui/react/dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KEYS_URL } from '../config';
import { type ApiKey, createKey, deleteKeys, listKeys, maskedKey, replaceKeys } from '../lib/api-keys';
import { authClient } from '../lib/auth-client';
import { signInWithGitHub } from '../lib/sign-in';
import KeyDialog from './KeyDialog';
import KeyField from './KeyField';
import './keys.css';

type User = { name?: string | null; email?: string | null };

function when(value: string | Date | null): string {
  if (!value) return 'never';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function KeysManager() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef(false);

  const loadKeys = useCallback(async () => {
    const list = await listKeys();
    setKeys(list);
    return list;
  }, []);

  const bootstrap = useCallback(async () => {
    setError(null);
    try {
      const { data } = await authClient.getSession();
      setUser(data?.user ?? null);
      if (!data?.session) return;
      const list = await loadKeys();
      if (list.length === 0 && !autoTried.current) {
        autoTried.current = true;
        setCreated(await createKey());
        await loadKeys();
      }
    } catch {
      setError("We couldn't load your API key. Check your connection and try again.");
    }
  }, [loadKeys]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  async function regenerate() {
    if (!keys) return;
    setBusy(true);
    setError(null);
    try {
      setCreated(await replaceKeys(keys));
      await loadKeys();
    } catch {
      setError("We couldn't regenerate your key. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!keys) return;
    setBusy(true);
    setError(null);
    try {
      await deleteKeys(keys);
      await loadKeys();
    } catch {
      setError("We couldn't revoke your key. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signIn() {
    setError(null);
    await signInWithGitHub(new URL(KEYS_URL, window.location.origin).href).catch(() => {
      setError("We couldn't reach GitHub. Try again.");
    });
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      setCreated(await createKey());
      await loadKeys();
    } catch {
      setError("We couldn't generate a key. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (user === undefined) {
    return <div className="keys-state">Loading…</div>;
  }

  if (user === null) {
    return (
      <div className="keys-state">
        <h1 className="keys-state-title">Sign in to get your API key</h1>
        <p className="keys-state-sub">Sign in with GitHub and we'll generate a key for the PlacesGH API.</p>
        <button className="btn primary" type="button" onClick={signIn}>
          Continue with GitHub
        </button>
        {error ? <p className="keys-state-error">{error}</p> : null}
      </div>
    );
  }

  const key = keys?.[0] ?? null;

  return (
    <div className="keys">
      <header className="keys-head">
        <h1 className="keys-title">API key</h1>
        <p className="keys-sub">
          Send it as <code>Authorization: Bearer &lt;key&gt;</code>. Keep it secret — anyone with it can use your quota.
        </p>
      </header>

      {error ? (
        <div className="keys-empty">
          <p className="keys-empty-text">{error}</p>
          <button className="btn primary" type="button" onClick={bootstrap} disabled={busy}>
            Try again
          </button>
        </div>
      ) : keys === null ? (
        <div className="keys-empty">Loading…</div>
      ) : key ? (
        <div className="keys-card">
          <div className="keys-card-top">
            <span className="keys-card-label">Your API key</span>
            <span className="keys-card-status">Active</span>
          </div>
          <code className="keys-card-key">{maskedKey(key)}</code>
          <p className="keys-card-meta">
            Created {when(key.createdAt)} · Last used {when(key.lastRequest)}
          </p>
          <div className="keys-card-actions">
            <button className="btn" type="button" onClick={revoke} disabled={busy}>
              Revoke
            </button>
            <button className="btn primary" type="button" onClick={regenerate} disabled={busy}>
              {busy ? 'Working…' : 'Regenerate'}
            </button>
          </div>
        </div>
      ) : (
        <div className="keys-empty">
          <p className="keys-empty-text">You don't have an active key.</p>
          <button className="btn primary" type="button" onClick={generate} disabled={busy}>
            {busy ? 'Generating…' : 'Generate a key'}
          </button>
        </div>
      )}

      <KeyDialog
        open={created !== null}
        onClose={() => setCreated(null)}
        description="Copy it now and store it safely. For your security, it won't be shown again."
      >
        {created ? <KeyField value={created} /> : null}
        <div className="key-actions">
          <Dialog.Close className="btn primary key-done">Done</Dialog.Close>
        </div>
      </KeyDialog>
    </div>
  );
}
