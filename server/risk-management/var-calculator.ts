import type { VaRResult, VaRBreakdown } from "./types";

function normalPPF(p: number): number {
  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.383577518672690e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239e0;
  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;
  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838e0;
  const c4 = -2.549732539343734e0;
  const c5 = 4.374664141464968e0;
  const c6 = 2.938163982698783e0;
  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996e0;
  const d4 = 3.754408661907416e0;
  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  let q: number, r: number;

  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
           ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q /
           (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
            ((((d1 * q + d2) * q + d3) * q + d4) * q + 1);
  }
}

function mean(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr: number[]): number {
  const m = mean(arr);
  const variance = arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

export function calculateVaR(
  portfolioValue: number,
  returnsMatrix: Record<string, number[]>,
  weights: Record<string, number>,
  confidence: number = 0.95,
  periodDays: number = 252,
): VaRResult {
  const tickers = Object.keys(returnsMatrix);
  const w = tickers.map(t => weights[t] || 0);
  const R = tickers.map(t => returnsMatrix[t]);

  const minLen = Math.min(...R.map(r => r.length));
  const trimmedR = R.map(r => r.slice(0, minLen));

  const portfolioReturns: number[] = [];
  for (let i = 0; i < minLen; i++) {
    let ret = 0;
    for (let j = 0; j < tickers.length; j++) {
      ret += w[j] * trimmedR[j][i];
    }
    portfolioReturns.push(ret);
  }

  const mu = mean(portfolioReturns);
  const sigma = stddev(portfolioReturns);
  const zScore = normalPPF(1 - confidence);

  const paramVar1dPct = -(mu + zScore * sigma);
  const paramVar1d = portfolioValue * paramVar1dPct;
  const paramVar30dPct = paramVar1dPct * Math.sqrt(30);
  const paramVar30d = portfolioValue * paramVar30dPct;

  const sorted = [...portfolioReturns].sort((a, b) => a - b);
  const idx = Math.floor((1 - confidence) * sorted.length);

  const histVar1dPct = -sorted[idx];
  const histVar1d = portfolioValue * histVar1dPct;
  const histVar30dPct = histVar1dPct * Math.sqrt(30);
  const histVar30d = portfolioValue * histVar30dPct;

  const tail = sorted.slice(0, idx + 1);
  const cvar1dPct = tail.length > 0 ? -mean(tail) : histVar1dPct;
  const cvar1d = portfolioValue * cvar1dPct;
  const cvar30dPct = cvar1dPct * Math.sqrt(30);
  const cvar30d = portfolioValue * cvar30dPct;

  const interpretation =
    `Com ${(confidence * 100).toFixed(0)}% de confianca, sua carteira de ` +
    `R$ ${portfolioValue.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} nao deve perder mais que ` +
    `R$ ${Math.abs(paramVar30d).toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${(paramVar30dPct * 100).toFixed(1)}%) ` +
    `em um periodo de 30 dias. ` +
    `No pior cenario dentro dessa faixa, a perda media seria de ` +
    `R$ ${Math.abs(cvar30d).toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${(cvar30dPct * 100).toFixed(1)}%).`;

  return {
    parametricVar1d: round2(paramVar1d),
    parametricVar1dPct: round2(paramVar1dPct * 100),
    parametricVar30d: round2(paramVar30d),
    parametricVar30dPct: round2(paramVar30dPct * 100),
    historicalVar1d: round2(histVar1d),
    historicalVar1dPct: round2(histVar1dPct * 100),
    historicalVar30d: round2(histVar30d),
    historicalVar30dPct: round2(histVar30dPct * 100),
    cvar1d: round2(cvar1d),
    cvar1dPct: round2(cvar1dPct * 100),
    cvar30d: round2(cvar30d),
    cvar30dPct: round2(cvar30dPct * 100),
    confidenceLevel: confidence,
    portfolioValue,
    calculationPeriodDays: periodDays,
    interpretation,
  };
}

export function decomposeVaR(
  portfolioValue: number,
  returnsMatrix: Record<string, number[]>,
  weights: Record<string, number>,
  assetNames: Record<string, string>,
  confidence: number = 0.95,
): VaRBreakdown[] {
  const tickers = Object.keys(returnsMatrix);
  const n = tickers.length;
  const w = tickers.map(t => weights[t] || 0);
  const R = tickers.map(t => returnsMatrix[t]);
  const minLen = Math.min(...R.map(r => r.length));
  const trimmedR = R.map(r => r.slice(0, minLen));

  const covMatrix = computeCovMatrix(trimmedR, minLen);
  const z = Math.abs(normalPPF(1 - confidence));

  const portfolioVariance = dotProduct(w, matVecMul(covMatrix, w));
  const portfolioSigma = Math.sqrt(Math.max(portfolioVariance, 1e-12));

  const individualVars: number[] = [];
  for (let i = 0; i < n; i++) {
    individualVars.push(stddev(trimmedR[i]) * z);
  }

  const covW = matVecMul(covMatrix, w);
  const marginalVars = covW.map(v => (v / portfolioSigma) * z);
  const componentVars = w.map((wi, i) => wi * marginalVars[i]);

  const totalComponentVar = componentVars.reduce((s, v) => s + v, 0);

  const breakdown: VaRBreakdown[] = [];
  for (let i = 0; i < n; i++) {
    const riskContribution = totalComponentVar > 0
      ? (componentVars[i] / totalComponentVar) * 100
      : 0;
    const undiversified = w[i] * individualVars[i];
    const benefit = undiversified - componentVars[i];

    breakdown.push({
      ticker: tickers[i],
      assetName: assetNames[tickers[i]] || tickers[i],
      weightPct: round1(w[i] * 100),
      individualVarPct: round2(individualVars[i] * 100),
      marginalVarPct: round2(marginalVars[i] * 100),
      componentVarPct: round2(componentVars[i] * 100),
      riskContributionPct: round1(riskContribution),
      diversificationBenefit: round2(benefit * 100),
    });
  }

  return breakdown.sort((a, b) => b.riskContributionPct - a.riskContributionPct);
}

function computeCovMatrix(R: number[][], minLen: number): number[][] {
  const n = R.length;
  const means = R.map(r => mean(r.slice(0, minLen)));
  const cov: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < minLen; k++) {
        sum += (R[i][k] - means[i]) * (R[j][k] - means[j]);
      }
      cov[i][j] = sum / minLen;
      cov[j][i] = cov[i][j];
    }
  }
  return cov;
}

function dotProduct(a: number[], b: number[]): number {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

function matVecMul(mat: number[][], vec: number[]): number[] {
  return mat.map(row => dotProduct(row, vec));
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
function round2(v: number): number { return Math.round(v * 100) / 100; }
