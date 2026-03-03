import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";

interface PriceDisplayProps {
  value: number;
  currency?: string;
  previousValue?: number;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const sizeClasses = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
  xl: "text-3xl",
};

export function PriceDisplay({ value, currency = "BRL", previousValue, className, size = "md" }: PriceDisplayProps) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    if (previousValue !== undefined && value !== previousValue) {
      setFlash(value > previousValue ? "up" : "down");
      const timer = setTimeout(() => setFlash(null), 600);
      return () => clearTimeout(timer);
    }
    if (value !== prevRef.current) {
      setFlash(value > prevRef.current ? "up" : "down");
      prevRef.current = value;
      const timer = setTimeout(() => setFlash(null), 600);
      return () => clearTimeout(timer);
    }
  }, [value, previousValue]);

  return (
    <span
      className={cn(
        "font-mono font-semibold transition-colors duration-300",
        sizeClasses[size],
        flash === "up" && "text-emerald-400",
        flash === "down" && "text-red-400",
        !flash && "text-foreground",
        className
      )}
      data-testid="price-display"
    >
      {formatCurrency(value, currency)}
    </span>
  );
}
