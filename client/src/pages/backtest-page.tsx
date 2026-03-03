import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { formatCurrency, formatPercent, formatNumber, timeAgo } from "@/lib/formatters";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  FlaskConical,
  Play,
  Loader2,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Target,
  Clock,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

type BacktestResultData = {
  metrics: {
    totalReturnPct: number;
    annualizedReturnPct: number;
    totalReturnBrl: number;
    maxDrawdownPct: number;
    maxDrawdownDurationDays: number;
    volatilityAnnualized: number;
    downsideDeviation: number;
    sharpeRatio: number;
    sortinoRatio: number;
    calmarRatio: number;
    totalRecommendations: number;
    correctRecommendations: number;
    accuracyPct: number;
    avgGainOnCorrect: number;
    avgLossOnIncorrect: number;
    profitFactor: number;
    totalManter: number;
    correctManter: number;
    accuracyManterPct: number;
    totalRetirar: number;
    correctRetirar: number;
    accuracyRetirarPct: number;
    totalRebalancear: number;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRatePct: number;
    bestTradePct: number;
    worstTradePct: number;
    totalTransactionCosts: number;
    totalTaxesPaid: number;
    benchmarkComparisons: Record<string, {
      benchmarkName: string;
      benchmarkReturnPct: number;
      alphaPct: number;
      beta: number;
      correlation: number;
      informationRatio: number;
      trackingError: number;
      periodsOutperformed: number;
      periodsUnderperformed: number;
      outperformanceRatePct: number;
    }>;
  };
  equityCurve: Array<{ date: string; value: number; [key: string]: any }>;
  drawdownCurve: Array<{ date: string; drawdownPct: number }>;
  trades: Array<{
    tradeId: string;
    date: string;
    ticker: string;
    action: string;
    quantity: number;
    price: number;
    totalValue: number;
    costBasis: number;
    transactionCost: number;
    slippageCost: number;
    taxAmount: number;
    netValue: number;
    pnl: number;
    recommendationScore: number;
    recommendationConfidence: number;
    reason: string;
  }>;
  recommendationLog: Array<{
    date: string;
    ticker: string;
    action: string;
    score: number;
    confidence: number;
  }>;
  durationSeconds: number;
};

type HistoryRun = {
  id: string;
  status: string;
  config: any;
  totalReturnPct: string;
  annualizedReturnPct: string;
  sharpeRatio: string;
  maxDrawdownPct: string;
  accuracyPct: string;
  totalTrades: number;
  createdAt: string;
};

function HeroMetricCard({
  label,
  value,
  color,
  testId,
}: {
  label: string;
  value: string;
  color: "green" | "red" | "neutral";
  testId: string;
}) {
  const colorClass =
    color === "green"
      ? "text-emerald-400"
      : color === "red"
        ? "text-red-400"
        : "text-foreground";

  return (
    <div
      className="bg-card/50 border border-border/50 rounded-lg p-4 text-center"
      data-testid={testId}
    >
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5">{label}</p>
      <p className={`text-xl font-mono font-semibold ${colorClass}`}>{value}</p>
    </div>
  );
}

