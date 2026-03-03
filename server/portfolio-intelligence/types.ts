export enum Sector {
  PETROLEO_GAS = "Petróleo e Gás",
  MINERACAO = "Mineração",
  FINANCEIRO = "Financeiro",
  VAREJO = "Varejo",
  TECNOLOGIA = "Tecnologia",
  SAUDE = "Saúde",
  ENERGIA_ELETRICA = "Energia Elétrica",
  SANEAMENTO = "Saneamento",
  TELECOMUNICACOES = "Telecomunicações",
  IMOBILIARIO = "Imobiliário",
  INDUSTRIAL = "Industrial",
  CONSUMO = "Consumo",
  AGRONEGOCIO = "Agronegócio",
  CRIPTO = "Criptoativos",
  RENDA_FIXA = "Renda Fixa",
  OUTRO = "Outro",
}

export enum Geography {
  BRASIL = "Brasil",
  EUA = "Estados Unidos",
  EUROPA = "Europa",
  ASIA = "Ásia",
  GLOBAL = "Global",
}

export enum RiskFactor {
  PETROLEO = "Preço do Petróleo",
  MINERIO_FERRO = "Preço do Minério de Ferro",
  DOLAR = "Câmbio USD/BRL",
  SELIC = "Taxa Selic",
  JUROS_US = "Fed Funds Rate",
  INFLACAO_BR = "Inflação Brasil (IPCA)",
  INFLACAO_US = "Inflação EUA (CPI)",
  CRESCIMENTO_PIB = "Crescimento PIB",
  RISCO_PAIS = "Risco-País (CDS/EMBI)",
  CRIPTO_SENTIMENTO = "Sentimento Cripto",
  MERCADO_IMOBILIARIO = "Mercado Imobiliário",
}

export interface AssetMetadata {
  ticker: string;
  name: string;
  sector: Sector;
  subSector: string;
  geography: Geography;
  assetClass: string;
  riskFactors: RiskFactor[];
  factorSensitivity: Record<string, number>;
  marketCapCategory: string;
  liquidityScore: number;
}

export interface CorrelationMatrix {
  tickers: string[];
  matrix: number[][];
  periodDays: number;
  calculatedAt: string;
}

export interface ConcentrationBreakdown {
  dimension: string;
  allocations: Record<string, number>;
  hhiIndex: number;
  top1Pct: number;
  top3Pct: number;
  warnings: string[];
}

export interface CorrelationCluster {
  clusterId: number;
  tickers: string[];
  avgIntraCorrelation: number;
  dominantFactor: string;
  combinedWeightPct: number;
  riskDescription: string;
}

export interface FactorExposure {
  factor: string;
  factorKey: string;
  exposureScore: number;
  contributingAssets: Array<{
    ticker: string;
    weightPct: number;
    sensitivity: number;
    weightedExposure: number;
  }>;
  riskLevel: string;
  hedgeSuggestion: string | null;
}

export interface DiversificationScore {
  overallScore: number;
  sectorScore: number;
  geographyScore: number;
  assetClassScore: number;
  correlationScore: number;
  factorScore: number;
  grade: string;
  summary: string;
  improvementSuggestions: string[];
}

export interface RecommendationAdjustment {
  ticker: string;
  originalRecommendation: string;
  originalScore: number;
  adjustedRecommendation: string;
  adjustedScore: number;
  adjustmentDelta: number;
  adjustmentReasons: string[];
}

export interface PortfolioIntelligenceResult {
  correlationMatrix: CorrelationMatrix;
  clusters: CorrelationCluster[];
  concentration: Record<string, ConcentrationBreakdown>;
  factorExposures: FactorExposure[];
  diversificationScore: DiversificationScore;
  adjustedRecommendations: RecommendationAdjustment[];
  rebalanceSuggestions: string[];
  analyzedAt: string;
}
