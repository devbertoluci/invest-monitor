import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({ title, description, actionLabel, onAction, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16 px-6", className)} data-testid="empty-state">
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" className="mb-6 text-muted-foreground/30">
        <rect x="8" y="16" width="48" height="32" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <line x1="8" y1="24" x2="56" y2="24" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="16" x2="20" y2="48" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="40" y1="16" x2="40" y2="48" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" />
        <polyline points="14,40 22,34 30,38 38,30 46,36 52,32" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </svg>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground text-center max-w-sm mb-6">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="bg-primary text-primary-foreground hover:bg-primary/90" data-testid="button-empty-action">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
