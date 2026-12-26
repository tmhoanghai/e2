// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import {
  TradingViewChart,
  computeClientEmaSeries,
  computeClientRsiSeries,
  computeClientMacdSeries,
  computeClientBollingerSeries,
  computeClientAtrSeries,
  computeClientIndicatorSeries,
  buildTechnicalIndicatorSnapshot,
} from '../src/components/TradingViewChart';
import {
  computeEma,
  computeRsi,
  computeMacd,
  computeBollingerBands,
  computeAtr,
  analyzeOhlcvCandles,
} from '../api/_tradingTools';
import { Language } from '../src/types';

function makeCandles(closes: number[], spread = 1.5) {
  return closes.map((c, i) => {
    const prev = i > 0 ? closes[i - 1] : c;
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return {
      date: d,
      open: Number(prev.toFixed(4)),
      high: Number((Math.max(prev, c) + spread).toFixed(4)),
      low: Number((Math.min(prev, c) - spread).toFixed(4)),
      close: Number(c.toFixed(4)),
      volume: 1000 + i * 25,
    };
  });
}

function makeWaveCloses(count: number, base = 100, step = 0.35, amp = 3.2): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(Number((base + i * step + Math.sin(i * 0.45) * amp).toFixed(4)));
  }
  return out;
}

function mockQuoteFetch(payload: Record<string, unknown>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    return new Response(JSON.stringify(payload), { status: 200 });
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('TradingView Technical Indicators Integration (30 Verification Tests)', () => {
  it('1. computeClientEmaSeries matches backend computeEma on 60 bars', () => {
    const closes = makeWaveCloses(60, 120, 0.5, 4);
    const clientEma9 = computeClientEmaSeries(closes, 9);
    const backendEma9 = computeEma(closes, 9);
    expect(clientEma9.slice(0, 8).every((v) => v === null)).toBe(true);
    expect(clientEma9[8]).toBeCloseTo(backendEma9[0], 6);
    expect(clientEma9[59]).toBeCloseTo(backendEma9[backendEma9.length - 1], 6);
  });

  it('2. computeClientRsiSeries matches backend computeRsi on 60 volatile bars', () => {
    const closes = makeWaveCloses(60, 200, 0.25, 5);
    const clientRsi = computeClientRsiSeries(closes, 14);
    const backendRsi = computeRsi(closes, 14);
    expect(clientRsi.slice(0, 14).every((v) => v === null)).toBe(true);
    expect(clientRsi[59]).not.toBeNull();
    expect(backendEmaClose(clientRsi[59]!, backendRsi!)).toBeLessThan(0.05);
  });

  it('3. computeClientRsiSeries handles uptrend=100, downtrend=0, flat=50 boundaries', () => {
    const up = Array.from({ length: 25 }, (_, i) => 100 + i * 2);
    const down = Array.from({ length: 25 }, (_, i) => 200 - i * 2);
    const flat = Array.from({ length: 25 }, () => 150);
    expect(computeClientRsiSeries(up, 14)[24]).toBe(100);
    expect(computeClientRsiSeries(down, 14)[24]).toBe(0);
    expect(computeClientRsiSeries(flat, 14)[24]).toBe(50);
  });

  it('4. computeClientMacdSeries matches backend computeMacd on 70 bars', () => {
    const closes = makeWaveCloses(70, 90, 0.6, 3.5);
    const clientMacd = computeClientMacdSeries(closes, 12, 26, 9);
    const backendMacd = computeMacd(closes, 12, 26, 9);
    expect(clientMacd[20].macd).toBeNull();
    expect(clientMacd[25].macd).not.toBeNull();
    expect(clientMacd[25].signal).toBeNull();
    const last = clientMacd[69];
    expect(last.macd).toBeCloseTo(backendMacd!.macd, 4);
    expect(last.signal).toBeCloseTo(backendMacd!.signal, 4);
    expect(last.histogram).toBeCloseTo(backendMacd!.histogram, 4);
  });

  it('5. computeClientBollingerSeries and computeClientAtrSeries match backend formulas', () => {
    const closes = makeWaveCloses(50, 150, 0.4, 2.5);
    const bars = makeCandles(closes, 2);
    const bbClient = computeClientBollingerSeries(closes, 20, 2);
    const bbBack = computeBollingerBands(closes, 20, 2);
    const atrClient = computeClientAtrSeries(bars, 14);
    const atrBack = computeAtr(bars, 14);

    expect(bbClient[18].upper).toBeNull();
    expect(bbClient[49].upper).toBeCloseTo(bbBack!.upper, 4);
    expect(bbClient[49].middle).toBeCloseTo(bbBack!.middle, 4);
    expect(bbClient[49].lower).toBeCloseTo(bbBack!.lower, 4);
    expect(bbClient[49].percentB).not.toBeNull();
    expect(atrClient[49]).toBeCloseTo(atrBack!, 4);
  });

  it('6. indicator helpers handle empty and short candle arrays without NaN or throwing', () => {
    for (const len of [0, 1, 5, 13, 14, 33]) {
      const bars = makeCandles(makeWaveCloses(len, 100, 1, 0.5));
      const series = computeClientIndicatorSeries(bars);
      expect(series.rsi14).toHaveLength(len);
      expect(series.macd).toHaveLength(len);
      expect(series.bollinger).toHaveLength(len);
      for (const r of series.rsi14) {
        if (r !== null) expect(Number.isFinite(r)).toBe(true);
      }
      for (const m of series.macd) {
        if (m.macd !== null) expect(Number.isFinite(m.macd)).toBe(true);
        if (m.signal !== null) expect(Number.isFinite(m.signal)).toBe(true);
        if (m.histogram !== null) expect(Number.isFinite(m.histogram)).toBe(true);
      }
    }
  });

  it('7. buildTechnicalIndicatorSnapshot falls back to backend quote.indicators for single-bar quotes', () => {
    const singleBar = makeCandles([2650]);
    const snap = buildTechnicalIndicatorSnapshot(singleBar, {
      latestClose: 2650,
      rsi14: 61.4,
      macd: { macd: 12.4, signal: 9.8, histogram: 2.6 },
      bollinger: { upper: 2690, middle: 2640, lower: 2590 },
      ema9: 2642,
      ema21: 2628,
      ema50: 2598,
      atr14: 24.5,
      pivots: { pivot: 2648, r1: 2672, r2: 2694, s1: 2626, s2: 2602 },
      trend: 'bullish',
    });
    expect(snap.hasAny).toBe(true);
    expect(snap.rsi14).toBe(61.4);
    expect(snap.macd?.histogram).toBe(2.6);
    expect(snap.bollinger?.percentB).toBeCloseTo(0.6, 2);
    expect(snap.pivots?.r1).toBe(2672);
  });

  it('8. buildTechnicalIndicatorSnapshot classifies RSI overbought, oversold, and neutral zones', () => {
    const upSnap = buildTechnicalIndicatorSnapshot(makeCandles(Array.from({ length: 24 }, (_, i) => 100 + i * 2)));
    const downSnap = buildTechnicalIndicatorSnapshot(makeCandles(Array.from({ length: 24 }, (_, i) => 200 - i * 2)));
    const flatSnap = buildTechnicalIndicatorSnapshot(makeCandles(Array.from({ length: 24 }, () => 100)));
    expect(upSnap.rsiZone).toBe('overbought');
    expect(downSnap.rsiZone).toBe('oversold');
    expect(flatSnap.rsiZone).toBe('neutral');
  });

  it('9. buildTechnicalIndicatorSnapshot classifies MACD bullish, bearish, and neutral crossovers', () => {
    const up = buildTechnicalIndicatorSnapshot(
      makeCandles(Array.from({ length: 45 }, (_, i) => 100 + i * 0.4 + i * i * 0.04))
    );
    const down = buildTechnicalIndicatorSnapshot(
      makeCandles(Array.from({ length: 45 }, (_, i) => 400 - i * 0.4 - i * i * 0.04))
    );
    const flat = buildTechnicalIndicatorSnapshot(makeCandles(Array.from({ length: 45 }, () => 100)));
    expect(up.macdCross).toBe('bullish');
    expect(down.macdCross).toBe('bearish');
    expect(flat.macdCross).toBe('neutral');
  });

  it('10. buildTechnicalIndicatorSnapshot supports indexOverride for historical candle inspection', () => {
    const bars = makeCandles(makeWaveCloses(60, 100, 0.4, 3));
    const series = computeClientIndicatorSeries(bars);
    const snapMid = buildTechnicalIndicatorSnapshot(bars, undefined, series, 40);
    const snapEnd = buildTechnicalIndicatorSnapshot(bars, undefined, series, 59);
    expect(snapMid.rsi14).toBe(series.rsi14[40]);
    expect(snapMid.macd?.macd).toBe(series.macd[40].macd);
    expect(snapEnd.rsi14).toBe(series.rsi14[59]);
  });

  it('11. backend analyzeOhlcvCandles produces full RSI, MACD, BB, EMA, ATR, Pivots summary', () => {
    const bars = makeCandles(makeWaveCloses(65, 100, 0.5, 2.5));
    const ind = analyzeOhlcvCandles(bars);
    expect(ind.rsi14).not.toBeNull();
    expect(ind.macd).not.toBeNull();
    expect(ind.bollinger).not.toBeNull();
    expect(ind.ema9).not.toBeNull();
    expect(ind.ema21).not.toBeNull();
    expect(ind.ema50).not.toBeNull();
    expect(ind.atr14).not.toBeNull();
    expect(ind.pivots).not.toBeNull();
  });

  it('12. backend analyzeOhlcvCandles identifies bullish and bearish EMA alignment trends', () => {
    const bull = analyzeOhlcvCandles(makeCandles(Array.from({ length: 40 }, (_, i) => 100 + i * 2)));
    const bear = analyzeOhlcvCandles(makeCandles(Array.from({ length: 40 }, (_, i) => 200 - i * 2)));
    expect(bull.trend).toBe('bullish');
    expect(bear.trend).toBe('bearish');
  });

  it('13. backend analyzeOhlcvCandles handles single-candle input cleanly', () => {
    const ind = analyzeOhlcvCandles(makeCandles([123.45]));
    expect(ind.latestClose).toBe(123.45);
    expect(ind.rsi14).toBeNull();
    expect(ind.macd).toBeNull();
    expect(ind.bollinger).toBeNull();
    expect(ind.pivots).not.toBeNull();
  });

  it('14. backend computeMacd, computeBollingerBands, computeAtr return null on insufficient bars', () => {
    expect(computeMacd([1, 2, 3])).toBeNull();
    expect(computeBollingerBands([1, 2, 3], 20, 2)).toBeNull();
    expect(computeAtr(makeCandles([1, 2, 3]), 14)).toBeNull();
  });

  it('15. TradingViewChart renders minimalist technical snapshot with RSI, MACD, BB, EMA, ATR, Pivot', async () => {
    const bars = makeCandles(makeWaveCloses(60, 100, 0.4, 3));
    const backendInd = analyzeOhlcvCandles(bars);
    mockQuoteFetch({
      ok: true,
      symbol: 'AAPL',
      display: 'Apple Inc.',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: bars[bars.length - 1].close,
      changePercent24h: 1.2,
      high24h: bars[bars.length - 1].high,
      low24h: bars[bars.length - 1].low,
      candles: bars,
      indicators: backendInd,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig='{"symbol":"NASDAQ:AAPL","interval":"D"}' theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toHaveTextContent('RSI(14):');
    expect(snapEl).toHaveTextContent('MACD:');
    expect(snapEl).toHaveTextContent('BB(20,2):');
    expect(snapEl).toHaveTextContent('EMA 9/21/50:');
    expect(snapEl).toHaveTextContent('ATR(14):');
    expect(snapEl).toHaveTextContent('Pivot:');
  });

  it('16. Technical snapshot renders even when quantAnalysis.tier6_multiModelMeta is absent', async () => {
    const bars = makeCandles(makeWaveCloses(50, 2500, 1.2, 6));
    mockQuoteFetch({
      ok: true,
      symbol: 'XAUUSD',
      display: 'Gold Spot',
      market: 'commodity',
      currency: 'USD',
      interval: '1d',
      price: bars[49].close,
      changePercent24h: 0.4,
      high24h: 2580,
      low24h: 2495,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig='{"symbol":"OANDA:XAUUSD","interval":"D"}' theme="dark" language={Language.VIETNAMESE} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toBeInTheDocument();
    expect(snapEl).toHaveTextContent('RSI(14):');
  });

  it('17. Technical snapshot shows Overbought label on strong uptrend candles', async () => {
    const bars = makeCandles(Array.from({ length: 45 }, (_, i) => 100 + i * 2));
    mockQuoteFetch({
      ok: true,
      symbol: 'NVDA',
      display: 'NVIDIA',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: 188,
      changePercent24h: 3.1,
      high24h: 190,
      low24h: 184,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="NVDA" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toHaveTextContent('100.0');
    expect(snapEl).toHaveTextContent('(Overbought)');
  });

  it('18. Technical snapshot shows Oversold label on strong downtrend candles', async () => {
    const bars = makeCandles(Array.from({ length: 45 }, (_, i) => 200 - i * 2));
    mockQuoteFetch({
      ok: true,
      symbol: 'TSLA',
      display: 'Tesla',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: 112,
      changePercent24h: -2.8,
      high24h: 116,
      low24h: 110,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="TSLA" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toHaveTextContent('0.0');
    expect(snapEl).toHaveTextContent('(Oversold)');
  });

  it('19. Technical snapshot shows Bullish or Bearish MACD state accurately', async () => {
    const bars = makeCandles(Array.from({ length: 50 }, (_, i) => 100 + i * 0.4 + i * i * 0.04));
    mockQuoteFetch({
      ok: true,
      symbol: 'MSFT',
      display: 'Microsoft',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: 178,
      changePercent24h: 1.4,
      high24h: 180,
      low24h: 175,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="MSFT" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toHaveTextContent('Bullish');
  });

  it('20. Technical snapshot formats %B percentage inside BB(20,2)', async () => {
    const bars = makeCandles(makeWaveCloses(40, 100, 0.3, 2));
    mockQuoteFetch({
      ok: true,
      symbol: 'QQQ',
      display: 'QQQ ETF',
      market: 'etf',
      currency: 'USD',
      interval: '1d',
      price: bars[39].close,
      changePercent24h: 0.2,
      high24h: 115,
      low24h: 108,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="QQQ" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl.textContent).toMatch(/%B\s+-?\d+%/);
  });

  it('21. Renders preset backend indicators for 1-candle TradingView Scanner quote fallback', async () => {
    const singleBar = makeCandles([91500]);
    mockQuoteFetch({
      ok: true,
      symbol: 'BTCUSDT',
      display: 'Bitcoin',
      market: 'crypto',
      currency: 'USDT',
      interval: '1d',
      price: 91500,
      changePercent24h: 1.1,
      high24h: 92100,
      low24h: 90800,
      candles: singleBar,
      indicators: {
        latestClose: 91500,
        rsi14: 58.7,
        macd: { macd: 310.5, signal: 245.2, histogram: 65.3 },
        bollinger: { upper: 94000, middle: 91000, lower: 88000 },
        ema9: 91200,
        ema21: 90400,
        ema50: 88900,
        atr14: 1120,
        trend: 'bullish',
      },
      source: 'TradingView Scanner',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="BTCUSDT" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl).toHaveTextContent('58.7');
    expect(snapEl).toHaveTextContent('Bullish');
    expect(snapEl).toHaveTextContent('BB(20,2):');
  });

  it('22. Omits technical snapshot strip gracefully when quote has empty candles and no indicators', async () => {
    mockQuoteFetch({
      ok: true,
      symbol: 'SPY',
      display: 'S&P 500',
      market: 'etf',
      currency: 'USD',
      interval: '1d',
      price: 580,
      changePercent24h: 0.1,
      high24h: 581,
      low24h: 578,
      candles: [],
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="SPY" theme="dark" language={Language.ENGLISH} />);
    await waitFor(() => {
      expect(screen.getByText('S&P 500')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('tv-technical-snapshot')).not.toBeInTheDocument();
  });

  it('23. Renders RSI(14) and MACD(12,26,9) SVG sub-panes by default with >= 45 candles', async () => {
    const bars = makeCandles(makeWaveCloses(55, 100, 0.4, 3));
    mockQuoteFetch({
      ok: true,
      symbol: 'ETHUSDT',
      display: 'Ethereum',
      market: 'crypto',
      currency: 'USDT',
      interval: '1d',
      price: bars[54].close,
      changePercent24h: 1.8,
      high24h: 130,
      low24h: 120,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="ETHUSDT" theme="dark" language={Language.ENGLISH} />);
    expect(await screen.findByTestId('svg-rsi-pane')).toBeInTheDocument();
    expect(screen.getByTestId('svg-macd-pane')).toBeInTheDocument();
  });

  it('24. RSI·MACD toggle button cleanly hides and restores oscillator sub-panes', async () => {
    const bars = makeCandles(makeWaveCloses(55, 100, 0.4, 3));
    mockQuoteFetch({
      ok: true,
      symbol: 'SOLUSDT',
      display: 'Solana',
      market: 'crypto',
      currency: 'USDT',
      interval: '1d',
      price: bars[54].close,
      changePercent24h: 2.0,
      high24h: 130,
      low24h: 120,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="SOLUSDT" theme="dark" language={Language.ENGLISH} />);
    expect(await screen.findByTestId('svg-rsi-pane')).toBeInTheDocument();

    const oscBtn = screen.getByRole('button', { name: 'RSI·MACD' });
    fireEvent.click(oscBtn);
    expect(screen.queryByTestId('svg-rsi-pane')).not.toBeInTheDocument();
    expect(screen.queryByTestId('svg-macd-pane')).not.toBeInTheDocument();

    fireEvent.click(oscBtn);
    expect(screen.getByTestId('svg-rsi-pane')).toBeInTheDocument();
    expect(screen.getByTestId('svg-macd-pane')).toBeInTheDocument();
  });

  it('25. BB(20) toggle renders Bollinger Bands polygon and paths inside SVG', async () => {
    const bars = makeCandles(makeWaveCloses(45, 100, 0.3, 2.5));
    mockQuoteFetch({
      ok: true,
      symbol: 'VNM',
      display: 'Vinamilk',
      market: 'vn_stock',
      currency: 'VND',
      interval: '1d',
      price: 65000,
      changePercent24h: 0.5,
      high24h: 66000,
      low24h: 64000,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    const { container } = render(<TradingViewChart rawConfig="VNM" theme="light" language={Language.VIETNAMESE} />);
    const bbBtn = await screen.findByRole('button', { name: 'BB(20)' });
    await waitFor(() => {
      expect(container.querySelector('polygon')).not.toBeNull();
    });

    fireEvent.click(bbBtn);
    await waitFor(() => {
      expect(container.querySelector('polygon')).toBeNull();
    });

    fireEvent.click(bbBtn);
    await waitFor(() => {
      expect(container.querySelector('polygon')).not.toBeNull();
    });
  });

  it('26. EMA 9/21 button toggles EMA overlay paths cleanly', async () => {
    const bars = makeCandles(makeWaveCloses(45, 100, 0.3, 2));
    mockQuoteFetch({
      ok: true,
      symbol: 'FPT',
      display: 'FPT Corp',
      market: 'vn_stock',
      currency: 'VND',
      interval: '1d',
      price: 142000,
      changePercent24h: 0.9,
      high24h: 143000,
      low24h: 140000,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    const { container } = render(<TradingViewChart rawConfig="FPT" theme="dark" language={Language.VIETNAMESE} />);
    const emaBtn = await screen.findByRole('button', { name: 'EMA 9/21' });
    const countWithEma = container.querySelectorAll('svg path').length;
    fireEvent.click(emaBtn);
    const countWithoutEma = container.querySelectorAll('svg path').length;
    expect(countWithoutEma).toBeLessThan(countWithEma);
  });

  it('27. Hovering a candle updates OHLCV inline RSI and MACD readout values', async () => {
    const bars = makeCandles(makeWaveCloses(50, 100, 0.4, 3));
    const series = computeClientIndicatorSeries(bars);
    mockQuoteFetch({
      ok: true,
      symbol: 'AMD',
      display: 'AMD',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: bars[49].close,
      changePercent24h: 1.0,
      high24h: 130,
      low24h: 120,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    const { container } = render(<TradingViewChart rawConfig="AMD" theme="dark" language={Language.ENGLISH} />);
    await screen.findByTestId('svg-rsi-pane');
    const candleGroups = container.querySelectorAll('svg g.cursor-pointer');
    expect(candleGroups.length).toBeGreaterThan(25);

    const targetIdx = 20;
    fireEvent.mouseEnter(candleGroups[targetIdx]);
    const expectedRsi = series.rsi14[targetIdx]!.toFixed(1);
    await waitFor(() => {
      expect(container.textContent).toContain(`RSI:${expectedRsi}`);
    });
  });

  it('28. SVG markup contains zero NaN or undefined coordinates across short, medium, and flat datasets', async () => {
    for (const closes of [
      [100, 101, 102, 101.5, 103],
      Array.from({ length: 45 }, () => 250),
      makeWaveCloses(60, 100, 0.2, 4),
    ]) {
      const bars = makeCandles(closes, 0);
      mockQuoteFetch({
        ok: true,
        symbol: 'TEST',
        display: 'Test Asset',
        market: 'us_stock',
        currency: 'USD',
        interval: '1d',
        price: bars[bars.length - 1].close,
        changePercent24h: 0,
        high24h: bars[bars.length - 1].high,
        low24h: bars[bars.length - 1].low,
        candles: bars,
        source: 'TradingView',
        fetchedAt: new Date().toISOString(),
      });

      const { container } = render(<TradingViewChart rawConfig="TEST" theme="dark" language={Language.ENGLISH} />);
      await waitFor(() => {
        expect(container.querySelector('svg')).not.toBeNull();
      });
      const svgHtml = container.querySelector('svg')!.outerHTML;
      expect(svgHtml).not.toContain('NaN');
      expect(svgHtml).not.toContain('undefined');
      cleanup();
      vi.restoreAllMocks();
    }
  });

  it('29. Zoom and pan controls slice candle window without breaking oscillator SVG panes', async () => {
    const bars = makeCandles(makeWaveCloses(80, 100, 0.3, 3));
    mockQuoteFetch({
      ok: true,
      symbol: 'GOOGL',
      display: 'Alphabet',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: bars[79].close,
      changePercent24h: 0.7,
      high24h: 130,
      low24h: 118,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    const { container } = render(<TradingViewChart rawConfig="GOOGL" theme="dark" language={Language.ENGLISH} />);
    expect(await screen.findByText('68/80')).toBeInTheDocument();
    const zoomInBtn = screen.getByTitle(/zoom in/i);
    fireEvent.click(zoomInBtn);
    expect(container.querySelector('svg')!.outerHTML).not.toContain('NaN');
    expect(screen.getByTestId('svg-rsi-pane')).toBeInTheDocument();
    expect(screen.getByTestId('svg-macd-pane')).toBeInTheDocument();
  });

  it('30. Technical snapshot enforces minimalist UI and scrollbar/@ menu use calm non-AI-gradient tones', async () => {
    const bars = makeCandles(makeWaveCloses(50, 100, 0.4, 2));
    mockQuoteFetch({
      ok: true,
      symbol: 'AAPL',
      display: 'Apple Inc.',
      market: 'us_stock',
      currency: 'USD',
      interval: '1d',
      price: bars[49].close,
      changePercent24h: 0.8,
      high24h: 125,
      low24h: 118,
      candles: bars,
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
    });

    render(<TradingViewChart rawConfig="AAPL" theme="dark" language={Language.ENGLISH} />);
    const snapEl = await screen.findByTestId('tv-technical-snapshot');
    expect(snapEl.querySelectorAll('.rounded-full').length).toBe(0);
    expect(snapEl.textContent).not.toMatch(/AI Confidence|Neural Score|Quantum AI/i);

    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toContain('--scrollbar-thumb:');
    expect(css).toContain('background: var(--scrollbar-thumb)');
    expect(css).not.toContain('linear-gradient(to bottom, #3b82f6, #8b5cf6)');

    const chatInputSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ChatInput.tsx'), 'utf8');
    expect(chatInputSrc).not.toContain('bg-blue-50 text-blue-700');
  });
});

function backendEmaClose(a: number, b: number) {
  return Math.abs(a - b);
}
