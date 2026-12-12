const TONES = {
  good: 'bg-good/10 text-good ring-good/20',
  moderate: 'bg-moderate/15 text-[#9a6514] ring-moderate/25',
  warning: 'bg-warning/12 text-[#a65414] ring-warning/25',
  critical: 'bg-critical/10 text-critical ring-critical/20',
  info: 'bg-info/10 text-[#2f6aa6] ring-info/20',
  neutral: 'bg-ink-muted/10 text-ink-soft ring-ink-muted/20',
  forest: 'bg-sage-light text-forest ring-forest/15',
};

const DOTS = {
  good: 'bg-good',
  moderate: 'bg-moderate',
  warning: 'bg-warning',
  critical: 'bg-critical',
  info: 'bg-info',
  neutral: 'bg-ink-muted',
  forest: 'bg-forest',
};

export default function StatusBadge({ tone = 'neutral', children, dot = true, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset ${TONES[tone] ?? TONES.neutral} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOTS[tone] ?? DOTS.neutral}`} />}
      {children}
    </span>
  );
}

export function DemoTag({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md bg-sage-light px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-forest ${className}`} title="All readings in this prototype are simulated">
      Simulated data
    </span>
  );
}
