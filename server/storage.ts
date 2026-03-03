import { db } from "./db";
import { eq, desc, asc, and, gte, lte, sql } from "drizzle-orm";
import {
  users,
  portfolios,
  assets,
  transactions,
  alerts,
  backtestRuns,
  backtestTrades,
  userRules,
  taxRecords,
  prejuizosAcumulados,
  type User,
  type InsertUser,
  type Portfolio,
  type InsertPortfolio,
  type Asset,
  type InsertAsset,
  type Transaction,
  type InsertTransaction,
  type Alert,
  type InsertAlert,
  type BacktestRun,
  type BacktestTrade,
  type UserRule,
  type InsertUserRule,
  type TaxRecord,
  type InsertTaxRecord,
  type PrejuizoAcumulado,
  type InsertPrejuizo,
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;

  createPortfolio(userId: string, data: InsertPortfolio): Promise<Portfolio>;
  getPortfoliosByUser(userId: string): Promise<Portfolio[]>;
  getPortfolio(id: string): Promise<Portfolio | undefined>;
  updatePortfolio(
    id: string,
    data: Partial<Portfolio>,
  ): Promise<Portfolio | undefined>;
  deletePortfolio(id: string): Promise<void>;

  addAsset(portfolioId: string, data: InsertAsset): Promise<Asset>;
  getAssetsByPortfolio(portfolioId: string): Promise<Asset[]>;
  getAsset(id: string): Promise<Asset | undefined>;
  updateAsset(id: string, data: Partial<Asset>): Promise<Asset | undefined>;
  deleteAsset(id: string): Promise<void>;
  getAllAssets(): Promise<Asset[]>;

  addTransaction(
    assetId: string,
    data: InsertTransaction,
  ): Promise<Transaction>;
  getTransactionsByAsset(assetId: string): Promise<Transaction[]>;

  createAlert(userId: string, data: InsertAlert): Promise<Alert>;
  getAlertsByUser(userId: string): Promise<Alert[]>;
  updateAlert(id: string, data: Partial<Alert>): Promise<Alert | undefined>;
  deleteAlert(id: string): Promise<void>;

  createBacktestRun(userId: string, data: { portfolioId: string; config: any; status?: string }): Promise<BacktestRun>;
  getBacktestRun(id: string): Promise<BacktestRun | undefined>;
  getBacktestRunsByPortfolio(portfolioId: string): Promise<BacktestRun[]>;
  updateBacktestRun(id: string, data: Partial<BacktestRun>): Promise<BacktestRun | undefined>;
  deleteBacktestRun(id: string): Promise<void>;
  createBacktestTrade(data: any): Promise<BacktestTrade>;
  getBacktestTradesByRun(runId: string, page?: number, perPage?: number): Promise<{ trades: BacktestTrade[]; total: number }>;

  createUserRule(userId: string, data: InsertUserRule): Promise<UserRule>;
  getUserRulesByUserId(userId: string): Promise<UserRule[]>;
  getUserRule(id: string): Promise<UserRule | undefined>;
  updateUserRule(id: string, data: Partial<UserRule>): Promise<UserRule | undefined>;
  deleteUserRule(id: string): Promise<void>;
  toggleUserRule(id: string): Promise<UserRule | undefined>;
  updateRuleTrigger(id: string): Promise<void>;

  createTaxRecord(data: InsertTaxRecord): Promise<TaxRecord>;
  getTaxRecordsByUser(userId: string): Promise<TaxRecord[]>;
  getTaxRecordsByMonth(userId: string, month: string): Promise<TaxRecord[]>;
  updateTaxRecord(id: string, data: Partial<TaxRecord>): Promise<TaxRecord | undefined>;
  getPrejuizosAcumulados(userId: string): Promise<PrejuizoAcumulado[]>;
  upsertPrejuizoAcumulado(userId: string, tipo: string, saldo: number): Promise<PrejuizoAcumulado>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(data: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(data).returning();
    return user;
  }

  async updateUser(id: string, data: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async createPortfolio(
    userId: string,
    data: InsertPortfolio,
  ): Promise<Portfolio> {
    const [portfolio] = await db
      .insert(portfolios)
      .values({ ...data, userId })
      .returning();
    return portfolio;
  }

  async getPortfoliosByUser(userId: string): Promise<Portfolio[]> {
    return db
      .select()
      .from(portfolios)
      .where(eq(portfolios.userId, userId))
      .orderBy(desc(portfolios.createdAt));
  }

  async getPortfolio(id: string): Promise<Portfolio | undefined> {
    const [portfolio] = await db
      .select()
      .from(portfolios)
      .where(eq(portfolios.id, id));
    return portfolio;
  }

  async updatePortfolio(
    id: string,
    data: Partial<Portfolio>,
  ): Promise<Portfolio | undefined> {
    const [portfolio] = await db
      .update(portfolios)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(portfolios.id, id))
      .returning();
    return portfolio;
  }

  async deletePortfolio(id: string): Promise<void> {
    await db.delete(portfolios).where(eq(portfolios.id, id));
  }

  async addAsset(portfolioId: string, data: InsertAsset): Promise<Asset> {
    const totalInvested =
      parseFloat(data.quantity as string) *
      parseFloat(data.averagePrice as string);
    const [asset] = await db
      .insert(assets)
      .values({
        ...data,
        portfolioId,
        totalInvested: totalInvested.toFixed(2),
        currentPrice: data.averagePrice,
        currentValue: totalInvested.toFixed(2),
      })
      .returning();
    return asset;
  }

  async getAssetsByPortfolio(portfolioId: string): Promise<Asset[]> {
    return db
      .select()
      .from(assets)
      .where(eq(assets.portfolioId, portfolioId))
      .orderBy(asc(assets.ticker));
  }

  async getAsset(id: string): Promise<Asset | undefined> {
    const [asset] = await db.select().from(assets).where(eq(assets.id, id));
    return asset;
  }

  async updateAsset(
    id: string,
    data: Partial<Asset>,
  ): Promise<Asset | undefined> {
    const [asset] = await db
      .update(assets)
      .set({ ...data, lastUpdatedAt: new Date() })
      .where(eq(assets.id, id))
      .returning();
    return asset;
  }

  async deleteAsset(id: string): Promise<void> {
    await db.delete(assets).where(eq(assets.id, id));
  }

  async getAllAssets(): Promise<Asset[]> {
    return db.select().from(assets);
  }

  async addTransaction(
    assetId: string,
    data: InsertTransaction,
  ): Promise<Transaction> {
    const [transaction] = await db
      .insert(transactions)
      .values({ ...data, assetId })
      .returning();
    return transaction;
  }

  async getTransactionsByAsset(assetId: string): Promise<Transaction[]> {
    return db
      .select()
      .from(transactions)
      .where(eq(transactions.assetId, assetId))
      .orderBy(desc(transactions.executedAt));
  }

  async createAlert(userId: string, data: InsertAlert): Promise<Alert> {
    const [alert] = await db
      .insert(alerts)
      .values({ ...data, userId })
      .returning();
    return alert;
  }

  async getAlertsByUser(userId: string): Promise<Alert[]> {
    return db
      .select()
      .from(alerts)
      .where(eq(alerts.userId, userId))
      .orderBy(desc(alerts.createdAt));
  }

  async updateAlert(
    id: string,
    data: Partial<Alert>,
  ): Promise<Alert | undefined> {
    const [alert] = await db
      .update(alerts)
      .set(data)
      .where(eq(alerts.id, id))
      .returning();
    return alert;
  }

  async deleteAlert(id: string): Promise<void> {
    await db.delete(alerts).where(eq(alerts.id, id));
  }

  async createBacktestRun(userId: string, data: { portfolioId: string; config: any; status?: string }): Promise<BacktestRun> {
    const [run] = await db
      .insert(backtestRuns)
      .values({ userId, portfolioId: data.portfolioId, config: data.config, status: (data.status as any) || "PENDING" })
      .returning();
    return run;
  }

  async getBacktestRun(id: string): Promise<BacktestRun | undefined> {
    const [run] = await db.select().from(backtestRuns).where(eq(backtestRuns.id, id));
    return run;
  }

  async getBacktestRunsByPortfolio(portfolioId: string): Promise<BacktestRun[]> {
    return db
      .select()
      .from(backtestRuns)
      .where(eq(backtestRuns.portfolioId, portfolioId))
      .orderBy(desc(backtestRuns.createdAt));
  }

  async updateBacktestRun(id: string, data: Partial<BacktestRun>): Promise<BacktestRun | undefined> {
    const [run] = await db
      .update(backtestRuns)
      .set(data)
      .where(eq(backtestRuns.id, id))
      .returning();
    return run;
  }

  async deleteBacktestRun(id: string): Promise<void> {
    await db.delete(backtestRuns).where(eq(backtestRuns.id, id));
  }

  async createBacktestTrade(data: any): Promise<BacktestTrade> {
    const [trade] = await db.insert(backtestTrades).values(data).returning();
    return trade;
  }

  async getBacktestTradesByRun(runId: string, page = 1, perPage = 20): Promise<{ trades: BacktestTrade[]; total: number }> {
    const allTrades = await db
      .select()
      .from(backtestTrades)
      .where(eq(backtestTrades.backtestRunId, runId))
      .orderBy(asc(backtestTrades.date));
    const total = allTrades.length;
    const start = (page - 1) * perPage;
    return { trades: allTrades.slice(start, start + perPage), total };
  }
  async createUserRule(userId: string, data: InsertUserRule): Promise<UserRule> {
    const [rule] = await db
      .insert(userRules)
      .values({ ...data, userId })
      .returning();
    return rule;
  }

  async getUserRulesByUserId(userId: string): Promise<UserRule[]> {
    return db
      .select()
      .from(userRules)
      .where(eq(userRules.userId, userId))
      .orderBy(asc(userRules.priority), desc(userRules.createdAt));
  }

  async getUserRule(id: string): Promise<UserRule | undefined> {
    const [rule] = await db.select().from(userRules).where(eq(userRules.id, id));
    return rule;
  }

  async updateUserRule(id: string, data: Partial<UserRule>): Promise<UserRule | undefined> {
    const [rule] = await db
      .update(userRules)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(userRules.id, id))
      .returning();
    return rule;
  }

  async deleteUserRule(id: string): Promise<void> {
    await db.delete(userRules).where(eq(userRules.id, id));
  }

  async toggleUserRule(id: string): Promise<UserRule | undefined> {
    const existing = await this.getUserRule(id);
    if (!existing) return undefined;
    const [rule] = await db
      .update(userRules)
      .set({ isActive: !existing.isActive, updatedAt: new Date() })
      .where(eq(userRules.id, id))
      .returning();
    return rule;
  }

  async updateRuleTrigger(id: string): Promise<void> {
    const existing = await this.getUserRule(id);
    if (!existing) return;
    await db
      .update(userRules)
      .set({
        triggerCount: (existing.triggerCount || 0) + 1,
        lastTriggeredAt: new Date(),
      })
      .where(eq(userRules.id, id));
  }

  async createTaxRecord(data: InsertTaxRecord): Promise<TaxRecord> {
    const [record] = await db.insert(taxRecords).values(data).returning();
    return record;
  }

  async getTaxRecordsByUser(userId: string): Promise<TaxRecord[]> {
    return db.select().from(taxRecords).where(eq(taxRecords.userId, userId)).orderBy(desc(taxRecords.saleDate));
  }

  async getTaxRecordsByMonth(userId: string, month: string): Promise<TaxRecord[]> {
    const [yearStr, monthStr] = month.split("-");
    const startDate = new Date(parseInt(yearStr), parseInt(monthStr) - 1, 1);
    const endDate = new Date(parseInt(yearStr), parseInt(monthStr), 0, 23, 59, 59);
    return db.select().from(taxRecords).where(
      and(
        eq(taxRecords.userId, userId),
        gte(taxRecords.saleDate, startDate),
        lte(taxRecords.saleDate, endDate),
      )
    ).orderBy(desc(taxRecords.saleDate));
  }

  async updateTaxRecord(id: string, data: Partial<TaxRecord>): Promise<TaxRecord | undefined> {
    const [record] = await db.update(taxRecords).set(data).where(eq(taxRecords.id, id)).returning();
    return record;
  }

  async getPrejuizosAcumulados(userId: string): Promise<PrejuizoAcumulado[]> {
    return db.select().from(prejuizosAcumulados).where(eq(prejuizosAcumulados.userId, userId));
  }

  async upsertPrejuizoAcumulado(userId: string, tipo: string, saldo: number): Promise<PrejuizoAcumulado> {
    const existing = await db.select().from(prejuizosAcumulados).where(
      and(eq(prejuizosAcumulados.userId, userId), eq(prejuizosAcumulados.tipo, tipo))
    );
    if (existing.length > 0) {
      const [updated] = await db.update(prejuizosAcumulados)
        .set({ saldo: saldo.toString(), updatedAt: new Date() })
        .where(eq(prejuizosAcumulados.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(prejuizosAcumulados)
      .values({ userId, tipo, saldo: saldo.toString() })
      .returning();
    return created;
  }
}

export const storage = new DatabaseStorage();
