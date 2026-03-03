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

export class BrapiProvider extends BaseProvider {
  readonly capabilities: ProviderCapabilities = {
    name: DataSource.BRAPI,
    displayName: "Brapi",
    supportsRealtime: true,
    supportsHistorical: true,
    supportsFundamental: true,
    supportsMacro: false,
    supportedMarkets: [AssetMarket.B3],
    maxRequestsPerMinute: 30,
    maxRequestsPerDay: 500,
  };

  private readonly baseUrl = "https://brapi.dev/api";
  private readonly apiToken?: string;

  constructor(apiToken?: string) {
    super();
    this.apiToken = apiToken;
  }

  async getQuote(ticker: string): Promise<PriceQuote | null> {
    try {
      const cleanTicker = ticker.replace(".SA", "");
      const params = new URLSearchParams();
      if (this.apiToken) params.set("token", this.apiToken);

      const url = `${this.baseUrl}/quote/${cleanTicker}${params.toString() ? "?" + params : ""}`;
      const resp = await this.fetchWithTimeout(url, 8000);

      if (!resp.ok) return null;
      const data = await resp.json();

      const results = data.results;
      if (!results || !results.length) return null;

      const r = results[0];
      return {
        ticker,
        price: r.regularMarketPrice ?? 0,
        open: r.regularMarketOpen,
        high: r.regularMarketDayHigh,
        low: r.regularMarketDayLow,
        close: r.regularMarketPrice,
        previousClose: r.regularMarketPreviousClose,
        change: r.regularMarketChange,
        changePct: r.regularMarketChangePercent,
        volume: r.regularMarketVolume,
        marketCap: r.marketCap,
        currency: "BRL",
        source: DataSource.BRAPI,
        fetchedAt: new Date().toISOString(),
        marketTime: r.regularMarketTime,
        freshness: DataFreshness.REALTIME,
        isMarketOpen: r.marketState === "REGULAR",
        confidence: 1.0,
      };
    } catch (e: any) {
      console.log(`[brapi] Failed for ${ticker}: ${e.message}`);
      return null;
    }
  }

  async getBatchQuotes(tickers: string[]): Promise<Record<string, PriceQuote>> {
    try {
      const clean = tickers.map((t) => t.replace(".SA", ""));
      const tickerStr = clean.join(",");
      const params = new URLSearchParams();
      if (this.apiToken) params.set("token", this.apiToken);

      const url = `${this.baseUrl}/quote/${tickerStr}${params.toString() ? "?" + params : ""}`;
      const resp = await this.fetchWithTimeout(url, 12000);

      if (!resp.ok) return {};
      const data = await resp.json();

      const results: Record<string, PriceQuote> = {};
      for (const r of data.results || []) {
        const symbol = r.symbol || "";
        const fullTicker = `${symbol}.SA`;
        results[fullTicker] = {
          ticker: fullTicker,
          price: r.regularMarketPrice ?? 0,
          open: r.regularMarketOpen,
          high: r.regularMarketDayHigh,
          low: r.regularMarketDayLow,
          close: r.regularMarketPrice,
          previousClose: r.regularMarketPreviousClose,
          change: r.regularMarketChange,
          changePct: r.regularMarketChangePercent,
          volume: r.regularMarketVolume,
          marketCap: r.marketCap,
          currency: "BRL",
          source: DataSource.BRAPI,
          fetchedAt: new Date().toISOString(),
          freshness: DataFreshness.REALTIME,
          isMarketOpen: false,
          confidence: 1.0,
        };
      }
      return results;
    } catch {
      return {};
    }
  }

  async getHistorical(ticker: string, startDate: string, endDate: string, interval = "1d"): Promise<HistoricalData | null> {
    try {
      const cleanTicker = ticker.replace(".SA", "");
      const range = this.dateRangeToBrapiRange(startDate, endDate);
      const params = new URLSearchParams({ range, interval });
      if (this.apiToken) params.set("token", this.apiToken);

      const url = `${this.baseUrl}/quote/${cleanTicker}?${params}`;
      const resp = await this.fetchWithTimeout(url, 15000);

      if (!resp.ok) return null;
      const data = await resp.json();

      const results = data.results;
      if (!results || !results.length) return null;

      const prices = results[0].historicalDataPrice || [];
      const bars: HistoricalBar[] = prices.map((p: any) => ({
        date: p.date || "",
        open: p.open || 0,
        high: p.high || 0,
        low: p.low || 0,
        close: p.close || 0,
        adjustedClose: p.adjustedClose ?? p.close ?? 0,
        volume: p.volume || 0,
      }));

      return {
        ticker,
        bars,
        interval,
        source: DataSource.BRAPI,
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
      const params = new URLSearchParams();
      if (this.apiToken) params.set("token", this.apiToken);
      const url = `${this.baseUrl}/quote/PETR4${params.toString() ? "?" + params : ""}`;
      const resp = await this.fetchWithTimeout(url, 5000);
      return resp.ok;
    } catch {
      return false;
    }
  }

  private dateRangeToBrapiRange(start: string, end: string): string {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000);
    if (days <= 5) return "5d";
    if (days <= 30) return "1mo";
    if (days <= 90) return "3mo";
    if (days <= 180) return "6mo";
    if (days <= 365) return "1y";
    if (days <= 730) return "2y";
    if (days <= 1825) return "5y";
    return "10y";
  }
}
