import type {
  BacktestConfig,
  SimulatedTrade,
  PortfolioSnapshot,
  PositionSnapshot,
  PortfolioState,
} from "./types";
import type { AggregatedScore } from "../recommendation-engine/types";

export function initializePortfolio(
  assets: Array<{ ticker: string; quantity: number; avgPrice: number; assetType: string }>,
  initialCapital: number,
  startDate: string,
  priceData: Record<string, { bars: Array<{ date: string; close: number }> }>
): PortfolioState {
  const positions: PortfolioState["positions"] = {};
  let investedValue = 0;

  for (const asset of assets) {
    const firstPrice = priceData[asset.ticker]?.bars?.[0]?.close || asset.avgPrice;
    positions[asset.ticker] = {
      ticker: asset.ticker,
      quantity: asset.quantity,
      avgPrice: firstPrice,
      assetType: asset.assetType,
    };
    investedValue += asset.quantity * firstPrice;
  }

  return {
    cashBalance: Math.max(0, initialCapital - investedValue),
    positions,
    realizedPnl: 0,
    monthlySales: {},
  };
}

function getMonthKey(date: string): string {
  return date.substring(0, 7);
}

function getMonthlySales(state: PortfolioState, date: string): number {
  return state.monthlySales[getMonthKey(date)] || 0;
}

function calculateTax(
  assetType: string,
  sellValue: number,
  avgPrice: number,
  quantity: number,
  date: string,
  state: PortfolioState
): number {
  const profit = sellValue - (avgPrice * quantity);
  if (profit <= 0) return 0;

  if (assetType === "ACAO_BR" || assetType === "ACAO_US") {
    const monthly = getMonthlySales(state, date);
    if (monthly + sellValue <= 20000) return 0;
    return profit * 0.15;
  }
  if (assetType === "FII") {
    return profit * 0.20;
  }
  if (assetType === "CRIPTO") {
    const monthly = getMonthlySales(state, date);
    if (monthly + sellValue <= 35000) return 0;
    return profit * 0.15;
  }
  if (assetType === "ETF") {
    return profit * 0.15;
  }
  return profit * 0.15;
}

export function executeRecommendations(
  state: PortfolioState,
  recommendations: Record<string, AggregatedScore>,
  currentDate: string,
  prices: Record<string, number>,
  config: BacktestConfig
): SimulatedTrade[] {
  const trades: SimulatedTrade[] = [];

  for (const [ticker, rec] of Object.entries(recommendations)) {
    const position = state.positions[ticker];
    if (!position || position.quantity <= 0) continue;

    const currentPrice = prices[ticker];
    if (!currentPrice) continue;

    let sellQuantity = 0;

    if (rec.recommendation === "RETIRAR") {
      if (rec.confidence >= 60) {
        sellQuantity = position.quantity;
      } else if (rec.confidence >= 40) {
        sellQuantity = position.quantity * 0.5;
      }
    } else if (rec.recommendation === "REBALANCEAR") {
      if (rec.confidence >= 50) {
        sellQuantity = position.quantity * 0.3;
      }
    }

    if (sellQuantity > 0) {
      sellQuantity = Math.round(sellQuantity * 100000000) / 100000000;

      const slippage = config.includeSlippage ? currentPrice * (config.slippagePct / 100) : 0;
      const executionPrice = currentPrice - slippage;
      const grossValue = sellQuantity * executionPrice;
      const transactionCost = config.includeTransactionCosts ? grossValue * (config.transactionCostPct / 100) : 0;
      const tax = config.includeTaxes ? calculateTax(
        position.assetType, grossValue, position.avgPrice, sellQuantity, currentDate, state
      ) : 0;
      const netValue = grossValue - transactionCost - tax;

      position.quantity -= sellQuantity;
      state.cashBalance += netValue;
      state.realizedPnl += (executionPrice - position.avgPrice) * sellQuantity;

      const monthKey = getMonthKey(currentDate);
      state.monthlySales[monthKey] = (state.monthlySales[monthKey] || 0) + grossValue;

      const costBasis = Math.round(position.avgPrice * sellQuantity * 100) / 100;
      trades.push({
        tradeId: `BT-${currentDate}-${ticker}`,
        date: currentDate,
        ticker,
        action: "SELL",
        quantity: sellQuantity,
        price: Math.round(executionPrice * 100) / 100,
        totalValue: Math.round(grossValue * 100) / 100,
        costBasis,
        transactionCost: Math.round(transactionCost * 100) / 100,
        slippageCost: Math.round(slippage * sellQuantity * 100) / 100,
        taxAmount: Math.round(tax * 100) / 100,
        netValue: Math.round(netValue * 100) / 100,
        pnl: Math.round((netValue - costBasis) * 100) / 100,
        recommendationScore: rec.finalScore,
        recommendationConfidence: rec.confidence,
        reason: rec.reasons[0] || "",
      });
    }
  }

  return trades;
}

export function takeSnapshot(
  state: PortfolioState,
  date: string,
  prices: Record<string, number>,
  recommendations: Record<string, AggregatedScore>
): PortfolioSnapshot {
  const positions: Record<string, PositionSnapshot> = {};
  let investedValue = 0;
  let unrealizedPnl = 0;

  for (const [ticker, pos] of Object.entries(state.positions)) {
    if (pos.quantity <= 0) continue;
    const currentPrice = prices[ticker] || pos.avgPrice;
    const marketValue = pos.quantity * currentPrice;
    const posUnrealizedPnl = (currentPrice - pos.avgPrice) * pos.quantity;
    const posUnrealizedPnlPct = pos.avgPrice > 0 ? ((currentPrice - pos.avgPrice) / pos.avgPrice) * 100 : 0;

    investedValue += marketValue;
    unrealizedPnl += posUnrealizedPnl;

    const rec = recommendations[ticker];
    positions[ticker] = {
      ticker,
      quantity: pos.quantity,
      avgPrice: pos.avgPrice,
      currentPrice,
      marketValue: Math.round(marketValue * 100) / 100,
      unrealizedPnl: Math.round(posUnrealizedPnl * 100) / 100,
      unrealizedPnlPct: Math.round(posUnrealizedPnlPct * 100) / 100,
      currentRecommendation: rec?.recommendation || "N/A",
      currentScore: rec?.finalScore || 0,
    };
  }

  return {
    date,
    totalValue: Math.round((state.cashBalance + investedValue) * 100) / 100,
    cashBalance: Math.round(state.cashBalance * 100) / 100,
    investedValue: Math.round(investedValue * 100) / 100,
    unrealizedPnl: Math.round(unrealizedPnl * 100) / 100,
    realizedPnl: Math.round(state.realizedPnl * 100) / 100,
    positions,
  };
}
