import type { MonteCarloConfig, MonteCarloResult, FanChartPoint } from "./types";

function mean(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stddev(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function percentile(sorted: number[], p: number): number {
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeCorrelationMatrix(R: number[][], minLen: number): number[][] {
  const n = R.length;
  const means = R.map(r => mean(r.slice(0, minLen)));
  const stds = R.map(r => stddev(r.slice(0, minLen)));
  const corr: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    corr[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < minLen; k++) {
        sum += (R[i][k] - means[i]) * (R[j][k] - means[j]);
      }
      const c = (stds[i] > 0 && stds[j] > 0)
        ? sum / (minLen * stds[i] * stds[j])
        : 0;
      corr[i][j] = Math.max(-1, Math.min(1, c));
      corr[j][i] = corr[i][j];
    }
  }
  return corr;
}

function nearestPositiveDefinite(matrix: number[][]): number[][] {
  const n = matrix.length;
  const mat = matrix.map(r => [...r]);

  for (let i = 0; i < n; i++) {
    mat[i][i] = Math.max(mat[i][i], 1e-6);
  }

  for (let iter = 0; iter < 10; iter++) {
    let isPositiveDefinite = true;
    try {
      choleskyDecomposition(mat);
    } catch {
      isPositiveDefinite = false;
    }
    if (isPositiveDefinite) return mat;

    for (let i = 0; i < n; i++) {
      mat[i][i] += 0.01;
      for (let j = 0; j < n; j++) {
        if (i !== j) {
          mat[i][j] *= 0.99;
          mat[j][i] = mat[i][j];
        }
      }
    }
  }

  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => i === j ? 1 : 0)
  );
}

