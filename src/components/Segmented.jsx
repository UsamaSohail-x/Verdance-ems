export default function Segmented({ value, onChange, options, size = 'md', label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line-strong bg-white p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`rounded-md font-medium transition-colors ${size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3 py-1.5 text-[12.5px]'} ${
              active ? 'bg-forest text-white shadow-sm' : 'text-ink-soft hover:bg-sage-mist'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
