import {
  type PriceQuote,
  type HistoricalData,
  type MacroIndicator,
  type ProviderCapabilities,
  DataSource,
  AssetMarket,
  inferMarket,
} from "../types";

export abstract class BaseProvider {
  abstract readonly capabilities: ProviderCapabilities;

  abstract getQuote(ticker: string): Promise<PriceQuote | null>;
  abstract getHistorical(ticker: string, startDate: string, endDate: string, interval?: string): Promise<HistoricalData | null>;
  abstract getBatchQuotes(tickers: string[]): Promise<Record<string, PriceQuote>>;
  abstract healthCheck(): Promise<boolean>;

  supportsTicker(ticker: string): boolean {
    const market = inferMarket(ticker);
    return this.capabilities.supportedMarkets.includes(market);
  }

  protected async fetchWithTimeout(url: string, timeoutMs = 8000, options: RequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
