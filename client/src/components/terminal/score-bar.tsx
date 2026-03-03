import { cn } from "@/lib/utils";

interface ScoreBarProps {
  label: string;
  value: number;
  maxValue?: number;
  color?: string;
  className?: string;
}

export function ScoreBar({ label, value, maxValue = 100, color, className }: ScoreBarProps) {
  const safeValue = value ?? 0;
  const pct = Math.min((safeValue / maxValue) * 100, 100);
  const barColor = color || (pct >= 70 ? "#34D399" : pct >= 40 ? "#FBBF24" : "#F87171");

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-xs font-mono font-medium">{safeValue.toFixed(0)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
