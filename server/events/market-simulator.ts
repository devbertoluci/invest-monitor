import { storage } from "../storage";
import { eventBus } from "./event-bus";
import {
  priceUpdatedEvent,
  portfolioValueUpdatedEvent,
  EventType,
  EventPriority,
  EventScope,
  createEvent,
} from "./event-types";
import { log } from "../index";

const PRICE_UPDATE_INTERVAL_MS = 15_000;
const VOLATILITY: Record<string, number> = {
  CRIPTO: 0.015,
  ACAO_BR: 0.005,
  ACAO_US: 0.006,
  FII: 0.003,
  ETF: 0.004,
  RENDA_FIXA: 0.001,
};

let simulationRunning = false;
let simulationTimer: ReturnType<typeof setInterval> | null = null;

export function startMarketSimulation(): void {
  if (simulationRunning) return;
  simulationRunning = true;

  simulationTimer = setInterval(async () => {
    try {
      await simulatePriceUpdates();
    } catch (err) {
      log(`Market simulation error: ${err}`, "market");
    }
  }, PRICE_UPDATE_INTERVAL_MS);

  log("Market simulation started (interval: 15s)", "market");
}

export function stopMarketSimulation(): void {
  simulationRunning = false;
  if (simulationTimer) {
    clearInterval(simulationTimer);
    simulationTimer = null;
  }
  log("Market simulation stopped", "market");
}

async function simulatePriceUpdates(): Promise<void> {
  const portfolios = await getAllPortfoliosWithUsers();
  if (portfolios.length === 0) return;

  for (const { portfolio, userId } of portfolios) {
    const assets = await storage.getAssetsByPortfolio(portfolio.id);
    if (assets.length === 0) continue;

    let portfolioValueChanged = false;
    let newTotalValue = 0;
    const oldTotalValue = parseFloat(portfolio.currentValue || "0");

    for (const asset of assets) {
      const oldPrice = parseFloat(asset.currentPrice || "0");
      if (oldPrice <= 0) continue;

      const vol = VOLATILITY[asset.assetType] || 0.005;
      const shock = (Math.random() - 0.5) * 2 * vol;
      const trend = (Math.random() - 0.5) * 0.001;
      const newPrice = Math.max(0.01, oldPrice * (1 + shock + trend));
      const roundedPrice = Math.round(newPrice * 100) / 100;

      if (roundedPrice === oldPrice) {
        newTotalValue += parseFloat(asset.currentValue || "0");
        continue;
      }

      const changePct = ((roundedPrice - oldPrice) / oldPrice) * 100;
      const quantity = parseFloat(asset.quantity || "0");
      const newValue = roundedPrice * quantity;
      const totalInvested = parseFloat(asset.totalInvested || "0");
      const returnPct = totalInvested > 0 ? ((newValue - totalInvested) / totalInvested) * 100 : 0;

      await storage.updateAsset(asset.id, {
        currentPrice: roundedPrice.toFixed(2),
        currentValue: newValue.toFixed(2),
        returnPct: returnPct.toFixed(2),
      });

      newTotalValue += newValue;
      portfolioValueChanged = true;

      const event = priceUpdatedEvent(
        asset.ticker,
        oldPrice,
        roundedPrice,
        changePct,
        portfolio.id,
        userId
      );
      eventBus.publish(event);
    }

    if (portfolioValueChanged) {
      const totalInvested = parseFloat(portfolio.totalInvested || "0");
      const returnPct = totalInvested > 0 ? ((newTotalValue - totalInvested) / totalInvested) * 100 : 0;

      await storage.updatePortfolio(portfolio.id, {
        currentValue: newTotalValue.toFixed(2),
        overallReturnPct: returnPct.toFixed(2),
      });

      const changePct = oldTotalValue > 0
        ? ((newTotalValue - oldTotalValue) / oldTotalValue) * 100
        : 0;

      const pvEvent = portfolioValueUpdatedEvent(
        portfolio.id,
        userId,
        newTotalValue,
        oldTotalValue,
        changePct,
        newTotalValue - oldTotalValue
      );
      eventBus.publish(pvEvent);
    }
  }
}

async function getAllPortfoliosWithUsers(): Promise<Array<{ portfolio: any; userId: string }>> {
  const results: Array<{ portfolio: any; userId: string }> = [];
  const users = await storage.getAllUsers();
  for (const user of users) {
    const portfolios = await storage.getPortfoliosByUser(user.id);
    for (const p of portfolios) {
      results.push({ portfolio: p, userId: user.id });
    }
  }
  return results;
}
