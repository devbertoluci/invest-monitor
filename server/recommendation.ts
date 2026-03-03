import type { Asset, User, Recommendation, AssetRecommendation } from "@shared/schema";

function calculateTechnicalScore(asset: Asset): { score: number; reasons: string[]; risks: string[] } {
  const reasons: string[] = [];
  const risks: string[] = [];
  let score = 50;

  const returnPct = parseFloat(asset.returnPct || "0");
  const currentPrice = parseFloat(asset.currentPrice || "0");
  const averagePrice = parseFloat(asset.averagePrice || "0");

  if (returnPct > 20) {
    score += 15;
    reasons.push(`Retorno positivo de ${returnPct.toFixed(1)}% — tendencia de alta`);
  } else if (returnPct > 5) {
    score += 8;
    reasons.push(`Retorno moderado de ${returnPct.toFixed(1)}%`);
  } else if (returnPct < -15) {
    score -= 20;
    risks.push(`Queda significativa de ${returnPct.toFixed(1)}% — pressao vendedora`);
  } else if (returnPct < -5) {
    score -= 10;
    risks.push(`Retorno negativo de ${returnPct.toFixed(1)}%`);
  }

  const volatility = Math.abs(returnPct) > 30 ? "alta" : Math.abs(returnPct) > 15 ? "moderada" : "baixa";
  if (volatility === "alta") {
    score -= 10;
    risks.push("Volatilidade acima da media nos ultimos periodos");
  } else if (volatility === "baixa") {
    score += 5;
    reasons.push("Baixa volatilidade — estabilidade no preco");
  }

  const priceRatio = currentPrice / (averagePrice || 1);
  if (priceRatio > 1.3) {
    score += 5;
    reasons.push("Preco atual acima da media de compra — momento positivo");
  } else if (priceRatio < 0.85) {
    score -= 10;
    risks.push("Preco atual significativamente abaixo do preco medio");
  }

  const rsi = 30 + (priceRatio - 0.7) * 66.67;
  const clampedRsi = Math.max(10, Math.min(90, rsi));
  if (clampedRsi > 70) {
    score -= 5;
    reasons.push(`RSI estimado em ${clampedRsi.toFixed(0)} — zona de sobrecompra`);
  } else if (clampedRsi < 30) {
    score += 5;
    reasons.push(`RSI estimado em ${clampedRsi.toFixed(0)} — zona de sobrevenda (oportunidade)`);
  } else {
    reasons.push(`RSI estimado em ${clampedRsi.toFixed(0)} — zona neutra`);
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, risks };
}

function calculateFundamentalScore(asset: Asset): { score: number; reasons: string[]; risks: string[] } {
  const reasons: string[] = [];
  const risks: string[] = [];
  let score = 50;

  const type = asset.assetType;

  if (type === "ACAO_BR" || type === "ACAO_US") {
    score += 10;
    reasons.push("Ativo de renda variavel com potencial de valorizacao");
    if (parseFloat(asset.returnPct || "0") > 10) {
      score += 10;
      reasons.push("Desempenho consistente acima da media do mercado");
    }
  } else if (type === "FII") {
    score += 15;
    reasons.push("Fundo imobiliario — gerador de renda passiva");
    if (parseFloat(asset.returnPct || "0") > 0) {
      score += 5;
      reasons.push("Rendimento positivo — dividendos sendo pagos");
    }
  } else if (type === "ETF") {
    score += 12;
    reasons.push("ETF — diversificacao natural e baixo custo");
  } else if (type === "CRIPTO") {
    score -= 5;
    risks.push("Criptoativo — alta volatilidade inerente ao mercado");
    if (parseFloat(asset.returnPct || "0") > 30) {
      score += 15;
      reasons.push("Valorizacao expressiva do criptoativo");
    }
  } else if (type === "RENDA_FIXA") {
    score += 20;
    reasons.push("Renda fixa — seguranca e previsibilidade");
  }

  const totalInvested = parseFloat(asset.totalInvested || "0");
  if (totalInvested > 50000) {
    risks.push("Concentracao elevada neste ativo");
    score -= 5;
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, risks };
}

