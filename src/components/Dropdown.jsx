import { useCallback, useId, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useClickOutside, useMenuPosition } from '../utils/hooks';

// Accessible single-select dropdown used for filters across the app.
export default function Dropdown({ value, onChange, options, label, icon: Icon, align = 'left', className = '', buttonClassName = '', width = 'w-60' }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close, open);
  const panel = useMenuPosition(open, align);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const onKey = (e) => {
    if (!open) return;
    const i = options.findIndex((o) => o.value === value);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(options[Math.min(options.length - 1, i + 1)].value);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(options[Math.max(0, i - 1)].value);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      close();
    }
  };

  return (
    <div ref={ref} className={`relative ${className}`} onKeyDown={onKey}>
      <button
        type="button"
        className={`chip h-9 w-full justify-between ${buttonClassName}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && <Icon size={15} className="shrink-0 text-ink-muted" />}
          {label && <span className="hidden text-ink-muted sm:inline">{label}</span>}
          <span className="truncate text-ink">{current?.label ?? 'Select'}</span>
        </span>
        <ChevronDown size={15} className={`shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={panel}
          id={id}
          role="listbox"
          className={`animate-pop absolute top-full z-[900] mt-1.5 max-h-72 max-w-[calc(100vw-1rem)] overflow-auto rounded-lg border border-line bg-white p-1 shadow-pop ${width}`}
        >
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-sage-mist ${o.value === value ? 'font-medium text-forest' : 'text-ink-soft'}`}
                onClick={() => {
                  onChange(o.value);
                  close();
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate">{o.label}</span>
                  {o.hint && <span className="block truncate text-[11.5px] font-normal text-ink-muted">{o.hint}</span>}
                </span>
                {o.value === value && <Check size={15} className="shrink-0" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
