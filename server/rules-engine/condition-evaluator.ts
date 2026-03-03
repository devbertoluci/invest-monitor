import type { Condition, ConditionGroup, ConditionOperatorKey, AssetContext } from "./types";

export class ConditionEvaluator {
  evaluateGroup(
    group: ConditionGroup,
    context: AssetContext,
  ): { triggered: boolean; details: Array<{ field: string; operator: string; value: any; actualValue: any; passed: boolean }> } {
    const details: Array<{ field: string; operator: string; value: any; actualValue: any; passed: boolean }> = [];

    for (const condition of group.conditions) {
      const actualValue = this.resolveField(condition.field, context);
      const passed = this.evaluate(condition, actualValue);
      details.push({
        field: condition.field,
        operator: condition.operator,
        value: condition.value,
        actualValue,
        passed,
      });
    }

    const triggered =
      group.logic === "AND"
        ? details.every((d) => d.passed)
        : details.some((d) => d.passed);

    return { triggered, details };
  }

  private resolveField(field: string, ctx: AssetContext): any {
    const asset = ctx.asset || {};
    const portfolio = ctx.portfolio || {};
    const fundamental = ctx.fundamental || {};
    const technical = ctx.technical || {};
    const recommendation = ctx.recommendation || {};
    const marketData = ctx.market_data || {};

    const fieldMap: Record<string, any> = {
      current_price: asset.current_price,
      average_price: asset.average_price,
      return_pct: asset.return_pct,
      price_change_1d_pct: marketData.price_change_1d_pct ?? 0,
      price_change_7d_pct: marketData.price_change_7d_pct ?? 0,
      price_change_30d_pct: marketData.price_change_30d_pct ?? 0,
      dividend_yield: fundamental.dividend_yield ?? 0,
      dividend_yield_monthly: fundamental.dividend_yield_monthly ?? 0,
      pe_ratio: fundamental.pe_ratio ?? 0,
      pvp_ratio: fundamental.pvp_ratio ?? 0,
      roe: fundamental.roe ?? 0,
      debt_to_equity: fundamental.debt_to_equity ?? 0,
      revenue_growth: fundamental.revenue_growth ?? 0,
      rsi_14: technical.rsi_14 ?? 50,
      macd_signal: technical.macd_signal ?? 0,
      price_vs_mm20_pct: technical.price_vs_mm20_pct ?? 0,
      price_vs_mm200_pct: technical.price_vs_mm200_pct ?? 0,
      volatility_30d: technical.volatility_30d ?? 0,
      vacancia_pct: fundamental.vacancia_pct ?? 0,
      dy_vs_selic_spread: fundamental.dy_vs_selic_spread ?? 0,
      asset_weight_pct: portfolio.asset_weight_pct ?? 0,
      sector_weight_pct: portfolio.sector_weight_pct ?? 0,
      portfolio_return_pct: portfolio.portfolio_return_pct ?? 0,
      system_recommendation: (recommendation as any).action ?? "",
      system_score: (recommendation as any).score ?? 0,
      system_confidence: (recommendation as any).confidence ?? 0,
      asset_type: asset.asset_type ?? "",
      asset_sector: asset.sector ?? "",
      holding_days: asset.holding_days ?? 0,
    };

    return fieldMap[field] ?? null;
  }

  private evaluate(condition: Condition, actualValue: any): boolean {
    if (actualValue === null || actualValue === undefined) return false;

    const op = condition.operator as ConditionOperatorKey;
    const val = condition.value;

    switch (op) {
      case ">":
        return Number(actualValue) > Number(val);
      case ">=":
        return Number(actualValue) >= Number(val);
      case "<":
        return Number(actualValue) < Number(val);
      case "<=":
        return Number(actualValue) <= Number(val);
      case "==":
        return String(actualValue) === String(val);
      case "!=":
        return String(actualValue) !== String(val);
      case "between": {
        const [min, max] = Array.isArray(val) ? val : [0, 0];
        const num = Number(actualValue);
        return num >= Number(min) && num <= Number(max);
      }
      case "not_between": {
        const [min2, max2] = Array.isArray(val) ? val : [0, 0];
        const num2 = Number(actualValue);
        return num2 < Number(min2) || num2 > Number(max2);
      }
      case "in":
        return Array.isArray(val) && val.map(String).includes(String(actualValue));
      case "not_in":
        return Array.isArray(val) && !val.map(String).includes(String(actualValue));
      case "contains":
        return String(actualValue).toLowerCase().includes(String(val).toLowerCase());
      default:
        return false;
    }
  }
}
