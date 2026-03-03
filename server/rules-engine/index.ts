import { RulesEngine } from "./engine";
import { RulesIntegration } from "./integration";

export const rulesEngine = new RulesEngine();
export const rulesIntegration = new RulesIntegration(rulesEngine);

export { RulesEngine } from "./engine";
export { RulesIntegration } from "./integration";
export { ConditionEvaluator } from "./condition-evaluator";
export { ActionExecutor } from "./action-executor";
export { RULE_TEMPLATES } from "./rule-templates";
export * from "./types";
