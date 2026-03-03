import type {
  PortfolioSnapshot,
  SimulatedTrade,
  RecommendationLogEntry,
  EquityCurvePoint,
  BacktestMetrics,
  BenchmarkComparison,
  BacktestConfig,
  PriceHistory,
} from "./types";
import { getPriceAtDate } from "./data-loader";

const RISK_FREE_ANNUAL = 0.1075;
const TRADING_DAYS_YEAR = 252;

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function correlation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    cov += da * db;
    va += da * da;
    vb += db * db;
  }
  const denom = Math.sqrt(va * vb);
  return denom > 0 ? cov / denom : 0;
}

function covariance(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let cov = 0;
  for (let i = 0; i < n; i++) {
    cov += (a[i] - ma) * (b[i] - mb);
  }
  return cov / (n - 1);
}

function calculateReturns(values: number[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < values.length; i++) {
    returns.push((values[i] - values[i - 1]) / values[i - 1]);
  }
  return returns;
}

function maxDrawdown(values: number[], dates: string[]): { pct: number; durationDays: number } {
  let peak = values[0];
  let maxDd = 0;
  let maxDdDuration = 0;
  let ddStartDate: string | null = null;

  for (let i = 0; i < values.length; i++) {
    if (values[i] > peak) {
      peak = values[i];
      ddStartDate = null;
    }
    const dd = ((values[i] - peak) / peak) * 100;
    if (dd < maxDd) {
      maxDd = dd;
      if (!ddStartDate) ddStartDate = dates[i];
      const startMs = new Date(ddStartDate).getTime();
      const currentMs = new Date(dates[i]).getTime();
      maxDdDuration = Math.round((currentMs - startMs) / (1000 * 60 * 60 * 24));
    }
  }
  return { pct: maxDd, durationDays: maxDdDuration };
}

function downsideDeviation(returns: number[]): number {
  const negative = returns.filter(r => r < 0);
  return negative.length > 0 ? stddev(negative) : 0;
}

function evaluateRecommendations(
  recLog: RecommendationLogEntry[],
  priceData: Record<string, PriceHistory>
): Record<string, number> {
  let total = 0, correct = 0;
  let manterTotal = 0, manterCorrect = 0;
  let retirarTotal = 0, retirarCorrect = 0;
  let rebalancearTotal = 0;
  const gains: number[] = [];
  const losses: number[] = [];

  for (const rec of recLog) {
    const history = priceData[rec.ticker];
    if (!history) continue;

    const priceAtRec = getPriceAtDate(history, rec.date);
    const futureDate = new Date(rec.date);
    futureDate.setDate(futureDate.getDate() + 30);
    const priceAfter = getPriceAtDate(history, futureDate.toISOString().split("T")[0]);

    if (priceAtRec === null || priceAfter === null) continue;

    const pctChange = ((priceAfter - priceAtRec) / priceAtRec) * 100;
    total++;

    if (rec.action === "MANTER") {
      manterTotal++;
      if (pctChange >= -2) {
        manterCorrect++;
        correct++;
        gains.push(pctChange);
      } else {
        losses.push(pctChange);
      }
    } else if (rec.action === "RETIRAR") {
      retirarTotal++;
      if (pctChange <= 2) {
        retirarCorrect++;
        correct++;
        gains.push(Math.abs(pctChange));
      } else {
        losses.push(-pctChange);
      }
    } else if (rec.action === "REBALANCEAR") {
      rebalancearTotal++;
      if (Math.abs(pctChange) > 3) {
        correct++;
        gains.push(Math.abs(pctChange));
      } else {
        losses.push(-Math.abs(pctChange));
      }
    }
  }

  const avgGain = mean(gains);
  const avgLoss = mean(losses.map(Math.abs));
  const totalGains = gains.reduce((s, v) => s + v, 0);
  const totalLosses = Math.abs(losses.reduce((s, v) => s + v, 0));
  const profitFactor = totalLosses > 0 ? totalGains / totalLosses : totalGains > 0 ? 99.99 : 0;

  return {
    totalRecommendations: total,
    correctRecommendations: correct,
    accuracyPct: total > 0 ? Math.round((correct / total) * 1000) / 10 : 0,
    avgGainOnCorrect: Math.round(avgGain * 100) / 100,
    avgLossOnIncorrect: Math.round(avgLoss * 100) / 100,
    profitFactor: Math.round(profitFactor * 100) / 100,
    totalManter: manterTotal,
    correctManter: manterCorrect,
    accuracyManterPct: manterTotal > 0 ? Math.round((manterCorrect / manterTotal) * 1000) / 10 : 0,
    totalRetirar: retirarTotal,
    correctRetirar: retirarCorrect,
    accuracyRetirarPct: retirarTotal > 0 ? Math.round((retirarCorrect / retirarTotal) * 1000) / 10 : 0,
    totalRebalancear: rebalancearTotal,
  };
}

