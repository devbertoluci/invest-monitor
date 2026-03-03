import { cn } from "@/lib/utils";

interface SkeletonProps {
  variant?: "text" | "card" | "chart" | "table-row";
  className?: string;
}

function ShimmerBase({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-gradient-to-r from-muted via-muted-foreground/5 to-muted bg-[length:200%_100%]",
        className
      )}
    />
  );
}

export function SkeletonLoader({ variant = "text", className }: SkeletonProps) {
  switch (variant) {
    case "card":
      return (
        <div className={cn("rounded-lg border border-border p-6 space-y-4", className)}>
          <ShimmerBase className="h-3 w-24" />
          <ShimmerBase className="h-7 w-32" />
          <ShimmerBase className="h-3 w-16" />
        </div>
      );
    case "chart":
      return (
        <div className={cn("rounded-lg border border-border p-6", className)}>
          <ShimmerBase className="h-3 w-32 mb-4" />
          <ShimmerBase className="h-48 w-full rounded-md" />
        </div>
      );
    case "table-row":
      return (
        <div className={cn("flex items-center gap-4 py-4 px-4", className)}>
          <ShimmerBase className="h-4 w-16" />
          <ShimmerBase className="h-4 w-24" />
          <ShimmerBase className="h-4 w-12 ml-auto" />
          <ShimmerBase className="h-5 w-20" />
        </div>
      );
    default:
      return <ShimmerBase className={cn("h-4 w-full", className)} />;
  }
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8 p-6 lg:p-10">
      <div className="space-y-2">
        <ShimmerBase className="h-5 w-40" />
        <ShimmerBase className="h-12 w-64" />
        <ShimmerBase className="h-4 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonLoader key={i} variant="card" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <SkeletonLoader variant="chart" className="lg:col-span-3" />
        <div className="lg:col-span-2 space-y-4">
          <SkeletonLoader variant="card" />
          <SkeletonLoader variant="card" />
        </div>
      </div>
    </div>
  );
}
