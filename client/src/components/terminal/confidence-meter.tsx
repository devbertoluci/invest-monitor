import { useMemo } from "react";

interface ConfidenceMeterProps {
  value: number;
  size?: number;
  className?: string;
}

export function ConfidenceMeter({ value, size = 120, className }: ConfidenceMeterProps) {
  const { color, path, indicatorPath } = useMemo(() => {
    const clampedValue = Math.max(0, Math.min(100, value));
    let c: string;
    if (clampedValue >= 70) c = "#34D399";
    else if (clampedValue >= 40) c = "#FBBF24";
    else c = "#F87171";

    const cx = size / 2;
    const cy = size / 2 + 10;
    const r = size / 2 - 10;
    const startAngle = Math.PI;
    const endAngle = 0;
    const valueAngle = Math.PI - (clampedValue / 100) * Math.PI;

    const arcStartX = cx + r * Math.cos(startAngle);
    const arcStartY = cy + r * Math.sin(startAngle);
    const arcEndX = cx + r * Math.cos(endAngle);
    const arcEndY = cy + r * Math.sin(endAngle);

    const p = `M ${arcStartX} ${arcStartY} A ${r} ${r} 0 0 1 ${arcEndX} ${arcEndY}`;

    const valX = cx + r * Math.cos(valueAngle);
    const valY = cy + r * Math.sin(valueAngle);
    const ip = `M ${cx} ${cy} L ${valX} ${valY}`;

    return { color: c, path: p, indicatorPath: ip };
  }, [value, size]);

  return (
    <div className={className} data-testid="confidence-meter">
      <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="6" className="text-muted" strokeLinecap="round" />
        <path d={path} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(value / 100) * (Math.PI * (size / 2 - 10))} ${Math.PI * (size / 2 - 10)}`}
        />
        <path d={indicatorPath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
        <circle cx={size / 2} cy={size / 2 + 10} r="3" fill={color} />
      </svg>
      <div className="text-center -mt-2">
        <span className="font-mono text-lg font-bold" style={{ color }}>{value.toFixed(0)}%</span>
      </div>
    </div>
  );
}
