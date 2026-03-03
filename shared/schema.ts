import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  decimal,
  timestamp,
  boolean,
  jsonb,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const riskProfileEnum = pgEnum("risk_profile", [
  "CONSERVADOR",
  "MODERADO",
  "AGRESSIVO",
]);

export const assetTypeEnum = pgEnum("asset_type", [
  "ACAO_BR",
  "ACAO_US",
  "FII",
  "CRIPTO",
  "RENDA_FIXA",
  "ETF",
]);

export const recommendationEnum = pgEnum("recommendation", [
  "MANTER",
  "RETIRAR",
  "REBALANCEAR",
]);

export const transactionTypeEnum = pgEnum("transaction_type", [
  "COMPRA",
  "VENDA",
]);

export const alertTypeEnum = pgEnum("alert_type", [
  "PRICE_TARGET",
  "STOP_LOSS",
  "TAKE_PROFIT",
  "RECOMMENDATION_CHANGE",
]);

export const users = pgTable("users", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  hashedPassword: text("hashed_password").notNull(),
  name: text("name").notNull(),
  riskProfile: riskProfileEnum("risk_profile").notNull().default("MODERADO"),
  notificationPreferences: jsonb("notification_preferences").default({}),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const portfolios = pgTable("portfolios", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  totalInvested: decimal("total_invested", { precision: 18, scale: 2 }).default(
    "0",
  ),
  currentValue: decimal("current_value", { precision: 18, scale: 2 }).default(
    "0",
  ),
  overallReturnPct: decimal("overall_return_pct", {
    precision: 10,
    scale: 2,
  }).default("0"),
  lastAnalyzedAt: timestamp("last_analyzed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const assets = pgTable("assets", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  portfolioId: varchar("portfolio_id", { length: 36 })
    .notNull()
    .references(() => portfolios.id, { onDelete: "cascade" }),
  ticker: text("ticker").notNull(),
  assetType: assetTypeEnum("asset_type").notNull(),
  quantity: decimal("quantity", { precision: 18, scale: 8 })
    .notNull()
    .default("0"),
  averagePrice: decimal("average_price", { precision: 18, scale: 2 })
    .notNull()
    .default("0"),
  currentPrice: decimal("current_price", { precision: 18, scale: 2 }).default(
    "0",
  ),
  totalInvested: decimal("total_invested", { precision: 18, scale: 2 }).default(
    "0",
  ),
  currentValue: decimal("current_value", { precision: 18, scale: 2 }).default(
    "0",
  ),
  returnPct: decimal("return_pct", { precision: 10, scale: 2 }).default("0"),
  lastRecommendation: recommendationEnum("last_recommendation"),
  recommendationConfidence: decimal("recommendation_confidence", {
    precision: 5,
    scale: 2,
  }).default("0"),
  recommendationReasons: jsonb("recommendation_reasons").default([]),
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
});

export const transactions = pgTable("transactions", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  assetId: varchar("asset_id", { length: 36 })
    .notNull()
    .references(() => assets.id, { onDelete: "cascade" }),
  type: transactionTypeEnum("type").notNull(),
  quantity: decimal("quantity", { precision: 18, scale: 8 }).notNull(),
  price: decimal("price", { precision: 18, scale: 2 }).notNull(),
  totalValue: decimal("total_value", { precision: 18, scale: 2 }).notNull(),
  executedAt: timestamp("executed_at").defaultNow(),
});

export const alerts = pgTable("alerts", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  assetId: varchar("asset_id", { length: 36 })
    .notNull()
    .references(() => assets.id, { onDelete: "cascade" }),
  alertType: alertTypeEnum("alert_type").notNull(),
  condition: jsonb("condition").default({}),
  isTriggered: boolean("is_triggered").default(false),
  triggeredAt: timestamp("triggered_at"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  riskProfile: z.enum(["CONSERVADOR", "MODERADO", "AGRESSIVO"]).optional(),
});

