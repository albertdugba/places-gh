// An iOS-style pull-down menu built on Base UI's Select. A hidden native
// <select> carries the value, so the playground script reads it and listens
// for "change" exactly as it would for a plain select.
import { Select } from '@base-ui/react/select';
import { useEffect, useRef, useState } from 'react';
import './glass-select.css';

export type Option = [value: string, label: string];
export type OptionGroup = [label: string | null, options: Option[]];

type Props = {
  label: string;
  groups: OptionGroup[];
  attributes: Record<string, string>;
};

const CHECK = 'M4 10.5 8 14.5 16 5.5';

export default function GlassSelect({ label, groups, attributes }: Props) {
  const options = groups.flatMap(([, members]) => members);
  const [value, setValue] = useState(options[0]?.[0] ?? '');
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const native = useRef<HTMLSelectElement>(null);

  // Inside the playground the menu picks up its colours and stays on the iPad screen.
  useEffect(() => {
    setContainer(native.current?.closest<HTMLElement>('[data-playground]') ?? null);
  }, []);

  function choose(next: string | null) {
    const select = native.current;
    if (next === null || !select) return;

    setValue(next);
    select.value = next;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  return (
    <>
      <select ref={native} {...attributes} hidden aria-hidden="true" tabIndex={-1} defaultValue={value}>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>

      <Select.Root items={Object.fromEntries(options)} value={value} onValueChange={choose}>
        <Select.Trigger className="glass-select-trigger" aria-label={label}>
          <Select.Value />
        </Select.Trigger>

        <Select.Portal container={container}>
          <Select.Positioner
            className="glass-select-positioner"
            side="bottom"
            align="end"
            sideOffset={6}
            alignItemWithTrigger={false}
            collisionPadding={10}
          >
            <Select.Popup className="glass-select-popup">
              {groups.map(([groupLabel, members]) => (
                <Select.Group key={groupLabel ?? 'all'} className="glass-select-group">
                  {groupLabel && (
                    <Select.GroupLabel className="glass-select-group-label">{groupLabel}</Select.GroupLabel>
                  )}
                  {members.map(([optionValue, optionLabel]) => (
                    <Select.Item key={optionValue} value={optionValue} className="glass-select-item">
                      <Select.ItemIndicator className="glass-select-check">
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d={CHECK} />
                        </svg>
                      </Select.ItemIndicator>
                      <Select.ItemText>{optionLabel}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Group>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </>
  );
}
