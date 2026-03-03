import type { RuleTemplate } from "./types";

export const RULE_TEMPLATES: RuleTemplate[] = [
  {
    templateId: "stop_loss_custom",
    name: "Stop Loss Personalizado",
    description: "Alerta imediato quando um ativo cair X% do seu preco medio.",
    category: "protection",
    icon: "shield",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "return_pct", operator: "<=", value: -10 },
        ],
      },
      actions: [
        {
          type: "send_urgent_alert",
          params: {
            message: "Stop loss atingido: {ticker} caiu {return_pct}% do preco medio.",
          },
        },
        {
          type: "override_recommendation",
          params: { recommendation: "RETIRAR" },
        },
      ],
    },
    customizableFields: [
      { field: "return_pct", label: "Queda maxima (%)", type: "number", default: -10, min: -50, max: -1 },
    ],
  },
  {
    templateId: "take_profit_custom",
    name: "Take Profit Personalizado",
    description: "Sugere realizacao de lucro quando um ativo subir X% do preco medio.",
    category: "protection",
    icon: "trending-up",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "return_pct", operator: ">=", value: 30 },
        ],
      },
      actions: [
        {
          type: "send_alert",
          params: {
            message: "Take profit: {ticker} subiu {return_pct}%. Considere realizar lucro.",
          },
        },
        {
          type: "override_recommendation",
          params: { recommendation: "REBALANCEAR" },
        },
      ],
    },
    customizableFields: [
      { field: "return_pct", label: "Ganho para realizar (%)", type: "number", default: 30, min: 5, max: 200 },
    ],
  },
  {
    templateId: "fii_dy_protection",
    name: "Protecao de Dividendo FII",
    description: "Nunca venda um FII que pague mais de X% ao mes de dividendo.",
    category: "fii",
    icon: "home",
    defaultConfig: {
      scope: "asset_type",
      scopeFilter: { asset_type: "FII" },
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "dividend_yield_monthly", operator: ">=", value: 0.80 },
          { field: "system_recommendation", operator: "==", value: "RETIRAR" },
        ],
      },
      actions: [
        { type: "block_sell", params: {} },
        {
          type: "add_note",
          params: {
            note: "Venda bloqueada por regra: DY mensal de {dividend_yield_monthly}% acima do limite protegido.",
          },
        },
      ],
    },
    customizableFields: [
      { field: "dividend_yield_monthly", label: "DY mensal minimo para proteger (%)", type: "number", default: 0.80, min: 0.3, max: 2.0, step: 0.05 },
    ],
  },
  {
    templateId: "fii_vacancia_alert",
    name: "Alerta de Vacancia FII",
    description: "Alerta quando a vacancia de um FII ultrapassar X%.",
    category: "fii",
    icon: "alert-triangle",
    defaultConfig: {
      scope: "asset_type",
      scopeFilter: { asset_type: "FII" },
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "vacancia_pct", operator: ">=", value: 15 },
        ],
      },
      actions: [
        {
          type: "send_alert",
          params: {
            message: "Vacancia de {ticker} atingiu {vacancia_pct}%. Monitore de perto.",
          },
        },
        { type: "adjust_score", params: { delta: -10 } },
      ],
    },
    customizableFields: [
      { field: "vacancia_pct", label: "Vacancia limite (%)", type: "number", default: 15, min: 5, max: 50 },
    ],
  },
  {
    templateId: "dividend_stock_ignore_technical",
    name: "Foco em Dividendos (Ignorar Tecnica)",
    description: "Para acoes de dividendos, reduz o peso da analise tecnica e aumenta o fundamentalista.",
    category: "strategy",
    icon: "bar-chart",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "dividend_yield", operator: ">=", value: 6 },
        ],
      },
      actions: [
        { type: "adjust_pillar_weight", params: { pillar: "technical", new_weight: 0.10 } },
        { type: "adjust_pillar_weight", params: { pillar: "fundamental", new_weight: 0.55 } },
        {
          type: "add_note",
          params: {
            note: "Pesos ajustados por regra de dividendos: tecnica reduzida, fundamentalista ampliada.",
          },
        },
      ],
    },
    customizableFields: [
      { field: "dividend_yield", label: "DY minimo para aplicar regra (%)", type: "number", default: 6, min: 2, max: 20 },
    ],
  },
  {
    templateId: "max_asset_weight",
    name: "Limite de Peso por Ativo",
    description: "Alerta quando qualquer ativo ultrapassar X% da carteira.",
    category: "portfolio",
    icon: "pie-chart",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "asset_weight_pct", operator: ">=", value: 25 },
        ],
      },
      actions: [
        {
          type: "send_alert",
          params: {
            message: "{ticker} atingiu {asset_weight_pct}% da carteira. Considere rebalancear.",
          },
        },
        { type: "override_recommendation", params: { recommendation: "REBALANCEAR" } },
      ],
    },
    customizableFields: [
      { field: "asset_weight_pct", label: "Peso maximo por ativo (%)", type: "number", default: 25, min: 5, max: 50 },
    ],
  },
  {
    templateId: "rsi_oversold_alert",
    name: "Alerta RSI Sobrevendido",
    description: "Alerta quando o RSI de um ativo ficar abaixo de X (possivel oportunidade de compra).",
    category: "technical",
    icon: "activity",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "rsi_14", operator: "<=", value: 30 },
        ],
      },
      actions: [
        {
          type: "send_alert",
          params: {
            message: "{ticker} com RSI em {rsi_14} — possivel ponto de entrada.",
          },
        },
        { type: "tag_asset", params: { tag: "oportunidade", color: "#C8FF73" } },
      ],
    },
    customizableFields: [
      { field: "rsi_14", label: "RSI minimo", type: "number", default: 30, min: 10, max: 50 },
    ],
  },
  {
    templateId: "long_hold_negative",
    name: "Revisar Posicao Negativa Prolongada",
    description: "Alerta quando mantiver um ativo no prejuizo por mais de X dias.",
    category: "protection",
    icon: "clock",
    defaultConfig: {
      scope: "all_assets",
      conditionGroup: {
        logic: "AND",
        conditions: [
          { field: "return_pct", operator: "<", value: 0 },
          { field: "holding_days", operator: ">=", value: 180 },
        ],
      },
      actions: [
        {
          type: "send_alert",
          params: {
            message: "{ticker} no prejuizo ({return_pct}%) ha mais de 180 dias. Revise a posicao.",
          },
        },
        { type: "tag_asset", params: { tag: "revisar", color: "#FF6B6B" } },
      ],
    },
    customizableFields: [
      { field: "holding_days", label: "Dias minimos no prejuizo", type: "number", default: 180, min: 30, max: 730 },
    ],
  },
];
