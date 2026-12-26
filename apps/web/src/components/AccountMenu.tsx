import { Menu } from '@base-ui/react/menu';
import { type MouseEvent, useEffect, useState } from 'react';
import { KEYS_URL } from '../config';
import { authClient } from '../lib/auth-client';
import { isKeysPage, pageWithKeyDialog, signInWithGitHub, takeKeyDialogRequest } from '../lib/sign-in';
import ApiKeyDialog from './ApiKeyDialog';
import './account-menu.css';

type User = { name?: string | null; email?: string | null; image?: string | null };

/** Lets a new tab or window open the keys page as a normal link would. */
const opensElsewhere = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

function startSignIn(event: MouseEvent) {
  if (opensElsewhere(event)) return;
  event.preventDefault();
  signInWithGitHub(isKeysPage() ? window.location.href : pageWithKeyDialog()).catch(() => window.location.assign(KEYS_URL));
}

export default function AccountMenu() {
  const [user, setUser] = useState<User | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);

  useEffect(() => {
    const keyRequested = takeKeyDialogRequest();

    authClient.getSession().then(({ data }) => {
      setUser(data?.user ?? null);
      setKeyOpen(keyRequested && Boolean(data?.user));
    });
  }, []);

  if (!user) {
    return (
      <a className="btn primary" href={KEYS_URL} onClick={startSignIn}>
        Get API keys
      </a>
    );
  }

  const label = user.name || user.email || 'Account';
  const initial = (label.trim()[0] ?? '?').toUpperCase();

  async function signOut() {
    await authClient.signOut();
    window.location.href = '/';
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger className="account-trigger" aria-label="Account menu">
          {user.image ? (
            <img className="account-avatar" src={user.image} alt="" width={30} height={30} />
          ) : (
            <span className="account-initial">{initial}</span>
          )}
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="account-positioner" side="bottom" align="end" sideOffset={8}>
            <Menu.Popup className="account-popup">
              <div className="account-who">
                <span className="account-name">{user.name || 'Signed in'}</span>
                {user.email ? <span className="account-email">{user.email}</span> : null}
              </div>
              <Menu.Item className="account-item" onClick={() => setKeyOpen(!isKeysPage())}>
                API keys
              </Menu.Item>
              <Menu.Item className="account-item account-signout" onClick={signOut}>
                Sign out
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <ApiKeyDialog open={keyOpen} onClose={() => setKeyOpen(false)} />
    </>
  );
}
