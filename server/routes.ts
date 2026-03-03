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
import { z } from "zod";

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

    const recommendations = [];
    for (const asset of assetsList) {
      const oldRec = asset.lastRecommendation || "";
      const rec = generateRecommendation(asset, user?.riskProfile || "MODERADO");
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

  return httpServer;
}
