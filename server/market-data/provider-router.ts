import { AssetMarket, DataSource, inferMarket } from "./types";
import { BaseProvider } from "./providers/base-provider";
import { ProviderCircuitBreaker } from "./circuit-breaker";

const PROVIDER_PRIORITY: Record<AssetMarket, DataSource[]> = {
  [AssetMarket.B3]: [DataSource.BRAPI, DataSource.YFINANCE],
  [AssetMarket.NYSE_NASDAQ]: [DataSource.YFINANCE],
  [AssetMarket.CRYPTO]: [DataSource.COINGECKO, DataSource.YFINANCE],
  [AssetMarket.MACRO_BR]: [DataSource.BCB],
  [AssetMarket.MACRO_US]: [DataSource.YFINANCE],
};

export class ProviderRouter {
  constructor(
    private providers: Map<DataSource, BaseProvider>,
    private circuitBreaker: ProviderCircuitBreaker,
  ) {}

  getOrderedProviders(ticker: string): BaseProvider[] {
    const market = inferMarket(ticker);
    const priorityList = PROVIDER_PRIORITY[market] || [DataSource.YFINANCE];

    const available: BaseProvider[] = [];
    for (const source of priorityList) {
      const provider = this.providers.get(source);
      if (provider && this.circuitBreaker.canExecute(source)) {
        available.push(provider);
      }
    }
    return available;
  }

  getProvidersForMarket(market: AssetMarket): BaseProvider[] {
    const priorityList = PROVIDER_PRIORITY[market] || [];
    return priorityList
      .map((source) => this.providers.get(source))
      .filter((p): p is BaseProvider => p !== undefined);
  }
}
