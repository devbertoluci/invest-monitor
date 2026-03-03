import type { CorrelationMatrix, CorrelationCluster, AssetMetadata } from "./types";

function computeReturns(prices: number[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] !== 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }
  return returns;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function pearsonCorrelation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma;
    const db = b[i] - mb;
    cov += da * db;
    va += da * da;
    vb += db * db;
  }
  const denom = Math.sqrt(va * vb);
  if (denom === 0) return 0;
  const corr = cov / denom;
  return isNaN(corr) ? 0 : Math.round(corr * 10000) / 10000;
}

export function computeCorrelationMatrix(
  priceHistories: Record<string, number[]>,
  periodDays: number = 90
): CorrelationMatrix {
  const tickers = Object.keys(priceHistories);
  const n = tickers.length;

  const returns: Record<string, number[]> = {};
  for (const ticker of tickers) {
    const prices = priceHistories[ticker];
    const recent = prices.length >= periodDays ? prices.slice(-periodDays) : prices;
    returns[ticker] = computeReturns(recent);
  }

  const minLen = Math.min(...Object.values(returns).map(r => r.length));
  const aligned: Record<string, number[]> = {};
  for (const [t, r] of Object.entries(returns)) {
    aligned[t] = r.slice(-minLen);
  }

  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    matrix[i][i] = 1.0;
    for (let j = i + 1; j < n; j++) {
      const corr = pearsonCorrelation(aligned[tickers[i]], aligned[tickers[j]]);
      matrix[i][j] = corr;
      matrix[j][i] = corr;
    }
  }

  return {
    tickers,
    matrix,
    periodDays,
    calculatedAt: new Date().toISOString(),
  };
}

export function getCorrelation(cm: CorrelationMatrix, tickerA: string, tickerB: string): number {
  const i = cm.tickers.indexOf(tickerA);
  const j = cm.tickers.indexOf(tickerB);
  if (i === -1 || j === -1) return 0;
  return cm.matrix[i][j];
}

export function getHighlyCorrelatedPairs(
  cm: CorrelationMatrix,
  threshold: number = 0.70
): Array<{ tickerA: string; tickerB: string; correlation: number }> {
  const pairs: Array<{ tickerA: string; tickerB: string; correlation: number }> = [];
  for (let i = 0; i < cm.tickers.length; i++) {
    for (let j = i + 1; j < cm.tickers.length; j++) {
      const corr = cm.matrix[i][j];
      if (Math.abs(corr) >= threshold) {
        pairs.push({
          tickerA: cm.tickers[i],
          tickerB: cm.tickers[j],
          correlation: Math.round(corr * 1000) / 1000,
        });
      }
    }
  }
  return pairs.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
}

export function findClusters(
  corrMatrix: CorrelationMatrix,
  assetMetadata: Record<string, AssetMetadata>,
  portfolioWeights: Record<string, number>,
  threshold: number = 0.60
): CorrelationCluster[] {
  const n = corrMatrix.tickers.length;
  if (n < 2) return [];

  const distMatrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (i === j) return 0;
      return 1 - Math.abs(corrMatrix.matrix[i][j]);
    })
  );

  const clusterLabels = agglomerativeClustering(distMatrix, 1 - threshold);

  const clustersRaw: Record<number, string[]> = {};
  for (let i = 0; i < n; i++) {
    const label = clusterLabels[i];
    if (!clustersRaw[label]) clustersRaw[label] = [];
    clustersRaw[label].push(corrMatrix.tickers[i]);
  }

  const clusters: CorrelationCluster[] = [];
  let clusterIdCounter = 1;

  for (const tickers of Object.values(clustersRaw)) {
    if (tickers.length < 2) continue;

    const intraCorrs: number[] = [];
    for (let i = 0; i < tickers.length; i++) {
      for (let j = i + 1; j < tickers.length; j++) {
        intraCorrs.push(Math.abs(getCorrelation(corrMatrix, tickers[i], tickers[j])));
      }
    }
    const avgCorr = intraCorrs.length > 0 ? mean(intraCorrs) : 0;

    const combinedWeight = tickers.reduce((s, t) => s + (portfolioWeights[t] || 0), 0);

    const allFactors: string[] = [];
    for (const t of tickers) {
      const meta = assetMetadata[t];
      if (meta) {
        for (const f of meta.riskFactors) allFactors.push(f);
      }
    }
    const factorCounts: Record<string, number> = {};
    for (const f of allFactors) factorCounts[f] = (factorCounts[f] || 0) + 1;
    const dominantFactor = Object.entries(factorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Risco-País (CDS/EMBI)";

    const tickerList = tickers.slice(0, 4).join(", ") + (tickers.length > 4 ? ` e mais ${tickers.length - 4}` : "");
    const riskDesc = `${combinedWeight.toFixed(0)}% da carteira está concentrada em ativos altamente correlacionados (${tickerList}), expostos principalmente a ${dominantFactor}.`;

    clusters.push({
      clusterId: clusterIdCounter++,
      tickers,
      avgIntraCorrelation: Math.round(avgCorr * 1000) / 1000,
      dominantFactor,
      combinedWeightPct: Math.round(combinedWeight * 10) / 10,
      riskDescription: riskDesc,
    });
  }

  return clusters.sort((a, b) => b.combinedWeightPct - a.combinedWeightPct);
}

function agglomerativeClustering(distMatrix: number[][], distThreshold: number): number[] {
  const n = distMatrix.length;
  const labels = Array.from({ length: n }, (_, i) => i);
  const active = new Set<number>(labels);
  const clusterMembers: Record<number, number[]> = {};
  for (let i = 0; i < n; i++) clusterMembers[i] = [i];

  const dist: number[][] = distMatrix.map(row => [...row]);
  let nextLabel = n;

  while (active.size > 1) {
    let minDist = Infinity;
    let mergeA = -1, mergeB = -1;
    const activeArr = Array.from(active);

    for (let ii = 0; ii < activeArr.length; ii++) {
      for (let jj = ii + 1; jj < activeArr.length; jj++) {
        const a = activeArr[ii], b = activeArr[jj];
        if (dist[a][b] < minDist) {
          minDist = dist[a][b];
          mergeA = a;
          mergeB = b;
        }
      }
    }

    if (minDist > distThreshold) break;

    const newLabel = nextLabel++;
    const membersA = clusterMembers[mergeA];
    const membersB = clusterMembers[mergeB];
    clusterMembers[newLabel] = [...membersA, ...membersB];

    active.delete(mergeA);
    active.delete(mergeB);

    const newRow = new Array(nextLabel).fill(0);
    for (const c of active) {
      let sumDist = 0;
      let count = 0;
      for (const ma of membersA) {
        for (const mc of clusterMembers[c]) {
          sumDist += dist[ma] ? (dist[ma][mc] || 0) : 0;
          count++;
        }
      }
      for (const mb of membersB) {
        for (const mc of clusterMembers[c]) {
          sumDist += dist[mb] ? (dist[mb][mc] || 0) : 0;
          count++;
        }
      }
      const avgDist = count > 0 ? sumDist / count : Infinity;
      newRow[c] = avgDist;
      if (!dist[c]) dist[c] = [];
      dist[c][newLabel] = avgDist;
    }
    dist[newLabel] = newRow;

    active.add(newLabel);
    delete clusterMembers[mergeA];
    delete clusterMembers[mergeB];
  }

  const result = new Array(n).fill(0);
  let finalLabel = 0;
  for (const members of Object.values(clusterMembers)) {
    for (const m of members) {
      if (m < n) result[m] = finalLabel;
    }
    finalLabel++;
  }
  return result;
}
