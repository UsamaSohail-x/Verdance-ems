import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, Check, Info, MapPin, RotateCcw } from 'lucide-react';
import { SEVERITY_META, CATEGORY_META } from '../data/alerts';
import { useApp } from '../context/AppContext';
import { fmtDateTime, timeAgo } from '../utils/format';
import StatusBadge from './StatusBadge';

const ICONS = { critical: AlertOctagon, warning: AlertTriangle, info: Info };
const ICON_STYLE = {
  critical: 'bg-critical/10 text-critical',
  warning: 'bg-warning/12 text-warning',
  info: 'bg-info/10 text-info',
};

export default function AlertItem({ alert, compact = false }) {
  const { stations, setAlertRead, acknowledgeAlert } = useApp();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const canAcknowledge = alert.open && !alert.acknowledgedAt && user.role === 'Environmental Administrator';
  const station = stations.find((s) => s.id === alert.stationId && s.sensors.some(sensor => sensor.id === alert.sensorId));
  const Icon = ICONS[alert.severity];

  if (compact) {
    return (
      <li className="flex gap-3 px-4 py-3 transition-colors hover:bg-sage-mist/60 sm:px-5">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${ICON_STYLE[alert.severity]}`}>
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className={`text-[13px] leading-snug ${alert.read ? 'text-ink-soft' : 'font-semibold text-ink'}`}>{alert.title}</p>
            {!alert.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-leaf" aria-label="Unread" />}
          </div>
          <p className="mt-0.5 truncate text-[12px] text-ink-muted">
            {station ? station.name : alert.stationId} · {timeAgo(alert.time)} · {alert.state}
          </p>
        </div>
      </li>
    );
  }

  return (
    <article className={`flex gap-3 border-b border-line px-4 py-4 last:border-b-0 sm:gap-4 sm:px-5 ${alert.read ? 'bg-white' : 'bg-sage-mist/50'}`}>
      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${ICON_STYLE[alert.severity]}`}>
        <Icon size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={`font-sans text-[14px] ${alert.read ? 'font-medium text-ink-soft' : 'font-semibold text-ink'}`}>{alert.title}</h3>
          <StatusBadge tone={SEVERITY_META[alert.severity].tone}>{SEVERITY_META[alert.severity].label}</StatusBadge>
          <StatusBadge tone={alert.open ? 'info' : 'neutral'} dot={false}>{alert.state}</StatusBadge>
          {!alert.read && <StatusBadge tone="forest" dot={false}>New</StatusBadge>}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">{alert.description}</p>
        {alert.acknowledgedAt && <p className="mt-1 text-xs text-ink-muted">Acknowledged {fmtDateTime(alert.acknowledgedAt)}</p>}
        {alert.closedAt && <p className="mt-1 text-xs text-ink-muted">Closed {fmtDateTime(alert.closedAt)}</p>}
        {canAcknowledge && (
          <button type="button" className="btn-secondary btn-sm mt-2" disabled={busy}
            onClick={async () => {
              setBusy(true);
              await acknowledgeAlert(alert.id);
              setBusy(false);
            }}>Acknowledge</button>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-muted">
          {station ? (
            <Link to={`/locations/${station.id}`} className="inline-flex items-center gap-1 hover:text-forest hover:underline">
              <MapPin size={13} />
              {station.name} <span className="text-ink-muted/70">({station.id})</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} /> {alert.stationId}
            </span>
          )}
          <span>{CATEGORY_META[alert.category]}</span>
          <span className="num font-medium text-ink-soft">{alert.metric}</span>
          <time dateTime={new Date(alert.time).toISOString()} title={fmtDateTime(alert.time)}>
            {fmtDateTime(alert.time)} · {timeAgo(alert.time)}
          </time>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-start">
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={() => setAlertRead(alert.id, !alert.read)}
          aria-label={alert.read ? `Mark "${alert.title}" as unread` : `Mark "${alert.title}" as read`}
        >
          {alert.read ? <RotateCcw size={14} /> : <Check size={14} />}
          <span className="hidden md:inline">{alert.read ? 'Mark unread' : 'Mark read'}</span>
        </button>
      </div>
    </article>
  );
}
