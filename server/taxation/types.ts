export type TaxAssetClass =
  | "acoes_br"
  | "fii"
  | "etf_rv"
  | "etf_rf"
  | "cripto"
  | "acoes_us"
  | "bdr"
  | "renda_fixa"
  | "renda_fixa_isenta";

export type OperationType = "swing_trade" | "day_trade";

export interface SaleTransaction {
  ticker: string;
  assetClass: TaxAssetClass;
  operationType: OperationType;
  saleDate: Date;
  quantity: number;
  salePrice: number;
  averageCost: number;
  totalSaleValue: number;
  totalCostBasis: number;
  grossProfit: number;
  transactionCosts: number;
  netProfit: number;
  exchangeRateBuy?: number;
  exchangeRateSell?: number;
  holdingDays?: number;
}

export interface TaxCalculationResult {
  transaction: SaleTransaction;
  isExempt: boolean;
  exemptionReason?: string;
  prejuizoCompensado: number;
  prejuizoRestanteApos: number;
  lucroTributavel: number;
  aliquota: number;
  impostoDevido: number;
  irrfRetido: number;
  impostoAPagar: number;
  lucroLiquidoPosImposto: number;
  effectiveTaxRate: number;
  interpretation: string;
}

export interface MonthlyTaxSummary {
  month: string;
  userId: string;
  totalVendasAcoes: number;
  totalVendasFii: number;
  totalVendasEtf: number;
  totalVendasCripto: number;
  totalVendasAcoesUs: number;
  lucroSwingAcoes: number;
  lucroDayTradeAcoes: number;
  lucroFii: number;
  lucroEtf: number;
  lucroCripto: number;
  lucroAcoesUs: number;
  prejuizoSwingAcoes: number;
  prejuizoDayTradeAcoes: number;
  prejuizoFii: number;
  prejuizoEtf: number;
  prejuizoCripto: number;
  prejuizoAcoesUs: number;
  isencaoAcoesAplicada: boolean;
  isencaoCriptoAplicada: boolean;
  isencaoAcoesUsAplicada: boolean;
  prejuizoCompensadoSwing: number;
  prejuizoCompensadoDayTrade: number;
  prejuizoCompensadoFii: number;
  prejuizoCompensadoCripto: number;
  darfs: DARFInfo[];
  totalImpostoMes: number;
  totalLucroLiquido: number;
}

export interface DARFInfo {
  codigo: string;
  descricao: string;
  periodoApuracao: string;
  vencimento: string;
  valorPrincipal: number;
  assetClassesIncluded: string[];
  acimaMinimo: boolean;
}

export interface TaxImpactOnRecommendation {
  ticker: string;
  recommendation: string;
  confidence: number;
  grossProfitBrl: number;
  grossReturnPct: number;
  estimatedTax: number;
  netProfitBrl: number;
  netReturnPct: number;
  effectiveTaxRate: number;
  taxChangesDecision: boolean;
  taxAdjustedRecommendation: string;
  taxReasoning: string;
  optimizationSuggestion?: string;
}

export interface TaxOptimizationSuggestion {
  type: string;
  title: string;
  description: string;
  estimatedSavingsBrl: number;
  actionRequired: string;
  urgency: "immediate" | "this_month" | "this_quarter" | "year_end";
}

export interface PrejuizoSaldo {
  tipo: string;
  saldo: number;
  label: string;
}
