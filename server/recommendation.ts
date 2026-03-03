import type { Asset, AssetRecommendation } from "@shared/schema";
import { analyzeAsset } from "./recommendation-engine";

export function generateRecommendation(
  asset: Asset,
  userRiskProfile: string = "MODERADO"
): AssetRecommendation {
  const result = analyzeAsset(asset, userRiskProfile);

  const currentPrice = parseFloat(asset.currentPrice || "0");
  const averagePrice = parseFloat(asset.averagePrice || "0");

  const technicalScore = Math.round(result.pillarScores?.technical?.score ?? 50);
  const fundamentalScore = Math.round(result.pillarScores?.fundamental?.score ?? 50);
  const sentimentScore = Math.round(result.pillarScores?.sentiment?.score ?? 50);
  const macroScore = Math.round(result.pillarScores?.macro?.score ?? 50);
  const onchainScore = result.pillarScores?.onchain
    ? Math.round(result.pillarScores.onchain.score)
    : undefined;

  const pillarDetails: Record<string, { name: string; score: number; weight: number; weightedScore: number }> = {};
  for (const [key, pillar] of Object.entries(result.pillarScores)) {
    pillarDetails[key] = {
      name: pillar.name,
      score: Math.round(pillar.score),
      weight: pillar.weight,
      weightedScore: Math.round(pillar.weightedScore * 10) / 10,
    };
  }

  const stopLossMultiplier = asset.assetType === "CRIPTO" ? 0.75 : 0.85;
  const takeProfitMultiplier = asset.assetType === "CRIPTO" ? 2.0 : 1.5;

  const stopLossPrice = averagePrice * stopLossMultiplier;
  const takeProfitPrice = averagePrice * takeProfitMultiplier;

  return {
    asset: {
      ticker: asset.ticker,
      name: asset.ticker,
      type: asset.assetType,
      currentPrice,
      averagePrice,
      returnPct: parseFloat(asset.returnPct || "0"),
      quantity: parseFloat(asset.quantity || "0"),
    },
    recommendation: {
      action: result.recommendation,
      confidence: Math.round(result.confidence),
      score: Math.round(result.finalScore * 10) / 10,
      reasons: result.reasons,
      risks: result.risks,
      technicalScore,
      fundamentalScore,
      sentimentScore,
      macroScore,
      onchainScore,
      circuitBreakerTriggered: result.circuitBreakerTriggered,
      pillarDetails,
    },
    stopLoss: {
      suggestedPrice: Math.round(stopLossPrice * 100) / 100,
      distancePct: currentPrice > 0
        ? Math.round(((stopLossPrice - currentPrice) / currentPrice) * 10000) / 100
        : 0,
    },
    takeProfit: {
      suggestedPrice: Math.round(takeProfitPrice * 100) / 100,
      distancePct: currentPrice > 0
        ? Math.round(((takeProfitPrice - currentPrice) / currentPrice) * 10000) / 100
        : 0,
    },
    analyzedAt: new Date().toISOString(),
  };
}
