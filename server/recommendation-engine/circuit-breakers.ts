import type { CircuitBreakerResult, AssetData } from "./types";

function noTrigger(ruleId: string): CircuitBreakerResult {
  return { triggered: false, ruleId, forcedRecommendation: "MANTER", reason: "", severity: "" };
}

function checkStopLoss15(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -15) {
    return {
      triggered: true,
      ruleId: "stop_loss_15pct",
      forcedRecommendation: "RETIRAR",
      reason: `Ativo acumula perda de ${data.returnPct.toFixed(1)}% sobre o preço médio. Stop loss de proteção ativado em -15%.`,
      severity: "critical",
    };
  }
  return noTrigger("stop_loss_15pct");
}

function checkStopLoss25(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -25) {
    return {
      triggered: true,
      ruleId: "stop_loss_25pct",
      forcedRecommendation: "RETIRAR",
      reason: `Ativo acumula perda de ${data.returnPct.toFixed(1)}%. Stop loss para criptoativos ativado em -25%.`,
      severity: "critical",
    };
  }
  return noTrigger("stop_loss_25pct");
}

function checkTakeProfit50(data: AssetData): CircuitBreakerResult {
  if (data.returnPct >= 50) {
    return {
      triggered: true,
      ruleId: "take_profit_50pct",
      forcedRecommendation: "REBALANCEAR",
      reason: `Ativo acumula ganho de ${data.returnPct.toFixed(1)}%. Considere realização parcial de lucro.`,
      severity: "warning",
    };
  }
  return noTrigger("take_profit_50pct");
}

function checkTakeProfit100(data: AssetData): CircuitBreakerResult {
  if (data.returnPct >= 100) {
    return {
      triggered: true,
      ruleId: "take_profit_100pct",
      forcedRecommendation: "REBALANCEAR",
      reason: `Ativo acumula ganho de ${data.returnPct.toFixed(1)}%. Considere realização parcial — ganho acima de 100%.`,
      severity: "warning",
    };
  }
  return noTrigger("take_profit_100pct");
}

function checkNegativeReturn6m(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -10) {
    return {
      triggered: true,
      ruleId: "negative_return_6months",
      forcedRecommendation: "REBALANCEAR",
      reason: `Retorno negativo persistente de ${data.returnPct.toFixed(1)}%. Reavalie a posição.`,
      severity: "warning",
    };
  }
  return noTrigger("negative_return_6months");
}

function checkDyDrop(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -20 && data.assetType === "FII") {
    return {
      triggered: true,
      ruleId: "dy_drop_30pct",
      forcedRecommendation: "RETIRAR",
      reason: `FII com queda expressiva de ${Math.abs(data.returnPct).toFixed(0)}%. Dividend Yield possivelmente comprometido.`,
      severity: "critical",
    };
  }
  return noTrigger("dy_drop_30pct");
}

function checkVacancia(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -25 && data.assetType === "FII") {
    return {
      triggered: true,
      ruleId: "vacancia_critica_30pct",
      forcedRecommendation: "RETIRAR",
      reason: `FII com queda severa — possível vacância crítica impactando rendimentos.`,
      severity: "critical",
    };
  }
  return noTrigger("vacancia_critica_30pct");
}

function checkGestora(data: AssetData): CircuitBreakerResult {
  return noTrigger("gestora_red_flag");
}

function checkSingleTenant(data: AssetData): CircuitBreakerResult {
  return noTrigger("single_tenant_risk");
}

function checkEarningsMiss(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -12 && data.assetType === "ACAO_US") {
    return {
      triggered: true,
      ruleId: "earnings_miss_consecutive",
      forcedRecommendation: "REBALANCEAR",
      reason: `Ação US com queda expressiva de ${Math.abs(data.returnPct).toFixed(1)}% — possível impacto de resultados abaixo do esperado.`,
      severity: "warning",
    };
  }
  return noTrigger("earnings_miss_consecutive");
}

function checkCambioLoss(data: AssetData): CircuitBreakerResult {
  if (data.returnPct < -5 && data.assetType === "ACAO_US") {
    const priceRatio = data.currentPrice / (data.averagePrice || 1);
    if (priceRatio >= 0.98) {
      return {
        triggered: true,
        ruleId: "cambio_loss_override",
        forcedRecommendation: "REBALANCEAR",
        reason: `Ativo estável em USD mas com prejuízo em BRL pelo impacto cambial.`,
        severity: "warning",
      };
    }
  }
  return noTrigger("cambio_loss_override");
}

function checkCompanyFraud(data: AssetData): CircuitBreakerResult {
  return noTrigger("company_fraud_alert");
}

function checkExchangeHack(data: AssetData): CircuitBreakerResult {
  return noTrigger("exchange_hack_alert");
}

function checkRegulatoryBan(data: AssetData): CircuitBreakerResult {
  return noTrigger("regulatory_ban");
}

function checkStablecoinDepeg(data: AssetData): CircuitBreakerResult {
  return noTrigger("stablecoin_depeg");
}

function checkNetworkCongestion(data: AssetData): CircuitBreakerResult {
  return noTrigger("network_congestion_critical");
}

function checkCreditDowngrade(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -8 && data.assetType === "RENDA_FIXA") {
    return {
      triggered: true,
      ruleId: "credit_downgrade",
      forcedRecommendation: "REBALANCEAR",
      reason: `Título de renda fixa com queda de ${Math.abs(data.returnPct).toFixed(1)}% — possível rebaixamento de rating.`,
      severity: "warning",
    };
  }
  return noTrigger("credit_downgrade");
}

function checkIssuerDefault(data: AssetData): CircuitBreakerResult {
  if (data.returnPct <= -20 && data.assetType === "RENDA_FIXA") {
    return {
      triggered: true,
      ruleId: "issuer_default_risk",
      forcedRecommendation: "RETIRAR",
      reason: `Título com queda severa de ${Math.abs(data.returnPct).toFixed(1)}% — risco de default do emissor.`,
      severity: "critical",
    };
  }
  return noTrigger("issuer_default_risk");
}

const CHECKS: Record<string, (data: AssetData) => CircuitBreakerResult> = {
  stop_loss_15pct: checkStopLoss15,
  stop_loss_25pct: checkStopLoss25,
  take_profit_50pct: checkTakeProfit50,
  take_profit_100pct: checkTakeProfit100,
  negative_return_6months: checkNegativeReturn6m,
  dy_drop_30pct: checkDyDrop,
  vacancia_critica_30pct: checkVacancia,
  gestora_red_flag: checkGestora,
  single_tenant_risk: checkSingleTenant,
  earnings_miss_consecutive: checkEarningsMiss,
  cambio_loss_override: checkCambioLoss,
  company_fraud_alert: checkCompanyFraud,
  exchange_hack_alert: checkExchangeHack,
  regulatory_ban: checkRegulatoryBan,
  stablecoin_depeg: checkStablecoinDepeg,
  network_congestion_critical: checkNetworkCongestion,
  credit_downgrade: checkCreditDowngrade,
  issuer_default_risk: checkIssuerDefault,
};

export function checkCircuitBreakers(
  data: AssetData,
  profileRules: string[]
): CircuitBreakerResult | null {
  for (const ruleId of profileRules) {
    const checkFn = CHECKS[ruleId];
    if (!checkFn) {
      console.warn(`Circuit breaker "${ruleId}" not implemented — skipping.`);
      continue;
    }
    const result = checkFn(data);
    if (result.triggered) {
      return result;
    }
  }
  return null;
}
