import { Sector, Geography, RiskFactor, type AssetMetadata } from "./types";

const ASSET_REGISTRY: Record<string, AssetMetadata> = {
  "PETR4.SA": {
    ticker: "PETR4.SA", name: "Petrobras PN",
    sector: Sector.PETROLEO_GAS, subSector: "Exploração e Produção",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.PETROLEO, RiskFactor.DOLAR, RiskFactor.RISCO_PAIS],
    factorSensitivity: { PETROLEO: 0.85, DOLAR: 0.55, SELIC: -0.25, RISCO_PAIS: -0.40 },
    marketCapCategory: "large", liquidityScore: 98,
  },
  "VALE3.SA": {
    ticker: "VALE3.SA", name: "Vale ON",
    sector: Sector.MINERACAO, subSector: "Mineração de Ferrosos",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.MINERIO_FERRO, RiskFactor.DOLAR, RiskFactor.CRESCIMENTO_PIB],
    factorSensitivity: { MINERIO_FERRO: 0.90, DOLAR: 0.50, CRESCIMENTO_PIB: 0.40, RISCO_PAIS: -0.30 },
    marketCapCategory: "large", liquidityScore: 97,
  },
  "ITUB4.SA": {
    ticker: "ITUB4.SA", name: "Itaú Unibanco PN",
    sector: Sector.FINANCEIRO, subSector: "Bancos",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB, RiskFactor.RISCO_PAIS],
    factorSensitivity: { SELIC: 0.45, CRESCIMENTO_PIB: 0.55, RISCO_PAIS: -0.50, INFLACAO_BR: -0.30 },
    marketCapCategory: "large", liquidityScore: 99,
  },
  "BBDC4.SA": {
    ticker: "BBDC4.SA", name: "Bradesco PN",
    sector: Sector.FINANCEIRO, subSector: "Bancos",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB, RiskFactor.RISCO_PAIS],
    factorSensitivity: { SELIC: 0.40, CRESCIMENTO_PIB: 0.50, RISCO_PAIS: -0.50, INFLACAO_BR: -0.30 },
    marketCapCategory: "large", liquidityScore: 97,
  },
  "WEGE3.SA": {
    ticker: "WEGE3.SA", name: "WEG ON",
    sector: Sector.INDUSTRIAL, subSector: "Motores e Equipamentos",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.DOLAR, RiskFactor.CRESCIMENTO_PIB],
    factorSensitivity: { DOLAR: 0.35, CRESCIMENTO_PIB: 0.60, SELIC: -0.20 },
    marketCapCategory: "large", liquidityScore: 95,
  },
  "PRIO3.SA": {
    ticker: "PRIO3.SA", name: "PRIO ON",
    sector: Sector.PETROLEO_GAS, subSector: "Exploração e Produção",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.PETROLEO, RiskFactor.DOLAR],
    factorSensitivity: { PETROLEO: 0.90, DOLAR: 0.60, SELIC: -0.15 },
    marketCapCategory: "mid", liquidityScore: 88,
  },
  "RENT3.SA": {
    ticker: "RENT3.SA", name: "Localiza ON",
    sector: Sector.CONSUMO, subSector: "Aluguel de Carros",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB],
    factorSensitivity: { SELIC: -0.65, CRESCIMENTO_PIB: 0.55, INFLACAO_BR: -0.30 },
    marketCapCategory: "large", liquidityScore: 92,
  },
  "BBAS3.SA": {
    ticker: "BBAS3.SA", name: "Banco do Brasil ON",
    sector: Sector.FINANCEIRO, subSector: "Bancos",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB, RiskFactor.RISCO_PAIS],
    factorSensitivity: { SELIC: 0.50, CRESCIMENTO_PIB: 0.45, RISCO_PAIS: -0.55 },
    marketCapCategory: "large", liquidityScore: 96,
  },
  "MGLU3.SA": {
    ticker: "MGLU3.SA", name: "Magazine Luiza ON",
    sector: Sector.VAREJO, subSector: "E-commerce/Varejo",
    geography: Geography.BRASIL, assetClass: "ACAO_BR",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB, RiskFactor.INFLACAO_BR],
    factorSensitivity: { SELIC: -0.75, CRESCIMENTO_PIB: 0.65, INFLACAO_BR: -0.40 },
    marketCapCategory: "mid", liquidityScore: 85,
  },
  "HGLG11.SA": {
    ticker: "HGLG11.SA", name: "CSHG Logística FII",
    sector: Sector.IMOBILIARIO, subSector: "Logística",
    geography: Geography.BRASIL, assetClass: "FII",
    riskFactors: [RiskFactor.SELIC, RiskFactor.MERCADO_IMOBILIARIO],
    factorSensitivity: { SELIC: -0.70, MERCADO_IMOBILIARIO: 0.65, INFLACAO_BR: 0.20 },
    marketCapCategory: "large", liquidityScore: 90,
  },
  "MXRF11.SA": {
    ticker: "MXRF11.SA", name: "Maxi Renda FII",
    sector: Sector.IMOBILIARIO, subSector: "Recebíveis",
    geography: Geography.BRASIL, assetClass: "FII",
    riskFactors: [RiskFactor.SELIC, RiskFactor.INFLACAO_BR],
    factorSensitivity: { SELIC: 0.50, INFLACAO_BR: 0.40, MERCADO_IMOBILIARIO: 0.30 },
    marketCapCategory: "mid", liquidityScore: 92,
  },
  "XPML11.SA": {
    ticker: "XPML11.SA", name: "XP Malls FII",
    sector: Sector.IMOBILIARIO, subSector: "Shopping Centers",
    geography: Geography.BRASIL, assetClass: "FII",
    riskFactors: [RiskFactor.SELIC, RiskFactor.CRESCIMENTO_PIB, RiskFactor.MERCADO_IMOBILIARIO],
    factorSensitivity: { SELIC: -0.60, CRESCIMENTO_PIB: 0.50, MERCADO_IMOBILIARIO: 0.55 },
    marketCapCategory: "large", liquidityScore: 88,
  },
  "AAPL": {
    ticker: "AAPL", name: "Apple Inc.",
    sector: Sector.TECNOLOGIA, subSector: "Hardware/Software",
    geography: Geography.EUA, assetClass: "ACAO_US",
    riskFactors: [RiskFactor.JUROS_US, RiskFactor.DOLAR],
    factorSensitivity: { JUROS_US: -0.35, DOLAR: -0.40, CRESCIMENTO_PIB: 0.30 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "NVDA": {
    ticker: "NVDA", name: "NVIDIA Corp.",
    sector: Sector.TECNOLOGIA, subSector: "Semicondutores",
    geography: Geography.EUA, assetClass: "ACAO_US",
    riskFactors: [RiskFactor.JUROS_US, RiskFactor.DOLAR],
    factorSensitivity: { JUROS_US: -0.45, DOLAR: -0.35, CRESCIMENTO_PIB: 0.50 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "MSFT": {
    ticker: "MSFT", name: "Microsoft Corp.",
    sector: Sector.TECNOLOGIA, subSector: "Software/Cloud",
    geography: Geography.EUA, assetClass: "ACAO_US",
    riskFactors: [RiskFactor.JUROS_US, RiskFactor.DOLAR],
    factorSensitivity: { JUROS_US: -0.30, DOLAR: -0.35, CRESCIMENTO_PIB: 0.35 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "GOOGL": {
    ticker: "GOOGL", name: "Alphabet Inc.",
    sector: Sector.TECNOLOGIA, subSector: "Internet/Publicidade",
    geography: Geography.EUA, assetClass: "ACAO_US",
    riskFactors: [RiskFactor.JUROS_US, RiskFactor.DOLAR],
    factorSensitivity: { JUROS_US: -0.35, DOLAR: -0.30, CRESCIMENTO_PIB: 0.40 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "AMZN": {
    ticker: "AMZN", name: "Amazon.com Inc.",
    sector: Sector.TECNOLOGIA, subSector: "E-commerce/Cloud",
    geography: Geography.EUA, assetClass: "ACAO_US",
    riskFactors: [RiskFactor.JUROS_US, RiskFactor.DOLAR, RiskFactor.CRESCIMENTO_PIB],
    factorSensitivity: { JUROS_US: -0.40, DOLAR: -0.30, CRESCIMENTO_PIB: 0.55 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "BTC": {
    ticker: "BTC", name: "Bitcoin",
    sector: Sector.CRIPTO, subSector: "Layer 1",
    geography: Geography.GLOBAL, assetClass: "CRIPTO",
    riskFactors: [RiskFactor.CRIPTO_SENTIMENTO, RiskFactor.JUROS_US, RiskFactor.DOLAR],
    factorSensitivity: { CRIPTO_SENTIMENTO: 0.90, JUROS_US: -0.40, DOLAR: -0.30, INFLACAO_US: -0.25 },
    marketCapCategory: "large", liquidityScore: 100,
  },
  "ETH": {
    ticker: "ETH", name: "Ethereum",
    sector: Sector.CRIPTO, subSector: "Layer 1 / Smart Contracts",
    geography: Geography.GLOBAL, assetClass: "CRIPTO",
    riskFactors: [RiskFactor.CRIPTO_SENTIMENTO, RiskFactor.JUROS_US],
    factorSensitivity: { CRIPTO_SENTIMENTO: 0.85, JUROS_US: -0.35, DOLAR: -0.25 },
    marketCapCategory: "large", liquidityScore: 99,
  },
  "SOL": {
    ticker: "SOL", name: "Solana",
    sector: Sector.CRIPTO, subSector: "Layer 1 / High Performance",
    geography: Geography.GLOBAL, assetClass: "CRIPTO",
    riskFactors: [RiskFactor.CRIPTO_SENTIMENTO, RiskFactor.JUROS_US],
    factorSensitivity: { CRIPTO_SENTIMENTO: 0.92, JUROS_US: -0.30, DOLAR: -0.20 },
    marketCapCategory: "mid", liquidityScore: 95,
  },
};

function inferSectorFromTicker(ticker: string): Sector {
  const t = ticker.toUpperCase();
  if (t.includes("11") && t.endsWith(".SA")) return Sector.IMOBILIARIO;
  if (t.endsWith(".SA")) return Sector.OUTRO;
  const cryptoTickers = ["BTC", "ETH", "SOL", "ADA", "DOT", "AVAX", "MATIC", "LINK", "XRP", "DOGE"];
  if (cryptoTickers.includes(t)) return Sector.CRIPTO;
  return Sector.OUTRO;
}

function inferGeography(ticker: string): Geography {
  if (ticker.endsWith(".SA")) return Geography.BRASIL;
  const cryptoTickers = ["BTC", "ETH", "SOL", "ADA", "DOT", "AVAX", "MATIC", "LINK", "XRP", "DOGE"];
  if (cryptoTickers.includes(ticker.toUpperCase())) return Geography.GLOBAL;
  return Geography.EUA;
}

function inferAssetClass(ticker: string, assetType?: string): string {
  if (assetType) return assetType;
  if (ticker.endsWith("11.SA") || ticker.endsWith("11B.SA")) return "FII";
  if (ticker.endsWith(".SA")) return "ACAO_BR";
  const cryptoTickers = ["BTC", "ETH", "SOL", "ADA", "DOT", "AVAX", "MATIC", "LINK", "XRP", "DOGE"];
  if (cryptoTickers.includes(ticker.toUpperCase())) return "CRIPTO";
  return "ACAO_US";
}

function inferRiskFactors(sector: Sector, geo: Geography): RiskFactor[] {
  const factors: RiskFactor[] = [];
  if (geo === Geography.BRASIL) {
    factors.push(RiskFactor.SELIC, RiskFactor.RISCO_PAIS);
  } else if (geo === Geography.EUA) {
    factors.push(RiskFactor.JUROS_US, RiskFactor.DOLAR);
  }
  if (sector === Sector.PETROLEO_GAS) factors.push(RiskFactor.PETROLEO);
  else if (sector === Sector.MINERACAO) factors.push(RiskFactor.MINERIO_FERRO);
  else if (sector === Sector.IMOBILIARIO) factors.push(RiskFactor.MERCADO_IMOBILIARIO);
  else if (sector === Sector.CRIPTO) factors.push(RiskFactor.CRIPTO_SENTIMENTO);
  return factors;
}

export function getAssetMetadata(ticker: string, assetType?: string): AssetMetadata {
  if (ASSET_REGISTRY[ticker]) return ASSET_REGISTRY[ticker];

  const sector = inferSectorFromTicker(ticker);
  const geo = inferGeography(ticker);
  const ac = inferAssetClass(ticker, assetType);
  const riskFactors = inferRiskFactors(sector, geo);

  return {
    ticker,
    name: ticker,
    sector,
    subSector: "Não classificado",
    geography: geo,
    assetClass: ac,
    riskFactors,
    factorSensitivity: {},
    marketCapCategory: "mid",
    liquidityScore: 50,
  };
}
