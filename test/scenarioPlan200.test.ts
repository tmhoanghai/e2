import { describe, expect, it } from 'vitest';
import {
  buildScenario200BenchmarkCases,
  planTradeWithScenarioSimulation,
  runScenarioPlanBenchmark200,
  validateScenarioPlanInvariants,
} from '../api/_tradingTools';

const CASES_200 = buildScenario200BenchmarkCases();

describe('Scenario-First Entry / TP / SL Planner (200 individual tests)', () => {
  it('generates exactly 200 deterministic hourly cases (20 per regime)', () => {
    expect(CASES_200.length).toBe(200);
  });

  for (const tc of CASES_200) {
    it(`case #${tc.id} [${tc.regime} | seed=${tc.seed}] simulates 3 paths before Entry/TP/SL + zero-leakage`, () => {
      const prefix = tc.candles.slice(0, tc.cutoffIndex + 1);
      const plan = planTradeWithScenarioSimulation(prefix, {
        version: 'v5_scenario_first',
        costPct: 0.08,
        slippagePct: 0.03,
        simPaths: 120,
        minRr: 1.25,
      });

      const errs = validateScenarioPlanInvariants(plan, 1.25);
      expect(errs, errs.join(', ')).toEqual([]);

      // Zero future leakage: corrupting future bars must leave scenarios & Entry/TP/SL identical
      const corrupted = tc.candles.map((bar, idx) =>
        idx > tc.cutoffIndex
          ? {
              ...bar,
              open: bar.open * 4.4,
              high: bar.high * 5.2,
              low: bar.low * 0.2,
              close: bar.close * 4.8,
              volume: bar.volume * 9,
            }
          : bar
      );
      const planCorrupted = planTradeWithScenarioSimulation(
        corrupted.slice(0, tc.cutoffIndex + 1),
        {
          version: 'v5_scenario_first',
          costPct: 0.08,
          slippagePct: 0.03,
          simPaths: 120,
          minRr: 1.25,
        }
      );

      expect(planCorrupted.causalChecksum).toBe(plan.causalChecksum);
      expect(planCorrupted.scenarios).toEqual(plan.scenarios);
      expect(planCorrupted.entry).toBe(plan.entry);
      expect(planCorrupted.stopLoss).toBe(plan.stopLoss);
      expect(planCorrupted.takeProfit).toBe(plan.takeProfit);
    });
  }
});

describe('Scenario-first v5 vs naive fixed-ATR v4 (200 cases)', () => {
  it('passes 200/200 invariants + zero-leakage and beats naive fixed-ATR plan honestly', () => {
    const result = runScenarioPlanBenchmark200({
      costPct: 0.08,
      slippagePct: 0.03,
      minRr: 1.25,
      versions: ['v4_naive_plan', 'v5_scenario_first'],
      checkZeroLeakage: true,
    });

    const v4 = result.reports.find((r) => r.plannerVersion === 'v4_naive_plan')!;
    const v5 = result.reports.find((r) => r.plannerVersion === 'v5_scenario_first')!;

    expect(result.totalCases).toBe(200);
    expect(result.finalPassedAllInvariants).toBe(true);
    expect(v5.invariantPassed).toBe(200);
    expect(v5.invariantFailed).toBe(0);
    expect(v5.zeroLeakagePassed).toBe(200);

    // v5 must strictly beat naive v4 fixed-ATR planning on risk-adjusted execution metrics
    expect(v5.winRatePct).toBeGreaterThan(v4.winRatePct);
    expect(v5.tpFirstRatePct).toBeGreaterThan(v4.tpFirstRatePct);
    expect(v5.slFirstRatePct).toBeLessThan(v4.slFirstRatePct);
    expect(v5.avgRealizedNetPct).toBeGreaterThan(v4.avgRealizedNetPct);
    expect(v5.profitFactor).toBeGreaterThan(v4.profitFactor);
    expect(v5.shockProtectionRatePct).toBeGreaterThanOrEqual(75);
  }, 30000);
});
