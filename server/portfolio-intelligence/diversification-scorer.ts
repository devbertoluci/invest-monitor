import type { ConcentrationBreakdown, CorrelationCluster, FactorExposure, DiversificationScore } from "./types";

function hhiToScore(hhi: number): number {
  return Math.max(0, Math.min(100, 100 - (hhi / 100)));
}

function scoreToGrade(score: number): string {
  if (score >= 80) return "A";
  if (score >= 65) return "B";
  if (score >= 50) return "C";
  if (score >= 35) return "D";
  return "F";
}

function generateSummary(
  score: number,
  concentration: Record<string, ConcentrationBreakdown>,
  clusters: CorrelationCluster[],
): string {
  if (score >= 80) {
    return "Carteira bem diversificada com exposição equilibrada entre setores, geografias e fatores de risco.";
  }
  if (score >= 65) {
    return "Carteira moderadamente diversificada. Existem oportunidades de melhoria em concentração setorial ou geográfica.";
  }
  if (score >= 50) {
    const warnings: string[] = [];
    for (const breakdown of Object.values(concentration)) {
      if (breakdown.warnings.length > 0) warnings.push(breakdown.warnings[0]);
    }
    return `Carteira com diversificação abaixo do ideal. ${warnings[0] || ""}`.trim();
  }
  let clusterDesc = "";
  if (clusters.length > 0) {
    clusterDesc = ` ${clusters[0].riskDescription}`;
  }
  return `Carteira POUCO diversificada com riscos de concentração significativos.${clusterDesc}`;
}

function generateSuggestions(
  concentration: Record<string, ConcentrationBreakdown>,
  clusters: CorrelationCluster[],
  factorExposures: FactorExposure[]
): string[] {
  const suggestions: string[] = [];

  const sector = concentration.sector;
  if (sector) {
    const sorted = Object.entries(sector.allocations).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0 && sorted[0][1] >= 40) {
      suggestions.push(
        `Reduza exposição ao setor ${sorted[0][0]} (atualmente ${sorted[0][1].toFixed(0)}%). ` +
        `Considere diversificar para setores defensivos como Saúde ou Utilities.`
      );
    }
  }

  const geo = concentration.geography;
  if (geo) {
    const sorted = Object.entries(geo.allocations).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0 && sorted[0][1] >= 80) {
      suggestions.push(
        `Carteira ${sorted[0][1].toFixed(0)}% concentrada em ${sorted[0][0]}. ` +
        `Considere ETFs internacionais (IVVB11, NASD11) para diversificação geográfica.`
      );
    }
  }

  for (const cluster of clusters.slice(0, 2)) {
    if (cluster.combinedWeightPct >= 30) {
      const worst = cluster.tickers[cluster.tickers.length - 1];
      suggestions.push(
        `Cluster de ativos correlacionados (${cluster.tickers.slice(0, 3).join(", ")}) ` +
        `soma ${cluster.combinedWeightPct.toFixed(0)}% da carteira. ` +
        `Considere reduzir posição em ${worst} para diminuir a correlação.`
      );
    }
  }

  for (const exposure of factorExposures) {
    if (exposure.hedgeSuggestion && (exposure.riskLevel === "high" || exposure.riskLevel === "critical")) {
      suggestions.push(exposure.hedgeSuggestion);
    }
  }

  return suggestions.slice(0, 5);
}

export function calculateDiversificationScore(
  concentration: Record<string, ConcentrationBreakdown>,
  clusters: CorrelationCluster[],
  factorExposures: FactorExposure[]
): DiversificationScore {
  const defaultBreakdown: ConcentrationBreakdown = {
    dimension: "", allocations: {}, hhiIndex: 10000, top1Pct: 100, top3Pct: 100, warnings: [],
  };

  const sectorHhi = (concentration.sector || defaultBreakdown).hhiIndex;
  const geoHhi = (concentration.geography || defaultBreakdown).hhiIndex;
  const classHhi = (concentration.asset_class || defaultBreakdown).hhiIndex;

  const sectorScore = hhiToScore(sectorHhi);
  const geoScore = hhiToScore(geoHhi);
  const classScore = hhiToScore(classHhi);

  const corrPenalty = clusters.reduce(
    (s, c) => s + Math.min(c.combinedWeightPct * c.avgIntraCorrelation * 0.5, 30),
    0
  );
  const correlationScore = Math.max(0, 100 - corrPenalty);

  const factorPenalty = factorExposures.reduce((s, e) => {
    if (e.riskLevel === "critical") return s + 15;
    if (e.riskLevel === "high") return s + 8;
    if (e.riskLevel === "medium") return s + 3;
    return s;
  }, 0);
  const factorScore = Math.max(0, 100 - factorPenalty);

  const overall =
    sectorScore * 0.25 +
    geoScore * 0.15 +
    classScore * 0.20 +
    correlationScore * 0.25 +
    factorScore * 0.15;

  const grade = scoreToGrade(overall);
  const summary = generateSummary(overall, concentration, clusters);
  const suggestions = generateSuggestions(concentration, clusters, factorExposures);

  return {
    overallScore: Math.round(overall * 10) / 10,
    sectorScore: Math.round(sectorScore * 10) / 10,
    geographyScore: Math.round(geoScore * 10) / 10,
    assetClassScore: Math.round(classScore * 10) / 10,
    correlationScore: Math.round(correlationScore * 10) / 10,
    factorScore: Math.round(factorScore * 10) / 10,
    grade,
    summary,
    improvementSuggestions: suggestions,
  };
}
