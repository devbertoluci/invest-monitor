import type { AssetData, AssetProfile, IndicatorResult, PillarScore, IndicatorWeight } from "./types";

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, val));
}

function seededRandom(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs((Math.sin(hash) * 10000) % 1);
}

function estimateIndicatorValue(
  indicatorName: string,
  data: AssetData,
  profile: AssetProfile
): number {
  const { returnPct, currentPrice, averagePrice, ticker, assetType, totalInvested } = data;
  const priceRatio = currentPrice / (averagePrice || 1);
  const rand = seededRandom(ticker + indicatorName);

  switch (indicatorName) {
    case "rsi_14": {
      const base = 30 + (priceRatio - 0.7) * 66.67;
      return clamp(base + (rand - 0.5) * 10, 10, 90);
    }
    case "macd_crossover":
    case "mm20_mm50_cross":
    case "mm50_mm200_cross": {
      if (returnPct > 10) return 0.6 + rand * 0.3;
      if (returnPct < -10) return -(0.6 + rand * 0.3);
      return (rand - 0.5) * 0.4;
    }
    case "bollinger_position": {
      if (priceRatio > 1.2) return 0.85 + rand * 0.1;
      if (priceRatio < 0.85) return 0.1 + rand * 0.1;
      return 0.3 + rand * 0.4;
    }
    case "volume_trend":
    case "volume_anomaly":
    case "volume_profile": {
      if (Math.abs(returnPct) > 20) return 1.5 + rand * 0.5;
      return 0.8 + rand * 0.4;
    }
    case "adx_strength": {
      if (Math.abs(returnPct) > 15) return 28 + rand * 10;
      return 15 + rand * 15;
    }
    case "atr_volatility":
    case "volatility_30d": {
      return Math.abs(returnPct) * 0.8 + rand * 5;
    }
    case "support_resistance_proximity": {
      return priceRatio > 1 ? 0.3 + rand * 0.3 : -0.3 - rand * 0.3;
    }
    case "p_l_ratio":
    case "pe_ratio_vs_sector": {
      if (returnPct > 15) return 0.7 + rand * 0.3;
      if (returnPct < -10) return 1.6 + rand * 0.5;
      return 0.9 + rand * 0.4;
    }
    case "p_vp_ratio":
    case "p_vp_patrimonial": {
      if (priceRatio > 1.3) return 1.8 + rand * 0.5;
      if (priceRatio < 0.9) return 0.7 + rand * 0.3;
      return 0.95 + rand * 0.3;
    }
    case "peg_ratio": {
      if (returnPct > 20) return 0.8 + rand * 0.3;
      return 1.2 + rand * 0.8;
    }
    case "roe": {
      if (assetType === "ACAO_US") return 12 + rand * 15;
      return 10 + rand * 12;
    }
    case "dividend_yield":
    case "dividend_yield_mensal": {
      if (assetType === "FII") return 0.5 + rand * 0.5;
      return 2 + rand * 6;
    }
    case "divida_patrimonio":
    case "debt_to_equity": {
      return 0.3 + rand * 1.2;
    }
    case "crescimento_receita_yoy":
    case "revenue_growth_yoy": {
      if (returnPct > 15) return 8 + rand * 15;
      if (returnPct < -10) return -8 + rand * 5;
      return rand * 12 - 2;
    }
    case "free_cash_flow_yield": {
      return 1 + rand * 6;
    }
    case "earnings_surprise_trend": {
      if (returnPct > 10) return 3 + rand * 5;
      if (returnPct < -10) return -6 + rand * 3;
      return rand * 4 - 1;
    }
    case "vacancia_fisica": {
      return 3 + rand * 15;
    }
    case "dy_consistency_12m": {
      if (returnPct > 0) return 70 + rand * 25;
      return 40 + rand * 30;
    }
    case "qtd_imoveis": {
      return 2 + Math.floor(rand * 12);
    }
    case "dy_vs_selic_spread": {
      return 0.5 + rand * 4;
    }
    case "mm20_price_distance": {
      return (priceRatio - 1) * 100;
    }
    case "ibovespa_trend_30d":
    case "ifix_trend_30d":
    case "sp500_trend_30d":
    case "index_trend_30d": {
      return -3 + rand * 8;
    }
    case "sector_momentum":
    case "segment_trend":
    case "sector_rotation": {
      return -2 + rand * 5;
    }
    case "foreign_flow":
    case "etf_inflow_outflow": {
      return rand > 0.5 ? 1 : -1;
    }
    case "vix_level": {
      return 12 + rand * 25;
    }
    case "sector_etf_flow":
    case "analyst_consensus_change": {
      return rand > 0.5 ? 0.5 : -0.5;
    }
    case "selic_direction": {
      return rand > 0.6 ? -1 : 1;
    }
    case "ipca_trend":
    case "igpm_trend":
    case "inflation_trend": {
      return rand > 0.5 ? -1 : 1;
    }
    case "cambio_brl_usd":
    case "cambio_brl_usd_impact":
    case "currency_impact": {
      return rand > 0.5 ? 1 : -1;
    }
    case "risco_pais_embi": {
      return 180 + rand * 200;
    }
    case "curva_juros_futuros": {
      return rand > 0.5 ? 1 : -1;
    }
    case "fed_rate_direction": {
      return rand > 0.6 ? -1 : 1;
    }
    case "us_10y_yield_trend":
    case "dxy_trend": {
      return rand > 0.5 ? 1 : -1;
    }
    case "fiscal_risk": {
      return rand > 0.5 ? -1 : 1;
    }
    case "global_growth_outlook": {
      return rand > 0.5 ? 1 : -1;
    }
    case "exchange_netflow": {
      return rand > 0.5 ? -1 : 1;
    }
    case "active_addresses_trend": {
      return -5 + rand * 15;
    }
    case "whale_accumulation": {
      return rand > 0.5 ? 1 : -1;
    }
    case "mvrv_ratio": {
      return 0.8 + rand * 3;
    }
    case "funding_rate": {
      return -0.02 + rand * 0.08;
    }
    case "fear_greed_index": {
      if (returnPct > 20) return 60 + rand * 30;
      if (returnPct < -15) return 10 + rand * 25;
      return 30 + rand * 40;
    }
    case "btc_dominance_trend":
    case "social_volume":
    case "google_trends":
    case "market_cap_rank_change": {
      return rand > 0.5 ? 1 : -1;
    }
    case "sp500_correlation": {
      return 0.3 + rand * 0.5;
    }
    case "regulatory_risk_score": {
      return rand > 0.7 ? -1 : 1;
    }
    case "expense_ratio": {
      return 0.1 + rand * 0.7;
    }
    case "aum_trend": {
      return -3 + rand * 12;
    }
    case "benchmark_performance": {
      return returnPct * 0.8 + (rand - 0.5) * 5;
    }
    case "liquidity_spread": {
      return 0.02 + rand * 0.25;
    }
    case "tracking_error": {
      return rand * 2;
    }
    case "price_vs_par": {
      return priceRatio * 0.95 + rand * 0.1;
    }
    case "yield_to_maturity_trend": {
      return rand > 0.5 ? 1 : -1;
    }
    case "credit_rating": {
      return 4 + Math.floor(rand * 6);
    }
    case "yield_spread_vs_treasury": {
      return 0.5 + rand * 3;
    }
    case "issuer_financial_health": {
      return 40 + rand * 50;
    }
    case "maturity_duration_risk": {
      return rand > 0.5 ? -1 : 1;
    }
    case "fixed_income_fund_flow":
    case "credit_spread_trend": {
      return rand > 0.5 ? 1 : -1;
    }
    default:
      return rand > 0.5 ? 1 : -1;
  }
}

