import type { TaxImpactOnRecommendation, TaxAssetClass } from "./types";
import { buildSaleTransaction, calculateTax, mapAssetTypeToTaxClass } from "./tax-calculator";
import type { MonthlyContext } from "./tax-calculator";
import { ACOES_BR_ISENCAO_MENSAL_VENDAS, CRIPTO_ISENCAO_MENSAL_VENDAS } from "./constants";

export function enrichRecommendationWithTax(params: {
  ticker: string;
  assetType: string;
  quantity: number;
  currentPrice: number;
  averageCost: number;
  recommendation: string;
  confidence: number;
  holdingDays?: number;
  monthlyContext: MonthlyContext;
}): TaxImpactOnRecommendation {
  const taxClass = mapAssetTypeToTaxClass(params.assetType);
  const sale = buildSaleTransaction({
    ticker: params.ticker,
    assetClass: taxClass,
    quantity: params.quantity,
    salePrice: params.currentPrice,
    averageCost: params.averageCost,
    holdingDays: params.holdingDays,
  });

  const totalSaleValue = params.quantity * params.currentPrice;
  const ctx: MonthlyContext = {
    ...params.monthlyContext,
    totalVendasAcoes: params.monthlyContext.totalVendasAcoes + (taxClass === "acoes_br" ? totalSaleValue : 0),
    totalVendasCripto: params.monthlyContext.totalVendasCripto + (taxClass === "cripto" ? totalSaleValue : 0),
    totalVendasAcoesUs: params.monthlyContext.totalVendasAcoesUs + (taxClass === "acoes_us" || taxClass === "bdr" ? totalSaleValue : 0),
  };

  const result = calculateTax(sale, ctx);

  const grossReturnPct = params.averageCost > 0
    ? ((params.currentPrice - params.averageCost) / params.averageCost) * 100
    : 0;

  const netReturnPct = params.averageCost > 0 && params.quantity > 0
    ? (result.lucroLiquidoPosImposto / (params.quantity * params.averageCost)) * 100
    : 0;

  let taxChangesDecision = false;
  let taxAdjustedRecommendation = params.recommendation;

  if (params.recommendation === "RETIRAR" && sale.netProfit > 0) {
    if (result.effectiveTaxRate > 12 && netReturnPct < 3 && params.confidence < 80) {
      taxChangesDecision = true;
      taxAdjustedRecommendation = "MANTER";
    }
  }

  let taxReasoning = "";
  if (result.isExempt) {
    taxReasoning = `Operacao ISENTA de IR. ${result.exemptionReason || ""} Lucro liquido integral: R$ ${sale.netProfit.toFixed(2)} (${grossReturnPct.toFixed(1)}%).`;
  } else if (sale.netProfit <= 0) {
    taxReasoning = `Operacao com prejuizo de R$ ${Math.abs(sale.netProfit).toFixed(2)}. Sem IR. Prejuizo pode ser compensado em operacoes futuras.`;
  } else {
    taxReasoning = `Apos IR de R$ ${result.impostoAPagar.toFixed(2)} (${result.effectiveTaxRate.toFixed(1)}%), o lucro liquido seria R$ ${result.lucroLiquidoPosImposto.toFixed(2)} (${netReturnPct.toFixed(1)}%).`;
    if (taxChangesDecision) {
      taxReasoning += ` A recomendacao foi ajustada de RETIRAR para MANTER pois o lucro liquido pos-IR e baixo (${netReturnPct.toFixed(1)}%) e a confianca (${params.confidence}%) nao justifica a venda.`;
    }
  }

  let optimizationSuggestion: string | undefined;
  if (taxClass === "acoes_br" && !result.isExempt) {
    const remaining = ACOES_BR_ISENCAO_MENSAL_VENDAS - params.monthlyContext.totalVendasAcoes;
    if (remaining > 0 && totalSaleValue > remaining) {
      const exemptQty = Math.floor(remaining / params.currentPrice);
      if (exemptQty > 0) {
        optimizationSuggestion = `Se vender ate ${exemptQty} unidades (R$ ${(exemptQty * params.currentPrice).toFixed(2)}), a operacao fica ISENTA de IR.`;
      }
    }
  }
  if (taxClass === "cripto" && !result.isExempt) {
    const remaining = CRIPTO_ISENCAO_MENSAL_VENDAS - params.monthlyContext.totalVendasCripto;
    if (remaining > 0 && totalSaleValue > remaining) {
      optimizationSuggestion = `Se reduzir a venda para ate R$ ${remaining.toFixed(2)}, a operacao fica ISENTA de IR.`;
    }
  }

  return {
    ticker: params.ticker,
    recommendation: params.recommendation,
    confidence: params.confidence,
    grossProfitBrl: sale.netProfit,
    grossReturnPct,
    estimatedTax: result.impostoAPagar,
    netProfitBrl: result.lucroLiquidoPosImposto,
    netReturnPct,
    effectiveTaxRate: result.effectiveTaxRate,
    taxChangesDecision,
    taxAdjustedRecommendation,
    taxReasoning,
    optimizationSuggestion,
  };
}
