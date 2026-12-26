import { useState } from 'react';

const COPIED_MS = 1400;

type Props = { value: string };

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
      <button type="button" className="key-copy" onClick={copy} data-copied={copied || undefined}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
