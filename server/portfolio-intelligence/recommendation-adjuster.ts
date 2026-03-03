import type {
  ConcentrationBreakdown,
  CorrelationCluster,
  FactorExposure,
  AssetMetadata,
  RecommendationAdjustment,
} from "./types";
import type { AggregatedScore } from "../recommendation-engine/types";

const CONCENTRATION_PENALTY_MAX = 12;
const CLUSTER_REDUNDANCY_PENALTY = 10;
const SINGLE_SECTOR_REPRESENTATIVE_BONUS = 6;

function scoreToRecommendation(score: number): string {
  if (score >= 65) return "MANTER";
  if (score <= 35) return "RETIRAR";
  return "REBALANCEAR";
}

export function adjustRecommendations(
  individualRecommendations: Record<string, AggregatedScore>,
  concentration: Record<string, ConcentrationBreakdown>,
  clusters: CorrelationCluster[],
  factorExposures: FactorExposure[],
  assetMetadata: Record<string, AssetMetadata>,
  portfolioWeights: Record<string, number>
): RecommendationAdjustment[] {
  const adjustments: RecommendationAdjustment[] = [];

  for (const [ticker, rec] of Object.entries(individualRecommendations)) {
    let delta = 0;
    const reasons: string[] = [];
    const meta = assetMetadata[ticker];
    const weight = portfolioWeights[ticker] || 0;

    if (weight >= 35) {
      const penalty = CONCENTRATION_PENALTY_MAX;
      delta -= penalty;
      reasons.push(
        `${ticker} representa ${weight.toFixed(0)}% da carteira — penalidade de ${penalty} pontos por concentração crítica.`
      );
    } else if (weight >= 20) {
      const penalty = CONCENTRATION_PENALTY_MAX * 0.5;
      delta -= penalty;
      reasons.push(
        `${ticker} representa ${weight.toFixed(0)}% da carteira — penalidade de ${penalty.toFixed(0)} pontos por concentração alta.`
      );
    }

    if (meta && concentration.sector) {
      const sectorName = meta.sector;
      const sectorWeight = concentration.sector.allocations[sectorName] || 0;
      if (sectorWeight >= 60) {
        const penalty = CONCENTRATION_PENALTY_MAX * 0.8;
        delta -= penalty;
        reasons.push(
          `Setor ${sectorName} concentra ${sectorWeight.toFixed(0)}% da carteira — penalidade de ${penalty.toFixed(0)} pontos.`
        );
      } else if (sectorWeight >= 40) {
        const penalty = CONCENTRATION_PENALTY_MAX * 0.4;
        delta -= penalty;
        reasons.push(
          `Setor ${sectorName} concentra ${sectorWeight.toFixed(0)}% da carteira — penalidade moderada de ${penalty.toFixed(0)} pontos.`
        );
      }
    }

    if (meta) {
      const sectorPeers = Object.entries(assetMetadata).filter(
        ([t, m]) => m.sector === meta.sector && t !== ticker
      );
      if (sectorPeers.length === 0) {
        delta += SINGLE_SECTOR_REPRESENTATIVE_BONUS;
        reasons.push(
          `${ticker} é o único ativo do setor ${meta.sector} — bônus de ${SINGLE_SECTOR_REPRESENTATIVE_BONUS} pontos por diversificação.`
        );
      }
    }

    for (const cluster of clusters) {
      if (cluster.tickers.includes(ticker) && cluster.tickers.length >= 3) {
        const clusterRecs: Array<{ ticker: string; score: number }> = [];
        for (const t of cluster.tickers) {
          if (individualRecommendations[t]) {
            clusterRecs.push({ ticker: t, score: individualRecommendations[t].finalScore });
          }
        }
        clusterRecs.sort((a, b) => a.score - b.score);
        const worstHalf = clusterRecs.slice(0, Math.floor(clusterRecs.length / 2)).map(r => r.ticker);
        if (worstHalf.includes(ticker) && cluster.combinedWeightPct >= 30) {
          delta -= CLUSTER_REDUNDANCY_PENALTY;
          reasons.push(
            `${ticker} faz parte de um cluster de ${cluster.tickers.length} ativos correlacionados ` +
            `(${cluster.combinedWeightPct.toFixed(0)}% da carteira). Está entre os piores do grupo — ` +
            `penalidade de ${CLUSTER_REDUNDANCY_PENALTY} pontos por redundância.`
          );
        }
      }
    }

    if (meta) {
      for (const exposure of factorExposures) {
        if (exposure.riskLevel === "critical") {
          const isExposed = meta.riskFactors.some(f => f === exposure.factor);
          if (isExposed) {
            const contributor = exposure.contributingAssets.find(c => c.ticker === ticker);
            if (contributor && contributor.weightPct >= 10) {
              const penalty = 5;
              delta -= penalty;
              reasons.push(
                `Carteira com exposição CRÍTICA a ${exposure.factor}. ` +
                `${ticker} contribui com ${contributor.weightPct.toFixed(0)}% dessa exposição — penalidade de ${penalty} pontos.`
              );
            }
          }
        }
      }
    }

    const adjustedScore = Math.max(0, Math.min(100, rec.finalScore + delta));
    const adjustedRecommendation = scoreToRecommendation(adjustedScore);

    adjustments.push({
      ticker,
      originalRecommendation: rec.recommendation,
      originalScore: Math.round(rec.finalScore * 10) / 10,
      adjustedRecommendation,
      adjustedScore: Math.round(adjustedScore * 10) / 10,
      adjustmentDelta: Math.round(delta * 10) / 10,
      adjustmentReasons: reasons.length > 0 ? reasons : ["Nenhum ajuste de portfólio aplicado."],
    });
  }

  return adjustments;
}
