import type { DrawdownAnalysis, DrawdownEntry, DrawdownCurvePoint } from "./types";

export function analyzeDrawdowns(
  portfolioValue: number,
  portfolioReturns: number[],
  dates: string[],
): DrawdownAnalysis {
  if (portfolioReturns.length === 0 || dates.length === 0) {
    return emptyDrawdown(portfolioValue);
  }

  const minLen = Math.min(portfolioReturns.length, dates.length);
  const values: number[] = [portfolioValue];
  let currentVal = portfolioValue;
  for (let i = 0; i < minLen; i++) {
    currentVal *= (1 + portfolioReturns[i]);
    values.push(currentVal);
  }

  const drawdownCurve: DrawdownCurvePoint[] = [];
  const drawdowns: Array<{
    startIdx: number;
    endIdx: number;
    troughIdx: number;
    peakValue: number;
    troughValue: number;
    recoveryIdx: number | null;
  }> = [];

  let peak = values[0];
  let peakIdx = 0;
  let inDrawdown = false;
  let currentDdStart = 0;
  let currentTroughIdx = 0;
  let currentTroughValue = values[0];

  for (let i = 0; i < values.length; i++) {
    if (values[i] > peak) {
      if (inDrawdown) {
        drawdowns.push({
          startIdx: currentDdStart,
          endIdx: currentTroughIdx,
          troughIdx: currentTroughIdx,
          peakValue: peak,
          troughValue: currentTroughValue,
          recoveryIdx: i,
        });
        inDrawdown = false;
      }
      peak = values[i];
      peakIdx = i;
    } else if (values[i] < peak) {
      if (!inDrawdown) {
        inDrawdown = true;
        currentDdStart = peakIdx;
        currentTroughIdx = i;
        currentTroughValue = values[i];
      }
      if (values[i] < currentTroughValue) {
        currentTroughIdx = i;
        currentTroughValue = values[i];
      }
    }

    const ddPct = peak > 0 ? ((values[i] - peak) / peak) * 100 : 0;
    if (i < dates.length) {
      drawdownCurve.push({
        date: dates[i] || dates[dates.length - 1],
        drawdownPct: Math.round(ddPct * 100) / 100,
        daysFromPeak: inDrawdown ? i - currentDdStart : 0,
      });
    }
  }

  if (inDrawdown) {
    drawdowns.push({
      startIdx: currentDdStart,
      endIdx: currentTroughIdx,
      troughIdx: currentTroughIdx,
      peakValue: peak,
      troughValue: currentTroughValue,
      recoveryIdx: null,
    });
  }

  const ddWithPct = drawdowns.map(dd => ({
    ...dd,
    pct: dd.peakValue > 0 ? ((dd.troughValue - dd.peakValue) / dd.peakValue) * 100 : 0,
  }));

  ddWithPct.sort((a, b) => a.pct - b.pct);

  const topDrawdowns: DrawdownEntry[] = ddWithPct.slice(0, 5).map((dd, idx) => ({
    rank: idx + 1,
    pct: Math.round(dd.pct * 100) / 100,
    start: dates[dd.startIdx] || "",
    end: dates[Math.min(dd.endIdx, dates.length - 1)] || "",
    durationDays: dd.endIdx - dd.startIdx,
    recoveryDays: dd.recoveryIdx ? dd.recoveryIdx - dd.troughIdx : null,
  }));

  const maxDd = ddWithPct.length > 0 ? ddWithPct[0] : null;
  const lastValue = values[values.length - 1];
  const currentPeak = Math.max(...values);
  const currentDdPct = currentPeak > 0 ? ((lastValue - currentPeak) / currentPeak) * 100 : 0;
  const isCurrentlyInDrawdown = lastValue < currentPeak * 0.999;

  let currentDdStartDate: string | null = null;
  let currentDdDays = 0;
  if (isCurrentlyInDrawdown && inDrawdown) {
    currentDdStartDate = dates[currentDdStart] || null;
    currentDdDays = values.length - 1 - currentDdStart;
  }

  const allDdPcts = ddWithPct.map(d => d.pct);
  const avgDdPct = allDdPcts.length > 0
    ? allDdPcts.reduce((s, v) => s + v, 0) / allDdPcts.length : 0;

  const allDurations = ddWithPct.map(d => d.endIdx - d.startIdx);
  const avgDuration = allDurations.length > 0
    ? allDurations.reduce((s, v) => s + v, 0) / allDurations.length : 0;

  const recoveryDays = ddWithPct
    .filter(d => d.recoveryIdx !== null)
    .map(d => d.recoveryIdx! - d.troughIdx);
  const avgRecovery = recoveryDays.length > 0
    ? recoveryDays.reduce((s, v) => s + v, 0) / recoveryDays.length : 0;

  const totalCount = Math.max(ddWithPct.length, 1);
  const prob5 = ddWithPct.filter(d => d.pct <= -5).length / totalCount;
  const prob10 = ddWithPct.filter(d => d.pct <= -10).length / totalCount;
  const prob20 = ddWithPct.filter(d => d.pct <= -20).length / totalCount;

  return {
    currentDrawdownPct: Math.round(currentDdPct * 100) / 100,
    currentDrawdownBrl: Math.round((lastValue - currentPeak) * 100) / 100,
    currentDrawdownStart: currentDdStartDate,
    currentDrawdownDays: currentDdDays,
    isInDrawdown: isCurrentlyInDrawdown,
    maxDrawdownPct: maxDd ? Math.round(maxDd.pct * 100) / 100 : 0,
    maxDrawdownBrl: maxDd ? Math.round((maxDd.troughValue - maxDd.peakValue) * 100) / 100 : 0,
    maxDrawdownStart: maxDd ? (dates[maxDd.startIdx] || "") : "",
    maxDrawdownEnd: maxDd ? (dates[Math.min(maxDd.endIdx, dates.length - 1)] || "") : "",
    maxDrawdownRecoveryDate: maxDd?.recoveryIdx ? (dates[Math.min(maxDd.recoveryIdx, dates.length - 1)] || null) : null,
    maxDrawdownDurationDays: maxDd ? maxDd.endIdx - maxDd.startIdx : 0,
    maxDrawdownRecoveryDays: maxDd?.recoveryIdx ? maxDd.recoveryIdx - maxDd.troughIdx : null,
    topDrawdowns,
    avgDrawdownPct: Math.round(avgDdPct * 100) / 100,
    avgDrawdownDurationDays: Math.round(avgDuration),
    avgRecoveryDays: Math.round(avgRecovery),
    probabilityDd5pct: Math.round(prob5 * 1000) / 10,
    probabilityDd10pct: Math.round(prob10 * 1000) / 10,
    probabilityDd20pct: Math.round(prob20 * 1000) / 10,
    drawdownCurve: drawdownCurve.filter((_, i) => i % 5 === 0 || i === drawdownCurve.length - 1),
  };
}

function emptyDrawdown(portfolioValue: number): DrawdownAnalysis {
  return {
    currentDrawdownPct: 0,
    currentDrawdownBrl: 0,
    currentDrawdownStart: null,
    currentDrawdownDays: 0,
    isInDrawdown: false,
    maxDrawdownPct: 0,
    maxDrawdownBrl: 0,
    maxDrawdownStart: "",
    maxDrawdownEnd: "",
    maxDrawdownRecoveryDate: null,
    maxDrawdownDurationDays: 0,
    maxDrawdownRecoveryDays: null,
    topDrawdowns: [],
    avgDrawdownPct: 0,
    avgDrawdownDurationDays: 0,
    avgRecoveryDays: 0,
    probabilityDd5pct: 0,
    probabilityDd10pct: 0,
    probabilityDd20pct: 0,
    drawdownCurve: [],
  };
}
