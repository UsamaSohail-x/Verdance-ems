import { AlertTriangle, CheckCircle2, Info, SearchX, X, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Skeleton({ className = '' }) {
  return <div className={`skeleton rounded-md ${className}`} aria-hidden="true" />;
}

export function PageSkeleton({ full = false }) {
  return (
    <div className={`${full ? 'min-h-screen p-6' : ''} space-y-4`} role="status" aria-label="Loading page">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = SearchX, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-sage-light text-forest">
        <Icon size={20} />
      </div>
      <p className="font-display text-[14.5px] font-semibold text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', description, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-critical/10 text-critical">
        <AlertTriangle size={20} />
      </div>
      <p className="font-display text-[14.5px] font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-muted">{description}</p>}
      {onRetry && (
        <button type="button" className="btn-secondary mt-4" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function NoData({ message = 'No readings for this selection' }) {
  return (
    <div className="flex h-full min-h-[160px] items-center justify-center rounded-lg border border-dashed border-line-strong bg-sage-mist/40 text-[12.5px] text-ink-muted">
      {message}
    </div>
  );
}

const TOAST_ICON = { good: CheckCircle2, critical: XCircle, info: Info, warning: AlertTriangle };
const TOAST_COLOR = { good: 'text-good', critical: 'text-critical', info: 'text-info', warning: 'text-warning' };

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[1200] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const Icon = TOAST_ICON[t.tone] ?? Info;
        return (
          <div key={t.id} className="animate-toast pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-white px-3.5 py-3 shadow-pop">
            <Icon size={18} className={`mt-px shrink-0 ${TOAST_COLOR[t.tone] ?? 'text-info'}`} />
            <p className="flex-1 text-[13px] text-ink">{t.message}</p>
            <button type="button" className="text-ink-muted hover:text-ink" onClick={() => dismissToast(t.id)} aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
