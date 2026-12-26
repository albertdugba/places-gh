import { useState } from 'react';

const COPIED_MS = 1400;

type Props = { value: string };

const COPY_ICON = 'M9 9h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V9ZM5 15H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h9a1 1 0 0 1 1 1v1';
const DONE_ICON = 'm5 12.5 4.5 4.5L19 7.5';

export default function KeyField({ value }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <div className="key-field">
      <code className="key-code">{value}</code>
      <button
        type="button"
        className="key-copy"
        onClick={copy}
        data-copied={copied || undefined}
        aria-label={copied ? 'Copied' : 'Copy API key'}
        title={copied ? 'Copied' : 'Copy'}
      >
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d={copied ? DONE_ICON : COPY_ICON} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}
