import { storage } from "./storage";
import { hashPassword } from "./auth";
import { generateRecommendation } from "./recommendation";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function seedDatabase() {
  const existingUser = await storage.getUserByEmail("demo@investmonitor.com");
  if (existingUser) {
    console.log("Seed data already exists, skipping...");
    return;
  }

  console.log("Seeding database...");

  const hashedPw = await hashPassword("demo123");
  const user = await storage.createUser({
    email: "demo@investmonitor.com",
    hashedPassword: hashedPw,
    name: "Carlos Silva",
    riskProfile: "MODERADO",
  });

  const p1 = await storage.createPortfolio(user.id, {
    name: "Acoes Brasileiras",
    description: "Carteira principal com acoes do mercado brasileiro",
  });

  const p2 = await storage.createPortfolio(user.id, {
    name: "Criptomoedas",
    description: "Investimentos em ativos digitais",
  });

  const p3 = await storage.createPortfolio(user.id, {
    name: "Renda Passiva",
    description: "Fundos imobiliarios e dividendos",
  });

  const assetsData = [
    { portfolioId: p1.id, ticker: "PETR4.SA", assetType: "ACAO_BR" as const, quantity: "150", averagePrice: "32.00" },
    { portfolioId: p1.id, ticker: "VALE3.SA", assetType: "ACAO_BR" as const, quantity: "80", averagePrice: "68.50" },
    { portfolioId: p1.id, ticker: "ITUB4.SA", assetType: "ACAO_BR" as const, quantity: "200", averagePrice: "26.30" },
    { portfolioId: p1.id, ticker: "BBDC4.SA", assetType: "ACAO_BR" as const, quantity: "120", averagePrice: "14.80" },
    { portfolioId: p2.id, ticker: "BTC", assetType: "CRIPTO" as const, quantity: "0.5", averagePrice: "180000.00" },
    { portfolioId: p2.id, ticker: "ETH", assetType: "CRIPTO" as const, quantity: "3.0", averagePrice: "12000.00" },
    { portfolioId: p2.id, ticker: "SOL", assetType: "CRIPTO" as const, quantity: "25", averagePrice: "600.00" },
    { portfolioId: p3.id, ticker: "HGLG11", assetType: "FII" as const, quantity: "50", averagePrice: "160.00" },
    { portfolioId: p3.id, ticker: "XPML11", assetType: "FII" as const, quantity: "40", averagePrice: "100.00" },
    { portfolioId: p3.id, ticker: "MXRF11", assetType: "FII" as const, quantity: "100", averagePrice: "10.50" },
  ];

  const priceVariations: Record<string, number> = {
    "PETR4.SA": 1.18,
    "VALE3.SA": 0.92,
    "ITUB4.SA": 1.12,
    "BBDC4.SA": 1.05,
    "BTC": 1.35,
    "ETH": 1.15,
    "SOL": 0.88,
    "HGLG11": 1.04,
    "XPML11": 1.08,
    "MXRF11": 1.02,
  };

  for (const a of assetsData) {
    const asset = await storage.addAsset(a.portfolioId, a);
    const variation = priceVariations[a.ticker] || 1;
    const currentPrice = parseFloat(a.averagePrice) * variation;
    const qty = parseFloat(a.quantity);
    const currentValue = currentPrice * qty;
    const totalInvested = parseFloat(a.averagePrice) * qty;
    const returnPct = ((currentValue - totalInvested) / totalInvested) * 100;

    const rec = generateRecommendation(
      { ...asset, currentPrice: currentPrice.toFixed(2), currentValue: currentValue.toFixed(2), returnPct: returnPct.toFixed(2) },
      "MODERADO",
    );

    await storage.updateAsset(asset.id, {
      currentPrice: currentPrice.toFixed(2),
      currentValue: currentValue.toFixed(2),
      returnPct: returnPct.toFixed(2),
      lastRecommendation: rec.recommendation.action,
      recommendationConfidence: rec.recommendation.confidence.toString(),
      recommendationReasons: rec.recommendation.reasons,
    });
  }

  for (const pid of [p1.id, p2.id, p3.id]) {
    const pAssets = await storage.getAssetsByPortfolio(pid);
    let totalInvested = 0;
    let currentValue = 0;
    for (const a of pAssets) {
      totalInvested += parseFloat(a.totalInvested || "0");
      currentValue += parseFloat(a.currentValue || "0");
    }
    const returnPct = totalInvested > 0 ? ((currentValue - totalInvested) / totalInvested) * 100 : 0;
    await storage.updatePortfolio(pid, {
      totalInvested: totalInvested.toFixed(2),
      currentValue: currentValue.toFixed(2),
      overallReturnPct: returnPct.toFixed(2),
      lastAnalyzedAt: new Date(),
    });
  }

  await storage.createAlert(user.id, {
    assetId: (await storage.getAssetsByPortfolio(p1.id))[0].id,
    alertType: "PRICE_TARGET",
    message: "PETR4 atingiu R$ 40.00 - considerar realizacao parcial",
    condition: { targetPrice: 40 },
  });

  await storage.createAlert(user.id, {
    assetId: (await storage.getAssetsByPortfolio(p2.id))[0].id,
    alertType: "STOP_LOSS",
    message: "BTC abaixo de R$ 150.000 - stop loss configurado",
    condition: { stopPrice: 150000 },
  });

  console.log("Seed data created successfully!");
  console.log("Demo credentials: demo@investmonitor.com / demo123");
}
