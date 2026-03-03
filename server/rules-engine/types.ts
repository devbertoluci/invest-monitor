export const CONDITION_FIELDS = {
  current_price: { label: "Preco Atual", category: "price", type: "number" },
  average_price: { label: "Preco Medio", category: "price", type: "number" },
  return_pct: { label: "Retorno (%)", category: "price", type: "number" },
  price_change_1d_pct: { label: "Variacao 1D (%)", category: "price", type: "number" },
  price_change_7d_pct: { label: "Variacao 7D (%)", category: "price", type: "number" },
  price_change_30d_pct: { label: "Variacao 30D (%)", category: "price", type: "number" },
  dividend_yield: { label: "Dividend Yield (%)", category: "fundamental", type: "number" },
  dividend_yield_monthly: { label: "DY Mensal (%)", category: "fundamental", type: "number" },
  pe_ratio: { label: "P/L", category: "fundamental", type: "number" },
  pvp_ratio: { label: "P/VP", category: "fundamental", type: "number" },
  roe: { label: "ROE (%)", category: "fundamental", type: "number" },
  debt_to_equity: { label: "Divida/Patrimonio", category: "fundamental", type: "number" },
  revenue_growth: { label: "Crescimento Receita (%)", category: "fundamental", type: "number" },
  rsi_14: { label: "RSI (14)", category: "technical", type: "number" },
  macd_signal: { label: "MACD Signal", category: "technical", type: "number" },
  price_vs_mm20_pct: { label: "Preco vs MM20 (%)", category: "technical", type: "number" },
  price_vs_mm200_pct: { label: "Preco vs MM200 (%)", category: "technical", type: "number" },
  volatility_30d: { label: "Volatilidade 30D (%)", category: "technical", type: "number" },
  vacancia_pct: { label: "Vacancia (%)", category: "fii", type: "number" },
  dy_vs_selic_spread: { label: "DY vs Selic Spread", category: "fii", type: "number" },
  asset_weight_pct: { label: "Peso na Carteira (%)", category: "portfolio", type: "number" },
  sector_weight_pct: { label: "Peso do Setor (%)", category: "portfolio", type: "number" },
  portfolio_return_pct: { label: "Retorno da Carteira (%)", category: "portfolio", type: "number" },
  system_recommendation: { label: "Recomendacao do Sistema", category: "system", type: "string" },
  system_score: { label: "Score do Sistema", category: "system", type: "number" },
  system_confidence: { label: "Confianca do Sistema (%)", category: "system", type: "number" },
  asset_type: { label: "Tipo do Ativo", category: "meta", type: "string" },
  asset_sector: { label: "Setor do Ativo", category: "meta", type: "string" },
  holding_days: { label: "Dias em Carteira", category: "meta", type: "number" },
} as const;

export type ConditionFieldKey = keyof typeof CONDITION_FIELDS;

export const CONDITION_OPERATORS = {
  ">": { label: "maior que", numeric: true },
  ">=": { label: "maior ou igual a", numeric: true },
  "<": { label: "menor que", numeric: true },
  "<=": { label: "menor ou igual a", numeric: true },
  "==": { label: "igual a", numeric: false },
  "!=": { label: "diferente de", numeric: false },
  between: { label: "entre", numeric: true },
  not_between: { label: "fora de", numeric: true },
  in: { label: "um de", numeric: false },
  not_in: { label: "nenhum de", numeric: false },
  contains: { label: "contem", numeric: false },
} as const;

export type ConditionOperatorKey = keyof typeof CONDITION_OPERATORS;

export type LogicOperator = "AND" | "OR";

export type ActionType =
  | "override_recommendation"
  | "block_sell"
  | "block_buy"
  | "adjust_score"
  | "adjust_pillar_weight"
  | "send_alert"
  | "send_urgent_alert"
  | "add_note"
  | "tag_asset";

export const ACTION_TYPES: Record<ActionType, { label: string; description: string }> = {
  override_recommendation: { label: "Sobrescrever Recomendacao", description: "Forca MANTER, RETIRAR ou REBALANCEAR" },
  block_sell: { label: "Bloquear Venda", description: "Impede recomendacao RETIRAR" },
  block_buy: { label: "Bloquear Compra", description: "Impede sugestao de aumentar posicao" },
  adjust_score: { label: "Ajustar Score", description: "Soma/subtrai pontos do score final" },
  adjust_pillar_weight: { label: "Ajustar Peso do Pilar", description: "Altera peso de analise tecnica/fundamentalista" },
  send_alert: { label: "Enviar Alerta", description: "Dispara alerta customizado" },
  send_urgent_alert: { label: "Alerta Urgente", description: "Alerta com prioridade critica" },
  add_note: { label: "Adicionar Nota", description: "Nota visivel na recomendacao" },
  tag_asset: { label: "Taguear Ativo", description: "Adiciona tag visual ao ativo" },
};

export type RulePriority = 1 | 2 | 3 | 4 | 5;

export const PRIORITY_LABELS: Record<RulePriority, string> = {
  1: "Critico",
  2: "Alto",
  3: "Medio",
  4: "Baixo",
  5: "Informativo",
};

export type RuleScope =
  | "specific_asset"
  | "asset_type"
  | "sector"
  | "all_assets"
  | "portfolio";

export interface Condition {
  field: string;
  operator: ConditionOperatorKey;
  value: any;
}

export interface ConditionGroup {
  logic: LogicOperator;
  conditions: Condition[];
}

export interface Action {
  type: ActionType;
  params: Record<string, any>;
}

export interface RuleDefinition {
  id?: string;
  userId?: string;
  name: string;
  description: string;
  isActive: boolean;
  priority: RulePriority;
  scope: RuleScope;
  scopeFilter: Record<string, any>;
  conditionGroup: ConditionGroup;
  actions: Action[];
  templateId?: string;
  triggerCount?: number;
  lastTriggeredAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AssetContext {
  user_id: string;
  asset: {
    ticker: string;
    asset_type: string;
    sector?: string;
    current_price: number;
    average_price: number;
    return_pct: number;
    quantity: number;
    total_invested: number;
    current_value: number;
    holding_days?: number;
  };
  market_data?: Record<string, any>;
  fundamental?: Record<string, any>;
  technical?: Record<string, any>;
  portfolio?: {
    total_value: number;
    asset_weight_pct: number;
    sector_weight_pct?: number;
    portfolio_return_pct?: number;
  };
  recommendation?: {
    action: string;
    score: number;
    confidence: number;
  };
}

export interface RuleEvaluationResult {
  ruleId: string;
  ruleName: string;
  triggered: boolean;
  actionsExecuted: Array<{ type: string; detail: string }>;
  conditionDetails: Array<{
    field: string;
    operator: string;
    value: any;
    actualValue: any;
    passed: boolean;
  }>;
  assetTicker?: string;
}

export interface RuleTemplate {
  templateId: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  defaultConfig: {
    scope: RuleScope;
    scopeFilter?: Record<string, any>;
    conditionGroup: ConditionGroup;
    actions: Action[];
  };
  customizableFields: Array<{
    field: string;
    label: string;
    type: string;
    default: any;
    min?: number;
    max?: number;
    step?: number;
    options?: string[];
  }>;
}
