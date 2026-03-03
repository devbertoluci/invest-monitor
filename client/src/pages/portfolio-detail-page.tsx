import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { usePriceFlash } from "@/hooks/use-price-flash";
import { useWebSocketEvent, type WebSocketEvent } from "@/hooks/use-websocket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatPercent, assetTypeLabel } from "@/lib/formatters";
import { MetricCard } from "@/components/terminal/metric-card";
import { RecommendationBadge } from "@/components/terminal/recommendation-badge";
import { ScoreBar } from "@/components/terminal/score-bar";
import { EmptyState } from "@/components/terminal/empty-state";
import { DashboardSkeleton } from "@/components/terminal/skeleton-loader";
import {
  Plus,
  ArrowLeft,
  Trash2,
  Loader2,
  Zap,
  ChevronDown,
  ChevronUp,
  Brain,
  ShieldAlert,
} from "lucide-react";
import type { Asset, AssetRecommendation } from "@shared/schema";

type FilterType = "ALL" | "ACAO_BR" | "ACAO_US" | "FII" | "CRIPTO" | "ETF" | "RENDA_FIXA";

const filterTabs: { value: FilterType; label: string }[] = [
  { value: "ALL", label: "Todos" },
  { value: "ACAO_BR", label: "Acoes BR" },
  { value: "ACAO_US", label: "Acoes US" },
  { value: "FII", label: "FIIs" },
  { value: "CRIPTO", label: "Cripto" },
  { value: "ETF", label: "ETFs" },
];

