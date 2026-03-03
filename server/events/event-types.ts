export enum EventType {
  PRICE_UPDATED = "price.updated",
  PRICE_SIGNIFICANT_CHANGE = "price.significant_change",

  RECOMMENDATION_CHANGED = "recommendation.changed",
  RECOMMENDATION_CONFIDENCE_SHIFT = "recommendation.confidence_shift",
  CIRCUIT_BREAKER_TRIGGERED = "recommendation.circuit_breaker",

  ALERT_TRIGGERED = "alert.triggered",
  ALERT_CREATED = "alert.created",
  ALERT_DELETED = "alert.deleted",

  PORTFOLIO_VALUE_UPDATED = "portfolio.value_updated",
  PORTFOLIO_ASSET_ADDED = "portfolio.asset_added",
  PORTFOLIO_ASSET_REMOVED = "portfolio.asset_removed",
  PORTFOLIO_TRANSACTION = "portfolio.transaction",
  PORTFOLIO_DIVERSIFICATION_CHANGED = "portfolio.diversification_changed",

  MARKET_INDEX_SIGNIFICANT_MOVE = "market.index_move",
  MARKET_FEAR_GREED_UPDATE = "market.fear_greed",

  SYSTEM_ANALYSIS_STARTED = "system.analysis_started",
  SYSTEM_ANALYSIS_COMPLETED = "system.analysis_completed",
  SYSTEM_BACKTEST_COMPLETED = "system.backtest_completed",
  SYSTEM_ERROR = "system.error",
}

export enum EventPriority {
  LOW = "low",
  MEDIUM = "medium",
  HIGH = "high",
  CRITICAL = "critical",
}

export enum EventScope {
  USER = "user",
  PORTFOLIO = "portfolio",
  BROADCAST = "broadcast",
}

export interface AppEvent {
  eventId: string;
  eventType: EventType;
  timestamp: string;
  priority: EventPriority;
  scope: EventScope;
  userId?: string;
  portfolioId?: string;
  data: Record<string, any>;
  source: string;
  idempotencyKey?: string;
}

let idCounter = 0;
function generateId(): string {
  return `evt_${Date.now()}_${++idCounter}`;
}

export function createEvent(
  opts: Omit<AppEvent, "eventId" | "timestamp"> & { eventId?: string; timestamp?: string }
): AppEvent {
  return {
    eventId: opts.eventId || generateId(),
    timestamp: opts.timestamp || new Date().toISOString(),
    ...opts,
  };
}

export function priceUpdatedEvent(
  ticker: string,
  oldPrice: number,
  newPrice: number,
  changePct: number,
  portfolioId: string,
  userId: string
): AppEvent {
  let priority = EventPriority.LOW;
  if (Math.abs(changePct) >= 5) priority = EventPriority.HIGH;
  else if (Math.abs(changePct) >= 2) priority = EventPriority.MEDIUM;

  return createEvent({
    eventType: EventType.PRICE_UPDATED,
    priority,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "market_data_service",
    data: {
      ticker,
      oldPrice,
      newPrice,
      changePct: Math.round(changePct * 100) / 100,
      direction: changePct > 0 ? "up" : "down",
    },
    idempotencyKey: `price:${ticker}:${newPrice}`,
  });
}

export function recommendationChangedEvent(
  ticker: string,
  oldRecommendation: string,
  newRecommendation: string,
  oldScore: number,
  newScore: number,
  reasons: string[],
  portfolioId: string,
  userId: string
): AppEvent {
  let urgency = "info";
  let urgencyMessage = "";
  if (oldRecommendation === "MANTER" && newRecommendation === "RETIRAR") {
    urgency = "high";
    urgencyMessage = "Recomendacao mudou para RETIRAR. Revise sua posicao.";
  } else if (oldRecommendation === "RETIRAR" && newRecommendation === "MANTER") {
    urgency = "positive";
    urgencyMessage = "Condicoes melhoraram. Ativo voltou para MANTER.";
  }

  return createEvent({
    eventType: EventType.RECOMMENDATION_CHANGED,
    priority: EventPriority.HIGH,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "recommendation_engine",
    data: {
      ticker,
      oldRecommendation,
      newRecommendation,
      oldScore,
      newScore,
      reasons: reasons.slice(0, 3),
      urgency,
      urgencyMessage,
    },
    idempotencyKey: `rec:${ticker}:${newRecommendation}:${newScore}`,
  });
}

export function circuitBreakerEvent(
  ticker: string,
  ruleId: string,
  forcedRecommendation: string,
  reason: string,
  portfolioId: string,
  userId: string
): AppEvent {
  return createEvent({
    eventType: EventType.CIRCUIT_BREAKER_TRIGGERED,
    priority: EventPriority.CRITICAL,
    scope: EventScope.USER,
    userId,
    portfolioId,
    source: "circuit_breakers",
    data: { ticker, ruleId, forcedRecommendation, reason },
  });
}

export function alertTriggeredEvent(
  alertId: string,
  ticker: string,
  condition: string,
  currentValue: number,
  message: string,
  userId: string
): AppEvent {
  return createEvent({
    eventType: EventType.ALERT_TRIGGERED,
    priority: EventPriority.HIGH,
    scope: EventScope.USER,
    userId,
    source: "alert_checker",
    data: { alertId, ticker, condition, currentValue, message },
  });
}

export function portfolioValueUpdatedEvent(
  portfolioId: string,
  userId: string,
  totalValue: number,
  previousValue: number,
  changePct: number,
  changeBrl: number
): AppEvent {
  return createEvent({
    eventType: EventType.PORTFOLIO_VALUE_UPDATED,
    priority: EventPriority.LOW,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "portfolio_service",
    data: {
      totalValue,
      previousValue,
      changePct: Math.round(changePct * 100) / 100,
      changeBrl: Math.round(changeBrl * 100) / 100,
    },
  });
}

export function portfolioAssetAddedEvent(
  portfolioId: string,
  userId: string,
  ticker: string,
  assetType: string,
  quantity: number,
  averagePrice: number
): AppEvent {
  return createEvent({
    eventType: EventType.PORTFOLIO_ASSET_ADDED,
    priority: EventPriority.MEDIUM,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "portfolio_service",
    data: { ticker, assetType, quantity, averagePrice },
  });
}

export function portfolioAssetRemovedEvent(
  portfolioId: string,
  userId: string,
  ticker: string
): AppEvent {
  return createEvent({
    eventType: EventType.PORTFOLIO_ASSET_REMOVED,
    priority: EventPriority.MEDIUM,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "portfolio_service",
    data: { ticker },
  });
}

export function systemAnalysisEvent(
  portfolioId: string,
  userId: string,
  status: "started" | "completed",
  assetsCount?: number,
  durationMs?: number
): AppEvent {
  return createEvent({
    eventType: status === "started" ? EventType.SYSTEM_ANALYSIS_STARTED : EventType.SYSTEM_ANALYSIS_COMPLETED,
    priority: EventPriority.LOW,
    scope: EventScope.PORTFOLIO,
    userId,
    portfolioId,
    source: "analysis_service",
    data: { assetsCount, durationMs },
  });
}
