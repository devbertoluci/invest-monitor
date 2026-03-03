import type { PriceHistory, PriceBar } from "./types";

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

interface AssetCharacteristics {
  annualReturn: number;
  annualVolatility: number;
  trendBias: number;
}

function getAssetCharacteristics(ticker: string): AssetCharacteristics {
  const t = ticker.toUpperCase();

  if (t.includes("BTC") || t.includes("ETH") || t.includes("SOL")) {
    return { annualReturn: 0.15, annualVolatility: 0.65, trendBias: 0.001 };
  }
  if (t.includes("BVSP") || t.includes("IBOV")) {
    return { annualReturn: 0.10, annualVolatility: 0.22, trendBias: 0.0003 };
  }
  if (t.includes("GSPC") || t.includes("SPY") || t.includes("SP500")) {
    return { annualReturn: 0.10, annualVolatility: 0.16, trendBias: 0.0004 };
  }
  if (t === "CDI") {
    return { annualReturn: 0.1075, annualVolatility: 0.005, trendBias: 0.0004 };
  }
  if (t.includes("11") && !t.includes(".SA")) {
    return { annualReturn: 0.09, annualVolatility: 0.18, trendBias: 0.0002 };
  }
  if (t.endsWith(".SA")) {
    return { annualReturn: 0.12, annualVolatility: 0.30, trendBias: 0.0003 };
  }
  if (t.includes("AAPL") || t.includes("MSFT") || t.includes("GOOGL") || t.includes("AMZN")) {
    return { annualReturn: 0.15, annualVolatility: 0.25, trendBias: 0.0005 };
  }

  return { annualReturn: 0.08, annualVolatility: 0.20, trendBias: 0.0003 };
}

function generateTradingDays(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  const current = new Date(start);

  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      dates.push(current.toISOString().split("T")[0]);
    }
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function generatePriceHistory(
  ticker: string,
  startDate: string,
  endDate: string,
  basePrice?: number
): PriceHistory {
  const chars = getAssetCharacteristics(ticker);
  const dates = generateTradingDays(startDate, endDate);
  const rand = seededRandom(hashString(ticker + startDate));

  const dailyReturn = chars.annualReturn / 252;
  const dailyVol = chars.annualVolatility / Math.sqrt(252);

  let price = basePrice || (20 + rand() * 180);
  const bars: PriceBar[] = [];

  for (const date of dates) {
    const shock = (rand() + rand() + rand() - 1.5) * 2;
    const returnToday = dailyReturn + dailyVol * shock + chars.trendBias;

    price = price * (1 + returnToday);
    price = Math.max(price * 0.01, price);

    const intraVol = dailyVol * 0.5;
    const open = price * (1 + (rand() - 0.5) * intraVol);
    const high = Math.max(open, price) * (1 + rand() * intraVol);
    const low = Math.min(open, price) * (1 - rand() * intraVol);
    const volume = Math.floor(100000 + rand() * 900000);

    bars.push({
      date,
      open: Math.round(open * 100) / 100,
      high: Math.round(high * 100) / 100,
      low: Math.round(low * 100) / 100,
      close: Math.round(price * 100) / 100,
      volume,
    });
  }

  return { ticker, bars };
}

export function generateBenchmarkHistory(
  benchmarkTicker: string,
  startDate: string,
  endDate: string
): PriceHistory {
  const basePrices: Record<string, number> = {
    "^BVSP": 120000,
    "^GSPC": 5000,
    "CDI": 1000,
    "IFIX": 3000,
  };
  return generatePriceHistory(
    benchmarkTicker,
    startDate,
    endDate,
    basePrices[benchmarkTicker] || 100
  );
}

export function getPriceAtDate(history: PriceHistory, targetDate: string): number | null {
  for (let i = history.bars.length - 1; i >= 0; i--) {
    if (history.bars[i].date <= targetDate) {
      return history.bars[i].close;
    }
  }
  return history.bars.length > 0 ? history.bars[0].close : null;
}

export function sliceUntilDate(history: PriceHistory, untilDate: string): PriceHistory {
  return {
    ticker: history.ticker,
    bars: history.bars.filter(b => b.date <= untilDate),
  };
}
