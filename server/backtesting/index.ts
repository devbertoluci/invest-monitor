export { runBacktest } from "./simulation-runner";
export { generatePriceHistory, generateBenchmarkHistory } from "./data-loader";
export { calculateMetrics } from "./metrics-calculator";
export type {
  BacktestConfig,
  BacktestResult,
  BacktestMetrics,
  BacktestStatus,
  SimulatedTrade,
  PortfolioSnapshot,
  EquityCurvePoint,
  DrawdownPoint,
  BenchmarkComparison,
  RecommendationLogEntry,
} from "./types";
