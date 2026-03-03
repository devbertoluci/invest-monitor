import type { Action, AssetContext, RuleDefinition } from "./types";

export interface ActionResult {
  type: string;
  detail: string;
}

export interface ActionSideEffects {
  recommendationOverride?: { action: string; source: string };
  scoreAdjustment?: { delta: number; source: string };
  pillarWeightAdjustment?: { pillar: string; newWeight: number; source: string };
  blockSell?: boolean;
  blockBuy?: boolean;
  alerts?: Array<{ message: string; priority: string; source: string }>;
  notes?: Array<{ text: string; source: string }>;
  tags?: Array<{ tag: string; color: string; source: string }>;
}

export class ActionExecutor {
  execute(action: Action, context: AssetContext, rule: RuleDefinition): { result: ActionResult; sideEffects: ActionSideEffects } {
    const ticker = context.asset?.ticker || "?";
    const sideEffects: ActionSideEffects = {};

    switch (action.type) {
      case "override_recommendation": {
        const rec = action.params.recommendation || "MANTER";
        sideEffects.recommendationOverride = {
          action: rec,
          source: `Regra "${rule.name}": forcou ${rec}`,
        };
        return {
          result: { type: action.type, detail: `Recomendacao sobrescrita para ${rec} em ${ticker}` },
          sideEffects,
        };
      }

      case "block_sell": {
        sideEffects.blockSell = true;
        return {
          result: { type: action.type, detail: `Venda bloqueada para ${ticker} pela regra "${rule.name}"` },
          sideEffects,
        };
      }

      case "block_buy": {
        sideEffects.blockBuy = true;
        return {
          result: { type: action.type, detail: `Compra bloqueada para ${ticker} pela regra "${rule.name}"` },
          sideEffects,
        };
      }

      case "adjust_score": {
        const delta = Number(action.params.delta || 0);
        sideEffects.scoreAdjustment = {
          delta,
          source: `Regra "${rule.name}": ajuste de ${delta > 0 ? "+" : ""}${delta} pontos`,
        };
        return {
          result: { type: action.type, detail: `Score ajustado em ${delta > 0 ? "+" : ""}${delta} para ${ticker}` },
          sideEffects,
        };
      }

      case "adjust_pillar_weight": {
        const pillar = action.params.pillar || "technical";
        const newWeight = Number(action.params.new_weight || 0.25);
        sideEffects.pillarWeightAdjustment = {
          pillar,
          newWeight,
          source: `Regra "${rule.name}": peso ${pillar} = ${(newWeight * 100).toFixed(0)}%`,
        };
        return {
          result: { type: action.type, detail: `Peso do pilar ${pillar} ajustado para ${(newWeight * 100).toFixed(0)}% em ${ticker}` },
          sideEffects,
        };
      }

      case "send_alert": {
        const msg = this.interpolateMessage(action.params.message || "Alerta customizado", context);
        sideEffects.alerts = [{ message: msg, priority: "normal", source: rule.name }];
        return {
          result: { type: action.type, detail: `Alerta enviado: ${msg}` },
          sideEffects,
        };
      }

      case "send_urgent_alert": {
        const urgentMsg = this.interpolateMessage(action.params.message || "Alerta urgente!", context);
        sideEffects.alerts = [{ message: urgentMsg, priority: "critical", source: rule.name }];
        return {
          result: { type: action.type, detail: `Alerta URGENTE: ${urgentMsg}` },
          sideEffects,
        };
      }

      case "add_note": {
        const noteText = this.interpolateMessage(action.params.note || "", context);
        sideEffects.notes = [{ text: noteText, source: rule.name }];
        return {
          result: { type: action.type, detail: `Nota adicionada: ${noteText}` },
          sideEffects,
        };
      }

      case "tag_asset": {
        const tag = action.params.tag || "custom";
        const color = action.params.color || "#C8FF73";
        sideEffects.tags = [{ tag, color, source: rule.name }];
        return {
          result: { type: action.type, detail: `Tag "${tag}" adicionada em ${ticker}` },
          sideEffects,
        };
      }

      default:
        return {
          result: { type: action.type, detail: `Acao desconhecida: ${action.type}` },
          sideEffects,
        };
    }
  }

  private interpolateMessage(template: string, context: AssetContext): string {
    const asset = context.asset || {};
    const portfolio = context.portfolio || {};
    const recommendation = context.recommendation || {};

    const vars: Record<string, any> = {
      ticker: asset.ticker,
      current_price: asset.current_price,
      average_price: asset.average_price,
      return_pct: asset.return_pct,
      asset_type: asset.asset_type,
      asset_weight_pct: portfolio.asset_weight_pct,
      ...context.fundamental,
      ...context.technical,
      ...context.market_data,
    };

    return template.replace(/\{(\w+)\}/g, (_, key) => {
      const val = vars[key];
      if (val === undefined || val === null) return `{${key}}`;
      return typeof val === "number" ? val.toFixed(2) : String(val);
    });
  }
}
