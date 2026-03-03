export enum DataFreshness {
  REALTIME = "realtime",
  RECENT = "recent",
  DELAYED = "delayed",
  STALE = "stale",
  VERY_STALE = "very_stale",
  UNKNOWN = "unknown",
}

export enum DataSource {
  BRAPI = "brapi",
  YFINANCE = "yfinance",
  ALPHA_VANTAGE = "alpha_vantage",
  TWELVE_DATA = "twelve_data",
  COINGECKO = "coingecko",
  COINMARKETCAP = "coinmarketcap",
  BCB = "bcb",
  FRED = "fred",
  CACHE_L1 = "cache_l1",
  CACHE_L2 = "cache_l2",
  CACHE_STALE = "cache_stale",
  SIMULATED = "simulated",
}

export enum ProviderHealth {
  HEALTHY = "healthy",
  DEGRADED = "degraded",
  UNHEALTHY = "unhealthy",
  CIRCUIT_OPEN = "circuit_open",
}

export enum AssetMarket {
  B3 = "b3",
  NYSE_NASDAQ = "us",
  CRYPTO = "crypto",
  MACRO_BR = "macro_br",
  MACRO_US = "macro_us",
}

export interface PriceQuote {
  ticker: string;
  price: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  previousClose?: number;
  change?: number;
  changePct?: number;
  volume?: number;
  marketCap?: number;
  currency: string;
  source: DataSource;
  fetchedAt: string;
  marketTime?: string;
  freshness: DataFreshness;
  isMarketOpen: boolean;
  confidence: number;
}

export interface HistoricalBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjustedClose: number;
  volume: number;
}

export interface HistoricalData {
  ticker: string;
  bars: HistoricalBar[];
  interval: string;
  source: DataSource;
  fetchedAt: string;
  periodStart: string;
  periodEnd: string;
  totalBars: number;
}

export interface MacroIndicator {
  indicatorId: string;
  name: string;
  value: number;
  previousValue?: number;
  unit: string;
  referenceDate: string;
  source: DataSource;
  fetchedAt: string;
}

export interface ProviderStatus {
  provider: DataSource;
  health: ProviderHealth;
  latencyMs: number;
  successRate1h: number;
  lastSuccess?: string;
  lastFailure?: string;
  lastError?: string;
  circuitState: string;
  requests1h: number;
  rateLimitRemaining?: number;
}

export interface FetchResult<T = any> {
  success: boolean;
  data?: T;
  source: DataSource;
  latencyMs: number;
  error?: string;
  fromCache: boolean;
  freshness: DataFreshness;
}

export interface ProviderCapabilities {
  name: DataSource;
  displayName: string;
  supportsRealtime: boolean;
  supportsHistorical: boolean;
  supportsFundamental: boolean;
  supportsMacro: boolean;
  supportedMarkets: AssetMarket[];
  maxRequestsPerMinute: number;
  maxRequestsPerDay: number;
}

export function inferMarket(ticker: string): AssetMarket {
  if (ticker.endsWith(".SA")) return AssetMarket.B3;
  const cryptoTickers = new Set([
    "BTC", "ETH", "SOL", "ADA", "DOT", "AVAX", "MATIC", "LINK", "XRP", "DOGE", "BNB", "UNI", "AAVE", "ATOM", "NEAR", "ARB", "OP",
  ]);
  if (cryptoTickers.has(ticker.toUpperCase())) return AssetMarket.CRYPTO;
  if (ticker.startsWith("selic") || ticker.startsWith("ipca") || ticker.startsWith("cambio") || ticker.startsWith("cdi") || ticker.startsWith("igpm") || ticker.startsWith("embi"))
    return AssetMarket.MACRO_BR;
  return AssetMarket.NYSE_NASDAQ;
}
