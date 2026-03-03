import type { AssetProfile, IndicatorWeight } from "./types";

function ind(name: string, weight: number, bullish: number, bearish: number, inverted = false): IndicatorWeight {
  return { name, weight, bullishThreshold: bullish, bearishThreshold: bearish, enabled: true, inverted };
}

export const ACAO_BR_PROFILE: AssetProfile = {
  assetClass: "ACAO_BR",
  pillars: {
    technical: {
      name: "Análise Técnica",
      baseWeight: 0.30,
      indicators: [
        ind("rsi_14", 0.25, 40, 70),
        ind("macd_crossover", 0.20, 0, 0),
        ind("mm20_mm50_cross", 0.20, 0, 0),
        ind("bollinger_position", 0.15, 0.2, 0.8),
        ind("volume_trend", 0.10, 1.2, 0.8),
        ind("adx_strength", 0.10, 25, 20),
      ],
    },
    fundamental: {
      name: "Análise Fundamentalista",
      baseWeight: 0.35,
      indicators: [
        ind("p_l_ratio", 0.20, 0.8, 1.5, true),
        ind("p_vp_ratio", 0.15, 1.0, 2.5, true),
        ind("roe", 0.20, 15, 8),
        ind("dividend_yield", 0.15, 6, 2),
        ind("divida_patrimonio", 0.15, 0.5, 1.5, true),
        ind("crescimento_receita_yoy", 0.15, 10, -5),
      ],
    },
    sentiment: {
      name: "Sentimento e Contexto",
      baseWeight: 0.15,
      indicators: [
        ind("ibovespa_trend_30d", 0.40, 2, -3),
        ind("sector_momentum", 0.35, 1, -2),
        ind("foreign_flow", 0.25, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macroeconômico",
      baseWeight: 0.20,
      indicators: [
        ind("selic_direction", 0.35, 0, 0),
        ind("ipca_trend", 0.25, 0, 0),
        ind("cambio_brl_usd", 0.20, 0, 0),
        ind("risco_pais_embi", 0.20, 200, 350, true),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_15pct",
    "take_profit_50pct",
    "negative_return_6months",
    "company_fraud_alert",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.20, fundamental: 0.45, sentiment: 0.10, macro: 0.25 },
    MODERADO: { technical: 0.30, fundamental: 0.35, sentiment: 0.15, macro: 0.20 },
    AGRESSIVO: { technical: 0.45, fundamental: 0.25, sentiment: 0.15, macro: 0.15 },
  },
};

export const ACAO_US_PROFILE: AssetProfile = {
  assetClass: "ACAO_US",
  pillars: {
    technical: {
      name: "Análise Técnica",
      baseWeight: 0.30,
      indicators: [
        ind("rsi_14", 0.20, 40, 70),
        ind("macd_crossover", 0.20, 0, 0),
        ind("mm50_mm200_cross", 0.20, 0, 0),
        ind("bollinger_position", 0.15, 0.2, 0.8),
        ind("volume_trend", 0.15, 1.3, 0.7),
        ind("atr_volatility", 0.10, 0, 0),
      ],
    },
    fundamental: {
      name: "Análise Fundamentalista",
      baseWeight: 0.35,
      indicators: [
        ind("pe_ratio_vs_sector", 0.20, 0.8, 1.5, true),
        ind("peg_ratio", 0.15, 1.0, 2.0, true),
        ind("roe", 0.15, 18, 10),
        ind("free_cash_flow_yield", 0.15, 5, 1),
        ind("revenue_growth_yoy", 0.15, 12, -3),
        ind("debt_to_equity", 0.10, 0.5, 2.0, true),
        ind("earnings_surprise_trend", 0.10, 2, -5),
      ],
    },
    sentiment: {
      name: "Sentimento de Mercado US",
      baseWeight: 0.15,
      indicators: [
        ind("sp500_trend_30d", 0.30, 2, -3),
        ind("vix_level", 0.25, 15, 30, true),
        ind("sector_etf_flow", 0.25, 0, 0),
        ind("analyst_consensus_change", 0.20, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macro US",
      baseWeight: 0.20,
      indicators: [
        ind("fed_rate_direction", 0.30, 0, 0),
        ind("us_10y_yield_trend", 0.25, 0, 0),
        ind("dxy_trend", 0.20, 0, 0),
        ind("cambio_brl_usd_impact", 0.25, 0, 0),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_15pct",
    "take_profit_50pct",
    "negative_return_6months",
    "earnings_miss_consecutive",
    "cambio_loss_override",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.20, fundamental: 0.45, sentiment: 0.10, macro: 0.25 },
    MODERADO: { technical: 0.30, fundamental: 0.35, sentiment: 0.15, macro: 0.20 },
    AGRESSIVO: { technical: 0.40, fundamental: 0.25, sentiment: 0.20, macro: 0.15 },
  },
};

export const FII_PROFILE: AssetProfile = {
  assetClass: "FII",
  pillars: {
    technical: {
      name: "Análise Técnica",
      baseWeight: 0.15,
      indicators: [
        ind("rsi_14", 0.40, 35, 65),
        ind("mm20_price_distance", 0.30, -3, 5),
        ind("volume_anomaly", 0.30, 1.5, 0.5),
      ],
    },
    fundamental: {
      name: "Análise Fundamentalista FII",
      baseWeight: 0.50,
      indicators: [
        ind("dividend_yield_mensal", 0.25, 0.75, 0.45),
        ind("p_vp_patrimonial", 0.20, 0.95, 1.15, true),
        ind("vacancia_fisica", 0.20, 5, 15, true),
        ind("dy_consistency_12m", 0.15, 80, 50),
        ind("qtd_imoveis", 0.10, 5, 1),
        ind("dy_vs_selic_spread", 0.10, 3, 0.5),
      ],
    },
    sentiment: {
      name: "Sentimento Setor Imobiliário",
      baseWeight: 0.10,
      indicators: [
        ind("ifix_trend_30d", 0.50, 1, -2),
        ind("segment_trend", 0.50, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macro para FIIs",
      baseWeight: 0.25,
      indicators: [
        ind("selic_direction", 0.40, 0, 0),
        ind("curva_juros_futuros", 0.30, 0, 0),
        ind("ipca_trend", 0.15, 0, 0),
        ind("igpm_trend", 0.15, 0, 0),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_15pct",
    "dy_drop_30pct",
    "vacancia_critica_30pct",
    "gestora_red_flag",
    "single_tenant_risk",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.10, fundamental: 0.55, sentiment: 0.05, macro: 0.30 },
    MODERADO: { technical: 0.15, fundamental: 0.50, sentiment: 0.10, macro: 0.25 },
    AGRESSIVO: { technical: 0.25, fundamental: 0.40, sentiment: 0.15, macro: 0.20 },
  },
};

export const CRIPTO_PROFILE: AssetProfile = {
  assetClass: "CRIPTO",
  pillars: {
    technical: {
      name: "Análise Técnica Cripto",
      baseWeight: 0.30,
      indicators: [
        ind("rsi_14", 0.20, 35, 75),
        ind("macd_crossover", 0.15, 0, 0),
        ind("mm50_mm200_cross", 0.20, 0, 0),
        ind("volatility_30d", 0.15, 0, 0),
        ind("support_resistance_proximity", 0.15, 0, 0),
        ind("volume_profile", 0.15, 0, 0),
      ],
    },
    onchain: {
      name: "Métricas On-Chain",
      baseWeight: 0.25,
      indicators: [
        ind("exchange_netflow", 0.30, 0, 0),
        ind("active_addresses_trend", 0.20, 5, -10),
        ind("whale_accumulation", 0.20, 0, 0),
        ind("mvrv_ratio", 0.15, 1.0, 3.5, true),
        ind("funding_rate", 0.15, -0.01, 0.05, true),
      ],
    },
    sentiment: {
      name: "Sentimento Cripto",
      baseWeight: 0.30,
      indicators: [
        ind("fear_greed_index", 0.30, 25, 75, true),
        ind("btc_dominance_trend", 0.20, 0, 0),
        ind("social_volume", 0.15, 0, 0),
        ind("google_trends", 0.15, 0, 0),
        ind("market_cap_rank_change", 0.20, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macro Cripto",
      baseWeight: 0.15,
      indicators: [
        ind("dxy_trend", 0.35, 0, 0),
        ind("fed_rate_direction", 0.30, 0, 0),
        ind("sp500_correlation", 0.20, 0, 0),
        ind("regulatory_risk_score", 0.15, 0, 0),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_25pct",
    "take_profit_100pct",
    "exchange_hack_alert",
    "regulatory_ban",
    "stablecoin_depeg",
    "network_congestion_critical",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.20, onchain: 0.20, sentiment: 0.25, macro: 0.35 },
    MODERADO: { technical: 0.30, onchain: 0.25, sentiment: 0.30, macro: 0.15 },
    AGRESSIVO: { technical: 0.35, onchain: 0.30, sentiment: 0.25, macro: 0.10 },
  },
};

export const ETF_PROFILE: AssetProfile = {
  assetClass: "ETF",
  pillars: {
    technical: {
      name: "Análise Técnica",
      baseWeight: 0.25,
      indicators: [
        ind("rsi_14", 0.25, 40, 65),
        ind("macd_crossover", 0.20, 0, 0),
        ind("mm50_mm200_cross", 0.20, 0, 0),
        ind("volume_trend", 0.20, 1.2, 0.8),
        ind("tracking_error", 0.15, 0, 0),
      ],
    },
    fundamental: {
      name: "Análise do ETF",
      baseWeight: 0.35,
      indicators: [
        ind("expense_ratio", 0.25, 0.3, 0.8, true),
        ind("aum_trend", 0.20, 5, -5),
        ind("dividend_yield", 0.20, 3, 0.5),
        ind("benchmark_performance", 0.20, 0, -5),
        ind("liquidity_spread", 0.15, 0.05, 0.3, true),
      ],
    },
    sentiment: {
      name: "Sentimento de Mercado",
      baseWeight: 0.15,
      indicators: [
        ind("index_trend_30d", 0.40, 2, -3),
        ind("etf_inflow_outflow", 0.35, 0, 0),
        ind("sector_rotation", 0.25, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macroeconômico",
      baseWeight: 0.25,
      indicators: [
        ind("selic_direction", 0.30, 0, 0),
        ind("global_growth_outlook", 0.25, 0, 0),
        ind("inflation_trend", 0.25, 0, 0),
        ind("currency_impact", 0.20, 0, 0),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_15pct",
    "take_profit_50pct",
    "negative_return_6months",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.15, fundamental: 0.45, sentiment: 0.10, macro: 0.30 },
    MODERADO: { technical: 0.25, fundamental: 0.35, sentiment: 0.15, macro: 0.25 },
    AGRESSIVO: { technical: 0.35, fundamental: 0.30, sentiment: 0.15, macro: 0.20 },
  },
};

export const RENDA_FIXA_PROFILE: AssetProfile = {
  assetClass: "RENDA_FIXA",
  pillars: {
    technical: {
      name: "Análise de Preço",
      baseWeight: 0.10,
      indicators: [
        ind("price_vs_par", 0.50, 0.98, 1.05, true),
        ind("yield_to_maturity_trend", 0.50, 0, 0),
      ],
    },
    fundamental: {
      name: "Análise de Crédito",
      baseWeight: 0.40,
      indicators: [
        ind("credit_rating", 0.30, 7, 4),
        ind("yield_spread_vs_treasury", 0.25, 2, 0.5),
        ind("issuer_financial_health", 0.25, 70, 40),
        ind("maturity_duration_risk", 0.20, 0, 0),
      ],
    },
    sentiment: {
      name: "Fluxo de Renda Fixa",
      baseWeight: 0.10,
      indicators: [
        ind("fixed_income_fund_flow", 0.50, 0, 0),
        ind("credit_spread_trend", 0.50, 0, 0),
      ],
    },
    macro: {
      name: "Contexto Macro RF",
      baseWeight: 0.40,
      indicators: [
        ind("selic_direction", 0.35, 0, 0),
        ind("ipca_trend", 0.25, 0, 0),
        ind("curva_juros_futuros", 0.25, 0, 0),
        ind("fiscal_risk", 0.15, 0, 0),
      ],
    },
  },
  circuitBreakers: [
    "stop_loss_15pct",
    "credit_downgrade",
    "issuer_default_risk",
  ],
  riskAdjustments: {
    CONSERVADOR: { technical: 0.05, fundamental: 0.45, sentiment: 0.05, macro: 0.45 },
    MODERADO: { technical: 0.10, fundamental: 0.40, sentiment: 0.10, macro: 0.40 },
    AGRESSIVO: { technical: 0.15, fundamental: 0.35, sentiment: 0.15, macro: 0.35 },
  },
};

export const PROFILES: Record<string, AssetProfile> = {
  ACAO_BR: ACAO_BR_PROFILE,
  ACAO_US: ACAO_US_PROFILE,
  FII: FII_PROFILE,
  CRIPTO: CRIPTO_PROFILE,
  ETF: ETF_PROFILE,
  RENDA_FIXA: RENDA_FIXA_PROFILE,
};

export function getProfile(assetClass: string): AssetProfile {
  const profile = PROFILES[assetClass];
  if (!profile) {
    return ACAO_BR_PROFILE;
  }
  return profile;
}
