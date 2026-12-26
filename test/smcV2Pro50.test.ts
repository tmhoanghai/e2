import { describe, expect, it } from 'vitest';
import {
  computeActiveFvgs,
  computeCandlePaQuality,
  computeDealingRange,
  computeHtfAlignment,
  computeMarketRegime,
  computeOrderBlockLevels,
  computeRecentLiquiditySweep,
  computeRsiDivergence,
  computeRsiWithSignal,
  computeVarianceRatio,
  computeZScore20,
  detectTradingSessionFromDate,
  evaluateSmcConfluenceCombo,
  type OhlcvCandleLike,
} from '../src/lib/tradingView';

function makeBars(count: number, start: number, step: number, vol = 1000, volatility = 1.2): OhlcvCandleLike[] {
  const out: OhlcvCandleLike[] = [];
  let prev = start;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i / 4) * volatility * 1.4;
    const close = Number((start + i * step + wave).toFixed(4));
    const open = prev;
    const high = Number((Math.max(open, close) + volatility).toFixed(4));
    const low = Number((Math.min(open, close) - volatility).toFixed(4));
    out.push({
      date: new Date(Date.UTC(2026, 11, 20, Math.floor((i * 15) / 60), (i * 15) % 60)).toISOString(),
      open,
      high,
      low,
      close,
      volume: Math.max(10, vol + (i % 6) * 120),
    });
    prev = close;
  }
  return out;
}

function makeChopBars(count: number, base = 3600): OhlcvCandleLike[] {
  const out: OhlcvCandleLike[] = [];
  for (let i = 0; i < count; i++) {
    const delta = i % 2 === 0 ? 4 : -4;
    const open = base - delta * 0.5;
    const close = base + delta * 0.5;
    out.push({
      date: new Date(Date.UTC(2026, 11, 20, Math.floor((i * 15) / 60), (i * 15) % 60)).toISOString(),
      open,
      high: base + 8,
      low: base - 8,
      close,
      volume: 800,
    });
  }
  return out;
}

