import type { RiskReport, MonteCarloConfig } from "./types";
import { calculateVaR, decomposeVaR } from "./var-calculator";
import { runMonteCarlo } from "./monte-carlo";
import { runAllScenarios, runScenario, PREDEFINED_SCENARIOS } from "./stress-tester";
import { analyzeDrawdowns } from "./drawdown-analyzer";
import { calculateRiskMetrics } from "./risk-metrics";
import { calculateRiskScore } from "./risk-scorer";
import { matchProfile } from "./profile-matcher";
import { getAssetMetadata } from "../portfolio-intelligence/asset-registry";
import { generatePriceHistory, generateBenchmarkHistory } from "../backtesting/data-loader";
import type { StressScenario, StressTestResult, VaRResult, VaRBreakdown, DrawdownAnalysis, RiskMetrics as RiskMetricsType, MonteCarloResult, RiskScore as RiskScoreType, ProfileMatch } from "./types";
import type { AssetMetadata } from "../portfolio-intelligence/types";

interface AssetInput {
  ticker: string;
  currentValue: number;
  assetType?: string;
}

export async function generateRiskReport(
  assets: AssetInput[],
  portfolioId: string,
  userRiskProfile: string = "MODERADO",
  horizonDays: number = 180,
  confidence: number = 0.95,
  numSimulations: number = 10000,
  diversificationScore: number = 50,
): Promise<RiskReport> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  if (totalValue <= 0 || assets.length === 0) {
    throw new Error("Carteira vazia ou sem valor");
  }

  const weights: Record<string, number> = {};
  const assetNames: Record<string, string> = {};
  const metadata: Record<string, AssetMetadata> = {};
  for (const a of assets) {
    weights[a.ticker] = a.currentValue / totalValue;
    const meta = getAssetMetadata(a.ticker, a.assetType);
    assetNames[a.ticker] = meta.name;
    metadata[a.ticker] = meta;
  }

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const returnsMatrix: Record<string, number[]> = {};
  const dates: string[] = [];
  let datesSet = false;

  for (const a of assets) {
    const priceHistory = generatePriceHistory(a.ticker, startDate, endDate, a.currentValue / 10);
    const bars = priceHistory.bars;
    const returns: number[] = [];
    for (let i = 1; i < bars.length; i++) {
      returns.push((bars[i].close - bars[i - 1].close) / bars[i - 1].close);
    }
    returnsMatrix[a.ticker] = returns;
    if (!datesSet && bars.length > 1) {
      for (let i = 1; i < bars.length; i++) dates.push(bars[i].date);
      datesSet = true;
    }
  }

  const ibovHistory = generateBenchmarkHistory("^BVSP", startDate, endDate);
  const sp500History = generateBenchmarkHistory("^GSPC", startDate, endDate);
  const ibovReturns: number[] = [];
  const sp500Returns: number[] = [];
  for (let i = 1; i < ibovHistory.bars.length; i++) {
    ibovReturns.push((ibovHistory.bars[i].close - ibovHistory.bars[i - 1].close) / ibovHistory.bars[i - 1].close);
  }
  for (let i = 1; i < sp500History.bars.length; i++) {
    sp500Returns.push((sp500History.bars[i].close - sp500History.bars[i - 1].close) / sp500History.bars[i - 1].close);
  }

  const tickers = Object.keys(returnsMatrix);
  const minLen = Math.min(...tickers.map(t => returnsMatrix[t].length));
  const portfolioReturns: number[] = [];
  for (let i = 0; i < minLen; i++) {
    let ret = 0;
    for (const t of tickers) {
      ret += weights[t] * returnsMatrix[t][i];
    }
    portfolioReturns.push(ret);
  }

  const varResult = calculateVaR(totalValue, returnsMatrix, weights, confidence, minLen);
  const varBreakdown = decomposeVaR(totalValue, returnsMatrix, weights, assetNames, confidence);

  const mcConfig: MonteCarloConfig = {
    numSimulations,
    horizonDays,
    confidenceLevels: [0.05, 0.25, 0.50, 0.75, 0.95],
    useCorrelatedReturns: true,
  };
  const monteCarlo = runMonteCarlo(totalValue, returnsMatrix, weights, mcConfig);

  const stressTests = runAllScenarios(
    assets.map(a => ({ ticker: a.ticker, currentValue: a.currentValue })),
    metadata,
    totalValue,
  );

  const drawdown = analyzeDrawdowns(totalValue, portfolioReturns, dates.slice(0, minLen));

  const riskMetrics = calculateRiskMetrics(
    portfolioReturns, ibovReturns, sp500Returns, startDate, endDate,
  );

  const riskScore = calculateRiskScore(
    varResult, monteCarlo, drawdown, riskMetrics, diversificationScore,
  );

  const maxSingleAssetPct = Math.max(...assets.map(a => (a.currentValue / totalValue) * 100));
  const profileMatch = matchProfile(
    userRiskProfile, riskScore, riskMetrics, varResult, drawdown, maxSingleAssetPct,
  );

  return {
    portfolioId,
    portfolioValue: totalValue,
    generatedAt: new Date().toISOString(),
    varResult,
    varBreakdown,
    monteCarlo,
    stressTests,
    drawdownAnalysis: drawdown,
    riskMetrics,
    riskScore,
    profileMatch,
  };
}

