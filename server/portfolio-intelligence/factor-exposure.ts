import { RiskFactor, type FactorExposure, type AssetMetadata } from "./types";
import { getAssetMetadata } from "./asset-registry";

const EXPOSURE_THRESHOLDS = { low: 15, medium: 30, high: 50, critical: 70 };

const HEDGE_SUGGESTIONS: Record<string, string> = {
  [RiskFactor.PETROLEO]: "Considere posição em empresas de energia renovável ou hedge via contratos futuros de petróleo.",
  [RiskFactor.MINERIO_FERRO]: "Diversifique para setores não-cíclicos (utilities, saúde) para reduzir exposição a commodities.",
  [RiskFactor.DOLAR]: "Ativos dolarizados na carteira podem servir de hedge natural. Considere ETFs de renda fixa americana.",
  [RiskFactor.SELIC]: "Carteira sensível a juros. Em ciclo de alta da Selic, prefira FIIs de recebíveis e pós-fixados.",
  [RiskFactor.JUROS_US]: "Exposição a juros americanos. Em ciclo de alta, prefira value stocks a growth stocks.",
  [RiskFactor.INFLACAO_BR]: "Considere ativos indexados ao IPCA (Tesouro IPCA+, FIIs de tijolo com contratos reajustáveis).",
  [RiskFactor.RISCO_PAIS]: "Alta exposição ao risco Brasil. Diversifique para ativos internacionais (ETFs globais, BDRs).",
  [RiskFactor.CRIPTO_SENTIMENTO]: "Mercado cripto é altamente volátil. Considere limitar a exposição total a 5-15% da carteira.",
  [RiskFactor.MERCADO_IMOBILIARIO]: "Concentração em imobiliário. Diversifique entre segmentos (logística, lajes, recebíveis).",
  [RiskFactor.INFLACAO_US]: "Considere TIPS ou commodities como hedge contra inflação americana.",
  [RiskFactor.CRESCIMENTO_PIB]: "Exposição ao ciclo econômico. Setores defensivos podem reduzir volatilidade.",
};

function getRiskLevel(score: number): string {
  if (score >= EXPOSURE_THRESHOLDS.critical) return "critical";
  if (score >= EXPOSURE_THRESHOLDS.high) return "high";
  if (score >= EXPOSURE_THRESHOLDS.medium) return "medium";
  return "low";
}

function riskFactorKey(factor: RiskFactor): string {
  return Object.entries(RiskFactor).find(([, v]) => v === factor)?.[0] || factor;
}

export function analyzeFactorExposure(
  assets: Array<{ ticker: string; currentValue: number; assetType?: string }>
): FactorExposure[] {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  if (totalValue === 0) return [];

  const factorContributions: Record<string, Array<{
    ticker: string;
    weightPct: number;
    sensitivity: number;
    weightedExposure: number;
  }>> = {};

  for (const a of assets) {
    const meta = getAssetMetadata(a.ticker, a.assetType);
    const weight = a.currentValue / totalValue;

    for (const factor of meta.riskFactors) {
      const key = riskFactorKey(factor);
      const sensitivity = meta.factorSensitivity[key] || 0.5;

      if (!factorContributions[factor]) factorContributions[factor] = [];
      factorContributions[factor].push({
        ticker: a.ticker,
        weightPct: Math.round(weight * 1000) / 10,
        sensitivity,
        weightedExposure: weight * Math.abs(sensitivity),
      });
    }
  }

  const exposures: FactorExposure[] = [];
  for (const [factorName, contributors] of Object.entries(factorContributions)) {
    const totalExposure = contributors.reduce((s, c) => s + c.weightedExposure, 0);
    const score = Math.round(totalExposure * 1000) / 10;
    const riskLevel = getRiskLevel(score);

    const key = Object.entries(RiskFactor).find(([, v]) => v === factorName)?.[0] || factorName;

    const hedge = (riskLevel === "high" || riskLevel === "critical")
      ? (HEDGE_SUGGESTIONS[factorName] || null)
      : null;

    exposures.push({
      factor: factorName,
      factorKey: key,
      exposureScore: score,
      contributingAssets: contributors.sort((a, b) => b.weightedExposure - a.weightedExposure),
      riskLevel,
      hedgeSuggestion: hedge,
    });
  }

  return exposures.sort((a, b) => b.exposureScore - a.exposureScore);
}
