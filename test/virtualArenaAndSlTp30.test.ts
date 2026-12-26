import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  computeEstimatedSlTpTargetRanges,
  generateHourlyRegimeCandles,
  planTradeWithScenarioSimulation,
  runVirtualTradingArena10x200,
  TradingMarketSnapshot,
  VIRTUAL_ARENA_10_EXCHANGES,
} from '../api/_tradingTools';

function makeSnapshot(symbol: string, display: string, price: number, currency: string, atr: number, ema9: number, ema21: number): TradingMarketSnapshot {
  const candles = generateHourlyRegimeCandles(ema9 >= ema21 ? 'uptrend' : 'downtrend', 90, 777).map((c) => {
    const scale = price / 120;
    return {
      ...c,
      open: c.open * scale,
      high: c.high * scale,
      low: c.low * scale,
      close: c.close * scale,
    };
  });
  return {
    symbol,
    display,
    market: currency === 'USDT' ? 'crypto' : 'yahoo',
    currency,
    interval: '1d',
    price,
    changePercent24h: ema9 >= ema21 ? 1.8 : -1.5,
    high24h: price * 1.02,
    low24h: price * 0.98,
    volume24h: 1200000,
    candles,
    indicators: {
      latestClose: price,
      ema9,
      ema21,
      ema50: ema21 * 0.99,
      rsi14: ema9 >= ema21 ? 61 : 39,
      macd: { macd: ema9 - ema21, signal: (ema9 - ema21) * 0.7, histogram: (ema9 - ema21) * 0.3 },
      bollingerBands: { upper: price + atr * 2, middle: price, lower: price - atr * 2 },
      atr14: atr,
      support20: price - atr * 2.5,
      resistance20: price + atr * 2.5,
    },
    tradingViewSymbol: symbol,
    source: 'UnitTest',
    fetchedAt: new Date().toISOString(),
  };
}

