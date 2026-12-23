// An iOS segmented control on Base UI's Tabs, whose indicator slides to the
// chosen segment. A hidden input carries the value, so the playground script
// reads it from the form and hears "change", as it would from radio buttons.
import { Tabs } from '@base-ui/react/tabs';
import { useEffect, useRef, useState } from 'react';
import './segmented-choice.css';

export type Choice = [value: string, label: string];

type Props = {
  name: string;
  label: string;
  choices: Choice[];
  // Leave out to start with nothing chosen.
  initial?: string;
  columns?: number;
};

export default function SegmentedChoice({
  name,
  label,
  choices,
  initial = '',
  columns = choices.length,
}: Props) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  const announced = useRef(initial);

  // Clearing the form (form.reset()) brings back the first choice.
  useEffect(() => {
    const form = input.current?.form;
    const reset = () => setValue(initial);

    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initial]);

  // Tells the form, once the hidden input holds the new value.
  useEffect(() => {
    if (value === announced.current) return;

    announced.current = value;
    input.current?.dispatchEvent(new Event('change', { bubbles: true }));
  }, [value]);

  return (
    <Tabs.Root value={value || null} onValueChange={(next) => setValue(String(next))} className="segmented">
      <Tabs.List
        className="segmented-list"
        aria-label={label}
        style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
      >
        {choices.map(([choice, text]) => (
          <Tabs.Tab key={choice} value={choice} className="segmented-tab">
            {text}
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="segmented-indicator" />
      </Tabs.List>
      <input ref={input} type="hidden" name={name} value={value} />
    </Tabs.Root>
  );
}
