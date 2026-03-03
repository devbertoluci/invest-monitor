export enum ConfidenceLevel {
  CL_90 = 0.90,
  CL_95 = 0.95,
  CL_99 = 0.99,
}

export enum RiskGrade {
  VERY_LOW = "Muito Baixo",
  LOW = "Baixo",
  MODERATE = "Moderado",
  HIGH = "Alto",
  VERY_HIGH = "Muito Alto",
  EXTREME = "Extremo",
}

export enum ScenarioSeverity {
  MILD = "Leve",
  MODERATE = "Moderado",
  SEVERE = "Severo",
  EXTREME = "Extremo",
  HISTORICAL = "Historico Real",
}

export interface VaRResult {
  parametricVar1d: number;
  parametricVar1dPct: number;
  parametricVar30d: number;
  parametricVar30dPct: number;
  historicalVar1d: number;
  historicalVar1dPct: number;
  historicalVar30d: number;
  historicalVar30dPct: number;
  cvar1d: number;
  cvar1dPct: number;
  cvar30d: number;
  cvar30dPct: number;
  confidenceLevel: number;
  portfolioValue: number;
  calculationPeriodDays: number;
  interpretation: string;
}

export interface VaRBreakdown {
  ticker: string;
  assetName: string;
  weightPct: number;
  individualVarPct: number;
  marginalVarPct: number;
  componentVarPct: number;
  riskContributionPct: number;
  diversificationBenefit: number;
}

export interface MonteCarloConfig {
  numSimulations: number;
  horizonDays: number;
  confidenceLevels: number[];
  useCorrelatedReturns: boolean;
}

export interface MonteCarloResult {
  config: MonteCarloConfig;
  finalValues: number[];
  percentile5: number;
  percentile25: number;
  percentile50: number;
  percentile75: number;
  percentile95: number;
  returnPercentile5Pct: number;
  returnPercentile25Pct: number;
  returnPercentile50Pct: number;
  returnPercentile75Pct: number;
  returnPercentile95Pct: number;
  probabilityProfit: number;
  probabilityLoss10pct: number;
  probabilityLoss20pct: number;
  probabilityGain20pct: number;
  fanChart: FanChartPoint[];
  expectedReturnPct: number;
  expectedVolatilityPct: number;
  worstSimulationReturnPct: number;
  bestSimulationReturnPct: number;
  initialValue: number;
  horizonDays: number;
  numSimulations: number;
  interpretation: string;
}

export interface FanChartPoint {
  day: number;
  week: number;
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface StressScenario {
  scenarioId: string;
  name: string;
  description: string;
  severity: ScenarioSeverity;
  factorShocks: Record<string, number>;
  indexShocks: Record<string, number>;
  historicalReference: string | null;
  historicalDateRange: [string, string] | null;
}

export interface StressTestAssetImpact {
  ticker: string;
  name: string;
  currentValue: number;
  impactPct: number;
  impactBrl: number;
  valueAfter: number;
}

export interface StressTestResult {
  scenario: StressScenario;
  portfolioImpactPct: number;
  portfolioImpactBrl: number;
  portfolioValueAfter: number;
  assetImpacts: StressTestAssetImpact[];
  mostAffected: string[];
  mostResilient: string[];
  recoveryEstimateDays: number | null;
  interpretation: string;
}

export interface DrawdownAnalysis {
  currentDrawdownPct: number;
  currentDrawdownBrl: number;
  currentDrawdownStart: string | null;
  currentDrawdownDays: number;
  isInDrawdown: boolean;
  maxDrawdownPct: number;
  maxDrawdownBrl: number;
  maxDrawdownStart: string;
  maxDrawdownEnd: string;
  maxDrawdownRecoveryDate: string | null;
  maxDrawdownDurationDays: number;
  maxDrawdownRecoveryDays: number | null;
  topDrawdowns: DrawdownEntry[];
  avgDrawdownPct: number;
  avgDrawdownDurationDays: number;
  avgRecoveryDays: number;
  probabilityDd5pct: number;
  probabilityDd10pct: number;
  probabilityDd20pct: number;
  drawdownCurve: DrawdownCurvePoint[];
}

export interface DrawdownEntry {
  rank: number;
  pct: number;
  start: string;
  end: string;
  durationDays: number;
  recoveryDays: number | null;
}

export interface DrawdownCurvePoint {
  date: string;
  drawdownPct: number;
  daysFromPeak: number;
}

export interface RiskMetrics {
  annualizedReturnPct: number;
  cumulativeReturnPct: number;
  dailyVolatilityPct: number;
  annualizedVolatilityPct: number;
  downsideVolatilityPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  treynorRatio: number;
  informationRatio: number;
  betaIbov: number;
  betaSp500: number;
  alphaAnnualized: number;
  skewness: number;
  kurtosis: number;
  maxDailyLossPct: number;
  maxDailyGainPct: number;
  ulcerIndex: number;
  painIndex: number;
  calculationPeriod: string;
  calculationStart: string;
  calculationEnd: string;
}

export interface RiskScore {
  overallScore: number;
  grade: RiskGrade;
  components: Record<string, number>;
  profileRiskLimit: number;
  isWithinProfile: boolean;
  excessRisk: number;
  summary: string;
  warnings: string[];
  actionsRecommended: string[];
}

export interface ProfileMatch {
  userRiskProfile: string;
  portfolioRiskGrade: RiskGrade;
  isAdequate: boolean;
  adequacyScore: number;
  maxVolatilityAnnual: number;
  actualVolatilityAnnual: number;
  maxVar30dPct: number;
  actualVar30dPct: number;
  maxDrawdownAcceptable: number;
  actualMaxDrawdown: number;
  maxSingleAssetPct: number;
  actualMaxSingleAsset: number;
  violations: string[];
  suggestions: string[];
}

export interface RiskReport {
  portfolioId: string;
  portfolioValue: number;
  generatedAt: string;
  varResult: VaRResult;
  varBreakdown: VaRBreakdown[];
  monteCarlo: MonteCarloResult;
  stressTests: StressTestResult[];
  drawdownAnalysis: DrawdownAnalysis;
  riskMetrics: RiskMetrics;
  riskScore: RiskScore;
  profileMatch: ProfileMatch;
}
