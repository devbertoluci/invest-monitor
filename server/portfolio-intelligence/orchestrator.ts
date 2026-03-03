import type { PortfolioIntelligenceResult, AssetMetadata } from "./types";
import type { AggregatedScore } from "../recommendation-engine/types";
import { getAssetMetadata } from "./asset-registry";
import { computeCorrelationMatrix, findClusters } from "./correlation-analyzer";
import { analyzeConcentration } from "./concentration-analyzer";
import { analyzeFactorExposure } from "./factor-exposure";
import { calculateDiversificationScore } from "./diversification-scorer";
import { adjustRecommendations } from "./recommendation-adjuster";

export async function analyzePortfolioIntelligence(
  assets: Array<{ ticker: string; currentValue: number; assetType?: string }>,
  priceHistories: Record<string, number[]>,
  individualRecommendations: Record<string, AggregatedScore>,
  periodDays: number = 90
): Promise<PortfolioIntelligenceResult> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const portfolioWeights: Record<string, number> = {};
  for (const a of assets) {
    portfolioWeights[a.ticker] = totalValue > 0 ? (a.currentValue / totalValue) * 100 : 0;
  }

  const assetMetadata: Record<string, AssetMetadata> = {};
  for (const a of assets) {
    assetMetadata[a.ticker] = getAssetMetadata(a.ticker, a.assetType);
  }

  const correlationMatrix = computeCorrelationMatrix(priceHistories, periodDays);

  const clusters = findClusters(correlationMatrix, assetMetadata, portfolioWeights);

  const concentration = analyzeConcentration(assets);

  const factorExposures = analyzeFactorExposure(assets);

  const diversificationScore = calculateDiversificationScore(
    concentration, clusters, factorExposures
  );

  const adjusted = adjustRecommendations(
    individualRecommendations,
    concentration,
    clusters,
    factorExposures,
    assetMetadata,
    portfolioWeights
  );

  return {
    correlationMatrix,
    clusters,
    concentration,
    factorExposures,
    diversificationScore,
    adjustedRecommendations: adjusted,
    rebalanceSuggestions: diversificationScore.improvementSuggestions,
    analyzedAt: new Date().toISOString(),
  };
}
