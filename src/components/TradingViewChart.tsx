import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as d3 from 'd3';
import {
  CandlestickChart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_TRADINGVIEW_INDICATOR_IDS,
  buildTradingViewExternalUrl,
  buildTradingViewWidgetUrl,
  clampTvReminderMinutes,
  clearTvReminderSchedule,
  computeBigBelugaLiquidityZones,
  computeCapitalGoalPlan,
  computeEmaRibbon2050100200,
  computeFluidTradesSmcLite,
  computeRsiWithSignal,
  computeSuperTrendHl2,
  computeTickVolumeSeries,
  DEFAULT_TRADINGVIEW_INDICATOR_IDS,
  evaluateSmcConfluenceCombo,
  extractTradingViewLinkInfo,
  filterTradingViewIndicators,
  formatTvReminderDuration,
  getTvReanalyzeIntervalMs,
  mapIndicatorIdsToTvStudies,
  MAX_TV_INDICATORS,
  MAX_TV_WIDGET_STUDIES,
  MIN_TV_REMINDER_MINUTES,
  MAX_TV_REMINDER_MINUTES,
  normalizeTradingViewInterval,
  readTvReanalyzeInterval,
  readTvReminderSchedule,
  resolveTradingViewSymbol,
  saveTvReminderSchedule,
  scheduleTvReminder,
  SMC_SCREENSHOT_INDICATOR_IDS,
  TRADINGVIEW_INDICATOR_OPTIONS,
  TV_CAPITAL_GOAL_KEY,
  TV_LINKED_CHART_KEY,
  type TvReanalyzeIntervalId,
  type TvReminderSchedule,
} from '../lib/tradingView';
import { Link2 } from 'lucide-react';
import { acquireFullscreenLock, releaseFullscreenLock } from '../lib/appStateUtils';
import {
  loadClientTcnWeights,
  runClientTcnInference,
  type TcnClientPrediction,
  type TcnWeightBundle,
  type TcnWeightMeta,
} from '../lib/tcnClientEngine';

import { getUiExtras, fmtText } from '../lib/i18nExtended';
import { PIXEL_FONT_FAMILY, useIsPixelTheme } from '../lib/themeUtils';
import type { Language } from '../types';

interface TradingViewChartProps {
  rawConfig: string;
  theme: 'dark' | 'light';
  language?: Language | string;
}

interface ParsedTvConfig {
  symbol: string;
  interval: string;
  title?: string;
  note?: string;
}

export interface QuoteIndicators {
  latestClose?: number;
  ema9?: number | null;
  ema21?: number | null;
  ema50?: number | null;
  rsi14?: number | null;
  macd?: { macd: number; signal: number; histogram: number } | null;
  bollinger?: { upper: number; middle: number; lower: number } | null;
  atr14?: number | null;
  trend?: 'bullish' | 'bearish' | 'sideways';
  pivots?: { pivot: number; r1: number; r2: number; s1: number; s2: number } | null;
  recentHigh?: number | null;
  recentLow?: number | null;
}

export interface MacdSeriesPoint {
  macd: number | null;
  signal: number | null;
  histogram: number | null;
}

export interface BollingerSeriesPoint {
  upper: number | null;
  middle: number | null;
  lower: number | null;
  percentB: number | null;
}

export interface ClientIndicatorSeries {
  ema9: (number | null)[];
  ema21: (number | null)[];
  ema50: (number | null)[];
  rsi14: (number | null)[];
  macd: MacdSeriesPoint[];
  bollinger: BollingerSeriesPoint[];
  atr14: (number | null)[];
}

export interface TechnicalIndicatorSnapshot {
  rsi14: number | null;
  rsiZone: 'overbought' | 'oversold' | 'neutral' | null;
  macd: { macd: number; signal: number; histogram: number } | null;
  macdCross: 'bullish' | 'bearish' | 'neutral' | null;
  bollinger: { upper: number; middle: number; lower: number; percentB: number | null } | null;
  ema9: number | null;
  ema21: number | null;
  ema50: number | null;
  atr14: number | null;
  pivots: { pivot: number; r1: number; r2: number; s1: number; s2: number } | null;
  trend: 'bullish' | 'bearish' | 'sideways';
  hasAny: boolean;
}

export function computeClientEmaSeries(closes: number[], period: number): (number | null)[] {
  if (!Array.isArray(closes) || period <= 0) return [];
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length < period) return out;
  let sum = 0;
  for (let i = 0; i < period; i++) {
    const val = closes[i];
    if (!Number.isFinite(val)) return out;
    sum += val;
  }
  let ema = sum / period;
  out[period - 1] = ema;
  const k = 2 / (period + 1);
  for (let i = period; i < closes.length; i++) {
    const val = closes[i];
    if (!Number.isFinite(val)) continue;
    ema = val * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function computeClientRsiSeries(closes: number[], period = 14): (number | null)[] {
  if (!Array.isArray(closes) || period <= 0) return [];
  const out: (number | null)[] = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
  }
  return out;
}

export function computeClientMacdSeries(
  closes: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): MacdSeriesPoint[] {
  if (!Array.isArray(closes)) return [];
  const out: MacdSeriesPoint[] = closes.map(() => ({ macd: null, signal: null, histogram: null }));
  if (closes.length < slow) return out;

  const emaFast = computeClientEmaSeries(closes, fast);
  const emaSlow = computeClientEmaSeries(closes, slow);
  const macdTail: number[] = [];
  const macdIndices: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    const f = emaFast[i];
    const s = emaSlow[i];
    if (f !== null && s !== null && Number.isFinite(f) && Number.isFinite(s)) {
      const m = f - s;
      out[i].macd = Number(m.toFixed(6));
      macdTail.push(m);
      macdIndices.push(i);
    }
  }

  if (macdTail.length >= signalPeriod) {
    const sigSeries = computeClientEmaSeries(macdTail, signalPeriod);
    for (let j = 0; j < sigSeries.length; j++) {
      const sig = sigSeries[j];
      const origIdx = macdIndices[j];
      if (sig !== null && Number.isFinite(sig) && out[origIdx].macd !== null) {
        out[origIdx].signal = Number(sig.toFixed(6));
        out[origIdx].histogram = Number(((out[origIdx].macd as number) - sig).toFixed(6));
      }
    }
  }
  return out;
}

export function computeClientBollingerSeries(
  closes: number[],
  period = 20,
  stdMult = 2
): BollingerSeriesPoint[] {
  if (!Array.isArray(closes) || period <= 0) return [];
  const out: BollingerSeriesPoint[] = closes.map(() => ({
    upper: null,
    middle: null,
    lower: null,
    percentB: null,
  }));
  if (closes.length < period) return out;

  for (let i = period - 1; i < closes.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += closes[j];
    const mean = sum / period;
    let varSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = closes[j] - mean;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / period);
    const upper = mean + stdMult * std;
    const lower = mean - stdMult * std;
    const bandWidth = upper - lower;
    const percentB = bandWidth > 1e-9 ? (closes[i] - lower) / bandWidth : 0.5;
    out[i] = {
      upper: Number(upper.toFixed(6)),
      middle: Number(mean.toFixed(6)),
      lower: Number(lower.toFixed(6)),
      percentB: Number(percentB.toFixed(4)),
    };
  }
  return out;
}

export function computeClientAtrSeries(candles: OhlcvCandleItem[], period = 14): (number | null)[] {
  if (!Array.isArray(candles) || period <= 0) return [];
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose)));
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period] = Number(atr.toFixed(6));
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i + 1] = Number(atr.toFixed(6));
  }
  return out;
}

export function computeClientIndicatorSeries(candles: OhlcvCandleItem[]): ClientIndicatorSeries {
  const closes = (candles || []).map((c) => Number(c.close)).filter((n) => Number.isFinite(n));
  if (closes.length !== (candles || []).length) {
    return { ema9: [], ema21: [], ema50: [], rsi14: [], macd: [], bollinger: [], atr14: [] };
  }
  return {
    ema9: computeClientEmaSeries(closes, 9),
    ema21: computeClientEmaSeries(closes, 21),
    ema50: computeClientEmaSeries(closes, 50),
    rsi14: computeClientRsiSeries(closes, 14),
    macd: computeClientMacdSeries(closes, 12, 26, 9),
    bollinger: computeClientBollingerSeries(closes, 20, 2),
    atr14: computeClientAtrSeries(candles, 14),
  };
}

export function buildTechnicalIndicatorSnapshot(
  candles: OhlcvCandleItem[],
  backendIndicators?: QuoteIndicators,
  series?: ClientIndicatorSeries,
  indexOverride?: number | null
): TechnicalIndicatorSnapshot {
  const s = series || computeClientIndicatorSeries(candles);
  const idx =
    typeof indexOverride === 'number' && indexOverride >= 0 && indexOverride < candles.length
      ? indexOverride
      : candles.length - 1;
  const isLatest = idx < 0 || idx === candles.length - 1;

  const clientRsi = idx >= 0 ? s.rsi14[idx] ?? null : null;
  const rsi14 = clientRsi ?? (isLatest ? backendIndicators?.rsi14 ?? null : null);
  const rsiZone: TechnicalIndicatorSnapshot['rsiZone'] =
    rsi14 === null ? null : rsi14 >= 70 ? 'overbought' : rsi14 <= 30 ? 'oversold' : 'neutral';

  const clientMacdPt = idx >= 0 ? s.macd[idx] : undefined;
  const clientMacd =
    clientMacdPt && clientMacdPt.macd !== null && clientMacdPt.signal !== null && clientMacdPt.histogram !== null
      ? { macd: clientMacdPt.macd, signal: clientMacdPt.signal, histogram: clientMacdPt.histogram }
      : null;
  const macd = clientMacd ?? (isLatest ? backendIndicators?.macd ?? null : null);
  const macdCross: TechnicalIndicatorSnapshot['macdCross'] = !macd
    ? null
    : macd.macd > macd.signal
    ? 'bullish'
    : macd.macd < macd.signal
    ? 'bearish'
    : 'neutral';

  const clientBbPt = idx >= 0 ? s.bollinger[idx] : undefined;
  const clientBb =
    clientBbPt && clientBbPt.upper !== null && clientBbPt.middle !== null && clientBbPt.lower !== null
      ? { upper: clientBbPt.upper, middle: clientBbPt.middle, lower: clientBbPt.lower, percentB: clientBbPt.percentB }
      : null;
  const backendBb = isLatest && backendIndicators?.bollinger ? backendIndicators.bollinger : null;
  const latestClose = idx >= 0 ? candles[idx]?.close : backendIndicators?.latestClose;
  const bollinger =
    clientBb ||
    (backendBb
      ? {
          upper: backendBb.upper,
          middle: backendBb.middle,
          lower: backendBb.lower,
          percentB:
            typeof latestClose === 'number' && backendBb.upper - backendBb.lower > 1e-9
              ? Number(((latestClose - backendBb.lower) / (backendBb.upper - backendBb.lower)).toFixed(4))
              : null,
        }
      : null);

  const ema9 = (idx >= 0 ? s.ema9[idx] ?? null : null) ?? (isLatest ? backendIndicators?.ema9 ?? null : null);
  const ema21 = (idx >= 0 ? s.ema21[idx] ?? null : null) ?? (isLatest ? backendIndicators?.ema21 ?? null : null);
  const ema50 = (idx >= 0 ? s.ema50[idx] ?? null : null) ?? (isLatest ? backendIndicators?.ema50 ?? null : null);
  const atr14 = (idx >= 0 ? s.atr14[idx] ?? null : null) ?? (isLatest ? backendIndicators?.atr14 ?? null : null);
  const pivots = backendIndicators?.pivots ?? null;

  let trend: 'bullish' | 'bearish' | 'sideways' = backendIndicators?.trend || 'sideways';
  if (typeof latestClose === 'number' && ema9 !== null && ema21 !== null) {
    trend = latestClose > ema9 && ema9 > ema21 ? 'bullish' : latestClose < ema9 && ema9 < ema21 ? 'bearish' : 'sideways';
  }

  const hasAny =
    rsi14 !== null ||
    macd !== null ||
    bollinger !== null ||
    ema9 !== null ||
    ema21 !== null ||
    atr14 !== null ||
    pivots !== null;

  return {
    rsi14,
    rsiZone,
    macd,
    macdCross,
    bollinger,
    ema9,
    ema21,
    ema50,
    atr14,
    pivots,
    trend,
    hasAny,
  };
}

function formatCompactOsc(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  const digits = abs >= 100 ? 1 : abs >= 1 ? 2 : 4;
  return `${val >= 0 ? '+' : ''}${val.toFixed(digits)}`;
}

interface QuoteQuantAnalysis {
  tier1_priceAction?: {
    structureTrend?: string;
    lastStructureEvent?: string;
    dynamicSupport?: number | null;
    dynamicResistance?: number | null;
    activeFvgs?: Array<{ direction: string; bottom: number; top: number; filled: boolean }>;
    supplyDemandZones?: Array<{ type: string; low: number; high: number; impulsePct: number }>;
    liquiditySweeps?: Array<{ direction: string; date: string; sweptLevel: number }>;
    multiTimeframe?: { alignment?: string; macroTrend?: string; dailyTrend?: string; microMomentum?: string };
  };
  tier2_quantitative?: {
    kalmanPrice?: number | null;
    kalmanSlopePct?: number | null;
    kalmanInnovationZ?: number | null;
    garchAnnualizedVolPct?: number | null;
    garmanKlassVolPct?: number | null;
    realizedVol20dPct?: number | null;
    meanReversionZ20?: number | null;
    meanReversionHalfLifeBars?: number | null;
    meanReversionSignal?: string;
    statArbSpreadZ50?: number | null;
    hurstExponent?: number | null;
    regime?: string;
  };
  tier3_microstructure?: {
    orderBookStatus?: string;
    poc?: number | null;
    vah?: number | null;
    val?: number | null;
    vwap?: number | null;
    cvdTrend?: string;
    obi?: number | null;
    bidAskImbalancePct?: number | null;
    spreadBps?: number | null;
    kylesLambdaBpsPer100k?: number | null;
  };
  tier4_deepLearningPipeline?: {
    architecture?: string;
    featureVector?: {
      ohlcv: number;
      orderFlow: number;
      volume: number;
      volatility: number;
      marketStructure: number;
      indicators: number;
      multiTimeframe: number;
    };
    modelHeads?: {
      tcnScore: number;
      patchTstScore: number;
      transformerScore: number;
      ensembleScore: number;
    };
    outOfSampleValidation?: Array<{
      school: string;
      hitRate: number;
      informationCoefficient: number;
      sampleCount: number;
      reliable: boolean;
    }>;
  };
  tier5_reinforcementLearning?: {
    policyFamily?: string;
    recommendedAction?: 'LONG' | 'SHORT' | 'STAND_ASIDE' | 'REDUCE_POSITION';
    riskAdjustedUtilityScore?: number;
    convictionPct?: number;
  };
  tier6_multiModelMeta?: {
    modelA_direction?: { score: number; bias: string; oosHitRate: number };
    modelB_volatility?: { annualizedVolPct: number | null; regime: string };
    modelC_regime?: { regime: string; trendPersistence: number | null };
    modelD_liquidity?: { score: number; nearZone: string };
    modelE_entryTiming?: { score: number; status: string };
    modelF_positionSizing?: {
      suggestedRiskPct: number;
      kellyFractionPct: number;
      atrStopDistance: number | null;
      entry: number | null;
      stopLoss: number | null;
      takeProfit1: number | null;
      takeProfit2: number | null;
      riskRewardRatio: number | null;
    };
    metaModel?: {
      finalDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE' | 'REDUCE_POSITION';
      pUp: number;
      pDown: number;
      pNeutral: number;
      expectedReturnPct: number;
      note: string;
    };
  };
}

interface OhlcvCandleItem {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

interface LiveQuotePayload {
  ok?: boolean;
  symbol: string;
  display: string;
  market: string;
  currency: string;
  interval: string;
  price: number;
  changePercent24h: number | null;
  high24h: number | null;
  low24h: number | null;
  tradingViewSymbol?: string;
  tradingViewRecommend?: number | null;
  candles?: OhlcvCandleItem[];
  source: string;
  fetchedAt: string;
  indicators?: QuoteIndicators;
  quantAnalysis?: QuoteQuantAnalysis;
  structuredSignal?: {
    symbol?: string;
    action: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    reference_direction: 'LONG' | 'SHORT';
    execution_mode?: 'LIVE_ENTRY' | 'NEUTRAL_WAIT_PAPER_0_25PCT';
    entry: number | null;
    stop_loss: number | null;
    take_profit_1: number | null;
    take_profit_2: number | null;
    rr_ratio: number | null;
    confidence_score?: number;
    invalidation_price?: number | null;
    invalidation_trigger?: string;
    position_size_units?: number | null;
  };
  precisionSummary?: {
    calibratedConfidencePct?: number;
    rawConfidencePct?: number;
    passedConfidenceGate?: boolean;
    finalGatedDecision?: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    referenceDirection?: 'LONG' | 'SHORT';
    isPaperReferenceOnly?: boolean;
    consensusScorePct?: number;
    weightedBias?: string;
    bullishCount?: number;
    bearishCount?: number;
    neutralCount?: number;
    invalidationTrigger?: string;
  };
  customIndicators?: Array<{
    id: string;
    label: string;
    value: string;
    bias: 'bullish' | 'bearish' | 'neutral';
    note: string;
  }>;
  algo124?: {
    total: number;
    basicCount: number;
    advancedCount: number;
    customCoreCount: number;
    weightedBias: string;
    consensusScorePct: number;
    bullishCount: number;
    bearishCount: number;
    neutralCount: number;
    categories?: Record<string, { bull: number; bear: number; neutral: number }>;
    tradingViewPredictive?: {
      supertrend?: { value: number | null; direction: string };
      ichimoku?: { tenkan: number | null; kijun: number | null; bias: string };
      adx14?: { adx: number | null; plusDi: number | null; minusDi: number | null };
      squeezeMomentum?: { value: number | null; squeezing: boolean };
    };
    customCore24?: Array<{
      group: string;
      name: string;
      status: string;
      signal: string;
      summary: string;
    }>;
    topBullish?: string[];
    topBearish?: string[];
  } | null;
}

function parseTradingViewBlock(raw: string): ParsedTvConfig | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed);
      const sym = String(json.symbol || json.ticker || json.tvSymbol || '').trim();
      if (!sym) return null;
      return {
        symbol: sym,
        interval: normalizeTradingViewInterval(json.interval || 'D'),
        title: typeof json.title === 'string' ? json.title : undefined,
        note: typeof json.note === 'string' ? json.note : undefined,
      };
    } catch {
      // Fallback to line parsing below
    }
  }

  const firstLine = trimmed.split(/\r?\n/)[0].trim();
  const symToken = firstLine.split(/[\s,]+/)[0];
  if (!symToken) return null;
  return {
    symbol: symToken,
    interval: 'D',
  };
}

const TIMEFRAMES = [
  { id: '1', apiInterval: '1m', label: '1m' },
  { id: '5', apiInterval: '5m', label: '5m' },
  { id: '15', apiInterval: '15m', label: '15m' },
  { id: '60', apiInterval: '1h', label: '1H' },
  { id: '240', apiInterval: '4h', label: '4H' },
  { id: 'D', apiInterval: '1d', label: '1D' },
  { id: 'W', apiInterval: '1w', label: '1W' },
];

function mapTvIntervalToApi(tvInterval: string): string {
  const found = TIMEFRAMES.find((tf) => tf.id === tvInterval);
  return found ? found.apiInterval : '1d';
}

