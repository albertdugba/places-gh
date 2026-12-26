import { Dialog } from '@base-ui/react/dialog';
import type { ReactNode } from 'react';
import './keys.css';

type Props = {
  open: boolean;
  onClose: () => void;
  description: string;
  children: ReactNode;
};

/** The frame every API key dialog shares: icon, title and what to do next. */
export default function KeyDialog({ open, onClose, description, children }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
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
            <Dialog.Description className="key-desc">{description}</Dialog.Description>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
