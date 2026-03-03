import { BaseProvider } from "./base-provider";
import {
  type PriceQuote,
  type HistoricalData,
  type MacroIndicator,
  type ProviderCapabilities,
  DataSource,
  DataFreshness,
  AssetMarket,
} from "../types";

const SERIES: Record<string, number> = {
  selic_meta: 432,
  selic_diaria: 11,
  cdi: 12,
  ipca_mensal: 433,
  ipca_12m: 13522,
  cambio_usd_compra: 10813,
  cambio_usd_venda: 1,
  igpm_mensal: 189,
  pib_mensal: 4380,
  embi: 40940,
};

const INDICATOR_NAMES: Record<string, string> = {
  selic_meta: "Taxa Selic Meta",
  selic_diaria: "Taxa Selic Diaria",
  cdi: "CDI Diario",
  ipca_mensal: "IPCA Mensal",
  ipca_12m: "IPCA Acumulado 12M",
  cambio_usd_compra: "Cambio USD/BRL (Compra)",
  cambio_usd_venda: "Cambio USD/BRL (Venda)",
  igpm_mensal: "IGP-M Mensal",
  pib_mensal: "IBC-Br (Proxy PIB)",
  embi: "EMBI+ (Risco-Pais)",
};

const INDICATOR_UNITS: Record<string, string> = {
  selic_meta: "% a.a.",
  selic_diaria: "% a.d.",
  cdi: "% a.d.",
  ipca_mensal: "%",
  ipca_12m: "%",
  cambio_usd_compra: "R$",
  cambio_usd_venda: "R$",
  igpm_mensal: "%",
  pib_mensal: "pontos",
  embi: "pontos",
};

export class BCBProvider extends BaseProvider {
  readonly capabilities: ProviderCapabilities = {
    name: DataSource.BCB,
    displayName: "Banco Central do Brasil",
    supportsRealtime: false,
    supportsHistorical: true,
    supportsFundamental: false,
    supportsMacro: true,
    supportedMarkets: [AssetMarket.MACRO_BR],
    maxRequestsPerMinute: 60,
    maxRequestsPerDay: 5000,
  };

  private readonly baseUrl = "https://api.bcb.gov.br/dados/serie/bcdata.sgs";

  async getMacroIndicator(indicatorId: string): Promise<MacroIndicator | null> {
    const seriesCode = SERIES[indicatorId];
    if (!seriesCode) return null;

    try {
      const url = `${this.baseUrl}.${seriesCode}/dados/ultimos/2?formato=json`;
      const resp = await this.fetchWithTimeout(url, 10000);
      if (!resp.ok) return null;

      const data = await resp.json();
      if (!data || !data.length) return null;

      const latest = data[data.length - 1];
      const previous = data.length > 1 ? data[data.length - 2] : null;

      return {
        indicatorId,
        name: INDICATOR_NAMES[indicatorId] || indicatorId,
        value: parseFloat(latest.valor) || 0,
        previousValue: previous ? parseFloat(previous.valor) : undefined,
        unit: INDICATOR_UNITS[indicatorId] || "",
        referenceDate: latest.data || "",
        source: DataSource.BCB,
        fetchedAt: new Date().toISOString(),
      };
    } catch (e: any) {
      console.log(`[bcb] Failed for ${indicatorId}: ${e.message}`);
      return null;
    }
  }

  async getMacroHistory(indicatorId: string, startDate: string, endDate: string): Promise<MacroIndicator[]> {
    const seriesCode = SERIES[indicatorId];
    if (!seriesCode) return [];

    try {
      const startFmt = this.toBcbDate(startDate);
      const endFmt = this.toBcbDate(endDate);

      const url = `${this.baseUrl}.${seriesCode}/dados?formato=json&dataInicial=${startFmt}&dataFinal=${endFmt}`;
      const resp = await this.fetchWithTimeout(url, 15000);
      if (!resp.ok) return [];

      const data = await resp.json();
      return (data || []).map((d: any) => ({
        indicatorId,
        name: INDICATOR_NAMES[indicatorId] || indicatorId,
        value: parseFloat(d.valor) || 0,
        unit: INDICATOR_UNITS[indicatorId] || "",
        referenceDate: d.data || "",
        source: DataSource.BCB,
        fetchedAt: new Date().toISOString(),
      }));
    } catch {
      return [];
    }
  }

  async getQuote(_ticker: string): Promise<PriceQuote | null> {
    return null;
  }

  async getHistorical(_ticker: string, _start: string, _end: string, _interval?: string): Promise<HistoricalData | null> {
    return null;
  }

  async getBatchQuotes(_tickers: string[]): Promise<Record<string, PriceQuote>> {
    return {};
  }

  async healthCheck(): Promise<boolean> {
    try {
      const result = await this.getMacroIndicator("selic_meta");
      return result !== null;
    } catch {
      return false;
    }
  }

  getAvailableIndicators(): string[] {
    return Object.keys(SERIES);
  }

  private toBcbDate(isoDate: string): string {
    const d = new Date(isoDate);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
}