function evaluateTrades(trades: SimulatedTrade[]): Record<string, number> {
  if (trades.length === 0) {
    return {
      totalTrades: 0, winningTrades: 0, losingTrades: 0,
      winRatePct: 0, avgHoldingPeriodDays: 0,
      bestTradePct: 0, worstTradePct: 0,
      totalTransactionCosts: 0, totalTaxesPaid: 0,
    };
  }

  const totalCosts = trades.reduce((s, t) => s + t.transactionCost, 0);
  const totalTaxes = trades.reduce((s, t) => s + t.taxAmount, 0);

  const tradeReturns = trades.map(t => {
    if (t.costBasis > 0) {
      return (t.pnl / t.costBasis) * 100;
    }
    return 0;
  });

  const winning = tradeReturns.filter(r => r > 0).length;
  const losing = tradeReturns.filter(r => r <= 0).length;

  return {
    totalTrades: trades.length,
    winningTrades: winning,
    losingTrades: losing,
    winRatePct: Math.round((winning / trades.length) * 1000) / 10,
    avgHoldingPeriodDays: 0,
    bestTradePct: Math.round(Math.max(...tradeReturns, 0) * 100) / 100,
    worstTradePct: Math.round(Math.min(...tradeReturns, 0) * 100) / 100,
    totalTransactionCosts: Math.round(totalCosts * 100) / 100,
    totalTaxesPaid: Math.round(totalTaxes * 100) / 100,
  };
}

function compareBenchmark(
  equityCurve: EquityCurvePoint[],
  bmTicker: string,
  strategyReturns: number[]
): BenchmarkComparison {
  const bmKey = `benchmark_${bmTicker}`;
  const bmValues = equityCurve
    .filter(p => p[bmKey] !== undefined)
    .map(p => p[bmKey] as number);
  const strategyValues = equityCurve.map(p => p.value);

  const names: Record<string, string> = {
    "^BVSP": "Ibovespa", "^GSPC": "S&P 500", "CDI": "CDI Acumulado", "IFIX": "IFIX",
  };

  if (bmValues.length < 2) {
    return {
      benchmarkName: names[bmTicker] || bmTicker, benchmarkTicker: bmTicker,
      benchmarkReturnPct: 0, alphaPct: 0, beta: 0, correlation: 0,
      informationRatio: 0, trackingError: 0,
      periodsOutperformed: 0, periodsUnderperformed: 0, outperformanceRatePct: 0,
    };
  }

  const bmReturns = calculateReturns(bmValues);
  const bmTotalReturn = ((bmValues[bmValues.length - 1] - bmValues[0]) / bmValues[0]) * 100;
  const strategyTotal = ((strategyValues[strategyValues.length - 1] - strategyValues[0]) / strategyValues[0]) * 100;
  const alpha = strategyTotal - bmTotalReturn;

  const minLen = Math.min(strategyReturns.length, bmReturns.length);
  const sr = strategyReturns.slice(0, minLen);
  const br = bmReturns.slice(0, minLen);

  const corr = minLen > 1 ? correlation(sr, br) : 0;
  const bmVar = stddev(br) ** 2;
  const beta = bmVar > 0 ? covariance(sr, br) / bmVar : 0;

  const excess = sr.map((s, i) => s - br[i]);
  const te = stddev(excess) * Math.sqrt(TRADING_DAYS_YEAR) * 100;
  const excessStd = stddev(excess);
  const ir = excessStd > 0 ? (mean(excess) / excessStd) * Math.sqrt(TRADING_DAYS_YEAR) : 0;

  const outperformed = excess.filter(e => e > 0).length;

  return {
    benchmarkName: names[bmTicker] || bmTicker,
    benchmarkTicker: bmTicker,
    benchmarkReturnPct: Math.round(bmTotalReturn * 100) / 100,
    alphaPct: Math.round(alpha * 100) / 100,
    beta: Math.round(beta * 1000) / 1000,
    correlation: Math.round(corr * 1000) / 1000,
    informationRatio: Math.round(ir * 1000) / 1000,
    trackingError: Math.round(te * 100) / 100,
    periodsOutperformed: outperformed,
    periodsUnderperformed: minLen - outperformed,
    outperformanceRatePct: minLen > 0 ? Math.round((outperformed / minLen) * 1000) / 10 : 0,
  };
}

