import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/formatters";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface PriceDisplayProps {
  value: number;
  currency?: string;
  previousValue?: number;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  freshness?: string;
  source?: string;
  confidence?: number;
}

const sizeClasses = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
  xl: "text-3xl",
};

const freshnessConfig: Record<string, { color: string; label: string; dotColor: string }> = {
  realtime: { color: "bg-emerald-500", label: "Tempo real", dotColor: "bg-emerald-500" },
  recent: { color: "bg-lime-500", label: "Recente (<15min)", dotColor: "bg-lime-500" },
  delayed: { color: "bg-amber-500", label: "Atrasado (<1h)", dotColor: "bg-amber-500" },
  stale: { color: "bg-orange-500", label: "Dado antigo (<24h)", dotColor: "bg-orange-500" },
  very_stale: { color: "bg-red-500", label: "Dado muito antigo (>24h)", dotColor: "bg-red-500" },
  unknown: { color: "bg-muted-foreground", label: "Desconhecido", dotColor: "bg-muted-foreground" },
};

const sourceLabels: Record<string, string> = {
  brapi: "Brapi",
  yfinance: "Yahoo Finance",
  coingecko: "CoinGecko",
  bcb: "Banco Central",
  cache_l1: "Cache L1",
  cache_l2: "Cache L2",
  cache_stale: "Cache (antigo)",
  simulated: "Simulado",
};

export function PriceDisplay({ value, currency = "BRL", previousValue, className, size = "md", freshness, source, confidence }: PriceDisplayProps) {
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

  const config = freshness ? freshnessConfig[freshness] || freshnessConfig.unknown : null;

  return (
    <span
      className={cn(
        "font-mono font-semibold transition-colors duration-300 inline-flex items-center gap-1.5",
        sizeClasses[size],
        flash === "up" && "text-emerald-400",
        flash === "down" && "text-red-400",
        !flash && "text-foreground",
        className
      )}
      data-testid="price-display"
    >
      {formatCurrency(value, currency)}
      {config && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              className={cn("inline-block w-2 h-2 rounded-full flex-shrink-0", config.dotColor)}
              data-testid="freshness-indicator"
            />
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            <div>{config.label}</div>
            {source && <div className="text-muted-foreground">Fonte: {sourceLabels[source] || source}</div>}
            {confidence !== undefined && confidence < 1 && (
              <div className="text-amber-400">Confianca: {(confidence * 100).toFixed(0)}%</div>
            )}
          </TooltipContent>
        </Tooltip>
      )}
    </span>
  );
}

export function FreshnessDot({ freshness, source, className }: { freshness: string; source?: string; className?: string }) {
  const config = freshnessConfig[freshness] || freshnessConfig.unknown;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-block w-2 h-2 rounded-full", config.dotColor, className)} data-testid="freshness-dot" />
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        <div>{config.label}</div>
        {source && <div className="text-muted-foreground">Fonte: {sourceLabels[source] || source}</div>}
      </TooltipContent>
    </Tooltip>
  );
}
