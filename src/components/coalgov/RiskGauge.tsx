import { cn } from "@/lib/utils";

type Props = {
  /** 0-100 — drives needle position and zone colour. */
  value: number;
  size?: number;
  /** Rendered under the number. Omit when the card already has a heading. */
  label?: string;
  /** Accessible name when `label` is not rendered. */
  srLabel?: string | undefined;
  /** Override the numeric readout (e.g. show real days while the needle is scaled). */
  readout?: string | undefined;
  /** Text under the numeric readout, e.g. a unit or trend. */
  caption?: string | undefined;
  /** Suffix rendered next to the number, e.g. "%" or "d". */
  suffix?: string | undefined;
  /** Low values are good (default). Set false when a high value is good. */
  higherIsWorse?: boolean;
  className?: string;
};


const GREEN = "#4CAF6D";
const AMBER = "#F2A93B";
const RED = "#E1553D";

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

/** Arc path across a value band of the semicircle (180° = 0, 0° = 100). */
function band(cx: number, cy: number, r: number, from: number, to: number) {
  const a1 = 180 - (from / 100) * 180;
  const a2 = 180 - (to / 100) * 180;
  const p1 = polar(cx, cy, r, a1);
  const p2 = polar(cx, cy, r, a2);
  return `M ${p1.x} ${p1.y} A ${r} ${r} 0 0 1 ${p2.x} ${p2.y}`;
}

export function zoneHex(value: number, higherIsWorse = true): string {
  const v = higherIsWorse ? value : 100 - value;
  return v > 65 ? RED : v >= 30 ? AMBER : GREEN;
}

/**
 * Signature analog instrument: semicircle dial with green/amber/red zones
 * and a needle — reused everywhere a score is displayed.
 */
export function RiskGauge({
  value,
  size = 132,
  label,
  srLabel,
  readout,
  caption,
  suffix,
  higherIsWorse = true,
  className,
}: Props) {
  const v = Math.max(0, Math.min(100, value));
  const w = size;
  const h = size * 0.62;
  const cx = w / 2;
  const cy = h - size * 0.06;
  const r = size * 0.4;
  const needleAngle = 180 - (v / 100) * 180;
  const tip = polar(cx, cy, r * 0.86, needleAngle);
  const hex = zoneHex(v, higherIsWorse);

  const zones = higherIsWorse
    ? ([
        [0, 30, GREEN],
        [30, 65, AMBER],
        [65, 100, RED],
      ] as const)
    : ([
        [0, 35, RED],
        [35, 70, AMBER],
        [70, 100, GREEN],
      ] as const);

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label ?? srLabel ?? "Score"}: ${readout ?? Math.round(value)}`}>
        {zones.map(([from, to, color]) => (
          <path
            key={`${from}-${to}`}
            d={band(cx, cy, r, from, to)}
            stroke={color}
            strokeOpacity={0.85}
            strokeWidth={size * 0.075}
            strokeLinecap="butt"
            fill="none"
          />
        ))}
        {/* tick marks every 20 */}
        {[0, 20, 40, 60, 80, 100].map((t) => {
          const a = 180 - (t / 100) * 180;
          const p1 = polar(cx, cy, r - size * 0.05, a);
          const p2 = polar(cx, cy, r - size * 0.085, a);
          return (
            <line
              key={t}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="#6C7681"
              strokeWidth={1}
            />
          );
        })}
        <line
          x1={cx}
          y1={cy}
          x2={tip.x}
          y2={tip.y}
          stroke="#EDEFF2"
          strokeWidth={size * 0.022}
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r={size * 0.038} fill="#232A32" stroke="#6C7681" />
      </svg>
      <div className="-mt-1 text-center">
        <p className="font-mono text-lg leading-none" style={{ color: hex }}>
          {readout ?? Math.round(value)}
          {suffix ? <span className="text-xs text-muted-foreground">{suffix}</span> : null}
        </p>
        {label && (
          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            {label}
          </p>
        )}
        {caption && <p className="mt-0.5 text-[11px] text-muted-foreground">{caption}</p>}
      </div>
    </div>
  );
}
