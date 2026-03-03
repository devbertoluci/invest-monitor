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
import { getMarketDataService } from "../market-data";
import type { PriceQuote } from "../market-data/types";

const PRICE_UPDATE_INTERVAL_MS = 15_000;
const REAL_DATA_INTERVAL_MS = 60_000;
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
let realDataTimer: ReturnType<typeof setInterval> | null = null;
let lastRealDataFetch = 0;
let useRealData = false;

export function startMarketSimulation(): void {
  if (simulationRunning) return;
  simulationRunning = true;

  initRealDataMode();

  simulationTimer = setInterval(async () => {
    try {
      if (useRealData && Date.now() - lastRealDataFetch < REAL_DATA_INTERVAL_MS) {
        return;
      }
      await simulatePriceUpdates();
    } catch (err) {
      log(`Market simulation error: ${err}`, "market");
    }
  }, PRICE_UPDATE_INTERVAL_MS);

  realDataTimer = setInterval(async () => {
    try {
      await fetchRealPrices();
    } catch (err) {
      log(`Real data fetch error: ${err}`, "market");
    }
  }, REAL_DATA_INTERVAL_MS);

  log("Market simulation started (interval: 15s, real data: 60s)", "market");
}

export function stopMarketSimulation(): void {
  simulationRunning = false;
  if (simulationTimer) {
    clearInterval(simulationTimer);
    simulationTimer = null;
  }
  if (realDataTimer) {
    clearInterval(realDataTimer);
    realDataTimer = null;
  }
  log("Market simulation stopped", "market");
}

async function initRealDataMode(): Promise<void> {
  try {
    const service = getMarketDataService();
    const health = await service.getHealth();
    const anyHealthy = Object.values(health).some(
      (s) => s.health === "healthy" || s.health === "degraded"
    );
    useRealData = anyHealthy;
    if (useRealData) {
      log("Real market data providers available, will use real prices", "market");
      await fetchRealPrices();
    } else {
      log("No real data providers available, using simulation only", "market");
    }
  } catch {
    useRealData = false;
    log("Market data service not available, using simulation only", "market");
  }
}

async function fetchRealPrices(): Promise<void> {
  const portfolios = await getAllPortfoliosWithUsers();
  if (portfolios.length === 0) return;

  const service = getMarketDataService();
  const allTickers: Set<string> = new Set();
  const tickerAssetMap: Map<string, Array<{ asset: any; portfolio: any; userId: string }>> = new Map();

  for (const { portfolio, userId } of portfolios) {
    const assets = await storage.getAssetsByPortfolio(portfolio.id);
    for (const asset of assets) {
      allTickers.add(asset.ticker);
      const list = tickerAssetMap.get(asset.ticker) || [];
      list.push({ asset, portfolio, userId });
      tickerAssetMap.set(asset.ticker, list);
    }
  }

  if (allTickers.size === 0) return;

  let quotes: Record<string, PriceQuote> = {};
  try {
    quotes = await service.getBatchQuotes(Array.from(allTickers));
  } catch (e: any) {
    log(`Batch quote fetch failed: ${e.message}`, "market");
    useRealData = false;
    return;
  }

  if (Object.keys(quotes).length === 0) {
    useRealData = false;
    return;
  }

  useRealData = true;
  lastRealDataFetch = Date.now();

  const portfolioUpdates: Map<string, { portfolioId: string; userId: string; totalValue: number; oldValue: number; totalInvested: number }> = new Map();

  for (const [ticker, quote] of Object.entries(quotes)) {
    const entries = tickerAssetMap.get(ticker);
    if (!entries) continue;

    for (const { asset, portfolio, userId } of entries) {
      const oldPrice = parseFloat(asset.currentPrice || "0");
      const roundedPrice = Math.round(quote.price * 100) / 100;

      if (roundedPrice <= 0 || roundedPrice === oldPrice) continue;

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

      const event = priceUpdatedEvent(ticker, oldPrice, roundedPrice, changePct, portfolio.id, userId);
      eventBus.publish(event);

      const key = portfolio.id;
      const existing = portfolioUpdates.get(key) || {
        portfolioId: portfolio.id,
        userId,
        totalValue: 0,
        oldValue: parseFloat(portfolio.currentValue || "0"),
        totalInvested: parseFloat(portfolio.totalInvested || "0"),
      };
      existing.totalValue += newValue;
      portfolioUpdates.set(key, existing);
    }
  }

  for (const [, upd] of portfolioUpdates) {
    const returnPct = upd.totalInvested > 0 ? ((upd.totalValue - upd.totalInvested) / upd.totalInvested) * 100 : 0;
    await storage.updatePortfolio(upd.portfolioId, {
      currentValue: upd.totalValue.toFixed(2),
      overallReturnPct: returnPct.toFixed(2),
    });

    const changePct = upd.oldValue > 0 ? ((upd.totalValue - upd.oldValue) / upd.oldValue) * 100 : 0;
    const pvEvent = portfolioValueUpdatedEvent(upd.portfolioId, upd.userId, upd.totalValue, upd.oldValue, changePct, upd.totalValue - upd.oldValue);
    eventBus.publish(pvEvent);
  }

  const fetchedCount = Object.keys(quotes).length;
  if (fetchedCount > 0) {
    const sources = [...new Set(Object.values(quotes).map((q) => q.source))].join(", ");
    log(`Real prices updated: ${fetchedCount} tickers from ${sources}`, "market");
  }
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

      const event = priceUpdatedEvent(asset.ticker, oldPrice, roundedPrice, changePct, portfolio.id, userId);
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

      const pvEvent = portfolioValueUpdatedEvent(portfolio.id, userId, newTotalValue, oldTotalValue, changePct, newTotalValue - oldTotalValue);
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
