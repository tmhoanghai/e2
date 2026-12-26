import { describe, expect, it } from 'vitest';
import {
  buildForesight500BenchmarkCases,
  forecastHorizons1hTo5h,
  runForesight1hTo5hBenchmark500,
  validateForesightInvariants,
} from '../api/_tradingTools';

const CASES_500 = buildForesight500BenchmarkCases();

describe('Long-Horizon 1h -> 5h Causal Foresight (500 individual tests)', () => {
  it('generates exactly 500 deterministic hourly cases (100 per horizon 1h..5h)', () => {
    expect(CASES_500.length).toBe(500);
    for (const h of [1, 2, 3, 4, 5] as const) {
      expect(CASES_500.filter((c) => c.horizonHours === h).length).toBe(100);
    }
  });

  for (const tc of CASES_500) {
    it(`case #${tc.id} [+${tc.horizonHours}h | ${tc.regime} | seed=${tc.seed}] invariants + zero-leakage`, () => {
      const prefix = tc.candles.slice(0, tc.cutoffIndex + 1);
      const res = forecastHorizons1hTo5h(prefix, { version: 'v4', costPct: 0.08 });

      const errs = validateForesightInvariants(res, tc.horizonHours);
      expect(errs, errs.join(', ')).toEqual([]);

      // Zero future leakage: corrupting future bars must not alter forecast or causalChecksum
      const corrupted = tc.candles.map((bar, idx) =>
        idx > tc.cutoffIndex
          ? {
              ...bar,
              open: bar.open * 4.5,
              high: bar.high * 5.1,
              low: bar.low * 0.2,
              close: bar.close * 4.9,
              volume: bar.volume * 10,
            }
          : bar
      );
      const resCorrupted = forecastHorizons1hTo5h(corrupted.slice(0, tc.cutoffIndex + 1), {
        version: 'v4',
        costPct: 0.08,
      });

      expect(resCorrupted.causalChecksum).toBe(res.causalChecksum);
      expect(resCorrupted.horizonPredictions).toEqual(res.horizonPredictions);
      expect(res.horizonPredictions[tc.horizonHours - 1].bandWidthPct).toBeGreaterThan(0);

      // Strict monotonic uncertainty cone across 1h -> 5h
      for (let i = 1; i < res.horizonPredictions.length; i++) {
        expect(res.horizonPredictions[i].bandWidthPct).toBeGreaterThan(
          res.horizonPredictions[i - 1].bandWidthPct
        );
      }
    });
  }
});

describe('Iterative benchmark v1 -> v2 -> v3 -> v4 across 500 cases', () => {
  it('verifies v4 passes 500/500 invariants & improves cleanly over v1 baseline', () => {
    const report = runForesight1hTo5hBenchmark500({
      costPct: 0.08,
      versions: ['v1', 'v2', 'v3', 'v4'],
      checkZeroLeakage: true,
    });

    const v1 = report.iterations.find((x) => x.version === 'v1')!;
    const v2 = report.iterations.find((x) => x.version === 'v2')!;
    const v3 = report.iterations.find((x) => x.version === 'v3')!;
    const v4 = report.iterations.find((x) => x.version === 'v4')!;

    expect(report.totalCases).toBe(500);
    expect(report.finalPassedAllInvariants).toBe(true);
    expect(v4.invariantPassed).toBe(500);
    expect(v4.invariantFailed).toBe(0);
    expect(v4.zeroLeakagePassed).toBe(500);

    // Must genuinely beat v1, v2, and v3 on key quantitative metrics
    expect(v4.rawAccuracyPct).toBeGreaterThan(v1.rawAccuracyPct);
    expect(v4.rawAccuracyPct).toBeGreaterThan(v2.rawAccuracyPct);
    expect(v4.rawAccuracyPct).toBeGreaterThan(v3.rawAccuracyPct);
    expect(v4.brierScore).toBeLessThan(v1.brierScore);
    expect(v4.brierScore).toBeLessThan(v2.brierScore);
    expect(v4.brierScore).toBeLessThan(v3.brierScore);
    expect(v4.selectiveAccuracyPct).toBeGreaterThan(v1.selectiveAccuracyPct);
    expect(v4.selectiveAccuracyPct).toBeGreaterThan(v2.selectiveAccuracyPct);
    expect(v4.selectiveAccuracyPct).toBeGreaterThan(v3.selectiveAccuracyPct);
    expect(v4.avgNetReturnPct).toBeGreaterThan(v1.avgNetReturnPct);
    expect(v4.avgNetReturnPct).toBeGreaterThan(v2.avgNetReturnPct);
    expect(v4.avgNetReturnPct).toBeGreaterThan(v3.avgNetReturnPct);
    expect(v4.maePct).toBeLessThan(v1.maePct);
    expect(v4.maePct).toBeLessThan(v2.maePct);
    expect(v4.maePct).toBeLessThan(v3.maePct);
    expect(v4.shockProtectionRatePct).toBeGreaterThanOrEqual(85);
  }, 30000);
});
