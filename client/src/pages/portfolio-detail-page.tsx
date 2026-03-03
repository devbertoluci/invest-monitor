import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { authApiRequest } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Plus,
  ArrowLeft,
  Trash2,
  TrendingUp,
  TrendingDown,
  Target,
  ShieldAlert,
  BarChart3,
  Loader2,
  Zap,
} from "lucide-react";
import type { Asset, AssetRecommendation } from "@shared/schema";

function formatCurrency(val: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
}

const assetTypeLabels: Record<string, string> = {
  ACAO_BR: "Acao BR",
  ACAO_US: "Acao US",
  FII: "FII",
  CRIPTO: "Cripto",
  RENDA_FIXA: "Renda Fixa",
  ETF: "ETF",
};

const recColors: Record<string, string> = {
  MANTER: "text-green-500",
  RETIRAR: "text-red-500",
  REBALANCEAR: "text-chart-4",
};

export default function PortfolioDetailPage() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [ticker, setTicker] = useState("");
  const [assetType, setAssetType] = useState("ACAO_BR");
  const [quantity, setQuantity] = useState("");
  const [averagePrice, setAveragePrice] = useState("");

  const portfolioId = params.id;

  const { data: portfolio, isLoading: loadingPortfolio } = useQuery({
    queryKey: ["/api/v1/portfolios", portfolioId, "summary"],
    queryFn: async () => {
      const res = await authApiRequest("GET", `/api/v1/portfolios/${portfolioId}/summary`);
      return res.json();
    },
  });

  const { data: recommendations, isLoading: loadingRecs } = useQuery<AssetRecommendation[]>({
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
      toast({ title: "Sucesso", description: "Ativo adicionado!" });
    },
    onError: (err: any) => {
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
      toast({ title: "Sucesso", description: "Ativo removido" });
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
      toast({ title: "Analise concluida", description: "Recomendacoes atualizadas com sucesso!" });
    },
  });

  if (loadingPortfolio) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  const assetsList: Asset[] = portfolio?.assets || [];
  const totalInvested = parseFloat(portfolio?.totalInvested || "0");
  const currentValue = parseFloat(portfolio?.currentValue || "0");
  const returnPct = parseFloat(portfolio?.overallReturnPct || "0");

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="ghost" onClick={() => navigate("/portfolios")} data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground" data-testid="text-portfolio-name">{portfolio?.name}</h1>
            {portfolio?.description && (
              <p className="text-sm text-muted-foreground">{portfolio.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="secondary" onClick={() => analyzeMutation.mutate()} disabled={analyzeMutation.isPending} data-testid="button-analyze">
            {analyzeMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4 mr-2" />}
            Analisar
          </Button>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-asset">
                <Plus className="w-4 h-4 mr-2" />
                Adicionar Ativo
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Adicionar Ativo</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); addAssetMutation.mutate(); }} className="space-y-4">
                <div className="space-y-2">
                  <Label>Ticker</Label>
                  <Input
                    placeholder="Ex: PETR4.SA, AAPL, BTC"
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value)}
                    required
                    data-testid="input-ticker"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipo de Ativo</Label>
                  <Select value={assetType} onValueChange={setAssetType}>
                    <SelectTrigger data-testid="select-asset-type">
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
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Quantidade</Label>
                    <Input
                      type="number"
                      step="any"
                      placeholder="100"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      required
                      data-testid="input-quantity"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Preco Medio (R$)</Label>
                    <Input
                      type="number"
                      step="any"
                      placeholder="32.50"
                      value={averagePrice}
                      onChange={(e) => setAveragePrice(e.target.value)}
                      required
                      data-testid="input-average-price"
                    />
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground mb-1">Total Investido</p>
            <p className="text-xl font-bold text-foreground">{formatCurrency(totalInvested)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground mb-1">Valor Atual</p>
            <p className="text-xl font-bold text-foreground">{formatCurrency(currentValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground mb-1">Retorno</p>
            <div className="flex items-center gap-2">
              <p className={`text-xl font-bold ${returnPct >= 0 ? "text-green-500" : "text-red-500"}`}>
                {returnPct >= 0 ? "+" : ""}{returnPct.toFixed(2)}%
              </p>
              {returnPct >= 0 ? <TrendingUp className="w-5 h-5 text-green-500" /> : <TrendingDown className="w-5 h-5 text-red-500" />}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="assets" className="w-full">
        <TabsList>
          <TabsTrigger value="assets" data-testid="tab-assets">Ativos ({assetsList.length})</TabsTrigger>
          <TabsTrigger value="recommendations" data-testid="tab-recommendations">Recomendacoes</TabsTrigger>
          <TabsTrigger value="risk" data-testid="tab-risk">Risco</TabsTrigger>
        </TabsList>

        <TabsContent value="assets" className="mt-4">
          {assetsList.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <BarChart3 className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-base font-semibold text-foreground mb-1">Nenhum ativo</h3>
                <p className="text-sm text-muted-foreground mb-4">Adicione ativos para comecar a monitorar</p>
                <Button onClick={() => setAddOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Adicionar Ativo
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {assetsList.map((asset) => {
                const ret = parseFloat(asset.returnPct || "0");
                const curPrice = parseFloat(asset.currentPrice || "0");
                const curValue = parseFloat(asset.currentValue || "0");
                const qty = parseFloat(asset.quantity || "0");
                return (
                  <Card key={asset.id} data-testid={`card-asset-${asset.ticker}`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0 ${ret >= 0 ? "bg-green-500/10" : "bg-red-500/10"}`}>
                            {ret >= 0 ? <TrendingUp className="w-5 h-5 text-green-500" /> : <TrendingDown className="w-5 h-5 text-red-500" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-foreground">{asset.ticker}</p>
                              <Badge variant="secondary" className="text-[10px]">{assetTypeLabels[asset.assetType] || asset.assetType}</Badge>
                              {asset.lastRecommendation && (
                                <Badge variant="outline" className={`text-[10px] ${recColors[asset.lastRecommendation] || ""}`}>
                                  {asset.lastRecommendation}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {qty} un. a {formatCurrency(parseFloat(asset.averagePrice || "0"))} (media)
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm font-semibold text-foreground">{formatCurrency(curValue)}</p>
                            <p className={`text-xs font-medium ${ret >= 0 ? "text-green-500" : "text-red-500"}`}>
                              {ret >= 0 ? "+" : ""}{ret.toFixed(2)}%
                            </p>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteAssetMutation.mutate(asset.id)}
                            data-testid={`button-delete-asset-${asset.ticker}`}
                          >
                            <Trash2 className="w-4 h-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="recommendations" className="mt-4">
          {loadingRecs ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
            </div>
          ) : !recommendations || recommendations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Target className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-base font-semibold text-foreground mb-1">Sem recomendacoes</h3>
                <p className="text-sm text-muted-foreground">Adicione ativos e clique em Analisar</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {recommendations.map((rec, idx) => (
                <Card key={idx} data-testid={`card-recommendation-${rec.asset.ticker}`}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h3 className="font-semibold text-foreground text-lg">{rec.asset.ticker}</h3>
                          <Badge variant="secondary">{assetTypeLabels[rec.asset.type] || rec.asset.type}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(rec.asset.currentPrice)} | {rec.asset.quantity} un.
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge
                          variant={rec.recommendation.action === "MANTER" ? "default" : rec.recommendation.action === "RETIRAR" ? "destructive" : "secondary"}
                          className="text-sm px-3 py-1"
                        >
                          {rec.recommendation.action}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">
                          Confianca: {rec.recommendation.confidence}%
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Tecnica</p>
                        <Progress value={rec.recommendation.technicalScore} className="h-2" />
                        <p className="text-xs font-medium text-foreground mt-1">{rec.recommendation.technicalScore}/100</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Fundamentalista</p>
                        <Progress value={rec.recommendation.fundamentalScore} className="h-2" />
                        <p className="text-xs font-medium text-foreground mt-1">{rec.recommendation.fundamentalScore}/100</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Sentimento</p>
                        <Progress value={rec.recommendation.sentimentScore} className="h-2" />
                        <p className="text-xs font-medium text-foreground mt-1">{rec.recommendation.sentimentScore}/100</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs font-medium text-foreground mb-2 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3 text-green-500" /> Razoes
                        </p>
                        <ul className="space-y-1">
                          {rec.recommendation.reasons.slice(0, 4).map((r, i) => (
                            <li key={i} className="text-xs text-muted-foreground leading-relaxed">- {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-foreground mb-2 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-red-500" /> Riscos
                        </p>
                        {rec.recommendation.risks.length === 0 ? (
                          <p className="text-xs text-muted-foreground">Nenhum risco identificado</p>
                        ) : (
                          <ul className="space-y-1">
                            {rec.recommendation.risks.slice(0, 4).map((r, i) => (
                              <li key={i} className="text-xs text-muted-foreground leading-relaxed">- {r}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-xs text-muted-foreground pt-2 border-t border-border">
                      <span>Stop Loss: {formatCurrency(rec.stopLoss.suggestedPrice)} ({rec.stopLoss.distancePct.toFixed(1)}%)</span>
                      <span>Take Profit: {formatCurrency(rec.takeProfit.suggestedPrice)} ({rec.takeProfit.distancePct > 0 ? "+" : ""}{rec.takeProfit.distancePct.toFixed(1)}%)</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="risk" className="mt-4">
          {!riskReport ? (
            <Card>
              <CardContent className="py-12 text-center">
                <ShieldAlert className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Adicione ativos para gerar relatorio de risco</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Nivel de Risco</p>
                    <Badge
                      variant={riskReport.riskLevel === "BAIXO" ? "default" : riskReport.riskLevel === "ALTO" ? "destructive" : "secondary"}
                      className="mt-1"
                    >
                      {riskReport.riskLevel}
                    </Badge>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Retorno Medio</p>
                    <p className={`text-lg font-bold ${riskReport.averageReturn >= 0 ? "text-green-500" : "text-red-500"}`}>
                      {riskReport.averageReturn >= 0 ? "+" : ""}{riskReport.averageReturn}%
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Volatilidade</p>
                    <p className="text-lg font-bold text-foreground">{riskReport.volatility}%</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Sharpe Ratio</p>
                    <p className="text-lg font-bold text-foreground">{riskReport.sharpeRatio}</p>
                  </CardContent>
                </Card>
              </div>

              {riskReport.concentration && riskReport.concentration.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Concentracao por Tipo</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {riskReport.concentration.map((c: any) => (
                        <div key={c.type} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="text-foreground">{assetTypeLabels[c.type] || c.type}</span>
                            <span className="text-muted-foreground">{c.percentage}% ({formatCurrency(c.value)})</span>
                          </div>
                          <Progress value={c.percentage} className="h-2" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
