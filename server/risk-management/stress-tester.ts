import type { StressScenario, StressTestResult, StressTestAssetImpact } from "./types";
import { ScenarioSeverity } from "./types";
import type { AssetMetadata } from "../portfolio-intelligence/types";
import { Geography } from "../portfolio-intelligence/types";

export const PREDEFINED_SCENARIOS: StressScenario[] = [
  {
    scenarioId: "covid_crash",
    name: "Crash tipo COVID-19",
    description: "Queda abrupta de mercado similar a marco de 2020. Ibovespa caiu 46%, S&P 500 caiu 34%, petroleo colapsou.",
    severity: ScenarioSeverity.HISTORICAL,
    factorShocks: { PETROLEO: -65, DOLAR: 30, SELIC: -3, RISCO_PAIS: 200 },
    indexShocks: { IBOV: -46, SP500: -34 },
    historicalReference: "COVID-19 Crash",
    historicalDateRange: ["2020-02-19", "2020-03-23"],
  },
  {
    scenarioId: "selic_shock_up",
    name: "Choque de Juros: Selic a 16%",
    description: "Alta abrupta da Selic em resposta a inflacao descontrolada. Impacto forte em FIIs, acoes de crescimento e consumo.",
    severity: ScenarioSeverity.SEVERE,
    factorShocks: { SELIC: 4, INFLACAO_BR: 3, RISCO_PAIS: 50, CRESCIMENTO_PIB: -2 },
    indexShocks: { IBOV: -15 },
    historicalReference: "Ciclo de alta 2021-2023",
    historicalDateRange: null,
  },
  {
    scenarioId: "oil_crash",
    name: "Colapso do Petroleo",
    description: "Preco do petroleo cai 40% por excesso de oferta global.",
    severity: ScenarioSeverity.SEVERE,
    factorShocks: { PETROLEO: -40, DOLAR: 10 },
    indexShocks: {},
    historicalReference: "Oil crash 2014-2016",
    historicalDateRange: null,
  },
  {
    scenarioId: "crypto_winter",
    name: "Inverno Cripto",
    description: "Mercado cripto entra em bear market prolongado. Bitcoin cai 60%, altcoins caem 80%.",
    severity: ScenarioSeverity.EXTREME,
    factorShocks: { CRIPTO_SENTIMENTO: -90 },
    indexShocks: { BTC: -60, ETH: -75 },
    historicalReference: "Crypto Winter 2022",
    historicalDateRange: ["2022-04-01", "2022-11-21"],
  },
  {
    scenarioId: "real_depreciation",
    name: "Depreciacao do Real",
    description: "Crise de confianca gera fuga de capital. Dolar salta para R$ 7+, risco-pais dispara.",
    severity: ScenarioSeverity.SEVERE,
    factorShocks: { DOLAR: 35, RISCO_PAIS: 150, SELIC: 3, INFLACAO_BR: 4 },
    indexShocks: { IBOV: -20 },
    historicalReference: null,
    historicalDateRange: null,
  },
  {
    scenarioId: "fed_hawkish",
    name: "Fed Agressivo: Juros US a 7%",
    description: "Federal Reserve sobe juros agressivamente. Impacto global em acoes de crescimento e mercados emergentes.",
    severity: ScenarioSeverity.SEVERE,
    factorShocks: { JUROS_US: 3, DOLAR: 15, RISCO_PAIS: 80 },
    indexShocks: { SP500: -25, IBOV: -18 },
    historicalReference: null,
    historicalDateRange: null,
  },
  {
    scenarioId: "mild_correction",
    name: "Correcao Moderada",
    description: "Correcao de mercado padrao de 10-15%.",
    severity: ScenarioSeverity.MILD,
    factorShocks: { SELIC: 1, RISCO_PAIS: 30 },
    indexShocks: { IBOV: -12, SP500: -10 },
    historicalReference: null,
    historicalDateRange: null,
  },
  {
    scenarioId: "stagflation",
    name: "Estagflacao Brasil",
    description: "Cenario de inflacao alta com crescimento economico estagnado. Pior dos mundos: juros altos sem perspectiva de corte.",
    severity: ScenarioSeverity.EXTREME,
    factorShocks: { SELIC: 5, INFLACAO_BR: 6, CRESCIMENTO_PIB: -3, RISCO_PAIS: 180, DOLAR: 25 },
    indexShocks: { IBOV: -30 },
    historicalReference: null,
    historicalDateRange: null,
  },
];

