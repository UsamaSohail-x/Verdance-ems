// Semicircular gauge drawn in SVG. `bands` colours the track.
export default function Gauge({ value, max, bands, label, sublabel, size = 220 }) {
  const r = 80;
  const cx = 100;
  const cy = 95;
  const arc = (from, to) => {
    const a0 = Math.PI * (1 - from);
    const a1 = Math.PI * (1 - to);
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy - r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy - r * Math.sin(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const v = value == null ? null : Math.min(1, Math.max(0, value / max));
  let prev = 0;
  const angle = v == null ? null : Math.PI * (1 - v);
  return (
    <svg viewBox="0 0 200 118" width="100%" style={{ maxWidth: size }} role="img" aria-label={`${label}: ${value ?? 'no data'}`}>
      {bands.map((b) => {
        const to = Math.min(1, b.max / max);
        const d = arc(prev + 0.004, to - 0.004);
        prev = to;
        return to > 0 ? <path key={b.label} d={d} stroke={b.color} strokeWidth="13" fill="none" strokeLinecap="butt" opacity={0.9} /> : null;
      })}
      {angle != null && (
        <g>
          <line x1={cx} y1={cy} x2={cx + (r - 22) * Math.cos(angle)} y2={cy - (r - 22) * Math.sin(angle)} stroke="#1D2922" strokeWidth="3" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="6" fill="#1D2922" />
          <circle cx={cx} cy={cy} r="2.5" fill="#fff" />
        </g>
      )}
      <text x="20" y="114" fontSize="9" fill="#78857D" textAnchor="middle">0</text>
      <text x="180" y="114" fontSize="9" fill="#78857D" textAnchor="middle">{max}+</text>
      {sublabel && <text x={cx} y="114" fontSize="9.5" fill="#78857D" textAnchor="middle">{sublabel}</text>}
    </svg>
  );
}
