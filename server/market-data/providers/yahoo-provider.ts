import { BaseProvider } from "./base-provider";
import {
  type PriceQuote,
  type HistoricalData,
  type HistoricalBar,
  type ProviderCapabilities,
  DataSource,
  DataFreshness,
  AssetMarket,
} from "../types";

export class YahooProvider extends BaseProvider {
  readonly capabilities: ProviderCapabilities = {
    name: DataSource.YFINANCE,
    displayName: "Yahoo Finance",
    supportsRealtime: true,
    supportsHistorical: true,
    supportsFundamental: true,
    supportsMacro: false,
    supportedMarkets: [AssetMarket.B3, AssetMarket.NYSE_NASDAQ, AssetMarket.CRYPTO],
    maxRequestsPerMinute: 20,
    maxRequestsPerDay: 2000,
  };

  private readonly baseUrl = "https://query1.finance.yahoo.com";

  private toYahooTicker(ticker: string): string {
    const cryptoMap: Record<string, string> = {
      BTC: "BTC-USD",
      ETH: "ETH-USD",
      SOL: "SOL-USD",
      ADA: "ADA-USD",
      DOT: "DOT-USD",
      AVAX: "AVAX-USD",
      MATIC: "MATIC-USD",
      LINK: "LINK-USD",
      XRP: "XRP-USD",
      DOGE: "DOGE-USD",
      BNB: "BNB-USD",
    };
    return cryptoMap[ticker.toUpperCase()] || ticker;
  }

  private inferCurrency(ticker: string): string {
    if (ticker.endsWith(".SA")) return "BRL";
    return "USD";
  }

  async getQuote(ticker: string): Promise<PriceQuote | null> {
    try {
      const yahooTicker = this.toYahooTicker(ticker);
      const url = `${this.baseUrl}/v8/finance/chart/${encodeURIComponent(yahooTicker)}?interval=1d&range=1d`;

      const resp = await this.fetchWithTimeout(url, 8000, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      if (!resp.ok) return null;
      const data = await resp.json();

      const result = data?.chart?.result?.[0];
      if (!result) return null;

      const meta = result.meta;
      const quote = result.indicators?.quote?.[0];

      const price = meta?.regularMarketPrice ?? 0;
      const previousClose = meta?.previousClose ?? meta?.chartPreviousClose;

      return {
        ticker,
        price,
        open: quote?.open?.[quote.open.length - 1],
        high: quote?.high?.[quote.high.length - 1],
        low: quote?.low?.[quote.low.length - 1],
        close: price,
        previousClose,
        change: previousClose ? price - previousClose : undefined,
        changePct: previousClose ? ((price - previousClose) / previousClose) * 100 : undefined,
        volume: quote?.volume?.[quote.volume.length - 1],
        currency: this.inferCurrency(ticker),
        source: DataSource.YFINANCE,
        fetchedAt: new Date().toISOString(),
        marketTime: meta?.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : undefined,
        freshness: DataFreshness.RECENT,
        isMarketOpen: meta?.marketState === "REGULAR",
        confidence: 0.95,
      };
    } catch (e: any) {
      console.log(`[yahoo] Failed for ${ticker}: ${e.message}`);
      return null;
    }
  }

  async getBatchQuotes(tickers: string[]): Promise<Record<string, PriceQuote>> {
    const results: Record<string, PriceQuote> = {};
    const promises = tickers.map(async (ticker) => {
      const quote = await this.getQuote(ticker);
      if (quote) results[ticker] = quote;
    });
    await Promise.allSettled(promises);
    return results;
  }

  async getHistorical(ticker: string, startDate: string, endDate: string, interval = "1d"): Promise<HistoricalData | null> {
    try {
      const yahooTicker = this.toYahooTicker(ticker);
      const period1 = Math.floor(new Date(startDate).getTime() / 1000);
      const period2 = Math.floor(new Date(endDate).getTime() / 1000);

      const url = `${this.baseUrl}/v8/finance/chart/${encodeURIComponent(yahooTicker)}?period1=${period1}&period2=${period2}&interval=${interval}`;
      const resp = await this.fetchWithTimeout(url, 15000, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });

      if (!resp.ok) return null;
      const data = await resp.json();

      const result = data?.chart?.result?.[0];
      if (!result) return null;

      const timestamps = result.timestamp || [];
      const quote = result.indicators?.quote?.[0];
      const adjClose = result.indicators?.adjclose?.[0]?.adjclose;

      const bars: HistoricalBar[] = timestamps.map((ts: number, i: number) => ({
        date: new Date(ts * 1000).toISOString().split("T")[0],
        open: quote?.open?.[i] ?? 0,
        high: quote?.high?.[i] ?? 0,
        low: quote?.low?.[i] ?? 0,
        close: quote?.close?.[i] ?? 0,
        adjustedClose: adjClose?.[i] ?? quote?.close?.[i] ?? 0,
        volume: quote?.volume?.[i] ?? 0,
      }));

      return {
        ticker,
        bars: bars.filter((b) => b.close > 0),
        interval,
        source: DataSource.YFINANCE,
        fetchedAt: new Date().toISOString(),
        periodStart: startDate,
        periodEnd: endDate,
        totalBars: bars.length,
      };
    } catch {
      return null;
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const quote = await this.getQuote("AAPL");
      return quote !== null && quote.price > 0;
    } catch {
      return false;
    }
  }
}
