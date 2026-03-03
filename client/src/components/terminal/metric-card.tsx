import { formatPercent } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string;
  change?: number;
  changeType?: "positive" | "negative" | "neutral";
  mono?: boolean;
}

export function MetricCard({ label, value, change, changeType = "neutral", mono = true }: MetricCardProps) {
  return (
    <div className="flex flex-col gap-1" data-testid={`metric-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</span>
      <span className={cn("text-xl font-semibold", mono && "font-mono")}>{value}</span>
      {change !== undefined && (
        <span className={cn(
          "text-xs font-mono",
          changeType === "positive" && "text-emerald-400",
          changeType === "negative" && "text-red-400",
          changeType === "neutral" && "text-muted-foreground"
        )}>
          {formatPercent(change)}
        </span>
      )}
    </div>
  );
}
