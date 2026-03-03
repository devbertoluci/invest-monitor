export { analyzeAsset } from "./engine";
export { getProfile } from "./profiles";
export { checkCircuitBreakers } from "./circuit-breakers";
export { aggregateScores } from "./score-aggregator";
export { computeAllPillarScores, generateReasons } from "./analyzers";
export type {
  AssetClass,
  RiskProfile,
  RecommendationAction,
  IndicatorWeight,
  PillarConfig,
  AssetProfile,
  IndicatorResult,
  PillarScore,
  CircuitBreakerResult,
  AggregatedScore,
  AssetData,
} from "./types";
