import type { SaleTransaction, TaxCalculationResult, TaxAssetClass } from "./types";
import {
  calculateAcoesBR,
  calculateFII,
  calculateETF,
  calculateCripto,
  calculateAcoesUS,
  calculateRendaFixa,
} from "./rules";

export function mapAssetTypeToTaxClass(assetType: string): TaxAssetClass {
  const mapping: Record<string, TaxAssetClass> = {
    ACAO_BR: "acoes_br",
    ACAO_US: "acoes_us",
    FII: "fii",
    CRIPTO: "cripto",
    RENDA_FIXA: "renda_fixa",
    ETF: "etf_rv",
  };
  return mapping[assetType] || "acoes_br";
}

export interface MonthlyContext {
  totalVendasAcoes: number;
  totalVendasCripto: number;
  totalVendasAcoesUs: number;
  prejuizoSwing: number;
  prejuizoDay: number;
  prejuizoFii: number;
  prejuizoCripto: number;
}

export function calculateTax(
  sale: SaleTransaction,
  ctx: MonthlyContext,
): TaxCalculationResult {
  switch (sale.assetClass) {
    case "acoes_br":
      return calculateAcoesBR(sale, ctx.totalVendasAcoes, ctx.prejuizoSwing, ctx.prejuizoDay);
    case "fii":
      return calculateFII(sale, ctx.prejuizoFii);
    case "etf_rv":
    case "etf_rf":
      return calculateETF(sale);
    case "cripto":
      return calculateCripto(sale, ctx.totalVendasCripto, ctx.prejuizoCripto);
    case "acoes_us":
    case "bdr":
      return calculateAcoesUS(sale, ctx.totalVendasAcoesUs);
    case "renda_fixa":
      return calculateRendaFixa(sale);
    case "renda_fixa_isenta":
      return calculateRendaFixa(sale, "LCI");
    default:
      return calculateAcoesBR(sale, ctx.totalVendasAcoes, ctx.prejuizoSwing, ctx.prejuizoDay);
  }
}

export function buildSaleTransaction(params: {
  ticker: string;
  assetClass: TaxAssetClass;
  operationType?: "swing_trade" | "day_trade";
  quantity: number;
  salePrice: number;
  averageCost: number;
  transactionCosts?: number;
  holdingDays?: number;
}): SaleTransaction {
  const totalSaleValue = params.quantity * params.salePrice;
  const totalCostBasis = params.quantity * params.averageCost;
  const grossProfit = totalSaleValue - totalCostBasis;
  const txCosts = params.transactionCosts || 0;
  const netProfit = grossProfit - txCosts;

  return {
    ticker: params.ticker,
    assetClass: params.assetClass,
    operationType: params.operationType || "swing_trade",
    saleDate: new Date(),
    quantity: params.quantity,
    salePrice: params.salePrice,
    averageCost: params.averageCost,
    totalSaleValue,
    totalCostBasis,
    grossProfit,
    transactionCosts: txCosts,
    netProfit,
    holdingDays: params.holdingDays,
  };
}