export async function generateVaROnly(
  assets: AssetInput[],
  confidence: number = 0.95,
): Promise<{ varResult: VaRResult; varBreakdown: VaRBreakdown[] }> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const weights: Record<string, number> = {};
  const assetNames: Record<string, string> = {};
  for (const a of assets) {
    weights[a.ticker] = a.currentValue / totalValue;
    assetNames[a.ticker] = getAssetMetadata(a.ticker, a.assetType).name;
  }
  const returnsMatrix = buildReturnsMatrix(assets);
  const minLen = Math.min(...Object.values(returnsMatrix).map(r => r.length));
  const varResult = calculateVaR(totalValue, returnsMatrix, weights, confidence, minLen);
  const varBreakdown = decomposeVaR(totalValue, returnsMatrix, weights, assetNames, confidence);
  return { varResult, varBreakdown };
}

export async function generateMonteCarloOnly(
  assets: AssetInput[],
  horizonDays: number = 180,
  numSimulations: number = 10000,
): Promise<MonteCarloResult> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const weights: Record<string, number> = {};
  for (const a of assets) weights[a.ticker] = a.currentValue / totalValue;
  const returnsMatrix = buildReturnsMatrix(assets);
  return runMonteCarlo(totalValue, returnsMatrix, weights, {
    numSimulations, horizonDays,
    confidenceLevels: [0.05, 0.25, 0.50, 0.75, 0.95],
    useCorrelatedReturns: true,
  });
}

export async function generateStressTests(
  assets: AssetInput[],
): Promise<StressTestResult[]> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const metadata: Record<string, AssetMetadata> = {};
  for (const a of assets) metadata[a.ticker] = getAssetMetadata(a.ticker, a.assetType);
  return runAllScenarios(
    assets.map(a => ({ ticker: a.ticker, currentValue: a.currentValue })),
    metadata, totalValue,
  );
}

export async function generateCustomStressTest(
  assets: AssetInput[],
  scenario: StressScenario,
): Promise<StressTestResult> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const metadata: Record<string, AssetMetadata> = {};
  for (const a of assets) metadata[a.ticker] = getAssetMetadata(a.ticker, a.assetType);
  return runScenario(
    scenario,
    assets.map(a => ({ ticker: a.ticker, currentValue: a.currentValue })),
    metadata, totalValue,
  );
}

export async function generateDrawdownOnly(
  assets: AssetInput[],
): Promise<DrawdownAnalysis> {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  const weights: Record<string, number> = {};
  for (const a of assets) weights[a.ticker] = a.currentValue / totalValue;
  const returnsMatrix = buildReturnsMatrix(assets);
  const tickers = Object.keys(returnsMatrix);
  const minLen = Math.min(...tickers.map(t => returnsMatrix[t].length));

  const portfolioReturns: number[] = [];
  const dates: string[] = [];

  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const firstHistory = generatePriceHistory(tickers[0], startDate, endDate);
  for (let i = 1; i < firstHistory.bars.length; i++) dates.push(firstHistory.bars[i].date);

  for (let i = 0; i < minLen; i++) {
    let ret = 0;
    for (const t of tickers) ret += weights[t] * returnsMatrix[t][i];
    portfolioReturns.push(ret);
  }

  return analyzeDrawdowns(totalValue, portfolioReturns, dates.slice(0, minLen));
}

export async function generateRiskScoreOnly(
  assets: AssetInput[],
  userRiskProfile: string = "MODERADO",
  diversificationScore: number = 50,
): Promise<{ riskScore: RiskScoreType; profileMatch: ProfileMatch }> {
  const report = await generateRiskReport(
    assets, "temp", userRiskProfile, 180, 0.95, 5000, diversificationScore,
  );
  return { riskScore: report.riskScore, profileMatch: report.profileMatch };
}

function buildReturnsMatrix(assets: AssetInput[]): Record<string, number[]> {
  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const returnsMatrix: Record<string, number[]> = {};
  for (const a of assets) {
    const history = generatePriceHistory(a.ticker, startDate, endDate, a.currentValue / 10);
    const returns: number[] = [];
    for (let i = 1; i < history.bars.length; i++) {
      returns.push((history.bars[i].close - history.bars[i - 1].close) / history.bars[i - 1].close);
    }
    returnsMatrix[a.ticker] = returns;
  }
  return returnsMatrix;
}
