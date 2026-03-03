import { db } from "./db";
import { eq, desc, asc } from "drizzle-orm";
import {
  users,
  portfolios,
  assets,
  transactions,
  alerts,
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
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User | undefined>;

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
}

export const storage = new DatabaseStorage();
