import type { SaleTransaction, TaxCalculationResult } from "./types";
import {
  ACOES_BR_ALIQUOTA_SWING_TRADE,
  ACOES_BR_ALIQUOTA_DAY_TRADE,
  ACOES_BR_ISENCAO_MENSAL_VENDAS,
  ACOES_BR_IRRF_SWING_TRADE,
  ACOES_BR_IRRF_DAY_TRADE,
  FII_ALIQUOTA_GANHO_CAPITAL,
  ETF_ALIQUOTA_RENDA_VARIAVEL,
  CRIPTO_ALIQUOTA,
  CRIPTO_ISENCAO_MENSAL_VENDAS,
  CRIPTO_TABELA_PROGRESSIVA,
  ACOES_US_ALIQUOTA_GANHO_CAPITAL,
  ACOES_US_ISENCAO_MENSAL_VENDAS,
  RENDA_FIXA_TABELA_REGRESSIVA,
  RENDA_FIXA_TIPOS_ISENTOS,
} from "./constants";

function fmt(v: number): string {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function makeBaseResult(sale: SaleTransaction): TaxCalculationResult {
  return {
    transaction: sale,
    isExempt: false,
    prejuizoCompensado: 0,
    prejuizoRestanteApos: 0,
    lucroTributavel: 0,
    aliquota: 0,
    impostoDevido: 0,
    irrfRetido: 0,
    impostoAPagar: 0,
    lucroLiquidoPosImposto: sale.netProfit,
    effectiveTaxRate: 0,
    interpretation: "",
  };
}

export function calculateAcoesBR(
  sale: SaleTransaction,
  monthlySalesTotal: number,
  prejuizoAcumuladoSwing: number,
  prejuizoAcumuladoDay: number,
): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (sale.operationType === "swing_trade" && monthlySalesTotal <= ACOES_BR_ISENCAO_MENSAL_VENDAS) {
    r.isExempt = true;
    r.exemptionReason = `Vendas de acoes no mes totalizaram R$ ${fmt(monthlySalesTotal)}, abaixo do limite de R$ ${fmt(ACOES_BR_ISENCAO_MENSAL_VENDAS)}.`;
    r.lucroLiquidoPosImposto = sale.netProfit;
    r.interpretation = `Operacao ISENTA de IR. Lucro liquido: R$ ${fmt(sale.netProfit)}.`;
    return r;
  }

  if (sale.netProfit <= 0) {
    r.lucroTributavel = 0;
    r.interpretation = `Operacao com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}. Valor sera acumulado para compensacao em operacoes futuras do mesmo tipo (${sale.operationType}).`;
    return r;
  }

  let lucro = sale.netProfit;
  let compensavel = 0;
  const prejAcum = sale.operationType === "swing_trade" ? prejuizoAcumuladoSwing : prejuizoAcumuladoDay;

  if (prejAcum < 0) {
    compensavel = Math.min(lucro, Math.abs(prejAcum));
    lucro -= compensavel;
    r.prejuizoCompensado = compensavel;
    r.prejuizoRestanteApos = prejAcum + compensavel;
  }

  r.lucroTributavel = lucro;
  r.aliquota = sale.operationType === "swing_trade" ? ACOES_BR_ALIQUOTA_SWING_TRADE : ACOES_BR_ALIQUOTA_DAY_TRADE;
  r.impostoDevido = r.lucroTributavel * r.aliquota;

  if (sale.operationType === "swing_trade") {
    r.irrfRetido = sale.totalSaleValue * ACOES_BR_IRRF_SWING_TRADE;
  } else {
    r.irrfRetido = Math.max(0, sale.netProfit) * ACOES_BR_IRRF_DAY_TRADE;
  }

  r.impostoAPagar = Math.max(0, r.impostoDevido - r.irrfRetido);
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoAPagar;
  r.effectiveTaxRate = sale.netProfit > 0 ? (r.impostoAPagar / sale.netProfit) * 100 : 0;

  const parts = [`Lucro bruto: R$ ${fmt(sale.netProfit)}.`];
  if (compensavel > 0) parts.push(`Prejuizo compensado: R$ ${fmt(compensavel)}.`);
  parts.push(`Lucro tributavel: R$ ${fmt(r.lucroTributavel)}.`);
  parts.push(`Aliquota: ${(r.aliquota * 100).toFixed(0)}% (${sale.operationType}).`);
  parts.push(`IR devido: R$ ${fmt(r.impostoDevido)}.`);
  if (r.irrfRetido > 0) parts.push(`IRRF retido na fonte: R$ ${fmt(r.irrfRetido)}.`);
  parts.push(`IR a pagar via DARF: R$ ${fmt(r.impostoAPagar)}.`);
  parts.push(`Lucro liquido final: R$ ${fmt(r.lucroLiquidoPosImposto)} (taxa efetiva: ${r.effectiveTaxRate.toFixed(1)}%).`);
  r.interpretation = parts.join(" ");

  return r;
}

