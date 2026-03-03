import { useQuery } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Briefcase,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
} from "lucide-react";
import type { DashboardData } from "@shared/schema";

function formatCurrency(val: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon: any;
  trend?: "up" | "down" | "neutral";
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground mb-1">{title}</p>
            <p className="text-2xl font-bold text-foreground tracking-tight">{value}</p>
            {subtitle && (
              <div className="flex items-center gap-1 mt-1">
                {trend === "up" && <ArrowUpRight className="w-3.5 h-3.5 text-green-500" />}
                {trend === "down" && <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />}
                <span
                  className={`text-xs font-medium ${
                    trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : "text-muted-foreground"
                  }`}
                >
                  {subtitle}
                </span>
              </div>
            )}
          </div>
          <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Icon className="w-5 h-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/v1/dashboard"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/dashboard");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  const d = data || { totalPortfolios: 0, totalInvested: 0, currentValue: 0, overallReturnPct: 0, portfolios: [], recentAlerts: [], topPerformers: [], worstPerformers: [] };
  const returnTrend = d.overallReturnPct >= 0 ? "up" : "down";
  const profit = d.currentValue - d.totalInvested;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="text-dashboard-title">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Visao geral dos seus investimentos</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Investido"
          value={formatCurrency(d.totalInvested)}
          icon={DollarSign}
          data-testid="stat-total-invested"
        />
        <StatCard
          title="Valor Atual"
          value={formatCurrency(d.currentValue)}
          subtitle={`${profit >= 0 ? "+" : ""}${formatCurrency(profit)}`}
          icon={TrendingUp}
          trend={profit >= 0 ? "up" : "down"}
        />
        <StatCard
          title="Retorno Total"
          value={`${d.overallReturnPct >= 0 ? "+" : ""}${d.overallReturnPct}%`}
          icon={d.overallReturnPct >= 0 ? TrendingUp : TrendingDown}
          trend={returnTrend}
        />
        <StatCard
          title="Carteiras"
          value={d.totalPortfolios.toString()}
          subtitle={`${d.topPerformers.length + d.worstPerformers.length} ativos`}
          icon={Briefcase}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowUpRight className="w-4 h-4 text-green-500" />
              Melhores Desempenhos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {d.topPerformers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum ativo cadastrado ainda</p>
            ) : (
              <div className="space-y-3">
                {d.topPerformers.map((asset: any) => (
                  <div key={asset.id} className="flex items-center justify-between gap-2 py-2" data-testid={`asset-top-${asset.ticker}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-green-500/10 flex items-center justify-center flex-shrink-0">
                        <TrendingUp className="w-4 h-4 text-green-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{asset.ticker}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(parseFloat(asset.currentValue || "0"))}
                        </p>
                      </div>
                    </div>
                    <Badge variant={parseFloat(asset.returnPct || "0") >= 0 ? "default" : "destructive"}>
                      {parseFloat(asset.returnPct || "0") >= 0 ? "+" : ""}
                      {parseFloat(asset.returnPct || "0").toFixed(1)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowDownRight className="w-4 h-4 text-red-500" />
              Piores Desempenhos
            </CardTitle>
          </CardHeader>
          <CardContent>
            {d.worstPerformers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhum ativo cadastrado ainda</p>
            ) : (
              <div className="space-y-3">
                {d.worstPerformers.map((asset: any) => (
                  <div key={asset.id} className="flex items-center justify-between gap-2 py-2" data-testid={`asset-worst-${asset.ticker}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-md bg-red-500/10 flex items-center justify-center flex-shrink-0">
                        <TrendingDown className="w-4 h-4 text-red-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{asset.ticker}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(parseFloat(asset.currentValue || "0"))}
                        </p>
                      </div>
                    </div>
                    <Badge variant={parseFloat(asset.returnPct || "0") >= 0 ? "default" : "destructive"}>
                      {parseFloat(asset.returnPct || "0") >= 0 ? "+" : ""}
                      {parseFloat(asset.returnPct || "0").toFixed(1)}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {d.recentAlerts.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-chart-4" />
              Alertas Recentes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {d.recentAlerts.map((alert: any) => (
                <div key={alert.id} className="flex items-center justify-between gap-2 p-3 rounded-md bg-accent/50">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">{alert.message}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{alert.alertType}</p>
                  </div>
                  <Badge variant={alert.isTriggered ? "destructive" : "secondary"}>
                    {alert.isTriggered ? "Disparado" : "Ativo"}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
