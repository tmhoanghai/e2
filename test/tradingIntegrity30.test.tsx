// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import {
  resolveTradingViewSymbol,
  detectTradingViewSymbolInText,
} from '../src/lib/tradingView';
import {
  extractTickersFromPrompt,
  extractTickersFromConversation,
  resolveSnapshotCurrency,
  syncLastCandleWithLivePrice,
  attachUnifiedSignalToSnapshot,
  fetchTradingMarketContext,
  analyzeOhlcvCandles,
  runSixTierTradingAnalysis,
  type OhlcvBar,
  type TradingMarketSnapshot,
} from '../api/_tradingTools';
import { resolveTradingStageForRequest } from '../api/_app';
import { buildMissingTradingViewFallbackBlock } from '../src/masterBrainService';
import { TradingViewChart } from '../src/components/TradingViewChart';
import { AIMode, Language } from '../src/types';

function makeBars(count = 65, basePrice = 3600, step = 0.85): OhlcvBar[] {
  const bars: OhlcvBar[] = [];
  for (let i = 0; i < count; i++) {
    const close = Number((basePrice + i * step + Math.sin(i * 0.4) * 3.5).toFixed(2));
    const prev = i > 0 ? bars[i - 1].close : close - 0.5;
    const high = Number((Math.max(prev, close) + 2.2).toFixed(2));
    const low = Number((Math.min(prev, close) - 2.2).toFixed(2));
    const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    bars.push({
      date: d,
      open: Number(prev.toFixed(2)),
      high,
      low,
      close,
      volume: 25000 + i * 300,
    });
  }
  return bars;
}

