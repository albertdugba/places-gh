// Nav account control: signed out, a "Get API keys" button that starts GitHub
// sign-in; signed in, an avatar menu with the keys page and sign-out.
import { Menu } from '@base-ui/react/menu';
import { useEffect, useState } from 'react';
import { authClient } from '../lib/auth-client';
import './account-menu.css';

type User = { name?: string | null; email?: string | null; image?: string | null };

export default function AccountMenu() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    authClient.getSession().then(({ data }) => setUser(data?.user ?? null));
  }, []);

  if (user === undefined) return null;

  if (user === null) {
    return (
      <button
        className="btn primary account-cta"
        type="button"
        onClick={() => authClient.signIn.social({ provider: 'github', callbackURL: `${window.location.origin}/keys` })}
      >
        Get API keys
      </button>
    );
  }

  const label = user.name || user.email || 'Account';
  const initial = (label.trim()[0] ?? '?').toUpperCase();

  async function signOut() {
    await authClient.signOut();
    window.location.href = '/';
  }

  return (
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
            <Menu.Item
              className="account-item"
              onClick={() => {
                window.location.href = '/keys';
              }}
            >
              API keys
            </Menu.Item>
            <Menu.Item className="account-item account-signout" onClick={signOut}>
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