function scoreIndicator(
  indicator: IndicatorWeight,
  rawValue: number,
  data: AssetData
): IndicatorResult {
  let score: number;
  let signal: "bullish" | "bearish" | "neutral";
  let reason: string;

  const { bullishThreshold, bearishThreshold, inverted, name } = indicator;

  if (bullishThreshold === 0 && bearishThreshold === 0) {
    if (rawValue > 0) {
      score = 60 + Math.min(rawValue * 10, 30);
      signal = "bullish";
    } else if (rawValue < 0) {
      score = 40 - Math.min(Math.abs(rawValue) * 10, 30);
      signal = "bearish";
    } else {
      score = 50;
      signal = "neutral";
    }
  } else if (inverted) {
    if (rawValue <= bullishThreshold) {
      const range = bearishThreshold - bullishThreshold;
      const normalized = range > 0 ? (bearishThreshold - rawValue) / range : 1;
      score = 60 + clamp(normalized * 30, 0, 30);
      signal = "bullish";
    } else if (rawValue >= bearishThreshold) {
      const overshoot = rawValue - bearishThreshold;
      score = Math.max(10, 30 - overshoot * 5);
      signal = "bearish";
    } else {
      const range = bearishThreshold - bullishThreshold;
      const position = range > 0 ? (rawValue - bullishThreshold) / range : 0.5;
      score = 60 - position * 20;
      signal = "neutral";
    }
  } else {
    if (rawValue >= bullishThreshold) {
      const overshoot = rawValue - bullishThreshold;
      const range = bullishThreshold - bearishThreshold || 1;
      score = 60 + clamp((overshoot / range) * 30, 0, 30);
      signal = "bullish";
    } else if (rawValue <= bearishThreshold) {
      const undershoot = bearishThreshold - rawValue;
      const range = bullishThreshold - bearishThreshold || 1;
      score = Math.max(10, 30 - (undershoot / range) * 20);
      signal = "bearish";
    } else {
      const range = bullishThreshold - bearishThreshold;
      const position = range > 0 ? (rawValue - bearishThreshold) / range : 0.5;
      score = 35 + position * 25;
      signal = "neutral";
    }
  }

  score = clamp(score);

  const readableName = name.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  if (signal === "bullish") {
    reason = `${readableName}: sinal positivo (${typeof rawValue === 'number' ? rawValue.toFixed(2) : rawValue})`;
  } else if (signal === "bearish") {
    reason = `${readableName}: sinal negativo (${typeof rawValue === 'number' ? rawValue.toFixed(2) : rawValue})`;
  } else {
    reason = `${readableName}: zona neutra (${typeof rawValue === 'number' ? rawValue.toFixed(2) : rawValue})`;
  }

  return { name, value: rawValue, score, signal, reason };
}

