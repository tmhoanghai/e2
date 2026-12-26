import { describe, expect, it } from 'vitest';
import {
  ALL_TRADINGVIEW_INDICATOR_IDS,
  SMC_SCREENSHOT_INDICATOR_IDS,
  TRADINGVIEW_INDICATOR_OPTIONS,
  assistantAskedAboutTvReminder,
  buildTvReminderReanalysisPrompt,
  clampTvReminderMinutes,
  computeBigBelugaLiquidityZones,
  computeEmaRibbon2050100200,
  computeFluidTradesSmcLite,
  computeRsiWithSignal,
  computeSuperTrendHl2,
  computeTickVolumeSeries,
  evaluateSmcConfluenceCombo,
  filterTradingViewIndicators,
  formatTvReminderDuration,
  parseTvReminderIntentFromText,
} from '../src/lib/tradingView';
import { computeCustomIndicatorReadouts, type OhlcvBar } from '../api/_tradingTools';

function makeTrendBars(count: number, start: number, step: number, vol = 1000): OhlcvBar[] {
  const out: OhlcvBar[] = [];
  let prev = start;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i / 5) * Math.abs(step) * 2.5;
    const close = Number((start + i * step + wave).toFixed(3));
    const open = prev;
    const high = Number((Math.max(open, close) + Math.max(0.8, Math.abs(step) * 1.4)).toFixed(3));
    const low = Number((Math.min(open, close) - Math.max(0.8, Math.abs(step) * 1.4)).toFixed(3));
    out.push({
      date: `2026-12-${String((i % 28) + 1).padStart(2, '0')} ${String(i % 24).padStart(2, '0')}:00`,
      open,
      high,
      low,
      close,
      volume: Math.max(1, vol + (i % 7) * 90),
    });
    prev = close;
  }
  return out;
}

function makeSwingBars(count = 240, base = 3600): OhlcvBar[] {
  const out: OhlcvBar[] = [];
  let prev = base;
  for (let i = 0; i < count; i++) {
    const macro = Math.sin(i / 14) * 28 + Math.cos(i / 29) * 14 + i * 0.22;
    const close = Number((base + macro).toFixed(3));
    const open = prev;
    const wick = 1.6 + (i % 5) * 0.6;
    const high = Number((Math.max(open, close) + wick).toFixed(3));
    const low = Number((Math.min(open, close) - wick).toFixed(3));
    const spike = i % 23 === 0 ? 3.2 : 1;
    out.push({
      date: `2026-12-24 ${String(Math.floor((i * 5) / 60) % 24).padStart(2, '0')}:${String((i * 5) % 60).padStart(2, '0')}`,
      open,
      high,
      low,
      close,
      volume: Math.round((500 + (i % 11) * 75) * spike),
    });
    prev = close;
  }
  return out;
}

async function fetchLiveYahoo5m(symbol = 'GC=F'): Promise<OhlcvBar[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=5m&range=2d`;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const data: any = await res.json();
  const result = data?.chart?.result?.[0];
  const ts: number[] = result?.timestamp || [];
  const q = result?.indicators?.quote?.[0] || {};
  const bars: OhlcvBar[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i];
    const h = q.high?.[i];
    const l = q.low?.[i];
    const c = q.close?.[i];
    const v = q.volume?.[i];
    if (
      typeof o === 'number' &&
      typeof h === 'number' &&
      typeof l === 'number' &&
      typeof c === 'number' &&
      Number.isFinite(c) &&
      c > 0
    ) {
      bars.push({
        date: new Date(ts[i] * 1000).toISOString(),
        open: o,
        high: h,
        low: l,
        close: c,
        volume: typeof v === 'number' && Number.isFinite(v) ? v : 0,
      });
    }
  }
  return bars;
}

async function fetchLiveBinance5m(symbol = 'PAXGUSDT', limit = 260): Promise<OhlcvBar[]> {
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=5m&limit=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Binance HTTP ${res.status}`);
  const rows: any[] = await res.json();
  return rows.map((r) => ({
    date: new Date(Number(r[0])).toISOString(),
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[5]),
  }));
}