function formatPrice(val: number | null | undefined, currency?: string): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const cur = String(currency || '').toUpperCase();
  if (cur === 'VND') {
    return val.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (cur === 'PTS') {
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const abs = Math.abs(val);
  const digits = abs >= 1000 ? 2 : abs >= 10 ? 2 : abs >= 1 ? 3 : 5;
  return val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

function decisionLabel(
  decision: string | undefined,
  decisions: ReturnType<typeof getUiExtras>['trading']['decisions'],
  preferShort?: boolean
): { text: string; tone: string } {
  if (decision === 'STAND_ASIDE' || decision === 'NEUTRAL') {
    return { text: decisions.NEUTRAL, tone: 'text-amber-400 border-amber-500/35 bg-amber-500/10' };
  }
  if (decision === 'REDUCE_POSITION') {
    return { text: decisions.REDUCE_POSITION, tone: 'text-amber-300 border-amber-500/30 bg-amber-500/10' };
  }
  if (decision === 'SHORT' || (!decision && preferShort)) {
    return { text: decisions.SHORT, tone: 'text-rose-400 border-rose-500/35 bg-rose-500/10' };
  }
  return { text: decisions.LONG, tone: 'text-emerald-400 border-emerald-500/35 bg-emerald-500/10' };
}

export const TradingViewChart: React.FC<TradingViewChartProps> = React.memo(({ rawConfig, theme, language }) => {
  const tr = getUiExtras(language).trading;
  const isPixelTheme = useIsPixelTheme();
  const parsed = useMemo(() => parseTradingViewBlock(rawConfig), [rawConfig]);
  const [interval, setIntervalState] = useState<string>(parsed?.interval || 'D');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [autoLive, setAutoLive] = useState(true);
  const [showQuant, setShowQuant] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chartViewMode, setChartViewMode] = useState<'candle' | 'widget'>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TV_LINKED_CHART_KEY) || 'null');
      if (saved && (saved.symbol || saved.layoutId)) return 'widget';
    } catch {}
    return 'candle';
  });
  const [widgetLoaded, setWidgetLoaded] = useState(false);
  const [hoveredCandleIdx, setHoveredCandleIdx] = useState<number | null>(null);
  const [reanalyzeInterval, setReanalyzeInterval] = useState<TvReanalyzeIntervalId>(() =>
    readTvReanalyzeInterval()
  );
  const [lastReanalyzeAt, setLastReanalyzeAt] = useState<string | null>(null);
  const [capitalInput, setCapitalInput] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TV_CAPITAL_GOAL_KEY) || 'null');
      if (saved && saved.capitalUsd) return String(saved.capitalUsd);
    } catch {}
    return '1';
  });
  const [targetProfitInput, setTargetProfitInput] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(TV_CAPITAL_GOAL_KEY) || 'null');
      if (saved && saved.targetProfitUsd) return String(saved.targetProfitUsd);
    } catch {}
    return '0.5';
  });

  const [quote, setQuote] = useState<LiveQuotePayload | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Interactive candle Zoom & Pan + Overlay layers
  const [visibleCount, setVisibleCount] = useState<number>(68);
  const [panOffset, setPanOffset] = useState<number>(0); // 0 = latest candles at right edge
  const [showEmaOverlay, setShowEmaOverlay] = useState<boolean>(true);
  const [showBbOverlay, setShowBbOverlay] = useState<boolean>(true);
  const [showVwapKalmanOverlay, setShowVwapKalmanOverlay] = useState<boolean>(true);
  const [showSrFvgOverlay, setShowSrFvgOverlay] = useState<boolean>(true);
  const [showOscillators, setShowOscillators] = useState<boolean>(true);
  const [showSmcPreset, setShowSmcPreset] = useState<boolean>(false);
  const [isDraggingCandles, setIsDraggingCandles] = useState(false);
  const candleDragRef = useRef<{ startX: number; origOffset: number } | null>(null);
  const [tcnWeights, setTcnWeights] = useState<{ bundle: TcnWeightBundle; meta: TcnWeightMeta } | null>(null);
  const [showLinkPanel, setShowLinkPanel] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkNotice, setLinkNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [linkedSymbolOverride, setLinkedSymbolOverride] = useState<string | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('themaster_tv_linked_chart_v1') || 'null');
      return typeof saved?.symbol === 'string' && saved.symbol.trim() ? saved.symbol.trim() : null;
    } catch {
      return null;
    }
  });
  const [linkedLayoutId, setLinkedLayoutId] = useState<string | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('themaster_tv_linked_chart_v1') || 'null');
      return typeof saved?.layoutId === 'string' && saved.layoutId.trim() ? saved.layoutId.trim() : null;
    } catch {
      return null;
    }
  });
  const [linkedExternalUrl, setLinkedExternalUrl] = useState<string | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('themaster_tv_linked_chart_v1') || 'null');
      return typeof saved?.externalUrl === 'string' && saved.externalUrl.trim() ? saved.externalUrl.trim() : null;
    } catch {
      return null;
    }
  });
  const [linkedIndicatorIds, setLinkedIndicatorIds] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('themaster_tv_linked_chart_v1') || 'null');
      if (saved && saved.allAppliedV2 === true && Array.isArray(saved.indicatorIds)) {
        return saved.indicatorIds
          .filter((id: unknown): id is string => typeof id === 'string')
          .slice(0, MAX_TV_INDICATORS);
      }
    } catch {}
    return ALL_TRADINGVIEW_INDICATOR_IDS;
  });
  const [indicatorSearchQuery, setIndicatorSearchQuery] = useState('');
  const [indicatorDropdownOpen, setIndicatorDropdownOpen] = useState(false);
  const [indicatorLimitHint, setIndicatorLimitHint] = useState<string | null>(null);
  const [showAllIndicatorChips, setShowAllIndicatorChips] = useState(false);
  const [showAllIndicatorReadouts, setShowAllIndicatorReadouts] = useState(false);
  const [reminderSchedule, setReminderSchedule] = useState<TvReminderSchedule | null>(() =>
    readTvReminderSchedule()
  );
  const [customRemindInput, setCustomRemindInput] = useState<string>('30');
  const indicatorPickerRef = useRef<HTMLDivElement | null>(null);
  const [showEma50Overlay, setShowEma50Overlay] = useState<boolean>(true);
  const [showAlgo124, setShowAlgo124] = useState<boolean>(false);
  const [showArena, setShowArena] = useState(false);
  const [arenaLoading, setArenaLoading] = useState(false);
  const [arenaError, setArenaError] = useState<string | null>(null);
  const [arenaSeed, setArenaSeed] = useState(2026);
  const [selectedArenaExchangeId, setSelectedArenaExchangeId] = useState<string | null>(null);
  const [selectedArenaGlobalRound, setSelectedArenaGlobalRound] = useState<number | null>(null);
  const [arenaSlAdjustPct, setArenaSlAdjustPct] = useState<number | null>(null);
  const [arenaTpAdjustPct, setArenaTpAdjustPct] = useState<number | null>(null);
  const [arenaData, setArenaData] = useState<{
    exchangesCount: number;
    totalRounds: number;
    targetProfitUsd: number;
    passedTarget: boolean;
    netProfitUsd: number;
    takenRounds: number;
    skippedRounds: number;
    winRatePct: number;
    minStakeUsd: number;
    maxUsedStakeUsd: number;
    avgStakeUsd: number;
    profitFactor: number | null;
    maxDrawdownUsd: number;
    confidenceMetrics?: {
      wilson95LowPct: number;
      wilson95HighPct: number;
      standardErrorPct: number;
      meanRoundConfidencePct: number;
      brierScore: number;
      expectancyUsd: number;
      tpHitRatePct: number;
      slHitRatePct: number;
      timeoutRatePct: number;
      calibrationGapPct: number;
      confidenceTier: 'HIGH' | 'MODERATE' | 'LOW';
    };
    predictionBounds?: {
      entryBoundHitRatePct: number;
      exitBoundHitRatePct: number;
      avgEntryZoneWidthPct: number;
      avgExitBandWidthPct: number;
      tpHitCount: number;
      slHitCount: number;
      timeoutCount: number;
    };
    exchanges: Array<{
      id: string;
      exchange: string;
      symbol: string;
      feedSource: string;
      roundsCount: number;
      takenTrades: number;
      wins: number;
      losses: number;
      tpHitCount?: number;
      slHitCount?: number;
      timeoutCount?: number;
      netPnlUsd: number;
      winRatePct: number;
      winRateCiLowPct?: number;
      winRateCiHighPct?: number;
      exitBoundCoveragePct?: number;
      avgStakeUsd: number;
      candles?: OhlcvCandleItem[];
    }>;
    rounds: Array<{
      round: number;
      globalRound: number;
      exchange: string;
      symbol?: string;
      time?: string;
      action: string;
      stakeUsd: number;
      riskPct?: number;
      rewardPct?: number;
      entry: number;
      predictedEntryLow?: number;
      predictedEntryHigh?: number;
      stopLoss: number;
      takeProfit: number;
      predictedExitLow?: number;
      predictedExitHigh?: number;
      entryWithinBounds?: boolean;
      exitWithinBounds?: boolean;
      exitPrice?: number;
      rrRatio?: number;
      exitReason: string;
      pnlUsd: number;
      equityAfterUsd: number;
    }>;
  } | null>(null);

  const runArena10x200 = useCallback(async (nextSeed: number) => {
    setArenaLoading(true);
    setArenaError(null);
    try {
      const res = await fetch(`/api/trading/virtual-arena?totalRounds=200&maxStake=10&seed=${nextSeed}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setArenaData(json);
    } catch (err: any) {
      setArenaError(err?.message || 'Arena error');
    } finally {
      setArenaLoading(false);
    }
  }, []);

  const activeRawSymbol = linkedSymbolOverride || parsed?.symbol || 'AAPL';
  const resolved = useMemo(
    () => resolveTradingViewSymbol(activeRawSymbol),
    [activeRawSymbol]
  );
  const activeTvStudies = useMemo(
    () => mapIndicatorIdsToTvStudies(linkedIndicatorIds),
    [linkedIndicatorIds]
  );
  const widgetUrl = useMemo(
    () =>
      buildTradingViewWidgetUrl({
        symbol: resolved.tvSymbol,
        interval,
        theme,
        studies: activeTvStudies,
      }) + `&_r=${reloadNonce}`,
    [resolved.tvSymbol, interval, theme, activeTvStudies, reloadNonce]
  );
  const externalUrl = useMemo(
    () => linkedExternalUrl || buildTradingViewExternalUrl(resolved.tvSymbol, linkedLayoutId),
    [linkedExternalUrl, resolved.tvSymbol, linkedLayoutId]
  );

  const persistTvLinkState = useCallback(
    (next: {
      symbol: string | null;
      layoutId: string | null;
      externalUrl: string | null;
      indicatorIds: string[];
    }) => {
      try {
        localStorage.setItem(
          'themaster_tv_linked_chart_v1',
          JSON.stringify({ ...next, allAppliedV2: true })
        );
      } catch {}
    },
    []
  );

  const handleApplyTradingViewLink = useCallback(() => {
    const info = extractTradingViewLinkInfo(linkInput);
    if (!info.ok) {
      setLinkNotice({ ok: false, text: info.note });
      return;
    }
    const nextSym = info.tvSymbol || linkedSymbolOverride;
    const nextLayout = info.layoutId;
    const nextExt = info.externalUrl;
    if (info.tvSymbol) {
      setLinkedSymbolOverride(info.tvSymbol);
    }
    if (info.interval) {
      setIntervalState(info.interval);
    }
    setLinkedLayoutId(nextLayout);
    setLinkedExternalUrl(nextExt);
    setChartViewMode('widget');
    setReloadNonce((n) => n + 1);
    setWidgetLoaded(false);
    setLinkNotice({ ok: true, text: info.note });
    persistTvLinkState({
      symbol: nextSym,
      layoutId: nextLayout,
      externalUrl: nextExt,
      indicatorIds: linkedIndicatorIds,
    });
    try {
      window.dispatchEvent(new Event('themaster-tv-link-updated'));
    } catch {}
  }, [linkInput, linkedSymbolOverride, linkedIndicatorIds, persistTvLinkState]);

  const handleClearTradingViewLink = useCallback(() => {
    setLinkInput('');
    setLinkedSymbolOverride(null);
    setLinkedLayoutId(null);
    setLinkedExternalUrl(null);
    setLinkNotice(null);
    setReloadNonce((n) => n + 1);
    setWidgetLoaded(false);
    persistTvLinkState({
      symbol: null,
      layoutId: null,
      externalUrl: null,
      indicatorIds: linkedIndicatorIds,
    });
  }, [linkedIndicatorIds, persistTvLinkState]);

  const handleToggleLinkedIndicator = useCallback(
    (indicatorId: string) => {
      const exists = linkedIndicatorIds.includes(indicatorId);
      setIndicatorLimitHint(null);
      const next = exists
        ? linkedIndicatorIds.filter((id) => id !== indicatorId)
        : [...linkedIndicatorIds, indicatorId].slice(0, MAX_TV_INDICATORS);
      const safeNext = next.length > 0 ? next : [];
      setLinkedIndicatorIds(safeNext);
      if (indicatorId === 'ema9' || indicatorId === 'ema21') {
        setShowEmaOverlay(safeNext.includes('ema9') || safeNext.includes('ema21'));
      } else if (indicatorId === 'ema50') {
        setShowEma50Overlay(safeNext.includes('ema50'));
      } else if (indicatorId === 'bb20') {
        setShowBbOverlay(safeNext.includes('bb20'));
      } else if (indicatorId === 'vwap') {
        setShowVwapKalmanOverlay(safeNext.includes('vwap'));
      } else if (indicatorId === 'rsi14' || indicatorId === 'macd') {
        setShowOscillators(safeNext.includes('rsi14') || safeNext.includes('macd'));
      }
      setReloadNonce((n) => n + 1);
      setWidgetLoaded(false);
      persistTvLinkState({
        symbol: linkedSymbolOverride,
        layoutId: linkedLayoutId,
        externalUrl: linkedExternalUrl,
        indicatorIds: safeNext,
      });
    },
    [linkedIndicatorIds, linkedSymbolOverride, linkedLayoutId, linkedExternalUrl, persistTvLinkState]
  );

  const handleApplyAllIndicators = useCallback(() => {
    setIndicatorLimitHint(null);
    const allIds = [...ALL_TRADINGVIEW_INDICATOR_IDS];
    setLinkedIndicatorIds(allIds);
    setShowEmaOverlay(true);
    setShowEma50Overlay(true);
    setShowBbOverlay(true);
    setShowVwapKalmanOverlay(true);
    setShowOscillators(true);
    setReloadNonce((n) => n + 1);
    setWidgetLoaded(false);
    persistTvLinkState({
      symbol: linkedSymbolOverride,
      layoutId: linkedLayoutId,
      externalUrl: linkedExternalUrl,
      indicatorIds: allIds,
    });
  }, [linkedSymbolOverride, linkedLayoutId, linkedExternalUrl, persistTvLinkState]);

  const handleClearAllIndicators = useCallback(() => {
    setIndicatorLimitHint(null);
    setLinkedIndicatorIds([]);
    setShowEmaOverlay(false);
    setShowEma50Overlay(false);
    setShowBbOverlay(false);
    setShowVwapKalmanOverlay(false);
    setReloadNonce((n) => n + 1);
    setWidgetLoaded(false);
    persistTvLinkState({
      symbol: linkedSymbolOverride,
      layoutId: linkedLayoutId,
      externalUrl: linkedExternalUrl,
      indicatorIds: [],
    });
  }, [linkedSymbolOverride, linkedLayoutId, linkedExternalUrl, persistTvLinkState]);

  const filteredIndicators = useMemo(
    () => filterTradingViewIndicators(indicatorSearchQuery),
    [indicatorSearchQuery]
  );

  useEffect(() => {
    if (!indicatorDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (indicatorPickerRef.current && !indicatorPickerRef.current.contains(e.target as Node)) {
        setIndicatorDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndicatorDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [indicatorDropdownOpen]);

  const fetchLiveQuote = useCallback(async (signal?: AbortSignal) => {
    if (!resolved.tvSymbol) return;
    setQuoteLoading(true);
    try {
      const apiInterval = mapTvIntervalToApi(interval);
      const indParam = linkedIndicatorIds.slice(0, MAX_TV_INDICATORS).join(',');
      const res = await fetch(
        `/api/trading/quote?symbol=${encodeURIComponent(resolved.tvSymbol)}&interval=${encodeURIComponent(apiInterval)}${indParam ? `&indicators=${encodeURIComponent(indParam)}` : ''}`,
        { signal }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setQuote(data as LiveQuotePayload);
      setQuoteError(null);
      setLastReanalyzeAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setQuoteError(err?.message || tr.quoteFetchErr);
    } finally {
      setQuoteLoading(false);
    }
  }, [resolved.tvSymbol, interval, linkedIndicatorIds, tr.quoteFetchErr]);

  useEffect(() => {
    const syncLink = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(TV_LINKED_CHART_KEY) || 'null');
        setLinkedSymbolOverride(typeof saved?.symbol === 'string' && saved.symbol.trim() ? saved.symbol.trim() : null);
        setLinkedLayoutId(typeof saved?.layoutId === 'string' && saved.layoutId.trim() ? saved.layoutId.trim() : null);
        setLinkedExternalUrl(typeof saved?.externalUrl === 'string' && saved.externalUrl.trim() ? saved.externalUrl.trim() : null);
        if (saved && saved.allAppliedV2 === true && Array.isArray(saved?.indicatorIds)) {
          setLinkedIndicatorIds(saved.indicatorIds.filter((id: unknown): id is string => typeof id === 'string'));
        }
        if (saved && (saved.symbol || saved.layoutId)) {
          setChartViewMode('widget');
          setWidgetLoaded(false);
          setReloadNonce((n) => n + 1);
        }
      } catch {}
    };
    const syncInterval = () => {
      setReanalyzeInterval(readTvReanalyzeInterval());
    };
    const syncReminder = () => {
      setReminderSchedule(readTvReminderSchedule());
    };
    window.addEventListener('themaster-tv-link-updated', syncLink);
    window.addEventListener('themaster-tv-interval-updated', syncInterval);
    window.addEventListener('themaster-tv-reminder-updated', syncReminder);
    return () => {
      window.removeEventListener('themaster-tv-link-updated', syncLink);
      window.removeEventListener('themaster-tv-interval-updated', syncInterval);
      window.removeEventListener('themaster-tv-reminder-updated', syncReminder);
    };
  }, []);

  useEffect(() => {
    if (!quote?.price || !reminderSchedule || !reminderSchedule.enabled) return;
    if (reminderSchedule.symbol.toUpperCase() !== resolved.tvSymbol.toUpperCase()) return;
    const nextBias = quote.algo124?.weightedBias || quote.structuredSignal?.action || quote.indicators?.trend || null;
    if (reminderSchedule.previousPrice === quote.price && reminderSchedule.previousBias === nextBias) return;
    saveTvReminderSchedule({
      ...reminderSchedule,
      displaySymbol: quote.display || reminderSchedule.displaySymbol,
      previousPrice: quote.price,
      previousBias: nextBias,
    });
  }, [quote, reminderSchedule, resolved.tvSymbol]);

  useEffect(() => {
    const ms = getTvReanalyzeIntervalMs(reanalyzeInterval);
    if (!ms) return;
    const id = window.setInterval(() => {
      void fetchLiveQuote();
    }, ms);
    return () => window.clearInterval(id);
  }, [reanalyzeInterval, fetchLiveQuote]);

  useEffect(() => {
    const cap = parseFloat(capitalInput);
    const target = parseFloat(targetProfitInput);
    if (!Number.isFinite(cap) || cap <= 0 || !Number.isFinite(target) || target <= 0) return;
    try {
      localStorage.setItem(TV_CAPITAL_GOAL_KEY, JSON.stringify({ capitalUsd: cap, targetProfitUsd: target }));
    } catch {}
  }, [capitalInput, targetProfitInput]);

  useEffect(() => {
    setQuote(null);
    setQuoteError(null);
    setHoveredCandleIdx(null);
    setWidgetLoaded(false);
  }, [resolved.tvSymbol]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchLiveQuote(controller.signal);
    if (!autoLive) {
      return () => controller.abort();
    }
    const timer = window.setInterval(() => {
      void fetchLiveQuote(controller.signal);
    }, 10000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [fetchLiveQuote, autoLive]);

  useEffect(() => {
    setPanOffset(0);
  }, [resolved.tvSymbol, interval]);

  useEffect(() => {
    let cancelled = false;
    void loadClientTcnWeights().then((loaded) => {
      if (!cancelled) setTcnWeights(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const clientTcnForecast = useMemo<TcnClientPrediction | null>(() => {
    if (!quote?.candles || quote.candles.length < 4) return null;
    return runClientTcnInference(
      quote.candles,
      tcnWeights?.bundle,
      tcnWeights?.meta,
      'client-browser'
    );
  }, [quote?.candles, tcnWeights]);

  const indicatorSeries = useMemo(
    () => computeClientIndicatorSeries(quote?.candles || []),
    [quote?.candles]
  );

  const technicalSnapshot = useMemo(
    () => buildTechnicalIndicatorSnapshot(quote?.candles || [], quote?.indicators, indicatorSeries),
    [quote?.candles, quote?.indicators, indicatorSeries]
  );

  useEffect(() => {
    if (!isFullscreen) return;
    const lockToken = acquireFullscreenLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      releaseFullscreenLock(lockToken);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // If API candles fail completely and widget is needed, auto-switch cleanly
  useEffect(() => {
    if (quoteError && (!quote?.candles || quote.candles.length === 0) && chartViewMode === 'candle') {
      setChartViewMode('widget');
    }
  }, [quoteError, quote, chartViewMode]);

  if (!parsed) {
    return (
      <div className="my-4 p-4 rounded-xl border border-border-color bg-secondary/40 text-xs text-text-secondary">
        {tr.noSymbolErr}
      </div>
    );
  }

  const structured = quote?.structuredSignal;
  const meta = quote?.quantAnalysis?.tier6_multiModelMeta?.metaModel;
  const sizing = quote?.quantAnalysis?.tier6_multiModelMeta?.modelF_positionSizing;
  const effectiveDecision = structured?.action ?? meta?.finalDecision;
  const effectiveRefDir: 'LONG' | 'SHORT' =
    structured?.reference_direction ??
    (typeof meta?.pDown === 'number' && typeof meta?.pUp === 'number' && meta.pDown > meta.pUp ? 'SHORT' : 'LONG');
  const effectiveEntry = structured?.entry ?? sizing?.entry ?? null;
  const effectiveSl = structured?.stop_loss ?? sizing?.stopLoss ?? null;
  const effectiveTp1 = structured?.take_profit_1 ?? sizing?.takeProfit1 ?? null;
  const effectiveTp2 = structured?.take_profit_2 ?? sizing?.takeProfit2 ?? null;
  const effectiveRr = structured?.rr_ratio ?? sizing?.riskRewardRatio ?? null;
  const effectiveRiskPct = sizing?.suggestedRiskPct ?? (effectiveDecision === 'STAND_ASIDE' ? 0.25 : 0.75);
  const effectiveKellyPct = sizing?.kellyFractionPct ?? 0;
  const hasSignalPanel = Boolean(
    (meta && sizing) || (structured && (effectiveEntry !== null || effectiveSl !== null || effectiveTp1 !== null))
  );

  const sigBadge = decisionLabel(
    effectiveDecision,
    tr.decisions,
    effectiveRefDir === 'SHORT'
  );
  const changePct = quote?.changePercent24h;
  const isUp = typeof changePct === 'number' && changePct >= 0;

  const chartCard = (
    <div
      className={
        isFullscreen
          ? `fixed inset-0 z-[9990] m-0 w-screen h-[100dvh] flex flex-col p-3 sm:p-5 overflow-y-auto space-y-3 ${
              isPixelTheme
                ? 'bg-[#0f0f1b] text-[#4ade80]'
                : theme === 'light'
                ? 'bg-white text-gray-900'
                : 'bg-zinc-950 text-zinc-100'
            }`
          : `my-4 p-3 sm:p-4 space-y-3 max-w-full overflow-hidden ${
              isPixelTheme
                ? 'rounded-none border-2 border-[#4ade80] bg-[#0f0f1b] text-[#4ade80] shadow-[6px_6px_0_#000]'
                : 'rounded-xl border border-border-color bg-secondary/40'
            }`
      }
    >
      {/* Header: Symbol + Live Price + Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text-primary">
            <span className="truncate">{parsed.title || quote?.display || `${resolved.ticker} · TradingView`}</span>
            <span className="text-[11px] font-normal text-text-secondary font-mono">
              {resolved.tvSymbol}
            </span>
          </div>

          {quote ? (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-lg sm:text-xl font-semibold font-mono tabular-nums text-text-primary">
                {formatPrice(quote.price, quote.currency)}
                <span className="ml-1 text-[11px] font-normal text-text-secondary">{quote.currency}</span>
              </span>
              {typeof changePct === 'number' && (
                <span
                  className={`text-xs font-mono tabular-nums font-medium ${
                    isUp ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isUp ? '+' : ''}
                  {changePct.toFixed(2)}%
                </span>
              )}
              <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                H: {formatPrice(quote.high24h, quote.currency)} · L: {formatPrice(quote.low24h, quote.currency)}
              </span>
              <span className="text-[10px] text-text-secondary">
                {quote.source} · {new Date(quote.fetchedAt).toLocaleTimeString(undefined, { hour12: false })}
              </span>
            </div>
          ) : (
            <div className="text-[11px] text-text-secondary">
              {quoteLoading ? tr.loadingFeed : quoteError || `${resolved.exchange}`}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-w-full min-w-0">
          <div className="flex items-center p-0.5 rounded-lg border border-border-color bg-primary/40 text-[11px]">
            <button
              type="button"
              onClick={() => setChartViewMode('candle')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartViewMode === 'candle'
                  ? theme === 'light'
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-950 font-medium'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              title={tr.candlesApiTooltip}
            >
              <CandlestickChart size={12} />
              <span>{tr.candlesApiBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWidgetLoaded(false);
                setChartViewMode('widget');
              }}
              className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartViewMode === 'widget'
                  ? theme === 'light'
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-950 font-medium'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              title={tr.tvWidgetTooltip}
            >
              <span>TV Widget</span>
            </button>
          </div>

          <div className="flex items-center p-0.5 rounded-lg border border-border-color bg-primary/40 text-[11px] max-w-full overflow-x-auto">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => setIntervalState(tf.id)}
                className={`px-2 py-1 rounded-md font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  interval === tf.id
                    ? theme === 'light'
                      ? 'bg-zinc-900 text-white'
                      : 'bg-white text-zinc-950 font-medium'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAutoLive((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-border-color text-[11px] text-text-secondary hover:text-text-primary transition-colors"
            title={autoLive ? tr.pauseAutoTooltip : tr.resumeAutoTooltip}
          >
            {autoLive ? <Pause size={11} /> : <Play size={11} />}
            <span>{autoLive ? 'Live' : tr.pauseText}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReloadNonce((n) => n + 1);
              setWidgetLoaded(false);
              void fetchLiveQuote();
            }}
            className="p-1.5 rounded-lg border border-border-color text-text-secondary hover:text-text-primary transition-colors"
            title={tr.refreshTooltip}
          >
            <RefreshCw size={13} className={quoteLoading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={() => setShowLinkPanel((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showLinkPanel || linkedLayoutId || linkedSymbolOverride
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                : 'border-border-color text-text-secondary hover:text-text-primary'
            }`}
            title="Link TradingView URL & indicators"
          >
            <Link2 size={12} />
            <span>{linkedLayoutId ? `TV ${linkedLayoutId.slice(0, 6)}` : 'Link TV'}</span>
          </button>

          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-color text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap shrink-0"
            title={tr.openTvTooltip}
          >
            <span>TradingView</span>
            <ExternalLink size={11} />
          </a>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-1.5 border transition-colors text-[11px] font-medium ${
              isPixelTheme
                ? isFullscreen
                  ? 'rounded-none border-2 border-[#facc15] bg-[#facc15] text-[#0f0f1b] font-bold'
                  : 'rounded-none border-2 border-[#4ade80]/70 bg-[#1e1e2e] text-[#4ade80] hover:border-[#facc15]'
                : isFullscreen
                ? theme === 'light'
                  ? 'rounded-lg bg-zinc-900 text-white border-zinc-900'
                  : 'rounded-lg bg-white text-zinc-950 border-white'
                : 'rounded-lg border-border-color text-text-secondary hover:text-text-primary'
            }`}
            title={isFullscreen ? getUiExtras(language).charts.tooltipExitFullscreen : getUiExtras(language).charts.tooltipFullscreen}
            aria-label={isFullscreen ? getUiExtras(language).common.exitFullscreen : getUiExtras(language).common.fullscreen}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {isFullscreen && <span>{getUiExtras(language).common.exitFullscreen}</span>}
          </button>
        </div>
      </div>

      {/* Minimalist TradingView Link & Custom Indicators Bar */}
      {showLinkPanel && (
        <div
          data-testid="tv-link-indicators-bar"
          className="rounded-lg border border-border-color bg-primary/30 p-2.5 space-y-2 text-[11px]"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyTradingViewLink();
              }}
              placeholder="Paste TradingView chart URL or symbol (e.g. https://www.tradingview.com/chart/AbCd1234/ or BINANCE:BTCUSDT)"
              className="flex-1 min-w-[200px] px-2.5 py-1 rounded border border-border-color bg-secondary/40 text-[11px] text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-emerald-500/60"
            />
            <button
              type="button"
              onClick={handleApplyTradingViewLink}
              className="px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 font-medium"
            >
              Link
            </button>
            {(linkedSymbolOverride || linkedLayoutId || linkedExternalUrl) && (
              <button
                type="button"
                onClick={handleClearTradingViewLink}
                className="px-2 py-1 rounded border border-border-color text-text-secondary hover:text-text-primary"
              >
                Reset
              </button>
            )}
          </div>
          {linkNotice && (
            <div className={`text-[10px] ${linkNotice.ok ? 'text-text-secondary' : 'text-rose-400'}`}>
              {linkNotice.text}
            </div>
          )}
          <div className="text-[10px] text-text-secondary/80">
            Dán URL biểu đồ hoặc mã TradingView để mở trực tiếp trên widget. Toàn bộ {MAX_TV_INDICATORS} chỉ báo có thể chọn ngay trên thanh tìm kiếm phía trên biểu đồ.
          </div>
        </div>
      )}

      {/* Capital & Profit Target Planner Bar (minimalist localStorage) */}
      <div
        data-testid="tv-capital-goal-bar"
        className="rounded-lg border border-border-color bg-primary/25 px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] text-text-secondary">Vốn ($):</span>
          <input
            type="number"
            min="0.1"
            step="0.5"
            data-testid="tv-capital-input"
            value={capitalInput}
            onChange={(e) => setCapitalInput(e.target.value)}
            className="w-16 px-1.5 py-0.5 rounded border border-border-color bg-secondary/40 font-mono text-[11px] text-text-primary focus:outline-none focus:border-blue-500/60"
          />
          <span className="text-[10px] text-text-secondary">Mục tiêu lãi ($):</span>
          <input
            type="number"
            min="0.05"
            step="0.25"
            data-testid="tv-target-profit-input"
            value={targetProfitInput}
            onChange={(e) => setTargetProfitInput(e.target.value)}
            className="w-16 px-1.5 py-0.5 rounded border border-border-color bg-secondary/40 font-mono text-[11px] text-text-primary focus:outline-none focus:border-blue-500/60"
          />
        </div>
        {(() => {
          const plan = computeCapitalGoalPlan({
            capitalUsd: parseFloat(capitalInput),
            targetProfitUsd: parseFloat(targetProfitInput),
            entryPrice: effectiveEntry,
            stopLossPrice: effectiveSl,
            takeProfitPrice: effectiveTp1,
          });
          return (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-text-secondary">
              {plan.valid ? (
                <>
                  <span className="text-text-primary">
                    Cần +{plan.requiredReturnPct.toFixed(plan.requiredReturnPct >= 100 ? 0 : 1)}%
                  </span>
                  {plan.tpProfitUsd !== null && plan.slLossUsd !== null && (
                    <span>
                      TP: +${plan.tpProfitUsd.toFixed(2)} · SL: -${plan.slLossUsd.toFixed(2)}
                    </span>
                  )}
                  {plan.estimatedWinsAtTp !== null && (
                    <span>~{plan.estimatedWinsAtTp} lệnh thắng</span>
                  )}
                </>
              ) : (
                <span>{plan.note}</span>
              )}
              {reanalyzeInterval !== 'off' && (
                <span data-testid="tv-short-horizon-summary" className="text-blue-400">
                  Auto {reanalyzeInterval}{lastReanalyzeAt ? ` · ${lastReanalyzeAt}` : ''}
                </span>
              )}
            </div>
          );
        })()}
      </div>

      {/* Minimalist Reminder / Periodic Auto-Message Bar (5m min .. 1d max) */}
      <div
        data-testid="tv-reminder-bar"
        className="rounded-lg border border-border-color bg-primary/20 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-text-secondary font-medium">Gửi định kỳ & phân tích lại (5p–1 ngày):</span>
          {[
            { mins: 5, label: '5p' },
            { mins: 15, label: '15p' },
            { mins: 30, label: '30p' },
            { mins: 60, label: '1h' },
            { mins: 120, label: '2h' },
            { mins: 240, label: '4h' },
            { mins: 720, label: '12h' },
            { mins: 1440, label: '1d' },
          ].map((preset) => {
            const active =
              reminderSchedule?.enabled && reminderSchedule.intervalMinutes === preset.mins;
            return (
              <button
                key={preset.mins}
                type="button"
                data-testid={`tv-remind-preset-${preset.mins}`}
                onClick={() => {
                  const sched = scheduleTvReminder({
                    symbol: resolved.tvSymbol,
                    displaySymbol: quote?.display || parsed?.title || resolved.tvSymbol,
                    intervalMinutes: preset.mins,
                    previousPrice: quote?.price ?? null,
                    previousBias: quote?.algo124?.weightedBias || quote?.structuredSignal?.action || null,
                  });
                  setReminderSchedule(sched);
                  setCustomRemindInput(String(preset.mins));
                }}
                className={`px-1.5 py-0.5 rounded border font-mono transition-colors ${
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                    : 'border-border-color text-text-secondary hover:text-text-primary'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <input
            type="number"
            min={MIN_TV_REMINDER_MINUTES}
            max={MAX_TV_REMINDER_MINUTES}
            value={customRemindInput}
            onChange={(e) => setCustomRemindInput(e.target.value)}
            aria-label="Số phút nhắc"
            className="w-14 px-1.5 py-0.5 rounded border border-border-color bg-secondary/40 font-mono text-[10px] text-text-primary focus:outline-none focus:border-emerald-500/60"
          />
          <button
            type="button"
            data-testid="tv-remind-custom-btn"
            onClick={() => {
              const raw = parseFloat(customRemindInput);
              const safe = clampTvReminderMinutes(Number.isFinite(raw) ? raw : 30);
              setCustomRemindInput(String(safe));
              const sched = scheduleTvReminder({
                symbol: resolved.tvSymbol,
                displaySymbol: quote?.display || parsed?.title || resolved.tvSymbol,
                intervalMinutes: safe,
                previousPrice: quote?.price ?? null,
                previousBias: quote?.algo124?.weightedBias || quote?.structuredSignal?.action || null,
              });
              setReminderSchedule(sched);
            }}
            className="px-2 py-0.5 rounded border border-border-color bg-secondary/40 font-mono text-text-primary hover:bg-secondary/70"
          >
            Hẹn
          </button>
        </div>
        <div className="flex items-center gap-2 font-mono text-text-secondary">
          {reminderSchedule?.enabled ? (
            <>
              <span data-testid="tv-reminder-status" className="text-emerald-400">
                Hẹn {formatTvReminderDuration(reminderSchedule.intervalMinutes, true)} · lúc{' '}
                {new Date(reminderSchedule.nextRunAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <button
                type="button"
                data-testid="tv-remind-off-btn"
                onClick={() => {
                  clearTvReminderSchedule();
                  setReminderSchedule(null);
                }}
                className="px-1.5 py-0.5 rounded border border-border-color text-text-secondary hover:text-rose-400"
              >
                Tắt
              </button>
            </>
          ) : (
            <span>Chưa hẹn (tối thiểu 30p · tối đa 1 ngày)</span>
          )}
        </div>
      </div>

      {/* Real-time BUY/SELL + Entry / SL / TP1 / TP2 bar */}
      {hasSignalPanel && (
        <div className="rounded-lg border border-border-color bg-primary/35 p-2.5 sm:p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold font-mono tracking-tight ${sigBadge.tone}`}
              >
                {sigBadge.text}
              </span>
              {effectiveDecision === 'STAND_ASIDE' && (
                <span className="text-[11px] font-mono tabular-nums text-amber-400/90">
                  Ref: {effectiveRefDir} · {effectiveRiskPct.toFixed(2)}% (0 live)
                </span>
              )}
              {meta && (
                <>
                  <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                    P(Up) {(meta.pUp <= 1 ? meta.pUp * 100 : meta.pUp).toFixed(0)}% · P(Down){' '}
                    {(meta.pDown <= 1 ? meta.pDown * 100 : meta.pDown).toFixed(0)}% · P(Neutral){' '}
                    {(meta.pNeutral <= 1 ? meta.pNeutral * 100 : meta.pNeutral).toFixed(0)}%
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                    E[R] {meta.expectedReturnPct >= 0 ? '+' : ''}
                    {meta.expectedReturnPct.toFixed(2)}%
                  </span>
                </>
              )}
              {typeof quote?.tradingViewRecommend === 'number' && (
                <span className="text-[11px] font-mono tabular-nums text-text-secondary">
                  TV Tech: {quote.tradingViewRecommend.toFixed(2)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !showArena;
                  setShowArena(next);
                  if (next && !arenaData && !arenaLoading) {
                    void runArena10x200(arenaSeed);
                  }
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-border-color text-[11px] font-mono text-text-secondary hover:text-text-primary transition-colors"
              >
                <span>Arena 10×200</span>
                {showArena ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
              <button
                type="button"
                onClick={() => setShowQuant((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] text-text-secondary hover:text-text-primary transition-colors"
              >
                <span>{tr.title6Tier}</span>
                {showQuant ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            </div>
          </div>

          {clientTcnForecast && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-text-secondary border-t border-border-color/60 pt-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="font-semibold text-text-primary">TCN Client ({clientTcnForecast.weightMeta.version})</span>
                <span
                  className={
                    clientTcnForecast.shortTermTrend === 'BULLISH'
                      ? 'text-emerald-400 font-medium'
                      : clientTcnForecast.shortTermTrend === 'BEARISH'
                      ? 'text-rose-400 font-medium'
                      : 'text-text-secondary font-medium'
                  }
                >
                  {clientTcnForecast.shortTermHorizon}: {clientTcnForecast.shortTermTrend} ({clientTcnForecast.directionScore >= 0 ? '+' : ''}
                  {clientTcnForecast.directionScore.toFixed(2)})
                </span>
                <span>
                  P(↑/↓/—) {(clientTcnForecast.pUp * 100).toFixed(0)}%/{(clientTcnForecast.pDown * 100).toFixed(0)}%/
                  {(clientTcnForecast.pNeutral * 100).toFixed(0)}%
                </span>
                <span>
                  {tr.expectedDelta} {clientTcnForecast.expectedMovePct >= 0 ? '+' : ''}
                  {clientTcnForecast.expectedMovePct.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span>
                  {clientTcnForecast.inferenceTimeMs.toFixed(2)}ms ·{' '}
                  {(clientTcnForecast.weightMeta.payloadBytes / 1024).toFixed(1)}KB · {clientTcnForecast.weightMeta.source}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void loadClientTcnWeights(true).then((loaded) => setTcnWeights(loaded));
                  }}
                  className="px-1.5 py-0.5 rounded border border-border-color hover:text-text-primary transition-colors font-sans"
                  title={tr.syncWeightsTooltip}
                >
                  Sync weights
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] font-mono tabular-nums">
            <div className="rounded border border-border-color/70 px-2 py-1.5">
              <div className="text-[10px] text-text-secondary">Entry</div>
              <div className="font-semibold text-text-primary">{formatPrice(effectiveEntry, quote?.currency)}</div>
            </div>
            <div className="rounded border border-rose-500/25 px-2 py-1.5">
              <div className="text-[10px] text-rose-400">Stop Loss (SL)</div>
              <div className="font-semibold text-rose-400">{formatPrice(effectiveSl, quote?.currency)}</div>
            </div>
            <div className="rounded border border-emerald-500/25 px-2 py-1.5">
              <div className="text-[10px] text-emerald-400">Take Profit 1</div>
              <div className="font-semibold text-emerald-400">{formatPrice(effectiveTp1, quote?.currency)}</div>
            </div>
            <div className="rounded border border-emerald-500/25 px-2 py-1.5">
              <div className="text-[10px] text-emerald-400">Take Profit 2</div>
              <div className="font-semibold text-emerald-400">{formatPrice(effectiveTp2, quote?.currency)}</div>
            </div>
            <div className="rounded border border-border-color/70 px-2 py-1.5">
              <div className="text-[10px] text-text-secondary">{tr.rrRatio}</div>
              <div className="font-semibold text-text-primary">
                {effectiveRr ? `1 : ${effectiveRr.toFixed(2)}` : '—'}
              </div>
            </div>
            <div className="rounded border border-border-color/70 px-2 py-1.5">
              <div className="text-[10px] text-text-secondary">Risk / Kelly</div>
              <div className="font-semibold text-text-primary">
                {effectiveRiskPct.toFixed(2)}% / {effectiveKellyPct.toFixed(2)}%
              </div>
            </div>
          </div>

          {/* Expandable 6-tier quantitative breakdown */}
          {showQuant && quote?.quantAnalysis && (
            <div className="pt-2 border-t border-border-color/70 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded border border-border-color/70 p-2 space-y-1">
                <div className="font-semibold text-text-primary">1. Price Action & Multi-Timeframe</div>
                <div className="text-text-secondary font-mono tabular-nums">
                  {tr.structureLabel} {quote.quantAnalysis.tier1_priceAction?.structureTrend} ·{' '}
                  {quote.quantAnalysis.tier1_priceAction?.lastStructureEvent} · MTF:{' '}
                  {quote.quantAnalysis.tier1_priceAction?.multiTimeframe?.alignment}
                </div>
                <div className="text-text-secondary font-mono tabular-nums">
                  {tr.dynamicSR} {formatPrice(quote.quantAnalysis.tier1_priceAction?.dynamicSupport, quote?.currency)} /{' '}
                  {formatPrice(quote.quantAnalysis.tier1_priceAction?.dynamicResistance, quote?.currency)} · FVG:{' '}
                  {quote.quantAnalysis.tier1_priceAction?.activeFvgs?.length ?? 0} · Sweeps:{' '}
                  {quote.quantAnalysis.tier1_priceAction?.liquiditySweeps?.length ?? 0}
                </div>
              </div>

              <div className="rounded border border-border-color/70 p-2 space-y-1">
                <div className="font-semibold text-text-primary">2. Quantitative (Kalman / GARCH / Hurst / OU)</div>
                <div className="text-text-secondary font-mono tabular-nums">
                  Regime: {quote.quantAnalysis.tier2_quantitative?.regime} · Hurst:{' '}
                  {quote.quantAnalysis.tier2_quantitative?.hurstExponent?.toFixed(2) ?? '—'} · Half-Life:{' '}
                  {quote.quantAnalysis.tier2_quantitative?.meanReversionHalfLifeBars ?? '—'} {tr.candles}
                </div>
                <div className="text-text-secondary font-mono tabular-nums">
                  Kalman: {formatPrice(quote.quantAnalysis.tier2_quantitative?.kalmanPrice, quote?.currency)} · GARCH Vol:{' '}
                  {quote.quantAnalysis.tier2_quantitative?.garchAnnualizedVolPct?.toFixed(1) ?? '—'}% · GK Vol:{' '}
                  {quote.quantAnalysis.tier2_quantitative?.garmanKlassVolPct?.toFixed(1) ?? '—'}%
                </div>
              </div>

              <div className="rounded border border-border-color/70 p-2 space-y-1">
                <div className="font-semibold text-text-primary">3. Order Flow / Microstructure</div>
                <div className="text-text-secondary font-mono tabular-nums">
                  VWAP: {formatPrice(quote.quantAnalysis.tier3_microstructure?.vwap, quote?.currency)} · POC:{' '}
                  {formatPrice(quote.quantAnalysis.tier3_microstructure?.poc, quote?.currency)} (VAL/H:{' '}
                  {formatPrice(quote.quantAnalysis.tier3_microstructure?.val, quote?.currency)}–
                  {formatPrice(quote.quantAnalysis.tier3_microstructure?.vah, quote?.currency)})
                </div>
                <div className="text-text-secondary font-mono tabular-nums">
                  {quote.quantAnalysis.tier3_microstructure?.orderBookStatus === 'live_l2_depth'
                    ? `OBI: ${quote.quantAnalysis.tier3_microstructure?.obi?.toFixed(2)} (${quote.quantAnalysis.tier3_microstructure?.bidAskImbalancePct?.toFixed(1)}%) · Spread: ${quote.quantAnalysis.tier3_microstructure?.spreadBps?.toFixed(1)} bps · Kyle λ: ${quote.quantAnalysis.tier3_microstructure?.kylesLambdaBpsPer100k ?? '—'}`
                    : `CVD: ${quote.quantAnalysis.tier3_microstructure?.cvdTrend} · Kyle λ: ${quote.quantAnalysis.tier3_microstructure?.kylesLambdaBpsPer100k ?? '—'} bps/100k (${tr.l2HiddenFree})`}
                </div>
              </div>

              <div className="rounded border border-border-color/70 p-2 space-y-1">
                <div className="font-semibold text-text-primary">4–6. Deep Learning (Client TCN / PatchTST / Transformer) & RL</div>
                <div className="text-text-secondary font-mono tabular-nums">
                  Heads: TCN {(clientTcnForecast?.directionScore ?? quote.quantAnalysis.tier4_deepLearningPipeline?.modelHeads?.tcnScore)?.toFixed(2) ?? '—'} ·
                  PatchTST {quote.quantAnalysis.tier4_deepLearningPipeline?.modelHeads?.patchTstScore?.toFixed(2) ?? '—'} ·
                  Transformer {quote.quantAnalysis.tier4_deepLearningPipeline?.modelHeads?.transformerScore?.toFixed(2) ?? '—'}
                </div>
                {clientTcnForecast && (
                  <div className="text-text-secondary font-mono tabular-nums">
                    TCN Dilation Norm (d1/d2/d4): {clientTcnForecast.layerActivations.d1Norm.toFixed(2)} /{' '}
                    {clientTcnForecast.layerActivations.d2Norm.toFixed(2)} /{' '}
                    {clientTcnForecast.layerActivations.d4Norm.toFixed(2)} · Client OOS:{' '}
                    {clientTcnForecast.rollingHitRatePct !== null
                      ? `${clientTcnForecast.rollingHitRatePct.toFixed(1)}% (${clientTcnForecast.rollingSampleCount})`
                      : '—'}
                  </div>
                )}
                <div className="text-text-secondary font-mono tabular-nums">
                  RL ({quote.quantAnalysis.tier5_reinforcementLearning?.policyFamily}):{' '}
                  {quote.quantAnalysis.tier5_reinforcementLearning?.recommendedAction} · {tr.confidence}{' '}
                  {quote.quantAnalysis.tier5_reinforcementLearning?.convictionPct?.toFixed(0)}% · OOS:{' '}
                  {(quote.quantAnalysis.tier4_deepLearningPipeline?.outOfSampleValidation || [])
                    .slice(0, 3)
                    .map((s) => `${s.school.split(' ')[0]}:${(s.hitRate * 100).toFixed(0)}%`)
                    .join(' ')}
                </div>
              </div>
            </div>
          )}
          {/* Collapsible 10-Exchange × 200-Round Virtual TradingView Arena */}
          {showArena && (
            <div className="pt-2 border-t border-border-color/70 space-y-2 text-[11px] font-mono tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-text-secondary">
                  <span className="font-semibold text-text-primary font-sans">Virtual Arena (10 Exchanges · 200 Rounds)</span>
                  {arenaData && (
                    <>
                      <span className={arenaData.passedTarget ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                        {arenaData.netProfitUsd >= 0 ? '+' : ''}${arenaData.netProfitUsd.toFixed(2)} / ${arenaData.targetProfitUsd} ({arenaData.passedTarget ? 'PASS' : 'MISS'})
                      </span>
                      <span>Win {arenaData.winRatePct.toFixed(1)}% ({arenaData.takenRounds}/{arenaData.totalRounds})</span>
                      <span>Stake ${arenaData.minStakeUsd}–${arenaData.maxUsedStakeUsd} (avg ${arenaData.avgStakeUsd.toFixed(2)})</span>
                      <span>DD ${arenaData.maxDrawdownUsd.toFixed(2)}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  disabled={arenaLoading}
                  onClick={() => {
                    const nextSeed = arenaSeed + 1;
                    setArenaSeed(nextSeed);
                    void runArena10x200(nextSeed);
                  }}
                  className="px-2 py-0.5 rounded border border-border-color text-[10px] text-text-secondary hover:text-text-primary disabled:opacity-50 font-sans"
                >
                  {arenaLoading ? '...' : 'Run 200'}
                </button>
              </div>
              {arenaError && <div className="text-rose-400">{arenaError}</div>}
              {arenaData && (
                <>
                  {arenaData.confidenceMetrics && arenaData.predictionBounds && (
                    <div
                      data-testid="arena-confidence-metrics"
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5 rounded border border-border-color/60 text-[10px] text-text-secondary"
                    >
                      <span
                        className={
                          arenaData.confidenceMetrics.confidenceTier === 'HIGH'
                            ? 'text-emerald-400 font-semibold'
                            : arenaData.confidenceMetrics.confidenceTier === 'MODERATE'
                              ? 'text-amber-400 font-semibold'
                              : 'text-rose-400 font-semibold'
                        }
                      >
                        CONF: {arenaData.confidenceMetrics.confidenceTier}
                      </span>
                      <span>
                        CI95% {arenaData.confidenceMetrics.wilson95LowPct.toFixed(1)}–{arenaData.confidenceMetrics.wilson95HighPct.toFixed(1)}%
                      </span>
                      <span>Brier {arenaData.confidenceMetrics.brierScore.toFixed(3)}</span>
                      <span>EV {arenaData.confidenceMetrics.expectancyUsd >= 0 ? '+' : ''}${arenaData.confidenceMetrics.expectancyUsd.toFixed(2)}</span>
                      <span>Gap {arenaData.confidenceMetrics.calibrationGapPct.toFixed(1)}%</span>
                      <span>
                        TP/SL/TO {arenaData.predictionBounds.tpHitCount}/{arenaData.predictionBounds.slHitCount}/{arenaData.predictionBounds.timeoutCount}
                      </span>
                      <span>
                        Bounds E:{arenaData.predictionBounds.entryBoundHitRatePct.toFixed(0)}% · X:{arenaData.predictionBounds.exitBoundHitRatePct.toFixed(0)}%
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {arenaData.exchanges.map((ex) => {
                      const isSelectedEx =
                        (selectedArenaExchangeId || arenaData.exchanges[0]?.id) === ex.id;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            setSelectedArenaExchangeId(ex.id);
                            const exRounds = arenaData.rounds.filter(
                              (rd) => rd.exchange === ex.exchange
                            );
                            const picked =
                              [...exRounds].reverse().find((rd) => rd.action !== 'SKIP') ||
                              exRounds[exRounds.length - 1];
                            setSelectedArenaGlobalRound(picked ? picked.globalRound : null);
                            setArenaSlAdjustPct(null);
                            setArenaTpAdjustPct(null);
                          }}
                          className={`text-left rounded border px-2 py-1 space-y-0.5 transition-colors ${
                            isSelectedEx
                              ? 'border-emerald-500/60 bg-emerald-500/10'
                              : 'border-border-color/60 hover:border-border-color'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-text-primary truncate">{ex.symbol}</span>
                            <span className={ex.netPnlUsd >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                              {ex.netPnlUsd >= 0 ? '+' : ''}${ex.netPnlUsd.toFixed(1)}
                            </span>
                          </div>
                          <div className="text-[10px] text-text-secondary">
                            {ex.takenTrades}/{ex.roundsCount} · {ex.winRatePct.toFixed(0)}%W
                            {ex.winRateCiLowPct !== undefined && ex.winRateCiHighPct !== undefined
                              ? ` (${ex.winRateCiLowPct.toFixed(0)}–${ex.winRateCiHighPct.toFixed(0)}%)`
                              : ''}
                            {' · '}${ex.avgStakeUsd.toFixed(1)}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Risk-Reward (R:R) Overlay Chart for Selected Arena Exchange / Round */}
                  {(() => {
                    const activeEx =
                      arenaData.exchanges.find((e) => e.id === selectedArenaExchangeId) ||
                      arenaData.exchanges[0];
                    if (!activeEx) return null;
                    const exRounds = arenaData.rounds.filter((rd) => rd.exchange === activeEx.exchange);
                    const activeRound =
                      arenaData.rounds.find((rd) => rd.globalRound === selectedArenaGlobalRound) ||
                      [...exRounds].reverse().find((rd) => rd.action !== 'SKIP') ||
                      exRounds[exRounds.length - 1];
                    const exCandles = activeEx.candles || [];
                    if (!activeRound || exCandles.length < 4) return null;

                    const isBuy = activeRound.action !== 'SELL';
                    const entry = activeRound.entry;
                    const baseSlDistPct =
                      entry > 0 ? Math.max(0.05, Math.abs(entry - activeRound.stopLoss) / entry * 100) : 1;
                    const baseTpDistPct =
                      entry > 0 ? Math.max(0.05, Math.abs(activeRound.takeProfit - entry) / entry * 100) : 1;
                    const slDistPct = arenaSlAdjustPct !== null ? arenaSlAdjustPct : baseSlDistPct;
                    const tpDistPct = arenaTpAdjustPct !== null ? arenaTpAdjustPct : baseTpDistPct;

                    const adjSl = isBuy
                      ? entry * (1 - slDistPct / 100)
                      : entry * (1 + slDistPct / 100);
                    const adjTp = isBuy
                      ? entry * (1 + tpDistPct / 100)
                      : entry * (1 - tpDistPct / 100);
                    const adjRr = slDistPct > 0 ? tpDistPct / slDistPct : 0;
                    const riskUsd = activeRound.stakeUsd * (slDistPct / 100);
                    const rewardUsd = activeRound.stakeUsd * (tpDistPct / 100);

                    const priceCandidates: number[] = [entry, adjSl, adjTp];
                    if (typeof activeRound.predictedExitLow === 'number') priceCandidates.push(activeRound.predictedExitLow);
                    if (typeof activeRound.predictedExitHigh === 'number') priceCandidates.push(activeRound.predictedExitHigh);
                    if (typeof activeRound.exitPrice === 'number') priceCandidates.push(activeRound.exitPrice);
                    const sliceBars = exCandles.slice(-42);
                    for (const b of sliceBars) {
                      priceCandidates.push(b.low, b.high);
                    }
                    const minP = Math.min(...priceCandidates);
                    const maxP = Math.max(...priceCandidates);
                    const padP = Math.max(1e-6, (maxP - minP) * 0.1);
                    const domMin = minP - padP;
                    const domMax = maxP + padP;

                    const rrW = 680;
                    const rrH = 210;
                    const rrM = { top: 14, right: 72, bottom: 20, left: 8 };
                    const rrInnerW = rrW - rrM.left - rrM.right;
                    const rrInnerH = rrH - rrM.top - rrM.bottom;
                    const candleZoneW = rrInnerW * 0.72;
                    const boxX = candleZoneW + 4;
                    const boxW = rrInnerW - candleZoneW - 4;
                    const yMap = d3.scaleLinear().domain([domMin, domMax]).range([rrInnerH, 0]);
                    const stepW = candleZoneW / Math.max(1, sliceBars.length);
                    const cBodyW = Math.max(2, Math.min(8, stepW * 0.62));

                    const yEntry = yMap(entry);
                    const ySl = yMap(adjSl);
                    const yTp = yMap(adjTp);
                    const hasExitBounds =
                      typeof activeRound.predictedExitLow === 'number' &&
                      typeof activeRound.predictedExitHigh === 'number';
                    const exitBoundsYTop = hasExitBounds ? yMap(Math.max(activeRound.predictedExitLow as number, activeRound.predictedExitHigh as number)) : 0;
                    const exitBoundsYBot = hasExitBounds ? yMap(Math.min(activeRound.predictedExitLow as number, activeRound.predictedExitHigh as number)) : 0;
                    const hasExitDot = typeof activeRound.exitPrice === 'number';
                    const fmtLvl = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(2) : Math.abs(v) >= 1 ? v.toFixed(3) : v.toFixed(5));

                    return (
                      <div
                        data-testid="arena-rr-overlay"
                        className="rounded border border-border-color/70 bg-primary/25 p-2 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-text-secondary">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            <span className="font-semibold text-text-primary">
                              {activeEx.symbol} · Round #{activeRound.globalRound} ({activeRound.action})
                            </span>
                            <span className="text-emerald-400 font-semibold">
                              R:R 1:{adjRr.toFixed(2)}
                            </span>
                            <span>
                              Risk ${riskUsd.toFixed(2)} ({slDistPct.toFixed(2)}%)
                            </span>
                            <span>
                              Reward ${rewardUsd.toFixed(2)} ({tpDistPct.toFixed(2)}%)
                            </span>
                            <span>Exit: {activeRound.exitReason}</span>
                          </div>
                          {(arenaSlAdjustPct !== null || arenaTpAdjustPct !== null) && (
                            <button
                              type="button"
                              onClick={() => {
                                setArenaSlAdjustPct(null);
                                setArenaTpAdjustPct(null);
                              }}
                              className="px-1.5 py-0.5 rounded border border-border-color text-[10px] hover:text-text-primary"
                            >
                              Reset R:R
                            </button>
                          )}
                        </div>

                        <div className="w-full overflow-x-auto">
                          <svg viewBox={`0 0 ${rrW} ${rrH}`} className="w-full h-auto min-w-[420px]">
                            <g transform={`translate(${rrM.left},${rrM.top})`}>
                              {yMap.ticks(4).map((tk) => (
                                <g key={tk} transform={`translate(0,${yMap(tk)})`}>
                                  <line x1={0} x2={rrInnerW} stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" />
                                  <text x={rrInnerW + 5} dy="0.32em" fontSize={9} fill="#94a3b8">
                                    {fmtLvl(tk)}
                                  </text>
                                </g>
                              ))}

                              {/* Predicted Exit Bounds band */}
                              {hasExitBounds && (
                                <rect
                                  x={boxX}
                                  y={Math.min(exitBoundsYTop, exitBoundsYBot)}
                                  width={boxW}
                                  height={Math.max(2, Math.abs(exitBoundsYBot - exitBoundsYTop))}
                                  fill="#38bdf8"
                                  fillOpacity={0.08}
                                  stroke="#38bdf8"
                                  strokeOpacity={0.45}
                                  strokeDasharray="3 2"
                                />
                              )}

                              {/* Shaded Reward (emerald) & Risk (rose) zones */}
                              <rect
                                x={boxX}
                                y={Math.min(yEntry, yTp)}
                                width={boxW}
                                height={Math.max(2, Math.abs(yTp - yEntry))}
                                fill="#10b981"
                                fillOpacity={0.16}
                              />
                              <rect
                                x={boxX}
                                y={Math.min(yEntry, ySl)}
                                width={boxW}
                                height={Math.max(2, Math.abs(ySl - yEntry))}
                                fill="#f43f5e"
                                fillOpacity={0.16}
                              />

                              {/* Candles */}
                              {sliceBars.map((b, i) => {
                                const cx = i * stepW + stepW / 2;
                                const bull = b.close >= b.open;
                                const col = bull ? '#10b981' : '#ef4444';
                                return (
                                  <g key={`${b.date}-${i}`}>
                                    <line x1={cx} x2={cx} y1={yMap(b.high)} y2={yMap(b.low)} stroke={col} strokeWidth={1} />
                                    <rect
                                      x={cx - cBodyW / 2}
                                      y={Math.min(yMap(b.open), yMap(b.close))}
                                      width={cBodyW}
                                      height={Math.max(1.5, Math.abs(yMap(b.close) - yMap(b.open)))}
                                      fill={col}
                                      fillOpacity={0.85}
                                    />
                                  </g>
                                );
                              })}

                              {/* Horizontal Entry / TP / SL lines */}
                              <line x1={0} x2={rrInnerW} y1={yEntry} y2={yEntry} stroke="#e2e8f0" strokeWidth={1} strokeDasharray="4 3" />
                              <line x1={boxX} x2={rrInnerW} y1={yTp} y2={yTp} stroke="#10b981" strokeWidth={1.25} />
                              <line x1={boxX} x2={rrInnerW} y1={ySl} y2={ySl} stroke="#f43f5e" strokeWidth={1.25} />

                              <text x={boxX + 4} y={yEntry - 3} fontSize={8.5} fill="#e2e8f0">
                                E {fmtLvl(entry)}
                              </text>
                              <text x={boxX + 4} y={Math.max(9, yTp + (isBuy ? 9 : -3))} fontSize={8.5} fill="#10b981">
                                TP {fmtLvl(adjTp)}
                              </text>
                              <text x={boxX + 4} y={Math.min(rrInnerH - 3, ySl + (isBuy ? -3 : 9))} fontSize={8.5} fill="#f43f5e">
                                SL {fmtLvl(adjSl)}
                              </text>

                              {/* Actual Exit Marker */}
                              {hasExitDot && (
                                <circle
                                  cx={boxX + boxW * 0.65}
                                  cy={yMap(activeRound.exitPrice as number)}
                                  r={3.8}
                                  fill={activeRound.pnlUsd > 0 ? '#10b981' : activeRound.pnlUsd < 0 ? '#f43f5e' : '#f59e0b'}
                                  stroke="#09090b"
                                  strokeWidth={1}
                                />
                              )}

                              <text x={boxX + boxW / 2} y={rrInnerH + 13} textAnchor="middle" fontSize={8.5} fill="#94a3b8">
                                R:R Overlay & Bounds
                              </text>
                              <text x={candleZoneW / 2} y={rrInnerH + 13} textAnchor="middle" fontSize={8.5} fill="#94a3b8">
                                Last {sliceBars.length} bars
                              </text>
                            </g>
                          </svg>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] text-text-secondary">
                          <label className="flex items-center gap-2">
                            <span className="w-16 shrink-0 text-rose-400">SL {slDistPct.toFixed(2)}%</span>
                            <input
                              type="range"
                              min={0.2}
                              max={8}
                              step={0.1}
                              value={Math.min(8, Math.max(0.2, slDistPct))}
                              onChange={(e) => setArenaSlAdjustPct(Number(e.target.value))}
                              className="w-full accent-rose-500 h-1"
                            />
                          </label>
                          <label className="flex items-center gap-2">
                            <span className="w-16 shrink-0 text-emerald-400">TP {tpDistPct.toFixed(2)}%</span>
                            <input
                              type="range"
                              min={0.2}
                              max={12}
                              step={0.1}
                              value={Math.min(12, Math.max(0.2, tpDistPct))}
                              onChange={(e) => setArenaTpAdjustPct(Number(e.target.value))}
                              className="w-full accent-emerald-500 h-1"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="max-h-36 overflow-y-auto rounded border border-border-color/60 divide-y divide-border-color/40">
                    {arenaData.rounds.slice(-20).reverse().map((rd) => {
                      const isPickedRd = selectedArenaGlobalRound === rd.globalRound;
                      return (
                        <button
                          key={rd.globalRound}
                          type="button"
                          onClick={() => {
                            const matchedEx = arenaData.exchanges.find((e) => e.exchange === rd.exchange);
                            if (matchedEx) setSelectedArenaExchangeId(matchedEx.id);
                            setSelectedArenaGlobalRound(rd.globalRound);
                            setArenaSlAdjustPct(null);
                            setArenaTpAdjustPct(null);
                          }}
                          className={`w-full text-left flex items-center justify-between gap-2 px-2 py-1 text-[10px] transition-colors ${
                            isPickedRd
                              ? 'bg-emerald-500/10 text-text-primary'
                              : 'text-text-secondary hover:bg-primary/40'
                          }`}
                        >
                          <span>#{rd.globalRound} {rd.exchange}</span>
                          <span className={rd.action === 'BUY' ? 'text-emerald-400' : rd.action === 'SELL' ? 'text-rose-400' : 'text-amber-400'}>
                            {rd.action} ${rd.stakeUsd}
                          </span>
                          <span className="hidden sm:inline truncate">
                            E:{rd.entry} SL:{rd.stopLoss} TP:{rd.takeProfit}
                            {rd.predictedExitLow !== undefined && rd.predictedExitHigh !== undefined
                              ? ` [X:${rd.predictedExitLow}–${rd.predictedExitHigh}]`
                              : ''}
                          </span>
                          <span>{rd.exitReason}</span>
                          <span className={rd.pnlUsd > 0 ? 'text-emerald-400' : rd.pnlUsd < 0 ? 'text-rose-400' : ''}>
                            {rd.pnlUsd >= 0 ? '+' : ''}${rd.pnlUsd.toFixed(1)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Minimalist Technical Indicators Snapshot (RSI, MACD, BB, EMA, ATR, Pivots) */}
      {quote && technicalSnapshot.hasAny && (
        <div
          data-testid="tv-technical-snapshot"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 rounded-lg border border-border-color/70 bg-primary/25 text-[11px] font-mono tabular-nums text-text-secondary"
        >
          {technicalSnapshot.rsi14 !== null && (
            <span>
              <span className="text-text-primary font-semibold">RSI(14):</span>{' '}
              <span
                className={
                  technicalSnapshot.rsiZone === 'overbought'
                    ? 'text-rose-400 font-medium'
                    : technicalSnapshot.rsiZone === 'oversold'
                    ? 'text-emerald-400 font-medium'
                    : 'text-text-primary'
                }
              >
                {technicalSnapshot.rsi14.toFixed(1)}
              </span>{' '}
              <span className="text-[10px]">
                (
                {technicalSnapshot.rsiZone === 'overbought'
                  ? 'Overbought'
                  : technicalSnapshot.rsiZone === 'oversold'
                  ? 'Oversold'
                  : 'Neutral'}
                )
              </span>
            </span>
          )}
          {technicalSnapshot.macd && (
            <span>
              <span className="text-text-primary font-semibold">MACD:</span>{' '}
              <span>
                {formatCompactOsc(technicalSnapshot.macd.macd)} / {formatCompactOsc(technicalSnapshot.macd.signal)}
              </span>{' '}
              <span
                className={
                  technicalSnapshot.macdCross === 'bullish'
                    ? 'text-emerald-400'
                    : technicalSnapshot.macdCross === 'bearish'
                    ? 'text-rose-400'
                    : 'text-text-secondary'
                }
              >
                ({formatCompactOsc(technicalSnapshot.macd.histogram)}{' '}
                {technicalSnapshot.macdCross === 'bullish'
                  ? 'Bullish'
                  : technicalSnapshot.macdCross === 'bearish'
                  ? 'Bearish'
                  : 'Flat'}
                )
              </span>
            </span>
          )}
          {technicalSnapshot.bollinger && (
            <span>
              <span className="text-text-primary font-semibold">BB(20,2):</span>{' '}
              <span>
                {formatPrice(technicalSnapshot.bollinger.lower, quote.currency)}–
                {formatPrice(technicalSnapshot.bollinger.upper, quote.currency)}
              </span>
              {technicalSnapshot.bollinger.percentB !== null && (
                <span className="text-[10px]">
                  {' '}
                  (%B {(technicalSnapshot.bollinger.percentB * 100).toFixed(0)}%)
                </span>
              )}
            </span>
          )}
          {(technicalSnapshot.ema9 !== null || technicalSnapshot.ema21 !== null) && (
            <span>
              <span className="text-text-primary font-semibold">EMA 9/21/50:</span>{' '}
              <span>
                {formatPrice(technicalSnapshot.ema9, quote.currency)} /{' '}
                {formatPrice(technicalSnapshot.ema21, quote.currency)} /{' '}
                {formatPrice(technicalSnapshot.ema50, quote.currency)}
              </span>
              <span className="text-[10px]"> · {technicalSnapshot.trend}</span>
            </span>
          )}
          {technicalSnapshot.atr14 !== null && (
            <span>
              <span className="text-text-primary font-semibold">ATR(14):</span>{' '}
              {formatPrice(technicalSnapshot.atr14, quote.currency)}
            </span>
          )}
          {technicalSnapshot.pivots && (
            <span>
              <span className="text-text-primary font-semibold">Pivot:</span>{' '}
              {formatPrice(technicalSnapshot.pivots.pivot, quote.currency)} · R1{' '}
              {formatPrice(technicalSnapshot.pivots.r1, quote.currency)} · S1{' '}
              {formatPrice(technicalSnapshot.pivots.s1, quote.currency)}
            </span>
          )}
        </div>
      )}

      {/* Searchable TradingView Indicator Bar (max 10) + Live Readout Strip */}
      <div
        ref={indicatorPickerRef}
        data-testid="tv-indicator-search-bar"
        className={`relative rounded-lg border p-2 space-y-2 text-[11px] ${
          theme === 'light'
            ? 'border-zinc-200 bg-zinc-50 text-zinc-900'
            : 'border-border-color bg-primary/30 text-text-primary'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={12}
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="text"
              data-testid="tv-indicator-search-input"
              value={indicatorSearchQuery}
              onFocus={() => setIndicatorDropdownOpen(true)}
              onChange={(e) => {
                setIndicatorSearchQuery(e.target.value);
                setIndicatorDropdownOpen(true);
              }}
              placeholder={`Tìm chỉ báo TradingView (vd: EMA, RSI, Bollinger, VWAP, Ichimoku...)`}
              className={`w-full pl-7 pr-6 py-1 rounded border text-[11px] focus:outline-none focus:border-emerald-500/60 ${
                theme === 'light'
                  ? 'border-zinc-300 bg-white text-zinc-900 placeholder:text-zinc-400'
                  : 'border-border-color bg-secondary/40 text-text-primary placeholder:text-text-secondary/60'
              }`}
            />
            {indicatorSearchQuery && (
              <button
                type="button"
                onClick={() => setIndicatorSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                aria-label="Clear search"
              >
                <X size={11} />
              </button>
            )}
          </div>
          <span
            data-testid="tv-indicator-count"
            className={`px-2 py-1 rounded border font-mono text-[10px] tabular-nums shrink-0 ${
              linkedIndicatorIds.length >= MAX_TV_INDICATORS
                ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-500'
                : theme === 'light'
                ? 'border-zinc-300 bg-white text-zinc-600'
                : 'border-border-color text-text-secondary'
            }`}
          >
            {linkedIndicatorIds.length}/{MAX_TV_INDICATORS}
          </span>
          <button
            type="button"
            data-testid="tv-indicator-apply-all"
            onClick={handleApplyAllIndicators}
            className={`px-2 py-1 rounded border font-mono text-[10px] shrink-0 transition-colors ${
              linkedIndicatorIds.length >= MAX_TV_INDICATORS
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                : theme === 'light'
                ? 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
                : 'border-border-color bg-secondary/40 text-text-primary hover:bg-secondary/70'
            }`}
          >
            Tất cả
          </button>
          {linkedIndicatorIds.length > 0 && (
            <button
              type="button"
              data-testid="tv-indicator-clear-all"
              onClick={handleClearAllIndicators}
              className={`px-2 py-1 rounded border font-mono text-[10px] shrink-0 transition-colors ${
                theme === 'light'
                  ? 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100'
                  : 'border-border-color bg-secondary/30 text-text-secondary hover:text-text-primary'
              }`}
            >
              Xóa
            </button>
          )}
          {quote?.algo124 && (
            <button
              type="button"
              data-testid="tv-algo124-toggle"
              onClick={() => setShowAlgo124((v) => !v)}
              className={`px-2 py-1 rounded border font-mono text-[10px] tabular-nums shrink-0 transition-colors ${
                showAlgo124
                  ? theme === 'light'
                    ? 'border-emerald-600/50 bg-emerald-50 text-emerald-700'
                    : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : theme === 'light'
                  ? 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
                  : 'border-border-color bg-secondary/40 text-text-primary hover:bg-secondary/70'
              }`}
              title={`Xem phân tích ${quote.algo124.total} thuật toán`}
            >
              {quote.algo124.total} TT · {quote.algo124.consensusScorePct}%
            </button>
          )}
        </div>
        <div className="text-[10px] text-text-secondary leading-snug">
          Đã hỗ trợ toàn bộ {TRADINGVIEW_INDICATOR_OPTIONS.length} chỉ báo chuẩn TradingView (@tv-basicstudies) trong phân tích AI & biểu đồ nến; khung nhúng TV hiển thị tối đa {MAX_TV_WIDGET_STUDIES} lớp ưu tiên để giữ rõ nến (script Pine riêng tư không chạy trong embed công khai).
        </div>

        {indicatorLimitHint && (
          <div className="text-[10px] text-amber-500">{indicatorLimitHint}</div>
        )}

        {/* Active removable chips (collapsed cleanly when > 8 active) */}
        {linkedIndicatorIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 max-h-24 overflow-y-auto">
            {(showAllIndicatorChips ? linkedIndicatorIds : linkedIndicatorIds.slice(0, 8)).map((id) => {
              const metaOpt = TRADINGVIEW_INDICATOR_OPTIONS.find((o) => o.id === id);
              const label = metaOpt?.label || id.toUpperCase();
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`tv-active-indicator-${id}`}
                  onClick={() => handleToggleLinkedIndicator(id)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors ${
                    theme === 'light'
                      ? 'border-emerald-600/40 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                  title={`Bỏ ${label}`}
                >
                  <span>{label}</span>
                  <X size={10} />
                </button>
              );
            })}
            {linkedIndicatorIds.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllIndicatorChips((v) => !v)}
                className="px-1.5 py-0.5 rounded border border-border-color text-[10px] font-mono text-text-secondary hover:text-text-primary"
              >
                {showAllIndicatorChips ? 'Thu gọn' : `+${linkedIndicatorIds.length - 8} chỉ báo`}
              </button>
            )}
          </div>
        )}

        {/* Searchable dropdown */}
        {indicatorDropdownOpen && (
          <div
            data-testid="tv-indicator-search-results"
            className={`absolute left-2 right-2 top-[44px] z-30 max-h-56 overflow-y-auto rounded-lg border shadow-lg p-1.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 ${
              theme === 'light'
                ? 'border-zinc-200 bg-white text-zinc-900'
                : 'border-border-color bg-zinc-900 text-zinc-100'
            }`}
          >
            {filteredIndicators.length === 0 ? (
              <div className="col-span-full px-2 py-2 text-[10px] text-text-secondary">
                Không tìm thấy chỉ báo phù hợp.
              </div>
            ) : (
              filteredIndicators.map((opt) => {
                const active = linkedIndicatorIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleToggleLinkedIndicator(opt.id)}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded border text-left text-[10px] transition-colors ${
                      active
                        ? theme === 'light'
                          ? 'border-emerald-600/50 bg-emerald-50 text-emerald-800'
                          : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : theme === 'light'
                        ? 'border-transparent hover:bg-zinc-100 text-zinc-800'
                        : 'border-transparent hover:bg-zinc-800 text-zinc-200'
                    }`}
                    title={`${opt.label} (${opt.tvStudy})`}
                  >
                    <span className="font-mono font-medium truncate">{opt.label}</span>
                    <span className="text-[9px] text-text-secondary shrink-0">
                      {active ? 'Đã gắn' : opt.category}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Live computed readouts for attached indicators (compact summary + expandable grid) */}
        {Array.isArray(quote?.customIndicators) && quote.customIndicators.length > 0 && (() => {
          const readouts = quote.customIndicators;
          const bullCount = readouts.filter((r) => r.bias === 'bullish').length;
          const bearCount = readouts.filter((r) => r.bias === 'bearish').length;
          const neutCount = readouts.length - bullCount - bearCount;
          const showFull = readouts.length <= 8 || showAllIndicatorReadouts;
          return (
            <div
              data-testid="tv-custom-indicators-readout"
              className={`pt-1.5 border-t space-y-1.5 text-[10px] font-mono tabular-nums ${
                theme === 'light' ? 'border-zinc-200' : 'border-border-color/60'
              }`}
            >
              {readouts.length > 8 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-text-secondary">
                    {readouts.length} chỉ báo: <span className="text-emerald-500">↑{bullCount}</span> ·{' '}
                    <span className="text-rose-500">↓{bearCount}</span> · <span>•{neutCount}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllIndicatorReadouts((v) => !v)}
                    className="px-1.5 py-0.5 rounded border border-border-color text-text-secondary hover:text-text-primary"
                  >
                    {showAllIndicatorReadouts ? 'Thu gọn bảng' : `Xem đủ ${readouts.length} chỉ báo`}
                  </button>
                </div>
              )}
              {showFull && (
                <div className="max-h-44 overflow-y-auto flex flex-wrap items-center gap-1.5">
                  {readouts.map((ind) => (
                    <span
                      key={ind.id}
                      className={`px-1.5 py-0.5 rounded border ${
                        ind.bias === 'bullish'
                          ? theme === 'light'
                            ? 'border-emerald-600/30 bg-emerald-50 text-emerald-700'
                            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                          : ind.bias === 'bearish'
                          ? theme === 'light'
                            ? 'border-rose-600/30 bg-rose-50 text-rose-700'
                            : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                          : theme === 'light'
                          ? 'border-zinc-300 bg-white text-zinc-700'
                          : 'border-border-color/70 bg-secondary/30 text-text-secondary'
                      }`}
                      title={ind.note}
                    >
                      {ind.label}: {ind.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Collapsible 124-Algorithm Analysis Panel */}
      {showAlgo124 && quote?.algo124 && (
        <div
          data-testid="tv-algo124-panel"
          className={`rounded-lg border p-2.5 space-y-2 text-[10px] ${
            theme === 'light'
              ? 'border-zinc-200 bg-zinc-50 text-zinc-900'
              : 'border-border-color bg-primary/30 text-text-primary'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono font-semibold">
              Phân tích {quote.algo124.total} thuật toán ({quote.algo124.basicCount} cơ bản + {quote.algo124.advancedCount} nâng cao + {quote.algo124.customCoreCount} chuyên sâu)
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
              <span
                className={`px-1.5 py-0.5 rounded border ${
                  quote.algo124.weightedBias.includes('BUY')
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                    : quote.algo124.weightedBias.includes('SELL')
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                    : 'border-border-color text-text-secondary'
                }`}
              >
                {quote.algo124.weightedBias}
              </span>
              <span className="text-emerald-500">↑{quote.algo124.bullishCount}</span>
              <span className="text-rose-500">↓{quote.algo124.bearishCount}</span>
              <span className="text-text-secondary">•{quote.algo124.neutralCount}</span>
              <span className="text-text-secondary">Đồng thuận {quote.algo124.consensusScorePct}%</span>
            </div>
          </div>

          {quote.algo124.categories && Object.keys(quote.algo124.categories).length > 0 && (
            <div className="flex flex-wrap gap-1.5 font-mono tabular-nums">
              {Object.entries(quote.algo124.categories).map(([cat, stats]) => (
                <span
                  key={cat}
                  className={`px-1.5 py-0.5 rounded border ${
                    theme === 'light' ? 'border-zinc-300 bg-white text-zinc-700' : 'border-border-color/70 bg-secondary/30 text-text-secondary'
                  }`}
                >
                  {cat}: <span className="text-emerald-500">{stats.bull}</span>/<span className="text-rose-500">{stats.bear}</span>/{stats.neutral}
                </span>
              ))}
            </div>
          )}

          {quote.algo124.tradingViewPredictive && (
            <div className="flex flex-wrap gap-1.5 font-mono tabular-nums text-text-secondary">
              {quote.algo124.tradingViewPredictive.supertrend?.value != null && (
                <span>SuperTrend: {quote.algo124.tradingViewPredictive.supertrend.value} ({quote.algo124.tradingViewPredictive.supertrend.direction})</span>
              )}
              {quote.algo124.tradingViewPredictive.ichimoku?.bias && (
                <span>· Ichimoku: {quote.algo124.tradingViewPredictive.ichimoku.bias}</span>
              )}
              {quote.algo124.tradingViewPredictive.adx14?.adx != null && (
                <span>· ADX: {quote.algo124.tradingViewPredictive.adx14.adx}</span>
              )}
              {quote.algo124.tradingViewPredictive.squeezeMomentum && (
                <span>· Squeeze: {quote.algo124.tradingViewPredictive.squeezeMomentum.squeezing ? 'ON' : 'OFF'}</span>
              )}
            </div>
          )}

          {Array.isArray(quote.algo124.customCore24) && quote.algo124.customCore24.length > 0 && (
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 pt-1 border-t border-border-color/50">
              {quote.algo124.customCore24.map((c, idx) => (
                <div
                  key={`${c.name}-${idx}`}
                  className={`px-2 py-1 rounded border font-mono ${
                    theme === 'light' ? 'border-zinc-200 bg-white' : 'border-border-color/60 bg-secondary/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium">{c.name}</span>
                    <span
                      className={
                        c.signal === 'BULL'
                          ? 'text-emerald-500'
                          : c.signal === 'BEAR'
                          ? 'text-rose-500'
                          : 'text-text-secondary'
                      }
                    >
                      {c.signal}
                    </span>
                  </div>
                  <div className="text-[9px] text-text-secondary truncate">{c.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chart Body: Interactive Zoom/Pan Candlestick Chart OR TradingView Embed Widget */}
      {chartViewMode === 'candle' && quote?.candles && quote.candles.length > 0 ? (
        (() => {
          const allCandles = quote.candles;
          const totalLen = allCandles.length;
          const safeCount = Math.max(Math.min(14, totalLen), Math.min(totalLen, visibleCount));
          const maxOffset = Math.max(0, totalLen - safeCount);
          const safeOffset = Math.max(0, Math.min(maxOffset, panOffset));
          const endIdx = totalLen - safeOffset;
          const startIdx = Math.max(0, endIdx - safeCount);
          const candles = allCandles.slice(startIdx, endIdx);

          const dynSup = quote.quantAnalysis?.tier1_priceAction?.dynamicSupport ?? null;
          const dynRes = quote.quantAnalysis?.tier1_priceAction?.dynamicResistance ?? null;
          const vwapVal = quote.quantAnalysis?.tier3_microstructure?.vwap ?? null;
          const kalmanVal = quote.quantAnalysis?.tier2_quantitative?.kalmanPrice ?? null;
          const fvgs = quote.quantAnalysis?.tier1_priceAction?.activeFvgs || [];

          const windowRsi = indicatorSeries.rsi14.slice(startIdx, endIdx);
          const windowMacd = indicatorSeries.macd.slice(startIdx, endIdx);
          const windowBb = indicatorSeries.bollinger.slice(startIdx, endIdx);
          const windowEma9 = indicatorSeries.ema9.slice(startIdx, endIdx);
          const windowEma21 = indicatorSeries.ema21.slice(startIdx, endIdx);
          const windowEma50 = indicatorSeries.ema50.slice(startIdx, endIdx);

          const bbBounds: number[] = [];
          if (showBbOverlay) {
            for (const b of windowBb) {
              if (b.upper !== null && Number.isFinite(b.upper)) bbBounds.push(b.upper);
              if (b.lower !== null && Number.isFinite(b.lower)) bbBounds.push(b.lower);
            }
          }

          const minPrice = Math.min(
            ...candles.map((c) => Math.min(c.low, c.open, c.close)),
            ...(effectiveEntry !== null && Number.isFinite(effectiveEntry) ? [effectiveEntry] : []),
            ...(effectiveSl !== null && Number.isFinite(effectiveSl) ? [effectiveSl] : []),
            ...(effectiveTp1 !== null && Number.isFinite(effectiveTp1) ? [effectiveTp1] : []),
            ...bbBounds
          );
          const maxPrice = Math.max(
            ...candles.map((c) => Math.max(c.high, c.open, c.close)),
            ...(effectiveEntry !== null && Number.isFinite(effectiveEntry) ? [effectiveEntry] : []),
            ...(effectiveSl !== null && Number.isFinite(effectiveSl) ? [effectiveSl] : []),
            ...(effectiveTp1 !== null && Number.isFinite(effectiveTp1) ? [effectiveTp1] : []),
            ...bbBounds
          );
          const span = Math.max(1e-6, maxPrice - minPrice);
          const maxVol = Math.max(1, ...candles.map((c) => c.volume || 0));

          const validRsiVals = windowRsi.filter((v): v is number => v !== null && Number.isFinite(v));
          const validMacdVals = windowMacd.filter(
            (m): m is { macd: number; signal: number | null; histogram: number | null } =>
              m.macd !== null && Number.isFinite(m.macd)
          );
          const activeIndSet = new Set(linkedIndicatorIds);
          const showSmcLayer = showSmcPreset || activeIndSet.has('smc_lite');
          const showLiqLayer = showSmcPreset || activeIndSet.has('liquidity_zones');
          const showTickVolLayer = showSmcPreset || activeIndSet.has('tick_volume');
          const showSuperTrendLayer = showSmcPreset || activeIndSet.has('supertrend');
          const showEmaRibbonLayer =
            showSmcPreset ||
            activeIndSet.has('ema20') ||
            activeIndSet.has('ema100') ||
            (activeIndSet.has('ema50') && activeIndSet.has('ema200'));

          const hasRsiPane = showOscillators && validRsiVals.length >= 2;
          const hasMacdPane = !showSmcPreset && showOscillators && validMacdVals.length >= 2;

          const W = 960;
          const baseH = isFullscreen ? 580 : 480;
          const margin = { top: 20, right: 76, bottom: 32, left: 14 };
          const innerW = W - margin.left - margin.right;
          const baseInnerH = baseH - margin.top - margin.bottom;
          const priceAreaH = baseInnerH * 0.78;
          const volAreaTop = priceAreaH + 8;
          const volAreaH = baseInnerH - volAreaTop;

          const rsiTop = baseInnerH + 14;
          const rsiH = 78;
          const macdTop = hasRsiPane ? rsiTop + rsiH + 14 : baseInnerH + 14;
          const macdH = 82;
          const contentBottom = hasMacdPane
            ? macdTop + macdH
            : hasRsiPane
            ? rsiTop + rsiH
            : baseInnerH;
          const H = margin.top + contentBottom + margin.bottom;

          const yScale = d3
            .scaleLinear()
            .domain([minPrice - span * 0.08, maxPrice + span * 0.08])
            .range([priceAreaH, 0]);
          const bandW = innerW / Math.max(1, candles.length);
          const bodyW = Math.max(3, Math.min(18, bandW * 0.68));
          const safeHover =
            hoveredCandleIdx !== null && hoveredCandleIdx < candles.length ? hoveredCandleIdx : null;
          const activeBar = safeHover !== null ? candles[safeHover] : candles[candles.length - 1];
          const activeGlobalIdx = safeHover !== null ? startIdx + safeHover : totalLen - 1;
          const activeRsiVal =
            activeGlobalIdx >= 0 && activeGlobalIdx < indicatorSeries.rsi14.length
              ? indicatorSeries.rsi14[activeGlobalIdx]
              : technicalSnapshot.rsi14;
          const activeMacdPt =
            activeGlobalIdx >= 0 && activeGlobalIdx < indicatorSeries.macd.length
              ? indicatorSeries.macd[activeGlobalIdx]
              : technicalSnapshot.macd;
          const gridStroke = isPixelTheme
            ? 'rgba(74, 222, 128, 0.16)'
            : theme === 'light'
            ? 'rgba(15,23,42,0.08)'
            : 'rgba(255,255,255,0.07)';
          const axisCol = isPixelTheme ? '#4ade80' : theme === 'light' ? '#64748b' : '#94a3b8';

          const buildPathFromNullable = (
            values: (number | null)[],
            mapY: (v: number) => number
          ): string => {
            let d = '';
            let penDown = false;
            values.forEach((v, i) => {
              if (v === null || !Number.isFinite(v)) {
                penDown = false;
                return;
              }
              const x = i * bandW + bandW / 2;
              const y = mapY(v);
              if (!Number.isFinite(x) || !Number.isFinite(y)) {
                penDown = false;
                return;
              }
              d += `${penDown ? ' L' : ' M'}${x.toFixed(2)},${y.toFixed(2)}`;
              penDown = true;
            });
            return d.trim();
          };

          const fallbackEma9 = windowEma9.some((v) => v !== null)
            ? windowEma9
            : candles.map((c) => c.close);
          const emaPath = buildPathFromNullable(fallbackEma9, (v) => yScale(v));
          const ema21Path = buildPathFromNullable(windowEma21, (v) => yScale(v));
          const ema50Path = buildPathFromNullable(windowEma50, (v) => yScale(v));

          const allClosesArr = allCandles.map((c) => c.close);
          const calcSmaSeries = (p: number): (number | null)[] => {
            const out: (number | null)[] = new Array(allCandles.length).fill(null);
            for (let i = p - 1; i < allClosesArr.length; i++) {
              let s = 0;
              for (let j = i - p + 1; j <= i; j++) s += allClosesArr[j];
              out[i] = s / p;
            }
            return out.slice(startIdx, endIdx);
          };
          const ema200Path = activeIndSet.has('ema200')
            ? buildPathFromNullable(computeClientEmaSeries(allClosesArr, Math.min(200, Math.max(10, allClosesArr.length))).slice(startIdx, endIdx), (v) => yScale(v))
            : '';
          const sma20Path = !showSmcPreset && activeIndSet.has('sma20') ? buildPathFromNullable(calcSmaSeries(Math.min(20, allCandles.length)), (v) => yScale(v)) : '';
          const sma50Path = !showSmcPreset && activeIndSet.has('sma50') ? buildPathFromNullable(calcSmaSeries(Math.min(50, allCandles.length)), (v) => yScale(v)) : '';
          const sma200Path = !showSmcPreset && activeIndSet.has('sma200') ? buildPathFromNullable(calcSmaSeries(Math.min(200, allCandles.length)), (v) => yScale(v)) : '';

          const keltnerUpperPath = !showSmcPreset && activeIndSet.has('keltner')
            ? buildPathFromNullable(
                (() => {
                  const ema20All = computeClientEmaSeries(allClosesArr, Math.min(20, allCandles.length));
                  const atr10All = computeClientAtrSeries(allCandles, Math.min(10, Math.max(2, allCandles.length - 1)));
                  return candles.map((_, idx) => {
                    const g = startIdx + idx;
                    const m = ema20All[g];
                    const a = atr10All[g];
                    return m !== null && a !== null ? m + 2 * a : null;
                  });
                })(),
                (v) => yScale(v)
              )
            : '';
          const keltnerLowerPath = !showSmcPreset && activeIndSet.has('keltner')
            ? buildPathFromNullable(
                (() => {
                  const ema20All = computeClientEmaSeries(allClosesArr, Math.min(20, allCandles.length));
                  const atr10All = computeClientAtrSeries(allCandles, Math.min(10, Math.max(2, allCandles.length - 1)));
                  return candles.map((_, idx) => {
                    const g = startIdx + idx;
                    const m = ema20All[g];
                    const a = atr10All[g];
                    return m !== null && a !== null ? m - 2 * a : null;
                  });
                })(),
                (v) => yScale(v)
              )
            : '';

          const donchianUpperPath = !showSmcPreset && activeIndSet.has('donchian')
            ? buildPathFromNullable(
                candles.map((_, idx) => {
                  const g = startIdx + idx;
                  const slice = allCandles.slice(Math.max(0, g - 19), g + 1);
                  return slice.length ? Math.max(...slice.map((b) => b.high)) : null;
                }),
                (v) => yScale(v)
              )
            : '';
          const donchianLowerPath = !showSmcPreset && activeIndSet.has('donchian')
            ? buildPathFromNullable(
                candles.map((_, idx) => {
                  const g = startIdx + idx;
                  const slice = allCandles.slice(Math.max(0, g - 19), g + 1);
                  return slice.length ? Math.min(...slice.map((b) => b.low)) : null;
                }),
                (v) => yScale(v)
              )
            : '';

          const ichiTenkanPath = !showSmcPreset && activeIndSet.has('ichimoku')
            ? buildPathFromNullable(
                candles.map((_, idx) => {
                  const g = startIdx + idx;
                  const slice = allCandles.slice(Math.max(0, g - 8), g + 1);
                  return slice.length ? (Math.max(...slice.map((b) => b.high)) + Math.min(...slice.map((b) => b.low))) / 2 : null;
                }),
                (v) => yScale(v)
              )
            : '';
          const ichiKijunPath = !showSmcPreset && activeIndSet.has('ichimoku')
            ? buildPathFromNullable(
                candles.map((_, idx) => {
                  const g = startIdx + idx;
                  const slice = allCandles.slice(Math.max(0, g - 25), g + 1);
                  return slice.length ? (Math.max(...slice.map((b) => b.high)) + Math.min(...slice.map((b) => b.low))) / 2 : null;
                }),
                (v) => yScale(v)
              )
            : '';

          // Shared SMC Screenshot Engine (EMA 20/50/100/200, SuperTrend 10 hl2 3, FluidTrades SMC Lite, BigBeluga Liquidity Zones, Tick Volume, RSI 14 + SMA 14)
          const emaRibbonData = showEmaRibbonLayer ? computeEmaRibbon2050100200(allCandles) : null;
          const ema20RibbonPath = emaRibbonData ? buildPathFromNullable(emaRibbonData.ema20.slice(startIdx, endIdx), (v) => yScale(v)) : '';
          const ema50RibbonPath = emaRibbonData ? buildPathFromNullable(emaRibbonData.ema50.slice(startIdx, endIdx), (v) => yScale(v)) : '';
          const ema100RibbonPath = emaRibbonData ? buildPathFromNullable(emaRibbonData.ema100.slice(startIdx, endIdx), (v) => yScale(v)) : '';
          const ema200RibbonPath = emaRibbonData ? buildPathFromNullable(emaRibbonData.ema200.slice(startIdx, endIdx), (v) => yScale(v)) : '';

          const stData = showSuperTrendLayer ? computeSuperTrendHl2(allCandles, 10, 3) : null;
          const superTrendPath = stData ? buildPathFromNullable(stData.line.slice(startIdx, endIdx), (v) => yScale(v)) : '';
          const superTrendBullPath = stData
            ? buildPathFromNullable(
                stData.line.slice(startIdx, endIdx).map((val, i) => (stData.directions[startIdx + i] === 'up' ? val : null)),
                (v) => yScale(v)
              )
            : '';
          const superTrendBearPath = stData
            ? buildPathFromNullable(
                stData.line.slice(startIdx, endIdx).map((val, i) => (stData.directions[startIdx + i] === 'down' ? val : null)),
                (v) => yScale(v)
              )
            : '';
          const visibleStFlips = stData
            ? stData.flips.filter((f) => f.index >= startIdx && f.index < endIdx)
            : [];

          const smcData = showSmcLayer ? computeFluidTradesSmcLite(allCandles, 10, 10, 4) : null;
          const liqData = showLiqLayer ? computeBigBelugaLiquidityZones(allCandles, 15, 15, 'High') : null;
          const tickVolData = showTickVolLayer ? computeTickVolumeSeries(allCandles, 20) : null;
          const rsiSigData = hasRsiPane ? computeRsiWithSignal(allCandles, 14, 14) : null;
          const smcCombo = showSmcPreset || showSmcLayer ? evaluateSmcConfluenceCombo(allCandles) : null;

          const psarPoints = activeIndSet.has('psar')
            ? (() => {
                const pts: Array<{ x: number; y: number; bull: boolean }> = [];
                if (allCandles.length >= 3) {
                  let up = true;
                  let sar = allCandles[0].low;
                  let ep = allCandles[0].high;
                  let af = 0.02;
                  for (let i = 1; i < allCandles.length; i++) {
                    sar = sar + af * (ep - sar);
                    const b = allCandles[i];
                    if (up) {
                      if (b.low < sar) {
                        up = false;
                        sar = ep;
                        ep = b.low;
                        af = 0.02;
                      } else if (b.high > ep) {
                        ep = b.high;
                        af = Math.min(0.2, af + 0.02);
                      }
                    } else {
                      if (b.high > sar) {
                        up = true;
                        sar = ep;
                        ep = b.high;
                        af = 0.02;
                      } else if (b.low < ep) {
                        ep = b.low;
                        af = Math.min(0.2, af + 0.02);
                      }
                    }
                    if (i >= startIdx && i < endIdx) {
                      const localIdx = i - startIdx;
                      pts.push({ x: localIdx * bandW + bandW / 2, y: yScale(sar), bull: up });
                    }
                  }
                }
                return pts;
              })()
            : [];

          const pivotLevels = activeIndSet.has('pivots') && allCandles.length >= 2
            ? (() => {
                const prev = allCandles[allCandles.length - 2];
                const p = (prev.high + prev.low + prev.close) / 3;
                return { p, r1: 2 * p - prev.low, s1: 2 * p - prev.high };
              })()
            : null;

          const bbUpperPath = showBbOverlay
            ? buildPathFromNullable(
                windowBb.map((b) => b.upper),
                (v) => yScale(v)
              )
            : '';
          const bbMidPath = showBbOverlay
            ? buildPathFromNullable(
                windowBb.map((b) => b.middle),
                (v) => yScale(v)
              )
            : '';
          const bbLowerPath = showBbOverlay
            ? buildPathFromNullable(
                windowBb.map((b) => b.lower),
                (v) => yScale(v)
              )
            : '';
          const bbAreaPoints = (() => {
            if (!showBbOverlay) return '';
            const topPts: string[] = [];
            const botPts: string[] = [];
            windowBb.forEach((b, i) => {
              if (b.upper !== null && b.lower !== null && Number.isFinite(b.upper) && Number.isFinite(b.lower)) {
                const x = (i * bandW + bandW / 2).toFixed(2);
                topPts.push(`${x},${yScale(b.upper).toFixed(2)}`);
                botPts.unshift(`${x},${yScale(b.lower).toFixed(2)}`);
              }
            });
            return topPts.length >= 2 ? [...topPts, ...botPts].join(' ') : '';
          })();

          const rsiY = d3.scaleLinear().domain([0, 100]).range([rsiTop + rsiH, rsiTop]);
          const rsiPath = hasRsiPane ? buildPathFromNullable(windowRsi, (v) => rsiY(v)) : '';
          const rsiSignalPath =
            hasRsiPane && rsiSigData
              ? buildPathFromNullable(rsiSigData.signal.slice(startIdx, endIdx), (v) => rsiY(v))
              : '';

          const macdAbsMax = Math.max(
            1e-6,
            ...windowMacd.flatMap((m) => [
              m.macd !== null && Number.isFinite(m.macd) ? Math.abs(m.macd) : 0,
              m.signal !== null && Number.isFinite(m.signal) ? Math.abs(m.signal) : 0,
              m.histogram !== null && Number.isFinite(m.histogram) ? Math.abs(m.histogram) : 0,
            ])
          );
          const macdY = d3
            .scaleLinear()
            .domain([-macdAbsMax * 1.15, macdAbsMax * 1.15])
            .range([macdTop + macdH, macdTop]);
          const macdPath = hasMacdPane
            ? buildPathFromNullable(
                windowMacd.map((m) => m.macd),
                (v) => macdY(v)
              )
            : '';
          const macdSignalPath = hasMacdPane
            ? buildPathFromNullable(
                windowMacd.map((m) => m.signal),
                (v) => macdY(v)
              )
            : '';

          const zoomIn = () => setVisibleCount((c) => Math.max(Math.min(18, totalLen), Math.round(c * 0.75)));
          const zoomOut = () => setVisibleCount((c) => Math.min(totalLen, Math.round(c * 1.35)));
          const panLeft = () => setPanOffset((o) => Math.min(maxOffset, o + Math.max(3, Math.round(safeCount * 0.25))));
          const panRight = () => setPanOffset((o) => Math.max(0, o - Math.max(3, Math.round(safeCount * 0.25))));
          const resetView = () => {
            setVisibleCount(Math.min(68, totalLen));
            setPanOffset(0);
          };

          return (
            <div className="rounded-lg border border-border-color bg-primary/30 p-2.5 space-y-2">
              {/* OHLCV Readout + Interactive Zoom / Pan / Overlay Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-text-secondary">
                {activeBar ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold text-text-primary">{activeBar.date}</span>
                    <span>O:{formatPrice(activeBar.open, quote.currency)}</span>
                    <span>H:{formatPrice(activeBar.high, quote.currency)}</span>
                    <span>L:{formatPrice(activeBar.low, quote.currency)}</span>
                    <span className={activeBar.close >= activeBar.open ? 'text-emerald-400' : 'text-rose-400'}>
                      C:{formatPrice(activeBar.close, quote.currency)}
                    </span>
                    {activeBar.volume !== undefined && activeBar.volume > 0 && (
                      <span>Vol:{activeBar.volume.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
                    )}
                    {activeRsiVal !== null && activeRsiVal !== undefined && (
                      <span className="text-cyan-400">RSI:{activeRsiVal.toFixed(1)}</span>
                    )}
                    {activeMacdPt?.macd !== null && activeMacdPt?.macd !== undefined && (
                      <span className="text-sky-400">
                        MACD:{formatCompactOsc(activeMacdPt.macd)}
                      </span>
                    )}
                  </div>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-1 font-sans">
                  <button
                    type="button"
                    onClick={() => setShowEmaOverlay((v) => !v)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                      showEmaOverlay ? 'border-sky-500/60 bg-sky-500/10 text-sky-400' : 'border-border-color text-text-secondary'
                    }`}
                    title={tr.emaTooltip}
                  >
                    EMA 9/21
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBbOverlay((v) => !v)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                      showBbOverlay ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-400' : 'border-border-color text-text-secondary'
                    }`}
                    title="Bollinger Bands (20, 2)"
                  >
                    BB(20)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOscillators((v) => !v)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                      showOscillators ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-400' : 'border-border-color text-text-secondary'
                    }`}
                    title="RSI(14) & MACD(12,26,9)"
                  >
                    RSI·MACD
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVwapKalmanOverlay((v) => !v)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                      showVwapKalmanOverlay ? 'border-violet-500/60 bg-violet-500/10 text-violet-400' : 'border-border-color text-text-secondary'
                    }`}
                    title={tr.vwapTooltip}
                  >
                    VWAP/Kalman
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSrFvgOverlay((v) => !v)}
                    className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                      showSrFvgOverlay ? 'border-amber-500/60 bg-amber-500/10 text-amber-400' : 'border-border-color text-text-secondary'
                    }`}
                    title={tr.srFvgTooltip}
                  >
                    S/R·FVG
                  </button>
                  <button
                    type="button"
                    data-testid="tv-smc-preset-toggle"
                    onClick={() => {
                      setShowSmcPreset((prev) => {
                        const next = !prev;
                        if (next) {
                          setLinkedIndicatorIds((ids) =>
                            Array.from(new Set([...ids, ...SMC_SCREENSHOT_INDICATOR_IDS]))
                          );
                        }
                        return next;
                      });
                    }}
                    className={`px-1.5 py-0.5 rounded border text-[10px] font-medium transition-colors ${
                      showSmcPreset
                        ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-400'
                        : 'border-border-color text-text-secondary hover:text-text-primary'
                    }`}
                    title="Chế độ gọn giống TradingView: EMA 20/50/100/200, FluidTrades SMC Lite, Tick Volume, SuperTrend 10 hl2 3, BigBeluga Liquidity Zones & RSI 14"
                  >
                    SMC (Như ảnh)
                  </button>

                  <span className="mx-0.5 text-border-color">|</span>

                  <button
                    type="button"
                    onClick={panLeft}
                    disabled={safeOffset >= maxOffset}
                    className="p-1 rounded border border-border-color text-text-secondary hover:text-text-primary disabled:opacity-35"
                    title={tr.panBack}
                    aria-label={tr.panBack}
                  >
                    <ChevronLeft size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={panRight}
                    disabled={safeOffset <= 0}
                    className="p-1 rounded border border-border-color text-text-secondary hover:text-text-primary disabled:opacity-35"
                    title={tr.panForward}
                    aria-label={tr.panForward}
                  >
                    <ChevronRight size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={zoomIn}
                    disabled={safeCount <= 18}
                    className="p-1 rounded border border-border-color text-text-secondary hover:text-text-primary disabled:opacity-35"
                    title={tr.zoomInTooltip}
                    aria-label={tr.zoomInTooltip}
                  >
                    <ZoomIn size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={zoomOut}
                    disabled={safeCount >= totalLen}
                    className="p-1 rounded border border-border-color text-text-secondary hover:text-text-primary disabled:opacity-35"
                    title={tr.zoomOutTooltip}
                    aria-label={tr.zoomOutTooltip}
                  >
                    <ZoomOut size={11} />
                  </button>
                  <button
                    type="button"
                    onClick={resetView}
                    className="p-1 rounded border border-border-color text-text-secondary hover:text-text-primary"
                    title={tr.resetViewTooltip}
                    aria-label={tr.resetViewTooltip}
                  >
                    <RotateCcw size={11} />
                  </button>
                  <span className="ml-1 text-[10px] font-mono tabular-nums text-text-secondary">
                    {candles.length}/{totalLen}
                  </span>
                </div>
              </div>

              <div
                className="w-full overflow-x-auto select-none"
                onWheel={(e) => {
                  e.preventDefault();
                  if (e.deltaY < 0) zoomIn();
                  else zoomOut();
                }}
                onPointerDown={(e) => {
                  setIsDraggingCandles(true);
                  candleDragRef.current = { startX: e.clientX, origOffset: safeOffset };
                }}
                onPointerMove={(e) => {
                  if (!isDraggingCandles || !candleDragRef.current) return;
                  const dx = e.clientX - candleDragRef.current.startX;
                  const barsPerPx = safeCount / 620;
                  const deltaBars = Math.round(dx * barsPerPx);
                  setPanOffset(Math.max(0, Math.min(maxOffset, candleDragRef.current.origOffset + deltaBars)));
                }}
                onPointerUp={() => {
                  setIsDraggingCandles(false);
                  candleDragRef.current = null;
                }}
                onPointerLeave={() => {
                  setIsDraggingCandles(false);
                  candleDragRef.current = null;
                }}
              >
                {/* Top-left TradingView-style indicator legend strip */}
                {(showSmcPreset || showEmaRibbonLayer || showSmcLayer || showLiqLayer || showSuperTrendLayer) && (
                  <div
                    data-testid="tv-smc-legend"
                    className={`px-2 py-1 text-[9.5px] font-mono leading-tight flex flex-col gap-0.5 pointer-events-none ${
                      theme === 'light' ? 'text-zinc-700' : 'text-zinc-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-text-primary">
                        {resolved.tvSymbol} · {interval}
                      </span>
                      {emaRibbonData && (
                        <span>
                          EMA 20/50/100/200{' '}
                          <span style={{ color: '#16a34a' }}>{emaRibbonData.latest.ema20 !== null ? formatPrice(emaRibbonData.latest.ema20, quote.currency) : '—'}</span>{' '}
                          <span style={{ color: '#db2777' }}>{emaRibbonData.latest.ema50 !== null ? formatPrice(emaRibbonData.latest.ema50, quote.currency) : '—'}</span>{' '}
                          <span style={{ color: '#991b1b' }}>{emaRibbonData.latest.ema100 !== null ? formatPrice(emaRibbonData.latest.ema100, quote.currency) : '—'}</span>{' '}
                          <span style={{ color: '#2563eb' }}>{emaRibbonData.latest.ema200 !== null ? formatPrice(emaRibbonData.latest.ema200, quote.currency) : '—'}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      {showSmcLayer && <span>FluidTrades - SMC Lite 10 10 4</span>}
                      {showTickVolLayer && tickVolData && (
                        <span>
                          Khối lượng · Ticks{' '}
                          <span className={tickVolData.relativeVolume >= 1.5 ? 'text-amber-400' : 'text-emerald-400'}>
                            {Math.round(tickVolData.latestVolume)} ({tickVolData.relativeVolume.toFixed(2)}x)
                          </span>
                        </span>
                      )}
                      {showSuperTrendLayer && stData && (
                        <span>
                          SuperTrend 10 hl2 3{' '}
                          <span style={{ color: stData.latestDirection === 'up' ? '#16a34a' : '#dc2626' }}>
                            {stData.latestValue !== null ? formatPrice(stData.latestValue, quote.currency) : '—'}
                          </span>
                        </span>
                      )}
                      {showLiqLayer && liqData && (
                        <span>
                          Liquidity Zones [BigBeluga] 15 15 High ({liqData.zones.length})
                        </span>
                      )}
                    </div>
                    {smcCombo && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 opacity-90">
                        <span>
                          V3:{' '}
                          <span
                            className="font-semibold"
                            style={{
                              color:
                                smcCombo.action === 'BUY'
                                  ? '#16a34a'
                                  : smcCombo.action === 'SELL'
                                  ? '#dc2626'
                                  : theme === 'light'
                                  ? '#52525b'
                                  : '#a1a1aa',
                            }}
                          >
                            {smcCombo.action} [{smcCombo.setupGrade}]
                          </span>{' '}
                          {smcCombo.setupType} · Edge {smcCombo.potentialIndexPct}%
                        </span>
                        <span>
                          {smcCombo.regime.regime} ADX {smcCombo.regime.adx14} VR {smcCombo.varianceRatio}
                        </span>
                        <span>
                          HTF {smcCombo.htf.bias === 'bullish' ? '↑' : smcCombo.htf.bias === 'bearish' ? '↓' : '→'} · {smcCombo.dealingRange.zone} {smcCombo.dealingRange.positionPct}% · Z {smcCombo.zScore20}
                        </span>
                        {smcCombo.fvgs.length > 0 && <span>FVG {smcCombo.fvgs.length}</span>}
                        {smcCombo.orderBlocks.length > 0 && <span>OB {smcCombo.orderBlocks.length}</span>}
                        {smcCombo.stopLoss !== null && smcCombo.tp1 !== null && (
                          <span>
                            SL {formatPrice(smcCombo.stopLoss, quote.currency)} · TP1 {formatPrice(smcCombo.tp1, quote.currency)}
                            {smcCombo.suggestedRiskPct > 0 ? ` · Risk ${smcCombo.suggestedRiskPct}%` : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  shapeRendering={isPixelTheme ? 'crispEdges' : undefined}
                  style={isPixelTheme ? { fontFamily: PIXEL_FONT_FAMILY } : undefined}
                  className={`w-full h-auto min-w-[460px] cursor-grab active:cursor-grabbing ${isPixelTheme ? 'pixel-crisp-svg' : ''}`}
                >
                  <g transform={`translate(${margin.left},${margin.top})`}>
                    {yScale.ticks(5).map((tk) => (
                      <g key={tk} transform={`translate(0,${yScale(tk)})`}>
                        <line x1={0} x2={innerW} stroke={gridStroke} strokeDasharray="3 3" />
                        <text
                          x={innerW + 7}
                          dy="0.32em"
                          fontSize={11}
                          fill={axisCol}
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {formatPrice(tk, quote.currency)}
                        </text>
                      </g>
                    ))}

                    {/* SMC V2 Pro: Dealing Range Equilibrium (0.50) & Fresh Unmitigated FVG Zones */}
                    {showSmcPreset && smcCombo && (
                      <>
                        {smcCombo.fvgs.slice(-4).map((gap, gIdx) => {
                          if (gap.bottom > maxPrice + span * 0.08 || gap.top < minPrice - span * 0.08) return null;
                          const topClamped = Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, gap.top));
                          const botClamped = Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, gap.bottom));
                          const yTop = yScale(topClamped);
                          const yBot = yScale(botClamped);
                          const localIdx = Math.max(0, gap.index - startIdx);
                          const xStart = Math.min(innerW - 6, Math.max(0, localIdx * bandW));
                          return (
                            <rect
                              key={`v2-fvg-${gIdx}`}
                              x={xStart}
                              y={Math.min(yTop, yBot)}
                              width={Math.max(4, innerW - xStart)}
                              height={Math.max(2, Math.abs(yBot - yTop))}
                              fill={gap.direction === 'bullish' ? '#10b981' : '#ef4444'}
                              fillOpacity={0.08}
                              stroke={gap.direction === 'bullish' ? '#10b981' : '#ef4444'}
                              strokeOpacity={0.22}
                              strokeWidth={0.75}
                            />
                          );
                        })}
                        {smcCombo.dealingRange.equilibrium >= minPrice - span * 0.08 &&
                          smcCombo.dealingRange.equilibrium <= maxPrice + span * 0.08 && (
                            <g>
                              <line
                                x1={0}
                                x2={innerW}
                                y1={yScale(smcCombo.dealingRange.equilibrium)}
                                y2={yScale(smcCombo.dealingRange.equilibrium)}
                                stroke="#94a3b8"
                                strokeWidth={0.9}
                                strokeDasharray="4 4"
                                strokeOpacity={0.75}
                              />
                              <text
                                x={innerW - 4}
                                y={yScale(smcCombo.dealingRange.equilibrium) - 3}
                                textAnchor="end"
                                fontSize={8.5}
                                fill="#94a3b8"
                              >
                                EQ 0.50 · {formatPrice(smcCombo.dealingRange.equilibrium, quote.currency)}
                              </text>
                            </g>
                          )}
                      </>
                    )}

                    {/* FVG & Dynamic Support/Resistance Overlay (hidden in clean SMC preset) */}
                    {!showSmcPreset && showSrFvgOverlay &&
                      fvgs.map((gap, gIdx) => {
                        const topY = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, gap.top)));
                        const botY = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, gap.bottom)));
                        const h = Math.max(2, Math.abs(botY - topY));
                        return (
                          <rect
                            key={`fvg-${gIdx}`}
                            x={0}
                            y={Math.min(topY, botY)}
                            width={innerW}
                            height={h}
                            fill={gap.direction === 'bullish' ? '#10b981' : '#ef4444'}
                            fillOpacity={0.09}
                          />
                        );
                      })}
                    {!showSmcPreset && showSrFvgOverlay && dynRes !== null && dynRes >= minPrice - span * 0.08 && dynRes <= maxPrice + span * 0.08 && (
                      <line
                        x1={0}
                        x2={innerW}
                        y1={yScale(dynRes)}
                        y2={yScale(dynRes)}
                        stroke="#f59e0b"
                        strokeOpacity={0.55}
                        strokeDasharray="2 3"
                      />
                    )}
                    {!showSmcPreset && showSrFvgOverlay && dynSup !== null && dynSup >= minPrice - span * 0.08 && dynSup <= maxPrice + span * 0.08 && (
                      <line
                        x1={0}
                        x2={innerW}
                        y1={yScale(dynSup)}
                        y2={yScale(dynSup)}
                        stroke="#14b8a6"
                        strokeOpacity={0.55}
                        strokeDasharray="2 3"
                      />
                    )}

                    {/* VWAP & Kalman Fair Value Levels */}
                    {!showSmcPreset && showVwapKalmanOverlay && vwapVal !== null && vwapVal >= minPrice - span * 0.08 && vwapVal <= maxPrice + span * 0.08 && (
                      <line
                        x1={0}
                        x2={innerW}
                        y1={yScale(vwapVal)}
                        y2={yScale(vwapVal)}
                        stroke="#a855f7"
                        strokeOpacity={0.65}
                        strokeDasharray="6 3"
                      />
                    )}
                    {!showSmcPreset && showVwapKalmanOverlay && kalmanVal !== null && kalmanVal >= minPrice - span * 0.08 && kalmanVal <= maxPrice + span * 0.08 && (
                      <line
                        x1={0}
                        x2={innerW}
                        y1={yScale(kalmanVal)}
                        y2={yScale(kalmanVal)}
                        stroke="#06b6d4"
                        strokeOpacity={0.65}
                        strokeDasharray="3 3"
                      />
                    )}

                    {/* BigBeluga Liquidity Zones [15 15 High] */}
                    {liqData && (
                      <g data-testid="tv-overlay-liquidity-zones">
                        {liqData.zones.map((z) => {
                          const xStart = Math.max(0, (z.startIndex - startIdx) * bandW);
                          const yTop = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, z.top)));
                          const yBot = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, z.bottom)));
                          const h = Math.max(5, Math.abs(yBot - yTop));
                          const isHigh = z.side === 'high';
                          return (
                            <g key={z.id}>
                              <rect
                                x={xStart}
                                y={Math.min(yTop, yBot)}
                                width={Math.max(10, innerW - xStart)}
                                height={h}
                                fill={isHigh ? '#ef4444' : '#22c55e'}
                                fillOpacity={0.18}
                                stroke={isHigh ? '#ef4444' : '#22c55e'}
                                strokeOpacity={0.4}
                                strokeWidth={0.7}
                              />
                              <text
                                x={Math.min(innerW - 88, xStart + 6)}
                                y={Math.min(yTop, yBot) + h / 2 + 3}
                                fontSize={8.5}
                                fill={isHigh ? '#f87171' : '#4ade80'}
                                opacity={0.9}
                              >
                                Volume: {z.volumeSum >= 1000 ? `${(z.volumeSum / 1000).toFixed(2)}K` : Math.round(z.volumeSum)}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    )}

                    {/* FluidTrades - SMC Lite (ZigZag, BOS dashed lines, SUPPLY/DEMAND zones, POI labels) */}
                    {smcData && (
                      <g data-testid="tv-overlay-smc-lite">
                        {smcData.zones.map((z) => {
                          const xStart = Math.max(0, (z.startIndex - startIdx) * bandW);
                          const yTop = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, z.high)));
                          const yBot = yScale(Math.min(maxPrice + span * 0.08, Math.max(minPrice - span * 0.08, z.low)));
                          const h = Math.max(6, Math.abs(yBot - yTop));
                          const isSup = z.type === 'SUPPLY';
                          return (
                            <g key={z.id}>
                              <rect
                                x={xStart}
                                y={Math.min(yTop, yBot)}
                                width={Math.max(12, innerW - xStart)}
                                height={h}
                                fill={isSup ? '#ef4444' : '#16a34a'}
                                fillOpacity={z.mitigated ? 0.09 : 0.22}
                                stroke={isSup ? '#dc2626' : '#15803d'}
                                strokeOpacity={0.55}
                                strokeWidth={0.75}
                              />
                              <text
                                x={innerW - 4}
                                y={Math.min(yTop, yBot) + 9}
                                textAnchor="end"
                                fontSize={8}
                                fontWeight={600}
                                fill={isSup ? '#dc2626' : '#16a34a'}
                              >
                                {z.type} · POI
                              </text>
                            </g>
                          );
                        })}
                        {smcData.swings.length >= 2 && (
                          <path
                            d={smcData.swings
                              .map((s, idx) => {
                                const x = (s.index - startIdx) * bandW + bandW / 2;
                                const y = yScale(s.price);
                                return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                              })
                              .join(' ')}
                            fill="none"
                            stroke={theme === 'light' ? '#18181b' : '#d4d4d8'}
                            strokeOpacity={0.65}
                            strokeWidth={1.1}
                          />
                        )}
                        {smcData.bosEvents.map((ev, idx) => {
                          const x1 = Math.max(0, (ev.fromIndex - startIdx) * bandW + bandW / 2);
                          const x2 = Math.min(innerW, (ev.toIndex - startIdx) * bandW + bandW / 2);
                          if (x2 <= 0 || x1 >= innerW) return null;
                          const y = yScale(ev.price);
                          const col = ev.direction === 'bullish' ? '#16a34a' : '#dc2626';
                          return (
                            <g key={`bos-${idx}`}>
                              <line x1={x1} x2={x2} y1={y} y2={y} stroke={col} strokeWidth={1} strokeDasharray="3 3" strokeOpacity={0.85} />
                              <text x={(x1 + x2) / 2} y={y - 3} textAnchor="middle" fontSize={8} fontWeight={600} fill={col}>
                                {ev.label}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    )}

                    {/* Entry / SL / TP1 price levels */}
                    {effectiveEntry !== null && Number.isFinite(effectiveEntry) && (
                      <line
                        data-testid="tv-entry-line"
                        x1={0}
                        x2={innerW}
                        y1={yScale(effectiveEntry)}
                        y2={yScale(effectiveEntry)}
                        stroke="#38bdf8"
                        strokeOpacity={0.55}
                        strokeDasharray="5 3"
                      />
                    )}
                    {effectiveTp1 !== null && Number.isFinite(effectiveTp1) && (
                      <line
                        data-testid="tv-tp1-line"
                        x1={0}
                        x2={innerW}
                        y1={yScale(effectiveTp1)}
                        y2={yScale(effectiveTp1)}
                        stroke="#10b981"
                        strokeOpacity={0.5}
                        strokeDasharray="4 3"
                      />
                    )}
                    {effectiveSl !== null && Number.isFinite(effectiveSl) && (
                      <line
                        data-testid="tv-sl-line"
                        x1={0}
                        x2={innerW}
                        y1={yScale(effectiveSl)}
                        y2={yScale(effectiveSl)}
                        stroke="#ef4444"
                        strokeOpacity={0.5}
                        strokeDasharray="4 3"
                      />
                    )}

                    {/* Bollinger Bands (20,2) overlay */}
                    {!showSmcPreset && showBbOverlay && bbAreaPoints && (
                      <polygon points={bbAreaPoints} fill="#38bdf8" fillOpacity={0.05} />
                    )}
                    {!showSmcPreset && showBbOverlay && bbUpperPath && (
                      <path d={bbUpperPath} fill="none" stroke="#94a3b8" strokeWidth={1} strokeOpacity={0.6} strokeDasharray="3 2" />
                    )}
                    {!showSmcPreset && showBbOverlay && bbMidPath && (
                      <path d={bbMidPath} fill="none" stroke="#cbd5e1" strokeWidth={0.9} strokeOpacity={0.45} />
                    )}
                    {!showSmcPreset && showBbOverlay && bbLowerPath && (
                      <path d={bbLowerPath} fill="none" stroke="#94a3b8" strokeWidth={1} strokeOpacity={0.6} strokeDasharray="3 2" />
                    )}

                    {/* EMA9, EMA21 & EMA50 overlays (when SMC preset off) */}
                    {!showSmcPreset && showEmaOverlay && emaPath && (
                      <path d={emaPath} fill="none" stroke="#38bdf8" strokeWidth={1.3} strokeOpacity={0.85} />
                    )}
                    {!showSmcPreset && showEmaOverlay && ema21Path && (
                      <path d={ema21Path} fill="none" stroke="#f59e0b" strokeWidth={1.1} strokeOpacity={0.65} strokeDasharray="4 2" />
                    )}
                    {!showSmcPreset && showEma50Overlay && ema50Path && (
                      <path d={ema50Path} fill="none" stroke="#a855f7" strokeWidth={1.15} strokeOpacity={0.75} strokeDasharray="5 3" />
                    )}

                    {/* Screenshot EMA 20/50/100/200 Ribbon (green, magenta, maroon, blue) */}
                    {emaRibbonData && (
                      <g data-testid="tv-overlay-ema-ribbon">
                        {ema20RibbonPath && <path d={ema20RibbonPath} fill="none" stroke="#16a34a" strokeWidth={1.25} strokeOpacity={0.9} />}
                        {ema50RibbonPath && <path d={ema50RibbonPath} fill="none" stroke="#db2777" strokeWidth={1.25} strokeOpacity={0.9} />}
                        {ema100RibbonPath && <path d={ema100RibbonPath} fill="none" stroke="#7f1d1d" strokeWidth={1.3} strokeOpacity={0.9} />}
                        {ema200RibbonPath && <path d={ema200RibbonPath} fill="none" stroke="#2563eb" strokeWidth={1.4} strokeOpacity={0.92} />}
                      </g>
                    )}

                    {/* Additional selected TradingView indicator overlays */}
                    {!showSmcPreset && !emaRibbonData && ema200Path && (
                      <path data-testid="tv-overlay-ema200" d={ema200Path} fill="none" stroke="#f97316" strokeWidth={1.2} strokeOpacity={0.75} />
                    )}
                    {sma20Path && (
                      <path data-testid="tv-overlay-sma20" d={sma20Path} fill="none" stroke="#06b6d4" strokeWidth={1.15} strokeOpacity={0.8} strokeDasharray="2 2" />
                    )}
                    {sma50Path && (
                      <path data-testid="tv-overlay-sma50" d={sma50Path} fill="none" stroke="#eab308" strokeWidth={1.15} strokeOpacity={0.75} strokeDasharray="4 2" />
                    )}
                    {sma200Path && (
                      <path data-testid="tv-overlay-sma200" d={sma200Path} fill="none" stroke="#ec4899" strokeWidth={1.25} strokeOpacity={0.75} strokeDasharray="6 3" />
                    )}
                    {keltnerUpperPath && (
                      <path data-testid="tv-overlay-keltner" d={keltnerUpperPath} fill="none" stroke="#14b8a6" strokeWidth={0.95} strokeOpacity={0.65} strokeDasharray="3 2" />
                    )}
                    {keltnerLowerPath && (
                      <path d={keltnerLowerPath} fill="none" stroke="#14b8a6" strokeWidth={0.95} strokeOpacity={0.65} strokeDasharray="3 2" />
                    )}
                    {donchianUpperPath && (
                      <path data-testid="tv-overlay-donchian" d={donchianUpperPath} fill="none" stroke="#6366f1" strokeWidth={0.95} strokeOpacity={0.65} strokeDasharray="2 3" />
                    )}
                    {donchianLowerPath && (
                      <path d={donchianLowerPath} fill="none" stroke="#6366f1" strokeWidth={0.95} strokeOpacity={0.65} strokeDasharray="2 3" />
                    )}
                    {ichiTenkanPath && (
                      <path data-testid="tv-overlay-ichimoku" d={ichiTenkanPath} fill="none" stroke="#ef4444" strokeWidth={1.0} strokeOpacity={0.75} />
                    )}
                    {ichiKijunPath && (
                      <path d={ichiKijunPath} fill="none" stroke="#3b82f6" strokeWidth={1.0} strokeOpacity={0.75} />
                    )}
                    {superTrendPath && (
                      <g data-testid="tv-overlay-supertrend">
                        {superTrendBullPath && (
                          <path d={superTrendBullPath} fill="none" stroke="#16a34a" strokeWidth={1.5} strokeOpacity={0.92} />
                        )}
                        {superTrendBearPath && (
                          <path d={superTrendBearPath} fill="none" stroke="#dc2626" strokeWidth={1.5} strokeOpacity={0.92} />
                        )}
                        {visibleStFlips.map((f, idx) => {
                          const fx = (f.index - startIdx) * bandW + bandW / 2;
                          const fy = yScale(f.lineValue);
                          const isBuy = f.side === 'Buy';
                          return (
                            <g key={`st-flip-${idx}`} transform={`translate(${fx.toFixed(1)},${(isBuy ? fy + 10 : fy - 14).toFixed(1)})`}>
                              <rect x={-13} y={-6} width={26} height={12} rx={2} fill={isBuy ? '#16a34a' : '#dc2626'} />
                              <text x={0} y={3} textAnchor="middle" fontSize={7.5} fontWeight={700} fill="#ffffff">
                                {f.side}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    )}
                    {!showSmcPreset && psarPoints.length > 0 && (
                      <g data-testid="tv-overlay-psar">
                        {psarPoints.map((pt, idx) => (
                          <circle key={`psar-${idx}`} cx={pt.x} cy={pt.y} r={1.8} fill={pt.bull ? '#10b981' : '#ef4444'} fillOpacity={0.8} />
                        ))}
                      </g>
                    )}
                    {!showSmcPreset && pivotLevels && (
                      <g data-testid="tv-overlay-pivots">
                        <line x1={0} x2={innerW} y1={yScale(pivotLevels.p)} y2={yScale(pivotLevels.p)} stroke="#f59e0b" strokeOpacity={0.55} strokeDasharray="3 3" />
                        <line x1={0} x2={innerW} y1={yScale(pivotLevels.r1)} y2={yScale(pivotLevels.r1)} stroke="#ef4444" strokeOpacity={0.45} strokeDasharray="2 4" />
                        <line x1={0} x2={innerW} y1={yScale(pivotLevels.s1)} y2={yScale(pivotLevels.s1)} stroke="#10b981" strokeOpacity={0.45} strokeDasharray="2 4" />
                      </g>
                    )}

                    {/* Crosshair */}
                    {safeHover !== null && activeBar && (
                      <g className="pointer-events-none">
                        <line
                          x1={safeHover * bandW + bandW / 2}
                          x2={safeHover * bandW + bandW / 2}
                          y1={0}
                          y2={contentBottom}
                          stroke={axisCol}
                          strokeOpacity={0.45}
                          strokeDasharray="3 3"
                        />
                        <line
                          x1={0}
                          x2={innerW}
                          y1={yScale(activeBar.close)}
                          y2={yScale(activeBar.close)}
                          stroke={axisCol}
                          strokeOpacity={0.45}
                          strokeDasharray="3 3"
                        />
                      </g>
                    )}

                    {/* Candles & Volume bars */}
                    {candles.map((c, idx) => {
                      const cx = idx * bandW + bandW / 2;
                      const bullish = c.close >= c.open;
                      const col = bullish ? '#10b981' : '#ef4444';
                      const yH = yScale(c.high);
                      const yL = yScale(c.low);
                      const yO = yScale(c.open);
                      const yC = yScale(c.close);
                      const volH = ((c.volume || 0) / maxVol) * volAreaH;
                      const showTick = candles.length <= 14 || idx % Math.ceil(candles.length / 7) === 0;

                      return (
                        <g
                          key={`${c.date}-${idx}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredCandleIdx(idx)}
                          onMouseLeave={() => setHoveredCandleIdx(null)}
                        >
                          <rect x={idx * bandW} y={0} width={bandW} height={contentBottom} fill="transparent" />
                          {volH > 0 && (
                            <rect
                              x={cx - bodyW / 2}
                              y={volAreaTop + (volAreaH - volH)}
                              width={bodyW}
                              height={Math.max(1, volH)}
                              fill={showTickVolLayer ? (bullish ? '#26a69a' : '#ef5350') : col}
                              fillOpacity={showTickVolLayer ? (showSmcPreset ? 0.52 : 0.36) : 0.28}
                            />
                          )}
                          <line x1={cx} x2={cx} y1={yH} y2={yL} stroke={col} strokeWidth={safeHover === idx ? 2 : 1.3} />
                          <rect
                            x={cx - bodyW / 2}
                            y={Math.min(yO, yC)}
                            width={bodyW}
                            height={Math.max(2, Math.abs(yC - yO))}
                            fill={col}
                            fillOpacity={safeHover === idx ? 1 : 0.88}
                            rx={isPixelTheme ? 0 : 1}
                          />
                          {showTick && (
                            <text x={cx} y={contentBottom + 16} textAnchor="middle" fontSize={9.5} fill={axisCol}>
                              {c.date.length > 10 ? c.date.slice(-5) : c.date.slice(5)}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* RSI(14) Oscillator Sub-Pane (Purple RSI + Yellow SMA signal line matching screenshot) */}
                    {hasRsiPane && rsiPath && (
                      <g data-testid="svg-rsi-pane">
                        <line x1={0} x2={innerW} y1={rsiTop - 5} y2={rsiTop - 5} stroke={gridStroke} />
                        <line x1={0} x2={innerW} y1={rsiY(70)} y2={rsiY(70)} stroke="#f43f5e" strokeOpacity={0.35} strokeDasharray="2 3" />
                        <line x1={0} x2={innerW} y1={rsiY(50)} y2={rsiY(50)} stroke={gridStroke} strokeDasharray="2 4" />
                        <line x1={0} x2={innerW} y1={rsiY(30)} y2={rsiY(30)} stroke="#10b981" strokeOpacity={0.35} strokeDasharray="2 3" />
                        {rsiSignalPath && <path d={rsiSignalPath} fill="none" stroke="#eab308" strokeWidth={1.15} strokeOpacity={0.9} />}
                        <path d={rsiPath} fill="none" stroke="#7e57c2" strokeWidth={1.35} />
                        <text x={2} y={rsiTop + 9} fontSize={9} fill={axisCol}>
                          RSI 14 close{' '}
                          {activeRsiVal !== null && activeRsiVal !== undefined ? (
                            <tspan fill="#7e57c2" fontWeight={600}>{activeRsiVal.toFixed(2)}</tspan>
                          ) : null}
                          {rsiSigData?.latestSignal !== null && rsiSigData?.latestSignal !== undefined ? (
                            <tspan fill="#eab308" fontWeight={600}> · MA {rsiSigData.latestSignal.toFixed(2)}</tspan>
                          ) : null}
                        </text>
                        <text x={innerW + 6} y={rsiY(70)} dy="0.32em" fontSize={8.5} fill={axisCol}>
                          70
                        </text>
                        <text x={innerW + 6} y={rsiY(30)} dy="0.32em" fontSize={8.5} fill={axisCol}>
                          30
                        </text>
                        {activeRsiVal !== null && activeRsiVal !== undefined && (
                          <text x={innerW + 6} y={rsiY(50)} dy="0.32em" fontSize={9.5} fill="#7e57c2" fontWeight={600}>
                            {activeRsiVal.toFixed(1)}
                          </text>
                        )}
                      </g>
                    )}

                    {/* MACD(12,26,9) Oscillator Sub-Pane */}
                    {hasMacdPane && (
                      <g data-testid="svg-macd-pane">
                        <line x1={0} x2={innerW} y1={macdTop - 5} y2={macdTop - 5} stroke={gridStroke} />
                        <line x1={0} x2={innerW} y1={macdY(0)} y2={macdY(0)} stroke={gridStroke} strokeDasharray="2 3" />
                        {windowMacd.map((m, i) => {
                          if (m.histogram === null || !Number.isFinite(m.histogram)) return null;
                          const cx = i * bandW + bandW / 2;
                          const y0 = macdY(0);
                          const yVal = macdY(m.histogram);
                          const h = Math.max(1, Math.abs(yVal - y0));
                          return (
                            <rect
                              key={`macd-h-${i}`}
                              x={cx - bodyW / 2}
                              y={Math.min(y0, yVal)}
                              width={bodyW}
                              height={h}
                              fill={m.histogram >= 0 ? '#10b981' : '#ef4444'}
                              fillOpacity={0.55}
                            />
                          );
                        })}
                        {macdPath && <path d={macdPath} fill="none" stroke="#38bdf8" strokeWidth={1.25} />}
                        {macdSignalPath && <path d={macdSignalPath} fill="none" stroke="#f59e0b" strokeWidth={1.15} />}
                        <text x={2} y={macdTop + 9} fontSize={9} fill={axisCol}>
                          MACD(12,26,9)
                        </text>
                        <text x={innerW + 6} y={macdY(0)} dy="0.32em" fontSize={8.5} fill={axisCol}>
                          0
                        </text>
                        {activeMacdPt?.macd !== null && activeMacdPt?.macd !== undefined && (
                          <text x={innerW + 6} y={macdTop + 12} fontSize={9} fill="#38bdf8" fontWeight={600}>
                            {formatCompactOsc(activeMacdPt.macd)}
                          </text>
                        )}
                      </g>
                    )}
                  </g>
                </svg>
              </div>
            </div>
          );
        })()
      ) : (
        <div
          className={`relative w-full rounded-lg overflow-hidden border border-border-color bg-primary/30 ${
            isFullscreen ? 'flex-1 min-h-[540px]' : 'h-[580px] sm:h-[660px] lg:h-[720px]'
          }`}
        >
          {chartViewMode === 'candle' && quoteLoading && (
            <div className="w-full h-full flex items-center justify-center text-xs text-text-secondary">
              {tr.loadingCandles}
            </div>
          )}
          {(chartViewMode === 'widget' || !quoteLoading) && (
            <iframe
              key={`${resolved.tvSymbol}-${interval}-${theme}-${activeTvStudies.join('|')}-${reloadNonce}`}
              title={`TradingView Chart ${resolved.tvSymbol}`}
              src={widgetUrl}
              onLoad={() => setWidgetLoaded(true)}
              className="w-full h-full border-0"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
            />
          )}
          {chartViewMode === 'widget' && !widgetLoaded && quote?.candles && quote.candles.length > 0 && (
            <button
              type="button"
              onClick={() => setChartViewMode('candle')}
              className="absolute bottom-3 right-3 px-2.5 py-1 rounded border border-border-color bg-zinc-900 text-zinc-100 text-[11px] hover:bg-zinc-800"
            >
              {tr.switchToCandles}
            </button>
          )}
        </div>
      )}

      {quoteError && !quote && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-400">
          <span>{fmtText(tr.feedFallbackErr, { err: quoteError })}</span>
          <button
            type="button"
            onClick={() => {
              setReloadNonce((n) => n + 1);
              void fetchLiveQuote();
            }}
            className="px-2 py-0.5 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
          >
            {tr.retry}
          </button>
        </div>
      )}
      {parsed.note && (
        <p className="text-[11px] text-text-secondary">{parsed.note}</p>
      )}
    </div>
  );

  return isFullscreen && typeof document !== 'undefined'
    ? createPortal(chartCard, document.body)
    : chartCard;
});
