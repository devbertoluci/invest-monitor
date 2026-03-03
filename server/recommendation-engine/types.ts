export type AssetClass = "ACAO_BR" | "ACAO_US" | "FII" | "CRIPTO" | "ETF" | "RENDA_FIXA";
export type RiskProfile = "CONSERVADOR" | "MODERADO" | "AGRESSIVO";
export type RecommendationAction = "MANTER" | "RETIRAR" | "REBALANCEAR";

export interface IndicatorWeight {
  name: string;
  weight: number;
  bullishThreshold: number;
  bearishThreshold: number;
  enabled: boolean;
  inverted?: boolean;
}

export interface PillarConfig {
  name: string;
  baseWeight: number;
  indicators: IndicatorWeight[];
}

export interface AssetProfile {
  assetClass: AssetClass;
  pillars: Record<string, PillarConfig>;
  circuitBreakers: string[];
  riskAdjustments: Record<RiskProfile, Record<string, number>>;
}

export interface IndicatorResult {
  name: string;
  value: number;
  score: number;
  signal: "bullish" | "bearish" | "neutral";
  reason: string;
}

export interface PillarScore {
  name: string;
  score: number;
  weight: number;
  weightedScore: number;
  indicatorsDetail: IndicatorResult[];
}

export interface CircuitBreakerResult {
  triggered: boolean;
  ruleId: string;
  forcedRecommendation: RecommendationAction;
  reason: string;
  severity: "critical" | "warning" | "";
}

export interface AggregatedScore {
  finalScore: number;
  pillarScores: Record<string, PillarScore>;
  recommendation: RecommendationAction;
  confidence: number;
  reasons: string[];
  risks: string[];
  circuitBreakerTriggered: string | null;
}

export interface AssetData {
  ticker: string;
  assetType: AssetClass;
  currentPrice: number;
  averagePrice: number;
  returnPct: number;
  quantity: number;
  totalInvested: number;
  currentValue: number;
}