export function calculateFII(
  sale: SaleTransaction,
  prejuizoAcumuladoFii: number,
): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (sale.netProfit <= 0) {
    r.interpretation = `Venda de ${sale.ticker} com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}. Valor acumulado para compensar lucros futuros em FIIs.`;
    return r;
  }

  let lucro = sale.netProfit;
  let compensavel = 0;
  if (prejuizoAcumuladoFii < 0) {
    compensavel = Math.min(lucro, Math.abs(prejuizoAcumuladoFii));
    lucro -= compensavel;
    r.prejuizoCompensado = compensavel;
    r.prejuizoRestanteApos = prejuizoAcumuladoFii + compensavel;
  }

  r.lucroTributavel = lucro;
  r.aliquota = FII_ALIQUOTA_GANHO_CAPITAL;
  r.impostoDevido = lucro * r.aliquota;
  r.impostoAPagar = r.impostoDevido;
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoAPagar;
  r.effectiveTaxRate = sale.netProfit > 0 ? (r.impostoAPagar / sale.netProfit) * 100 : 0;

  r.interpretation = `Venda de FII ${sale.ticker}: lucro de R$ ${fmt(sale.netProfit)}. FIIs nao possuem isencao de R$ 20.000. ${compensavel > 0 ? `Prejuizo compensado: R$ ${fmt(compensavel)}. ` : ""}Aliquota: 20%. IR a pagar: R$ ${fmt(r.impostoAPagar)}. Lucro liquido: R$ ${fmt(r.lucroLiquidoPosImposto)}.`;

  return r;
}

export function calculateETF(sale: SaleTransaction): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (sale.netProfit <= 0) {
    r.interpretation = `Venda de ETF ${sale.ticker} com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}.`;
    return r;
  }

  r.lucroTributavel = sale.netProfit;
  r.aliquota = ETF_ALIQUOTA_RENDA_VARIAVEL;
  r.impostoDevido = sale.netProfit * r.aliquota;
  r.impostoAPagar = r.impostoDevido;
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoAPagar;
  r.effectiveTaxRate = (r.impostoAPagar / sale.netProfit) * 100;

  r.interpretation = `Venda de ETF ${sale.ticker}: lucro de R$ ${fmt(sale.netProfit)}. ETFs nao possuem isencao. Aliquota: 15%. IR a pagar: R$ ${fmt(r.impostoAPagar)}. Lucro liquido: R$ ${fmt(r.lucroLiquidoPosImposto)}.`;

  return r;
}

export function calculateCripto(
  sale: SaleTransaction,
  monthlySalesTotalCripto: number,
  prejuizoAcumuladoCripto: number,
): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (monthlySalesTotalCripto <= CRIPTO_ISENCAO_MENSAL_VENDAS) {
    r.isExempt = true;
    r.exemptionReason = `Vendas de criptoativos no mes totalizaram R$ ${fmt(monthlySalesTotalCripto)}, abaixo do limite de R$ ${fmt(CRIPTO_ISENCAO_MENSAL_VENDAS)}.`;
    r.lucroLiquidoPosImposto = sale.netProfit;
    r.interpretation = `Operacao ISENTA de IR. Lucro liquido: R$ ${fmt(sale.netProfit)}.`;
    return r;
  }

  if (sale.netProfit <= 0) {
    r.interpretation = `Venda de cripto ${sale.ticker} com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}. Valor acumulado para compensacao futura.`;
    return r;
  }

  let lucro = sale.netProfit;
  let compensavel = 0;
  if (prejuizoAcumuladoCripto < 0) {
    compensavel = Math.min(lucro, Math.abs(prejuizoAcumuladoCripto));
    lucro -= compensavel;
    r.prejuizoCompensado = compensavel;
    r.prejuizoRestanteApos = prejuizoAcumuladoCripto + compensavel;
  }

  r.lucroTributavel = lucro;

  let aliquota = CRIPTO_ALIQUOTA;
  for (const [limit, rate] of CRIPTO_TABELA_PROGRESSIVA) {
    if (lucro <= limit) {
      aliquota = rate;
      break;
    }
  }

  r.aliquota = aliquota;
  r.impostoDevido = lucro * aliquota;
  r.impostoAPagar = r.impostoDevido;
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoAPagar;
  r.effectiveTaxRate = (r.impostoAPagar / sale.netProfit) * 100;

  r.interpretation = `Venda de cripto ${sale.ticker}: lucro de R$ ${fmt(sale.netProfit)}. ${compensavel > 0 ? `Prejuizo compensado: R$ ${fmt(compensavel)}. ` : ""}Aliquota: ${(aliquota * 100).toFixed(1)}%. IR a pagar: R$ ${fmt(r.impostoAPagar)}. Lucro liquido: R$ ${fmt(r.lucroLiquidoPosImposto)}.`;

  return r;
}

