import { Menu } from '@base-ui/react/menu';
import { type ReactNode, useEffect, useState } from 'react';
import { authClient } from '../lib/auth-client';
import './account-menu.css';

type User = { name?: string | null; email?: string | null; image?: string | null };

type Props = { children?: ReactNode };

export default function AccountMenu({ children }: Props) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    authClient.getSession().then(({ data }) => setUser(data?.user ?? null));
  }, []);

  if (!user) return children;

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