function calculateSentimentScore(asset: Asset): { score: number; reasons: string[]; risks: string[] } {
  const reasons: string[] = [];
  const risks: string[] = [];
  let score = 55;

  const returnPct = parseFloat(asset.returnPct || "0");

  if (returnPct > 10) {
    score += 10;
    reasons.push("Sentimento positivo — ativo em tendencia de alta");
  } else if (returnPct < -10) {
    score -= 10;
    risks.push("Sentimento negativo — mercado pressionando o ativo");
  }

  if (asset.assetType === "CRIPTO") {
    score -= 5;
    risks.push("Mercado cripto sujeito a alta volatilidade e regulacao");
  }

  if (asset.assetType === "ACAO_BR") {
    score += 3;
    reasons.push("Mercado brasileiro com perspectivas de crescimento");
  }

  return { score: Math.max(0, Math.min(100, score)), reasons, risks };
}

export function generateRecommendation(
  asset: Asset,
  userRiskProfile: string = "MODERADO"
): AssetRecommendation {
  let techWeight = 0.40;
  let fundWeight = 0.35;
  let sentWeight = 0.25;

  if (userRiskProfile === "CONSERVADOR") {
    techWeight = 0.30;
    fundWeight = 0.45;
    sentWeight = 0.25;
  } else if (userRiskProfile === "AGRESSIVO") {
    techWeight = 0.50;
    fundWeight = 0.25;
    sentWeight = 0.25;
  }

  const technical = calculateTechnicalScore(asset);
  const fundamental = calculateFundamentalScore(asset);
  const sentiment = calculateSentimentScore(asset);

  const finalScore =
    technical.score * techWeight +
    fundamental.score * fundWeight +
    sentiment.score * sentWeight;

  let action: "MANTER" | "RETIRAR" | "REBALANCEAR";
  let confidence: number;

  const returnPct = parseFloat(asset.returnPct || "0");
  const currentPrice = parseFloat(asset.currentPrice || "0");
  const averagePrice = parseFloat(asset.averagePrice || "0");

  if (returnPct < -15) {
    action = "RETIRAR";
    confidence = 85;
    technical.risks.push("Stop loss automatico: queda superior a 15% do preco medio");
  } else if (returnPct > 50) {
    action = "REBALANCEAR";
    confidence = 75;
    technical.reasons.push("Take profit sugerido: valorizacao acima de 50%");
  } else if (finalScore >= 65) {
    action = "MANTER";
    confidence = finalScore;
  } else if (finalScore <= 35) {
    action = "RETIRAR";
    confidence = 100 - finalScore;
  } else {
    action = "REBALANCEAR";
    confidence = 50 + Math.abs(finalScore - 50);
  }

  const allReasons = [...technical.reasons, ...fundamental.reasons, ...sentiment.reasons];
  const allRisks = [...technical.risks, ...fundamental.risks, ...sentiment.risks];

  const stopLossPrice = averagePrice * 0.85;
  const takeProfitPrice = averagePrice * 1.50;

  return {
    asset: {
      ticker: asset.ticker,
      name: asset.ticker,
      type: asset.assetType,
      currentPrice,
      averagePrice,
      returnPct,
      quantity: parseFloat(asset.quantity || "0"),
    },
    recommendation: {
      action,
      confidence: Math.round(confidence),
      score: Math.round(finalScore * 10) / 10,
      reasons: allReasons,
      risks: allRisks,
      technicalScore: Math.round(technical.score),
      fundamentalScore: Math.round(fundamental.score),
      sentimentScore: Math.round(sentiment.score),
    },
    stopLoss: {
      suggestedPrice: Math.round(stopLossPrice * 100) / 100,
      distancePct: currentPrice > 0 ? Math.round(((stopLossPrice - currentPrice) / currentPrice) * 10000) / 100 : 0,
    },
    takeProfit: {
      suggestedPrice: Math.round(takeProfitPrice * 100) / 100,
      distancePct: currentPrice > 0 ? Math.round(((takeProfitPrice - currentPrice) / currentPrice) * 10000) / 100 : 0,
    },
    analyzedAt: new Date().toISOString(),
  };
}
