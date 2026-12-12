import { AQI_BANDS } from '../utils/metrics';

const RANGES = ['0–50', '51–100', '101–150', '151–200', '201–300', '301+'];

export default function AqiScale({ value }) {
  const pct = value == null ? null : Math.min(100, (value / 300) * 100);
  return (
    <div>
      <div className="relative">
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {AQI_BANDS.map((b, i) => (
            <div key={b.label} className="h-full" style={{ background: b.color, flex: i < 4 ? 1 : 0.9 }} />
          ))}
        </div>
        {pct != null && (
          <div className="absolute -top-1 h-[18px] w-1 -translate-x-1/2 rounded-full bg-ink ring-2 ring-white" style={{ left: `${pct}%` }} aria-hidden="true" />
        )}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        {AQI_BANDS.map((b, i) => (
          <li key={b.label} className="flex items-start gap-2 text-[12px]">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: b.color }} />
            <span>
              <span className="block font-medium text-ink">{b.label}</span>
              <span className="num text-ink-muted">{RANGES[i]}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
