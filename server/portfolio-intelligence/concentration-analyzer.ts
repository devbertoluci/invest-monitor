import type { ConcentrationBreakdown, AssetMetadata } from "./types";
import { getAssetMetadata } from "./asset-registry";

const SINGLE_ASSET_WARNING = 20;
const SINGLE_ASSET_CRITICAL = 35;
const SECTOR_WARNING = 40;
const SECTOR_CRITICAL = 60;
const GEOGRAPHY_WARNING = 70;
const HHI_MODERATE = 1500;
const HHI_HIGH = 2500;

interface EnrichedAsset {
  ticker: string;
  currentValue: number;
  weightPct: number;
  metadata: AssetMetadata;
}

function enrichAssets(
  assets: Array<{ ticker: string; currentValue: number; assetType?: string }>
): EnrichedAsset[] {
  const totalValue = assets.reduce((s, a) => s + a.currentValue, 0);
  if (totalValue === 0) return [];
  return assets.map(a => ({
    ticker: a.ticker,
    currentValue: a.currentValue,
    weightPct: (a.currentValue / totalValue) * 100,
    metadata: getAssetMetadata(a.ticker, a.assetType),
  }));
}

function analyzeIndividual(enriched: EnrichedAsset[]): ConcentrationBreakdown {
  const hhi = enriched.reduce((s, e) => s + e.weightPct * e.weightPct, 0);

  const allocations: Record<string, number> = {};
  for (const e of enriched) allocations[e.ticker] = Math.round(e.weightPct * 10) / 10;

  const sorted = Object.entries(allocations).sort((a, b) => b[1] - a[1]);

  const warnings: string[] = [];
  for (const [ticker, weight] of sorted) {
    if (weight >= SINGLE_ASSET_CRITICAL) {
      warnings.push(`${ticker} representa ${weight.toFixed(0)}% da carteira — concentração CRÍTICA em um único ativo.`);
    } else if (weight >= SINGLE_ASSET_WARNING) {
      warnings.push(`${ticker} representa ${weight.toFixed(0)}% da carteira — considere reduzir a exposição.`);
    }
  }

  const topValues = sorted.map(([, w]) => w);
  return {
    dimension: "individual",
    allocations: Object.fromEntries(sorted),
    hhiIndex: Math.round(hhi),
    top1Pct: topValues[0] ? Math.round(topValues[0] * 10) / 10 : 0,
    top3Pct: Math.round((topValues.slice(0, 3).reduce((s, v) => s + v, 0)) * 10) / 10,
    warnings,
  };
}

function analyzeDimension(
  enriched: EnrichedAsset[],
  groupFn: (e: EnrichedAsset) => string,
  dimensionName: string,
  warningThreshold: number,
  criticalThreshold: number
): ConcentrationBreakdown {
  const rawGroups: Record<string, number> = {};
  for (const e of enriched) {
    const key = groupFn(e);
    rawGroups[key] = (rawGroups[key] || 0) + e.weightPct;
  }

  const hhi = Object.values(rawGroups).reduce((s, w) => s + w * w, 0);

  const groups: Record<string, number> = {};
  for (const k of Object.keys(rawGroups)) groups[k] = Math.round(rawGroups[k] * 10) / 10;

  const sorted = Object.entries(groups).sort((a, b) => b[1] - a[1]);

  const warnings: string[] = [];
  for (const [name, weight] of sorted) {
    if (weight >= criticalThreshold) {
      warnings.push(`${name} representa ${weight.toFixed(0)}% da carteira — concentração CRÍTICA. Risco sistêmico alto.`);
    } else if (weight >= warningThreshold) {
      warnings.push(`${name} representa ${weight.toFixed(0)}% da carteira — considere diversificar para outros ${dimensionName}s.`);
    }
  }

  if (hhi >= HHI_HIGH) {
    warnings.push(`Índice HHI de ${hhi.toFixed(0)} indica carteira MUITO concentrada (acima de ${HHI_HIGH}).`);
  } else if (hhi >= HHI_MODERATE) {
    warnings.push(`Índice HHI de ${hhi.toFixed(0)} indica concentração moderada.`);
  }

  const topValues = sorted.map(([, w]) => w);
  return {
    dimension: dimensionName,
    allocations: Object.fromEntries(sorted),
    hhiIndex: Math.round(hhi),
    top1Pct: topValues[0] ? Math.round(topValues[0] * 10) / 10 : 0,
    top3Pct: Math.round((topValues.slice(0, 3).reduce((s, v) => s + v, 0)) * 10) / 10,
    warnings,
  };
}

export function analyzeConcentration(
  assets: Array<{ ticker: string; currentValue: number; assetType?: string }>
): Record<string, ConcentrationBreakdown> {
  const enriched = enrichAssets(assets);
  if (enriched.length === 0) return {};

  return {
    individual: analyzeIndividual(enriched),
    sector: analyzeDimension(enriched, e => e.metadata.sector, "setor", SECTOR_WARNING, SECTOR_CRITICAL),
    geography: analyzeDimension(enriched, e => e.metadata.geography, "geografia", GEOGRAPHY_WARNING, 90),
    asset_class: analyzeDimension(enriched, e => e.metadata.assetClass, "classe", 50, 75),
  };
}