export default function BacktestPage() {
  const { toast } = useToast();
  const [selectedPortfolioId, setSelectedPortfolioId] = useState("");
  const [startDate, setStartDate] = useState("2024-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");
  const [frequency, setFrequency] = useState("weekly");
  const [initialCapital, setInitialCapital] = useState("100000");
  const [includeCosts, setIncludeCosts] = useState(true);
  const [result, setResult] = useState<BacktestResultData | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [tradePage, setTradePage] = useState(1);
  const tradesPerPage = 15;

  const { data: portfolios } = useQuery<any[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/portfolios");
      return res.json();
    },
  });

  const historyQuery = useQuery<HistoryRun[]>({
    queryKey: ["/api/v1/portfolios", selectedPortfolioId, "backtest", "history"],
    queryFn: async () => {
      if (!selectedPortfolioId) return [];
      const res = await authApiRequest("GET", `/api/v1/portfolios/${selectedPortfolioId}/backtest/history`);
      return res.json();
    },
    enabled: !!selectedPortfolioId,
  });

  const runBacktestMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", `/api/v1/portfolios/${selectedPortfolioId}/backtest`, {
        startDate,
        endDate,
        initialCapital: parseFloat(initialCapital),
        analysisFrequency: frequency,
        includeTransactionCosts: includeCosts,
        includeSlippage: includeCosts,
        includeTaxes: includeCosts,
        transactionCostPct: 0.03,
        slippagePct: 0.05,
        benchmarkTickers: ["^BVSP", "CDI"],
        rebalanceOnRecommendation: true,
      });
      return res.json();
    },
    onSuccess: async (data) => {
      setActiveRunId(data.runId);
      const fullRes = await authApiRequest("GET", `/api/v1/backtest/${data.runId}/full`);
      const fullData = await fullRes.json();
      setResult(fullData);
      setTradePage(1);
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/portfolios", selectedPortfolioId, "backtest", "history"],
      });
      toast({ title: "Backtest concluido", description: `Durou ${fullData.durationSeconds?.toFixed(1) || "?"}s` });
    },
    onError: (err: any) => {
      toast({ title: "Erro no backtest", description: err.message, variant: "destructive" });
    },
  });

  const deleteRunMutation = useMutation({
    mutationFn: async (runId: string) => {
      await authApiRequest("DELETE", `/api/v1/backtest/${runId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/v1/portfolios", selectedPortfolioId, "backtest", "history"],
      });
      toast({ title: "Backtest removido" });
    },
  });

  async function loadHistoryRun(runId: string) {
    try {
      const res = await authApiRequest("GET", `/api/v1/backtest/${runId}/full`);
      const data = await res.json();
      setResult(data);
      setActiveRunId(runId);
      setTradePage(1);
    } catch {
      toast({ title: "Erro ao carregar backtest", variant: "destructive" });
    }
  }

  const m = result?.metrics;
  const paginatedTrades = result?.trades?.slice(
    (tradePage - 1) * tradesPerPage,
    tradePage * tradesPerPage
  ) || [];
  const totalTradePages = Math.ceil((result?.trades?.length || 0) / tradesPerPage);

  const benchmarkKeys = result?.equityCurve?.[0]
    ? Object.keys(result.equityCurve[0]).filter(k => k.startsWith("benchmark_"))
    : [];

  const benchmarkColors: Record<string, string> = {
    "benchmark_^BVSP": "#6b7280",
    "benchmark_CDI": "#a78bfa",
    "benchmark_^GSPC": "#f59e0b",
    "benchmark_IFIX": "#ec4899",
  };

  const benchmarkLabels: Record<string, string> = {
    "benchmark_^BVSP": "Ibovespa",
    "benchmark_CDI": "CDI",
    "benchmark_^GSPC": "S&P 500",
    "benchmark_IFIX": "IFIX",
  };

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-heading font-semibold tracking-tight" data-testid="text-backtest-title">
          Backtest
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Teste suas recomendacoes contra dados historicos simulados
        </p>
      </div>

      <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-backtest-config">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Carteira</Label>
            <Select value={selectedPortfolioId} onValueChange={setSelectedPortfolioId}>
              <SelectTrigger data-testid="select-portfolio">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {(portfolios || []).map((p: any) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Inicio</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="font-mono text-sm"
              data-testid="input-start-date"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Fim</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="font-mono text-sm"
              data-testid="input-end-date"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Frequencia</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger data-testid="select-frequency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Diario</SelectItem>
                <SelectItem value="weekly">Semanal</SelectItem>
                <SelectItem value="biweekly">Quinzenal</SelectItem>
                <SelectItem value="monthly">Mensal</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Capital (R$)</Label>
            <Input
              type="number"
              value={initialCapital}
              onChange={(e) => setInitialCapital(e.target.value)}
              className="font-mono text-sm"
              data-testid="input-capital"
            />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Switch
                checked={includeCosts}
                onCheckedChange={setIncludeCosts}
                data-testid="switch-costs"
              />
              <Label className="text-xs text-muted-foreground">Custos</Label>
            </div>
            <Button
              onClick={() => runBacktestMutation.mutate()}
              disabled={!selectedPortfolioId || runBacktestMutation.isPending}
              className="bg-primary text-primary-foreground font-medium"
              data-testid="button-run-backtest"
            >
              {runBacktestMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Play className="w-4 h-4 mr-2" />
              )}
              {runBacktestMutation.isPending ? "Rodando..." : "Rodar Backtest"}
            </Button>
          </div>
        </div>
        {runBacktestMutation.isPending && (
          <div className="mt-4">
            <div className="h-1 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full animate-pulse" style={{ width: "60%" }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1.5">Simulando periodos de analise...</p>
          </div>
        )}
      </div>

      {m && result && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3" data-testid="section-hero-metrics">
            <HeroMetricCard
              label="Retorno Total"
              value={formatPercent(m.totalReturnPct)}
              color={m.totalReturnPct >= 0 ? "green" : "red"}
              testId="metric-total-return"
            />
            <HeroMetricCard
              label="Retorno Anual"
              value={formatPercent(m.annualizedReturnPct)}
              color={m.annualizedReturnPct >= 0 ? "green" : "red"}
              testId="metric-annual-return"
            />
            <HeroMetricCard
              label="Sharpe Ratio"
              value={m.sharpeRatio.toFixed(3)}
              color={m.sharpeRatio >= 0.5 ? "green" : m.sharpeRatio < 0 ? "red" : "neutral"}
              testId="metric-sharpe"
            />
            <HeroMetricCard
              label="Max Drawdown"
              value={formatPercent(m.maxDrawdownPct)}
              color={m.maxDrawdownPct > -10 ? "green" : "red"}
              testId="metric-drawdown"
            />
            <HeroMetricCard
              label="Acuracia"
              value={`${m.accuracyPct.toFixed(1)}%`}
              color={m.accuracyPct >= 50 ? "green" : "red"}
              testId="metric-accuracy"
            />
            <HeroMetricCard
              label="Profit Factor"
              value={m.profitFactor.toFixed(2)}
              color={m.profitFactor >= 1 ? "green" : "red"}
              testId="metric-profit-factor"
            />
          </div>

          <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-equity-curve">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                Equity Curve
              </h3>
              <p className="text-xs text-muted-foreground font-mono">
                {formatCurrency(result.equityCurve[0]?.value || 0)} → {formatCurrency(result.equityCurve[result.equityCurve.length - 1]?.value || 0)}
              </p>
            </div>
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={result.equityCurve}>
                <defs>
                  <linearGradient id="strategyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C8FF73" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#C8FF73" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10 }}
                  stroke="hsl(var(--muted-foreground))"
                  tickFormatter={(v) => v?.substring(5) || ""}
                />
                <YAxis
                  tick={{ fontSize: 10 }}
                  stroke="hsl(var(--muted-foreground))"
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [
                    formatCurrency(value),
                    name === "value" ? "Estrategia" : benchmarkLabels[name] || name,
                  ]}
                  labelFormatter={(label) => `Data: ${label}`}
                />
                <Legend
                  formatter={(value) =>
                    value === "value" ? "Estrategia" : benchmarkLabels[value] || value
                  }
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#C8FF73"
                  strokeWidth={2}
                  fill="url(#strategyGrad)"
                  dot={false}
                />
                {benchmarkKeys.map((key) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    stroke={benchmarkColors[key] || "#888"}
                    strokeWidth={1.5}
                    strokeDasharray={key === "benchmark_CDI" ? "5 5" : undefined}
                    dot={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-drawdown">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
              <TrendingDown className="w-4 h-4 text-red-400" />
              Drawdown
              <span className="text-xs text-muted-foreground font-normal ml-2">
                Max: {formatPercent(m.maxDrawdownPct)} ({m.maxDrawdownDurationDays}d)
              </span>
            </h3>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={result.drawdownCurve}>
                <defs>
                  <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f87171" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f87171" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => v?.substring(5) || ""} />
                <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `${v}%`} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [`${value.toFixed(2)}%`, "Drawdown"]}
                />
                <Area type="monotone" dataKey="drawdownPct" stroke="#f87171" fill="url(#ddGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3 bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-recommendation-accuracy">
              <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
                <Target className="w-4 h-4 text-primary" />
                Performance das Recomendacoes
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-background/50 border border-border/30 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">MANTER</p>
                  <p className="text-lg font-mono font-semibold text-emerald-400">{m.accuracyManterPct.toFixed(1)}%</p>
                  <p className="text-[10px] text-muted-foreground">{m.correctManter}/{m.totalManter} corretas</p>
                </div>
                <div className="bg-background/50 border border-border/30 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">RETIRAR</p>
                  <p className="text-lg font-mono font-semibold text-red-400">{m.accuracyRetirarPct.toFixed(1)}%</p>
                  <p className="text-[10px] text-muted-foreground">{m.correctRetirar}/{m.totalRetirar} corretas</p>
                </div>
                <div className="bg-background/50 border border-border/30 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">REBALANCEAR</p>
                  <p className="text-lg font-mono font-semibold text-amber-400">{m.totalRebalancear}</p>
                  <p className="text-[10px] text-muted-foreground">recomendacoes</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground">Ganho medio (corretas): </span>
                  <span className="text-emerald-400 font-mono">{formatPercent(m.avgGainOnCorrect)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Perda media (incorretas): </span>
                  <span className="text-red-400 font-mono">{formatPercent(m.avgLossOnIncorrect)}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-benchmarks">
              <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-primary" />
                vs Benchmarks
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border/30">
                      <th className="text-left py-2 text-muted-foreground font-normal">Benchmark</th>
                      <th className="text-right py-2 text-muted-foreground font-normal">Retorno</th>
                      <th className="text-right py-2 text-muted-foreground font-normal">Alpha</th>
                      <th className="text-right py-2 text-muted-foreground font-normal">Beta</th>
                      <th className="text-right py-2 text-muted-foreground font-normal">Correl.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(m.benchmarkComparisons || {}).map((bm) => (
                      <tr key={bm.benchmarkName} className="border-b border-border/20">
                        <td className="py-2 font-medium">{bm.benchmarkName}</td>
                        <td className="py-2 text-right font-mono">{formatPercent(bm.benchmarkReturnPct)}</td>
                        <td className={`py-2 text-right font-mono ${bm.alphaPct >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {formatPercent(bm.alphaPct)}
                        </td>
                        <td className="py-2 text-right font-mono">{bm.beta.toFixed(3)}</td>
                        <td className="py-2 text-right font-mono">{bm.correlation.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-trades-table">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">
                Trades Simulados ({result.trades.length})
              </h3>
              {totalTradePages > 1 && (
                <div className="flex items-center gap-2 text-xs">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={tradePage <= 1}
                    onClick={() => setTradePage(p => p - 1)}
                    data-testid="button-trades-prev"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Button>
                  <span className="text-muted-foreground font-mono">{tradePage}/{totalTradePages}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={tradePage >= totalTradePages}
                    onClick={() => setTradePage(p => p + 1)}
                    data-testid="button-trades-next"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border/30">
                    <th className="text-left py-2 text-muted-foreground font-normal">Data</th>
                    <th className="text-left py-2 text-muted-foreground font-normal">Ticker</th>
                    <th className="text-left py-2 text-muted-foreground font-normal">Acao</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Qtd</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Preco</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Custo</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Imposto</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Liquido</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">P&L</th>
                    <th className="text-right py-2 text-muted-foreground font-normal">Score</th>
                    <th className="text-left py-2 text-muted-foreground font-normal">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTrades.map((t, i) => (
                    <tr key={t.tradeId || i} className="border-b border-border/20 hover:bg-muted/20 transition-colors">
                      <td className="py-1.5 font-mono">{t.date}</td>
                      <td className="py-1.5 font-semibold">{t.ticker}</td>
                      <td className="py-1.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${t.action === "SELL" ? "bg-red-500/10 text-red-400" : "bg-emerald-500/10 text-emerald-400"}`}>
                          {t.action === "SELL" ? "VENDA" : t.action}
                        </span>
                      </td>
                      <td className="py-1.5 text-right font-mono">{formatNumber(t.quantity, 4)}</td>
                      <td className="py-1.5 text-right font-mono">{formatCurrency(t.price)}</td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{formatCurrency(t.transactionCost)}</td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{formatCurrency(t.taxAmount)}</td>
                      <td className="py-1.5 text-right font-mono">{formatCurrency(t.netValue)}</td>
                      <td className={`py-1.5 text-right font-mono ${(t.pnl || 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>{formatCurrency(t.pnl || 0)}</td>
                      <td className="py-1.5 text-right font-mono">{t.recommendationScore?.toFixed(1)}</td>
                      <td className="py-1.5 text-muted-foreground max-w-[200px] truncate">{t.reason}</td>
                    </tr>
                  ))}
                  {paginatedTrades.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-muted-foreground">
                        Nenhum trade executado na simulacao
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-costs-breakdown">
              <h3 className="text-sm font-semibold mb-3">Custos Totais</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Corretagem + Slippage</span>
                  <span className="font-mono">{formatCurrency(m.totalTransactionCosts)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Impostos</span>
                  <span className="font-mono">{formatCurrency(m.totalTaxesPaid)}</span>
                </div>
                <div className="border-t border-border/30 pt-2 flex justify-between font-medium">
                  <span>Total</span>
                  <span className="font-mono">{formatCurrency(m.totalTransactionCosts + m.totalTaxesPaid)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>% do capital</span>
                  <span className="font-mono">
                    {((m.totalTransactionCosts + m.totalTaxesPaid) / parseFloat(initialCapital) * 100).toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-risk-metrics">
              <h3 className="text-sm font-semibold mb-3">Metricas de Risco</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Volatilidade Anual</span>
                  <span className="font-mono">{m.volatilityAnnualized.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Downside Deviation</span>
                  <span className="font-mono">{m.downsideDeviation.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sortino Ratio</span>
                  <span className="font-mono">{m.sortinoRatio.toFixed(3)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Calmar Ratio</span>
                  <span className="font-mono">{m.calmarRatio.toFixed(3)}</span>
                </div>
              </div>
            </div>

            <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-trade-stats">
              <h3 className="text-sm font-semibold mb-3">Estatisticas de Trades</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total de Trades</span>
                  <span className="font-mono">{m.totalTrades}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="font-mono text-emerald-400">{m.winRatePct.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Melhor Trade</span>
                  <span className="font-mono text-emerald-400">{formatPercent(m.bestTradePct)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Pior Trade</span>
                  <span className="font-mono text-red-400">{formatPercent(m.worstTradePct)}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {selectedPortfolioId && (
        <div className="bg-card/50 border border-border/50 rounded-lg p-5" data-testid="card-backtest-history">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-muted-foreground" />
            Historico de Backtests
          </h3>
          {historyQuery.isLoading ? (
            <p className="text-xs text-muted-foreground">Carregando...</p>
          ) : (historyQuery.data || []).length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum backtest realizado para esta carteira</p>
          ) : (
            <div className="space-y-2">
              {(historyQuery.data || []).map((run) => (
                <div
                  key={run.id}
                  className={`flex items-center justify-between p-3 rounded-lg border transition-colors cursor-pointer hover:bg-muted/20 ${
                    activeRunId === run.id ? "border-primary/50 bg-primary/5" : "border-border/30"
                  }`}
                  onClick={() => loadHistoryRun(run.id)}
                  data-testid={`history-run-${run.id}`}
                >
                  <div className="flex items-center gap-4 text-xs">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      run.status === "COMPLETED" ? "bg-emerald-500/10 text-emerald-400" :
                      run.status === "FAILED" ? "bg-red-500/10 text-red-400" :
                      "bg-amber-500/10 text-amber-400"
                    }`}>
                      {run.status}
                    </span>
                    <span className="text-muted-foreground">{run.createdAt ? timeAgo(run.createdAt) : ""}</span>
                    <span className="font-mono">{(run.config as any)?.startDate} → {(run.config as any)?.endDate}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className={`font-mono ${parseFloat(run.totalReturnPct || "0") >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {formatPercent(parseFloat(run.totalReturnPct || "0"))}
                    </span>
                    <span className="font-mono text-muted-foreground">SR {parseFloat(run.sharpeRatio || "0").toFixed(2)}</span>
                    <span className="font-mono text-muted-foreground">{run.accuracyPct}% acc</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteRunMutation.mutate(run.id);
                      }}
                      data-testid={`button-delete-run-${run.id}`}
                    >
                      <Trash2 className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
