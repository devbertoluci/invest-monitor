import { DataSource } from "./types";
import { MarketDataService } from "./service";
import { BrapiProvider } from "./providers/brapi-provider";
import { CoinGeckoProvider } from "./providers/coingecko-provider";
import { BCBProvider } from "./providers/bcb-provider";
import { YahooProvider } from "./providers/yahoo-provider";
import { BaseProvider } from "./providers/base-provider";

export { MarketDataService } from "./service";
export { CacheManager } from "./cache-manager";
export { ProviderCircuitBreaker } from "./circuit-breaker";
export { DataQualityGate } from "./quality-gate";
export { ProviderRouter } from "./provider-router";
export { HealthMonitor } from "./health-monitor";
export * from "./types";

let instance: MarketDataService | null = null;

export function createMarketDataService(): MarketDataService {
  if (instance) return instance;

  const providers = new Map<DataSource, BaseProvider>();

  const brapiToken = process.env.BRAPI_TOKEN;
  providers.set(DataSource.BRAPI, new BrapiProvider(brapiToken));
  providers.set(DataSource.COINGECKO, new CoinGeckoProvider());
  providers.set(DataSource.BCB, new BCBProvider());
  providers.set(DataSource.YFINANCE, new YahooProvider());

  instance = new MarketDataService(providers);
  console.log("[market-data] Service initialized with providers:", Array.from(providers.keys()).join(", "));
  return instance;
}

export function getMarketDataService(): MarketDataService {
  if (!instance) return createMarketDataService();
  return instance;
}
