export function LogoMark({ size = 32, light = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill={light ? '#E7F0E8' : '#174D3A'} />
      <path d="M9 21c0-7 5-11 14-12-1 9-5 14-12 14" fill="none" stroke={light ? '#174D3A' : '#A5C6AD'} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 23l7-7" stroke={light ? '#2F7D59' : '#fff'} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ light = false, compact = false, subtitle = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark light={light} />
      {!compact && (
        <div className="leading-tight">
          <div className={`font-display text-[16px] font-bold tracking-tight ${light ? 'text-white' : 'text-forest'}`}>Verdance</div>
          {subtitle && (
            <div className={`text-[10.5px] font-medium ${light ? 'text-sage' : 'text-ink-muted'}`}>Environmental Monitoring System</div>
          )}
        </div>
      )}
    </div>
  );
}
