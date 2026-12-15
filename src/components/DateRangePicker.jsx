import { useCallback, useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useClickOutside, useMenuPosition } from '../utils/hooks';
import { HISTORY_DAYS, RANGE_PRESETS, rangeLabel } from '../data/environmentalData';
import { addDays, isoDate, parseIsoDate } from '../utils/format';

// Global date filter. Every chart and summary reads the range from context.
export default function DateRangePicker({ align = 'right', compact = false }) {
  const { range, setRange } = useApp();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close, open);
  const panel = useMenuPosition(open, align);
  const today = new Date();
  const [start, setStart] = useState(isoDate(addDays(today, -13)));
  const [end, setEnd] = useState(isoDate(today));
  const [error, setError] = useState('');

  const min = isoDate(addDays(today, -(HISTORY_DAYS - 1)));
  const max = isoDate(today);

  const applyCustom = () => {
    if (!start || !end) return setError('Choose both dates.');
    if (start > end) return setError('Start date must be before the end date.');
    if (start < min || end > max) return setError(`Choose dates between ${min} and ${max} UTC.`);
    setError('');
    setRange({ preset: 'custom', start: parseIsoDate(start), end: parseIsoDate(end) });
    close();
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" className="chip h-9" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <CalendarDays size={15} className="text-ink-muted" />
        <span className={compact ? 'hidden sm:inline' : ''}>{rangeLabel(range)} UTC</span>
        <ChevronDown size={14} className="text-ink-muted" />
      </button>
      {open && (
        <div ref={panel} role="dialog" aria-label="Choose date range" className="animate-pop absolute top-full z-[900] mt-1.5 max-h-[calc(100dvh-8rem)] w-72 max-w-[calc(100vw-1rem)] overflow-auto rounded-lg border border-line bg-white p-3 shadow-pop">
          <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Quick ranges</p>
          <div className="grid grid-cols-2 gap-1.5">
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`chip justify-center ${range.preset === p.id ? 'chip-active' : ''}`}
                onClick={() => {
                  setRange({ preset: p.id });
                  close();
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="my-3 h-px bg-line" />
          <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-ink-muted">Custom range (UTC)</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[12px] text-ink-muted">
              From
              <input type="date" className="input mt-1 h-9 px-2 text-[12.5px]" min={min} max={max} value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label className="text-[12px] text-ink-muted">
              To
              <input type="date" className="input mt-1 h-9 px-2 text-[12.5px]" min={min} max={max} value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
          {error && <p className="field-error">{error}</p>}
          <button type="button" className="btn-primary mt-3 w-full" onClick={applyCustom}>
            Apply range
          </button>
        </div>
      )}
    </div>
  );
}
