import { DataFreshness, type PriceQuote } from "./types";

export class DataQualityGate {
  validateQuote(quote: PriceQuote, previousQuote?: PriceQuote): { valid: boolean; reason: string } {
    if (quote.price <= 0) {
      return { valid: false, reason: `Preco invalido: ${quote.price}` };
    }

    if (isNaN(quote.price) || !isFinite(quote.price)) {
      return { valid: false, reason: `Preco NaN/Infinity` };
    }

    if (previousQuote && previousQuote.price > 0) {
      const change = Math.abs((quote.price - previousQuote.price) / previousQuote.price);
      const cryptoTickers = new Set(["BTC", "ETH", "SOL", "ADA", "DOT", "AVAX", "MATIC", "LINK", "XRP", "DOGE", "BNB"]);
      const maxChange = cryptoTickers.has(quote.ticker.toUpperCase()) ? 0.80 : 0.50;

      if (change > maxChange) {
        return {
          valid: false,
          reason: `Variacao suspeita de ${(change * 100).toFixed(0)}% (${previousQuote.price} -> ${quote.price})`,
        };
      }
    }

    if (quote.isMarketOpen && quote.volume !== undefined && quote.volume === 0) {
      if (!quote.ticker.endsWith("11.SA")) {
        return { valid: false, reason: "Volume zero durante horario de mercado" };
      }
    }

    return { valid: true, reason: "OK" };
  }

  assessFreshness(fetchedAt: string): DataFreshness {
    try {
      const fetched = new Date(fetchedAt).getTime();
      const age = (Date.now() - fetched) / 1000;

      if (age < 60) return DataFreshness.REALTIME;
      if (age < 900) return DataFreshness.RECENT;
      if (age < 3600) return DataFreshness.DELAYED;
      if (age < 86400) return DataFreshness.STALE;
      return DataFreshness.VERY_STALE;
    } catch {
      return DataFreshness.UNKNOWN;
    }
  }
}
