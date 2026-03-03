import type { TaxOptimizationSuggestion, TaxCalculationResult } from "./types";
import {
  ACOES_BR_ISENCAO_MENSAL_VENDAS,
  CRIPTO_ISENCAO_MENSAL_VENDAS,
  RENDA_FIXA_TABELA_REGRESSIVA,
  DARF_VALOR_MINIMO,
} from "./constants";

export function generateOptimizationSuggestions(params: {
  totalVendasAcoesMes: number;
  totalVendasCriptoMes: number;
  taxResults: TaxCalculationResult[];
  assets: Array<{ ticker: string; assetType: string; returnPct: number; currentValue: number; holdingDays: number }>;
  prejuizoSwing: number;
  prejuizoFii: number;
  prejuizoCripto: number;
}): TaxOptimizationSuggestion[] {
  const suggestions: TaxOptimizationSuggestion[] = [];

  const remainingAcoesExemption = ACOES_BR_ISENCAO_MENSAL_VENDAS - params.totalVendasAcoesMes;
  if (remainingAcoesExemption > 0 && remainingAcoesExemption < ACOES_BR_ISENCAO_MENSAL_VENDAS) {
    suggestions.push({
      type: "exemption_awareness",
      title: "Isencao de R$ 20.000 em acoes",
      description: `Voce ainda pode vender ate R$ ${remainingAcoesExemption.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} em acoes este mes sem pagar IR (swing trade).`,
      estimatedSavingsBrl: remainingAcoesExemption * 0.15 * 0.1,
      actionRequired: "Considere distribuir vendas de acoes ao longo dos meses para aproveitar a isencao.",
      urgency: "this_month",
    });
  }

  const remainingCriptoExemption = CRIPTO_ISENCAO_MENSAL_VENDAS - params.totalVendasCriptoMes;
  if (remainingCriptoExemption > 0 && remainingCriptoExemption < CRIPTO_ISENCAO_MENSAL_VENDAS) {
    suggestions.push({
      type: "exemption_awareness",
      title: "Isencao de R$ 35.000 em cripto",
      description: `Voce ainda pode vender ate R$ ${remainingCriptoExemption.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} em criptoativos este mes sem pagar IR.`,
      estimatedSavingsBrl: remainingCriptoExemption * 0.15 * 0.1,
      actionRequired: "Distribua vendas de cripto ao longo dos meses para aproveitar a isencao mensal.",
      urgency: "this_month",
    });
  }

  const lossAssets = params.assets.filter(a => a.returnPct < -5 && (a.assetType === "ACAO_BR" || a.assetType === "FII" || a.assetType === "CRIPTO"));
  const profitResults = params.taxResults.filter(r => r.transaction.netProfit > 0 && !r.isExempt);
  if (lossAssets.length > 0 && profitResults.length > 0) {
    const totalTaxPaid = profitResults.reduce((s, r) => s + r.impostoAPagar, 0);
    if (totalTaxPaid > 50) {
      const best = lossAssets.sort((a, b) => a.returnPct - b.returnPct)[0];
      suggestions.push({
        type: "tax_loss_harvesting",
        title: "Tax-Loss Harvesting",
        description: `Considere realizar o prejuizo de ${best.ticker} (${best.returnPct.toFixed(1)}%) para compensar lucros tributaveis e reduzir IR.`,
        estimatedSavingsBrl: Math.min(Math.abs(best.currentValue * best.returnPct / 100), totalTaxPaid) * 0.15,
        actionRequired: `Venda ${best.ticker} para gerar prejuizo compensavel.`,
        urgency: "this_month",
      });
    }
  }

  for (const asset of params.assets) {
    if (asset.assetType === "RENDA_FIXA" && asset.holdingDays > 0) {
      let currentRate = 0.15;
      let nextRate = 0.15;
      let daysToNext = 0;

      for (const [limit, rate] of RENDA_FIXA_TABELA_REGRESSIVA) {
        if (asset.holdingDays <= limit) {
          currentRate = rate;
          break;
        }
      }

      for (let i = 0; i < RENDA_FIXA_TABELA_REGRESSIVA.length - 1; i++) {
        const [limit] = RENDA_FIXA_TABELA_REGRESSIVA[i];
        if (asset.holdingDays <= limit) {
          nextRate = RENDA_FIXA_TABELA_REGRESSIVA[i + 1]?.[1] ?? currentRate;
          daysToNext = limit - asset.holdingDays + 1;
          break;
        }
      }

      if (nextRate < currentRate && daysToNext <= 60 && daysToNext > 0) {
        const savings = (currentRate - nextRate) * asset.currentValue * 0.05;
        suggestions.push({
          type: "fixed_income_timing",
          title: `Aguarde ${daysToNext} dias para menor aliquota`,
          description: `${asset.ticker}: se aguardar mais ${daysToNext} dias, a aliquota cai de ${(currentRate * 100).toFixed(1)}% para ${(nextRate * 100).toFixed(1)}%.`,
          estimatedSavingsBrl: savings,
          actionRequired: `Mantenha ${asset.ticker} por mais ${daysToNext} dias.`,
          urgency: daysToNext <= 7 ? "immediate" : "this_month",
        });
      }
    }
  }

  const totalDarf = params.taxResults.reduce((s, r) => s + r.impostoAPagar, 0);
  if (totalDarf > 0 && totalDarf < DARF_VALOR_MINIMO) {
    suggestions.push({
      type: "darf_minimum",
      title: "DARF abaixo do minimo",
      description: `O imposto deste mes (R$ ${totalDarf.toFixed(2)}) e inferior ao minimo de R$ ${DARF_VALOR_MINIMO.toFixed(2)} para emissao de DARF. O valor sera acumulado para o proximo mes.`,
      estimatedSavingsBrl: 0,
      actionRequired: "Nenhuma acao necessaria. O valor sera somado ao DARF do proximo mes.",
      urgency: "this_month",
    });
  }

  return suggestions.sort((a, b) => {
    const order: Record<string, number> = { immediate: 0, this_month: 1, this_quarter: 2, year_end: 3 };
    return (order[a.urgency] ?? 4) - (order[b.urgency] ?? 4);
  });
}
