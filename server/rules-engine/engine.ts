import { storage } from "../storage";
import { ConditionEvaluator } from "./condition-evaluator";
import { ActionExecutor, type ActionSideEffects } from "./action-executor";
import type { RuleDefinition, AssetContext, RuleEvaluationResult, ConditionGroup, Action } from "./types";
import type { UserRule } from "@shared/schema";

export class RulesEngine {
  private evaluator = new ConditionEvaluator();
  private executor = new ActionExecutor();

  async evaluateForAsset(
    userId: string,
    context: AssetContext,
  ): Promise<{ results: RuleEvaluationResult[]; sideEffects: ActionSideEffects }> {
    const dbRules = await storage.getUserRulesByUserId(userId);
    const activeRules = dbRules.filter((r) => r.isActive);
    const definitions = activeRules.map((r) => this.dbToDefinition(r));
    const applicable = this.filterByScope(definitions, context);
    const sorted = applicable.sort((a, b) => (a.priority || 3) - (b.priority || 3));

    const results: RuleEvaluationResult[] = [];
    const mergedSideEffects: ActionSideEffects = {};

    for (const rule of sorted) {
      if (!rule.conditionGroup) continue;

      const { triggered, details } = this.evaluator.evaluateGroup(
        rule.conditionGroup,
        context,
      );

      const actionsExecuted: Array<{ type: string; detail: string }> = [];

      if (triggered) {
        for (const action of rule.actions) {
          const { result, sideEffects } = this.executor.execute(action, context, rule);
          actionsExecuted.push(result);
          this.mergeSideEffects(mergedSideEffects, sideEffects);
        }

        if (rule.id) {
          storage.updateRuleTrigger(rule.id).catch(() => {});
        }
      }

      results.push({
        ruleId: rule.id || "",
        ruleName: rule.name,
        triggered,
        actionsExecuted,
        conditionDetails: details,
        assetTicker: context.asset?.ticker,
      });
    }

    return { results, sideEffects: mergedSideEffects };
  }

  evaluateRuleDefinition(
    rule: RuleDefinition,
    context: AssetContext,
  ): RuleEvaluationResult {
    if (!rule.conditionGroup) {
      return {
        ruleId: rule.id || "preview",
        ruleName: rule.name,
        triggered: false,
        actionsExecuted: [],
        conditionDetails: [],
        assetTicker: context.asset?.ticker,
      };
    }

    const { triggered, details } = this.evaluator.evaluateGroup(
      rule.conditionGroup,
      context,
    );

    const actionsExecuted: Array<{ type: string; detail: string }> = [];
    if (triggered) {
      for (const action of rule.actions) {
        const { result } = this.executor.execute(action, context, rule);
        actionsExecuted.push(result);
      }
    }

    return {
      ruleId: rule.id || "preview",
      ruleName: rule.name,
      triggered,
      actionsExecuted,
      conditionDetails: details,
      assetTicker: context.asset?.ticker,
    };
  }

  private filterByScope(rules: RuleDefinition[], context: AssetContext): RuleDefinition[] {
    const asset = context.asset || {};
    return rules.filter((rule) => {
      switch (rule.scope) {
        case "all_assets":
          return true;
        case "specific_asset":
          return asset.ticker === rule.scopeFilter?.ticker;
        case "asset_type":
          return asset.asset_type === rule.scopeFilter?.asset_type;
        case "sector":
          return asset.sector === rule.scopeFilter?.sector;
        case "portfolio":
          return true;
        default:
          return false;
      }
    });
  }

  private mergeSideEffects(target: ActionSideEffects, source: ActionSideEffects): void {
    if (source.recommendationOverride) {
      target.recommendationOverride = source.recommendationOverride;
    }
    if (source.scoreAdjustment) {
      if (target.scoreAdjustment) {
        target.scoreAdjustment.delta += source.scoreAdjustment.delta;
        target.scoreAdjustment.source += "; " + source.scoreAdjustment.source;
      } else {
        target.scoreAdjustment = { ...source.scoreAdjustment };
      }
    }
    if (source.pillarWeightAdjustment) {
      target.pillarWeightAdjustment = source.pillarWeightAdjustment;
    }
    if (source.blockSell) target.blockSell = true;
    if (source.blockBuy) target.blockBuy = true;
    if (source.alerts) {
      target.alerts = [...(target.alerts || []), ...source.alerts];
    }
    if (source.notes) {
      target.notes = [...(target.notes || []), ...source.notes];
    }
    if (source.tags) {
      target.tags = [...(target.tags || []), ...source.tags];
    }
  }

  private dbToDefinition(row: UserRule): RuleDefinition {
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      description: row.description || "",
      isActive: row.isActive,
      priority: (row.priority || 3) as any,
      scope: (row.scope || "all_assets") as any,
      scopeFilter: (row.scopeFilter || {}) as Record<string, any>,
      conditionGroup: row.conditionGroup as any,
      actions: (row.actions || []) as any,
      templateId: row.templateId || undefined,
      triggerCount: row.triggerCount || 0,
      lastTriggeredAt: row.lastTriggeredAt?.toISOString() || null,
      createdAt: row.createdAt?.toISOString() || null,
      updatedAt: row.updatedAt?.toISOString() || null,
    };
  }
}
