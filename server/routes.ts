import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  hashPassword,
  comparePassword,
  generateToken,
  authMiddleware,
} from "./auth";
import { generateRecommendation } from "./recommendation";
import {
  eventBus,
  getWsStats,
  portfolioAssetAddedEvent,
  portfolioAssetRemovedEvent,
  recommendationChangedEvent,
  circuitBreakerEvent,
  systemAnalysisEvent,
} from "./events";
import {
  registerSchema,
  loginSchema,
  insertPortfolioSchema,
  insertAssetSchema,
  insertTransactionSchema,
  insertAlertSchema,
} from "@shared/schema";
import { runBacktest } from "./backtesting";
import type { BacktestConfig } from "./backtesting";
import { analyzePortfolioIntelligence } from "./portfolio-intelligence";
import { analyzeAsset } from "./recommendation-engine";
import { generatePriceHistory } from "./backtesting/data-loader";
import {
  generateRiskReport,
  generateVaROnly,
  generateMonteCarloOnly,
  generateStressTests,
  generateCustomStressTest,
  generateDrawdownOnly,
  generateRiskScoreOnly,
  ScenarioSeverity,
} from "./risk-management";
import { getMarketDataService } from "./market-data";
import { rulesEngine, rulesIntegration, RULE_TEMPLATES } from "./rules-engine";
import {
  calculateTax,
  buildSaleTransaction,
  mapAssetTypeToTaxClass,
  calculateDARFs,
  generateOptimizationSuggestions,
  enrichRecommendationWithTax,
  TAX_DISCLAIMER,
} from "./taxation";
import type { MonthlyContext } from "./taxation";
import type { RuleDefinition } from "./rules-engine/types";
import { CONDITION_FIELDS, CONDITION_OPERATORS, ACTION_TYPES } from "./rules-engine/types";
import { z } from "zod";

const conditionSchema = z.object({
  field: z.string().refine(f => f in CONDITION_FIELDS, { message: "Campo de condicao invalido" }),
  operator: z.string().refine(o => o in CONDITION_OPERATORS, { message: "Operador invalido" }),
  value: z.union([z.number(), z.string(), z.array(z.union([z.number(), z.string()]))]),
});

const conditionGroupSchema: z.ZodType<any> = z.object({
  logic: z.enum(["AND", "OR"]),
  conditions: z.array(conditionSchema).min(1, "Pelo menos uma condicao e obrigatoria"),
});

const actionSchema = z.object({
  type: z.string().refine(t => t in ACTION_TYPES, { message: "Tipo de acao invalido" }),
  params: z.record(z.any()).default({}),
});

const rulePayloadSchema = z.object({
  name: z.string().min(1, "Nome e obrigatorio").max(100),
  description: z.string().max(500).default(""),
  isActive: z.boolean().default(true),
  priority: z.number().int().min(1).max(5).default(3),
  scope: z.enum(["all_assets", "specific_asset", "asset_type", "sector", "portfolio"]).default("all_assets"),
  scopeFilter: z.record(z.any()).default({}),
  conditionGroup: conditionGroupSchema,
  actions: z.array(actionSchema).min(1, "Pelo menos uma acao e obrigatoria"),
  templateId: z.string().nullable().optional(),
});

const backtestConfigSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  initialCapital: z.number().positive().max(100000000).default(100000),
  analysisFrequency: z.enum(["daily", "weekly", "biweekly", "monthly"]).default("weekly"),
  includeTransactionCosts: z.boolean().default(true),
  transactionCostPct: z.number().min(0).max(5).default(0.03),
  includeSlippage: z.boolean().default(true),
  slippagePct: z.number().min(0).max(5).default(0.05),
  includeTaxes: z.boolean().default(true),
  benchmarkTickers: z.array(z.string()).default(["^BVSP", "CDI"]),
  riskProfileOverride: z.string().nullable().default(null),
  rebalanceOnRecommendation: z.boolean().default(true),
});

async function verifyAssetOwnership(assetId: string, userId: string): Promise<boolean> {
  const asset = await storage.getAsset(assetId);
  if (!asset) return false;
  const portfolio = await storage.getPortfolio(asset.portfolioId);
  return !!portfolio && portfolio.userId === userId;
}

