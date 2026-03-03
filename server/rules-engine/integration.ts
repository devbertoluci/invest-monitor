import { RulesEngine } from "./engine";
import type { AssetContext, RuleEvaluationResult } from "./types";
import type { ActionSideEffects } from "./action-executor";

export class RulesIntegration {
  constructor(private engine: RulesEngine) {}

  async applyUserRules(
    userId: string,
    ticker: string,
    recommendation: { action: string; score: number; confidence: number; reasons: string[] },
    assetData: Record<string, any>,
    portfolioData: Record<string, any>,
  ): Promise<{
    recommendation: { action: string; score: number; confidence: number; reasons: string[] };
    ruleResults: RuleEvaluationResult[];
    sideEffects: ActionSideEffects;
  }> {
    const context: AssetContext = {
      user_id: userId,
      asset: {
        ticker,
        asset_type: assetData.asset_type || assetData.assetType || "",
        sector: assetData.sector || "",
        current_price: Number(assetData.current_price || assetData.currentPrice || 0),
        average_price: Number(assetData.average_price || assetData.averagePrice || 0),
        return_pct: Number(assetData.return_pct || assetData.returnPct || 0),
        quantity: Number(assetData.quantity || 0),
        total_invested: Number(assetData.total_invested || assetData.totalInvested || 0),
        current_value: Number(assetData.current_value || assetData.currentValue || 0),
        holding_days: assetData.holding_days || 0,
      },
      recommendation: {
        action: recommendation.action,
        score: recommendation.score,
        confidence: recommendation.confidence,
      },
      portfolio: {
        total_value: Number(portfolioData.total_value || portfolioData.totalValue || 0),
        asset_weight_pct: Number(portfolioData.asset_weight_pct || 0),
        sector_weight_pct: Number(portfolioData.sector_weight_pct || 0),
        portfolio_return_pct: Number(portfolioData.portfolio_return_pct || 0),
      },
      fundamental: assetData.fundamental || {},
      technical: assetData.technical || {},
      market_data: assetData.market_data || {},
    };

    const { results, sideEffects } = await this.engine.evaluateForAsset(userId, context);

    const modified = { ...recommendation, reasons: [...recommendation.reasons] };

    if (sideEffects.blockSell && modified.action === "RETIRAR") {
      modified.action = "MANTER";
      modified.reasons.unshift("[Regra do usuario] Venda bloqueada");
    }

    if (sideEffects.recommendationOverride) {
      modified.action = sideEffects.recommendationOverride.action;
      modified.reasons.unshift(sideEffects.recommendationOverride.source);
    }

    if (sideEffects.scoreAdjustment) {
      modified.score = Math.max(0, Math.min(100, modified.score + sideEffects.scoreAdjustment.delta));
      modified.reasons.push(sideEffects.scoreAdjustment.source);

      if (!sideEffects.recommendationOverride) {
        if (modified.score >= 65) modified.action = "MANTER";
        else if (modified.score <= 35) modified.action = "RETIRAR";
        else modified.action = "REBALANCEAR";
      }
    }

    if (sideEffects.notes) {
      for (const note of sideEffects.notes) {
        modified.reasons.push(`[${note.source}] ${note.text}`);
      }
    }

    return { recommendation: modified, ruleResults: results, sideEffects };
  }
}
