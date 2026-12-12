import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, BellOff, CheckCheck, Info, Search } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import AlertItem from '../components/AlertItem';
import Dropdown from '../components/Dropdown';
import Segmented from '../components/Segmented';
import { ConfirmDialog } from '../components/Modal';
import { EmptyState } from '../components/Feedback';
import { useApp } from '../context/AppContext';
import { CATEGORY_META } from '../data/alerts';
import { useDocumentTitle } from '../utils/hooks';

const SEVERITY_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

export default function Alerts() {
  useDocumentTitle('Alerts & Notifications');
  const { alerts, stations, markAllRead, dismissAlert, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const [severity, setSeverity] = useState('all');
  const [readState, setReadState] = useState('all');
  const [category, setCategory] = useState(params.get('category') ?? 'all');
  const [q, setQ] = useState('');
  const [pending, setPending] = useState(null);
  const focus = params.get('focus');

  useEffect(() => {
    if (!focus) return;
    const el = document.getElementById(`alert-${focus}`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focus]);

  const counts = useMemo(
    () => ({
      critical: alerts.filter((a) => a.severity === 'critical'),
      warning: alerts.filter((a) => a.severity === 'warning'),
      info: alerts.filter((a) => a.severity === 'info'),
    }),
    [alerts],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return [...alerts]
      .sort((a, b) => b.time - a.time)
      .filter((a) => severity === 'all' || a.severity === severity)
      .filter((a) => readState === 'all' || (readState === 'unread' ? !a.read : a.read))
      .filter((a) => category === 'all' || a.category === category)
      .filter((a) => {
        if (!term) return true;
        const st = stations.find((s) => s.id === a.stationId);
        return [a.title, a.description, a.metric, st?.name, a.stationId].some((f) => f?.toLowerCase().includes(term));
      });
  }, [alerts, severity, readState, category, q, stations]);

  const unreadInView = filtered.filter((a) => !a.read);

  const summary = [
    { key: 'critical', label: 'Critical', icon: AlertOctagon, color: 'text-critical bg-critical/10' },
    { key: 'warning', label: 'Warnings', icon: AlertTriangle, color: 'text-warning bg-warning/12' },
    { key: 'info', label: 'Information', icon: Info, color: 'text-info bg-info/10' },
  ];

  return (
    <div>
      <PageHeader
        title="Alerts & notifications"
        description="Threshold breaches, station faults and maintenance notices. Alerts are generated from simulated data for this prototype."
        actions={
          <button
            type="button"
            className="btn-primary"
            disabled={!unreadInView.length}
            onClick={() => {
              markAllRead(unreadInView.map((a) => a.id));
              notify(`Marked ${unreadInView.length} alert${unreadInView.length > 1 ? 's' : ''} as read.`);
            }}
          >
            <CheckCheck size={16} /> Mark {severity === 'all' && category === 'all' && !q ? 'all' : 'shown'} as read
          </button>
        }
      />

      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summary.map((s) => {
          const list = counts[s.key];
          const unread = list.filter((a) => !a.read).length;
          const active = severity === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => setSeverity(active ? 'all' : s.key)}
              aria-pressed={active}
              className={`card card-hover flex items-center gap-3 p-4 text-left ${active ? 'ring-2 ring-forest/40' : ''}`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${s.color}`}>
                <s.icon size={19} />
              </span>
              <span className="flex-1">
                <span className="block text-[12.5px] text-ink-muted">{s.label}</span>
                <span className="num font-display text-[22px] font-semibold leading-tight">{list.length}</span>
              </span>
              <span className="text-right text-[12px] text-ink-muted">
                <span className="num block font-semibold text-ink">{unread}</span>
                unread
              </span>
            </button>
          );
        })}
      </section>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-3 lg:flex-row lg:items-center">
          <Segmented value={severity} onChange={setSeverity} options={SEVERITY_OPTIONS} label="Filter by severity" />
          <Segmented
            value={readState}
            onChange={setReadState}
            options={[
              { value: 'all', label: 'All' },
              { value: 'unread', label: 'Unread' },
              { value: 'read', label: 'Read' },
            ]}
            label="Filter by read state"
          />
          <Dropdown
            value={category}
            onChange={(v) => {
              setCategory(v);
              const next = new URLSearchParams(params);
              if (v === 'all') next.delete('category');
              else next.set('category', v);
              setParams(next, { replace: true });
            }}
            className="lg:w-56"
            options={[{ value: 'all', label: 'All categories' }, ...Object.entries(CATEGORY_META).map(([k, v]) => ({ value: k, label: v }))]}
          />
          <label className="relative flex-1">
            <span className="sr-only">Search alerts</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input type="search" className="input h-9 pl-9" placeholder="Search alerts or stations" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <p className="border-b border-line bg-sage-mist/40 px-5 py-2 text-[12px] text-ink-muted" aria-live="polite">
          Showing {filtered.length} of {alerts.length} alerts · {unreadInView.length} unread
        </p>
        {filtered.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No alerts match"
            description="Change the severity, category or read filters to see more."
            action={
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setSeverity('all');
                  setReadState('all');
                  setCategory('all');
                  setQ('');
                }}
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div>
            {filtered.map((a) => (
              <div key={a.id} id={`alert-${a.id}`} className={focus === a.id ? 'ring-2 ring-inset ring-leaf/50' : ''}>
                <AlertItem alert={a} onDismiss={setPending} />
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        danger
        title="Dismiss alert?"
        confirmLabel="Dismiss"
        message={`"${pending?.title}" will be removed from the log for this session. Reloading the page restores the demo alerts.`}
        onConfirm={() => {
          dismissAlert(pending.id);
          notify('Alert dismissed.', 'info');
        }}
      />
    </div>
  );
}