async function verifyAlertOwnership(alertId: string, userId: string): Promise<boolean> {
  const alertsList = await storage.getAlertsByUser(userId);
  return alertsList.some((a) => a.id === alertId);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.post("/api/v1/auth/register", async (req, res) => {
    try {
      const data = registerSchema.parse(req.body);
      const existing = await storage.getUserByEmail(data.email);
      if (existing) {
        return res.status(400).json({ message: "Email ja cadastrado" });
      }
      const hashedPassword = await hashPassword(data.password);
      const user = await storage.createUser({
        email: data.email,
        hashedPassword,
        name: data.name,
        riskProfile: data.riskProfile || "MODERADO",
      });
      const token = generateToken(user.id);
      res.status(201).json({
        user: { id: user.id, email: user.email, name: user.name, riskProfile: user.riskProfile },
        token,
      });
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.post("/api/v1/auth/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const user = await storage.getUserByEmail(data.email);
      if (!user) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }
      const valid = await comparePassword(data.password, user.hashedPassword);
      if (!valid) {
        return res.status(401).json({ message: "Credenciais invalidas" });
      }
      const token = generateToken(user.id);
      res.json({
        user: { id: user.id, email: user.email, name: user.name, riskProfile: user.riskProfile },
        token,
      });
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.get("/api/v1/auth/me", authMiddleware, async (req, res) => {
    const user = await storage.getUser((req as any).userId);
    if (!user) return res.status(404).json({ message: "Usuario nao encontrado" });
    res.json({ id: user.id, email: user.email, name: user.name, riskProfile: user.riskProfile });
  });

  app.put("/api/v1/auth/profile", authMiddleware, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { name, riskProfile } = req.body;
      const user = await storage.updateUser(userId, { name, riskProfile });
      if (!user) return res.status(404).json({ message: "Usuario nao encontrado" });
      res.json({ id: user.id, email: user.email, name: user.name, riskProfile: user.riskProfile });
    } catch (err: any) {
      res.status(400).json({ message: err.message });
    }
  });

  app.post("/api/v1/portfolios", authMiddleware, async (req, res) => {
    try {
      const data = insertPortfolioSchema.parse(req.body);
      const portfolio = await storage.createPortfolio((req as any).userId, data);
      res.status(201).json(portfolio);
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.get("/api/v1/portfolios", authMiddleware, async (req, res) => {
    const portfoliosList = await storage.getPortfoliosByUser((req as any).userId);
    res.json(portfoliosList);
  });

  app.get("/api/v1/portfolios/:id", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    res.json(portfolio);
  });

  app.get("/api/v1/portfolios/:id/summary", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    const assetsList = await storage.getAssetsByPortfolio(req.params.id);
    let totalInvested = 0;
    let currentValue = 0;
    for (const a of assetsList) {
      totalInvested += parseFloat(a.totalInvested || "0");
      currentValue += parseFloat(a.currentValue || "0");
    }
    const returnPct = totalInvested > 0 ? ((currentValue - totalInvested) / totalInvested) * 100 : 0;

    res.json({
      ...portfolio,
      totalInvested: totalInvested.toFixed(2),
      currentValue: currentValue.toFixed(2),
      overallReturnPct: returnPct.toFixed(2),
      assetsCount: assetsList.length,
      assets: assetsList,
    });
  });

  app.delete("/api/v1/portfolios/:id", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    await storage.deletePortfolio(req.params.id);
    res.json({ message: "Carteira removida com sucesso" });
  });

  app.post("/api/v1/portfolios/:id/assets", authMiddleware, async (req, res) => {
    try {
      const portfolio = await storage.getPortfolio(req.params.id);
      if (!portfolio || portfolio.userId !== (req as any).userId) {
        return res.status(404).json({ message: "Carteira nao encontrada" });
      }
      const data = insertAssetSchema.parse(req.body);
      const asset = await storage.addAsset(req.params.id, data);
      await recalcPortfolio(req.params.id);

      eventBus.publish(portfolioAssetAddedEvent(
        req.params.id,
        (req as any).userId,
        asset.ticker,
        asset.assetType,
        parseFloat(asset.quantity || "0"),
        parseFloat(asset.averagePrice || "0")
      ));

      res.status(201).json(asset);
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.get("/api/v1/portfolios/:id/assets", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    const assetsList = await storage.getAssetsByPortfolio(req.params.id);
    res.json(assetsList);
  });

  app.put("/api/v1/assets/:id", authMiddleware, async (req, res) => {
    try {
      const userId = (req as any).userId;
      if (!(await verifyAssetOwnership(req.params.id, userId))) {
        return res.status(404).json({ message: "Ativo nao encontrado" });
      }
      const asset = await storage.getAsset(req.params.id);
      if (!asset) return res.status(404).json({ message: "Ativo nao encontrado" });
      const { quantity, averagePrice } = req.body;
      const safeUpdate: Record<string, any> = {};
      if (quantity !== undefined) safeUpdate.quantity = quantity;
      if (averagePrice !== undefined) safeUpdate.averagePrice = averagePrice;
      const updated = await storage.updateAsset(req.params.id, safeUpdate);
      if (asset.portfolioId) await recalcPortfolio(asset.portfolioId);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ message: err.message });
    }
  });

  app.delete("/api/v1/assets/:id", authMiddleware, async (req, res) => {
    const userId = (req as any).userId;
    if (!(await verifyAssetOwnership(req.params.id, userId))) {
      return res.status(404).json({ message: "Ativo nao encontrado" });
    }
    const asset = await storage.getAsset(req.params.id);
    if (!asset) return res.status(404).json({ message: "Ativo nao encontrado" });
    const portfolioId = asset.portfolioId;
    await storage.deleteAsset(req.params.id);
    await recalcPortfolio(portfolioId);

    eventBus.publish(portfolioAssetRemovedEvent(portfolioId, userId, asset.ticker));

    res.json({ message: "Ativo removido com sucesso" });
  });

  app.post("/api/v1/assets/:id/transactions", authMiddleware, async (req, res) => {
    try {
      const userId = (req as any).userId;
      if (!(await verifyAssetOwnership(req.params.id, userId))) {
        return res.status(404).json({ message: "Ativo nao encontrado" });
      }
      const asset = await storage.getAsset(req.params.id);
      if (!asset) return res.status(404).json({ message: "Ativo nao encontrado" });
      const data = insertTransactionSchema.parse(req.body);
      const transaction = await storage.addTransaction(req.params.id, data);

      const qty = parseFloat(data.quantity as string);
      const price = parseFloat(data.price as string);
      const currentQty = parseFloat(asset.quantity || "0");
      const currentAvg = parseFloat(asset.averagePrice || "0");

      if (data.type === "COMPRA") {
        const newQty = currentQty + qty;
        const newAvg = (currentQty * currentAvg + qty * price) / newQty;
        await storage.updateAsset(req.params.id, {
          quantity: newQty.toString(),
          averagePrice: newAvg.toFixed(2),
          totalInvested: (newQty * newAvg).toFixed(2),
          currentValue: (newQty * parseFloat(asset.currentPrice || price.toString())).toFixed(2),
        });
      } else {
        const newQty = Math.max(0, currentQty - qty);
        await storage.updateAsset(req.params.id, {
          quantity: newQty.toString(),
          totalInvested: (newQty * currentAvg).toFixed(2),
          currentValue: (newQty * parseFloat(asset.currentPrice || "0")).toFixed(2),
        });
      }
      if (asset.portfolioId) await recalcPortfolio(asset.portfolioId);
      res.status(201).json(transaction);
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.get("/api/v1/portfolios/:id/recommendations", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    const user = await storage.getUser((req as any).userId);
    const assetsList = await storage.getAssetsByPortfolio(req.params.id);
    const recommendations = assetsList.map((a) =>
      generateRecommendation(a, user?.riskProfile || "MODERADO")
    );
    res.json(recommendations);
  });

  app.get("/api/v1/assets/:id/recommendation", authMiddleware, async (req, res) => {
    const userId = (req as any).userId;
    if (!(await verifyAssetOwnership(req.params.id, userId))) {
      return res.status(404).json({ message: "Ativo nao encontrado" });
    }
    const asset = await storage.getAsset(req.params.id);
    if (!asset) return res.status(404).json({ message: "Ativo nao encontrado" });
    const user = await storage.getUser(userId);
    const recommendation = generateRecommendation(asset, user?.riskProfile || "MODERADO");
    res.json(recommendation);
  });

  app.post("/api/v1/portfolios/:id/analyze", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    const user = await storage.getUser((req as any).userId);
    const assetsList = await storage.getAssetsByPortfolio(req.params.id);
    const userId = (req as any).userId;

    eventBus.publish(systemAnalysisEvent(req.params.id, userId, "started", assetsList.length));
    const startMs = Date.now();

    const totalPortfolioValue = assetsList.reduce((sum, a) => sum + parseFloat(a.currentValue || "0"), 0);
    const totalReturn = totalPortfolioValue > 0
      ? assetsList.reduce((sum, a) => sum + parseFloat(a.currentValue || "0") - parseFloat(a.totalInvested || "0"), 0) / totalPortfolioValue * 100
      : 0;

    const recommendations = [];
    for (const asset of assetsList) {
      const oldRec = asset.lastRecommendation || "";
      const rec = generateRecommendation(asset, user?.riskProfile || "MODERADO");

      try {
        const assetValue = parseFloat(asset.currentValue || "0");
        const assetWeight = totalPortfolioValue > 0 ? (assetValue / totalPortfolioValue) * 100 : 0;
        const rulesResult = await rulesIntegration.applyUserRules(
          userId,
          asset.ticker,
          {
            action: rec.recommendation.action,
            score: rec.recommendation.score,
            confidence: rec.recommendation.confidence,
            reasons: [...rec.recommendation.reasons],
          },
          {
            asset_type: asset.assetType,
            sector: asset.sector || "",
            current_price: parseFloat(asset.currentPrice || "0"),
            average_price: parseFloat(asset.averagePrice || "0"),
            return_pct: parseFloat(asset.returnPct || "0"),
            quantity: parseFloat(asset.quantity || "0"),
            total_invested: parseFloat(asset.totalInvested || "0"),
            current_value: assetValue,
            holding_days: asset.purchaseDate
              ? Math.floor((Date.now() - new Date(asset.purchaseDate).getTime()) / 86400000)
              : 0,
            fundamental: {},
            technical: {},
            market_data: {},
          },
          {
            total_value: totalPortfolioValue,
            asset_weight_pct: assetWeight,
            sector_weight_pct: 0,
            portfolio_return_pct: totalReturn,
          },
        );

        rec.recommendation.action = rulesResult.recommendation.action;
        rec.recommendation.score = rulesResult.recommendation.score;
        rec.recommendation.confidence = rulesResult.recommendation.confidence;
        rec.recommendation.reasons = rulesResult.recommendation.reasons;

        if (rulesResult.ruleResults.some(r => r.triggered)) {
          (rec as any).rulesApplied = rulesResult.ruleResults
            .filter(r => r.triggered)
            .map(r => ({ ruleId: r.ruleId, ruleName: r.ruleName, actions: r.actionsExecuted }));
        }
      } catch (err) {
        console.error(`[rules-engine] Error applying rules for ${asset.ticker}:`, err);
      }

      if (rec.recommendation.action === "RETIRAR" || rec.recommendation.action === "REBALANCEAR") {
        try {
          const now = new Date();
          const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
          const taxCtx = await getMonthlyContextForUser(userId, month);
          const holdingDays = asset.purchaseDate
            ? Math.floor((Date.now() - new Date(asset.purchaseDate).getTime()) / 86400000)
            : 0;
          const taxImpact = enrichRecommendationWithTax({
            ticker: asset.ticker,
            assetType: asset.assetType,
            quantity: parseFloat(asset.quantity || "0"),
            currentPrice: parseFloat(asset.currentPrice || "0"),
            averageCost: parseFloat(asset.averagePrice || "0"),
            recommendation: rec.recommendation.action,
            confidence: rec.recommendation.confidence,
            holdingDays,
            monthlyContext: taxCtx,
          });
          (rec as any).taxImpact = taxImpact;
          if (taxImpact.taxChangesDecision) {
            rec.recommendation.action = taxImpact.taxAdjustedRecommendation;
            rec.recommendation.reasons.unshift(taxImpact.taxReasoning);
          } else {
            rec.recommendation.reasons.push(
              `Impacto fiscal: IR estimado de R$ ${taxImpact.estimatedTax.toFixed(2)} (${taxImpact.effectiveTaxRate.toFixed(1)}%). Lucro liquido pos-IR: R$ ${taxImpact.netProfitBrl.toFixed(2)} (${taxImpact.netReturnPct.toFixed(1)}%).`
            );
          }
          if (taxImpact.optimizationSuggestion) {
            rec.recommendation.reasons.push(taxImpact.optimizationSuggestion);
          }
        } catch (err) {
          console.error(`[taxation] Error enriching recommendation for ${asset.ticker}:`, err);
        }
      }

      await storage.updateAsset(asset.id, {
        lastRecommendation: rec.recommendation.action,
        recommendationConfidence: rec.recommendation.confidence.toString(),
        recommendationReasons: rec.recommendation.reasons,
      });
      recommendations.push(rec);

      if (oldRec && oldRec !== rec.recommendation.action) {
        eventBus.publish(recommendationChangedEvent(
          asset.ticker,
          oldRec,
          rec.recommendation.action,
          0,
          rec.recommendation.score,
          rec.recommendation.reasons,
          req.params.id,
          userId
        ));
      }

      if (rec.recommendation.circuitBreakerTriggered) {
        eventBus.publish(circuitBreakerEvent(
          asset.ticker,
          rec.recommendation.circuitBreakerTriggered,
          rec.recommendation.action,
          `Circuit breaker ativado: ${rec.recommendation.circuitBreakerTriggered}`,
          req.params.id,
          userId
        ));
      }
    }
    await storage.updatePortfolio(req.params.id, { lastAnalyzedAt: new Date() });

    eventBus.publish(systemAnalysisEvent(req.params.id, userId, "completed", assetsList.length, Date.now() - startMs));

    res.json({ message: "Analise concluida", recommendations });
  });

  // Old simplified risk-report replaced by Melhoria #5 comprehensive risk management module

  app.post("/api/v1/alerts", authMiddleware, async (req, res) => {
    try {
      const data = insertAlertSchema.parse(req.body);
      const alert = await storage.createAlert((req as any).userId, data);
      res.status(201).json(alert);
    } catch (err: any) {
      res.status(400).json({ message: err.message || "Dados invalidos" });
    }
  });

  app.get("/api/v1/alerts", authMiddleware, async (req, res) => {
    const alertsList = await storage.getAlertsByUser((req as any).userId);
    res.json(alertsList);
  });

  app.delete("/api/v1/alerts/:id", authMiddleware, async (req, res) => {
    const userId = (req as any).userId;
    if (!(await verifyAlertOwnership(req.params.id, userId))) {
      return res.status(404).json({ message: "Alerta nao encontrado" });
    }
    await storage.deleteAlert(req.params.id);
    res.json({ message: "Alerta removido" });
  });

  app.get("/api/v1/dashboard", authMiddleware, async (req, res) => {
    const userId = (req as any).userId;
    const portfoliosList = await storage.getPortfoliosByUser(userId);
    const alertsList = await storage.getAlertsByUser(userId);

    let totalInvested = 0;
    let currentValue = 0;
    const allAssets: any[] = [];

    for (const p of portfoliosList) {
      const pAssets = await storage.getAssetsByPortfolio(p.id);
      for (const a of pAssets) {
        totalInvested += parseFloat(a.totalInvested || "0");
        currentValue += parseFloat(a.currentValue || "0");
        allAssets.push(a);
      }
    }

    const sorted = [...allAssets].sort(
      (a, b) => parseFloat(b.returnPct || "0") - parseFloat(a.returnPct || "0"),
    );

    res.json({
      totalPortfolios: portfoliosList.length,
      totalInvested: Math.round(totalInvested * 100) / 100,
      currentValue: Math.round(currentValue * 100) / 100,
      overallReturnPct:
        totalInvested > 0
          ? Math.round(((currentValue - totalInvested) / totalInvested) * 10000) / 100
          : 0,
      portfolios: portfoliosList,
      recentAlerts: alertsList.slice(0, 5),
      topPerformers: sorted.slice(0, 3),
      worstPerformers: sorted.slice(-3).reverse(),
    });
  });

  // ── Backtest Routes ──

  app.post("/api/v1/portfolios/:id/backtest", authMiddleware, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const portfolio = await storage.getPortfolio(req.params.id);
      if (!portfolio || portfolio.userId !== userId) {
        return res.status(404).json({ message: "Carteira nao encontrada" });
      }

      const parsed = backtestConfigSchema.parse(req.body);

      if (new Date(parsed.startDate) >= new Date(parsed.endDate)) {
        return res.status(400).json({ message: "startDate deve ser anterior a endDate" });
      }
      if (new Date(parsed.endDate) > new Date()) {
        return res.status(400).json({ message: "endDate nao pode ser futura" });
      }

      const config: BacktestConfig = {
        portfolioId: req.params.id,
        ...parsed,
      };

      const run = await storage.createBacktestRun(userId, {
        portfolioId: req.params.id,
        config,
        status: "RUNNING",
      });
      await storage.updateBacktestRun(run.id, { startedAt: new Date() } as any);

      const assetsList = await storage.getAssetsByPortfolio(req.params.id);
      const user = await storage.getUser(userId);

      const assetsForBacktest = assetsList.map(a => ({
        ticker: a.ticker,
        assetType: a.assetType,
        quantity: parseFloat(a.quantity || "0"),
        averagePrice: parseFloat(a.averagePrice || "0"),
      }));

      const result = await runBacktest(config, assetsForBacktest, user?.riskProfile || "MODERADO");

      await storage.updateBacktestRun(run.id, {
        status: "COMPLETED",
        completedAt: new Date(),
        durationSeconds: result.durationSeconds.toFixed(2),
        totalReturnPct: result.metrics.totalReturnPct.toFixed(2),
        annualizedReturnPct: result.metrics.annualizedReturnPct.toFixed(2),
        sharpeRatio: result.metrics.sharpeRatio.toFixed(3),
        maxDrawdownPct: result.metrics.maxDrawdownPct.toFixed(2),
        accuracyPct: result.metrics.accuracyPct.toFixed(1),
        totalTrades: result.metrics.totalTrades,
        fullResult: result as any,
      } as any);

      for (const trade of result.trades) {
        await storage.createBacktestTrade({
          backtestRunId: run.id,
          date: trade.date,
          ticker: trade.ticker,
          action: trade.action,
          quantity: trade.quantity.toString(),
          price: trade.price.toString(),
          totalValue: trade.totalValue.toString(),
          costBasis: trade.costBasis.toString(),
          transactionCost: trade.transactionCost.toString(),
          slippageCost: trade.slippageCost.toString(),
          taxAmount: trade.taxAmount.toString(),
          netValue: trade.netValue.toString(),
          pnl: trade.pnl.toString(),
          recommendationScore: trade.recommendationScore?.toString(),
          recommendationConfidence: trade.recommendationConfidence?.toString(),
          reason: trade.reason,
        });
      }

      res.json({ runId: run.id, status: "COMPLETED", metrics: result.metrics });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro ao executar backtest" });
    }
  });

  app.get("/api/v1/backtest/:runId", authMiddleware, async (req, res) => {
    const run = await storage.getBacktestRun(req.params.runId);
    if (!run) return res.status(404).json({ message: "Backtest nao encontrado" });
    const portfolio = await storage.getPortfolio(run.portfolioId);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Backtest nao encontrado" });
    }

    res.json({
      id: run.id,
      portfolioId: run.portfolioId,
      status: run.status,
      config: run.config,
      metricsSummary: {
        totalReturnPct: run.totalReturnPct,
        annualizedReturnPct: run.annualizedReturnPct,
        sharpeRatio: run.sharpeRatio,
        maxDrawdownPct: run.maxDrawdownPct,
        accuracyPct: run.accuracyPct,
        totalTrades: run.totalTrades,
      },
      durationSeconds: run.durationSeconds,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      createdAt: run.createdAt,
    });
  });

  app.get("/api/v1/backtest/:runId/full", authMiddleware, async (req, res) => {
    const run = await storage.getBacktestRun(req.params.runId);
    if (!run) return res.status(404).json({ message: "Backtest nao encontrado" });
    const portfolio = await storage.getPortfolio(run.portfolioId);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Backtest nao encontrado" });
    }
    res.json(run.fullResult || {});
  });

  app.get("/api/v1/backtest/:runId/equity-curve", authMiddleware, async (req, res) => {
    const run = await storage.getBacktestRun(req.params.runId);
    if (!run) return res.status(404).json({ message: "Backtest nao encontrado" });
    const portfolio = await storage.getPortfolio(run.portfolioId);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Backtest nao encontrado" });
    }
    const fullResult = run.fullResult as any;
    res.json(fullResult?.equityCurve || []);
  });

  app.get("/api/v1/backtest/:runId/trades", authMiddleware, async (req, res) => {
    const run = await storage.getBacktestRun(req.params.runId);
    if (!run) return res.status(404).json({ message: "Backtest nao encontrado" });
    const portfolio = await storage.getPortfolio(run.portfolioId);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Backtest nao encontrado" });
    }
    const page = parseInt(req.query.page as string) || 1;
    const perPage = Math.min(parseInt(req.query.per_page as string) || 20, 100);
    const result = await storage.getBacktestTradesByRun(run.id, page, perPage);
    res.json({ trades: result.trades, total: result.total, page, perPage });
  });

  app.get("/api/v1/portfolios/:id/backtest/history", authMiddleware, async (req, res) => {
    const portfolio = await storage.getPortfolio(req.params.id);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Carteira nao encontrada" });
    }
    const runs = await storage.getBacktestRunsByPortfolio(req.params.id);
    res.json(runs.map(r => ({
      id: r.id,
      status: r.status,
      config: r.config,
      totalReturnPct: r.totalReturnPct,
      annualizedReturnPct: r.annualizedReturnPct,
      sharpeRatio: r.sharpeRatio,
      maxDrawdownPct: r.maxDrawdownPct,
      accuracyPct: r.accuracyPct,
      totalTrades: r.totalTrades,
      durationSeconds: r.durationSeconds,
      createdAt: r.createdAt,
    })));
  });

  app.delete("/api/v1/backtest/:runId", authMiddleware, async (req, res) => {
    const run = await storage.getBacktestRun(req.params.runId);
    if (!run) return res.status(404).json({ message: "Backtest nao encontrado" });
    const portfolio = await storage.getPortfolio(run.portfolioId);
    if (!portfolio || portfolio.userId !== (req as any).userId) {
      return res.status(404).json({ message: "Backtest nao encontrado" });
    }
    await storage.deleteBacktestRun(run.id);
    res.json({ message: "Backtest removido com sucesso" });
  });

  // ===================== PORTFOLIO INTELLIGENCE =====================

  async function buildIntelligence(portfolioId: string, userId: string) {
    const portfolio = await storage.getPortfolio(portfolioId);
    if (!portfolio || portfolio.userId !== userId) return null;

    const user = await storage.getUser(userId);
    const assetsList = await storage.getAssetsByPortfolio(portfolioId);
    if (assetsList.length === 0) return null;

    const endDate = new Date().toISOString().slice(0, 10);
    const start = new Date();
    start.setDate(start.getDate() - 120);
    const startDate = start.toISOString().slice(0, 10);

    const priceHistories: Record<string, number[]> = {};
    for (const asset of assetsList) {
      const history = generatePriceHistory(
        asset.ticker,
        startDate,
        endDate,
        parseFloat(asset.currentPrice || "50")
      );
      priceHistories[asset.ticker] = history.bars.map((b) => b.close);
    }

    const individualRecs: Record<string, any> = {};
    for (const asset of assetsList) {
      individualRecs[asset.ticker] = analyzeAsset(asset, user?.riskProfile || "MODERADO");
    }

    const assetsForAnalysis = assetsList.map((a) => ({
      ticker: a.ticker,
      currentValue: parseFloat(a.currentValue || "0"),
      assetType: a.assetType,
    }));

    const result = await analyzePortfolioIntelligence(
      assetsForAnalysis,
      priceHistories,
      individualRecs,
      90
    );
    return result;
  }

  app.get("/api/v1/portfolios/:id/intelligence", authMiddleware, async (req, res) => {
    try {
      const result = await buildIntelligence(req.params.id, (req as any).userId);
      if (!result) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro na analise de inteligencia" });
    }
  });

  app.get("/api/v1/portfolios/:id/correlation-matrix", authMiddleware, async (req, res) => {
    try {
      const result = await buildIntelligence(req.params.id, (req as any).userId);
      if (!result) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      res.json({ correlationMatrix: result.correlationMatrix, clusters: result.clusters });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro" });
    }
  });

  app.get("/api/v1/portfolios/:id/concentration", authMiddleware, async (req, res) => {
    try {
      const result = await buildIntelligence(req.params.id, (req as any).userId);
      if (!result) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      res.json(result.concentration);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro" });
    }
  });

  app.get("/api/v1/portfolios/:id/factor-exposure", authMiddleware, async (req, res) => {
    try {
      const result = await buildIntelligence(req.params.id, (req as any).userId);
      if (!result) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      res.json(result.factorExposures);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro" });
    }
  });

  app.get("/api/v1/portfolios/:id/diversification-score", authMiddleware, async (req, res) => {
    try {
      const result = await buildIntelligence(req.params.id, (req as any).userId);
      if (!result) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      res.json(result.diversificationScore);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro" });
    }
  });

  async function getRiskAssets(portfolioId: string, userId: string) {
    const portfolio = await storage.getPortfolio(portfolioId);
    if (!portfolio || portfolio.userId !== userId) return null;
    const assetsList = await storage.getAssetsByPortfolio(portfolioId);
    if (assetsList.length === 0) return null;
    return assetsList.map(a => ({
      ticker: a.ticker,
      currentValue: parseFloat(a.currentValue || "0"),
      assetType: a.assetType,
    }));
  }

  async function getUserProfile(userId: string): Promise<string> {
    const user = await storage.getUser(userId);
    return user?.riskProfile || "MODERADO";
  }

  async function getDiversificationScoreForRisk(portfolioId: string, userId: string): Promise<number> {
    try {
      const result = await buildIntelligence(portfolioId, userId);
      return result?.diversificationScore?.overallScore ?? 50;
    } catch {
      return 50;
    }
  }

  app.get("/api/v1/portfolios/:id/risk-report", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const horizonDays = Math.min(730, Math.max(30, parseInt(req.query.horizon_days as string) || 180));
      const confidence = Math.min(0.99, Math.max(0.90, parseFloat(req.query.confidence as string) || 0.95));
      const numSimulations = Math.min(50000, Math.max(1000, parseInt(req.query.num_simulations as string) || 10000));
      const profile = await getUserProfile((req as any).userId);
      const divScore = await getDiversificationScoreForRisk(req.params.id, (req as any).userId);
      const report = await generateRiskReport(assets, req.params.id, profile, horizonDays, confidence, numSimulations, divScore);
      res.json(report);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro ao gerar relatorio de risco" });
    }
  });

  app.get("/api/v1/portfolios/:id/var", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const confidence = parseFloat(req.query.confidence as string) || 0.95;
      const result = await generateVaROnly(assets, confidence);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro no calculo de VaR" });
    }
  });

  app.get("/api/v1/portfolios/:id/monte-carlo", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const horizonDays = parseInt(req.query.horizon_days as string) || 180;
      const numSimulations = Math.min(50000, parseInt(req.query.num_simulations as string) || 10000);
      const result = await generateMonteCarloOnly(assets, horizonDays, numSimulations);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro na simulacao Monte Carlo" });
    }
  });

  app.get("/api/v1/portfolios/:id/stress-tests", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const results = await generateStressTests(assets);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro nos stress tests" });
    }
  });

  app.post("/api/v1/portfolios/:id/stress-tests/custom", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const scenario = {
        scenarioId: "custom_" + Date.now(),
        name: req.body.name || "Cenario Customizado",
        description: req.body.description || "",
        severity: (req.body.severity as any) || ScenarioSeverity.MODERATE,
        factorShocks: req.body.factorShocks || {},
        indexShocks: req.body.indexShocks || {},
        historicalReference: null,
        historicalDateRange: null,
      };
      const result = await generateCustomStressTest(assets, scenario);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro no stress test customizado" });
    }
  });

  app.get("/api/v1/portfolios/:id/risk-score", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const profile = await getUserProfile((req as any).userId);
      const divScore = await getDiversificationScoreForRisk(req.params.id, (req as any).userId);
      const result = await generateRiskScoreOnly(assets, profile, divScore);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro no calculo do risk score" });
    }
  });

  app.get("/api/v1/portfolios/:id/drawdown", authMiddleware, async (req, res) => {
    try {
      const assets = await getRiskAssets(req.params.id, (req as any).userId);
      if (!assets) return res.status(404).json({ message: "Carteira nao encontrada ou sem ativos" });
      const result = await generateDrawdownOnly(assets);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Erro na analise de drawdown" });
    }
  });

  app.get("/api/v1/ws/stats", authMiddleware, async (_req, res) => {
    res.json(getWsStats());
  });

  async function recalcPortfolio(portfolioId: string) {
    const assetsList = await storage.getAssetsByPortfolio(portfolioId);
    let totalInvested = 0;
    let currentValue = 0;
    for (const a of assetsList) {
      totalInvested += parseFloat(a.totalInvested || "0");
      currentValue += parseFloat(a.currentValue || "0");
    }
    const returnPct = totalInvested > 0 ? ((currentValue - totalInvested) / totalInvested) * 100 : 0;
    await storage.updatePortfolio(portfolioId, {
      totalInvested: totalInvested.toFixed(2),
      currentValue: currentValue.toFixed(2),
      overallReturnPct: returnPct.toFixed(2),
    });
  }

  // ===================== MARKET DATA SERVICE =====================

  app.get("/api/v1/market/health", async (_req, res) => {
    try {
      const service = getMarketDataService();
      const health = await service.getHealth();
      const cacheStats = service.getCacheStats();
      const cbStates = service.getCircuitBreakerStates();
      res.json({ providers: health, cache: cacheStats, circuitBreakers: cbStates });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/market/quote/:ticker", authMiddleware, async (req, res) => {
    try {
      const { ticker } = req.params;
      const service = getMarketDataService();
      const quote = await service.getQuote(ticker);
      res.json({
        quote,
        meta: {
          source: quote.source,
          freshness: quote.freshness,
          confidence: quote.confidence,
          fetchedAt: quote.fetchedAt,
        },
      });
    } catch (e: any) {
      res.status(503).json({ message: e.message });
    }
  });

  app.post("/api/v1/market/quotes/batch", authMiddleware, async (req, res) => {
    try {
      const { tickers } = req.body;
      if (!Array.isArray(tickers) || !tickers.length) {
        return res.status(400).json({ message: "tickers array required" });
      }
      const service = getMarketDataService();
      const quotes = await service.getBatchQuotes(tickers);
      const result: Record<string, any> = {};
      for (const [ticker, q] of Object.entries(quotes)) {
        result[ticker] = {
          quote: q,
          meta: { source: q.source, freshness: q.freshness, confidence: q.confidence },
        };
      }
      res.json(result);
    } catch (e: any) {
      res.status(503).json({ message: e.message });
    }
  });

  app.get("/api/v1/market/historical/:ticker", authMiddleware, async (req, res) => {
    try {
      const { ticker } = req.params;
      const { start, end, interval } = req.query;
      const startDate = (start as string) || new Date(Date.now() - 365 * 86400000).toISOString().split("T")[0];
      const endDate = (end as string) || new Date().toISOString().split("T")[0];
      const service = getMarketDataService();
      const data = await service.getHistorical(ticker, startDate, endDate, (interval as string) || "1d");
      res.json(data);
    } catch (e: any) {
      res.status(503).json({ message: e.message });
    }
  });

  app.get("/api/v1/market/macro/:indicatorId", authMiddleware, async (req, res) => {
    try {
      const { indicatorId } = req.params;
      const service = getMarketDataService();
      const data = await service.getMacro(indicatorId);
      res.json(data);
    } catch (e: any) {
      res.status(503).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════
  // Rules Engine
  // ══════════════════════════════════════════

  app.get("/api/v1/rules/templates", authMiddleware, async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      let templates = RULE_TEMPLATES;
      if (category) {
        templates = templates.filter((t) => t.category === category);
      }
      res.json(templates);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/rules", authMiddleware, async (req, res) => {
    try {
      const rules = await storage.getUserRulesByUserId(req.userId!);
      res.json(rules);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/v1/rules", authMiddleware, async (req, res) => {
    try {
      const existing = await storage.getUserRulesByUserId(req.userId!);
      if (existing.length >= 50) {
        return res.status(400).json({ message: "Limite de 50 regras por usuario atingido." });
      }
      const parsed = rulePayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors.map(e => e.message).join(", ") });
      }
      const data = parsed.data;
      const rule = await storage.createUserRule(req.userId!, {
        name: data.name,
        description: data.description,
        isActive: data.isActive,
        priority: data.priority,
        scope: data.scope,
        scopeFilter: data.scopeFilter,
        conditionGroup: data.conditionGroup,
        actions: data.actions,
        templateId: data.templateId || null,
      });
      res.status(201).json(rule);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.put("/api/v1/rules/:id", authMiddleware, async (req, res) => {
    try {
      const existing = await storage.getUserRule(req.params.id);
      if (!existing || existing.userId !== req.userId) {
        return res.status(404).json({ message: "Regra nao encontrada" });
      }
      const partial = rulePayloadSchema.partial().safeParse(req.body);
      if (!partial.success) {
        return res.status(400).json({ message: partial.error.errors.map(e => e.message).join(", ") });
      }
      const data = partial.data;
      const rule = await storage.updateUserRule(req.params.id, {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
        ...(data.priority !== undefined && { priority: data.priority }),
        ...(data.scope !== undefined && { scope: data.scope }),
        ...(data.scopeFilter !== undefined && { scopeFilter: data.scopeFilter }),
        ...(data.conditionGroup !== undefined && { conditionGroup: data.conditionGroup }),
        ...(data.actions !== undefined && { actions: data.actions }),
      });
      res.json(rule);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.delete("/api/v1/rules/:id", authMiddleware, async (req, res) => {
    try {
      const existing = await storage.getUserRule(req.params.id);
      if (!existing || existing.userId !== req.userId) {
        return res.status(404).json({ message: "Regra nao encontrada" });
      }
      await storage.deleteUserRule(req.params.id);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.patch("/api/v1/rules/:id/toggle", authMiddleware, async (req, res) => {
    try {
      const existing = await storage.getUserRule(req.params.id);
      if (!existing || existing.userId !== req.userId) {
        return res.status(404).json({ message: "Regra nao encontrada" });
      }
      const rule = await storage.toggleUserRule(req.params.id);
      res.json(rule);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/v1/rules/from-template", authMiddleware, async (req, res) => {
    try {
      const existing = await storage.getUserRulesByUserId(req.userId!);
      if (existing.length >= 50) {
        return res.status(400).json({ message: "Limite de 50 regras por usuario atingido." });
      }
      const { templateId, customizations } = req.body;
      const template = RULE_TEMPLATES.find((t) => t.templateId === templateId);
      if (!template) {
        return res.status(404).json({ message: "Template nao encontrado" });
      }

      const config = JSON.parse(JSON.stringify(template.defaultConfig));
      if (customizations && typeof customizations === "object") {
        for (const [field, value] of Object.entries(customizations)) {
          for (const cond of config.conditionGroup.conditions) {
            if (cond.field === field) {
              cond.value = value;
            }
          }
        }
      }

      const rule = await storage.createUserRule(req.userId!, {
        name: template.name,
        description: template.description,
        isActive: true,
        priority: 3,
        scope: config.scope,
        scopeFilter: config.scopeFilter || {},
        conditionGroup: config.conditionGroup,
        actions: config.actions,
        templateId,
      });
      res.status(201).json(rule);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/v1/rules/test", authMiddleware, async (req, res) => {
    try {
      const testParsed = rulePayloadSchema.pick({ conditionGroup: true, actions: true }).merge(z.object({
        name: z.string().optional(),
        description: z.string().optional(),
        scope: z.string().optional(),
        scopeFilter: z.record(z.any()).optional(),
        priority: z.number().int().min(1).max(5).optional(),
      })).safeParse(req.body);
      if (!testParsed.success) {
        return res.status(400).json({ message: testParsed.error.errors.map(e => e.message).join(", ") });
      }
      const { name, description, scope, scopeFilter, conditionGroup, actions, priority } = testParsed.data;

      const ruleDef: RuleDefinition = {
        name: name || "Teste",
        description: description || "",
        isActive: true,
        priority: priority || 3,
        scope: scope || "all_assets",
        scopeFilter: scopeFilter || {},
        conditionGroup,
        actions,
      };

      const portfolios = await storage.getPortfoliosByUser(req.userId!);
      const results: any[] = [];

      for (const portfolio of portfolios) {
        const allAssets = await storage.getAssetsByPortfolio(portfolio.id);
        const totalValue = allAssets.reduce((s, a) => s + Number(a.currentValue || 0), 0);

        for (const asset of allAssets) {
          const ctx = {
            user_id: req.userId!,
            asset: {
              ticker: asset.ticker,
              asset_type: asset.assetType,
              current_price: Number(asset.currentPrice || 0),
              average_price: Number(asset.averagePrice || 0),
              return_pct: Number(asset.returnPct || 0),
              quantity: Number(asset.quantity || 0),
              total_invested: Number(asset.totalInvested || 0),
              current_value: Number(asset.currentValue || 0),
            },
            portfolio: {
              total_value: totalValue,
              asset_weight_pct: totalValue > 0 ? (Number(asset.currentValue || 0) / totalValue) * 100 : 0,
            },
            recommendation: {
              action: asset.lastRecommendation || "MANTER",
              score: 50,
              confidence: Number(asset.recommendationConfidence || 0),
            },
          };
          const result = rulesEngine.evaluateRuleDefinition(ruleDef, ctx as any);
          results.push(result);
        }
      }

      res.json({
        totalEvaluations: results.length,
        triggered: results.filter((r) => r.triggered).length,
        results,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  async function getMonthlyContextForUser(userId: string, month: string): Promise<MonthlyContext> {
    const records = await storage.getTaxRecordsByMonth(userId, month);
    const prejuizos = await storage.getPrejuizosAcumulados(userId);

    const getPrejuizo = (tipo: string) => {
      const p = prejuizos.find(pr => pr.tipo === tipo);
      return p ? parseFloat(p.saldo || "0") : 0;
    };

    let totalVendasAcoes = 0, totalVendasCripto = 0, totalVendasAcoesUs = 0;
    for (const r of records) {
      const val = parseFloat(r.totalSaleValue || "0");
      if (r.assetClass === "acoes_br") totalVendasAcoes += val;
      else if (r.assetClass === "cripto") totalVendasCripto += val;
      else if (r.assetClass === "acoes_us" || r.assetClass === "bdr") totalVendasAcoesUs += val;
    }

    return {
      totalVendasAcoes,
      totalVendasCripto,
      totalVendasAcoesUs,
      prejuizoSwing: getPrejuizo("swing_trade"),
      prejuizoDay: getPrejuizo("day_trade"),
      prejuizoFii: getPrejuizo("fii"),
      prejuizoCripto: getPrejuizo("cripto"),
    };
  }

  app.get("/api/v1/tax/simulate-sale", authMiddleware, async (req, res) => {
    try {
      const { ticker, quantity, salePrice } = req.query;
      if (!ticker || !quantity) {
        return res.status(400).json({ message: "ticker e quantity sao obrigatorios" });
      }
      const userId = req.userId!;
      const allAssets = await storage.getAllAssets();
      const userPortfolios = await storage.getPortfoliosByUser(userId);
      const portfolioIds = new Set(userPortfolios.map(p => p.id));
      const asset = allAssets.find(a => a.ticker === ticker && portfolioIds.has(a.portfolioId));

      if (!asset) {
        return res.status(404).json({ message: "Ativo nao encontrado na sua carteira" });
      }

      const qty = parseFloat(quantity as string);
      const price = salePrice ? parseFloat(salePrice as string) : parseFloat(asset.currentPrice || "0");
      const avgCost = parseFloat(asset.averagePrice || "0");
      const taxClass = mapAssetTypeToTaxClass(asset.assetType);

      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const ctx = await getMonthlyContextForUser(userId, month);

      if (taxClass === "acoes_br") ctx.totalVendasAcoes += qty * price;
      else if (taxClass === "cripto") ctx.totalVendasCripto += qty * price;
      else if (taxClass === "acoes_us" || taxClass === "bdr") ctx.totalVendasAcoesUs += qty * price;

      const holdingDays = asset.purchaseDate
        ? Math.floor((Date.now() - new Date(asset.purchaseDate).getTime()) / 86400000)
        : 0;

      const sale = buildSaleTransaction({
        ticker: asset.ticker,
        assetClass: taxClass,
        quantity: qty,
        salePrice: price,
        averageCost: avgCost,
        holdingDays,
      });

      const result = calculateTax(sale, ctx);
      res.json({ ...result, disclaimer: TAX_DISCLAIMER });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/monthly-summary/current", authMiddleware, async (req, res) => {
    try {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const userId = req.userId!;
      const records = await storage.getTaxRecordsByMonth(userId, month);
      const ctx = await getMonthlyContextForUser(userId, month);

      let totalImpostoMes = 0, totalLucroLiquido = 0;
      const taxResults: any[] = [];

      for (const r of records) {
        totalImpostoMes += parseFloat(r.impostoAPagar || "0");
        totalLucroLiquido += parseFloat(r.netProfit || "0") - parseFloat(r.impostoAPagar || "0");
      }

      const darfs = calculateDARFs(month, records.map(r => ({
        transaction: { assetClass: r.assetClass, totalSaleValue: parseFloat(r.totalSaleValue || "0"), netProfit: parseFloat(r.netProfit || "0") } as any,
        isExempt: r.isExempt || false,
        impostoAPagar: parseFloat(r.impostoAPagar || "0"),
        prejuizoCompensado: 0,
        prejuizoRestanteApos: 0,
        lucroTributavel: 0,
        aliquota: 0,
        impostoDevido: 0,
        irrfRetido: 0,
        lucroLiquidoPosImposto: 0,
        effectiveTaxRate: 0,
        interpretation: "",
      })));

      res.json({
        month,
        totalVendasAcoes: ctx.totalVendasAcoes,
        totalVendasCripto: ctx.totalVendasCripto,
        totalVendasAcoesUs: ctx.totalVendasAcoesUs,
        totalVendasFii: records.filter(r => r.assetClass === "fii").reduce((s, r) => s + parseFloat(r.totalSaleValue || "0"), 0),
        totalVendasEtf: records.filter(r => r.assetClass?.startsWith("etf")).reduce((s, r) => s + parseFloat(r.totalSaleValue || "0"), 0),
        isencaoAcoesAplicada: ctx.totalVendasAcoes <= 20000,
        isencaoCriptoAplicada: ctx.totalVendasCripto <= 35000,
        darfs,
        totalImpostoMes,
        totalLucroLiquido,
        records,
        prejuizos: {
          swing_trade: ctx.prejuizoSwing,
          day_trade: ctx.prejuizoDay,
          fii: ctx.prejuizoFii,
          cripto: ctx.prejuizoCripto,
        },
        disclaimer: TAX_DISCLAIMER,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/monthly-summary/:month", authMiddleware, async (req, res) => {
    try {
      const { month } = req.params;
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ message: "Formato de mes invalido. Use AAAA-MM." });
      }
      const userId = req.userId!;
      const records = await storage.getTaxRecordsByMonth(userId, month);
      const ctx = await getMonthlyContextForUser(userId, month);

      let totalImpostoMes = 0, totalLucroLiquido = 0;
      for (const r of records) {
        totalImpostoMes += parseFloat(r.impostoAPagar || "0");
        totalLucroLiquido += parseFloat(r.netProfit || "0") - parseFloat(r.impostoAPagar || "0");
      }

      const darfs = calculateDARFs(month, records.map(r => ({
        transaction: { assetClass: r.assetClass, totalSaleValue: parseFloat(r.totalSaleValue || "0"), netProfit: parseFloat(r.netProfit || "0") } as any,
        isExempt: r.isExempt || false,
        impostoAPagar: parseFloat(r.impostoAPagar || "0"),
        prejuizoCompensado: 0, prejuizoRestanteApos: 0, lucroTributavel: 0, aliquota: 0, impostoDevido: 0, irrfRetido: 0, lucroLiquidoPosImposto: 0, effectiveTaxRate: 0, interpretation: "",
      })));

      res.json({
        month,
        totalVendasAcoes: ctx.totalVendasAcoes,
        totalVendasCripto: ctx.totalVendasCripto,
        totalVendasAcoesUs: ctx.totalVendasAcoesUs,
        totalVendasFii: records.filter(r => r.assetClass === "fii").reduce((s, r) => s + parseFloat(r.totalSaleValue || "0"), 0),
        totalVendasEtf: records.filter(r => r.assetClass?.startsWith("etf")).reduce((s, r) => s + parseFloat(r.totalSaleValue || "0"), 0),
        isencaoAcoesAplicada: ctx.totalVendasAcoes <= 20000,
        isencaoCriptoAplicada: ctx.totalVendasCripto <= 35000,
        darfs,
        totalImpostoMes,
        totalLucroLiquido,
        records,
        disclaimer: TAX_DISCLAIMER,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/prejuizo-acumulado", authMiddleware, async (req, res) => {
    try {
      const prejuizos = await storage.getPrejuizosAcumulados(req.userId!);
      const tipos = ["swing_trade", "day_trade", "fii", "cripto"];
      const labels: Record<string, string> = {
        swing_trade: "Swing Trade",
        day_trade: "Day Trade",
        fii: "FIIs",
        cripto: "Cripto",
      };

      const result = tipos.map(tipo => {
        const p = prejuizos.find(pr => pr.tipo === tipo);
        return {
          tipo,
          label: labels[tipo] || tipo,
          saldo: p ? parseFloat(p.saldo || "0") : 0,
        };
      });

      res.json({ prejuizos: result, disclaimer: TAX_DISCLAIMER });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/darf/:month", authMiddleware, async (req, res) => {
    try {
      const { month } = req.params;
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ message: "Formato invalido. Use AAAA-MM." });
      }
      const records = await storage.getTaxRecordsByMonth(req.userId!, month);

      const darfs = calculateDARFs(month, records.map(r => ({
        transaction: { assetClass: r.assetClass, totalSaleValue: parseFloat(r.totalSaleValue || "0"), netProfit: parseFloat(r.netProfit || "0") } as any,
        isExempt: r.isExempt || false,
        impostoAPagar: parseFloat(r.impostoAPagar || "0"),
        prejuizoCompensado: 0, prejuizoRestanteApos: 0, lucroTributavel: 0, aliquota: 0, impostoDevido: 0, irrfRetido: 0, lucroLiquidoPosImposto: 0, effectiveTaxRate: 0, interpretation: "",
      })));

      res.json({ month, darfs, disclaimer: TAX_DISCLAIMER });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/optimization-suggestions", authMiddleware, async (req, res) => {
    try {
      const userId = req.userId!;
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const ctx = await getMonthlyContextForUser(userId, month);
      const records = await storage.getTaxRecordsByMonth(userId, month);

      const allAssets = await storage.getAllAssets();
      const userPortfolios = await storage.getPortfoliosByUser(userId);
      const portfolioIds = new Set(userPortfolios.map(p => p.id));
      const userAssets = allAssets.filter(a => portfolioIds.has(a.portfolioId));

      const suggestions = generateOptimizationSuggestions({
        totalVendasAcoesMes: ctx.totalVendasAcoes,
        totalVendasCriptoMes: ctx.totalVendasCripto,
        taxResults: records.map(r => ({
          transaction: { assetClass: r.assetClass, netProfit: parseFloat(r.netProfit || "0"), totalSaleValue: parseFloat(r.totalSaleValue || "0") } as any,
          isExempt: r.isExempt || false,
          impostoAPagar: parseFloat(r.impostoAPagar || "0"),
          prejuizoCompensado: 0, prejuizoRestanteApos: 0, lucroTributavel: 0, aliquota: 0, impostoDevido: 0, irrfRetido: 0, lucroLiquidoPosImposto: 0, effectiveTaxRate: 0, interpretation: "",
        })),
        assets: userAssets.map(a => ({
          ticker: a.ticker,
          assetType: a.assetType,
          returnPct: parseFloat(a.returnPct || "0"),
          currentValue: parseFloat(a.currentValue || "0"),
          holdingDays: a.purchaseDate ? Math.floor((Date.now() - new Date(a.purchaseDate).getTime()) / 86400000) : 0,
        })),
        prejuizoSwing: ctx.prejuizoSwing,
        prejuizoFii: ctx.prejuizoFii,
        prejuizoCripto: ctx.prejuizoCripto,
      });

      res.json({ suggestions, disclaimer: TAX_DISCLAIMER });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/v1/tax/year-summary/:year", authMiddleware, async (req, res) => {
    try {
      const year = parseInt(req.params.year);
      if (isNaN(year) || year < 2020 || year > 2030) {
        return res.status(400).json({ message: "Ano invalido" });
      }
      const userId = req.userId!;
      const allRecords = await storage.getTaxRecordsByUser(userId);
      const yearRecords = allRecords.filter(r => {
        const d = new Date(r.saleDate);
        return d.getFullYear() === year;
      });

      const byMonth: Record<string, { vendas: number; lucroTributavel: number; irPago: number; darfPaid: boolean }> = {};
      for (let m = 1; m <= 12; m++) {
        const key = `${year}-${String(m).padStart(2, "0")}`;
        byMonth[key] = { vendas: 0, lucroTributavel: 0, irPago: 0, darfPaid: true };
      }

      let totalVendas = 0, totalLucroTributavel = 0, totalIrPago = 0;
      for (const r of yearRecords) {
        const d = new Date(r.saleDate);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const val = parseFloat(r.totalSaleValue || "0");
        const lt = parseFloat(r.lucroTributavel || "0");
        const ir = parseFloat(r.impostoAPagar || "0");
        if (byMonth[key]) {
          byMonth[key].vendas += val;
          byMonth[key].lucroTributavel += lt;
          byMonth[key].irPago += ir;
          if (!r.darfPaid && ir > 0) byMonth[key].darfPaid = false;
        }
        totalVendas += val;
        totalLucroTributavel += lt;
        totalIrPago += ir;
      }

      res.json({
        year,
        months: Object.entries(byMonth).map(([month, data]) => ({ month, ...data })),
        totals: { totalVendas, totalLucroTributavel, totalIrPago },
        totalRecords: yearRecords.length,
        disclaimer: TAX_DISCLAIMER,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  const recordSaleSchema = z.object({
    ticker: z.string().min(1),
    quantity: z.union([z.string(), z.number()]).transform(v => parseFloat(String(v))).refine(v => v > 0, "quantity deve ser positivo"),
    salePrice: z.union([z.string(), z.number()]).transform(v => parseFloat(String(v))).refine(v => v > 0, "salePrice deve ser positivo"),
    assetClass: z.enum(["acoes_br", "fii", "etf_rv", "cripto", "acoes_us", "bdr", "renda_fixa", "renda_fixa_isenta"]).optional(),
    operationType: z.enum(["swing_trade", "day_trade"]).optional().default("swing_trade"),
    transactionCosts: z.union([z.string(), z.number()]).transform(v => parseFloat(String(v))).optional().default(0),
  });

  app.post("/api/v1/tax/record-sale", authMiddleware, async (req, res) => {
    try {
      const parsed = recordSaleSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Dados invalidos", errors: parsed.error.flatten().fieldErrors });
      }

      const { ticker, quantity, salePrice, assetClass, operationType, transactionCosts } = parsed.data;

      const userId = req.userId!;
      const allAssets = await storage.getAllAssets();
      const userPortfolios = await storage.getPortfoliosByUser(userId);
      const portfolioIds = new Set(userPortfolios.map(p => p.id));
      const asset = allAssets.find(a => a.ticker === ticker && portfolioIds.has(a.portfolioId));

      if (!asset) {
        return res.status(404).json({ message: "Ativo nao encontrado na sua carteira. Registre o ativo antes de registrar uma venda." });
      }

      const avgCost = parseFloat(asset.averagePrice || "0");
      const taxClass = assetClass || mapAssetTypeToTaxClass(asset.assetType);

      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const ctx = await getMonthlyContextForUser(userId, month);

      const holdingDays = asset?.purchaseDate
        ? Math.floor((Date.now() - new Date(asset.purchaseDate).getTime()) / 86400000)
        : 0;

      const sale = buildSaleTransaction({
        ticker,
        assetClass: taxClass,
        operationType: operationType,
        quantity,
        salePrice,
        averageCost: avgCost,
        transactionCosts: transactionCosts || 0,
        holdingDays,
      });

      if (taxClass === "acoes_br") ctx.totalVendasAcoes += sale.totalSaleValue;
      else if (taxClass === "cripto") ctx.totalVendasCripto += sale.totalSaleValue;
      else if (taxClass === "acoes_us" || taxClass === "bdr") ctx.totalVendasAcoesUs += sale.totalSaleValue;

      const result = calculateTax(sale, ctx);

      const record = await storage.createTaxRecord({
        userId,
        ticker,
        assetClass: taxClass,
        operationType: sale.operationType,
        saleDate: now,
        quantity: sale.quantity.toString(),
        salePrice: sale.salePrice.toString(),
        averageCost: sale.averageCost.toString(),
        totalSaleValue: sale.totalSaleValue.toString(),
        grossProfit: sale.grossProfit.toString(),
        transactionCosts: sale.transactionCosts.toString(),
        netProfit: sale.netProfit.toString(),
        isExempt: result.isExempt,
        exemptionReason: result.exemptionReason || null,
        prejuizoCompensado: result.prejuizoCompensado.toString(),
        lucroTributavel: result.lucroTributavel.toString(),
        aliquota: result.aliquota.toString(),
        impostoDevido: result.impostoDevido.toString(),
        irrfRetido: result.irrfRetido.toString(),
        impostoAPagar: result.impostoAPagar.toString(),
      });

      if (sale.netProfit < 0) {
        let tipo = "swing_trade";
        if (taxClass === "fii") tipo = "fii";
        else if (taxClass === "cripto") tipo = "cripto";
        else if (sale.operationType === "day_trade") tipo = "day_trade";

        const currentPrejuizo = tipo === "swing_trade" ? ctx.prejuizoSwing
          : tipo === "day_trade" ? ctx.prejuizoDay
          : tipo === "fii" ? ctx.prejuizoFii : ctx.prejuizoCripto;

        await storage.upsertPrejuizoAcumulado(userId, tipo, currentPrejuizo + sale.netProfit);
      } else if (result.prejuizoCompensado > 0) {
        let tipo = "swing_trade";
        if (taxClass === "fii") tipo = "fii";
        else if (taxClass === "cripto") tipo = "cripto";
        else if (sale.operationType === "day_trade") tipo = "day_trade";

        await storage.upsertPrejuizoAcumulado(userId, tipo, result.prejuizoRestanteApos);
      }

      res.status(201).json({ record, taxResult: result, disclaimer: TAX_DISCLAIMER });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.patch("/api/v1/tax/darf/:recordId/mark-paid", authMiddleware, async (req, res) => {
    try {
      const record = await storage.updateTaxRecord(req.params.recordId, {
        darfPaid: true,
        darfPaidDate: new Date(),
      });
      if (!record) return res.status(404).json({ message: "Registro nao encontrado" });
      res.json(record);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  return httpServer;
}
