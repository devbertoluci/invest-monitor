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

const TICKER_MAP: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  ADA: "cardano",
  DOT: "polkadot",
  AVAX: "avalanche-2",
  MATIC: "matic-network",
  LINK: "chainlink",
  XRP: "ripple",
  DOGE: "dogecoin",
  BNB: "binancecoin",
  UNI: "uniswap",
  AAVE: "aave",
  ATOM: "cosmos",
  NEAR: "near",
  ARB: "arbitrum",
  OP: "optimism",
};

export class CoinGeckoProvider extends BaseProvider {
  readonly capabilities: ProviderCapabilities = {
    name: DataSource.COINGECKO,
    displayName: "CoinGecko",
    supportsRealtime: true,
    supportsHistorical: true,
    supportsFundamental: false,
    supportsMacro: false,
    supportedMarkets: [AssetMarket.CRYPTO],
    maxRequestsPerMinute: 25,
    maxRequestsPerDay: 10000,
  };

  private readonly baseUrl = "https://api.coingecko.com/api/v3";

  async getQuote(ticker: string): Promise<PriceQuote | null> {
    try {
      const coinId = TICKER_MAP[ticker.toUpperCase()];
      if (!coinId) return null;

      const params = new URLSearchParams({
        ids: coinId,
        vs_currencies: "usd,brl",
        include_24hr_change: "true",
        include_24hr_vol: "true",
        include_market_cap: "true",
      });

      const resp = await this.fetchWithTimeout(`${this.baseUrl}/simple/price?${params}`, 8000);
      if (!resp.ok) return null;

      const data = await resp.json();
      const coinData = data[coinId];
      if (!coinData) return null;

      const priceBrl = coinData.brl ?? coinData.usd ?? 0;
      return {
        ticker: ticker.toUpperCase(),
        price: priceBrl,
        changePct: coinData.brl_24h_change ?? coinData.usd_24h_change,
        volume: coinData.brl_24h_vol ?? coinData.usd_24h_vol,
        marketCap: coinData.brl_market_cap ?? coinData.usd_market_cap,
        currency: coinData.brl ? "BRL" : "USD",
        source: DataSource.COINGECKO,
        fetchedAt: new Date().toISOString(),
        freshness: DataFreshness.REALTIME,
        isMarketOpen: true,
        confidence: 1.0,
      };
    } catch (e: any) {
      console.log(`[coingecko] Failed for ${ticker}: ${e.message}`);
      return null;
    }
  }

  async getBatchQuotes(tickers: string[]): Promise<Record<string, PriceQuote>> {
    try {
      const coinIds: string[] = [];
      const tickerToId: Record<string, string> = {};

      for (const t of tickers) {
        const cid = TICKER_MAP[t.toUpperCase()];
        if (cid) {
          coinIds.push(cid);
          tickerToId[cid] = t.toUpperCase();
        }
      }

      if (!coinIds.length) return {};

      const params = new URLSearchParams({
        ids: coinIds.join(","),
        vs_currencies: "brl,usd",
        include_24hr_change: "true",
        include_market_cap: "true",
      });

      const resp = await this.fetchWithTimeout(`${this.baseUrl}/simple/price?${params}`, 12000);
      if (!resp.ok) return {};

      const data = await resp.json();
      const results: Record<string, PriceQuote> = {};

      for (const [cid, values] of Object.entries(data) as [string, any][]) {
        const ticker = tickerToId[cid];
        if (ticker) {
          results[ticker] = {
            ticker,
            price: values.brl ?? values.usd ?? 0,
            changePct: values.brl_24h_change ?? values.usd_24h_change,
            marketCap: values.brl_market_cap ?? values.usd_market_cap,
            currency: values.brl ? "BRL" : "USD",
            source: DataSource.COINGECKO,
            fetchedAt: new Date().toISOString(),
            freshness: DataFreshness.REALTIME,
            isMarketOpen: true,
            confidence: 1.0,
          };
        }
      }
      return results;
    } catch {
      return {};
    }
  }

  async getHistorical(ticker: string, startDate: string, endDate: string, interval = "1d"): Promise<HistoricalData | null> {
    try {
      const coinId = TICKER_MAP[ticker.toUpperCase()];
      if (!coinId) return null;

      const from = Math.floor(new Date(startDate).getTime() / 1000);
      const to = Math.floor(new Date(endDate).getTime() / 1000);

      const resp = await this.fetchWithTimeout(
        `${this.baseUrl}/coins/${coinId}/market_chart/range?vs_currency=usd&from=${from}&to=${to}`,
        15000,
      );
      if (!resp.ok) return null;

      const data = await resp.json();
      const prices = data.prices || [];

      const bars: HistoricalBar[] = prices.map((p: [number, number]) => ({
        date: new Date(p[0]).toISOString().split("T")[0],
        open: p[1],
        high: p[1],
        low: p[1],
        close: p[1],
        adjustedClose: p[1],
        volume: 0,
      }));

      return {
        ticker: ticker.toUpperCase(),
        bars,
        interval,
        source: DataSource.COINGECKO,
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
      const resp = await this.fetchWithTimeout(`${this.baseUrl}/ping`, 5000);
      return resp.ok;
    } catch {
      return false;
    }
  }
}
