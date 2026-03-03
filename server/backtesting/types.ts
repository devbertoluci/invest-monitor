export type BacktestStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
export type TradeAction = "BUY" | "SELL" | "HOLD";
export type AnalysisFrequency = "daily" | "weekly" | "biweekly" | "monthly";

export interface BacktestConfig {
  portfolioId: string;
  startDate: string;
  endDate: string;
  initialCapital: number;
  analysisFrequency: AnalysisFrequency;
  includeTransactionCosts: boolean;
  transactionCostPct: number;
  includeSlippage: boolean;
  slippagePct: number;
  includeTaxes: boolean;
  benchmarkTickers: string[];
  riskProfileOverride: string | null;
  rebalanceOnRecommendation: boolean;
}

export interface SimulatedTrade {
  tradeId: string;
  date: string;
  ticker: string;
  action: TradeAction;
  quantity: number;
  price: number;
  totalValue: number;
  costBasis: number;
  transactionCost: number;
  slippageCost: number;
  taxAmount: number;
  netValue: number;
  pnl: number;
  recommendationScore: number;
  recommendationConfidence: number;
  reason: string;
}

export interface PositionSnapshot {
  ticker: string;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  currentRecommendation: string;
  currentScore: number;
}

export interface PortfolioSnapshot {
  date: string;
  totalValue: number;
  cashBalance: number;
  investedValue: number;
  unrealizedPnl: number;
  realizedPnl: number;
  positions: Record<string, PositionSnapshot>;
}

export interface BenchmarkComparison {
  benchmarkName: string;
  benchmarkTicker: string;
  benchmarkReturnPct: number;
  alphaPct: number;
  beta: number;
  correlation: number;
  informationRatio: number;
  trackingError: number;
  periodsOutperformed: number;
  periodsUnderperformed: number;
  outperformanceRatePct: number;
}

export interface BacktestMetrics {
  totalReturnPct: number;
  annualizedReturnPct: number;
  totalReturnBrl: number;
  maxDrawdownPct: number;
  maxDrawdownDurationDays: number;
  volatilityAnnualized: number;
  downsideDeviation: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  totalRecommendations: number;
  correctRecommendations: number;
  accuracyPct: number;
  avgGainOnCorrect: number;
  avgLossOnIncorrect: number;
  profitFactor: number;
  totalManter: number;
  correctManter: number;
  accuracyManterPct: number;
  totalRetirar: number;
  correctRetirar: number;
  accuracyRetirarPct: number;
  totalRebalancear: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRatePct: number;
  avgHoldingPeriodDays: number;
  bestTradePct: number;
  worstTradePct: number;
  totalTransactionCosts: number;
  totalTaxesPaid: number;
  benchmarkComparisons: Record<string, BenchmarkComparison>;
}

export interface EquityCurvePoint {
  date: string;
  value: number;
  [key: string]: string | number;
}

export interface DrawdownPoint {
  date: string;
  drawdownPct: number;
}

export interface RecommendationLogEntry {
  date: string;
  ticker: string;
  action: string;
  score: number;
  confidence: number;
  circuitBreaker: string | null;
  reasons: string[];
}

export interface BacktestResult {
  config: BacktestConfig;
  status: BacktestStatus;
  metrics: BacktestMetrics;
  trades: SimulatedTrade[];
  snapshots: PortfolioSnapshot[];
  equityCurve: EquityCurvePoint[];
  drawdownCurve: DrawdownPoint[];
  recommendationLog: RecommendationLogEntry[];
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  errorMessage: string | null;
}

export interface PriceBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PriceHistory {
  ticker: string;
  bars: PriceBar[];
}

export interface PortfolioState {
  cashBalance: number;
  positions: Record<string, { ticker: string; quantity: number; avgPrice: number; assetType: string }>;
  realizedPnl: number;
  monthlySales: Record<string, number>;
}
