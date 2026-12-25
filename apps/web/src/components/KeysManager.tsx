// The /keys account page. One key per account: generated automatically on first
// sign-in, revealed once, and replaceable with Regenerate (revoke + re-issue).
import { Dialog } from '@base-ui/react/dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { authClient } from '../lib/auth-client';
import './keys.css';

type ApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  prefix: string | null;
  createdAt: string | Date;
  lastRequest: string | Date | null;
  enabled: boolean;
};

type User = { name?: string | null; email?: string | null };

function maskedKey(key: ApiKey): string {
  const head = `${key.prefix ?? ''}${key.start ?? ''}`;
  return `${head || 'pgh'}${'•'.repeat(24)}`;
}

function when(value: string | Date | null): string {
  if (!value) return 'never';
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function KeysManager() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef(false);

  const loadKeys = useCallback(async () => {
    const { data } = await authClient.apiKey.list();
    const raw = Array.isArray(data) ? data : ((data as { apiKeys?: ApiKey[] } | null)?.apiKeys ?? []);
    const list = (raw as ApiKey[]).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setKeys(list);
    return list;
  }, []);

  const mintKey = useCallback(async () => {
    const { data } = await authClient.apiKey.create({ name: 'Default key' });
    if (data?.key) setCreated(data.key);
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
        await mintKey();
        await loadKeys();
      }
    } catch {
      setError("We couldn't load your API key. Check your connection and try again.");
    }
  }, [loadKeys, mintKey]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  async function regenerate() {
    if (!keys) return;
    setBusy(true);
    setError(null);
    try {
      const previous = keys;
      await mintKey();
      for (const key of previous) await authClient.apiKey.delete({ keyId: key.id });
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
      for (const key of keys) await authClient.apiKey.delete({ keyId: key.id });
      await loadKeys();
    } catch {
      setError("We couldn't revoke your key. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      await mintKey();
      await loadKeys();
    } catch {
      setError("We couldn't generate a key. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!created) return;
    await navigator.clipboard.writeText(created);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  if (user === undefined) {
    return <div className="keys-state">Loading…</div>;
  }

  if (user === null) {
    return (
      <div className="keys-state">
        <h1 className="keys-state-title">Sign in to get your API key</h1>
        <p className="keys-state-sub">Sign in with GitHub and we'll generate a key for the PlacesGH API.</p>
        <button
          className="btn primary"
          type="button"
          onClick={() => authClient.signIn.social({ provider: 'github', callbackURL: `${window.location.origin}/keys` })}
        >
          Continue with GitHub
        </button>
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

      <Dialog.Root
        open={created !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreated(null);
            setCopied(false);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="key-backdrop" />
          <Dialog.Popup className="key-popup">
            <div className="key-head">
              <span className="key-badge" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="8" cy="15" r="4" />
                  <path d="M10.85 12.15 19 4m-3 0 3 3m-5 2 2 2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <Dialog.Title className="key-title">Your API key</Dialog.Title>
              <Dialog.Description className="key-desc">
                Copy it now and store it safely — for your security it won't be shown again.
              </Dialog.Description>
            </div>

            <div className="key-field">
              <code className="key-code">{created}</code>
              <button type="button" className="key-copy" onClick={copy} data-copied={copied || undefined}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="key-actions">
              <Dialog.Close className="btn primary key-done">Done</Dialog.Close>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
