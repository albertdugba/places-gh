import { Dialog } from '@base-ui/react/dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KEYS_URL } from '../config';
import { type ApiKey, createKey, listKeys, maskedKey, replaceKeys } from '../lib/api-keys';
import KeyDialog from './KeyDialog';
import KeyField from './KeyField';

type State =
  { status: 'loading' } | { status: 'created'; key: string } | { status: 'existing'; keys: ApiKey[] } | { status: 'failed' };

type Props = { open: boolean; onClose: () => void };

const LOADING: State = { status: 'loading' };

const DESCRIPTIONS: Record<State['status'], string> = {
  loading: 'Getting your key ready…',
  created: "Copy it now and store it safely. For your security, it won't be shown again.",
  existing:
    'You already have a key. It was only shown in full when you created it. If you lost it, replace it: the old one stops working straight away.',
  failed: "We couldn't get your API key. Check your connection and try again.",
};

/** A first key is created straight away; an existing one can only be replaced. */
async function firstOrExistingKey(): Promise<State> {
  const keys = await listKeys();
  return keys.length > 0 ? { status: 'existing', keys } : { status: 'created', key: await createKey() };
}

/** Gives a signed-in person their API key without leaving the page. */
export default function ApiKeyDialog({ open, onClose }: Props) {
  const [state, setState] = useState<State>(LOADING);
  const busy = useRef(false);

  const run = useCallback(async (request: () => Promise<State>) => {
    if (busy.current) return;
    busy.current = true;
    setState(LOADING);
    setState(await request().catch((): State => ({ status: 'failed' })));
    busy.current = false;
  }, []);

  useEffect(() => {
    if (open) run(firstOrExistingKey);
  }, [open, run]);

  const replace = (keys: ApiKey[]) => run(async () => ({ status: 'created', key: await replaceKeys(keys) }));

  return (
    <KeyDialog open={open} onClose={onClose} description={DESCRIPTIONS[state.status]}>
      {state.status === 'loading' && <div className="key-field key-waiting" aria-hidden="true" />}
      {state.status === 'created' && <KeyField value={state.key} />}
      {state.status === 'existing' && <code className="key-field key-masked">{maskedKey(state.keys[0]!)}</code>}

      <div className="key-actions">
        {state.status === 'existing' && (
          <>
            <a className="key-manage" href={KEYS_URL}>
              Manage
            </a>
            <button type="button" className="btn" onClick={() => replace(state.keys)}>
              Replace
            </button>
          </>
        )}
        {state.status === 'failed' && (
          <button type="button" className="btn" onClick={() => run(firstOrExistingKey)}>
            Try again
          </button>
        )}
        <Dialog.Close className="btn primary key-done">Done</Dialog.Close>
      </div>
    </KeyDialog>
  );
}
