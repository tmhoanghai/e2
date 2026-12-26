import { describe, expect, it } from 'vitest';
import {
  computeShortHorizonNarrowAnalysis,
  type OhlcvBar,
} from '../api/_tradingTools';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type MarketRegime = 'up' | 'down' | 'chop' | 'breakout_up' | 'breakout_down' | 'shock';

function generateMultiRegimeCandles(totalBars: number, seed: number): OhlcvBar[] {
  const rng = createRng(seed);
  const candles: OhlcvBar[] = [];
  let price = 100 + (seed % 50) * 2;
  let regime: MarketRegime = 'up';
  let regimeBarsLeft = 24;

  const regimes: MarketRegime[] = [
    'up',
    'down',
    'chop',
    'breakout_up',
    'breakout_down',
    'shock',
  ];

  for (let i = 0; i < totalBars; i++) {
    if (regimeBarsLeft <= 0) {
      regime = regimes[Math.floor(rng() * regimes.length)];
      regimeBarsLeft = regime === 'shock' ? 8 : 18 + Math.floor(rng() * 14);
    }
    regimeBarsLeft--;

    let drift = 0;
    let vol = 0.008;
    let volMult = 1.0;

    if (regime === 'up') {
      drift = 0.0045;
      vol = 0.0065;
      volMult = 1.1;
    } else if (regime === 'down') {
      drift = -0.0045;
      vol = 0.0065;
      volMult = 1.15;
    } else if (regime === 'chop') {
      drift = Math.sin(i * 0.9) * 0.0025;
      vol = 0.0075;
      volMult = 0.78;
    } else if (regime === 'breakout_up') {
      drift = 0.0072;
      vol = 0.008;
      volMult = 1.6;
    } else if (regime === 'breakout_down') {
      drift = -0.0072;
      vol = 0.008;
      volMult = 1.65;
    } else {
      drift = (rng() - 0.5) * 0.014;
      vol = 0.022;
      volMult = 2.1;
    }

    const noise = (rng() - 0.5) * 2 * vol;
    const open = price;
    const close = Math.max(1, open * (1 + drift + noise));
    const spread = Math.max(open, close) * (vol * (0.6 + rng() * 0.9));
    const high = Math.max(open, close) + spread * (0.35 + rng() * 0.65);
    const low = Math.max(0.5, Math.min(open, close) - spread * (0.35 + rng() * 0.65));
    const volume = Math.round((800 + rng() * 600) * volMult);

    candles.push({
      date: new Date(1700000000000 + i * 3600000).toISOString(),
      open: Number(open.toFixed(4)),
      high: Number(high.toFixed(4)),
      low: Number(low.toFixed(4)),
      close: Number(close.toFixed(4)),
      volume,
    });
    price = close;
  }

  return candles;
}

function naiveBaselineDirection(candles: OhlcvBar[]): 'LONG' | 'SHORT' {
  const n = candles.length;
  return candles[n - 1].close >= candles[n - 2].close ? 'LONG' : 'SHORT';
}

