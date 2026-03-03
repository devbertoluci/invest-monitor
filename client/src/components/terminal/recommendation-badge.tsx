import { cn } from "@/lib/utils";

type Variant = "MANTER" | "RETIRAR" | "REBALANCEAR" | "info" | "warning";

interface RecommendationBadgeProps {
  variant: Variant;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const styles: Record<Variant, string> = {
  MANTER: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  RETIRAR: "bg-red-400/10 text-red-400 border-red-400/30",
  REBALANCEAR: "bg-amber-400/10 text-amber-400 border-amber-400/30",
  info: "bg-sky-400/10 text-sky-400 border-sky-400/30",
  warning: "bg-amber-400/10 text-amber-400 border-amber-400/30",
};

const sizes = {
  sm: "text-[10px] px-1.5 py-0.5",
  md: "text-xs px-2 py-0.5",
  lg: "text-sm px-3 py-1",
};

export function RecommendationBadge({ variant, size = "md", className }: RecommendationBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center font-semibold uppercase tracking-wider border rounded-md",
        styles[variant],
        sizes[size],
        className
      )}
      data-testid={`badge-${variant.toLowerCase()}`}
    >
      {variant}
    </span>
  );
}