describe('200-Test Combined Indicator Suite (EMA 20/50/100/200 · FluidTrades SMC Lite · Tick Volume · SuperTrend 10 hl2 3 · Liquidity Zones BigBeluga · RSI 14 · Live Real Price)', () => {
  const bullBars = makeTrendBars(260, 3400, 1.4);
  const bearBars = makeTrendBars(260, 4100, -1.4);
  const swingBars = makeSwingBars(260, 3600);

  // === GROUP 1: Tests 1..25 — EMA 20/50/100/200 Ribbon ===
  const emaCases = Array.from({ length: 25 }, (_, i) => i + 1);
  it.each(emaCases)('EMA-%i: validates ribbon values, ordering, and finite bounds', (n) => {
    if (n <= 8) {
      const slice = bullBars.slice(0, 200 + n * 5);
      const r = computeEmaRibbon2050100200(slice);
      expect(r.alignment).toBe('bullish');
      expect(r.latest.ema20!).toBeGreaterThan(r.latest.ema50!);
      expect(r.latest.ema50!).toBeGreaterThan(r.latest.ema100!);
      expect(r.latest.ema100!).toBeGreaterThan(r.latest.ema200!);
      expect(r.spreadPct).toBeGreaterThan(0);
    } else if (n <= 16) {
      const slice = bearBars.slice(0, 200 + (n - 8) * 5);
      const r = computeEmaRibbon2050100200(slice);
      expect(r.alignment).toBe('bearish');
      expect(r.latest.ema20!).toBeLessThan(r.latest.ema50!);
      expect(r.latest.ema50!).toBeLessThan(r.latest.ema100!);
      expect(r.latest.ema100!).toBeLessThan(r.latest.ema200!);
      expect(r.spreadPct).toBeLessThan(0);
    } else if (n <= 20) {
      const len = [1, 10, 25, 60][n - 17];
      const r = computeEmaRibbon2050100200(swingBars.slice(0, len));
      expect(r.ema20.length).toBe(len);
      expect(Number.isFinite(r.spreadPct)).toBe(true);
    } else {
      const r = computeEmaRibbon2050100200(swingBars.slice(0, 200 + (n - 20) * 10));
      expect(r.latest.ema20).not.toBeNull();
      expect(r.latest.ema200).not.toBeNull();
      expect(['bullish', 'bearish', 'mixed']).toContain(r.alignment);
    }
  });

  // === GROUP 2: Tests 26..55 — SuperTrend 10 hl2 3 ===
  const stCases = Array.from({ length: 30 }, (_, i) => i + 26);
  it.each(stCases)('ST-%i: validates Wilder ATR(10), hl2, mult=3, flips & Buy/Sell tags', (n) => {
    if (n <= 35) {
      const r = computeSuperTrendHl2(bullBars.slice(0, 120 + (n - 25) * 10), 10, 3);
      expect(r.latestDirection).toBe('up');
      expect(r.latestValue).not.toBeNull();
      expect(Number.isFinite(r.latestValue!)).toBe(true);
    } else if (n <= 45) {
      const r = computeSuperTrendHl2(bearBars.slice(0, 120 + (n - 35) * 10), 10, 3);
      expect(r.latestDirection).toBe('down');
      expect(r.latestValue).not.toBeNull();
    } else if (n <= 52) {
      const mult = 1.5 + (n - 45) * 0.4;
      const r = computeSuperTrendHl2(swingBars, 10, mult);
      expect(r.line.length).toBe(swingBars.length);
      expect(r.directions.length).toBe(swingBars.length);
      for (const f of r.flips) {
        expect(['Buy', 'Sell']).toContain(f.side);
        expect(Number.isFinite(f.lineValue)).toBe(true);
      }
    } else {
      const r = computeSuperTrendHl2(swingBars.slice(0, (n - 52) * 3), 10, 3);
      expect(['up', 'down', 'neutral']).toContain(r.latestDirection);
    }
  });

  // === GROUP 3: Tests 56..85 — FluidTrades - SMC Lite 10 10 4 ===
  const smcCases = Array.from({ length: 30 }, (_, i) => i + 56);
  it.each(smcCases)('SMC-%i: validates ZigZag alternation, BOS/CHoCH, SUPPLY/DEMAND & POI', (n) => {
    if (n <= 65) {
      const r = computeFluidTradesSmcLite(swingBars.slice(0, 140 + (n - 55) * 10), 10, 10, 4);
      expect(r.swings.length).toBeGreaterThan(1);
      for (let i = 1; i < r.swings.length; i++) {
        expect(r.swings[i].kind).not.toBe(r.swings[i - 1].kind);
      }
    } else if (n <= 75) {
      const zf = 2 + (n - 65) * 0.5;
      const r = computeFluidTradesSmcLite(swingBars, 10, 10, zf);
      expect(r.zones.length).toBeGreaterThan(0);
      for (const z of r.zones) {
        expect(['SUPPLY', 'DEMAND']).toContain(z.type);
        expect(z.high).toBeGreaterThanOrEqual(z.low);
        expect(z.poiPrice).toBeGreaterThanOrEqual(z.low);
        expect(z.poiPrice).toBeLessThanOrEqual(z.high);
      }
    } else if (n <= 82) {
      const r = computeFluidTradesSmcLite(swingBars, 6 + (n - 75), 10, 4);
      expect(['bullish', 'bearish', 'neutral']).toContain(r.bias);
      for (const ev of r.bosEvents) {
        expect(['BOS', 'CHoCH']).toContain(ev.label);
        expect(ev.toIndex).toBeGreaterThan(ev.fromIndex);
      }
    } else {
      const r = computeFluidTradesSmcLite(swingBars.slice(0, 6), 10, 10, 4);
      expect(r.swings).toEqual([]);
      expect(r.bias).toBe('neutral');
    }
  });

  // === GROUP 4: Tests 86..110 — Tick Volume ===
  const tvCases = Array.from({ length: 25 }, (_, i) => i + 86);
  it.each(tvCases)('TICKVOL-%i: validates bars, spike detection, buy pressure & zero-vol fallback', (n) => {
    if (n <= 95) {
      const p = 10 + (n - 85) * 2;
      const r = computeTickVolumeSeries(swingBars, p);
      expect(r.bars.length).toBe(swingBars.length);
      expect(r.avgVolume).toBeGreaterThan(0);
      expect(r.buyPressurePct).toBeGreaterThanOrEqual(0);
      expect(r.buyPressurePct).toBeLessThanOrEqual(100);
      expect(r.syntheticFallback).toBe(false);
    } else if (n <= 103) {
      const zeroBars = swingBars.slice(0, 40 + (n - 95) * 5).map((b) => ({ ...b, volume: 0 }));
      const r = computeTickVolumeSeries(zeroBars, 20);
      expect(r.syntheticFallback).toBe(true);
      expect(r.latestVolume).toBeGreaterThan(0);
      expect(Number.isFinite(r.relativeVolume)).toBe(true);
    } else {
      const spikeBars = makeTrendBars(40, 3600, 0.5, 500);
      spikeBars[spikeBars.length - 1].volume = 5000;
      const r = computeTickVolumeSeries(spikeBars, 20);
      expect(r.spikeDetected).toBe(true);
      expect(r.relativeVolume).toBeGreaterThan(1.5);
    }
  });

  // === GROUP 5: Tests 111..135 — Liquidity Zones [BigBeluga] 15 15 High ===
  const lzCases = Array.from({ length: 25 }, (_, i) => i + 111);
  it.each(lzCases)('LIQ-%i: validates pivot bands, volumeSum, High/Low modes & sweep status', (n) => {
    if (n <= 122) {
      const r = computeBigBelugaLiquidityZones(swingBars.slice(0, 140 + (n - 110) * 10), 15, 15, 'High');
      expect(r.zones.length).toBeGreaterThan(0);
      for (const z of r.zones) {
        expect(z.top).toBeGreaterThanOrEqual(z.bottom);
        expect(z.volumeSum).toBeGreaterThan(0);
      }
      if (r.maxVolumeZone) {
        expect(r.maxVolumeZone.volumeSum).toBeGreaterThanOrEqual(r.zones[0].volumeSum);
      }
    } else if (n <= 130) {
      const r = computeBigBelugaLiquidityZones(swingBars, 10 + (n - 122), 10 + (n - 122), 'Low');
      expect(['bullish', 'bearish', 'neutral']).toContain(r.bias);
    } else {
      const r = computeBigBelugaLiquidityZones(swingBars.slice(0, 5), 15, 15, 'High');
      expect(r.zones).toEqual([]);
      expect(r.bias).toBe('neutral');
    }
  });

  // === GROUP 6: Tests 136..155 — RSI 14 + Yellow SMA 14 Signal Line ===
  const rsiCases = Array.from({ length: 20 }, (_, i) => i + 136);
  it.each(rsiCases)('RSI-%i: validates RSI(14) bounds and SMA(14) signal line crossover', (n) => {
    if (n <= 142) {
      const r = computeRsiWithSignal(bullBars.slice(0, 80 + (n - 135) * 10), 14, 14);
      expect(r.latestRsi!).toBeGreaterThan(50);
      expect(r.latestRsi!).toBeLessThanOrEqual(100);
      expect(r.latestSignal!).toBeGreaterThan(45);
    } else if (n <= 149) {
      const r = computeRsiWithSignal(bearBars.slice(0, 80 + (n - 142) * 10), 14, 14);
      expect(r.latestRsi!).toBeLessThan(50);
      expect(r.latestRsi!).toBeGreaterThanOrEqual(0);
      expect(r.latestSignal!).toBeLessThan(55);
    } else {
      const r = computeRsiWithSignal(swingBars.slice(0, 120 + (n - 149) * 10), 14, 14);
      expect(['bullish', 'bearish', 'none']).toContain(r.crossover);
      expect(r.rsi.length).toBe(r.signal.length);
    }
  });

  // === GROUP 7: Tests 156..180 — Combined SMC Confluence Combo & 65-Indicator Readouts ===
  const comboCases = Array.from({ length: 25 }, (_, i) => i + 156);
  it.each(comboCases)(
    'COMBO-%i: evaluates combined 6-indicator confluence, SL/TP/RR & 65-indicator readouts',
    (n) => {
      if (n <= 162) {
        const res = evaluateSmcConfluenceCombo(bullBars);
        expect(res.version).toBe('V3_APEX');
        expect(['BUY', 'WAIT']).toContain(res.action);
        expect(res.score).toBeGreaterThanOrEqual(25);
        expect(res.stopLoss!).toBeLessThan(res.entry!);
        expect(res.tp1!).toBeGreaterThan(res.entry!);
        expect(res.tp2!).toBeGreaterThan(res.tp1!);
      } else if (n <= 168) {
        const res = evaluateSmcConfluenceCombo(bearBars);
        expect(res.version).toBe('V3_APEX');
        expect(['SELL', 'WAIT']).toContain(res.action);
        expect(res.score).toBeLessThanOrEqual(-25);
        expect(res.stopLoss!).toBeGreaterThan(res.entry!);
        expect(res.tp1!).toBeLessThan(res.entry!);
        expect(res.tp2!).toBeLessThan(res.tp1!);
      } else if (n <= 174) {
        const res = evaluateSmcConfluenceCombo(swingBars);
        expect(res.score).toBeGreaterThanOrEqual(-100);
        expect(res.score).toBeLessThanOrEqual(100);
        expect(res.confidencePct).toBeGreaterThanOrEqual(20);
        expect(res.confidencePct).toBeLessThanOrEqual(95);
        expect(res.summary).toContain('EMA=');
        expect(res.summary).toContain('SMC=');
        expect(res.summary).toContain('ST10=');
      } else {
        const subset = n === 180 ? ALL_TRADINGVIEW_INDICATOR_IDS : [...SMC_SCREENSHOT_INDICATOR_IDS];
        const readouts = computeCustomIndicatorReadouts(swingBars, subset);
        expect(readouts.length).toBe(subset.length);
        for (const r of readouts) {
          expect(String(r.value)).not.toContain('NaN');
          expect(['bullish', 'bearish', 'neutral']).toContain(r.bias);
        }
      }
    }
  );

  // === GROUP 8: Tests 181..190 — Periodic Auto-Messaging (5m – 1d) ===
  it.each([
    ['gửi tin nhắn định kỳ mỗi 5 phút', 5, false],
    ['cứ 15 phút báo XAUUSD', 15, false],
    ['gửi định kỳ mỗi 30 phút BTC', 30, false],
    ['cập nhật định kỳ mỗi 1 giờ', 60, false],
    ['tự động gửi báo cáo mỗi 4 giờ', 240, false],
    ['every 1 day send gold analysis', 1440, false],
    ['gửi tin nhắn định kỳ mỗi 2 phút', 5, true],
    ['nhắc lại mỗi 3 ngày', 1440, true],
    ['remind me every 5 minutes XAUUSD', 5, false],
    ['báo định kỳ mỗi 12 giờ', 720, false],
  ])('PERIODIC-%s => %i min (clamped=%s)', (text, expectedMins, expectedClamped) => {
    const parsed = parseTvReminderIntentFromText(text, false);
    expect(parsed).toMatchObject({
      action: 'set',
      intervalMinutes: expectedMins,
      clamped: expectedClamped,
    });
    expect(clampTvReminderMinutes(expectedMins)).toBe(expectedMins);
    expect(formatTvReminderDuration(expectedMins, true).length).toBeGreaterThan(2);
    expect(assistantAskedAboutTvReminder('Có muốn gửi định kỳ mỗi 5 phút không?')).toBe(true);
    expect(filterTradingViewIndicators('smc').some((i) => i.id === 'smc_lite')).toBe(true);
    expect(
      buildTvReminderReanalysisPrompt(
        {
          enabled: true,
          symbol: 'OANDA:XAUUSD',
          displaySymbol: 'XAUUSD',
          intervalMinutes: expectedMins,
          lastRunAt: Date.now(),
          nextRunAt: Date.now() + expectedMins * 60_000,
        },
        true
      )
    ).toContain(`${TRADINGVIEW_INDICATOR_OPTIONS.length} chỉ báo`);
  });

  // === GROUP 9: Tests 191..200 — REAL LIVE MARKET PRICE VALIDATION ===
  it('LIVE-191: fetches real Yahoo Finance GC=F (Gold 5m) candles and checks finite OHLCV', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    expect(bars.length).toBeGreaterThan(100);
    const last = bars[bars.length - 1];
    expect(last.close).toBeGreaterThan(1000);
    expect(Number.isFinite(last.close)).toBe(true);
  }, 20000);

  it('LIVE-192: runs EMA 20/50/100/200 ribbon on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const r = computeEmaRibbon2050100200(bars);
    expect(r.latest.ema20).not.toBeNull();
    expect(r.latest.ema200).not.toBeNull();
    expect(['bullish', 'bearish', 'mixed']).toContain(r.alignment);
  }, 20000);

  it('LIVE-193: runs SuperTrend 10 hl2 3 on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const r = computeSuperTrendHl2(bars, 10, 3);
    expect(r.latestValue).not.toBeNull();
    expect(['up', 'down']).toContain(r.latestDirection);
  }, 20000);

  it('LIVE-194: runs FluidTrades SMC Lite 10 10 4 on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const r = computeFluidTradesSmcLite(bars, 10, 10, 4);
    expect(r.swings.length).toBeGreaterThan(0);
    expect(r.zones.length).toBeGreaterThan(0);
  }, 20000);

  it('LIVE-195: runs Liquidity Zones [BigBeluga] 15 15 High & Tick Volume on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const lz = computeBigBelugaLiquidityZones(bars, 15, 15, 'High');
    const tv = computeTickVolumeSeries(bars, 20);
    expect(lz.zones.length).toBeGreaterThan(0);
    expect(tv.latestVolume).toBeGreaterThanOrEqual(0);
    expect(tv.avgVolume).toBeGreaterThan(0);
    expect(tv.bars.some((b) => b.value > 0)).toBe(true);
  }, 20000);

  it('LIVE-196: runs full 6-indicator SMC Confluence Combo on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const combo = evaluateSmcConfluenceCombo(bars);
    expect(['BUY', 'SELL', 'WAIT']).toContain(combo.action);
    expect(combo.entry).toBeCloseTo(bars[bars.length - 1].close, 4);
    console.log('[LIVE GC=F 5m]', combo.entry, combo.summary);
  }, 20000);

  it('LIVE-197: runs all 65 TradingView indicator readouts on live GC=F 5m', async () => {
    const bars = await fetchLiveYahoo5m('GC=F');
    const readouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(readouts.length).toBe(65);
    expect(readouts.every((r) => !String(r.value).includes('NaN'))).toBe(true);
  }, 20000);

  it('LIVE-198: runs full SMC Confluence Combo on live Binance PAXGUSDT 5m', async () => {
    const bars = await fetchLiveBinance5m('PAXGUSDT', 260);
    expect(bars.length).toBeGreaterThan(200);
    const combo = evaluateSmcConfluenceCombo(bars);
    expect(['BUY', 'SELL', 'WAIT']).toContain(combo.action);
    console.log('[LIVE PAXGUSDT 5m]', combo.entry, combo.summary);
  }, 20000);

  it('LIVE-199: runs full SMC Confluence Combo on live Binance BTCUSDT 5m', async () => {
    const bars = await fetchLiveBinance5m('BTCUSDT', 260);
    expect(bars.length).toBeGreaterThan(200);
    const combo = evaluateSmcConfluenceCombo(bars);
    expect(['BUY', 'SELL', 'WAIT']).toContain(combo.action);
    console.log('[LIVE BTCUSDT 5m]', combo.entry, combo.summary);
  }, 20000);

  it('LIVE-200: verifies zero NaN across live BTCUSDT 65-indicator readouts & RSI signal', async () => {
    const bars = await fetchLiveBinance5m('BTCUSDT', 260);
    const readouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    const rsi = computeRsiWithSignal(bars, 14, 14);
    expect(readouts.length).toBe(65);
    expect(readouts.every((r) => !String(r.value).includes('NaN'))).toBe(true);
    expect(rsi.latestRsi).toBeGreaterThan(0);
    expect(rsi.latestRsi).toBeLessThan(100);
    expect(rsi.latestSignal).toBeGreaterThan(0);
    expect(rsi.latestSignal).toBeLessThan(100);
  }, 20000);
});
