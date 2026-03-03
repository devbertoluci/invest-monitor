import type {
  BacktestConfig,
  BacktestResult,
  EquityCurvePoint,
  DrawdownPoint,
  RecommendationLogEntry,
  PortfolioSnapshot,
  SimulatedTrade,
  PriceHistory,
} from "./types";
import type { Asset } from "@shared/schema";
import {
  generatePriceHistory,
  generateBenchmarkHistory,
  getPriceAtDate,
} from "./data-loader";
import {
  initializePortfolio,
  executeRecommendations,
  takeSnapshot,
} from "./trade-simulator";
import { calculateMetrics } from "./metrics-calculator";
import { analyzeAsset } from "../recommendation-engine";

function toNextBusinessDay(d: Date): Date {
  const day = d.getDay();
  if (day === 0) d.setDate(d.getDate() + 1);
  else if (day === 6) d.setDate(d.getDate() + 2);
  return d;
}

function generateAnalysisDates(
  startDate: string,
  endDate: string,
  frequency: string
): string[] {
  const dates: string[] = [];
  const end = new Date(endDate);

  const deltaMap: Record<string, number> = {
    daily: 1,
    weekly: 7,
    biweekly: 14,
    monthly: 30,
  };
  const delta = deltaMap[frequency] || 7;

  const current = new Date(startDate);
  current.setDate(current.getDate() + delta);
  toNextBusinessDay(current);

  while (current <= end) {
    dates.push(current.toISOString().split("T")[0]);
    current.setDate(current.getDate() + delta);
    toNextBusinessDay(current);
  }
  return dates;
}

function buildMockAsset(
  ticker: string,
  assetType: string,
  quantity: number,
  avgPrice: number,
  currentPrice: number
): Asset {
  const totalInvested = quantity * avgPrice;
  const currentValue = quantity * currentPrice;
  const returnPct = avgPrice > 0 ? ((currentPrice - avgPrice) / avgPrice) * 100 : 0;

  return {
    id: `mock-${ticker}`,
    portfolioId: "mock",
    ticker,
    assetType: assetType as any,
    quantity: quantity.toString(),
    averagePrice: avgPrice.toFixed(2),
    currentPrice: currentPrice.toFixed(2),
    totalInvested: totalInvested.toFixed(2),
    currentValue: currentValue.toFixed(2),
    returnPct: returnPct.toFixed(2),
    lastRecommendation: null,
    recommendationConfidence: "0",
    recommendationReasons: [],
    lastUpdatedAt: new Date(),
  };
}

export async function runBacktest(
  config: BacktestConfig,
  assets: Array<{ ticker: string; assetType: string; quantity: number; averagePrice: number }>,
  userRiskProfile: string
): Promise<BacktestResult> {
  const startedAt = new Date();

  const priceData: Record<string, PriceHistory> = {};
  for (const asset of assets) {
    priceData[asset.ticker] = generatePriceHistory(
      asset.ticker,
      config.startDate,
      config.endDate,
      asset.averagePrice
    );
  }

  const benchmarkData: Record<string, PriceHistory> = {};
  for (const bm of config.benchmarkTickers) {
    benchmarkData[bm] = generateBenchmarkHistory(bm, config.startDate, config.endDate);
  }

  const analysisDates = generateAnalysisDates(
    config.startDate,
    config.endDate,
    config.analysisFrequency
  );
  const portfolioAssets = assets.map(a => ({
    ticker: a.ticker,
    quantity: a.quantity,
    avgPrice: a.averagePrice,
    assetType: a.assetType,
  }));

  const state = initializePortfolio(
    portfolioAssets,
    config.initialCapital,
    config.startDate,
    priceData
  );

  const snapshots: PortfolioSnapshot[] = [];
  const allTrades: SimulatedTrade[] = [];
  const recommendationLog: RecommendationLogEntry[] = [];
  const equityCurve: EquityCurvePoint[] = [];
  const drawdownCurve: DrawdownPoint[] = [];
  let peakValue = config.initialCapital;

  for (const analysisDate of analysisDates) {
    const currentPrices: Record<string, number> = {};
    for (const [ticker, history] of Object.entries(priceData)) {
      const price = getPriceAtDate(history, analysisDate);
      if (price !== null) currentPrices[ticker] = price;
    }

    const recommendations: Record<string, any> = {};
    for (const asset of assets) {
      const price = currentPrices[asset.ticker];
      if (price === undefined) continue;

      const pos = state.positions[asset.ticker];
      const qty = pos?.quantity || asset.quantity;
      const avg = pos?.avgPrice || asset.averagePrice;

      const mockAsset = buildMockAsset(
        asset.ticker,
        asset.assetType,
        qty,
        avg,
        price
      );

      const riskProfile = config.riskProfileOverride || userRiskProfile;
      const result = analyzeAsset(mockAsset, riskProfile);
      recommendations[asset.ticker] = result;

      recommendationLog.push({
        date: analysisDate,
        ticker: asset.ticker,
        action: result.recommendation,
        score: result.finalScore,
        confidence: result.confidence,
        circuitBreaker: result.circuitBreakerTriggered,
        reasons: result.reasons.slice(0, 3),
      });
    }

    if (config.rebalanceOnRecommendation) {
      const newTrades = executeRecommendations(
        state,
        recommendations,
        analysisDate,
        currentPrices,
        config
      );
      allTrades.push(...newTrades);
    }

    const snapshot = takeSnapshot(state, analysisDate, currentPrices, recommendations);
    snapshots.push(snapshot);

    const totalValue = snapshot.totalValue;
    peakValue = Math.max(peakValue, totalValue);
    const drawdown = peakValue > 0 ? ((totalValue - peakValue) / peakValue) * 100 : 0;

    const eqPoint: EquityCurvePoint = {
      date: analysisDate,
      value: Math.round(totalValue * 100) / 100,
    };

    for (const [bmTicker, bmData] of Object.entries(benchmarkData)) {
      const bmPrice = getPriceAtDate(bmData, analysisDate);
      const bmStart = getPriceAtDate(bmData, config.startDate);
      if (bmPrice && bmStart) {
        const bmValue = config.initialCapital * (bmPrice / bmStart);
        eqPoint[`benchmark_${bmTicker}`] = Math.round(bmValue * 100) / 100;
      }
    }

    equityCurve.push(eqPoint);
    drawdownCurve.push({
      date: analysisDate,
      drawdownPct: Math.round(drawdown * 100) / 100,
    });
  }

  const metrics = calculateMetrics(
    snapshots,
    allTrades,
    recommendationLog,
    equityCurve,
    benchmarkData,
    priceData,
    config
  );

  const completedAt = new Date();

  return {
    config,
    status: "COMPLETED",
    metrics,
    trades: allTrades,
    snapshots,
    equityCurve,
    drawdownCurve,
    recommendationLog,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationSeconds: (completedAt.getTime() - startedAt.getTime()) / 1000,
    errorMessage: null,
  };
}
