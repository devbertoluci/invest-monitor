import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatPercent, formatNumber } from "@/lib/formatters";
import { DashboardSkeleton } from "@/components/terminal/skeleton-loader";
import {
  ArrowLeft,
  ShieldAlert,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Activity,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from "recharts";

export default function RiskReportPage() {
  const params = useParams<{ id: string }>();
  const portfolioId = params.id;
  const [, navigate] = useLocation();
  const [varPeriod, setVarPeriod] = useState<"1d" | "30d">("30d");
  const [varMethod, setVarMethod] = useState<"parametric" | "historical">("parametric");
  const [expandedStress, setExpandedStress] = useState<string | null>(null);

  const { data: report, isLoading, error } = useQuery<any>({
    queryKey: ["/api/v1/portfolios", portfolioId, "risk-report"],
    queryFn: async () => {
      const token = localStorage.getItem("portfolio_token");
      const res = await fetch(`/api/v1/portfolios/${portfolioId}/risk-report?num_simulations=5000`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Erro ao carregar relatorio de risco");
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/portfolios/${portfolioId}`)}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-serif font-semibold">Relatorio de Risco</h1>
        </div>
        <DashboardSkeleton />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/portfolios/${portfolioId}`)}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-serif font-semibold">Relatorio de Risco</h1>
        </div>
        <Card><CardContent className="py-12 text-center text-muted-foreground">Erro ao carregar dados de risco.</CardContent></Card>
      </div>
    );
  }

  const varResult = report.varResult || {};
  const varBreakdown = report.varBreakdown || [];
  const monteCarlo = report.monteCarlo || {};
  const stressTests = report.stressTests || [];
  const drawdownAnalysis = report.drawdownAnalysis || {};
  const riskMetrics = report.riskMetrics || { sharpeRatio: 0, sortinoRatio: 0, calmarRatio: 0, treynorRatio: 0, betaIbov: 0, alphaAnnualized: 0, skewness: 0, ulcerIndex: 0 };
  const riskScore = report.riskScore || { overallScore: 0, grade: "—", warnings: [] };
  const profileMatch = report.profileMatch || { isAdequate: false, userRiskProfile: "—", adequacyScore: 0, violations: [], suggestions: [], actualVolatilityAnnual: 0, maxVolatilityAnnual: 0, actualVar30dPct: 0, maxVar30dPct: 0, actualMaxDrawdown: 0, maxDrawdownAcceptable: 0, actualMaxSingleAsset: 0, maxSingleAssetPct: 0 };

  const selectedVar = (() => {
    if (varPeriod === "1d" && varMethod === "parametric") return { value: varResult.parametricVar1d ?? 0, pct: varResult.parametricVar1dPct ?? 0 };
    if (varPeriod === "1d" && varMethod === "historical") return { value: varResult.historicalVar1d ?? 0, pct: varResult.historicalVar1dPct ?? 0 };
    if (varPeriod === "30d" && varMethod === "parametric") return { value: varResult.parametricVar30d ?? 0, pct: varResult.parametricVar30dPct ?? 0 };
    return { value: varResult.historicalVar30d ?? 0, pct: varResult.historicalVar30dPct ?? 0 };
  })();

  const selectedCvar = varPeriod === "1d"
    ? { value: varResult.cvar1d ?? 0, pct: varResult.cvar1dPct ?? 0 }
    : { value: varResult.cvar30d ?? 0, pct: varResult.cvar30dPct ?? 0 };

  const gradeColor = (grade: string) => {
    if (grade.includes("Baixo")) return "text-emerald-400";
    if (grade.includes("Moderado")) return "text-amber-400";
    if (grade.includes("Alto")) return "text-red-400";
    if (grade.includes("Extremo")) return "text-red-500";
    return "text-muted-foreground";
  };

  const severityColor = (severity: string) => {
    if (severity.includes("Leve")) return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
    if (severity.includes("Moderado")) return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    if (severity.includes("Severo")) return "bg-orange-500/20 text-orange-400 border-orange-500/30";
    if (severity.includes("Extremo")) return "bg-red-500/20 text-red-400 border-red-500/30";
    return "bg-blue-500/20 text-blue-400 border-blue-500/30";
  };

  const impactBarColor = (pct: number) => {
    const abs = Math.abs(pct);
    if (abs > 30) return "bg-red-500";
    if (abs > 15) return "bg-orange-500";
    if (abs > 5) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const metricQuality = (name: string, value: number) => {
    const good: Record<string, (v: number) => boolean> = {
      sharpe: v => v > 1,
      sortino: v => v > 1.5,
      calmar: v => v > 0.5,
      treynor: v => v > 0,
      beta: v => v >= 0.5 && v <= 1.5,
      alpha: v => v > 0,
      skewness: v => v > -0.5,
      ulcer: v => v < 10,
    };
    const fn = good[name];
    if (!fn) return "neutral";
    return fn(value) ? "good" : "bad";
  };

  return (
    <div className="p-6 space-y-6 max-w-[1400px] mx-auto" data-testid="risk-report-page">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/portfolios/${portfolioId}`)} data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-serif font-semibold" data-testid="text-page-title">Relatorio de Risco</h1>
          </div>
        </div>
        <Badge
          variant="outline"
          className={profileMatch.isAdequate
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
            : "border-red-500/30 bg-red-500/10 text-red-400"
          }
          data-testid="badge-profile-adequacy"
        >
          {profileMatch.isAdequate
            ? `Adequado ao perfil ${profileMatch.userRiskProfile}`
            : `Acima do perfil ${profileMatch.userRiskProfile} — ${profileMatch.violations.length} violacao(oes)`
          }
        </Badge>
      </div>

      <div className="grid grid-cols-5 gap-3" data-testid="hero-metrics">
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Risk Score</span>
            <div className={`text-2xl font-mono font-bold mt-1 ${gradeColor(riskScore.grade || "")}`} data-testid="text-risk-score">
              {(riskScore.overallScore ?? 0).toFixed(0)}/100
            </div>
            <span className={`text-xs ${gradeColor(riskScore.grade || "")}`} data-testid="text-risk-grade">{riskScore.grade}</span>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">VaR 30d</span>
            <div className="text-2xl font-mono font-bold mt-1 text-red-400" data-testid="text-var-30d">
              {formatCurrency(Math.abs(varResult.parametricVar30d ?? 0))}
            </div>
            <span className="text-xs text-muted-foreground">{(varResult.parametricVar30dPct ?? 0).toFixed(1)}%</span>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Sharpe Ratio</span>
            <div className={`text-2xl font-mono font-bold mt-1 ${(riskMetrics.sharpeRatio ?? 0) > 1 ? "text-emerald-400" : (riskMetrics.sharpeRatio ?? 0) > 0 ? "text-amber-400" : "text-red-400"}`} data-testid="text-sharpe">
              {(riskMetrics.sharpeRatio ?? 0).toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Max Drawdown</span>
            <div className="text-2xl font-mono font-bold mt-1 text-red-400" data-testid="text-max-drawdown">
              {(drawdownAnalysis.maxDrawdownPct ?? 0).toFixed(1)}%
            </div>
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Prob. Lucro 6M</span>
            <div className={`text-2xl font-mono font-bold mt-1 ${(monteCarlo.probabilityProfit ?? 0) > 60 ? "text-emerald-400" : "text-amber-400"}`} data-testid="text-prob-profit">
              {(monteCarlo.probabilityProfit ?? 0).toFixed(0)}%
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card className="border-border/50 bg-card/50" data-testid="card-var">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-400" />
              Value at Risk
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <div className="flex bg-muted/30 rounded-md p-0.5">
                <button
                  className={`px-3 py-1 text-xs rounded-sm transition-colors ${varPeriod === "1d" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setVarPeriod("1d")}
                  data-testid="button-var-1d"
                >1 dia</button>
                <button
                  className={`px-3 py-1 text-xs rounded-sm transition-colors ${varPeriod === "30d" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setVarPeriod("30d")}
                  data-testid="button-var-30d"
                >30 dias</button>
              </div>
              <div className="flex bg-muted/30 rounded-md p-0.5">
                <button
                  className={`px-3 py-1 text-xs rounded-sm transition-colors ${varMethod === "parametric" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setVarMethod("parametric")}
                  data-testid="button-var-parametric"
                >Parametrico</button>
                <button
                  className={`px-3 py-1 text-xs rounded-sm transition-colors ${varMethod === "historical" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setVarMethod("historical")}
                  data-testid="button-var-historical"
                >Historico</button>
              </div>
            </div>
            <div className="text-center py-4">
              <div className="text-3xl font-mono font-bold text-red-400" data-testid="text-var-selected-value">
                {formatCurrency(Math.abs(selectedVar.value))}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {Math.abs(selectedVar.pct).toFixed(1)}% da carteira
              </div>
            </div>
            <div className="w-full bg-muted/20 rounded-full h-3 relative">
              <div
                className="bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500 rounded-full h-3"
                style={{ width: `${Math.min(Math.abs(selectedVar.pct) * 3, 100)}%` }}
              />
            </div>
            <div className="bg-muted/20 rounded-lg p-3 border border-border/30">
              <div className="text-xs text-muted-foreground mb-1">CVaR (Expected Shortfall)</div>
              <div className="text-sm font-mono" data-testid="text-cvar">
                Se o VaR for ultrapassado, a perda media seria de{" "}
                <span className="text-red-400 font-semibold">{formatCurrency(Math.abs(selectedCvar.value))}</span>{" "}
                ({Math.abs(selectedCvar.pct).toFixed(1)}%)
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50" data-testid="card-var-breakdown">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Decomposicao do VaR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {varBreakdown?.slice(0, 8).map((item: any) => (
                <div key={item.ticker} className="flex items-center gap-3" data-testid={`var-breakdown-${item.ticker}`}>
                  <span className="text-xs font-mono w-20 text-muted-foreground truncate">{item.ticker}</span>
                  <div className="flex-1 bg-muted/20 rounded-full h-5 relative overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-red-500/80 to-red-400/60 h-5 rounded-full flex items-center justify-end pr-2"
                      style={{ width: `${Math.min(Math.max(item.riskContributionPct, 5), 100)}%` }}
                    >
                      <span className="text-[10px] font-mono text-white/80">{item.riskContributionPct.toFixed(0)}%</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono w-14 text-right text-muted-foreground">{item.weightPct.toFixed(0)}% peso</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/50 bg-card/50" data-testid="card-monte-carlo">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            Monte Carlo — Simulacao de Cenarios
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {monteCarlo.numSimulations.toLocaleString("pt-BR")} simulacoes | Horizonte: {monteCarlo.horizonDays} dias
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-[320px]" data-testid="chart-fan">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monteCarlo.fanChart} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis
                  dataKey="week"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  tickFormatter={(w: number) => `S${w}`}
                />
                <YAxis
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                  width={50}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: 11,
                  }}
                  formatter={(v: number, name: string) => [formatCurrency(v), name]}
                  labelFormatter={(w: number) => `Semana ${w}`}
                />
                <Area type="monotone" dataKey="p95" stackId="1" stroke="none" fill="hsl(var(--primary))" fillOpacity={0.06} name="P95" />
                <Area type="monotone" dataKey="p75" stackId="2" stroke="none" fill="hsl(var(--primary))" fillOpacity={0.12} name="P75" />
                <Area type="monotone" dataKey="p50" stackId="3" stroke="hsl(var(--primary))" strokeWidth={2} fill="none" name="Mediana" />
                <Area type="monotone" dataKey="p25" stackId="4" stroke="none" fill="hsl(142 76% 36%)" fillOpacity={0.08} name="P25" />
                <Area type="monotone" dataKey="p5" stackId="5" stroke="none" fill="hsl(0 72% 51%)" fillOpacity={0.06} name="P5" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-4 gap-3 mt-4" data-testid="mc-probabilities">
            <div className="bg-muted/20 rounded-lg p-3 text-center border border-border/20">
              <div className={`text-lg font-mono font-bold ${(monteCarlo.probabilityProfit ?? 0) > 60 ? "text-emerald-400" : "text-amber-400"}`} data-testid="text-mc-prob-profit">
                {(monteCarlo.probabilityProfit ?? 0).toFixed(0)}%
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">chance de lucro</div>
            </div>
            <div className="bg-muted/20 rounded-lg p-3 text-center border border-border/20">
              <div className="text-lg font-mono font-bold text-amber-400" data-testid="text-mc-prob-loss10">
                {(monteCarlo.probabilityLoss10pct ?? 0).toFixed(0)}%
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">chance perder &gt;10%</div>
            </div>
            <div className="bg-muted/20 rounded-lg p-3 text-center border border-border/20">
              <div className="text-lg font-mono font-bold text-red-400" data-testid="text-mc-prob-loss20">
                {(monteCarlo.probabilityLoss20pct ?? 0).toFixed(0)}%
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">chance perder &gt;20%</div>
            </div>
            <div className="bg-muted/20 rounded-lg p-3 text-center border border-border/20">
              <div className="text-lg font-mono font-bold text-emerald-400" data-testid="text-mc-prob-gain20">
                {(monteCarlo.probabilityGain20pct ?? 0).toFixed(0)}%
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">chance ganhar &gt;20%</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/50 bg-card/50" data-testid="card-stress-tests">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Stress Tests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            <div className="grid grid-cols-[1fr_100px_100px_120px_120px_100px] gap-2 px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border/30">
              <span>Cenario</span>
              <span>Severidade</span>
              <span className="text-right">Impacto %</span>
              <span className="text-right">Impacto R$</span>
              <span className="text-right">Valor Rest.</span>
              <span className="text-right">Recup. Est.</span>
            </div>
            {stressTests?.map((st: any) => {
              const isExpanded = expandedStress === st.scenario.scenarioId;
              return (
                <div key={st.scenario.scenarioId} data-testid={`stress-row-${st.scenario.scenarioId}`}>
                  <div
                    className="grid grid-cols-[1fr_100px_100px_120px_120px_100px] gap-2 px-3 py-2.5 hover:bg-muted/10 cursor-pointer rounded transition-colors items-center"
                    onClick={() => setExpandedStress(isExpanded ? null : st.scenario.scenarioId)}
                  >
                    <div className="flex items-center gap-2">
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      <span className="text-sm truncate">{st.scenario.name}</span>
                    </div>
                    <Badge variant="outline" className={`text-[10px] ${severityColor(st.scenario.severity)}`}>
                      {st.scenario.severity}
                    </Badge>
                    <div className="text-right flex items-center justify-end gap-2">
                      <div className="w-16 bg-muted/20 rounded-full h-2 overflow-hidden">
                        <div className={`h-2 rounded-full ${impactBarColor(st.portfolioImpactPct)}`}
                          style={{ width: `${Math.min(Math.abs(st.portfolioImpactPct) * 2, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono text-red-400">{(st.portfolioImpactPct ?? 0).toFixed(1)}%</span>
                    </div>
                    <span className="text-xs font-mono text-right text-red-400">{formatCurrency(Math.abs(st.portfolioImpactBrl))}</span>
                    <span className="text-xs font-mono text-right">{formatCurrency(st.portfolioValueAfter)}</span>
                    <span className="text-xs font-mono text-right text-muted-foreground">
                      {st.recoveryEstimateDays ? `${st.recoveryEstimateDays}d` : "—"}
                    </span>
                  </div>
                  {isExpanded && (
                    <div className="px-8 pb-3 space-y-2" data-testid={`stress-detail-${st.scenario.scenarioId}`}>
                      <p className="text-xs text-muted-foreground">{st.scenario.description}</p>
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        <div>
                          <span className="text-[10px] uppercase text-muted-foreground">Mais afetados</span>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            {st.mostAffected?.map((t: string) => (
                              <Badge key={t} variant="outline" className="text-[10px] border-red-500/30 text-red-400">{t}</Badge>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase text-muted-foreground">Mais resilientes</span>
                          <div className="flex gap-1.5 mt-1 flex-wrap">
                            {st.mostResilient?.map((t: string) => (
                              <Badge key={t} variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-400">{t}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-5 gap-4">
        <Card className="col-span-3 border-border/50 bg-card/50" data-testid="card-drawdown">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-red-400" />
                Analise de Drawdown
              </CardTitle>
              {drawdownAnalysis.isInDrawdown && (
                <Badge variant="outline" className="border-red-500/30 bg-red-500/10 text-red-400 animate-pulse" data-testid="badge-in-drawdown">
                  Em drawdown: {(drawdownAnalysis.currentDrawdownPct ?? 0).toFixed(1)}%
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]" data-testid="chart-drawdown">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={drawdownAnalysis.drawdownCurve} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9 }}
                    tickFormatter={(d: string) => d.slice(5)}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 9 }}
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                    width={40}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: 11 }}
                    formatter={(v: number) => [`${v.toFixed(2)}%`, "Drawdown"]}
                  />
                  <Area type="monotone" dataKey="drawdownPct" stroke="hsl(0 72% 51%)" fill="hsl(0 72% 51%)" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {drawdownAnalysis.topDrawdowns?.length > 0 && (
              <div className="mt-4 space-y-1">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Top Drawdowns</span>
                {drawdownAnalysis.topDrawdowns.slice(0, 3).map((dd: any) => (
                  <div key={dd.rank} className="flex items-center justify-between text-xs py-1 border-b border-border/10" data-testid={`drawdown-entry-${dd.rank}`}>
                    <span className="font-mono text-red-400">{dd.pct.toFixed(1)}%</span>
                    <span className="text-muted-foreground">{dd.start} → {dd.end}</span>
                    <span className="text-muted-foreground">{dd.durationDays}d</span>
                    <span className="text-muted-foreground">{dd.recoveryDays ? `${dd.recoveryDays}d recup.` : "—"}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-2 border-border/50 bg-card/50" data-testid="card-profile-match">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Adequacao ao Perfil</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-center">
              <div className="relative w-40 h-40">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--border))" strokeWidth="8" opacity={0.3} />
                  <circle
                    cx="50" cy="50" r="40" fill="none"
                    stroke={profileMatch.isAdequate ? "hsl(142 76% 36%)" : "hsl(0 72% 51%)"}
                    strokeWidth="8"
                    strokeDasharray={`${(profileMatch.adequacyScore / 100) * 251.2} 251.2`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-mono font-bold" data-testid="text-adequacy-score">{profileMatch.adequacyScore}</span>
                  <span className="text-[10px] text-muted-foreground">/ 100</span>
                </div>
              </div>
            </div>
            <div className="space-y-2" data-testid="profile-checklist">
              <ProfileCheckItem
                label="Volatilidade"
                actual={profileMatch.actualVolatilityAnnual}
                limit={profileMatch.maxVolatilityAnnual}
                unit="%"
                passed={profileMatch.actualVolatilityAnnual <= profileMatch.maxVolatilityAnnual}
              />
              <ProfileCheckItem
                label="VaR 30d"
                actual={profileMatch.actualVar30dPct}
                limit={profileMatch.maxVar30dPct}
                unit="%"
                passed={profileMatch.actualVar30dPct <= profileMatch.maxVar30dPct}
              />
              <ProfileCheckItem
                label="Drawdown"
                actual={profileMatch.actualMaxDrawdown}
                limit={profileMatch.maxDrawdownAcceptable}
                unit="%"
                passed={profileMatch.actualMaxDrawdown <= profileMatch.maxDrawdownAcceptable}
              />
              <ProfileCheckItem
                label="Concentracao"
                actual={profileMatch.actualMaxSingleAsset}
                limit={profileMatch.maxSingleAssetPct}
                unit="%"
                passed={profileMatch.actualMaxSingleAsset <= profileMatch.maxSingleAssetPct}
              />
            </div>
            {profileMatch.suggestions?.length > 0 && (
              <div className="space-y-1 mt-3">
                {profileMatch.suggestions.map((s: string, i: number) => (
                  <p key={i} className="text-[11px] text-amber-400">{s}</p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/50 bg-card/50" data-testid="card-risk-metrics">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Metricas de Risco-Retorno</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <RiskMetricItem label="Sharpe" value={riskMetrics.sharpeRatio} quality={metricQuality("sharpe", riskMetrics.sharpeRatio)} />
            <RiskMetricItem label="Sortino" value={riskMetrics.sortinoRatio} quality={metricQuality("sortino", riskMetrics.sortinoRatio)} />
            <RiskMetricItem label="Calmar" value={riskMetrics.calmarRatio} quality={metricQuality("calmar", riskMetrics.calmarRatio)} />
            <RiskMetricItem label="Treynor" value={riskMetrics.treynorRatio} quality={metricQuality("treynor", riskMetrics.treynorRatio)} />
            <RiskMetricItem label="Beta Ibov" value={riskMetrics.betaIbov} quality={metricQuality("beta", riskMetrics.betaIbov)} />
            <RiskMetricItem label="Alpha" value={riskMetrics.alphaAnnualized} suffix="%" quality={metricQuality("alpha", riskMetrics.alphaAnnualized)} />
            <RiskMetricItem label="Skewness" value={riskMetrics.skewness} quality={metricQuality("skewness", riskMetrics.skewness)} />
            <RiskMetricItem label="Ulcer Index" value={riskMetrics.ulcerIndex} quality={metricQuality("ulcer", riskMetrics.ulcerIndex)} />
          </div>
        </CardContent>
      </Card>

      {riskScore.warnings?.length > 0 && (
        <Card className="border-amber-500/20 bg-amber-500/5" data-testid="card-warnings">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                {riskScore.warnings.map((w: string, i: number) => (
                  <p key={i} className="text-sm text-amber-400" data-testid={`warning-${i}`}>{w}</p>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ProfileCheckItem({ label, actual, limit, unit, passed }: {
  label: string; actual: number; limit: number; unit: string; passed: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-xs" data-testid={`check-${label.toLowerCase()}`}>
      <div className="flex items-center gap-2">
        {passed ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}
        <span>{label}</span>
      </div>
      <span className="font-mono">
        <span className={passed ? "text-foreground" : "text-red-400"}>{(actual ?? 0).toFixed(0)}{unit}</span>
        <span className="text-muted-foreground"> (limite: {limit}{unit})</span>
      </span>
    </div>
  );
}

function RiskMetricItem({ label, value, suffix, quality }: {
  label: string; value: number; suffix?: string; quality: string;
}) {
  const val = value ?? 0;
  return (
    <div className="flex flex-col gap-1" data-testid={`metric-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className={`text-xl font-mono font-semibold ${
        quality === "good" ? "text-emerald-400" : quality === "bad" ? "text-red-400" : "text-foreground"
      }`}>
        {val.toFixed(2)}{suffix || ""}
      </span>
      <div className={`w-2 h-2 rounded-full ${
        quality === "good" ? "bg-emerald-400" : quality === "bad" ? "bg-red-400" : "bg-muted-foreground"
      }`} />
    </div>
  );
}
