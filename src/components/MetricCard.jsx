import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts';
import StatusBadge from './StatusBadge';
import { fmtNum } from '../utils/format';

// `better` says which direction is an improvement: 'down' for pollutants,
// 'up' for indices like WQI, 'none' for neutral readings like temperature.
function Change({ change, better = 'down', suffix = '%', comparison }) {
  if (change == null) return <span className="text-[12px] text-ink-muted">No comparison data</span>;
  const flat = Math.abs(change) < 0.5;
  const up = change > 0;
  const good = better === 'none' || flat ? null : better === 'down' ? !up : up;
  const color = good == null ? 'text-ink-soft' : good ? 'text-good' : 'text-critical';
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="flex items-center gap-1 text-[12px]">
      <span className={`inline-flex items-center gap-0.5 font-semibold ${color}`}>
        <Icon size={14} />
        {fmtNum(Math.abs(change), 1)}
        {suffix}
      </span>
      <span className="truncate text-ink-muted">{comparison}</span>
    </span>
  );
}

export default function MetricCard({ icon: Icon, label, value, unit, decimals = 0, status, change, changeSuffix, better, comparison = 'vs previous period', spark = [], color = '#2F7D59', to }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sage-light text-forest">
            <Icon size={16} />
          </span>
          <span className="truncate text-[13px] font-medium text-ink-soft">{label}</span>
        </div>
        {status && <StatusBadge tone={status.tone}>{status.label}</StatusBadge>}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="num flex items-baseline gap-1">
          <span className="font-display text-[26px] font-semibold leading-none tracking-tight text-ink">{fmtNum(value, decimals)}</span>
          {unit && <span className="text-[13px] font-medium text-ink-muted">{unit}</span>}
        </div>
        <div className="h-10 w-16 shrink-0 overflow-hidden 2xl:w-24" aria-hidden="true">
          {spark.length > 1 && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spark} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
                <defs>
                  <linearGradient id={`spark-${label.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.6} fill={`url(#spark-${label.replace(/\W/g, '')})`} isAnimationActive={false} dot={{ r: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
      <div className="mt-3 border-t border-line/80 pt-2.5">
        <Change change={change} better={better} suffix={changeSuffix} comparison={comparison} />
      </div>
    </>
  );
  const cls = 'card card-hover block p-4';
  return to ? (
    <Link to={to} className={cls} aria-label={`${label}: ${fmtNum(value, decimals)} ${unit ?? ''}. Open details`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatTile({ label, value, unit, decimals = 0, hint, tone, icon: Icon }) {
  const toneColor = { good: 'text-good', moderate: 'text-[#9a6514]', warning: 'text-[#a65414]', critical: 'text-critical', info: 'text-info' }[tone];
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-[12.5px] font-medium text-ink-muted">{label}</p>
        {Icon && <Icon size={15} className="text-ink-muted" />}
      </div>
      <p className="num mt-2 flex items-baseline gap-1">
        <span className="font-display text-[24px] font-semibold leading-none tracking-tight">{fmtNum(value, decimals)}</span>
        {unit && <span className="text-[12.5px] text-ink-muted">{unit}</span>}
      </p>
      {hint && <p className={`mt-1.5 text-[12px] ${toneColor ?? 'text-ink-muted'}`}>{hint}</p>}
    </div>
  );
}
