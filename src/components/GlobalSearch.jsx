import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, FileText, MapPin, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useClickOutside } from '../utils/hooks';
import { ALL_PAGES } from './navigation';
import { STATUS_META } from '../data/monitoringStations';

// Searches pages, stations and alerts. Press "/" anywhere to focus it.
export default function GlobalSearch({ mobile = false, onDone }) {
  const { stations, alerts } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(mobile);
  const [active, setActive] = useState(0);
  const input = useRef(null);
  const close = useCallback(() => {
    setOpen(false);
    onDone?.();
  }, [onDone]);
  const ref = useClickOutside(close, open && !mobile);

  useEffect(() => {
    if (mobile) input.current?.focus();
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobile]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const match = (...fields) => fields.some((f) => f && f.toLowerCase().includes(term));
    const pages = ALL_PAGES.filter((p) => match(p.label, p.section)).map((p) => ({ type: 'Page', icon: FileText, title: p.label, sub: p.section, to: p.to }));
    const sts = stations
      .filter((s) => match(s.name, s.id, s.area, s.setting))
      .map((s) => ({ type: 'Station', icon: MapPin, title: s.name, sub: `${s.id} · ${s.area} · ${STATUS_META[s.status].label}`, to: `/locations/${s.id}` }));
    const als = alerts
      .filter((a) => match(a.title, a.description, a.metric))
      .slice(0, 5)
      .map((a) => ({ type: 'Alert', icon: Bell, title: a.title, sub: stations.find((s) => s.id === a.stationId)?.name ?? 'Network-wide', to: `/alerts?focus=${a.id}` }));
    return [...pages, ...sts, ...als].slice(0, 10);
  }, [q, stations, alerts]);

  const go = (r) => {
    navigate(r.to);
    setQ('');
    close();
    input.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' && results[active]) {
      go(results[active]);
    } else if (e.key === 'Escape') {
      close();
      input.current?.blur();
    }
  };

  return (
    <div ref={ref} className="relative w-full">
      <label className="relative block">
        <span className="sr-only">Search stations, alerts and pages</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input
          ref={input}
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search stations, alerts, pages"
          className="input h-9 bg-canvas pl-9 pr-10"
          role="combobox"
          aria-expanded={open && q.length > 0}
          aria-controls="global-search-results"
          aria-autocomplete="list"
        />
        {!mobile && !q && <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line-strong bg-white px-1.5 text-[11px] text-ink-muted xl:block">/</kbd>}
        {q && (
          <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink" onClick={() => setQ('')} aria-label="Clear search">
            <X size={15} />
          </button>
        )}
      </label>
      {open && q.trim() && (
        <div id="global-search-results" role="listbox" className={`animate-pop z-[950] mt-1.5 overflow-hidden rounded-lg border border-line bg-white shadow-pop ${mobile ? '' : 'absolute left-0 right-0'}`}>
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-[13px] text-ink-muted">No stations, alerts or pages match “{q}”.</p>
          ) : (
            <ul className="max-h-96 overflow-auto p-1">
              {results.map((r, i) => (
                <li key={`${r.type}-${r.to}-${r.title}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left ${i === active ? 'bg-sage-mist' : ''}`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sage-light text-forest">
                      <r.icon size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{r.title}</span>
                      <span className="block truncate text-[11.5px] text-ink-muted">{r.sub}</span>
                    </span>
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">{r.type}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
