import type { VaRResult, DrawdownAnalysis, RiskMetrics, RiskScore, ProfileMatch } from "./types";

const PROFILE_LIMITS: Record<string, {
  maxVolatilityAnnual: number;
  maxVar30dPct: number;
  maxDrawdown: number;
  maxSingleAssetPct: number;
  maxRiskScore: number;
}> = {
  CONSERVADOR: {
    maxVolatilityAnnual: 12,
    maxVar30dPct: 5,
    maxDrawdown: 10,
    maxSingleAssetPct: 20,
    maxRiskScore: 35,
  },
  MODERADO: {
    maxVolatilityAnnual: 22,
    maxVar30dPct: 12,
    maxDrawdown: 20,
    maxSingleAssetPct: 30,
    maxRiskScore: 60,
  },
  AGRESSIVO: {
    maxVolatilityAnnual: 40,
    maxVar30dPct: 25,
    maxDrawdown: 35,
    maxSingleAssetPct: 40,
    maxRiskScore: 85,
  },
};

export function matchProfile(
  userRiskProfile: string,
  riskScore: RiskScore,
  riskMetrics: RiskMetrics,
  varResult: VaRResult,
  drawdown: DrawdownAnalysis,
  maxSingleAssetPct: number,
): ProfileMatch {
  const limits = PROFILE_LIMITS[userRiskProfile] || PROFILE_LIMITS["MODERADO"];

  const violations: string[] = [];
  const actualVol = riskMetrics.annualizedVolatilityPct;
  const actualVar = Math.abs(varResult.parametricVar30dPct);
  const actualDd = Math.abs(drawdown.maxDrawdownPct);

  if (actualVol > limits.maxVolatilityAnnual) {
    violations.push(
      `Volatilidade de ${actualVol.toFixed(0)}% excede o limite de ${limits.maxVolatilityAnnual}% para perfil ${userRiskProfile}.`
    );
  }
  if (actualVar > limits.maxVar30dPct) {
    violations.push(
      `VaR de 30 dias de ${actualVar.toFixed(1)}% excede o limite de ${limits.maxVar30dPct}% para perfil ${userRiskProfile}.`
    );
  }
  if (actualDd > limits.maxDrawdown) {
    violations.push(
      `Drawdown maximo de ${actualDd.toFixed(1)}% excede o limite de ${limits.maxDrawdown}% para perfil ${userRiskProfile}.`
    );
  }
  if (maxSingleAssetPct > limits.maxSingleAssetPct) {
    violations.push(
      `Ativo individual com ${maxSingleAssetPct.toFixed(0)}% da carteira excede o limite de ${limits.maxSingleAssetPct}%.`
    );
  }

  const isAdequate = violations.length === 0;
  const adequacy = Math.max(0, 100 - violations.length * 25);

  const suggestions: string[] = [];
  if (!isAdequate) {
    suggestions.push(
      `Sua carteira apresenta risco acima do recomendado para o perfil ${userRiskProfile}.`
    );
    if (actualVol > limits.maxVolatilityAnnual) {
      suggestions.push("Reduza exposicao a ativos volateis (cripto, small caps) e aumente renda fixa.");
    }
    if (actualDd > limits.maxDrawdown) {
      suggestions.push("Configure stop losses mais apertados para limitar drawdowns futuros.");
    }
  }

  riskScore.profileRiskLimit = limits.maxRiskScore;
  riskScore.isWithinProfile = riskScore.overallScore <= limits.maxRiskScore;
  riskScore.excessRisk = Math.max(0, riskScore.overallScore - limits.maxRiskScore);

  return {
    userRiskProfile,
    portfolioRiskGrade: riskScore.grade,
    isAdequate,
    adequacyScore: adequacy,
    maxVolatilityAnnual: limits.maxVolatilityAnnual,
    actualVolatilityAnnual: round1(actualVol),
    maxVar30dPct: limits.maxVar30dPct,
    actualVar30dPct: round1(actualVar),
    maxDrawdownAcceptable: limits.maxDrawdown,
    actualMaxDrawdown: round1(actualDd),
    maxSingleAssetPct: limits.maxSingleAssetPct,
    actualMaxSingleAsset: round1(maxSingleAssetPct),
    violations,
    suggestions,
  };
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