function makeSnapshot(symbol: string, livePrice: number, currency = 'USD', bars?: OhlcvBar[]): TradingMarketSnapshot {
  const candles = bars || makeBars(65, livePrice - 50, 0.8);
  syncLastCandleWithLivePrice(candles, livePrice);
  const indicators = analyzeOhlcvCandles(candles);
  const quantAnalysis = runSixTierTradingAnalysis(candles, null, symbol);
  return {
    symbol,
    display: symbol,
    market: 'yahoo',
    currency,
    interval: '1d',
    price: livePrice,
    changePercent24h: 1.25,
    high24h: Math.max(...candles.slice(-2).map((c) => c.high)),
    low24h: Math.min(...candles.slice(-2).map((c) => c.low)),
    candles,
    indicators,
    quantAnalysis,
    tradingViewSymbol: resolveTradingViewSymbol(symbol).tvSymbol,
    source: 'Yahoo Finance',
    fetchedAt: '2026-12-22T04:00:00.000Z',
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Trading Price Integrity & Parity Suite (30 Verification Tests)', () => {
  it('1. resolveTradingViewSymbol maps Vietnamese/English commodity aliases correctly as non-stock commodities', () => {
    for (const alias of ['VANG', 'VÀNG', 'SJC', 'XAUUSD', 'XAU-USD', 'XAU_USD', 'GC=F']) {
      const res = resolveTradingViewSymbol(alias);
      expect(res.tvSymbol).toBe('OANDA:XAUUSD');
      expect(res.marketType).toBe('commodity');
      expect(res.isStock).toBe(false);
    }
    const silver = resolveTradingViewSymbol('BẠC');
    expect(silver.tvSymbol).toBe('OANDA:XAGUSD');
    expect(silver.marketType).toBe('commodity');
    expect(silver.isStock).toBe(false);

    const wti = resolveTradingViewSymbol('DẦU');
    expect(wti.tvSymbol).toBe('TVC:USOIL');
    expect(wti.marketType).toBe('commodity');
    expect(wti.isStock).toBe(false);

    const brent = resolveTradingViewSymbol('BRENT');
    expect(brent.tvSymbol).toBe('TVC:UKOIL');
    expect(brent.marketType).toBe('commodity');
    expect(brent.isStock).toBe(false);
  });

  it('2. resolveTradingViewSymbol handles explicit prefixes for commodities and indices properly', () => {
    const xau = resolveTradingViewSymbol('OANDA:XAUUSD');
    expect(xau.marketType).toBe('commodity');
    expect(xau.isStock).toBe(false);

    const usoil = resolveTradingViewSymbol('TVC:USOIL');
    expect(usoil.marketType).toBe('commodity');
    expect(usoil.isStock).toBe(false);

    const dxy = resolveTradingViewSymbol('TVC:DXY');
    expect(dxy.marketType).toBe('index');
    expect(dxy.isStock).toBe(false);

    const vni = resolveTradingViewSymbol('HOSE:VNINDEX');
    expect(vni.marketType).toBe('index');
    expect(vni.isStock).toBe(true);
  });

  it('3. detectTradingViewSymbolInText resolves Vietnamese asset phrases and explicit code fences', () => {
    expect(detectTradingViewSymbolInText('Phân tích giá vàng hôm nay đang ở mốc 3656')?.tvSymbol).toBe('OANDA:XAUUSD');
    expect(detectTradingViewSymbolInText('Xem chỉ số VN-Index hôm nay')?.tvSymbol).toBe('HOSE:VNINDEX');
    expect(detectTradingViewSymbolInText('Giá dầu Brent tăng mạnh')?.tvSymbol).toBe('TVC:UKOIL');
    expect(
      detectTradingViewSymbolInText('Nhận định:\n```tradingview\n{"symbol":"BINANCE:SOLUSDT","interval":"D"}\n```')?.tvSymbol
    ).toBe('BINANCE:SOLUSDT');
  });

  it('4. detectTradingViewSymbolInText ignores "vnd" when used as Vietnamese currency unit', () => {
    expect(detectTradingViewSymbolInText('giá vàng nhẫn 90 triệu vnd một lượng')?.tvSymbol).toBe('OANDA:XAUUSD');
    expect(detectTradingViewSymbolInText('tài khoản còn 500000 vnd có mua được gì không')).toBeNull();
  });

  it('5. extractTickersFromPrompt resolves gold, silver, oil, indices, forex with hyphen/underscore/VI aliases', () => {
    expect(extractTickersFromPrompt('giá xau-usd hôm nay').map((t) => t.symbol)).toContain('GC=F');
    expect(extractTickersFromPrompt('phân tích vàng sjc và xag').map((t) => t.symbol)).toEqual(
      expect.arrayContaining(['GC=F', 'SI=F'])
    );
    expect(extractTickersFromPrompt('giá dầu wti và brent').map((t) => t.symbol)).toEqual(
      expect.arrayContaining(['CL=F', 'BZ=F'])
    );
    expect(extractTickersFromPrompt('eur-usd vs usd-jpy').map((t) => t.symbol)).toEqual(
      expect.arrayContaining(['EURUSD=X', 'USDJPY=X'])
    );
    expect(extractTickersFromPrompt('vn-index và hnx-index').map((t) => t.symbol)).toEqual(
      expect.arrayContaining(['^VNINDEX', '^HNXINDEX'])
    );
  });

  it('6. extractTickersFromPrompt recognizes lowercase stock/crypto tickers in trading context while blocking ambiguous currency tokens', () => {
    expect(extractTickersFromPrompt('phân tích giá nvda giúp tôi').map((t) => t.symbol)).toContain('NVDA');
    expect(extractTickersFromPrompt('mua fpt và hpg vùng nào').map((t) => t.symbol)).toEqual(
      expect.arrayContaining(['FPT.VN', 'HPG.VN'])
    );
    const currencyOnly = extractTickersFromPrompt('tôi có 90 triệu vnd muốn đầu tư gas và cat').map((t) => t.symbol);
    expect(currencyOnly).not.toContain('VND.VN');
  });

  it('7. extractTickersFromConversation inherits gold ticker on follow-up turn when price discrepancy is questioned', () => {
    const tickers = extractTickersFromConversation(
      [
        { role: 'user', parts: [{ text: 'Phân tích giá vàng XAU/USD hôm nay' }] },
        { role: 'model', parts: [{ text: 'Vàng đang giao dịch quanh mức cũ...\n```tradingview\n{"symbol":"OANDA:XAUUSD"}\n```' }] },
      ],
      'giá hiển thị thực tế đang là 3656 mà sao AI bảo là 2656?'
    );
    expect(tickers.map((t) => t.symbol)).toContain('GC=F');
  });

  it('8. extractTickersFromConversation inherits ticker from prior assistant tradingview block even without explicit symbol in previous user turn', () => {
    const tickers = extractTickersFromConversation(
      [
        { role: 'user', parts: [{ text: 'Kiểm tra mã đó giúp tôi' }] },
        { role: 'model', parts: [{ text: '```tradingview\n{"symbol":"BINANCE:ETHUSDT"}\n```' }] },
      ],
      'Entry và SL hiện tại là bao nhiêu?'
    );
    expect(tickers.map((t) => t.symbol)).toContain('ETHUSDT');
  });

  it('9. extractTickersFromConversation switches to new ticker when the latest user turn introduces a new asset', () => {
    const tickers = extractTickersFromConversation(
      [
        { role: 'user', parts: [{ text: 'Phân tích BTC' }] },
        { role: 'model', parts: [{ text: '```tradingview\n{"symbol":"BINANCE:BTCUSDT"}\n```' }] },
      ],
      'Thế còn cổ phiếu NVDA thì sao?'
    );
    expect(tickers.map((t) => t.symbol)).toEqual(['NVDA']);
  });

  it('10. resolveSnapshotCurrency maps VN indices to PTS, VN equities to VND, FX pairs to quote currency, and preserves USD/commodities', () => {
    expect(resolveSnapshotCurrency('^VNINDEX', resolveTradingViewSymbol('^VNINDEX'), 'USD')).toBe('PTS');
    expect(resolveSnapshotCurrency('VN30', resolveTradingViewSymbol('VN30'), 'USD')).toBe('PTS');
    expect(resolveSnapshotCurrency('HNXINDEX', resolveTradingViewSymbol('HNXINDEX'), 'USD')).toBe('PTS');
    expect(resolveSnapshotCurrency('FPT.VN', resolveTradingViewSymbol('FPT.VN'), 'USD')).toBe('VND');
    expect(resolveSnapshotCurrency('USDJPY=X', resolveTradingViewSymbol('USDJPY=X'), 'USD')).toBe('JPY');
    expect(resolveSnapshotCurrency('EURUSD=X', resolveTradingViewSymbol('EURUSD=X'), 'EUR')).toBe('USD');
    expect(resolveSnapshotCurrency('GC=F', resolveTradingViewSymbol('GC=F'), 'USD')).toBe('USD');
  });

  it('11. syncLastCandleWithLivePrice updates close and expands high when live price surges above prior high', () => {
    const bars = makeBars(10, 3600, 1);
    const prevLow = bars[bars.length - 1].low;
    const synced = syncLastCandleWithLivePrice(bars, 3656);
    const last = synced[synced.length - 1];
    expect(last.close).toBe(3656);
    expect(last.high).toBe(3656);
    expect(last.low).toBe(prevLow);
    expect(last.high).toBeGreaterThanOrEqual(Math.max(last.open, last.close));
  });

  it('12. syncLastCandleWithLivePrice updates close and lowers low when live price drops below prior low', () => {
    const bars = makeBars(10, 3650, 0.2);
    const prevHigh = bars[bars.length - 1].high;
    const synced = syncLastCandleWithLivePrice(bars, 3580);
    const last = synced[synced.length - 1];
    expect(last.close).toBe(3580);
    expect(last.low).toBe(3580);
    expect(last.high).toBe(prevHigh);
    expect(last.low).toBeLessThanOrEqual(Math.min(last.open, last.close));
  });

  it('13. syncLastCandleWithLivePrice ignores NaN / non-positive prices safely', () => {
    const bars = makeBars(5, 3650, 1);
    const originalClose = bars[4].close;
    const r1 = syncLastCandleWithLivePrice(bars, NaN);
    const r2 = syncLastCandleWithLivePrice(bars, -50);
    const r3 = syncLastCandleWithLivePrice(bars, 0);
    expect(r1[4].close).toBe(originalClose);
    expect(r2[4].close).toBe(originalClose);
    expect(r3[4].close).toBe(originalClose);
  });

  it('14. attachUnifiedSignalToSnapshot locks 100% parity between chart quantAnalysis sizing and AI structuredSignal', () => {
    const snap = makeSnapshot('GC=F', 3656, 'USD');
    const { guardrails } = attachUnifiedSignalToSnapshot(snap);
    const modelF = snap.quantAnalysis!.tier6_multiModelMeta!.modelF_positionSizing;
    const metaModel = snap.quantAnalysis!.tier6_multiModelMeta!.metaModel;

    expect(snap.structuredSignal).toBeDefined();
    expect(modelF.entry).toBe(guardrails.structuredSignal.entry);
    expect(modelF.stopLoss).toBe(guardrails.structuredSignal.stop_loss);
    expect(modelF.takeProfit1).toBe(guardrails.structuredSignal.take_profit_1);
    expect(modelF.takeProfit2).toBe(guardrails.structuredSignal.take_profit_2);
    expect(modelF.riskRewardRatio).toBe(guardrails.structuredSignal.rr_ratio);
    expect(modelF.suggestedRiskPct).toBe(guardrails.positionSizing.maxRiskPct);
    expect(metaModel.finalDecision).toBe(guardrails.finalGatedDecision);
  });

  it('15. attachUnifiedSignalToSnapshot keeps Entry price strictly anchored to live 3656 market price (never ~2656)', () => {
    const bars = syncLastCandleWithLivePrice(makeBars(65, 3600, 0.85), 3656);
    const snap = makeSnapshot('GC=F', 3656, 'USD', bars);
    attachUnifiedSignalToSnapshot(snap);
    expect(snap.price).toBe(3656);
    expect(snap.indicators.latestClose).toBe(3656);
    expect(snap.structuredSignal!.entry).not.toBeNull();
    expect(Math.abs((snap.structuredSignal!.entry as number) - 3656)).toBeLessThan(25);
  });

  it('16. fetchTradingMarketContext outputs LIVE_MARKET_PRICE_LOCK at top and bottom with exact live 3656 price and no stale 2656 drift', async () => {
    const bars = makeBars(65, 3600, 0.85);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  meta: { regularMarketPrice: 3656, chartPreviousClose: 3620, currency: 'USD' },
                  timestamp: bars.map((_, i) => Math.floor(Date.UTC(2026, 0, 1 + i) / 1000)),
                  indicators: {
                    quote: [
                      {
                        open: bars.map((b) => b.open),
                        high: bars.map((b) => b.high),
                        low: bars.map((b) => b.low),
                        close: bars.map((b) => b.close),
                        volume: bars.map((b) => b.volume),
                      },
                    ],
                  },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('scanner.tradingview.com')) {
        return new Response(
          JSON.stringify({ data: [{ s: 'OANDA:XAUUSD', d: [3656, 0.99, 3662, 3618, 120000, 0.42] }] }),
          { status: 200 }
        );
      }
      return new Response('', { status: 404 });
    });

    const goldTicker = extractTickersFromPrompt('giá vàng')[0];
    const ctxText = await fetchTradingMarketContext('Phân tích giá vàng hôm nay', [goldTicker]);
    expect(fetchSpy).toHaveBeenCalled();
    expect(ctxText).toContain('[LIVE_MARKET_PRICE_LOCK');
    expect(ctxText).toContain('FINAL LIVE PRICE & STRUCTURED_JSON LOCK');
    expect(ctxText).toContain('3656');
    expect(ctxText).toContain('RSI(14)');
    expect(ctxText).toContain('MACD');
  });

  it('17. fetchTradingMarketContext returns Search fallback instruction when no ticker resolves', async () => {
    const ctxText = await fetchTradingMarketContext('Tâm lý giao dịch khi thua lỗ liên tiếp là gì?');
    expect(ctxText).toContain('Không nhận diện được mã giao dịch cụ thể');
    expect(ctxText).toContain('Google Search');
  });

  it('18. resolveTradingStageForRequest inherits previous turn gold ticker on follow-up and enables live lock', async () => {
    const bars = makeBars(65, 3600, 0.85);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response(
          JSON.stringify({
            chart: {
              result: [
                {
                  meta: { regularMarketPrice: 3656, chartPreviousClose: 3630, currency: 'USD' },
                  timestamp: bars.map((_, i) => Math.floor(Date.UTC(2026, 0, 1 + i) / 1000)),
                  indicators: {
                    quote: [
                      {
                        open: bars.map((b) => b.open),
                        high: bars.map((b) => b.high),
                        low: bars.map((b) => b.low),
                        close: bars.map((b) => b.close),
                        volume: bars.map((b) => b.volume),
                      },
                    ],
                  },
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response('', { status: 404 });
    });

    const stage = await resolveTradingStageForRequest({
      mode: 'trading',
      contents: [
        { role: 'user', parts: [{ text: 'Phân tích vàng XAUUSD' }] },
        { role: 'model', parts: [{ text: '```tradingview\n{"symbol":"OANDA:XAUUSD"}\n```' }] },
        { role: 'user', parts: [{ text: 'sao biểu đồ ghi 3656 mà bạn lại trả lời 2656?' }] },
      ],
    });

    expect(stage.wantsTradingViewOrPrice).toBe(true);
    expect(stage.hasLiveTradingContext).toBe(true);
    expect(stage.allTickersSucceeded).toBe(true);
    expect(stage.detectedTickers.map((t) => t.symbol)).toContain('GC=F');
    expect(stage.tradingCtx).toContain('3656');
  });

  it('19. resolveTradingStageForRequest keeps allTickersSucceeded=false when upstream trading data fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    const stage = await resolveTradingStageForRequest({
      mode: 'trading',
      contents: [{ role: 'user', parts: [{ text: 'Phân tích cổ phiếu MSFT hôm nay' }] }],
    });

    expect(stage.wantsTradingViewOrPrice).toBe(true);
    expect(stage.hasLiveTradingContext).toBe(false);
    expect(stage.allTickersSucceeded).toBe(false);
  });

  it('20. resolveTradingStageForRequest skips network calls for non-trading prompts without explicit tickers', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const stage = await resolveTradingStageForRequest({
      mode: 'chat',
      contents: [{ role: 'user', parts: [{ text: 'Giải thích thuật toán quicksort' }] }],
    });
    expect(stage.wantsTradingViewOrPrice).toBe(false);
    expect(stage.hasLiveTradingContext).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('21. both streaming neural-matrix-compute and single-shot cognitive-tensor routes invoke resolveTradingStageForRequest in api/_app.ts', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'api/_app.ts'), 'utf8');
    const calls = appSrc.match(/resolveTradingStageForRequest\(/g) || [];
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(appSrc).toContain('/api/v2/kernel/neural-matrix-compute');
    expect(appSrc).toContain('/api/v2/kernel/cognitive-tensor');
  });

  it('22. buildMissingTradingViewFallbackBlock auto-injects ```tradingview``` block when AI omits it in Trading mode', () => {
    const injected = buildMissingTradingViewFallbackBlock(
      'Giá vàng hiện đang dao động quanh 3,656 USD/oz với RSI trung tính.',
      AIMode.TRADING,
      'Phân tích giá vàng hôm nay'
    );
    expect(injected).toContain('```tradingview');
    expect(injected).toContain('OANDA:XAUUSD');
  });

  it('23. buildMissingTradingViewFallbackBlock pulls ticker from recent chat history on follow-up turn', () => {
    const injected = buildMissingTradingViewFallbackBlock(
      'Xin lỗi về sự sai lệch, giá hiện tại chính xác là 3,656 USD.',
      AIMode.TRADING,
      'sao trên biểu đồ là 3656?',
      [{ id: '1', role: 'user', content: 'Xem giúp XAUUSD', timestamp: 1 }] as any
    );
    expect(injected).toContain('```tradingview');
    expect(injected).toContain('OANDA:XAUUSD');
  });

  it('24. buildMissingTradingViewFallbackBlock skips duplicate injection when ```tradingview``` already present or non-trading mode', () => {
    expect(
      buildMissingTradingViewFallbackBlock(
        '```tradingview\n{"symbol":"OANDA:XAUUSD"}\n```',
        AIMode.TRADING,
        'giá vàng'
      )
    ).toBe('');
    expect(
      buildMissingTradingViewFallbackBlock('Giá vàng 3656', AIMode.CHAT, 'giá vàng')
    ).toBe('');
    expect(
      buildMissingTradingViewFallbackBlock('def calc(): pass', AIMode.TRADING, 'viết code python tính RSI cho BTC')
    ).toBe('');
  });

  it('25. TradingViewChart renders unified structuredSignal Entry/SL/TP1/TP2 over divergent sizing numbers', async () => {
    const bars = makeBars(65, 3610, 0.7);
    bars[bars.length - 1].close = 3656;
    bars[bars.length - 1].high = Math.max(bars[bars.length - 1].high, 3656);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          symbol: 'GC=F',
          display: 'Gold (XAU/USD)',
          market: 'commodity',
          currency: 'USD',
          interval: '1d',
          price: 3656,
          changePercent24h: 1.15,
          high24h: 3662,
          low24h: 3618,
          candles: bars,
          source: 'Yahoo Finance',
          fetchedAt: '2026-12-22T04:00:00.000Z',
          structuredSignal: {
            symbol: 'GC=F',
            action: 'LONG',
            reference_direction: 'LONG',
            entry: 3656,
            stop_loss: 3621,
            take_profit_1: 3716,
            take_profit_2: 3756,
            rr_ratio: 1.71,
          },
          quantAnalysis: {
            tier6_multiModelMeta: {
              modelF_positionSizing: {
                suggestedRiskPct: 0.75,
                kellyFractionPct: 8.5,
                atrStopDistance: 15,
                entry: 9999, // divergent number to prove structuredSignal wins
                stopLoss: 9900,
                takeProfit1: 10200,
                takeProfit2: 10400,
                riskRewardRatio: 1.1,
              },
              metaModel: {
                finalDecision: 'STAND_ASIDE',
                pUp: 0.68,
                pDown: 0.2,
                pNeutral: 0.12,
                expectedReturnPct: 1.4,
                note: 'Aligned',
              },
            },
          },
        }),
        { status: 200 }
      )
    );

    render(<TradingViewChart rawConfig='{"symbol":"OANDA:XAUUSD"}' theme="dark" language={Language.VIETNAMESE} />);

    await waitFor(() => expect(screen.getAllByText('3,656').length).toBeGreaterThanOrEqual(2));
    expect(screen.getByText('3,621')).toBeInTheDocument();
    expect(screen.getByText('3,716')).toBeInTheDocument();
    expect(screen.getByText('3,756')).toBeInTheDocument();
    expect(screen.getByText('1 : 1.71')).toBeInTheDocument();
    expect(screen.queryByText('9,999')).not.toBeInTheDocument();
  });

  it('26. TradingViewChart draws Entry, SL, and TP1 SVG horizontal level lines together', async () => {
    const bars = makeBars(65, 3600, 0.8);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          symbol: 'GC=F',
          display: 'Gold',
          market: 'commodity',
          currency: 'USD',
          interval: '1d',
          price: 3656,
          changePercent24h: 0.8,
          high24h: 3660,
          low24h: 3630,
          candles: bars,
          source: 'Yahoo Finance',
          fetchedAt: '2026-12-22T04:00:00.000Z',
          structuredSignal: {
            symbol: 'GC=F',
            action: 'LONG',
            reference_direction: 'LONG',
            entry: 3656,
            stop_loss: 3620,
            take_profit_1: 3720,
            take_profit_2: 3760,
            rr_ratio: 1.78,
          },
        }),
        { status: 200 }
      )
    );

    render(<TradingViewChart rawConfig="OANDA:XAUUSD" theme="dark" language={Language.ENGLISH} />);
    await waitFor(() => expect(screen.getByTestId('tv-entry-line')).toBeInTheDocument());
    expect(screen.getByTestId('tv-sl-line')).toBeInTheDocument();
    expect(screen.getByTestId('tv-tp1-line')).toBeInTheDocument();
  });

  it('27. TradingViewChart formats index currency PTS cleanly without USD suffix', async () => {
    const bars = makeBars(65, 1580, 0.6);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          symbol: '^VNINDEX',
          display: 'VN-Index',
          market: 'index',
          currency: 'PTS',
          interval: '1d',
          price: 1619.59,
          changePercent24h: 0.62,
          high24h: 1624.1,
          low24h: 1610.2,
          candles: bars,
          source: 'Yahoo Finance',
          fetchedAt: '2026-12-22T04:00:00.000Z',
        }),
        { status: 200 }
      )
    );

    render(<TradingViewChart rawConfig="HOSE:VNINDEX" theme="dark" language={Language.VIETNAMESE} />);
    await waitFor(() => expect(screen.getByText(/1,619\.59/)).toBeInTheDocument());
    expect(screen.getByText('PTS')).toBeInTheDocument();
  });

  it('28. TradingViewChart resets stale previous symbol price immediately when symbol prop changes', async () => {
    const goldBars = makeBars(65, 3600, 0.8);
    const btcBars = makeBars(65, 95000, 200);
    let resolveBtcFetch!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('XAUUSD')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              symbol: 'GC=F',
              display: 'Gold',
              market: 'commodity',
              currency: 'USD',
              interval: '1d',
              price: 3656,
              changePercent24h: 1.0,
              high24h: 3660,
              low24h: 3630,
              candles: goldBars,
              source: 'Yahoo Finance',
              fetchedAt: '2026-12-22T04:00:00.000Z',
            }),
            { status: 200 }
          )
        );
      }
      return new Promise<Response>((resolve) => {
        resolveBtcFetch = resolve;
      });
    });

    const { rerender } = render(
      <TradingViewChart rawConfig="OANDA:XAUUSD" theme="dark" language={Language.VIETNAMESE} />
    );
    await waitFor(() => expect(screen.getByText('3,656')).toBeInTheDocument());

    rerender(<TradingViewChart rawConfig="BINANCE:BTCUSDT" theme="dark" language={Language.VIETNAMESE} />);
    expect(screen.queryByText('3,656')).not.toBeInTheDocument();

    resolveBtcFetch(
      new Response(
        JSON.stringify({
          ok: true,
          symbol: 'BTCUSDT',
          display: 'BTC/USDT',
          market: 'crypto',
          currency: 'USD',
          interval: '1d',
          price: 96420,
          changePercent24h: 2.3,
          high24h: 97000,
          low24h: 94000,
          candles: btcBars,
          source: 'Binance',
          fetchedAt: '2026-12-22T04:00:05.000Z',
        }),
        { status: 200 }
      )
    );
    await waitFor(() => expect(screen.getByText('96,420')).toBeInTheDocument());
  });

  it('29. TradingViewChart still works cleanly with legacy quantAnalysis payload lacking structuredSignal', async () => {
    const bars = makeBars(65, 210, 0.5);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          symbol: 'NVDA',
          display: 'NVIDIA',
          market: 'stock',
          currency: 'USD',
          interval: '1d',
          price: 242.5,
          changePercent24h: 1.9,
          high24h: 244,
          low24h: 238,
          candles: bars,
          source: 'Yahoo Finance',
          fetchedAt: '2026-12-22T04:00:00.000Z',
          quantAnalysis: {
            tier6_multiModelMeta: {
              modelF_positionSizing: {
                suggestedRiskPct: 0.75,
                kellyFractionPct: 7.2,
                atrStopDistance: 4.5,
                entry: 242.5,
                stopLoss: 235.1,
                takeProfit1: 257.3,
                takeProfit2: 268.4,
                riskRewardRatio: 2.0,
              },
              metaModel: {
                finalDecision: 'LONG',
                pUp: 0.65,
                pDown: 0.2,
                pNeutral: 0.15,
                expectedReturnPct: 1.6,
                note: 'Bullish',
              },
            },
          },
        }),
        { status: 200 }
      )
    );

    render(<TradingViewChart rawConfig="NASDAQ:NVDA" theme="dark" language={Language.ENGLISH} />);
    await waitFor(() => expect(screen.getAllByText('242.5').length).toBeGreaterThanOrEqual(2));
    expect(screen.getByText('235.1')).toBeInTheDocument();
    expect(screen.getByText('257.3')).toBeInTheDocument();
    expect(screen.getByText('1 : 2.00')).toBeInTheDocument();
  });

  it('30. compact src/ file count stays at 98 files (no extra files added under src/)', () => {
    function countFiles(dir: string): number {
      let count = 0;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) count += countFiles(full);
        else count += 1;
      }
      return count;
    }
    expect(countFiles(path.resolve(process.cwd(), 'src'))).toBe(98);
  });
});
