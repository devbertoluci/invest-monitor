import { useQuery } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Target, TrendingUp, ShieldAlert, Briefcase } from "lucide-react";
import type { Portfolio, AssetRecommendation } from "@shared/schema";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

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

export default function RecommendationsPage() {
  const { data: portfolios, isLoading: loadingPortfolios } = useQuery<Portfolio[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/portfolios");
      return res.json();
    },
  });

  if (loadingPortfolios) {
    return (
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        <Skeleton className="h-8 w-48" />
        {[1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
      </div>
    );
  }

  if (!portfolios || portfolios.length === 0) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-foreground mb-6" data-testid="text-recommendations-title">Recomendacoes</h1>
        <Card>
          <CardContent className="py-16 text-center">
            <Target className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">Sem recomendacoes</h3>
            <p className="text-muted-foreground text-sm mb-4">Crie uma carteira e adicione ativos para ver recomendacoes</p>
            <Link href="/portfolios">
              <Button>
                <Briefcase className="w-4 h-4 mr-2" /> Ir para Carteiras
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="text-recommendations-title">Recomendacoes</h1>
        <p className="text-muted-foreground text-sm mt-1">Visao geral das recomendacoes de todas as carteiras</p>
      </div>

      {portfolios.map((p) => (
        <PortfolioRecommendations key={p.id} portfolio={p} />
      ))}
    </div>
  );
}

function PortfolioRecommendations({ portfolio }: { portfolio: Portfolio }) {
  const { data: recs, isLoading } = useQuery<AssetRecommendation[]>({
    queryKey: ["/api/v1/portfolios", portfolio.id, "recommendations"],
    queryFn: async () => {
      const res = await authApiRequest("GET", `/api/v1/portfolios/${portfolio.id}/recommendations`);
      return res.json();
    },
  });

  if (isLoading) return <Skeleton className="h-32" />;
  if (!recs || recs.length === 0) return null;

  const mantener = recs.filter((r) => r.recommendation.action === "MANTER").length;
  const retirar = recs.filter((r) => r.recommendation.action === "RETIRAR").length;
  const rebalancear = recs.filter((r) => r.recommendation.action === "REBALANCEAR").length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base">{portfolio.name}</CardTitle>
          <div className="flex items-center gap-2">
            {mantener > 0 && <Badge variant="default">{mantener} Manter</Badge>}
            {rebalancear > 0 && <Badge variant="secondary">{rebalancear} Rebalancear</Badge>}
            {retirar > 0 && <Badge variant="destructive">{retirar} Retirar</Badge>}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {recs.map((rec, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 p-3 rounded-md bg-accent/30 flex-wrap"
              data-testid={`rec-item-${rec.asset.ticker}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${
                  rec.recommendation.action === "MANTER" ? "bg-green-500/10" : rec.recommendation.action === "RETIRAR" ? "bg-red-500/10" : "bg-yellow-500/10"
                }`}>
                  {rec.recommendation.action === "MANTER" ? (
                    <TrendingUp className="w-4 h-4 text-green-500" />
                  ) : rec.recommendation.action === "RETIRAR" ? (
                    <ShieldAlert className="w-4 h-4 text-red-500" />
                  ) : (
                    <Target className="w-4 h-4 text-yellow-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-foreground">{rec.asset.ticker}</p>
                    <Badge variant="secondary" className="text-[10px]">{assetTypeLabels[rec.asset.type] || rec.asset.type}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Score: {rec.recommendation.score} | Confianca: {rec.recommendation.confidence}%
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex items-center gap-3">
                  <div className="w-16">
                    <p className="text-[10px] text-muted-foreground">Tec</p>
                    <Progress value={rec.recommendation.technicalScore} className="h-1.5" />
                  </div>
                  <div className="w-16">
                    <p className="text-[10px] text-muted-foreground">Fund</p>
                    <Progress value={rec.recommendation.fundamentalScore} className="h-1.5" />
                  </div>
                  <div className="w-16">
                    <p className="text-[10px] text-muted-foreground">Sent</p>
                    <Progress value={rec.recommendation.sentimentScore} className="h-1.5" />
                  </div>
                </div>
                <Badge
                  variant={rec.recommendation.action === "MANTER" ? "default" : rec.recommendation.action === "RETIRAR" ? "destructive" : "secondary"}
                >
                  {rec.recommendation.action}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
