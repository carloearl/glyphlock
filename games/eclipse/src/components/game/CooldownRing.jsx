import { Flame, Ghost, Shield, Sun, Zap } from 'lucide-react';

export const ABILITY_ICONS = {
  overdrive: Flame,
  phase: Ghost,
  bulwark: Shield,
  nova: Sun,
};

export function abilityIcon(id) {
  return ABILITY_ICONS[id] || Zap;
}

export default function CooldownRing({ pct = 1, color = '#ffb254', size = 60, stroke = 3 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className="pointer-events-none absolute inset-0 -rotate-90"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.max(0, Math.min(1, pct)))}
        style={{ transition: 'stroke-dashoffset 90ms linear' }}
      />
    </svg>
  );
}