export const insertPortfolioSchema = createInsertSchema(portfolios).omit({
  id: true,
  userId: true,
  totalInvested: true,
  currentValue: true,
  overallReturnPct: true,
  lastAnalyzedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAssetSchema = createInsertSchema(assets).omit({
  id: true,
  portfolioId: true,
  currentPrice: true,
  currentValue: true,
  returnPct: true,
  lastRecommendation: true,
  recommendationConfidence: true,
  recommendationReasons: true,
  lastUpdatedAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  assetId: true,
  executedAt: true,
});

export const insertAlertSchema = createInsertSchema(alerts).omit({
  id: true,
  userId: true,
  isTriggered: true,
  triggeredAt: true,
  createdAt: true,
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Portfolio = typeof portfolios.$inferSelect;
export type InsertPortfolio = z.infer<typeof insertPortfolioSchema>;
export type Asset = typeof assets.$inferSelect;
export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = z.infer<typeof insertAlertSchema>;

export type PillarScoreDetail = {
  name: string;
  score: number;
  weight: number;
  weightedScore: number;
};

export type Recommendation = {
  action: "MANTER" | "RETIRAR" | "REBALANCEAR";
  confidence: number;
  score: number;
  reasons: string[];
  risks: string[];
  technicalScore: number;
  fundamentalScore: number;
  sentimentScore: number;
  macroScore: number;
  onchainScore?: number;
  circuitBreakerTriggered: string | null;
  pillarDetails: Record<string, PillarScoreDetail>;
};

export type AssetRecommendation = {
  asset: {
    ticker: string;
    name: string;
    type: string;
    currentPrice: number;
    averagePrice: number;
    returnPct: number;
    quantity: number;
  };
  recommendation: Recommendation;
  stopLoss: {
    suggestedPrice: number;
    distancePct: number;
  };
  takeProfit: {
    suggestedPrice: number;
    distancePct: number;
  };
  analyzedAt: string;
};

export type DashboardData = {
  totalPortfolios: number;
  totalInvested: number;
  currentValue: number;
  overallReturnPct: number;
  portfolios: Portfolio[];
  recentAlerts: Alert[];
  topPerformers: Asset[];
  worstPerformers: Asset[];
};

export const backtestStatusEnum = pgEnum("backtest_status", [
  "PENDING",
  "RUNNING",
  "COMPLETED",
  "FAILED",
]);

export const backtestRuns = pgTable("backtest_runs", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  portfolioId: varchar("portfolio_id", { length: 36 })
    .notNull()
    .references(() => portfolios.id, { onDelete: "cascade" }),
  status: backtestStatusEnum("status").notNull().default("PENDING"),
  config: jsonb("config").notNull(),
  totalReturnPct: decimal("total_return_pct", { precision: 10, scale: 2 }),
  annualizedReturnPct: decimal("annualized_return_pct", { precision: 10, scale: 2 }),
  sharpeRatio: decimal("sharpe_ratio", { precision: 8, scale: 3 }),
  maxDrawdownPct: decimal("max_drawdown_pct", { precision: 10, scale: 2 }),
  accuracyPct: decimal("accuracy_pct", { precision: 5, scale: 1 }),
  totalTrades: integer("total_trades"),
  fullResult: jsonb("full_result"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  durationSeconds: decimal("duration_seconds", { precision: 10, scale: 2 }),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const backtestTrades = pgTable("backtest_trades", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  backtestRunId: varchar("backtest_run_id", { length: 36 })
    .notNull()
    .references(() => backtestRuns.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  ticker: text("ticker").notNull(),
  action: text("action").notNull(),
  quantity: decimal("quantity", { precision: 18, scale: 8 }).notNull(),
  price: decimal("price", { precision: 18, scale: 4 }).notNull(),
  totalValue: decimal("total_value", { precision: 18, scale: 2 }).notNull(),
  costBasis: decimal("cost_basis", { precision: 18, scale: 2 }).default("0"),
  transactionCost: decimal("transaction_cost", { precision: 12, scale: 2 }).default("0"),
  slippageCost: decimal("slippage_cost", { precision: 12, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 12, scale: 2 }).default("0"),
  netValue: decimal("net_value", { precision: 18, scale: 2 }).notNull(),
  pnl: decimal("pnl", { precision: 18, scale: 2 }).default("0"),
  recommendationScore: decimal("recommendation_score", { precision: 5, scale: 2 }),
  recommendationConfidence: decimal("recommendation_confidence", { precision: 5, scale: 2 }),
  reason: text("reason"),
});

export const insertBacktestRunSchema = createInsertSchema(backtestRuns).omit({
  id: true,
  userId: true,
  totalReturnPct: true,
  annualizedReturnPct: true,
  sharpeRatio: true,
  maxDrawdownPct: true,
  accuracyPct: true,
  totalTrades: true,
  fullResult: true,
  startedAt: true,
  completedAt: true,
  durationSeconds: true,
  errorMessage: true,
  createdAt: true,
});

export const insertBacktestTradeSchema = createInsertSchema(backtestTrades).omit({
  id: true,
});

export type BacktestRun = typeof backtestRuns.$inferSelect;
export type InsertBacktestRun = z.infer<typeof insertBacktestRunSchema>;
export type BacktestTrade = typeof backtestTrades.$inferSelect;
export type InsertBacktestTrade = z.infer<typeof insertBacktestTradeSchema>;

export const userRules = pgTable("user_rules", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  priority: integer("priority").notNull().default(3),
  scope: text("scope").notNull(),
  scopeFilter: jsonb("scope_filter").default({}),
  conditionGroup: jsonb("condition_group").notNull(),
  actions: jsonb("actions").notNull(),
  templateId: varchar("template_id", { length: 100 }),
  triggerCount: integer("trigger_count").notNull().default(0),
  lastTriggeredAt: timestamp("last_triggered_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserRuleSchema = createInsertSchema(userRules).omit({
  id: true,
  userId: true,
  triggerCount: true,
  lastTriggeredAt: true,
  createdAt: true,
  updatedAt: true,
});

export type UserRule = typeof userRules.$inferSelect;
export type InsertUserRule = z.infer<typeof insertUserRuleSchema>;

export const taxRecords = pgTable("tax_records", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  ticker: varchar("ticker", { length: 20 }).notNull(),
  assetClass: varchar("asset_class", { length: 30 }).notNull(),
  operationType: varchar("operation_type", { length: 20 }).notNull(),
  saleDate: timestamp("sale_date").notNull(),
  quantity: decimal("quantity", { precision: 14, scale: 6 }).notNull(),
  salePrice: decimal("sale_price", { precision: 14, scale: 4 }).notNull(),
  averageCost: decimal("average_cost", { precision: 14, scale: 4 }).notNull(),
  totalSaleValue: decimal("total_sale_value", { precision: 14, scale: 2 }).notNull(),
  grossProfit: decimal("gross_profit", { precision: 14, scale: 2 }).notNull(),
  transactionCosts: decimal("transaction_costs", { precision: 10, scale: 2 }).default("0"),
  netProfit: decimal("net_profit", { precision: 14, scale: 2 }).notNull(),
  isExempt: boolean("is_exempt").default(false),
  exemptionReason: text("exemption_reason"),
  prejuizoCompensado: decimal("prejuizo_compensado", { precision: 14, scale: 2 }).default("0"),
  lucroTributavel: decimal("lucro_tributavel", { precision: 14, scale: 2 }).default("0"),
  aliquota: decimal("aliquota", { precision: 5, scale: 4 }).default("0"),
  impostoDevido: decimal("imposto_devido", { precision: 14, scale: 2 }).default("0"),
  irrfRetido: decimal("irrf_retido", { precision: 10, scale: 2 }).default("0"),
  impostoAPagar: decimal("imposto_a_pagar", { precision: 14, scale: 2 }).default("0"),
  darfPaid: boolean("darf_paid").default(false),
  darfPaidDate: timestamp("darf_paid_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const prejuizosAcumulados = pgTable("prejuizos_acumulados", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tipo: varchar("tipo", { length: 30 }).notNull(),
  saldo: decimal("saldo", { precision: 14, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTaxRecordSchema = createInsertSchema(taxRecords).omit({
  id: true,
  createdAt: true,
});

export const insertPrejuizoSchema = createInsertSchema(prejuizosAcumulados).omit({
  id: true,
  updatedAt: true,
});

export type TaxRecord = typeof taxRecords.$inferSelect;
export type InsertTaxRecord = z.infer<typeof insertTaxRecordSchema>;
export type PrejuizoAcumulado = typeof prejuizosAcumulados.$inferSelect;
export type InsertPrejuizo = z.infer<typeof insertPrejuizoSchema>;
