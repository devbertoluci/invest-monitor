import type {
  AssetProfile,
  RiskProfile,
  RecommendationAction,
  PillarScore,
  AggregatedScore,
} from "./types";

function decide(score: number): { recommendation: RecommendationAction; confidence: number } {
  if (score >= 65) {
    return {
      recommendation: "MANTER",
      confidence: Math.min(50 + (score - 65) * 1.43, 99),
    };
  } else if (score <= 35) {
    return {
      recommendation: "RETIRAR",
      confidence: Math.min(50 + (35 - score) * 1.43, 99),
    };
  } else {
    const distanceFromCenter = Math.abs(score - 50);
    return {
      recommendation: "REBALANCEAR",
      confidence: 30 + distanceFromCenter * 1.3,
    };
  }
}

export function aggregateScores(
  pillarRawScores: Record<string, PillarScore>,
  profile: AssetProfile,
  userRisk: RiskProfile
): AggregatedScore {
  const riskWeights = profile.riskAdjustments[userRisk];
  const weights = riskWeights || Object.fromEntries(
    Object.entries(profile.pillars).map(([k, p]) => [k, p.baseWeight])
  );

  const totalWeight = Object.values(weights).reduce((s, w) => s + w, 0);
  const normalizedWeights: Record<string, number> = {};
  for (const [k, v] of Object.entries(weights)) {
    normalizedWeights[k] = v / totalWeight;
  }

  let finalScore = 0;
  const updatedPillars: Record<string, PillarScore> = {};

  for (const [pillarName, pillarScore] of Object.entries(pillarRawScores)) {
    const weight = normalizedWeights[pillarName] || 0;
    const weighted = pillarScore.score * weight;
    finalScore += weighted;

    updatedPillars[pillarName] = {
      ...pillarScore,
      weight: Math.round(weight * 10000) / 10000,
      weightedScore: Math.round(weighted * 100) / 100,
    };
  }

  const { recommendation, confidence } = decide(finalScore);

  return {
    finalScore: Math.round(finalScore * 100) / 100,
    pillarScores: updatedPillars,
    recommendation,
    confidence: Math.round(confidence * 100) / 100,
    reasons: [],
    risks: [],
    circuitBreakerTriggered: null,
  };
}