function choleskyDecomposition(matrix: number[][]): number[][] {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        const diag = matrix[i][i] - sum;
        if (diag <= 0) throw new Error("Matrix is not positive definite");
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

function boxMullerRandom(): number {
  let u1: number, u2: number;
  do { u1 = Math.random(); } while (u1 === 0);
  u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function runMonteCarlo(
  portfolioValue: number,
  returnsMatrix: Record<string, number[]>,
  weights: Record<string, number>,
  config: MonteCarloConfig = {
    numSimulations: 10000,
    horizonDays: 180,
    confidenceLevels: [0.05, 0.25, 0.50, 0.75, 0.95],
    useCorrelatedReturns: true,
  },
): MonteCarloResult {
  const tickers = Object.keys(returnsMatrix);
  const nAssets = tickers.length;
  const w = tickers.map(t => weights[t] || 0);
  const R = tickers.map(t => returnsMatrix[t]);
  const minLen = Math.min(...R.map(r => r.length));
  const trimmedR = R.map(r => r.slice(0, minLen));

  const assetMeans = trimmedR.map(r => mean(r));
  const assetStds = trimmedR.map(r => stddev(r));

  let L: number[][];
  if (config.useCorrelatedReturns && nAssets > 1) {
    const corrMatrix = computeCorrelationMatrix(trimmedR, minLen);
    const pdMatrix = nearestPositiveDefinite(corrMatrix);
    try {
      L = choleskyDecomposition(pdMatrix);
    } catch {
      L = Array.from({ length: nAssets }, (_, i) =>
        Array.from({ length: nAssets }, (_, j) => i === j ? 1 : 0)
      );
    }
  } else {
    L = Array.from({ length: nAssets }, (_, i) =>
      Array.from({ length: nAssets }, (_, j) => i === j ? 1 : 0)
    );
  }

  const tradingDays = Math.round(config.horizonDays * (252 / 365));
  const numSims = config.numSimulations;

  const weekCount = Math.floor(tradingDays / 5);
  const sampleDays = new Set<number>([0]);
  for (let wk = 1; wk <= weekCount; wk++) {
    sampleDays.add(Math.min(wk * 5, tradingDays));
  }
  if (!sampleDays.has(tradingDays)) sampleDays.add(tradingDays);

  const sampleDaysSorted = Array.from(sampleDays).sort((a, b) => a - b);
  const fanData: Map<number, number[]> = new Map();
  for (const d of sampleDaysSorted) fanData.set(d, []);

  const finalValues: number[] = [];

  for (let sim = 0; sim < numSims; sim++) {
    const assetValues = w.map(wi => wi * portfolioValue);

    for (let day = 1; day <= tradingDays; day++) {
      const Z: number[] = [];
      for (let a = 0; a < nAssets; a++) Z.push(boxMullerRandom());

      const correlatedZ: number[] = [];
      for (let a = 0; a < nAssets; a++) {
        let val = 0;
        for (let k = 0; k <= a; k++) {
          val += L[a][k] * Z[k];
        }
        correlatedZ.push(val);
      }

      for (let a = 0; a < nAssets; a++) {
        const dailyReturn = assetMeans[a] + assetStds[a] * correlatedZ[a];
        assetValues[a] *= (1 + dailyReturn);
      }

      if (sampleDays.has(day)) {
        const total = assetValues.reduce((s, v) => s + v, 0);
        fanData.get(day)!.push(total);
      }
    }

    const totalFinal = assetValues.reduce((s, v) => s + v, 0);
    finalValues.push(totalFinal);
  }

  fanData.get(0)!.push(...Array(numSims).fill(portfolioValue));

  finalValues.sort((a, b) => a - b);

  const p5 = percentile(finalValues, 5);
  const p25 = percentile(finalValues, 25);
  const p50 = percentile(finalValues, 50);
  const p75 = percentile(finalValues, 75);
  const p95 = percentile(finalValues, 95);

  const returnsFinal = finalValues.map(v => (v - portfolioValue) / portfolioValue);
  const probProfit = returnsFinal.filter(r => r > 0).length / numSims;
  const probLoss10 = returnsFinal.filter(r => r < -0.10).length / numSims;
  const probLoss20 = returnsFinal.filter(r => r < -0.20).length / numSims;
  const probGain20 = returnsFinal.filter(r => r > 0.20).length / numSims;

  const fanChart: FanChartPoint[] = [];
  let weekIdx = 0;
  for (const day of sampleDaysSorted) {
    const vals = fanData.get(day)!;
    vals.sort((a, b) => a - b);
    fanChart.push({
      day,
      week: weekIdx++,
      p5: round2(percentile(vals, 5)),
      p25: round2(percentile(vals, 25)),
      p50: round2(percentile(vals, 50)),
      p75: round2(percentile(vals, 75)),
      p95: round2(percentile(vals, 95)),
    });
  }

  const interpretation =
    `Em ${numSims.toLocaleString("pt-BR")} simulacoes para os proximos ${config.horizonDays} dias:\n` +
    `- Cenario mediano: R$ ${p50.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${(((p50 / portfolioValue) - 1) * 100).toFixed(1)}%)\n` +
    `- ${(probProfit * 100).toFixed(0)}% de chance de lucro\n` +
    `- Pior cenario provavel (5%): R$ ${p5.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${(((p5 / portfolioValue) - 1) * 100).toFixed(1)}%)\n` +
    `- Melhor cenario provavel (95%): R$ ${p95.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} (${(((p95 / portfolioValue) - 1) * 100).toFixed(1)}%)`;

  return {
    config,
    finalValues: finalValues.filter((_, i) => i % 10 === 0),
    percentile5: round2(p5),
    percentile25: round2(p25),
    percentile50: round2(p50),
    percentile75: round2(p75),
    percentile95: round2(p95),
    returnPercentile5Pct: round2(((p5 / portfolioValue) - 1) * 100),
    returnPercentile25Pct: round2(((p25 / portfolioValue) - 1) * 100),
    returnPercentile50Pct: round2(((p50 / portfolioValue) - 1) * 100),
    returnPercentile75Pct: round2(((p75 / portfolioValue) - 1) * 100),
    returnPercentile95Pct: round2(((p95 / portfolioValue) - 1) * 100),
    probabilityProfit: round1(probProfit * 100),
    probabilityLoss10pct: round1(probLoss10 * 100),
    probabilityLoss20pct: round1(probLoss20 * 100),
    probabilityGain20pct: round1(probGain20 * 100),
    fanChart,
    expectedReturnPct: round2(mean(returnsFinal) * 100),
    expectedVolatilityPct: round2(stddev(returnsFinal) * 100),
    worstSimulationReturnPct: round2(Math.min(...returnsFinal) * 100),
    bestSimulationReturnPct: round2(Math.max(...returnsFinal) * 100),
    initialValue: portfolioValue,
    horizonDays: config.horizonDays,
    numSimulations: numSims,
    interpretation,
  };
}

function round1(v: number): number { return Math.round(v * 10) / 10; }
function round2(v: number): number { return Math.round(v * 100) / 100; }
