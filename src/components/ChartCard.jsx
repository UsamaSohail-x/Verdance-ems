import { fmtNum } from '../utils/format';

export default function ChartCard({ title, subtitle, actions, children, className = '', bodyClassName = '', footer }) {
  return (
    <section className={`card flex flex-col ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 pb-1 pt-4 sm:px-5">
        <div className="min-w-0">
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-sub mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={`flex-1 px-2 pb-3 pt-2 sm:px-3 ${bodyClassName}`}>{children}</div>
      {footer && <div className="border-t border-line px-4 py-2.5 sm:px-5">{footer}</div>}
    </section>
  );
}

// Shared tooltip so every chart reads the same way.
export function ChartTooltip({ active, payload, label, units = {}, decimals = {} }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-lg border border-line bg-white px-3 py-2 shadow-pop">
      <p className="mb-1.5 text-[11.5px] font-semibold text-ink-muted">{label}</p>
      <ul className="space-y-1">
        {payload.map((p) => (
          <li key={p.dataKey} className="flex items-center justify-between gap-4 text-[12.5px]">
            <span className="flex items-center gap-1.5 text-ink-soft">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke || p.fill }} />
              {p.name}
            </span>
            <span className="num font-semibold text-ink">
              {p.value == null ? 'No data' : `${fmtNum(p.value, decimals[p.dataKey] ?? 1)} ${units[p.dataKey] ?? ''}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const AXIS = {
  tickLine: false,
  axisLine: false,
  tick: { fontSize: 11, fill: '#78857D' },
};

export const GRID = { stroke: '#E9EEEA', strokeDasharray: '0', vertical: false };

export function Legend({ items }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-[12px] text-ink-soft">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`inline-block ${i.line ? 'h-0.5 w-3.5' : 'h-2.5 w-2.5 rounded-sm'}`} style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
