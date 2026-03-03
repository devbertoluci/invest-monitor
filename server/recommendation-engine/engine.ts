import type { Asset, User } from "@shared/schema";
import type { AssetData, AggregatedScore, RiskProfile } from "./types";
import { getProfile } from "./profiles";
import { checkCircuitBreakers } from "./circuit-breakers";
import { computeAllPillarScores, generateReasons } from "./analyzers";
import { aggregateScores } from "./score-aggregator";

function buildAssetData(asset: Asset): AssetData {
  return {
    ticker: asset.ticker,
    assetType: asset.assetType as AssetData["assetType"],
    currentPrice: parseFloat(asset.currentPrice || "0"),
    averagePrice: parseFloat(asset.averagePrice || "0"),
    returnPct: parseFloat(asset.returnPct || "0"),
    quantity: parseFloat(asset.quantity || "0"),
    totalInvested: parseFloat(asset.totalInvested || "0"),
    currentValue: parseFloat(asset.currentValue || "0"),
  };
}

export function analyzeAsset(
  asset: Asset,
  userRiskProfile: string = "MODERADO"
): AggregatedScore {
  const data = buildAssetData(asset);
  const profile = getProfile(asset.assetType);
  const riskProfile = (userRiskProfile as RiskProfile) || "MODERADO";

  const cbResult = checkCircuitBreakers(data, profile.circuitBreakers);
  if (cbResult && cbResult.triggered) {
    return {
      finalScore: cbResult.forcedRecommendation === "RETIRAR" ? 0 : 50,
      pillarScores: {},
      recommendation: cbResult.forcedRecommendation,
      confidence: 95,
      reasons: [cbResult.reason],
      risks: [],
      circuitBreakerTriggered: cbResult.ruleId,
    };
  }

  const pillarScores = computeAllPillarScores(profile, data);
  const aggregated = aggregateScores(pillarScores, profile, riskProfile);
  const { reasons, risks } = generateReasons(aggregated, data);

  return {
    ...aggregated,
    reasons,
    risks,
  };
}
