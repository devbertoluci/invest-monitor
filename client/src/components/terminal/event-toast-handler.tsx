import { useEffect, useCallback } from "react";
import { useWebSocketEvent, type WebSocketEvent } from "@/hooks/use-websocket";
import { useToast } from "@/hooks/use-toast";

const EVENT_TOAST_CONFIG: Record<string, { title: string; duration?: number; variant?: "default" | "destructive" }> = {
  "recommendation.changed": { title: "Recomendacao Alterada", duration: 8000 },
  "recommendation.circuit_breaker": { title: "Circuit Breaker Ativado", variant: "destructive" },
  "alert.triggered": { title: "Alerta Disparado", duration: 5000 },
  "portfolio.asset_added": { title: "Ativo Adicionado", duration: 4000 },
  "portfolio.asset_removed": { title: "Ativo Removido", duration: 4000 },
  "system.analysis_completed": { title: "Analise Concluida", duration: 3000 },
};

function formatEventDescription(event: WebSocketEvent): string | null {
  const d = event.data;
  switch (event.eventType) {
    case "recommendation.changed":
      return `${d.ticker}: ${d.oldRecommendation} → ${d.newRecommendation}${d.urgencyMessage ? ` — ${d.urgencyMessage}` : ""}`;
    case "recommendation.circuit_breaker":
      return `${d.ticker}: ${d.reason}`;
    case "alert.triggered":
      return `${d.ticker}: ${d.message}`;
    case "portfolio.asset_added":
      return `${d.ticker} adicionado (${d.quantity} un. @ R$ ${d.averagePrice})`;
    case "portfolio.asset_removed":
      return `${d.ticker} removido da carteira`;
    case "system.analysis_completed":
      return `${d.assetsCount} ativos analisados em ${d.durationMs}ms`;
    default:
      return null;
  }
}

export function EventToastHandler() {
  const { toast } = useToast();

  const handler = useCallback((event: WebSocketEvent) => {
    const config = EVENT_TOAST_CONFIG[event.eventType];
    if (!config) return;

    const description = formatEventDescription(event);
    if (!description) return;

    toast({
      title: config.title,
      description,
      variant: config.variant || "default",
      duration: config.duration,
    });
  }, [toast]);

  useWebSocketEvent(null, handler);

  return null;
}