export function computePillarScore(
  pillarName: string,
  pillarConfig: { name: string; indicators: IndicatorWeight[] },
  data: AssetData,
  profile: AssetProfile
): PillarScore {
  const enabledIndicators = pillarConfig.indicators.filter(i => i.enabled);
  const totalWeight = enabledIndicators.reduce((s, i) => s + i.weight, 0);

  let weightedSum = 0;
  const indicatorsDetail: IndicatorResult[] = [];

  for (const indicator of enabledIndicators) {
    const rawValue = estimateIndicatorValue(indicator.name, data, profile);
    const result = scoreIndicator(indicator, rawValue, data);
    indicatorsDetail.push(result);

    const normalizedWeight = totalWeight > 0 ? indicator.weight / totalWeight : 0;
    weightedSum += result.score * normalizedWeight;
  }

  return {
    name: pillarConfig.name,
    score: Math.round(clamp(weightedSum) * 100) / 100,
    weight: 0,
    weightedScore: 0,
    indicatorsDetail,
  };
}

export function computeAllPillarScores(
  profile: AssetProfile,
  data: AssetData
): Record<string, PillarScore> {
  const results: Record<string, PillarScore> = {};
  for (const [pillarName, pillarConfig] of Object.entries(profile.pillars)) {
    results[pillarName] = computePillarScore(pillarName, pillarConfig, data, profile);
  }
  return results;
}

export function generateReasons(
  aggregated: { pillarScores: Record<string, PillarScore>; recommendation: string; finalScore: number },
  data: AssetData
): { reasons: string[]; risks: string[] } {
  const reasons: string[] = [];
  const risks: string[] = [];

  for (const [, pillar] of Object.entries(aggregated.pillarScores)) {
    const bullish = pillar.indicatorsDetail.filter(i => i.signal === "bullish");
    const bearish = pillar.indicatorsDetail.filter(i => i.signal === "bearish");

    for (const b of bullish.slice(0, 2)) {
      reasons.push(b.reason);
    }
    for (const b of bearish.slice(0, 2)) {
      risks.push(b.reason);
    }
  }

  if (data.returnPct > 20) {
    reasons.push(`Retorno positivo expressivo de ${data.returnPct.toFixed(1)}%`);
  } else if (data.returnPct > 5) {
    reasons.push(`Retorno positivo de ${data.returnPct.toFixed(1)}%`);
  }

  if (data.returnPct < -10) {
    risks.push(`Queda de ${Math.abs(data.returnPct).toFixed(1)}% sobre o preço médio`);
  }

  if (data.totalInvested > 50000) {
    risks.push("Concentração elevada neste ativo");
  }

  return {
    reasons: reasons.slice(0, 5),
    risks: risks.slice(0, 5),
  };
}