function AssetRow({
  asset,
  recommendation,
  onDelete,
  flashClass,
}: {
  asset: Asset;
  recommendation?: AssetRecommendation;
  onDelete: () => void;
  flashClass?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const ret = parseFloat(asset.returnPct || "0");
  const curPrice = parseFloat(asset.currentPrice || "0");
  const curValue = parseFloat(asset.currentValue || "0");
  const qty = parseFloat(asset.quantity || "0");
  const avgPrice = parseFloat(asset.averagePrice || "0");

  return (
    <div className={`border-b border-border last:border-b-0 ${flashClass || ""}`} data-testid={`card-asset-${asset.ticker}`}>
      <div
        className="flex items-center gap-3 py-3 px-4 hover:bg-card/50 cursor-pointer transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{asset.ticker}</span>
              <span className="text-[10px] text-muted-foreground font-mono px-1.5 py-0.5 bg-muted rounded">
                {assetTypeLabel(asset.assetType)}
              </span>
            </div>
          </div>
        </div>
        <span className="text-xs font-mono text-muted-foreground w-12 text-right hidden sm:block">{qty}</span>
        <span className="text-xs font-mono text-muted-foreground w-24 text-right hidden md:block">{formatCurrency(avgPrice)}</span>
        <span className="text-xs font-mono text-foreground w-24 text-right hidden md:block">{formatCurrency(curPrice)}</span>
        <span className={`text-xs font-mono font-medium w-16 text-right ${ret >= 0 ? "text-emerald-400" : "text-red-400"}`}>
          {formatPercent(ret)}
        </span>
        {asset.lastRecommendation && (
          <RecommendationBadge variant={asset.lastRecommendation as "MANTER" | "RETIRAR" | "REBALANCEAR"} size="sm" />
        )}
        {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </div>

      {expanded && (
        <div className="px-4 pb-4 pt-1 bg-card/30">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="text-xs text-muted-foreground">
                <span className="font-mono">Valor: {formatCurrency(curValue)}</span>
                <span className="mx-2">|</span>
                <span className="font-mono">{qty} un. a {formatCurrency(avgPrice)}</span>
              </div>

              {recommendation && (
                <div className="space-y-3">
                  <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Analise</h4>
                  <ScoreBar label="Tecnica" value={recommendation.recommendation.technicalScore} />
                  <ScoreBar label="Fundamentalista" value={recommendation.recommendation.fundamentalScore} />
                  <ScoreBar label="Sentimento" value={recommendation.recommendation.sentimentScore} />
                  <ScoreBar label="Macro" value={recommendation.recommendation.macroScore} />
                  {recommendation.recommendation.onchainScore !== undefined && (
                    <ScoreBar label="On-Chain" value={recommendation.recommendation.onchainScore} />
                  )}
                  {recommendation.recommendation.circuitBreakerTriggered && (
                    <div className="mt-2 px-2 py-1.5 rounded bg-red-500/10 border border-red-500/20" data-testid="circuit-breaker-alert">
                      <span className="text-[10px] font-mono text-red-400">
                        ⚡ Circuit Breaker: {recommendation.recommendation.circuitBreakerTriggered.replace(/_/g, " ")}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3">
              {recommendation && (
                <>
                  <div>
                    <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Motivos</h4>
                    <ul className="space-y-1.5">
                      {recommendation.recommendation.reasons.slice(0, 3).map((r, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                          <div className="w-1 h-1 rounded-sm bg-emerald-400 mt-1.5 flex-shrink-0" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {recommendation.recommendation.risks.length > 0 && (
                    <div>
                      <h4 className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Riscos</h4>
                      <ul className="space-y-1.5">
                        {recommendation.recommendation.risks.slice(0, 3).map((r, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                            <div className="w-1 h-1 rounded-sm bg-red-400 mt-1.5 flex-shrink-0" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 mt-4 pt-3 border-t border-border">
            {recommendation && (
              <div className="flex items-center gap-4 text-[11px] font-mono text-muted-foreground">
                <span>SL: {formatCurrency(recommendation.stopLoss.suggestedPrice)} ({recommendation.stopLoss.distancePct.toFixed(1)}%)</span>
                <span>TP: {formatCurrency(recommendation.takeProfit.suggestedPrice)} (+{recommendation.takeProfit.distancePct.toFixed(1)}%)</span>
              </div>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-muted-foreground hover:text-red-400"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              data-testid={`button-delete-asset-${asset.ticker}`}
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" /> Remover
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PortfolioDetailPage() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [ticker, setTicker] = useState("");
  const [assetType, setAssetType] = useState("ACAO_BR");
  const [quantity, setQuantity] = useState("");
  const [averagePrice, setAveragePrice] = useState("");
  const [filter, setFilter] = useState<FilterType>("ALL");
  const [activeTab, setActiveTab] = useState<"assets" | "risk">("assets");

  const portfolioId = params.id;
  const { getFlashClass } = usePriceFlash();

  const handlePriceEvent = useCallback((event: WebSocketEvent) => {
    if (event.data.portfolioId === portfolioId || event.portfolioId === portfolioId) {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "summary"] });
    }
  }, [portfolioId]);
  useWebSocketEvent("portfolio.value_updated", handlePriceEvent);

  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ["/api/v1/portfolios", portfolioId, "summary"],
    queryFn: async () => {
      const res = await authApiRequest("GET", `/api/v1/portfolios/${portfolioId}/summary`);
      return res.json();
    },
  });

  const { data: recommendations } = useQuery<AssetRecommendation[]>({
    queryKey: ["/api/v1/portfolios", portfolioId, "recommendations"],
    queryFn: async () => {
      const res = await authApiRequest("GET", `/api/v1/portfolios/${portfolioId}/recommendations`);
      return res.json();
    },
  });

  const { data: riskReport } = useQuery({
    queryKey: ["/api/v1/portfolios", portfolioId, "risk-report"],
    queryFn: async () => {
      const res = await authApiRequest("GET", `/api/v1/portfolios/${portfolioId}/risk-report`);
      return res.json();
    },
  });

  const addAssetMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", `/api/v1/portfolios/${portfolioId}/assets`, {
        ticker: ticker.toUpperCase(),
        assetType,
        quantity,
        averagePrice,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "risk-report"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/dashboard"] });
      setAddOpen(false);
      setTicker("");
      setQuantity("");
      setAveragePrice("");
      toast({ title: "Ativo adicionado" });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const deleteAssetMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("DELETE", `/api/v1/assets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "risk-report"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/dashboard"] });
      toast({ title: "Ativo removido" });
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", `/api/v1/portfolios/${portfolioId}/analyze`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/v1/portfolios", portfolioId, "risk-report"] });
      toast({ title: "Analise concluida", description: "Recomendacoes atualizadas." });
    },
  });

  if (loadingPortfolio) return <DashboardSkeleton />;

  const assetsList: Asset[] = portfolio?.assets || [];
  const totalInvested = parseFloat(portfolio?.totalInvested || "0");
  const currentValue = parseFloat(portfolio?.currentValue || "0");
  const returnPct = parseFloat(portfolio?.overallReturnPct || "0");
  const filteredAssets = filter === "ALL" ? assetsList : assetsList.filter((a) => a.assetType === filter);

  const recMap = new Map<string, AssetRecommendation>();
  recommendations?.forEach((r) => recMap.set(r.asset.ticker, r));

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => navigate("/portfolios")} data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-serif font-semibold text-foreground" data-testid="text-portfolio-name">
            {portfolio?.name}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/portfolios/${portfolioId}/risk`)}
            data-testid="button-risk"
          >
            <ShieldAlert className="w-3.5 h-3.5 mr-1.5" />
            Risco
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/portfolios/${portfolioId}/intelligence`)}
            data-testid="button-intelligence"
          >
            <Brain className="w-3.5 h-3.5 mr-1.5" />
            Inteligencia
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => analyzeMutation.mutate()}
            disabled={analyzeMutation.isPending}
            data-testid="button-analyze"
          >
            {analyzeMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Zap className="w-3.5 h-3.5 mr-1.5" />}
            Analisar
          </Button>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm" data-testid="button-add-asset">
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Adicionar Ativo
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar Ativo</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); addAssetMutation.mutate(); }} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Ticker</Label>
                  <Input
                    placeholder="Ex: PETR4.SA, AAPL, BTC"
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value)}
                    required
                    className="bg-card"
                    data-testid="input-ticker"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Tipo de Ativo</Label>
                  <Select value={assetType} onValueChange={setAssetType}>
                    <SelectTrigger className="bg-card" data-testid="select-asset-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACAO_BR">Acao Brasileira</SelectItem>
                      <SelectItem value="ACAO_US">Acao Americana</SelectItem>
                      <SelectItem value="FII">Fundo Imobiliario</SelectItem>
                      <SelectItem value="CRIPTO">Criptomoeda</SelectItem>
                      <SelectItem value="RENDA_FIXA">Renda Fixa</SelectItem>
                      <SelectItem value="ETF">ETF</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Quantidade</Label>
                    <Input type="number" step="any" placeholder="100" value={quantity} onChange={(e) => setQuantity(e.target.value)} required className="bg-card" data-testid="input-quantity" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Preco Medio (R$)</Label>
                    <Input type="number" step="any" placeholder="32.50" value={averagePrice} onChange={(e) => setAveragePrice(e.target.value)} required className="bg-card" data-testid="input-average-price" />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={addAssetMutation.isPending} data-testid="button-submit-asset">
                  {addAssetMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Adicionar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-4 border-y border-border">
        <MetricCard label="Valor Total" value={formatCurrency(currentValue)} />
        <MetricCard label="Investido" value={formatCurrency(totalInvested)} />
        <MetricCard
          label="Retorno R$"
          value={formatCurrency(currentValue - totalInvested)}
          changeType={returnPct >= 0 ? "positive" : "negative"}
        />
        <MetricCard
          label="Retorno %"
          value={formatPercent(returnPct)}
          changeType={returnPct >= 0 ? "positive" : "negative"}
        />
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        <button
          className={`px-4 py-2.5 text-xs font-medium transition-colors ${activeTab === "assets" ? "text-foreground border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("assets")}
          data-testid="tab-assets"
        >
          Ativos ({assetsList.length})
        </button>
        <button
          className={`px-4 py-2.5 text-xs font-medium transition-colors ${activeTab === "risk" ? "text-foreground border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => setActiveTab("risk")}
          data-testid="tab-risk"
        >
          Risco
        </button>
      </div>

      {activeTab === "assets" && (
        <>
          <div className="flex items-center gap-1 flex-wrap">
            {filterTabs.map((tab) => (
              <button
                key={tab.value}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                  filter === tab.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
                onClick={() => setFilter(tab.value)}
                data-testid={`filter-${tab.value.toLowerCase()}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredAssets.length === 0 ? (
            <EmptyState
              title="Nenhum ativo"
              description="Adicione ativos para comecar a monitorar sua carteira."
              actionLabel="Adicionar Ativo"
              onAction={() => setAddOpen(true)}
            />
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-muted/30 text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                <span className="flex-1">Ativo</span>
                <span className="w-12 text-right">Qtd</span>
                <span className="w-24 text-right">PM</span>
                <span className="w-24 text-right">Atual</span>
                <span className="w-16 text-right">Ret%</span>
                <span className="w-24 text-center">Rec</span>
                <span className="w-4" />
              </div>
              {filteredAssets.map((asset) => (
                <AssetRow
                  key={asset.id}
                  asset={asset}
                  recommendation={recMap.get(asset.ticker)}
                  onDelete={() => deleteAssetMutation.mutate(asset.id)}
                  flashClass={getFlashClass(asset.ticker)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "risk" && (
        <div className="space-y-6">
          {!riskReport ? (
            <EmptyState
              title="Sem dados de risco"
              description="Adicione ativos e execute a analise para gerar o relatorio de risco."
            />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Risk Score</span>
                  <p className={`text-lg font-semibold mt-1 ${
                    riskReport.riskScore?.overallScore <= 30 ? "text-emerald-400" : riskReport.riskScore?.overallScore <= 60 ? "text-amber-400" : "text-red-400"
                  }`}>{riskReport.riskScore?.grade || "—"}</p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">VaR 30d</span>
                  <p className="text-lg font-mono font-semibold mt-1 text-red-400">
                    {riskReport.varResult ? `${Math.abs(riskReport.varResult.parametricVar30dPct).toFixed(1)}%` : "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Volatilidade</span>
                  <p className="text-lg font-mono font-semibold mt-1">{riskReport.riskMetrics?.annualizedVolatilityPct?.toFixed(1) || "—"}%</p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Sharpe Ratio</span>
                  <p className="text-lg font-mono font-semibold mt-1">{riskReport.riskMetrics?.sharpeRatio?.toFixed(2) || "—"}</p>
                </div>
              </div>
              <div className="mt-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/portfolios/${portfolioId}/risk`)}
                  data-testid="button-full-risk-report"
                >
                  <ShieldAlert className="w-3.5 h-3.5 mr-1.5" />
                  Ver Relatorio Completo
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
