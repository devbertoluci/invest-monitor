import { useWebSocket, type ConnectionStatus } from "@/hooks/use-websocket";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Wifi, WifiOff } from "lucide-react";

const statusConfig: Record<ConnectionStatus, { color: string; pulse: boolean; label: string }> = {
  connected: { color: "bg-emerald-500", pulse: true, label: "Conectado — dados em tempo real" },
  connecting: { color: "bg-amber-500", pulse: true, label: "Conectando..." },
  reconnecting: { color: "bg-amber-500", pulse: true, label: "Reconectando..." },
  disconnected: { color: "bg-red-500", pulse: false, label: "Desconectado" },
};

export function ConnectionIndicator() {
  const { status, reconnect } = useWebSocket();
  const config = statusConfig[status];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={status === "disconnected" ? reconnect : undefined}
          className="relative flex items-center gap-1.5 px-2 py-1 rounded text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-ws-connection"
        >
          {status === "connected" ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span className="relative flex h-2 w-2">
            {config.pulse && (
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${config.color} opacity-75`} />
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${config.color}`} />
          </span>
          <span className="hidden sm:inline text-[10px] uppercase tracking-wider" data-testid="text-ws-status">
            {status === "connected" ? "LIVE" : status === "reconnecting" ? "RECONECTANDO" : status === "connecting" ? "CONECTANDO" : "OFFLINE"}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <p className="text-xs">{config.label}</p>
        {status === "disconnected" && (
          <p className="text-xs text-muted-foreground mt-1">Clique para reconectar</p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