describe('SMC V2 Pro 50-Test Institutional Module Suite', () => {
  const bull = makeBars(260, 3400, 1.5, 1200, 1.3);
  const bear = makeBars(260, 3800, -1.5, 1200, 1.3);
  const chop = makeChopBars(140, 3600);

  // 1-8: Market Regime / ADX / CHOP / ER
  it('1. regime returns TRENDING_UP on strong uptrend', () => {
    const r = computeMarketRegime(bull);
    expect(r.adx14).toBeGreaterThan(20);
    expect(r.plusDi).toBeGreaterThan(r.minusDi);
    expect(['TRENDING_UP', 'VOL_EXPANSION']).toContain(r.regime);
  });
  it('2. regime returns TRENDING_DOWN on strong downtrend', () => {
    const r = computeMarketRegime(bear);
    expect(r.adx14).toBeGreaterThan(20);
    expect(r.minusDi).toBeGreaterThan(r.plusDi);
    expect(['TRENDING_DOWN', 'VOL_EXPANSION']).toContain(r.regime);
  });
  it('3. regime flags choppy sideways market', () => {
    const r = computeMarketRegime(chop);
    expect(r.isChoppy).toBe(true);
    expect(r.chop14).toBeGreaterThanOrEqual(60);
    expect(r.regime).toBe('RANGING_CHOP');
  });
  it('4. regime handles short series safely', () => {
    const r = computeMarketRegime(bull.slice(0, 10));
    expect(r.regime).toBe('TRANSITION');
    expect(r.isChoppy).toBe(false);
  });
  it('5. regime CHOP is clamped to [0, 100]', () => {
    const r = computeMarketRegime(bull);
    expect(r.chop14).toBeGreaterThanOrEqual(0);
    expect(r.chop14).toBeLessThanOrEqual(100);
  });
  it('6. regime ER10 is clamped to [0, 1]', () => {
    const r = computeMarketRegime(bull);
    expect(r.er10).toBeGreaterThanOrEqual(0);
    expect(r.er10).toBeLessThanOrEqual(1);
  });
  it('7. regime atrPct is positive on real variance bars', () => {
    expect(computeMarketRegime(bull).atrPct).toBeGreaterThan(0);
  });
  it('8. regime ER10 is lower in chop than trend', () => {
    expect(computeMarketRegime(chop).er10).toBeLessThan(computeMarketRegime(bull).er10);
  });

  // 9-14: HTF 4x Aggregation
  it('9. htf alignment aggregates roughly n/4 bars', () => {
    const h = computeHtfAlignment(bull, 4);
    expect(h.barCount).toBeGreaterThanOrEqual(60);
    expect(h.barCount).toBeLessThanOrEqual(66);
  });
  it('10. htf bias is bullish on sustained uptrend', () => {
    expect(computeHtfAlignment(bull, 4).bias).toBe('bullish');
  });
  it('11. htf bias is bearish on sustained downtrend', () => {
    expect(computeHtfAlignment(bear, 4).bias).toBe('bearish');
  });
  it('12. htf returns neutral on insufficient history', () => {
    const h = computeHtfAlignment(bull.slice(0, 20), 4);
    expect(h.bias).toBe('neutral');
    expect(h.ema20).toBeNull();
  });
  it('13. htf ema20 > ema50 in strong uptrend', () => {
    const h = computeHtfAlignment(bull, 4);
    expect(h.ema20!).toBeGreaterThan(h.ema50!);
  });
  it('14. htf superTrend direction aligns with downtrend', () => {
    expect(computeHtfAlignment(bear, 4).superTrendDir).toBe('down');
  });

  // 15-20: Dealing Range (Discount / Equilibrium / Premium)
  it('15. dealing range equilibrium equals midpoint of high/low', () => {
    const dr = computeDealingRange(bull, 60);
    expect(dr.equilibrium).toBeCloseTo((dr.high + dr.low) / 2, 4);
  });
  it('16. dealing range flags PREMIUM near highs', () => {
    expect(computeDealingRange(bull, 60).zone).toBe('PREMIUM');
  });
  it('17. dealing range flags DISCOUNT near lows', () => {
    expect(computeDealingRange(bear, 60).zone).toBe('DISCOUNT');
  });
  it('18. dealing range positionPct stays within [0, 100]', () => {
    const dr = computeDealingRange(chop, 40);
    expect(dr.positionPct).toBeGreaterThanOrEqual(0);
    expect(dr.positionPct).toBeLessThanOrEqual(100);
  });
  it('19. dealing range handles empty input safely', () => {
    const dr = computeDealingRange([]);
    expect(dr.zone).toBe('EQUILIBRIUM');
    expect(dr.positionPct).toBe(50);
  });
  it('20. dealing range midpoint yields EQUILIBRIUM zone', () => {
    const bars = makeChopBars(60, 100);
    bars[bars.length - 1] = { ...bars[bars.length - 1], close: 100 };
    expect(computeDealingRange(bars, 60).zone).toBe('EQUILIBRIUM');
  });

  // 21-26: Fair Value Gaps (FVG)
  it('21. active FVGs detects unmitigated bullish gap', () => {
    const bars = makeChopBars(30, 100);
    bars[27] = { ...bars[27], open: 100, high: 102, low: 99, close: 101 };
    bars[28] = { ...bars[28], open: 101, high: 112, low: 101, close: 111 };
    bars[29] = { ...bars[29], open: 111, high: 115, low: 108, close: 114 };
    const fvgs = computeActiveFvgs(bars, 30);
    const bullGap = fvgs.find((f) => f.direction === 'bullish');
    expect(bullGap).toBeDefined();
    expect(bullGap!.bottom).toBe(102);
    expect(bullGap!.top).toBe(108);
  });
  it('22. active FVGs detects unmitigated bearish gap', () => {
    const bars = makeChopBars(30, 100);
    bars[27] = { ...bars[27], open: 100, high: 101, low: 98, close: 99 };
    bars[28] = { ...bars[28], open: 99, high: 99, low: 88, close: 89 };
    bars[29] = { ...bars[29], open: 89, high: 92, low: 85, close: 86 };
    const fvgs = computeActiveFvgs(bars, 30);
    const bearGap = fvgs.find((f) => f.direction === 'bearish');
    expect(bearGap).toBeDefined();
    expect(bearGap!.top).toBe(98);
    expect(bearGap!.bottom).toBe(92);
  });
  it('23. mitigated bullish FVG is removed', () => {
    const bars = makeChopBars(32, 100);
    bars[27] = { ...bars[27], open: 100, high: 102, low: 99, close: 101 };
    bars[28] = { ...bars[28], open: 101, high: 112, low: 101, close: 111 };
    bars[29] = { ...bars[29], open: 111, high: 115, low: 108, close: 114 };
    bars[30] = { ...bars[30], open: 114, high: 114, low: 101, close: 105 };
    const fvgs = computeActiveFvgs(bars, 32);
    expect(fvgs.find((f) => f.index === 28 && f.direction === 'bullish')).toBeUndefined();
  });
  it('24. priceInside marks gap currently being retested', () => {
    const bars = makeChopBars(31, 100);
    bars[27] = { ...bars[27], open: 100, high: 102, low: 99, close: 101 };
    bars[28] = { ...bars[28], open: 101, high: 112, low: 101, close: 111 };
    bars[29] = { ...bars[29], open: 111, high: 115, low: 108, close: 114 };
    bars[30] = { ...bars[30], open: 114, high: 114, low: 105, close: 106 };
    const fvgs = computeActiveFvgs(bars, 31);
    const gap = fvgs.find((f) => f.index === 28);
    expect(gap?.priceInside).toBe(true);
  });
  it('25. active FVGs returns max 8 items', () => {
    expect(computeActiveFvgs(bull, 60).length).toBeLessThanOrEqual(8);
  });
  it('26. active FVGs handles short array safely', () => {
    expect(computeActiveFvgs(bull.slice(0, 3))).toEqual([]);
  });

  // 27-32: Liquidity Sweeps
  it('27. detects bullish stop-hunt sweep below prior low with reclaim', () => {
    const bars = makeChopBars(30, 100);
    bars[29] = { ...bars[29], open: 98, high: 101, low: 85, close: 99 };
    const sw = computeRecentLiquiditySweep(bars, 8, 20);
    expect(sw.detected).toBe(true);
    expect(sw.direction).toBe('bullish_sweep');
    expect(sw.barsAgo).toBe(0);
  });
  it('28. detects bearish stop-hunt sweep above prior high with reclaim', () => {
    const bars = makeChopBars(30, 100);
    bars[29] = { ...bars[29], open: 102, high: 120, low: 99, close: 101 };
    const sw = computeRecentLiquiditySweep(bars, 8, 20);
    expect(sw.detected).toBe(true);
    expect(sw.direction).toBe('bearish_sweep');
    expect(sw.barsAgo).toBe(0);
  });
  it('29. returns none when no sweep occurred', () => {
    const sw = computeRecentLiquiditySweep(chop, 8, 20);
    expect(sw.detected).toBe(false);
    expect(sw.direction).toBe('none');
  });
  it('30. handles short bars safely', () => {
    expect(computeRecentLiquiditySweep(chop.slice(0, 10)).detected).toBe(false);
  });
  it('31. sweep captures sweptLevel numerically', () => {
    const bars = makeChopBars(30, 100);
    bars[29] = { ...bars[29], open: 98, high: 101, low: 80, close: 99 };
    expect(computeRecentLiquiditySweep(bars, 8, 20).sweptLevel).toBe(92);
  });
  it('32. sweep barsAgo increases for older sweep', () => {
    const bars = makeChopBars(33, 100);
    bars[29] = { ...bars[29], open: 98, high: 101, low: 80, close: 99 };
    expect(computeRecentLiquiditySweep(bars, 8, 20).barsAgo).toBe(3);
  });

  // 33-36: RSI Divergence
  it('33. RSI divergence returns none on mismatched length', () => {
    expect(computeRsiDivergence(bull, [50, 55])).toBe('none');
  });
  it('34. RSI divergence returns valid enum on live synthetic series', () => {
    const rsi = computeRsiWithSignal(bull, 14, 14);
    expect(['bullish', 'bearish', 'hidden_bullish', 'hidden_bearish', 'none']).toContain(
      computeRsiDivergence(bull, rsi.rsi, 50)
    );
  });
  it('35. RSI divergence detects synthetic regular bullish divergence', () => {
    const bars = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 11, 20, 0, i * 15)).toISOString(),
      open: 100,
      high: 105 + i * 0.5,
      low: 95 + 20 * Math.sin((i / 39) * Math.PI),
      close: 100,
      volume: 800,
    }));
    const rsiVals: (number | null)[] = Array(40).fill(50);
    bars[20].low = 80; rsiVals[20] = 28;
    bars[32].low = 76; rsiVals[32] = 36;
    expect(computeRsiDivergence(bars, rsiVals, 40)).toBe('bullish');
  });
  it('36. RSI divergence detects synthetic regular bearish divergence', () => {
    const bars = Array.from({ length: 40 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 11, 20, 0, i * 15)).toISOString(),
      open: 100,
      high: 105 - 20 * Math.sin((i / 39) * Math.PI),
      low: 75 - i * 0.5,
      close: 100,
      volume: 800,
    }));
    const rsiVals: (number | null)[] = Array(40).fill(50);
    bars[20].high = 120; rsiVals[20] = 74;
    bars[32].high = 125; rsiVals[32] = 66;
    expect(computeRsiDivergence(bars, rsiVals, 40)).toBe('bearish');
  });

  // 37-41: Candle PA Quality & Climax Filter
  it('37. detects BULL_ENGULF pattern', () => {
    const bars = makeChopBars(25, 100);
    bars[23] = { ...bars[23], open: 103, high: 104, low: 98, close: 99 };
    bars[24] = { ...bars[24], open: 98.5, high: 105, low: 98, close: 104 };
    expect(computeCandlePaQuality(bars).pattern).toBe('BULL_ENGULF');
  });
  it('38. detects BEAR_ENGULF pattern', () => {
    const bars = makeChopBars(25, 100);
    bars[23] = { ...bars[23], open: 99, high: 104, low: 98, close: 103 };
    bars[24] = { ...bars[24], open: 104, high: 105, low: 97, close: 98 };
    expect(computeCandlePaQuality(bars).pattern).toBe('BEAR_ENGULF');
  });
  it('39. detects BULL_PIN rejection wick', () => {
    const bars = makeChopBars(25, 100);
    bars[24] = { ...bars[24], open: 100, high: 101, low: 90, close: 100.8 };
    expect(computeCandlePaQuality(bars).pattern).toBe('BULL_PIN');
  });
  it('40. detects BEAR_PIN rejection wick', () => {
    const bars = makeChopBars(25, 100);
    bars[24] = { ...bars[24], open: 100, high: 112, low: 99.5, close: 99.8 };
    expect(computeCandlePaQuality(bars).pattern).toBe('BEAR_PIN');
  });
  it('41. flags climaxExhaustion on oversized impulse candle', () => {
    const bars = makeChopBars(25, 100);
    bars[24] = { ...bars[24], open: 100, high: 165, low: 99, close: 164 };
    expect(computeCandlePaQuality(bars).climaxExhaustion).toBe(true);
  });

  // 42-45: Trading Session Detector
  it('42. classifies NY_OVERLAP with highest liquidityScore', () => {
    expect(detectTradingSessionFromDate('2026-12-24T14:00:00Z')).toEqual({
      session: 'NY_OVERLAP',
      liquidityScore: 1.0,
    });
  });
  it('43. classifies LONDON session cleanly', () => {
    expect(detectTradingSessionFromDate('2026-12-24T09:00:00Z').session).toBe('LONDON');
  });
  it('44. classifies ASIA session cleanly', () => {
    expect(detectTradingSessionFromDate('2026-12-24T03:00:00Z').session).toBe('ASIA');
  });
  it('45. handles missing/invalid date safely', () => {
    expect(detectTradingSessionFromDate(undefined).session).toBe('NY');
    expect(detectTradingSessionFromDate('not-a-date').session).toBe('NY');
  });

  // 46-50: Integrated SMC V3 APEX contract & quant modules
  it('46. V3 APEX sets valid BUY-bias SL < entry < BE < TP1 < TP2 and avoids chasing overextended tops', () => {
    const res = evaluateSmcConfluenceCombo(bull);
    expect(res.version).toBe('V3_APEX');
    expect(['BUY', 'WAIT']).toContain(res.action);
    expect(res.score).toBeGreaterThanOrEqual(25);
    expect(res.stopLoss!).toBeLessThan(res.entry!);
    expect(res.entry!).toBeLessThan(res.bePrice!);
    expect(res.bePrice!).toBeLessThan(res.tp1!);
    expect(res.tp1!).toBeLessThan(res.tp2!);
  });
  it('47. V3 APEX sets valid SELL-bias TP2 < TP1 < BE < entry < SL and avoids chasing overextended bottoms', () => {
    const res = evaluateSmcConfluenceCombo(bear);
    expect(res.version).toBe('V3_APEX');
    expect(['SELL', 'WAIT']).toContain(res.action);
    expect(res.score).toBeLessThanOrEqual(-25);
    expect(res.tp2!).toBeLessThan(res.tp1!);
    expect(res.tp1!).toBeLessThan(res.bePrice!);
    expect(res.bePrice!).toBeLessThan(res.entry!);
    expect(res.entry!).toBeLessThan(res.stopLoss!);
  });
  it('48. V3 APEX computes dynamic RR, Variance Ratio, and Z-Score20 within sane bounds', () => {
    const res = evaluateSmcConfluenceCombo(bull);
    expect(res.rr1!).toBeGreaterThanOrEqual(1.35);
    expect(res.rr1!).toBeLessThanOrEqual(1.8);
    expect(res.rr2!).toBeGreaterThan(res.rr1!);
    expect(computeVarianceRatio(bull, 80, 5)).toBeGreaterThan(0.2);
    expect(Number.isFinite(computeZScore20(bull, 20))).toBe(true);
  });
  it('49. V3 APEX Order Blocks detects unmitigated institutional impulse block', () => {
    const bars = makeChopBars(30, 100);
    bars[25] = { ...bars[25], open: 102, high: 103, low: 98, close: 99 };
    bars[26] = { ...bars[26], open: 99, high: 120, low: 99, close: 119 };
    bars[27] = { ...bars[27], open: 119, high: 121, low: 115, close: 117 };
    bars[28] = { ...bars[28], open: 117, high: 118, low: 112, close: 114 };
    bars[29] = { ...bars[29], open: 114, high: 115, low: 108, close: 110 };
    const obs = computeOrderBlockLevels(bars, 30);
    expect(obs.some((o) => o.direction === 'bullish')).toBe(true);
  });
  it('50. V3 APEX summary includes VR, Z, DistATR, OB, setup grade, and potential edge index', () => {
    const res = evaluateSmcConfluenceCombo(bull);
    expect(res.summary).toContain('HTF=');
    expect(res.summary).toContain('VR=');
    expect(res.summary).toContain('Z=');
    expect(res.summary).toContain('DistATR=');
    expect(res.summary).toContain('OB=');
    expect(res.summary).toContain('PotIdx=');
    expect(res.potentialIndexPct).toBeGreaterThanOrEqual(40);
    expect(res.suggestedRiskPct).toBeGreaterThanOrEqual(0);
    expect(res.suggestedRiskPct).toBeLessThanOrEqual(1.25);
  });
});