export function calculateMetrics(
  snapshots: PortfolioSnapshot[],
  trades: SimulatedTrade[],
  recLog: RecommendationLogEntry[],
  equityCurve: EquityCurvePoint[],
  benchmarkData: Record<string, PriceHistory>,
  priceData: Record<string, PriceHistory>,
  config: BacktestConfig
): BacktestMetrics {
  if (snapshots.length < 2) {
    return emptyMetrics();
  }

  const values = snapshots.map(s => s.totalValue);
  const dates = snapshots.map(s => s.date);
  const returns = calculateReturns(values);
  const nYears = Math.max(
    (new Date(dates[dates.length - 1]).getTime() - new Date(dates[0]).getTime()) / (365.25 * 24 * 60 * 60 * 1000),
    0.01
  );

  const totalReturnPct = ((values[values.length - 1] - values[0]) / values[0]) * 100;
  const annualizedReturnPct = (Math.pow(values[values.length - 1] / values[0], 1 / nYears) - 1) * 100;
  const totalReturnBrl = values[values.length - 1] - values[0];

  const dd = maxDrawdown(values, dates);
  const vol = stddev(returns) * Math.sqrt(TRADING_DAYS_YEAR) * 100;
  const dsDev = downsideDeviation(returns) * Math.sqrt(TRADING_DAYS_YEAR) * 100;

  const riskFreePeriod = RISK_FREE_ANNUAL / TRADING_DAYS_YEAR;
  const excessReturns = returns.map(r => r - riskFreePeriod);
  const retStd = stddev(returns);
  const dsDevRaw = downsideDeviation(returns);

  const sharpe = retStd > 0 ? (mean(excessReturns) / retStd) * Math.sqrt(TRADING_DAYS_YEAR) : 0;
  const sortino = dsDevRaw > 0 ? (mean(excessReturns) / dsDevRaw) * Math.sqrt(TRADING_DAYS_YEAR) : 0;
  const calmar = dd.pct !== 0 ? annualizedReturnPct / Math.abs(dd.pct) : 0;

  const recMetrics = evaluateRecommendations(recLog, priceData);
  const tradeMetrics = evaluateTrades(trades);

  const benchmarkComparisons: Record<string, BenchmarkComparison> = {};
  for (const bmTicker of Object.keys(benchmarkData)) {
    benchmarkComparisons[bmTicker] = compareBenchmark(equityCurve, bmTicker, returns);
  }

  return {
    totalReturnPct: Math.round(totalReturnPct * 100) / 100,
    annualizedReturnPct: Math.round(annualizedReturnPct * 100) / 100,
    totalReturnBrl: Math.round(totalReturnBrl * 100) / 100,
    maxDrawdownPct: Math.round(dd.pct * 100) / 100,
    maxDrawdownDurationDays: dd.durationDays,
    volatilityAnnualized: Math.round(vol * 100) / 100,
    downsideDeviation: Math.round(dsDev * 100) / 100,
    sharpeRatio: Math.round(sharpe * 1000) / 1000,
    sortinoRatio: Math.round(sortino * 1000) / 1000,
    calmarRatio: Math.round(calmar * 1000) / 1000,
    ...recMetrics,
    ...tradeMetrics,
    benchmarkComparisons,
  } as BacktestMetrics;
}

function emptyMetrics(): BacktestMetrics {
  return {
    totalReturnPct: 0, annualizedReturnPct: 0, totalReturnBrl: 0,
    maxDrawdownPct: 0, maxDrawdownDurationDays: 0,
    volatilityAnnualized: 0, downsideDeviation: 0,
    sharpeRatio: 0, sortinoRatio: 0, calmarRatio: 0,
    totalRecommendations: 0, correctRecommendations: 0, accuracyPct: 0,
    avgGainOnCorrect: 0, avgLossOnIncorrect: 0, profitFactor: 0,
    totalManter: 0, correctManter: 0, accuracyManterPct: 0,
    totalRetirar: 0, correctRetirar: 0, accuracyRetirarPct: 0,
    totalRebalancear: 0,
    totalTrades: 0, winningTrades: 0, losingTrades: 0,
    winRatePct: 0, avgHoldingPeriodDays: 0,
    bestTradePct: 0, worstTradePct: 0,
    totalTransactionCosts: 0, totalTaxesPaid: 0,
    benchmarkComparisons: {},
  };
}