export function runAllScenarios(
  assets: Array<{ ticker: string; currentValue: number }>,
  assetMetadata: Record<string, AssetMetadata>,
  portfolioValue: number,
): StressTestResult[] {
  const results = PREDEFINED_SCENARIOS.map(scenario =>
    runScenario(scenario, assets, assetMetadata, portfolioValue)
  );
  return results.sort((a, b) => a.portfolioImpactPct - b.portfolioImpactPct);
}

export function runScenario(
  scenario: StressScenario,
  assets: Array<{ ticker: string; currentValue: number }>,
  assetMetadata: Record<string, AssetMetadata>,
  portfolioValue: number,
): StressTestResult {
  const assetImpacts: StressTestAssetImpact[] = [];

  for (const asset of assets) {
    const meta = assetMetadata[asset.ticker];
    if (!meta) continue;

    let factorImpact = 0;
    for (const [factorName, shockPct] of Object.entries(scenario.factorShocks)) {
      const sensitivity = meta.factorSensitivity[factorName] || 0;
      factorImpact += sensitivity * (shockPct / 100);
    }

    let indexImpact = 0;
    if (meta.geography === Geography.BRASIL && scenario.indexShocks["IBOV"]) {
      const betaProxy = meta.factorSensitivity["CRESCIMENTO_PIB"] || 0.5;
      indexImpact = betaProxy * (scenario.indexShocks["IBOV"] / 100);
    } else if (meta.geography === Geography.EUA && scenario.indexShocks["SP500"]) {
      const betaProxy = meta.factorSensitivity["CRESCIMENTO_PIB"] || 0.5;
      indexImpact = betaProxy * (scenario.indexShocks["SP500"] / 100);
    }

    if (meta.assetClass === "CRIPTO") {
      for (const [indexTicker, shock] of Object.entries(scenario.indexShocks)) {
        if (asset.ticker.toUpperCase() === indexTicker.toUpperCase()) {
          indexImpact = shock / 100;
        }
      }
    }

    let totalImpact: number;
    if (factorImpact < 0 && indexImpact < 0) {
      totalImpact = Math.min(factorImpact, indexImpact);
    } else {
      totalImpact = factorImpact + indexImpact;
    }
    totalImpact = Math.max(totalImpact, -0.95);

    const impactBrl = asset.currentValue * totalImpact;
    const valueAfter = Math.max(asset.currentValue + impactBrl, 0);

    assetImpacts.push({
      ticker: asset.ticker,
      name: meta.name,
      currentValue: round2(asset.currentValue),
      impactPct: round1(totalImpact * 100),
      impactBrl: round2(impactBrl),
      valueAfter: round2(valueAfter),
    });
  }

  const totalImpactBrl = assetImpacts.reduce((s, a) => s + a.impactBrl, 0);
  const totalImpactPct = portfolioValue > 0 ? (totalImpactBrl / portfolioValue) * 100 : 0;
  const valueAfter = portfolioValue + totalImpactBrl;

  const sortedByImpact = [...assetImpacts].sort((a, b) => a.impactPct - b.impactPct);
  const mostAffected = sortedByImpact.slice(0, 3).map(a => a.ticker);
  const mostResilient = sortedByImpact.slice(-3).reverse().map(a => a.ticker);

  const recovery = estimateRecovery(scenario.severity);

  let interpretation =
    `No cenario "${scenario.name}", sua carteira sofreria uma perda estimada de ` +
    `R$ ${Math.abs(totalImpactBrl).toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${totalImpactPct.toFixed(1)}%), ` +
    `reduzindo o valor para R$ ${valueAfter.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}. ` +
    `Ativos mais afetados: ${mostAffected.slice(0, 3).join(", ")}.`;
  if (recovery) {
    interpretation += ` Recuperacao estimada: ${recovery} dias baseado em eventos historicos similares.`;
  }

  return {
    scenario,
    portfolioImpactPct: round1(totalImpactPct),
    portfolioImpactBrl: round2(totalImpactBrl),
    portfolioValueAfter: round2(valueAfter),
    assetImpacts,
    mostAffected,
    mostResilient,
    recoveryEstimateDays: recovery,
    interpretation,
  };
}

function estimateRecovery(severity: ScenarioSeverity): number | null {
  const estimates: Record<string, number> = {
    [ScenarioSeverity.MILD]: 45,
    [ScenarioSeverity.MODERATE]: 90,
    [ScenarioSeverity.SEVERE]: 180,
    [ScenarioSeverity.EXTREME]: 365,
    [ScenarioSeverity.HISTORICAL]: 240,
  };
  return estimates[severity] ?? null;
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
function round2(v: number): number { return Math.round(v * 100) / 100; }