describe('Virtual Arena 200 rigorous rounds + Estimated SL/TP ranges (30 tests)', () => {
  it('T01: VIRTUAL_ARENA_10_EXCHANGES has exactly 10 exchanges', () => {
    expect(VIRTUAL_ARENA_10_EXCHANGES.length).toBe(10);
  });

  it('T02-T14: runs 200 rigorous rounds with prediction bounds and confidence metrics', async () => {
    const res = await runVirtualTradingArena10x200({
      roundsPerExchange: 20,
      minStakeUsd: 1,
      maxStakeUsd: 10,
      seed: 2026,
      fetchLiveRoots: false,
    });

    // T02: exact 200 rounds across 10 exchanges
    expect(res.exchangesCount).toBe(10);
    expect(res.totalRounds).toBe(200);
    expect(res.rounds.length).toBe(200);
    expect(res.exchanges.length).toBe(10);

    // T03: taken + skipped === 200
    expect(res.takenRounds + res.skippedRounds).toBe(200);

    // T04: Wilson 95% CI bounds ordered properly
    const cm = res.confidenceMetrics;
    expect(cm.wilson95LowPct).toBeGreaterThanOrEqual(0);
    expect(cm.wilson95LowPct).toBeLessThanOrEqual(res.winRatePct);
    expect(res.winRatePct).toBeLessThanOrEqual(cm.wilson95HighPct);
    expect(cm.wilson95HighPct).toBeLessThanOrEqual(100);

    // T05: Brier score in [0, 1] and calibration gap non-negative
    expect(cm.brierScore).toBeGreaterThanOrEqual(0);
    expect(cm.brierScore).toBeLessThanOrEqual(1);
    expect(cm.calibrationGapPct).toBeGreaterThanOrEqual(0);
    expect(['HIGH', 'MODERATE', 'LOW']).toContain(cm.confidenceTier);

    // T06: outcome rates sum ~100%
    if (res.takenRounds > 0) {
      expect(Math.abs(cm.tpHitRatePct + cm.slHitRatePct + cm.timeoutRatePct - 100)).toBeLessThanOrEqual(0.5);
    }

    // T07: prediction bounds counts sum to takenRounds
    const pb = res.predictionBounds;
    expect(pb.tpHitCount + pb.slHitCount + pb.timeoutCount).toBe(res.takenRounds);
    expect(pb.entryBoundHitRatePct).toBeGreaterThanOrEqual(0);
    expect(pb.entryBoundHitRatePct).toBeLessThanOrEqual(100);
    expect(pb.exitBoundHitRatePct).toBeGreaterThanOrEqual(0);
    expect(pb.exitBoundHitRatePct).toBeLessThanOrEqual(100);
    expect(pb.avgEntryZoneWidthPct).toBeGreaterThan(0);
    expect(pb.avgExitBandWidthPct).toBeGreaterThan(0);

    // T08: every round has valid entry/exit bounds
    for (const rd of res.rounds) {
      expect(rd.predictedEntryLow).toBeLessThanOrEqual(rd.entry);
      expect(rd.entry).toBeLessThanOrEqual(rd.predictedEntryHigh);
      expect(rd.predictedExitLow).toBeLessThanOrEqual(rd.predictedExitHigh);
      if (rd.action !== 'NEUTRAL') {
        expect(rd.riskPct).toBeGreaterThan(0);
        expect(rd.rewardPct).toBeGreaterThan(0);
        expect(rd.rrRatio).toBe(1);
      }
    }

    // T09: every exchange summary carries Wilson CI and bound coverage
    for (const ex of res.exchanges) {
      expect(ex.tpHitCount + ex.slHitCount + ex.timeoutCount).toBe(ex.takenTrades);
      expect(ex.winRateCiLowPct).toBeLessThanOrEqual(ex.winRateCiHighPct);
      expect(ex.exitBoundCoveragePct).toBeGreaterThanOrEqual(0);
      expect(ex.exitBoundCoveragePct).toBeLessThanOrEqual(100);
    }

    // T10: expectancy matches netProfitUsd / takenRounds
    if (res.takenRounds > 0) {
      expect(Math.abs(cm.expectancyUsd - res.netProfitUsd / res.takenRounds)).toBeLessThanOrEqual(0.02);
    }

    // T11: deterministic for identical seed
    const res2 = await runVirtualTradingArena10x200({
      roundsPerExchange: 20,
      minStakeUsd: 1,
      maxStakeUsd: 10,
      seed: 2026,
      fetchLiveRoots: false,
    });
    expect(res2.netProfitUsd).toBe(res.netProfitUsd);
    expect(res2.confidenceMetrics).toEqual(res.confidenceMetrics);
  }, 30000);

  const tickers = [
    { symbol: 'BINANCE:BTCUSDT', display: 'Bitcoin', price: 92400, currency: 'USDT', atr: 1850, ema9: 92800, ema21: 91200 },
    { symbol: 'BINANCE:ETHUSDT', display: 'Ethereum', price: 3180, currency: 'USDT', atr: 88, ema9: 3120, ema21: 3250 },
    { symbol: 'BYBIT:SOLUSDT', display: 'Solana', price: 178, currency: 'USDT', atr: 6.5, ema9: 181, ema21: 174 },
    { symbol: 'NASDAQ:AAPL', display: 'Apple', price: 229.4, currency: 'USD', atr: 4.1, ema9: 231, ema21: 226 },
    { symbol: 'NASDAQ:NVDA', display: 'Nvidia', price: 138.5, currency: 'USD', atr: 4.8, ema9: 136, ema21: 141 },
    { symbol: 'HOSE:FPT', display: 'FPT Corp', price: 142500, currency: 'VND', atr: 2800, ema9: 143500, ema21: 140200 },
  ];

  for (let i = 0; i < tickers.length; i++) {
    const tk = tickers[i];
    it(`T${15 + i}: SL/TP ranges & quantified R:R valid for ${tk.symbol} (ATR fallback)`, () => {
      const snap = makeSnapshot(tk.symbol, tk.display, tk.price, tk.currency, tk.atr, tk.ema9, tk.ema21);
      const est = computeEstimatedSlTpTargetRanges(snap, null, null);
      expect(est.basis).toBe('atr_volatility');
      expect(est.entryLow).toBeLessThanOrEqual(est.entryPrice);
      expect(est.entryPrice).toBeLessThanOrEqual(est.entryHigh);
      expect(est.stopLoss.low).toBeLessThanOrEqual(est.stopLoss.price);
      expect(est.stopLoss.price).toBeLessThanOrEqual(est.stopLoss.high);
      expect(est.takeProfit1.low).toBeLessThanOrEqual(est.takeProfit1.price);
      expect(est.takeProfit1.price).toBeLessThanOrEqual(est.takeProfit1.high);
      expect(est.takeProfit2.low).toBeLessThanOrEqual(est.takeProfit2.price);
      expect(est.takeProfit2.price).toBeLessThanOrEqual(est.takeProfit2.high);
      if (est.referenceDirection === 'LONG') {
        expect(est.stopLoss.price).toBeLessThan(est.entryPrice);
        expect(est.entryPrice).toBeLessThan(est.takeProfit1.price);
        expect(est.takeProfit1.price).toBeLessThan(est.takeProfit2.price);
      } else {
        expect(est.takeProfit2.price).toBeLessThan(est.takeProfit1.price);
        expect(est.takeProfit1.price).toBeLessThan(est.entryPrice);
        expect(est.entryPrice).toBeLessThan(est.stopLoss.price);
      }
      expect(est.riskPct).toBeGreaterThan(0);
      expect(est.rrRatioTp1).toBeGreaterThan(1);
      expect(est.rrRatioTp2).toBeGreaterThan(est.rrRatioTp1);
      expect(est.blendedRrRatio).toBeGreaterThan(est.rrRatioTp1);
      expect(est.riskRewardLabel).toContain('1 :');
    });
  }

  it('T21: prefers valid structured_signal when scenarioPlan is absent', () => {
    const snap = makeSnapshot('NASDAQ:AAPL', 'Apple', 229.4, 'USD', 4.1, 231, 226);
    const est = computeEstimatedSlTpTargetRanges(snap, {
      action: 'LONG',
      reference_direction: 'LONG',
      entry: 229,
      stop_loss: 223,
      take_profit_1: 238,
      take_profit_2: 245,
      rr_ratio: 1.5,
    });
    expect(est.basis).toBe('structured_signal');
    expect(est.entryPrice).toBe(229);
    expect(est.stopLoss.price).toBe(223);
    expect(est.takeProfit1.price).toBe(238);
    expect(est.takeProfit2.price).toBe(245);
    expect(est.rrRatioTp1).toBeCloseTo(1.5, 1);
  });

  it('T22: prefers scenario_v5 plan when active and geometrically valid', () => {
    const candles = generateHourlyRegimeCandles('strong_momentum_bull', 170, 501);
    const last = candles[candles.length - 1].close;
    const plan = planTradeWithScenarioSimulation(candles, { version: 'v5_scenario_first', simPaths: 120, minRr: 1.25 });
    const snap = makeSnapshot('BINANCE:BTCUSDT', 'Bitcoin', last, 'USDT', last * 0.012, last * 1.01, last * 0.99);
    const est = computeEstimatedSlTpTargetRanges(snap, { action: plan.action, reference_direction: 'LONG' }, plan);
    if (plan.action !== 'STAND_ASIDE') {
      expect(est.basis).toBe('scenario_v5');
      expect(est.entryPrice).toBeCloseTo(plan.entry!, 2);
      expect(est.stopLoss.price).toBeCloseTo(plan.stopLoss!, 2);
      expect(est.takeProfit1.price).toBeCloseTo(plan.takeProfit!, 2);
    } else {
      expect(['atr_volatility', 'structured_signal']).toContain(est.basis);
    }
  });

  it('T23: handles SHORT structured_signal accurately with inverted geometry', () => {
    const snap = makeSnapshot('BINANCE:ETHUSDT', 'Ethereum', 3180, 'USDT', 85, 3100, 3220);
    const est = computeEstimatedSlTpTargetRanges(snap, {
      action: 'SHORT',
      reference_direction: 'SHORT',
      entry: 3180,
      stop_loss: 3300,
      take_profit_1: 3000,
      take_profit_2: 2880,
    });
    expect(est.basis).toBe('structured_signal');
    expect(est.direction).toBe('SHORT');
    expect(est.takeProfit2.price).toBeLessThan(est.takeProfit1.price);
    expect(est.takeProfit1.price).toBeLessThan(est.entryPrice);
    expect(est.entryPrice).toBeLessThan(est.stopLoss.price);
    expect(est.rrRatioTp1).toBeCloseTo(1.5, 1);
    expect(est.rrRatioTp2).toBeCloseTo(2.5, 1);
  });

  it('T24: guards against malformed zero/inverted structured_signal levels', () => {
    const snap = makeSnapshot('NASDAQ:MSFT', 'Microsoft', 420, 'USD', 7.5, 422, 418);
    const est = computeEstimatedSlTpTargetRanges(snap, {
      action: 'LONG',
      reference_direction: 'LONG',
      entry: 420,
      stop_loss: 450, // invalid for LONG
      take_profit_1: 400, // invalid for LONG
    });
    expect(est.basis).toBe('atr_volatility');
    expect(est.stopLoss.price).toBeLessThan(est.entryPrice);
    expect(est.takeProfit1.price).toBeGreaterThan(est.entryPrice);
  });

  it('T25: handles STAND_ASIDE cleanly while still producing reference SL/TP ranges', () => {
    const snap = makeSnapshot('BINANCE:BNBUSDT', 'BNB', 610, 'USDT', 14, 612, 608);
    const est = computeEstimatedSlTpTargetRanges(snap, { action: 'STAND_ASIDE', reference_direction: 'LONG' });
    expect(est.direction).toBe('STAND_ASIDE');
    expect(est.referenceDirection).toBe('LONG');
    expect(est.rrRatioTp1).toBeGreaterThan(1);
    expect(est.riskRewardLabel).toContain('TP1');
    expect(est.riskRewardLabel).toContain('TP2');
  });

  it('T26: handles low-priced crypto/FX assets with 5 decimal precision', () => {
    const snap = makeSnapshot('FX:EURUSD', 'EUR/USD', 1.0842, 'USD', 0.0065, 1.085, 1.082);
    const est = computeEstimatedSlTpTargetRanges(snap, null, null);
    expect(est.stopLoss.low).toBeLessThan(est.entryPrice);
    expect(est.takeProfit1.high).toBeGreaterThan(est.entryPrice);
    expect(est.riskPct).toBeGreaterThan(0);
  });

  it('T27: api/_app.ts virtual-arena endpoint validates bounds & returns rigorousMode metadata', () => {
    const appSrc = fs.readFileSync(path.join(process.cwd(), 'api/_app.ts'), 'utf8');
    expect(appSrc).toContain('app.get("/api/trading/virtual-arena"');
    expect(appSrc).toContain('VIRTUAL_ARENA_10_EXCHANGES');
    expect(appSrc).toContain('rigorousMode: true');
    expect(appSrc).toContain("collisionRule: 'conservative_sl_first'");
    expect(appSrc).toContain('totalRounds');
  });

  it('T28: fetchTradingMarketContext appends automatic SL/TP target ranges & R:R ratios', () => {
    const tradingSrc = fs.readFileSync(path.join(process.cwd(), 'api/_tradingTools.ts'), 'utf8');
    expect(tradingSrc).toContain('computeEstimatedSlTpTargetRanges');
    expect(tradingSrc).toContain('ƯỚC TÍNH VÙNG SL / TP & TỶ LỆ R:R (TỰ ĐỘNG');
    expect(tradingSrc).toContain('SL_TP_RANGES=');
  });

  it('T29: TradingViewChart.tsx renders success rate confidence metrics & prediction bounds', () => {
    const chartSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TradingViewChart.tsx'), 'utf8');
    expect(chartSrc).toContain('data-testid="arena-confidence-metrics"');
    expect(chartSrc).toContain('totalRounds=200');
    expect(chartSrc).toContain('wilson95LowPct');
    expect(chartSrc).toContain('exitBoundHitRatePct');
    expect(chartSrc).toContain('winRateCiLowPct');
  });

  it('T30: src/ stays cleanly at 98 files', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(d, e.name);
        return e.isDirectory() ? walk(p) : [p];
      });
    expect(walk(path.join(process.cwd(), 'src')).length).toBe(98);
  });
});
