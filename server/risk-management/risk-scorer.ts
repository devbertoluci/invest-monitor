import type { VaRResult, DrawdownAnalysis, RiskMetrics, MonteCarloResult, RiskScore } from "./types";
import { RiskGrade } from "./types";

export function calculateRiskScore(
  varResult: VaRResult,
  monteCarlo: MonteCarloResult,
  drawdown: DrawdownAnalysis,
  riskMetrics: RiskMetrics,
  diversificationScore: number,
): RiskScore {
  const volatilityScore = Math.min(100, riskMetrics.annualizedVolatilityPct * 3);
  const varScore = Math.min(100, Math.abs(varResult.parametricVar30dPct) * 5);
  const concentrationScore = 100 - diversificationScore;
  const drawdownScore = Math.min(100, Math.abs(drawdown.maxDrawdownPct) * 3);
  const stressScore = Math.min(100, monteCarlo.probabilityLoss20pct * 4);

  const components: Record<string, number> = {
    volatility: round1(volatilityScore),
    var: round1(varScore),
    concentration: round1(concentrationScore),
    drawdown: round1(drawdownScore),
    stress: round1(stressScore),
  };

  const overall =
    volatilityScore * 0.25 +
    varScore * 0.25 +
    concentrationScore * 0.15 +
    drawdownScore * 0.20 +
    stressScore * 0.15;

  const grade = scoreToGrade(overall);
  const warnings = generateWarnings(components, varResult, drawdown);
  const actions = generateActions(components, grade);

  let summary = `Risco da carteira classificado como ${grade} (score ${overall.toFixed(0)}/100). `;
  if (overall > 70) {
    summary += "A carteira apresenta risco elevado que pode nao ser adequado a todos os perfis.";
  } else if (overall > 40) {
    summary += "Nivel de risco moderado, compativel com perfis moderados a agressivos.";
  } else {
    summary += "Nivel de risco controlado, adequado para a maioria dos perfis.";
  }

  return {
    overallScore: round1(overall),
    grade,
    components,
    profileRiskLimit: 0,
    isWithinProfile: true,
    excessRisk: 0,
    summary,
    warnings,
    actionsRecommended: actions,
  };
}

function scoreToGrade(score: number): RiskGrade {
  if (score <= 15) return RiskGrade.VERY_LOW;
  if (score <= 30) return RiskGrade.LOW;
  if (score <= 50) return RiskGrade.MODERATE;
  if (score <= 70) return RiskGrade.HIGH;
  if (score <= 85) return RiskGrade.VERY_HIGH;
  return RiskGrade.EXTREME;
}

function generateWarnings(
  components: Record<string, number>,
  varResult: VaRResult,
  drawdown: DrawdownAnalysis,
): string[] {
  const warnings: string[] = [];
  if (components.volatility > 70) {
    warnings.push("Volatilidade anualizada muito alta. Oscilacoes diarias podem ser significativas.");
  }
  if (components.var > 60) {
    warnings.push(
      `VaR de 30 dias elevado: possibilidade de perda de R$ ${Math.abs(varResult.parametricVar30d).toLocaleString("pt-BR", { minimumFractionDigits: 0 })} com 95% de confianca.`
    );
  }
  if (drawdown.isInDrawdown && drawdown.currentDrawdownPct < -10) {
    warnings.push(
      `Carteira em drawdown de ${drawdown.currentDrawdownPct.toFixed(1)}% ha ${drawdown.currentDrawdownDays} dias.`
    );
  }
  if (components.concentration > 60) {
    warnings.push("Alta concentracao na carteira aumenta o risco de perdas correlacionadas.");
  }
  return warnings;
}

function generateActions(
  components: Record<string, number>,
  grade: RiskGrade,
): string[] {
  const actions: string[] = [];
  if (grade === RiskGrade.HIGH || grade === RiskGrade.VERY_HIGH || grade === RiskGrade.EXTREME) {
    if (components.concentration > 60) {
      actions.push("Diversifique a carteira — concentracao e o maior fator de risco.");
    }
    if (components.volatility > 60) {
      actions.push("Considere adicionar ativos de menor volatilidade (renda fixa, FIIs de recebiveis).");
    }
    actions.push("Revise se seu perfil de risco esta alinhado com a carteira atual.");
  }
  return actions;
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
