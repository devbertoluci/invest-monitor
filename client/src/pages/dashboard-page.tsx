import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { useAuth } from "@/hooks/use-auth";
import { queryClient } from "@/lib/queryClient";
import { useWebSocketEvent, type WebSocketEvent } from "@/hooks/use-websocket";
import { formatCurrency, formatPercent, getGreeting, timeAgo } from "@/lib/formatters";
import { MetricCard } from "@/components/terminal/metric-card";
import { RecommendationBadge } from "@/components/terminal/recommendation-badge";
import { Sparkline } from "@/components/terminal/sparkline";
import { DashboardSkeleton } from "@/components/terminal/skeleton-loader";
import { EmptyState } from "@/components/terminal/empty-state";
import { Link, useLocation } from "wouter";
import { ArrowRight, Activity } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DashboardData } from "@shared/schema";

function generateSparklineData(): number[] {
  const data: number[] = [];
  let val = 100;
  for (let i = 0; i < 30; i++) {
    val += (Math.random() - 0.45) * 5;
    data.push(val);
  }
  return data;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const handlePortfolioUpdate = useCallback((_event: WebSocketEvent) => {
    queryClient.invalidateQueries({ queryKey: ["/api/v1/dashboard"] });
  }, []);
  useWebSocketEvent("portfolio.value_updated", handlePortfolioUpdate);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/v1/dashboard"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/dashboard");
      return res.json();
    },
  });

  const { data: marketHealth } = useQuery<any>({
    queryKey: ["/api/v1/market/health"],
    queryFn: async () => {
      const res = await fetch("/api/v1/market/health");
      return res.ok ? res.json() : null;
    },
    refetchInterval: 60000,
  });

  if (isLoading) return <DashboardSkeleton />;

  const d = data || { totalPortfolios: 0, totalInvested: 0, currentValue: 0, overallReturnPct: 0, portfolios: [], recentAlerts: [], topPerformers: [], worstPerformers: [] };
  const profit = d.currentValue - d.totalInvested;
  const sparkData = generateSparklineData();

  if (d.totalPortfolios === 0) {
    return (
      <div className="p-6 lg:p-10 max-w-5xl mx-auto">
        <div className="mb-8">
          <p className="text-muted-foreground text-sm">{getGreeting()}, {user?.name?.split(" ")[0]}.</p>
        </div>
        <EmptyState
          title="Crie sua primeira carteira"
          description="Comece adicionando uma carteira para monitorar seus investimentos com analise tecnica e recomendacoes automaticas."
          actionLabel="Criar Carteira"
          onAction={() => navigate("/portfolios")}
        />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-10">
      <div>
        <p className="text-sm text-muted-foreground mb-1">{getGreeting()}, {user?.name?.split(" ")[0]}.</p>
        <div className="flex items-end gap-6 flex-wrap" data-testid="text-dashboard-title">
          <h1 className="text-4xl font-serif font-semibold text-foreground tracking-tight">
            {formatCurrency(d.currentValue)}
          </h1>
          <div className="flex items-center gap-3 pb-1">
            <span className={`text-sm font-mono font-medium ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              {profit >= 0 ? "+" : ""}{formatCurrency(profit)} ({formatPercent(d.overallReturnPct)})
            </span>
            <Sparkline
              data={sparkData}
              color={profit >= 0 ? "#34D399" : "#F87171"}
              width={100}
              height={24}
              strokeWidth={1.5}
            />
          </div>
        </div>
      </div>

      <DataSourceBanner healthData={marketHealth} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-4 border-y border-border">
        <MetricCard label="Patrimonio" value={formatCurrency(d.currentValue)} />
        <MetricCard label="Investido" value={formatCurrency(d.totalInvested)} />
        <MetricCard
          label="Retorno"
          value={formatPercent(d.overallReturnPct)}
          change={d.overallReturnPct}
          changeType={d.overallReturnPct >= 0 ? "positive" : "negative"}
        />
        <MetricCard label="Carteiras" value={d.totalPortfolios.toString()} mono={false} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-8">
          <div>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Performance por Ativo</h2>
            <div className="space-y-1">
              {[...d.topPerformers, ...d.worstPerformers]
                .filter((asset: any, idx: number, arr: any[]) => arr.findIndex((a: any) => a.id === asset.id) === idx)
                .sort((a, b) => parseFloat(b.returnPct || "0") - parseFloat(a.returnPct || "0"))
                .map((asset: any) => {
                  const ret = parseFloat(asset.returnPct || "0");
                  const val = parseFloat(asset.currentValue || "0");
                  const maxRet = Math.max(
                    ...([...d.topPerformers, ...d.worstPerformers].map((a: any) => Math.abs(parseFloat(a.returnPct || "0"))))
                  );
                  const barWidth = maxRet > 0 ? (Math.abs(ret) / maxRet) * 100 : 0;

                  return (
                    <div
                      key={asset.id}
                      className="flex items-center gap-3 py-2.5 px-3 rounded-md hover:bg-card/50 transition-colors group"
                      data-testid={`asset-row-${asset.ticker}`}
                    >
                      <span className="text-sm font-semibold text-foreground w-20 truncate">{asset.ticker}</span>
                      <div className="flex-1 h-4 relative">
                        <div
                          className={`h-full rounded-sm transition-all duration-500 ${
                            ret >= 0 ? "bg-emerald-500/20" : "bg-red-400/20"
                          }`}
                          style={{ width: `${Math.max(barWidth, 2)}%` }}
                        />
                      </div>
                      <span className={`text-xs font-mono font-medium w-16 text-right ${
                        ret >= 0 ? "text-emerald-400" : "text-red-400"
                      }`}>
                        {formatPercent(ret)}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground w-24 text-right hidden sm:block">
                        {formatCurrency(val)}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-8">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Recomendacoes Urgentes</h2>
              <Link href="/recommendations">
                <span className="text-xs text-primary hover:underline cursor-pointer flex items-center gap-1" data-testid="link-view-all-recs">
                  ver todas <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            </div>
            {d.worstPerformers.filter((a: any) => a.lastRecommendation === "RETIRAR").length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">Nenhuma recomendacao urgente no momento.</p>
            ) : (
              <div className="space-y-2">
                {d.worstPerformers
                  .filter((a: any) => a.lastRecommendation === "RETIRAR")
                  .slice(0, 5)
                  .map((asset: any) => (
                    <div
                      key={asset.id}
                      className="flex items-center justify-between gap-2 py-2 px-3 rounded-md border border-border bg-card/30"
                      data-testid={`urgent-rec-${asset.ticker}`}
                    >
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-foreground">{asset.ticker}</span>
                        <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                          {formatPercent(parseFloat(asset.returnPct || "0"))}
                        </p>
                      </div>
                      <RecommendationBadge variant="RETIRAR" size="sm" />
                    </div>
                  ))}
              </div>
            )}
          </div>

          {d.recentAlerts.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Alertas Recentes</h2>
                <Link href="/alerts">
                  <span className="text-xs text-primary hover:underline cursor-pointer flex items-center gap-1" data-testid="link-view-all-alerts">
                    ver todos <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>
              <div className="space-y-3">
                {d.recentAlerts.slice(0, 4).map((alert: any) => (
                  <div key={alert.id} className="flex items-start gap-3" data-testid={`alert-timeline-${alert.id}`}>
                    <div className="flex flex-col items-center pt-1.5">
                      <div className={`w-2 h-2 rounded-full ${
                        alert.isTriggered ? "bg-emerald-400" : "bg-amber-400"
                      }`} />
                      <div className="w-px h-full bg-border mt-1" />
                    </div>
                    <div className="pb-4">
                      <p className="text-xs text-foreground leading-relaxed">{alert.message}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {alert.createdAt ? timeAgo(alert.createdAt) : "recente"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DataSourceBanner({ healthData }: { healthData: any }) {
  if (!healthData?.providers) return null;

  const providers = Object.entries(healthData.providers) as [string, any][];
  const healthyCount = providers.filter(([, s]) => s.health === "healthy").length;
  const total = providers.length;
  const allHealthy = healthyCount === total;

  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-md text-[11px] font-mono ${
        allHealthy
          ? "bg-emerald-500/5 text-emerald-400 border border-emerald-500/10"
          : "bg-amber-500/5 text-amber-400 border border-amber-500/10"
      }`}
      data-testid="data-source-banner"
    >
      <Activity className="w-3.5 h-3.5 flex-shrink-0" />
      <span>
        {allHealthy
          ? `Dados de mercado ao vivo — ${total} provedores ativos`
          : `${healthyCount}/${total} provedores ativos — alguns dados podem estar em cache`
        }
      </span>
      <div className="ml-auto flex items-center gap-1.5">
        {providers.map(([key, status]) => (
          <Tooltip key={key}>
            <TooltipTrigger asChild>
              <span
                className={`w-2 h-2 rounded-full ${
                  status.health === "healthy" ? "bg-emerald-500" : status.health === "degraded" ? "bg-amber-500" : "bg-red-500"
                }`}
                data-testid={`dot-provider-${key}`}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {key}: {status.health} ({status.latencyMs}ms)
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}
