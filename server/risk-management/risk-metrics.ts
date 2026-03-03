import type { RiskMetrics } from "./types";

const RISK_FREE_ANNUAL = 0.1075;
const RISK_FREE_DAILY = RISK_FREE_ANNUAL / 252;

function mean(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function downsideStddev(arr: number[], target: number = 0): number {
  const downside = arr.filter(r => r < target).map(r => (r - target) ** 2);
  if (downside.length === 0) return 0;
  return Math.sqrt(downside.reduce((s, v) => s + v, 0) / arr.length);
}

export function calculateRiskMetrics(
  portfolioReturns: number[],
  benchmarkIbovReturns: number[],
  benchmarkSp500Returns: number[],
  startDate: string,
  endDate: string,
): RiskMetrics {
  if (portfolioReturns.length === 0) return emptyMetrics(startDate, endDate);

  const n = portfolioReturns.length;
  const dailyMean = mean(portfolioReturns);
  const dailyVol = stddev(portfolioReturns);
  const annualizedReturn = dailyMean * 252;
  const annualizedVol = dailyVol * Math.sqrt(252);
  const downsideVol = downsideStddev(portfolioReturns) * Math.sqrt(252);

  const cumulativeReturn = portfolioReturns.reduce((acc, r) => acc * (1 + r), 1) - 1;

  const excessReturns = portfolioReturns.map(r => r - RISK_FREE_DAILY);
  const sharpe = dailyVol > 0
    ? (mean(excessReturns) / dailyVol) * Math.sqrt(252) : 0;

  const dsVol = downsideStddev(portfolioReturns, RISK_FREE_DAILY);
  const sortino = dsVol > 0
    ? (mean(excessReturns) / dsVol) * Math.sqrt(252) : 0;

  let maxDd = 0;
  let peak = 1;
  let val = 1;
  const ddValues: number[] = [];
  for (const r of portfolioReturns) {
    val *= (1 + r);
    if (val > peak) peak = val;
    const dd = (val - peak) / peak;
    ddValues.push(dd);
    if (dd < maxDd) maxDd = dd;
  }

  const calmar = maxDd !== 0 ? annualizedReturn / Math.abs(maxDd) : 0;

  const minLen1 = Math.min(n, benchmarkIbovReturns.length);
  const { beta: betaIbov, alpha: alphaIbov } = computeBetaAlpha(
    portfolioReturns.slice(0, minLen1),
    benchmarkIbovReturns.slice(0, minLen1)
  );

  const minLen2 = Math.min(n, benchmarkSp500Returns.length);
  const { beta: betaSp500 } = computeBetaAlpha(
    portfolioReturns.slice(0, minLen2),
    benchmarkSp500Returns.slice(0, minLen2)
  );

  const treynor = betaIbov !== 0
    ? (annualizedReturn - RISK_FREE_ANNUAL) / betaIbov : 0;

  const trackingReturns = portfolioReturns.slice(0, minLen1).map(
    (r, i) => r - benchmarkIbovReturns[i]
  );
  const trackingError = stddev(trackingReturns) * Math.sqrt(252);
  const informationRatio = trackingError > 0
    ? mean(trackingReturns) * 252 / trackingError : 0;

  const skew = computeSkewness(portfolioReturns);
  const kurt = computeKurtosis(portfolioReturns);

  const maxDailyLoss = Math.min(...portfolioReturns);
  const maxDailyGain = Math.max(...portfolioReturns);

  const squaredDd = ddValues.map(d => d * d);
  const ulcerIndex = Math.sqrt(mean(squaredDd)) * 100;
  const painIndex = mean(ddValues.map(d => Math.abs(d))) * 100;

  const years = n / 252;
  let periodLabel = "1A";
  if (years >= 3) periodLabel = "3A";
  else if (years >= 2) periodLabel = "2A";

  return {
    annualizedReturnPct: round2(annualizedReturn * 100),
    cumulativeReturnPct: round2(cumulativeReturn * 100),
    dailyVolatilityPct: round2(dailyVol * 100),
    annualizedVolatilityPct: round2(annualizedVol * 100),
    downsideVolatilityPct: round2(downsideVol * 100),
    sharpeRatio: round2(sharpe),
    sortinoRatio: round2(sortino),
    calmarRatio: round2(calmar),
    treynorRatio: round2(treynor),
    informationRatio: round2(informationRatio),
    betaIbov: round2(betaIbov),
    betaSp500: round2(betaSp500),
    alphaAnnualized: round2(alphaIbov * 252 * 100),
    skewness: round2(skew),
    kurtosis: round2(kurt),
    maxDailyLossPct: round2(maxDailyLoss * 100),
    maxDailyGainPct: round2(maxDailyGain * 100),
    ulcerIndex: round2(ulcerIndex),
    painIndex: round2(painIndex),
    calculationPeriod: periodLabel,
    calculationStart: startDate,
    calculationEnd: endDate,
  };
}

function computeBetaAlpha(
  portfolioReturns: number[],
  benchmarkReturns: number[]
): { beta: number; alpha: number } {
  if (portfolioReturns.length === 0 || benchmarkReturns.length === 0) {
    return { beta: 1, alpha: 0 };
  }
  const meanP = mean(portfolioReturns);
  const meanB = mean(benchmarkReturns);
  let cov = 0, varB = 0;
  for (let i = 0; i < portfolioReturns.length; i++) {
    const dp = portfolioReturns[i] - meanP;
    const db = benchmarkReturns[i] - meanB;
    cov += dp * db;
    varB += db * db;
  }
  const beta = varB > 0 ? cov / varB : 1;
  const alpha = meanP - beta * meanB;
  return { beta, alpha };
}

function computeSkewness(arr: number[]): number {
  const m = mean(arr);
  const s = stddev(arr);
  if (s === 0) return 0;
  const n = arr.length;
  const sum = arr.reduce((acc, v) => acc + ((v - m) / s) ** 3, 0);
  return sum / n;
}

function computeKurtosis(arr: number[]): number {
  const m = mean(arr);
  const s = stddev(arr);
  if (s === 0) return 0;
  const n = arr.length;
  const sum = arr.reduce((acc, v) => acc + ((v - m) / s) ** 4, 0);
  return sum / n - 3;
}

function emptyMetrics(startDate: string, endDate: string): RiskMetrics {
  return {
    annualizedReturnPct: 0, cumulativeReturnPct: 0,
    dailyVolatilityPct: 0, annualizedVolatilityPct: 0, downsideVolatilityPct: 0,
    sharpeRatio: 0, sortinoRatio: 0, calmarRatio: 0, treynorRatio: 0, informationRatio: 0,
    betaIbov: 1, betaSp500: 1, alphaAnnualized: 0,
    skewness: 0, kurtosis: 0, maxDailyLossPct: 0, maxDailyGainPct: 0,
    ulcerIndex: 0, painIndex: 0,
    calculationPeriod: "1A", calculationStart: startDate, calculationEnd: endDate,
  };
}

function round2(v: number): number { return Math.round(v * 100) / 100; }
