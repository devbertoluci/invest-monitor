import {
  DataFreshness,
  DataSource,
  type PriceQuote,
  type HistoricalData,
  type MacroIndicator,
  type ProviderStatus,
  inferMarket,
  AssetMarket,
} from "./types";
import { CacheManager } from "./cache-manager";
import { ProviderCircuitBreaker } from "./circuit-breaker";
import { DataQualityGate } from "./quality-gate";
import { ProviderRouter } from "./provider-router";
import { HealthMonitor } from "./health-monitor";
import { BaseProvider } from "./providers/base-provider";
import { BCBProvider } from "./providers/bcb-provider";

export class MarketDataService {
  private cache: CacheManager;
  private circuitBreaker: ProviderCircuitBreaker;
  private qualityGate: DataQualityGate;
  private router: ProviderRouter;
  private healthMonitor: HealthMonitor;
  private providers: Map<DataSource, BaseProvider>;
  private bcbProvider?: BCBProvider;

  constructor(providerMap: Map<DataSource, BaseProvider>) {
    this.providers = providerMap;
    this.cache = new CacheManager();
    this.circuitBreaker = new ProviderCircuitBreaker();
    this.qualityGate = new DataQualityGate();
    this.router = new ProviderRouter(this.providers, this.circuitBreaker);
    this.healthMonitor = new HealthMonitor(this.providers, this.circuitBreaker);

    const bcb = providerMap.get(DataSource.BCB);
    if (bcb instanceof BCBProvider) {
      this.bcbProvider = bcb;
    }
  }

  async getQuote(ticker: string): Promise<PriceQuote> {
    const cacheKey = `quote:${ticker}`;

    const cached = this.cache.get<PriceQuote>(cacheKey);
    if (cached.value && (cached.freshness === DataFreshness.REALTIME || cached.freshness === DataFreshness.RECENT)) {
      return { ...cached.value, freshness: cached.freshness, source: cached.source };
    }

    const providers = this.router.getOrderedProviders(ticker);
    const previousQuote = cached.value || undefined;

    for (const provider of providers) {
      const providerName = provider.capabilities.name;
      try {
        const start = Date.now();
        const quote = await Promise.race([
          provider.getQuote(ticker),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
        ]);
        const latency = Date.now() - start;

        if (quote) {
          const { valid, reason } = this.qualityGate.validateQuote(quote, previousQuote);

          if (valid) {
            this.circuitBreaker.recordSuccess(providerName);
            this.healthMonitor.recordSuccess(providerName, latency);
            this.cache.set(cacheKey, quote);
            console.log(`[market-data] Quote ${ticker}: ${provider.capabilities.displayName} -> ${quote.price} (${latency}ms)`);
            return quote;
          } else {
            console.log(`[market-data] Rejected from ${provider.capabilities.displayName} for ${ticker}: ${reason}`);
            continue;
          }
        }

        this.circuitBreaker.recordFailure(providerName);
        this.healthMonitor.recordFailure(providerName, "null response");
      } catch (e: any) {
        const msg = e.name === "AbortError" ? "timeout" : e.message;
        console.log(`[market-data] ${provider.capabilities.displayName} failed for ${ticker}: ${msg}`);
        this.circuitBreaker.recordFailure(providerName);
        this.healthMonitor.recordFailure(providerName, msg);
      }
    }

    if (cached.value) {
      console.log(`[market-data] Using stale cache for ${ticker}`);
      return { ...cached.value, freshness: DataFreshness.STALE, source: DataSource.CACHE_STALE, confidence: 0.5 };
    }

    throw new Error(`Nao foi possivel obter dados para ${ticker}. Todos os provedores falharam e nao ha cache disponivel.`);
  }

  async getBatchQuotes(tickers: string[]): Promise<Record<string, PriceQuote>> {
    const results: Record<string, PriceQuote> = {};
    const cacheMisses: string[] = [];

    for (const ticker of tickers) {
      const cached = this.cache.get<PriceQuote>(`quote:${ticker}`);
      if (cached.value && (cached.freshness === DataFreshness.REALTIME || cached.freshness === DataFreshness.RECENT)) {
        results[ticker] = { ...cached.value, freshness: cached.freshness, source: cached.source };
      } else {
        cacheMisses.push(ticker);
      }
    }

    if (!cacheMisses.length) return results;

    const byMarket: Record<string, string[]> = {};
    for (const ticker of cacheMisses) {
      const market = inferMarket(ticker);
      if (!byMarket[market]) byMarket[market] = [];
      byMarket[market].push(ticker);
    }

    for (const [, marketTickers] of Object.entries(byMarket)) {
      const providers = this.router.getOrderedProviders(marketTickers[0]);
      let remaining = [...marketTickers];

      for (const provider of providers) {
        if (!remaining.length) break;
        try {
          const batchResult = await Promise.race([
            provider.getBatchQuotes(remaining),
            new Promise<Record<string, PriceQuote>>((resolve) => setTimeout(() => resolve({}), 15000)),
          ]);

          for (const [ticker, quote] of Object.entries(batchResult)) {
            const { valid } = this.qualityGate.validateQuote(quote);
            if (valid) {
              results[ticker] = quote;
              this.cache.set(`quote:${ticker}`, quote);
            }
          }

          this.circuitBreaker.recordSuccess(provider.capabilities.name);
          remaining = remaining.filter((t) => !(t in batchResult));
        } catch {
          this.circuitBreaker.recordFailure(provider.capabilities.name);
        }
      }

      for (const ticker of remaining) {
        if (!(ticker in results)) {
          try {
            results[ticker] = await this.getQuote(ticker);
          } catch {}
        }
      }
    }

    return results;
  }

  async getHistorical(ticker: string, startDate: string, endDate: string, interval = "1d"): Promise<HistoricalData> {
    const cacheKey = `hist:${ticker}:${startDate}:${endDate}:${interval}`;

    const cached = this.cache.l2Get<HistoricalData>(cacheKey);
    if (cached) return cached;

    const providers = this.router.getOrderedProviders(ticker);
    for (const provider of providers) {
      try {
        const data = await Promise.race([
          provider.getHistorical(ticker, startDate, endDate, interval),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 30000)),
        ]);

        if (data && data.totalBars > 0) {
          this.circuitBreaker.recordSuccess(provider.capabilities.name);
          this.cache.l2Set(cacheKey, data);
          return data;
        }
      } catch {
        this.circuitBreaker.recordFailure(provider.capabilities.name);
      }
    }

    throw new Error(`Historico indisponivel para ${ticker}`);
  }

  async getMacro(indicatorId: string): Promise<MacroIndicator> {
    const cacheKey = `macro:${indicatorId}`;

    const cached = this.cache.l2Get<MacroIndicator>(cacheKey);
    if (cached) return cached;

    if (this.bcbProvider) {
      const data = await this.bcbProvider.getMacroIndicator(indicatorId);
      if (data) {
        this.cache.l2Set(cacheKey, data);
        return data;
      }
    }

    throw new Error(`Indicador ${indicatorId} indisponivel`);
  }

  async getHealth(): Promise<Record<string, ProviderStatus>> {
    return this.healthMonitor.checkAll();
  }

  getCacheStats() {
    return this.cache.getStats();
  }

  getCircuitBreakerStates() {
    return this.circuitBreaker.getAllStates();
  }
}
