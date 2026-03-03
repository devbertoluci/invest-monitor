import { useQuery } from "@tanstack/react-query";
import { authApiRequest } from "@/lib/auth";
import { formatCurrency, formatPercent, assetTypeLabel } from "@/lib/formatters";
import { RecommendationBadge } from "@/components/terminal/recommendation-badge";
import { ScoreBar } from "@/components/terminal/score-bar";
import { EmptyState } from "@/components/terminal/empty-state";
import { SkeletonLoader } from "@/components/terminal/skeleton-loader";
import { useLocation } from "wouter";
import type { Portfolio, AssetRecommendation } from "@shared/schema";

export default function RecommendationsPage() {
  const [, navigate] = useLocation();

  const { data: portfolios, isLoading: loadingPortfolios } = useQuery<Portfolio[]>({
    queryKey: ["/api/v1/portfolios"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/portfolios");
      return res.json();
    },
  });

  if (loadingPortfolios) {
    return (
      <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-48" />
        {[1, 2].map((i) => <SkeletonLoader key={i} variant="card" />)}
      </div>
    );
  }

  if (!portfolios || portfolios.length === 0) {
    return (
      <div className="p-6 lg:p-10 max-w-5xl mx-auto">
        <h1 className="text-xl font-semibold text-foreground mb-8" data-testid="text-recommendations-title">Recomendacoes</h1>
        <EmptyState
          title="Sem recomendacoes"
          description="Crie uma carteira e adicione ativos para gerar recomendacoes."
          actionLabel="Ir para Carteiras"
          onAction={() => navigate("/portfolios")}
        />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
      <h1 className="text-xl font-semibold text-foreground" data-testid="text-recommendations-title">Recomendacoes</h1>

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

  if (isLoading) return <SkeletonLoader variant="card" />;
  if (!recs || recs.length === 0) return null;

  const countByAction = {
    MANTER: recs.filter((r) => r.recommendation.action === "MANTER").length,
    RETIRAR: recs.filter((r) => r.recommendation.action === "RETIRAR").length,
    REBALANCEAR: recs.filter((r) => r.recommendation.action === "REBALANCEAR").length,
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-3 bg-card/50 border-b border-border">
        <span className="text-sm font-semibold text-foreground">{portfolio.name}</span>
        <div className="flex items-center gap-2">
          {countByAction.MANTER > 0 && <RecommendationBadge variant="MANTER" size="sm" />}
          {countByAction.REBALANCEAR > 0 && <RecommendationBadge variant="REBALANCEAR" size="sm" />}
          {countByAction.RETIRAR > 0 && <RecommendationBadge variant="RETIRAR" size="sm" />}
        </div>
      </div>

      <div className="divide-y divide-border">
        {recs.map((rec, idx) => (
          <div
            key={idx}
            className="p-5 hover:bg-card/30 transition-colors"
            data-testid={`rec-item-${rec.asset.ticker}`}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-foreground">{rec.asset.ticker}</span>
                  <span className="text-[10px] text-muted-foreground font-mono px-1.5 py-0.5 bg-muted rounded">
                    {assetTypeLabel(rec.asset.type)}
                  </span>
                </div>
                <p className="text-xs font-mono text-muted-foreground">
                  {formatCurrency(rec.asset.currentPrice)} | {rec.asset.quantity} un. | {formatPercent(rec.asset.returnPct)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <RecommendationBadge variant={rec.recommendation.action as "MANTER" | "RETIRAR" | "REBALANCEAR"} />
                <span className="text-[10px] font-mono text-muted-foreground">
                  Confianca: {rec.recommendation.confidence}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <ScoreBar label="Tecnica" value={rec.recommendation.technicalScore} />
              <ScoreBar label="Fundamentalista" value={rec.recommendation.fundamentalScore} />
              <ScoreBar label="Sentimento" value={rec.recommendation.sentimentScore} />
              <ScoreBar label="Macro" value={rec.recommendation.macroScore} />
              {rec.recommendation.onchainScore !== undefined && (
                <ScoreBar label="On-Chain" value={rec.recommendation.onchainScore} />
              )}
            </div>
            {rec.recommendation.circuitBreakerTriggered && (
              <div className="mt-2 px-2 py-1.5 rounded bg-red-500/10 border border-red-500/20" data-testid="circuit-breaker-alert">
                <span className="text-[10px] font-mono text-red-400">
                  ⚡ Circuit Breaker: {rec.recommendation.circuitBreakerTriggered.replace(/_/g, " ")}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <h4 className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">Motivos</h4>
                <ul className="space-y-1">
                  {rec.recommendation.reasons.slice(0, 3).map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-[11px] text-foreground/80">
                      <div className="w-1 h-1 rounded-sm bg-emerald-400 mt-1.5 flex-shrink-0" />
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
              {rec.recommendation.risks.length > 0 && (
                <div>
                  <h4 className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">Riscos</h4>
                  <ul className="space-y-1">
                    {rec.recommendation.risks.slice(0, 3).map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-[11px] text-foreground/80">
                        <div className="w-1 h-1 rounded-sm bg-red-400 mt-1.5 flex-shrink-0" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border text-[10px] font-mono text-muted-foreground">
              <span>Stop Loss: {formatCurrency(rec.stopLoss.suggestedPrice)} ({rec.stopLoss.distancePct.toFixed(1)}%)</span>
              <span>Take Profit: {formatCurrency(rec.takeProfit.suggestedPrice)} (+{rec.takeProfit.distancePct.toFixed(1)}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