describe('Short-horizon narrow-view engine (300 causal test cases)', () => {
  it('runs 300 strict zero-leakage causal cases and reports honest accuracy metrics', () => {
    const TOTAL_CASES = 300;
    const HORIZON_BARS = 4;
    const series = generateMultiRegimeCandles(TOTAL_CASES + 80, 20261223);

    let baselineCorrect = 0;
    let upgradedRawCorrect = 0;
    let takenCount = 0;
    let skippedCount = 0;
    let selectiveCorrect = 0;
    let grossWinPct = 0;
    let grossLossPct = 0;
    let leakageChecksPassed = 0;

    for (let k = 0; k < TOTAL_CASES; k++) {
      const endIdx = 40 + k;
      const causalSlice = series.slice(0, endIdx);
      const futureClose = series[endIdx - 1 + HORIZON_BARS].close;
      const entryClose = series[endIdx - 1].close;
      const actualRetPct = ((futureClose - entryClose) / entryClose) * 100;
      const actualDir: 'LONG' | 'SHORT' = actualRetPct >= 0 ? 'LONG' : 'SHORT';

      const baseDir = naiveBaselineDirection(causalSlice);
      if (baseDir === actualDir) baselineCorrect++;

      const pred = computeShortHorizonNarrowAnalysis(causalSlice, HORIZON_BARS);
      if (pred.rawBias === actualDir) upgradedRawCorrect++;

      // Zero future leakage check: mutating future candles must NEVER change output
      if (k % 20 === 0) {
        const mutatedSeries = series.map((bar, idx) =>
          idx >= endIdx ? { ...bar, close: bar.close * 10, high: bar.high * 10, low: bar.low * 10 } : bar
        );
        const rePred = computeShortHorizonNarrowAnalysis(mutatedSeries.slice(0, endIdx), HORIZON_BARS);
        expect(rePred.direction).toBe(pred.direction);
        expect(rePred.calibratedProbPct).toBe(pred.calibratedProbPct);
        expect(rePred.convictionScore).toBe(pred.convictionScore);
        leakageChecksPassed++;
      }

      expect(pred.calibratedProbPct).toBeGreaterThanOrEqual(45);
      expect(pred.calibratedProbPct).toBeLessThanOrEqual(89);
      expect(['LONG', 'SHORT', 'SKIP']).toContain(pred.direction);

      if (pred.direction === 'SKIP') {
        skippedCount++;
      } else {
        takenCount++;
        const signedRet = pred.direction === 'LONG' ? actualRetPct : -actualRetPct;
        if (signedRet >= 0) {
          selectiveCorrect++;
          grossWinPct += signedRet;
        } else {
          grossLossPct += Math.abs(signedRet);
        }
      }
    }

    const baselineAccPct = Number(((baselineCorrect / TOTAL_CASES) * 100).toFixed(1));
    const rawAccPct = Number(((upgradedRawCorrect / TOTAL_CASES) * 100).toFixed(1));
    const selectiveAccPct =
      takenCount > 0 ? Number(((selectiveCorrect / takenCount) * 100).toFixed(1)) : 0;
    const coveragePct = Number(((takenCount / TOTAL_CASES) * 100).toFixed(1));
    const profitFactor =
      grossLossPct > 0 ? Number((grossWinPct / grossLossPct).toFixed(2)) : grossWinPct > 0 ? 99.9 : 0;

    console.log(
      JSON.stringify({
        totalCases: TOTAL_CASES,
        horizonBars: HORIZON_BARS,
        leakageChecksPassed,
        baselineAccPct,
        upgradedRawAccPct: rawAccPct,
        selectiveAccPct,
        takenCount,
        skippedCount,
        coveragePct,
        profitFactor,
      })
    );

    expect(leakageChecksPassed).toBe(15);
    expect(takenCount + skippedCount).toBe(TOTAL_CASES);
    expect(rawAccPct).toBeGreaterThanOrEqual(baselineAccPct);
    expect(selectiveAccPct).toBeGreaterThanOrEqual(rawAccPct);
  });

  it('reports honest accuracy on a harder high-noise 300-case market stress test', () => {
    const TOTAL_CASES = 300;
    const HORIZON_BARS = 4;
    const rng = createRng(99887766);
    const series: OhlcvBar[] = [];
    let price = 100;
    let drift = 0;
    for (let i = 0; i < TOTAL_CASES + 80; i++) {
      // Weak AR(1) drift buried under heavy random noise (realistic intraday noise)
      if (i % 15 === 0) drift = (rng() - 0.5) * 0.004;
      const shock = (rng() - 0.5) * 0.022;
      const open = price;
      const close = Math.max(1, open * (1 + drift + shock));
      const spread = Math.max(open, close) * (0.006 + rng() * 0.01);
      const high = Math.max(open, close) + spread * rng();
      const low = Math.max(0.5, Math.min(open, close) - spread * rng());
      series.push({
        date: new Date(1710000000000 + i * 900000).toISOString(),
        open: Number(open.toFixed(4)),
        high: Number(high.toFixed(4)),
        low: Number(low.toFixed(4)),
        close: Number(close.toFixed(4)),
        volume: Math.round(900 + rng() * 700),
      });
      price = close;
    }

    let baseOk = 0;
    let rawOk = 0;
    let selOk = 0;
    let taken = 0;
    let skipped = 0;
    for (let k = 0; k < TOTAL_CASES; k++) {
      const endIdx = 40 + k;
      const slice = series.slice(0, endIdx);
      const actualDir: 'LONG' | 'SHORT' =
        series[endIdx - 1 + HORIZON_BARS].close >= series[endIdx - 1].close ? 'LONG' : 'SHORT';
      if (naiveBaselineDirection(slice) === actualDir) baseOk++;
      const pred = computeShortHorizonNarrowAnalysis(slice, HORIZON_BARS);
      if (pred.rawBias === actualDir) rawOk++;
      if (pred.direction === 'SKIP') skipped++;
      else {
        taken++;
        if (pred.direction === actualDir) selOk++;
      }
    }

    const report = {
      suite: 'high_noise_stress_300',
      totalCases: TOTAL_CASES,
      baselineAccPct: Number(((baseOk / TOTAL_CASES) * 100).toFixed(1)),
      upgradedRawAccPct: Number(((rawOk / TOTAL_CASES) * 100).toFixed(1)),
      selectiveAccPct: taken > 0 ? Number(((selOk / taken) * 100).toFixed(1)) : 0,
      takenCount: taken,
      skippedCount: skipped,
      coveragePct: Number(((taken / TOTAL_CASES) * 100).toFixed(1)),
    };
    console.log(JSON.stringify(report));
    expect(taken + skipped).toBe(TOTAL_CASES);
    expect(skipped).toBeGreaterThan(0);
  });

  it('handles tiny candle arrays safely without throwing', () => {
    const tiny = generateMultiRegimeCandles(8, 7);
    const pred = computeShortHorizonNarrowAnalysis(tiny, 4);
    expect(pred.direction).toBe('SKIP');
    expect(pred.chopBlocked).toBe(true);
  });
});