export function calculateAcoesUS(
  sale: SaleTransaction,
  monthlySalesTotal: number,
): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (monthlySalesTotal <= ACOES_US_ISENCAO_MENSAL_VENDAS) {
    r.isExempt = true;
    r.exemptionReason = `Vendas de acoes US no mes totalizaram R$ ${fmt(monthlySalesTotal)}, abaixo do limite de R$ ${fmt(ACOES_US_ISENCAO_MENSAL_VENDAS)}.`;
    r.lucroLiquidoPosImposto = sale.netProfit;
    r.interpretation = `Operacao ISENTA de IR. Lucro liquido: R$ ${fmt(sale.netProfit)}.`;
    return r;
  }

  if (sale.netProfit <= 0) {
    r.interpretation = `Venda de acao US ${sale.ticker} com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}.`;
    return r;
  }

  r.lucroTributavel = sale.netProfit;
  r.aliquota = ACOES_US_ALIQUOTA_GANHO_CAPITAL;
  r.impostoDevido = sale.netProfit * r.aliquota;
  r.impostoAPagar = r.impostoDevido;
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoAPagar;
  r.effectiveTaxRate = (r.impostoAPagar / sale.netProfit) * 100;

  r.interpretation = `Venda de acao US ${sale.ticker}: lucro de R$ ${fmt(sale.netProfit)}. Aliquota: 15%. IR a pagar: R$ ${fmt(r.impostoAPagar)}. Lucro liquido: R$ ${fmt(r.lucroLiquidoPosImposto)}.`;

  return r;
}

export function calculateRendaFixa(
  sale: SaleTransaction,
  subType?: string,
): TaxCalculationResult {
  const r = makeBaseResult(sale);

  if (subType && RENDA_FIXA_TIPOS_ISENTOS.includes(subType.toUpperCase())) {
    r.isExempt = true;
    r.exemptionReason = `${subType} e isento de Imposto de Renda.`;
    r.lucroLiquidoPosImposto = sale.netProfit;
    r.interpretation = `Rendimento de ${subType} ISENTO de IR. Lucro liquido: R$ ${fmt(sale.netProfit)}.`;
    return r;
  }

  if (sale.netProfit <= 0) {
    r.interpretation = `Resgate de renda fixa com prejuizo de R$ ${fmt(Math.abs(sale.netProfit))}.`;
    return r;
  }

  const days = sale.holdingDays || 0;
  let aliquota = 0.15;
  for (const [limit, rate] of RENDA_FIXA_TABELA_REGRESSIVA) {
    if (days <= limit) {
      aliquota = rate;
      break;
    }
  }

  r.lucroTributavel = sale.netProfit;
  r.aliquota = aliquota;
  r.impostoDevido = sale.netProfit * aliquota;
  r.irrfRetido = r.impostoDevido;
  r.impostoAPagar = 0;
  r.lucroLiquidoPosImposto = sale.netProfit - r.impostoDevido;
  r.effectiveTaxRate = (r.impostoDevido / sale.netProfit) * 100;

  r.interpretation = `Resgate de renda fixa ${sale.ticker}: lucro de R$ ${fmt(sale.netProfit)}. Prazo: ${days} dias. Aliquota regressiva: ${(aliquota * 100).toFixed(1)}%. IR retido na fonte: R$ ${fmt(r.impostoDevido)}. Lucro liquido: R$ ${fmt(r.lucroLiquidoPosImposto)}.`;

  return r;
}
