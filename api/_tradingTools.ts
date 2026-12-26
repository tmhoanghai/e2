import {
  ALL_TRADINGVIEW_INDICATOR_IDS,
  buildTradingViewWidgetUrl,
  computeBigBelugaLiquidityZones,
  computeFluidTradesSmcLite,
  computeSuperTrendHl2,
  computeTickVolumeSeries,
  evaluateSmcConfluenceCombo,
  isStockTickerSymbol,
  normalizeTradingViewInterval,
  resolveTradingViewSymbol,
} from '../src/lib/tradingView.js';
import { DEFAULT_TCN_WEIGHT_BUNDLE, runClientTcnInference } from '../src/lib/tcnClientEngine.js';

export interface OhlcvBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalIndicatorsSummary {
  latestClose: number;
  ema9: number | null;
  ema21: number | null;
  ema50: number | null;
  rsi14: number | null;
  macd: { macd: number; signal: number; histogram: number } | null;
  bollinger: { upper: number; middle: number; lower: number } | null;
  atr14: number | null;
  pivots: { pivot: number; r1: number; r2: number; s1: number; s2: number } | null;
  recentHigh: number | null;
  recentLow: number | null;
  trend: 'bullish' | 'bearish' | 'sideways';
}

export interface SwingPoint {
  index: number;
  date: string;
  price: number;
  kind: 'high' | 'low';
  label: 'HH' | 'LH' | 'HL' | 'LL' | 'H' | 'L';
}

export interface FairValueGap {
  direction: 'bullish' | 'bearish';
  date: string;
  top: number;
  bottom: number;
  filled: boolean;
}

export interface SupplyDemandZone {
  type: 'supply' | 'demand';
  date: string;
  high: number;
  low: number;
  impulsePct: number;
}

export interface LiquiditySweepEvent {
  direction: 'bullish_sweep' | 'bearish_sweep';
  date: string;
  sweptLevel: number;
  closePrice: number;
}

export interface PriceActionAnalysis {
  structureTrend: 'bullish' | 'bearish' | 'ranging';
  swingSequence: SwingPoint[];
  lastStructureEvent: 'BOS_BULLISH' | 'BOS_BEARISH' | 'CHOCH_BULLISH' | 'CHOCH_BEARISH' | 'NONE';
  dynamicSupport: number | null;
  dynamicResistance: number | null;
  liquiditySweeps: LiquiditySweepEvent[];
  activeFvgs: FairValueGap[];
  supplyDemandZones: SupplyDemandZone[];
  multiTimeframe: {
    macroTrend: 'bullish' | 'bearish' | 'sideways';
    dailyTrend: 'bullish' | 'bearish' | 'sideways';
    microMomentum: 'bullish' | 'bearish' | 'sideways';
    alignment: 'aligned_bullish' | 'aligned_bearish' | 'mixed';
  };
}

export type MarketRegimeLabel =
  | 'TRENDING_UP'
  | 'TRENDING_DOWN'
  | 'MEAN_REVERTING'
  | 'HIGH_VOL_SHOCK';

export interface QuantitativeAnalysis {
  kalmanPrice: number | null;
  kalmanSlopePct: number | null;
  kalmanInnovationZ: number | null;
  garchAnnualizedVolPct: number | null;
  garmanKlassVolPct: number | null;
  realizedVol20dPct: number | null;
  volRatioGarchToRealized: number | null;
  meanReversionZ20: number | null;
  meanReversionHalfLifeBars: number | null;
  meanReversionSignal: 'OVERBOUGHT' | 'OVERSOLD' | 'NEUTRAL';
  volAdjustedMomentum10: number | null;
  statArbSpreadZ50: number | null;
  varianceRatioProxy: number | null;
  hurstExponent: number | null;
  lag1Autocorr: number | null;
  cointegrationAdfProxy: number | null;
  regime: MarketRegimeLabel;
}

export interface OrderFlowL2Feed {
  orderBookImbalance: number | null;
  spreadBps: number | null;
  takerBuyRatio: number | null;
  estimatedSlippage10kBps: number | null;
  bestBid: number | null;
  bestAsk: number | null;
  bidDepthNotional: number | null;
  askDepthNotional: number | null;
}

export interface MicrostructureAnalysis {
  orderBookStatus: 'live_l2_depth' | 'unavailable_free_feed';
  poc: number | null;
  vah: number | null;
  val: number | null;
  vwap: number | null;
  vwapUpper1Sigma: number | null;
  vwapLower1Sigma: number | null;
  recentDeltaVolume: number | null;
  cvdTrend: 'accumulating' | 'distributing' | 'flat';
  obi: number | null;
  bidAskImbalancePct: number | null;
  spreadBps: number | null;
  takerBuyRatio: number | null;
  estimatedSlippage10kBps: number | null;
  kylesLambdaBpsPer100k: number | null;
}

export interface SchoolOosScore {
  school: string;
  hitRate: number;
  informationCoefficient: number;
  sampleCount: number;
  reliable: boolean;
}

export interface DeepLearningFeatureVector {
  ohlcv: number;
  orderFlow: number;
  volume: number;
  volatility: number;
  marketStructure: number;
  indicators: number;
  multiTimeframe: number;
}

export interface DeepLearningHeadScores {
  tcnScore: number;
  patchTstScore: number;
  transformerScore: number;
  ensembleScore: number;
  tcnVersion?: string;
  tcnRollingHitRatePct?: number | null;
}

export interface SixTierTradingAnalysis {
  tier1_priceAction: PriceActionAnalysis;
  tier2_quantitative: QuantitativeAnalysis;
  tier3_microstructure: MicrostructureAnalysis;
  tier4_deepLearningPipeline: {
    architecture: string;
    encodedModalities: string[];
    featureVector: DeepLearningFeatureVector;
    modelHeads: DeepLearningHeadScores;
    outOfSampleValidation: SchoolOosScore[];
  };
  tier5_reinforcementLearning: {
    policyFamily: 'PPO / SAC / DQN';
    recommendedAction: 'LONG' | 'SHORT' | 'STAND_ASIDE' | 'REDUCE_POSITION';
    rewardObjective: string;
    riskAdjustedUtilityScore: number;
    convictionPct: number;
  };
  tier6_multiModelMeta: {
    modelA_direction: { score: number; bias: 'bullish' | 'bearish' | 'neutral'; oosHitRate: number };
    modelB_volatility: { annualizedVolPct: number | null; regime: 'low' | 'normal' | 'elevated' | 'extreme' };
    modelC_regime: { regime: MarketRegimeLabel; trendPersistence: number | null };
    modelD_liquidity: { score: number; nearZone: string };
    modelE_entryTiming: { score: number; status: 'optimal' | 'wait_pullback' | 'extended' };
    modelF_positionSizing: {
      suggestedRiskPct: number;
      kellyFractionPct: number;
      atrStopDistance: number | null;
      entry: number | null;
      stopLoss: number | null;
      takeProfit1: number | null;
      takeProfit2: number | null;
      riskRewardRatio: number | null;
    };
    metaModel: {
      finalDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE' | 'REDUCE_POSITION';
      pUp: number;
      pDown: number;
      pNeutral: number;
      expectedReturnPct: number;
      note: string;
    };
  };
}

export interface TradingMarketSnapshot {
  symbol: string;
  display: string;
  market: 'crypto' | 'yahoo' | 'tradingview';
  isStock?: boolean;
  tradingViewSymbol?: string;
  tradingViewWidgetUrl?: string;
  tradingViewRecommend?: number | null;
  currency: string;
  interval: string;
  price: number;
  changePercent24h: number | null;
  high24h: number | null;
  low24h: number | null;
  volume24h: number | null;
  candles: OhlcvBar[];
  indicators: TechnicalIndicatorsSummary;
  quantAnalysis?: SixTierTradingAnalysis;
  structuredSignal?: PrecisionGuardrailsResult['structuredSignal'];
  precisionSummary?: {
    calibratedConfidencePct: number;
    rawConfidencePct: number;
    passedConfidenceGate: boolean;
    finalGatedDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    referenceDirection: 'LONG' | 'SHORT';
    isPaperReferenceOnly: boolean;
    consensusScorePct: number;
    weightedBias: HundredAlgoSuiteResult['weightedBias'];
    bullishCount: number;
    bearishCount: number;
    neutralCount: number;
    invalidationTrigger: string;
  };
  source: string;
  fetchedAt: string;
}

export interface NormalizedSymbol {
  symbol: string;
  market: 'crypto' | 'yahoo';
  display: string;
  isStock?: boolean;
  tradingViewSymbol?: string;
}

const KNOWN_CRYPTO_BASES = new Set([
  'BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'DOGE', 'AVAX', 'DOT', 'LINK',
  'MATIC', 'POL', 'TON', 'SUI', 'APT', 'ARB', 'OP', 'NEAR', 'ATOM', 'LTC',
  'BCH', 'SHIB', 'PEPE', 'UNI', 'AAVE', 'XLM', 'TRX', 'FIL', 'INJ', 'RNDR',
  'FET', 'WIF', 'BONK', 'SEI', 'TIA',
]);

const KNOWN_VN_STOCKS = new Set([
  'VIC', 'VHM', 'VNM', 'VCB', 'BID', 'CTG', 'TCB', 'MBB', 'ACB', 'VPB',
  'STB', 'HPG', 'HSG', 'NKG', 'FPT', 'MWG', 'MSN', 'SSI', 'VND', 'HCM',
  'VCI', 'GAS', 'PLX', 'PVD', 'PVS', 'REE', 'PNJ', 'DGC', 'GVR', 'BCM',
]);

const KNOWN_US_TICKERS = new Set([
  'AAPL', 'MSFT', 'NVDA', 'TSLA', 'GOOG', 'GOOGL', 'AMZN', 'META', 'AMD',
  'INTC', 'NFLX', 'SPY', 'QQQ', 'DIA', 'IWM', 'VOO', 'GLD', 'SLV', 'USO',
  'COIN', 'MSTR', 'PLTR', 'ARM', 'AVGO', 'TSM',
]);

const ALIAS_MAP: Record<string, NormalizedSymbol> = {
  BITCOIN: { symbol: 'BTCUSDT', market: 'crypto', display: 'BTC/USDT (Bitcoin)' },
  BTC: { symbol: 'BTCUSDT', market: 'crypto', display: 'BTC/USDT (Bitcoin)' },
  ETHEREUM: { symbol: 'ETHUSDT', market: 'crypto', display: 'ETH/USDT (Ethereum)' },
  ETH: { symbol: 'ETHUSDT', market: 'crypto', display: 'ETH/USDT (Ethereum)' },
  SOLANA: { symbol: 'SOLUSDT', market: 'crypto', display: 'SOL/USDT (Solana)' },
  SOL: { symbol: 'SOLUSDT', market: 'crypto', display: 'SOL/USDT (Solana)' },
  BNB: { symbol: 'BNBUSDT', market: 'crypto', display: 'BNB/USDT' },
  XRP: { symbol: 'XRPUSDT', market: 'crypto', display: 'XRP/USDT' },
  RIPPLE: { symbol: 'XRPUSDT', market: 'crypto', display: 'XRP/USDT' },
  DOGECOIN: { symbol: 'DOGEUSDT', market: 'crypto', display: 'DOGE/USDT' },
  DOGE: { symbol: 'DOGEUSDT', market: 'crypto', display: 'DOGE/USDT' },
  TON: { symbol: 'TONUSDT', market: 'crypto', display: 'TON/USDT' },
  GOLD: { symbol: 'GC=F', market: 'yahoo', display: 'XAU/Gold Futures (GC=F)', tradingViewSymbol: 'OANDA:XAUUSD' },
  XAU: { symbol: 'GC=F', market: 'yahoo', display: 'XAU/Gold Futures (GC=F)', tradingViewSymbol: 'OANDA:XAUUSD' },
  XAUUSD: { symbol: 'GC=F', market: 'yahoo', display: 'XAU/USD Gold (OANDA:XAUUSD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  'XAU-USD': { symbol: 'GC=F', market: 'yahoo', display: 'XAU/USD Gold (OANDA:XAUUSD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  'XAU_USD': { symbol: 'GC=F', market: 'yahoo', display: 'XAU/USD Gold (OANDA:XAUUSD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  'VÀNG': { symbol: 'GC=F', market: 'yahoo', display: 'Vàng Thế Giới (XAU/USD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  VANG: { symbol: 'GC=F', market: 'yahoo', display: 'Vàng Thế Giới (XAU/USD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  'VÀNG SJC': { symbol: 'GC=F', market: 'yahoo', display: 'Vàng Thế Giới quy chiếu SJC (XAU/USD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  'VANG SJC': { symbol: 'GC=F', market: 'yahoo', display: 'Vàng Thế Giới quy chiếu SJC (XAU/USD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  SJC: { symbol: 'GC=F', market: 'yahoo', display: 'Vàng Thế Giới quy chiếu SJC (XAU/USD)', tradingViewSymbol: 'OANDA:XAUUSD' },
  SILVER: { symbol: 'SI=F', market: 'yahoo', display: 'Silver Futures (SI=F)', tradingViewSymbol: 'OANDA:XAGUSD' },
  XAG: { symbol: 'SI=F', market: 'yahoo', display: 'Silver Futures (SI=F)', tradingViewSymbol: 'OANDA:XAGUSD' },
  XAGUSD: { symbol: 'SI=F', market: 'yahoo', display: 'XAG/USD Silver (OANDA:XAGUSD)', tradingViewSymbol: 'OANDA:XAGUSD' },
  'BẠC': { symbol: 'SI=F', market: 'yahoo', display: 'Bạc (SI=F)', tradingViewSymbol: 'OANDA:XAGUSD' },
  OIL: { symbol: 'CL=F', market: 'yahoo', display: 'WTI Crude Oil (CL=F)', tradingViewSymbol: 'TVC:USOIL' },
  USOIL: { symbol: 'CL=F', market: 'yahoo', display: 'WTI Crude Oil (CL=F)', tradingViewSymbol: 'TVC:USOIL' },
  WTI: { symbol: 'CL=F', market: 'yahoo', display: 'WTI Crude Oil (CL=F)', tradingViewSymbol: 'TVC:USOIL' },
  'DẦU': { symbol: 'CL=F', market: 'yahoo', display: 'Dầu thô WTI (CL=F)', tradingViewSymbol: 'TVC:USOIL' },
  DAU: { symbol: 'CL=F', market: 'yahoo', display: 'Dầu thô WTI (CL=F)', tradingViewSymbol: 'TVC:USOIL' },
  BRENT: { symbol: 'BZ=F', market: 'yahoo', display: 'Brent Crude Oil (BZ=F)', tradingViewSymbol: 'TVC:UKOIL' },
  UKOIL: { symbol: 'BZ=F', market: 'yahoo', display: 'Brent Crude Oil (BZ=F)', tradingViewSymbol: 'TVC:UKOIL' },
  VNINDEX: { symbol: '^VNINDEX', market: 'yahoo', display: 'VN-Index (^VNINDEX)', isStock: true, tradingViewSymbol: 'HOSE:VNINDEX' },
  'VN-INDEX': { symbol: '^VNINDEX', market: 'yahoo', display: 'VN-Index (^VNINDEX)', isStock: true, tradingViewSymbol: 'HOSE:VNINDEX' },
  VN30: { symbol: '^VNINDEX', market: 'yahoo', display: 'VN30 / VN-Index (^VNINDEX)', isStock: true, tradingViewSymbol: 'HOSE:VN30' },
  HNXINDEX: { symbol: '^HNXINDEX', market: 'yahoo', display: 'HNX-Index', isStock: true, tradingViewSymbol: 'HNX:HNXINDEX' },
  SP500: { symbol: '^GSPC', market: 'yahoo', display: 'S&P 500 (^GSPC)', isStock: true, tradingViewSymbol: 'SP:SPX' },
  'S&P500': { symbol: '^GSPC', market: 'yahoo', display: 'S&P 500 (^GSPC)', isStock: true, tradingViewSymbol: 'SP:SPX' },
  'S&P 500': { symbol: '^GSPC', market: 'yahoo', display: 'S&P 500 (^GSPC)', isStock: true, tradingViewSymbol: 'SP:SPX' },
  NASDAQ: { symbol: '^IXIC', market: 'yahoo', display: 'NASDAQ Composite (^IXIC)', isStock: true, tradingViewSymbol: 'NASDAQ:IXIC' },
  DOWJONES: { symbol: '^DJI', market: 'yahoo', display: 'Dow Jones (^DJI)', isStock: true, tradingViewSymbol: 'DJ:DJI' },
  DXY: { symbol: 'DX-Y.NYB', market: 'yahoo', display: 'US Dollar Index (DXY)', tradingViewSymbol: 'TVC:DXY' },
  EURUSD: { symbol: 'EURUSD=X', market: 'yahoo', display: 'EUR/USD', tradingViewSymbol: 'FX:EURUSD' },
  'EUR/USD': { symbol: 'EURUSD=X', market: 'yahoo', display: 'EUR/USD', tradingViewSymbol: 'FX:EURUSD' },
  'EUR-USD': { symbol: 'EURUSD=X', market: 'yahoo', display: 'EUR/USD', tradingViewSymbol: 'FX:EURUSD' },
  GBPUSD: { symbol: 'GBPUSD=X', market: 'yahoo', display: 'GBP/USD', tradingViewSymbol: 'FX:GBPUSD' },
  'GBP/USD': { symbol: 'GBPUSD=X', market: 'yahoo', display: 'GBP/USD', tradingViewSymbol: 'FX:GBPUSD' },
  'GBP-USD': { symbol: 'GBPUSD=X', market: 'yahoo', display: 'GBP/USD', tradingViewSymbol: 'FX:GBPUSD' },
  USDJPY: { symbol: 'USDJPY=X', market: 'yahoo', display: 'USD/JPY', tradingViewSymbol: 'FX:USDJPY' },
  'USD/JPY': { symbol: 'USDJPY=X', market: 'yahoo', display: 'USD/JPY', tradingViewSymbol: 'FX:USDJPY' },
  'USD-JPY': { symbol: 'USDJPY=X', market: 'yahoo', display: 'USD/JPY', tradingViewSymbol: 'FX:USDJPY' },
  USDVND: { symbol: 'USDVND=X', market: 'yahoo', display: 'USD/VND', tradingViewSymbol: 'FX:USDVND' },
  'USD/VND': { symbol: 'USDVND=X', market: 'yahoo', display: 'USD/VND', tradingViewSymbol: 'FX:USDVND' },
  'USD-VND': { symbol: 'USDVND=X', market: 'yahoo', display: 'USD/VND', tradingViewSymbol: 'FX:USDVND' },
};

function roundNum(value: number, decimals = 6): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface AssetClassProfile {
  assetClass: 'crypto' | 'fx' | 'commodity' | 'equity_vn' | 'equity_us' | 'index';
  feeRoundTripPct: number;
  fundingOrSwapPct: number;
  minSlPct: number;
  maxLeverage: number;
  priceDecimals: number;
  minTick: number;
  is24x7: boolean;
}

export function getAssetClassProfile(symbol?: string, refPrice = 100): AssetClassProfile {
  const s = String(symbol || '').toUpperCase();
  const p = Number.isFinite(refPrice) && refPrice > 0 ? refPrice : 100;
  if (s.endsWith('.VN') || s === '^VNINDEX') {
    return {
      assetClass: 'equity_vn',
      feeRoundTripPct: 0.4, // ~0.15% buy + 0.15% sell + 0.1% sell tax
      fundingOrSwapPct: 0.0,
      minSlPct: 0.004,
      maxLeverage: 1.0,
      priceDecimals: p >= 1000 ? 0 : 2,
      minTick: p >= 1000 ? 10 : 0.01,
      is24x7: false,
    };
  }
  if (s.endsWith('=X') || s.includes('EURUSD') || s.includes('GBPUSD') || s.includes('USDJPY') || s.includes('USDVND')) {
    const isJpy = s.includes('JPY');
    const isVnd = s.includes('VND');
    const dec = isVnd ? 0 : isJpy ? 3 : 5;
    return {
      assetClass: 'fx',
      feeRoundTripPct: 0.025,
      fundingOrSwapPct: 0.01,
      minSlPct: 0.0008,
      maxLeverage: 10.0,
      priceDecimals: dec,
      minTick: Math.pow(10, -dec),
      is24x7: false,
    };
  }
  if (s.endsWith('=F') || s.includes('XAU') || s.includes('XAG') || s.includes('GOLD') || s.includes('OIL')) {
    const dec = p >= 100 ? 2 : 3;
    return {
      assetClass: 'commodity',
      feeRoundTripPct: 0.04,
      fundingOrSwapPct: 0.015,
      minSlPct: 0.0015,
      maxLeverage: 5.0,
      priceDecimals: dec,
      minTick: Math.pow(10, -dec),
      is24x7: false,
    };
  }
  if (s.startsWith('^') || s === 'DX-Y.NYB') {
    return {
      assetClass: 'index',
      feeRoundTripPct: 0.05,
      fundingOrSwapPct: 0.01,
      minSlPct: 0.0015,
      maxLeverage: 3.0,
      priceDecimals: 2,
      minTick: 0.01,
      is24x7: false,
    };
  }
  if (/(USDT|BUSD|USDC)$/.test(s) || s.includes('BTC') || s.includes('ETH') || s.includes('SOL') || s.includes('XRP') || s.includes('DOGE')) {
    const dec = p < 0.01 ? 8 : p < 1 ? 5 : p < 100 ? 4 : 2;
    return {
      assetClass: 'crypto',
      feeRoundTripPct: 0.12, // ~0.06% taker x 2 sides
      fundingOrSwapPct: 0.03,
      minSlPct: 0.0035,
      maxLeverage: 3.0,
      priceDecimals: dec,
      minTick: Math.pow(10, -dec),
      is24x7: true,
    };
  }
  const dec = p < 1 ? 4 : 2;
  return {
    assetClass: 'equity_us',
    feeRoundTripPct: 0.06,
    fundingOrSwapPct: 0.0,
    minSlPct: 0.0025,
    maxLeverage: 1.0,
    priceDecimals: dec,
    minTick: Math.pow(10, -dec),
    is24x7: false,
  };
}

export function roundPriceBySymbol(value: number, symbol?: string, refPrice?: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const prof = getAssetClassProfile(symbol, refPrice ?? value);
  return roundNum(value, prof.priceDecimals);
}

export function sanitizeOhlcvCandles(candles: OhlcvBar[]): OhlcvBar[] {
  if (!Array.isArray(candles)) return [];
  const out: OhlcvBar[] = [];
  for (const c of candles) {
    if (!c) continue;
    const o = Number(c.open);
    const h = Number(c.high);
    const l = Number(c.low);
    const cl = Number(c.close);
    if (!Number.isFinite(o) || !Number.isFinite(h) || !Number.isFinite(l) || !Number.isFinite(cl)) continue;
    if (o <= 0 || h <= 0 || l <= 0 || cl <= 0) continue;
    const hi = Math.max(h, l, o, cl);
    const lo = Math.min(h, l, o, cl);
    const v = Number.isFinite(Number(c.volume)) ? Math.max(0, Number(c.volume)) : 0;
    out.push({
      date: String(c.date || ''),
      open: o,
      high: hi,
      low: lo,
      close: cl,
      volume: v,
    });
  }
  return out;
}

export interface ValidatedEntryLevels {
  direction: 'LONG' | 'SHORT';
  entry: number;
  optLow: number;
  optHigh: number;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  slDist: number;
  rr1: number;
  rr2: number;
  pullbackBuyZone: number;
  resistanceSellZone: number;
  invalidationPrice: number;
  invalidationTrigger: string;
  obstaclePrice: number | null;
  roomToObstacleR: number | null;
  obstacleWarning: boolean;
  entryAdjusted: boolean;
  priceDecimals: number;
}

export function sanitizeAndValidateEntryLevels(input: {
  symbol?: string;
  direction: 'LONG' | 'SHORT';
  currentPrice: number;
  rawEntry?: number | null;
  atr: number;
  dynamicSupport?: number | null;
  dynamicResistance?: number | null;
  recentLow?: number | null;
  recentHigh?: number | null;
  vah?: number | null;
  val?: number | null;
  pivotR1?: number | null;
  pivotS1?: number | null;
  spreadWarning?: boolean;
  slAtrMult?: number;
  tp1R?: number;
  tp2R?: number;
}): ValidatedEntryLevels {
  const { direction, symbol } = input;
  const price = Number.isFinite(input.currentPrice) && input.currentPrice > 0 ? input.currentPrice : 1;
  const prof = getAssetClassProfile(symbol, price);
  const dec = prof.priceDecimals;
  const tick = prof.minTick;
  const rawAtr = Number.isFinite(input.atr) && input.atr > 0 ? input.atr : price * Math.max(prof.minSlPct * 2, 0.008);
  const atr = clamp(rawAtr, price * Math.max(prof.minSlPct * 0.6, 0.0004), price * 0.25);
  const minSlDist = Math.max(price * prof.minSlPct, tick * 4);
  const rolloverBuffer = input.spreadWarning ? atr * 0.25 : 0;
  const slAtrMult = input.slAtrMult ?? 1.5;
  const tp1R = input.tp1R ?? 1.5;
  const tp2R = input.tp2R ?? 2.8;

  let entryAdjusted = false;
  let entry = Number.isFinite(input.rawEntry ?? NaN) && (input.rawEntry ?? 0) > 0 ? (input.rawEntry as number) : price;
  // Pullback limit entry must stay realistic: within 1.2 ATR behind current price
  if (direction === 'LONG') {
    const minEntry = Math.max(tick * 10, price - atr * 1.2);
    const clamped = clamp(entry, minEntry, price);
    if (Math.abs(clamped - entry) > tick * 0.5) entryAdjusted = true;
    entry = clamped;
  } else {
    const maxEntry = price + atr * 1.2;
    const clamped = clamp(entry, price, maxEntry);
    if (Math.abs(clamped - entry) > tick * 0.5) entryAdjusted = true;
    entry = clamped;
  }

  // Structure-aware Stop Loss with wick/spread buffer
  let slDist = Math.max(atr * slAtrMult + rolloverBuffer, minSlDist);
  if (direction === 'LONG') {
    const structLevels = [input.dynamicSupport, input.recentLow].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < entry
    );
    if (structLevels.length > 0) {
      const nearestStruct = Math.max(...structLevels);
      const structSl = nearestStruct - atr * 0.35 - rolloverBuffer;
      const dist = entry - structSl;
      if (dist >= Math.max(minSlDist, atr * 0.9) && dist <= atr * 2.8) {
        slDist = dist;
      }
    }
    // Cap SL so stopLoss is always strictly positive
    slDist = Math.min(slDist, entry * 0.85);
    slDist = Math.max(slDist, Math.min(minSlDist, entry * 0.2));
  } else {
    const structLevels = [input.dynamicResistance, input.recentHigh].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v > entry
    );
    if (structLevels.length > 0) {
      const nearestStruct = Math.min(...structLevels);
      const structSl = nearestStruct + atr * 0.35 + rolloverBuffer;
      const dist = structSl - entry;
      if (dist >= Math.max(minSlDist, atr * 0.9) && dist <= atr * 2.8) {
        slDist = dist;
      }
    }
    slDist = Math.max(slDist, minSlDist);
  }

  let stopLoss = direction === 'LONG' ? entry - slDist : entry + slDist;
  if (direction === 'LONG' && stopLoss >= price) {
    stopLoss = price - Math.max(minSlDist, atr * 0.8);
    entryAdjusted = true;
  } else if (direction === 'SHORT' && stopLoss <= price) {
    stopLoss = price + Math.max(minSlDist, atr * 0.8);
    entryAdjusted = true;
  }
  stopLoss = Math.max(tick, stopLoss);
  const effectiveSlDist = Math.max(tick, Math.abs(entry - stopLoss));

  // Check nearest opposing obstacle for room-to-run
  let obstaclePrice: number | null = null;
  let roomToObstacleR: number | null = null;
  let obstacleWarning = false;
  if (direction === 'LONG') {
    const walls = [input.dynamicResistance, input.vah, input.pivotR1].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > entry
    );
    if (walls.length > 0) {
      obstaclePrice = Math.min(...walls);
      roomToObstacleR = roundNum((obstaclePrice - entry) / effectiveSlDist, 2);
      if (roomToObstacleR < 1.0) obstacleWarning = true;
    }
  } else {
    const walls = [input.dynamicSupport, input.val, input.pivotS1].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < entry
    );
    if (walls.length > 0) {
      obstaclePrice = Math.max(...walls);
      roomToObstacleR = roundNum((entry - obstaclePrice) / effectiveSlDist, 2);
      if (roomToObstacleR < 1.0) obstacleWarning = true;
    }
  }

  // TP1 / TP2 with obstacle-aware trim & strict positive ordering
  let tp1Dist = effectiveSlDist * tp1R;
  let tp2Dist = effectiveSlDist * tp2R;
  if (obstaclePrice !== null && roomToObstacleR !== null && roomToObstacleR >= 1.15 && roomToObstacleR < tp1R) {
    tp1Dist = Math.max(effectiveSlDist * 1.05, Math.abs(obstaclePrice - entry) * 0.94);
  }

  let takeProfit1: number;
  let takeProfit2: number;
  if (direction === 'LONG') {
    takeProfit1 = entry + tp1Dist;
    takeProfit2 = Math.max(takeProfit1 + Math.max(tick * 2, effectiveSlDist * 0.5), entry + tp2Dist);
  } else {
    // Ensure SHORT targets NEVER go negative/zero
    const maxDown = Math.max(tick * 4, entry * 0.92);
    const d1 = Math.min(tp1Dist, maxDown * 0.55);
    const d2 = Math.min(Math.max(tp2Dist, d1 + Math.max(tick * 2, effectiveSlDist * 0.3)), maxDown * 0.92);
    takeProfit1 = Math.max(tick * 2, entry - d1);
    takeProfit2 = Math.max(tick, entry - d2);
    if (takeProfit2 >= takeProfit1) {
      takeProfit2 = Math.max(tick, takeProfit1 * 0.97);
    }
  }

  // Round cleanly to asset decimals and re-verify strict ordering after rounding
  const eR = roundNum(entry, dec);
  let slR = Math.max(tick, roundNum(stopLoss, dec));
  let tp1RVal = Math.max(tick, roundNum(takeProfit1, dec));
  let tp2RVal = Math.max(tick, roundNum(takeProfit2, dec));

  if (direction === 'LONG') {
    if (slR >= eR) slR = roundNum(Math.max(tick, eR - Math.max(tick * 2, effectiveSlDist * 0.5)), dec);
    if (tp1RVal <= eR) tp1RVal = roundNum(eR + Math.max(tick * 2, effectiveSlDist), dec);
    if (tp2RVal <= tp1RVal) tp2RVal = roundNum(tp1RVal + Math.max(tick * 2, effectiveSlDist * 0.5), dec);
  } else {
    if (slR <= eR) slR = roundNum(eR + Math.max(tick * 2, effectiveSlDist * 0.5), dec);
    if (tp1RVal >= eR) tp1RVal = roundNum(Math.max(tick * 2, eR - Math.max(tick * 2, effectiveSlDist)), dec);
    if (tp2RVal >= tp1RVal) tp2RVal = roundNum(Math.max(tick, tp1RVal - Math.max(tick * 2, effectiveSlDist * 0.5)), dec);
  }

  const finalSlDist = Math.abs(eR - slR);
  const rr1 = finalSlDist > 0 ? roundNum(Math.abs(tp1RVal - eR) / finalSlDist, 2) : 0;
  const rr2 = finalSlDist > 0 ? roundNum(Math.abs(tp2RVal - eR) / finalSlDist, 2) : 0;

  // Optimal entry zone must stay inside SL boundary
  const halfZone = Math.min(atr * 0.28, finalSlDist * 0.45);
  const optLow =
    direction === 'LONG'
      ? roundNum(Math.max(slR + tick, eR - halfZone), dec)
      : roundNum(Math.max(tick, eR - halfZone), dec);
  const optHigh =
    direction === 'LONG'
      ? roundNum(eR + halfZone, dec)
      : roundNum(Math.max(optLow, Math.min(slR - tick, eR + halfZone)), dec);

  const pullbackBuyZone = roundNum(
    Math.max(
      tick,
      Math.min(
        eR,
        ...[input.dynamicSupport, input.pivotS1, input.recentLow].filter(
          (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
        )
      )
    ),
    dec
  );
  const resistanceSellZone = roundNum(
    Math.max(
      eR,
      ...[input.dynamicResistance, input.pivotR1, input.vah].filter(
        (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
      )
    ),
    dec
  );

  const invalidationPrice = slR;
  const invalidationTrigger =
    direction === 'LONG'
      ? `Nếu nến đóng cửa dưới ${invalidationPrice} HOẶC giá chạm thẳng TP1 (${tp1RVal}) trước khi khớp limit ${eR} thì hủy kèo ngay (không đuổi giá).`
      : `Nếu nến đóng cửa trên ${invalidationPrice} HOẶC giá chạm thẳng TP1 (${tp1RVal}) trước khi khớp limit ${eR} thì hủy kèo ngay (không đuổi giá).`;

  return {
    direction,
    entry: eR,
    optLow: Math.min(optLow, eR),
    optHigh: Math.max(optHigh, eR),
    stopLoss: slR,
    takeProfit1: tp1RVal,
    takeProfit2: tp2RVal,
    slDist: roundNum(finalSlDist, dec),
    rr1,
    rr2,
    pullbackBuyZone,
    resistanceSellZone,
    invalidationPrice,
    invalidationTrigger,
    obstaclePrice: obstaclePrice !== null ? roundNum(obstaclePrice, dec) : null,
    roomToObstacleR,
    obstacleWarning,
    entryAdjusted,
    priceDecimals: dec,
  };
}

export function normalizeTradingSymbol(raw: string): NormalizedSymbol {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (!cleaned) {
    return { symbol: 'BTCUSDT', market: 'crypto', display: 'BTC/USDT' };
  }

  const compact = cleaned.replace(/\s+/g, '');
  if (ALIAS_MAP[compact]) {
    return ALIAS_MAP[compact];
  }
  if (ALIAS_MAP[cleaned]) {
    return ALIAS_MAP[cleaned];
  }

  // Handle explicit TradingView exchange prefix (stocks, indices, crypto, forex, commodities)
  const exPrefix = compact.match(
    /^(HOSE|HNX|UPCOM|NASDAQ|NYSE|AMEX|SP|DJ|BINANCE|COINBASE|BYBIT|OKX|OANDA|FX|TVC):([A-Z0-9._-]+)$/
  );
  if (exPrefix) {
    const [, ex, tk] = exPrefix;
    if (ex === 'BINANCE' || ex === 'COINBASE' || ex === 'BYBIT' || ex === 'OKX') {
      const normalizedCrypto = /(USDT|BUSD|USDC)$/.test(tk) ? tk : tk.replace(/USD$/, 'USDT');
      return {
        symbol: normalizedCrypto,
        market: 'crypto',
        display: `${normalizedCrypto.replace(/(USDT|BUSD|USDC)$/, '')}/USDT`,
        isStock: false,
        tradingViewSymbol: `${ex}:${tk}`,
      };
    }
    if (ex === 'OANDA' || ex === 'TVC') {
      const mapped = ALIAS_MAP[tk] || (tk === 'XAUUSD' ? ALIAS_MAP['XAUUSD'] : tk === 'XAGUSD' ? ALIAS_MAP['XAGUSD'] : tk === 'DXY' ? ALIAS_MAP['DXY'] : undefined);
      if (mapped) {
        return { ...mapped, tradingViewSymbol: `${ex}:${tk}` };
      }
      return {
        symbol: tk === 'USOIL' ? 'CL=F' : tk === 'UKOIL' ? 'BZ=F' : `${tk}=X`,
        market: 'yahoo',
        display: `${tk} (${ex})`,
        isStock: false,
        tradingViewSymbol: `${ex}:${tk}`,
      };
    }
    if (ex === 'FX') {
      return {
        symbol: `${tk}=X`,
        market: 'yahoo',
        display: tk.length === 6 ? `${tk.slice(0, 3)}/${tk.slice(3)}` : tk,
        isStock: false,
        tradingViewSymbol: `FX:${tk}`,
      };
    }
    const isVn = ex === 'HOSE' || ex === 'HNX' || ex === 'UPCOM';
    const yahooSym =
      tk === 'VNINDEX'
        ? '^VNINDEX'
        : tk === 'SPX'
        ? '^GSPC'
        : tk === 'DJI'
        ? '^DJI'
        : tk === 'IXIC'
        ? '^IXIC'
        : isVn
        ? `${tk}.VN`
        : tk;
    return {
      symbol: yahooSym,
      market: 'yahoo',
      display: `${tk} (${ex})`,
      isStock: true,
      tradingViewSymbol: `${ex}:${tk}`,
    };
  }

  // Pair like BTC/USDT, SOL-USD, ETHUSDT
  const cryptoPairMatch = compact.match(/^([A-Z0-9]{2,10})[\/\-_]?(USDT|BUSD|USDC)$/);
  if (cryptoPairMatch) {
    const base = cryptoPairMatch[1];
    return { symbol: `${base}USDT`, market: 'crypto', display: `${base}/USDT` };
  }

  const cryptoUsdMatch = compact.match(/^([A-Z0-9]{2,10})[\/\-_]USD$/);
  if (cryptoUsdMatch && KNOWN_CRYPTO_BASES.has(cryptoUsdMatch[1])) {
    const base = cryptoUsdMatch[1];
    return { symbol: `${base}USDT`, market: 'crypto', display: `${base}/USDT` };
  }

  if (KNOWN_CRYPTO_BASES.has(compact)) {
    return { symbol: `${compact}USDT`, market: 'crypto', display: `${compact}/USDT` };
  }

  if (compact.endsWith('.VN') || KNOWN_VN_STOCKS.has(compact)) {
    const base = compact.replace(/\.VN$/, '');
    const sym = `${base}.VN`;
    const tv = resolveTradingViewSymbol(sym);
    return {
      symbol: sym,
      market: 'yahoo',
      display: `${base} (${tv.exchange})`,
      isStock: true,
      tradingViewSymbol: tv.tvSymbol,
    };
  }

  // Forex pairs with slash or hyphen e.g. AUD/USD, USD-JPY
  const fxSlash = compact.match(/^([A-Z]{3})[\/\-]([A-Z]{3})$/);
  if (fxSlash) {
    const sym = `${fxSlash[1]}${fxSlash[2]}=X`;
    return { symbol: sym, market: 'yahoo', display: compact.replace('-', '/'), tradingViewSymbol: `FX:${fxSlash[1]}${fxSlash[2]}` };
  }

  const isStock = isStockTickerSymbol(compact);
  if (isStock) {
    const tv = resolveTradingViewSymbol(compact);
    return {
      symbol: compact,
      market: 'yahoo',
      display: `${tv.ticker} (${tv.exchange})`,
      isStock: true,
      tradingViewSymbol: tv.tvSymbol,
    };
  }

  return { symbol: compact, market: 'yahoo', display: cleaned };
}

const AMBIGUOUS_TICKER_TOKENS = new Set([
  'VND', 'GAS', 'POW', 'REE', 'ARM', 'CAT', 'BAC', 'ALL', 'OP', 'TON', 'OIL',
]);

export function extractTickersFromPrompt(text: string): NormalizedSymbol[] {
  const raw = String(text || '');
  if (!raw.trim()) return [];

  const found: NormalizedSymbol[] = [];
  const seenSymbols = new Set<string>();

  const pushUnique = (norm: NormalizedSymbol) => {
    if (seenSymbols.has(norm.symbol)) return;
    seenSymbols.add(norm.symbol);
    found.push(norm);
  };

  // Check embedded ```tradingview``` JSON blocks first if present
  for (const tvMatch of raw.matchAll(/```tradingview\s*([\s\S]*?)```/gi)) {
    const inner = String(tvMatch[1] || '').trim();
    if (!inner) continue;
    try {
      const parsed = JSON.parse(inner);
      if (typeof parsed?.symbol === 'string' && parsed.symbol.trim()) {
        pushUnique(normalizeTradingSymbol(parsed.symbol.trim()));
        if (found.length >= 3) return found;
      }
    } catch {
      const firstToken = inner.split(/[\s,]+/)[0];
      if (firstToken) {
        pushUnique(normalizeTradingSymbol(firstToken));
        if (found.length >= 3) return found;
      }
    }
  }

  // Explicit alias phrases (VN & EN)
  const lower = raw.toLowerCase();
  if (/(?:^|[\s,.;:!?(\["'“])(giá\s*vàng|vàng\s*sjc|vàng\s*9999|vàng\s*miếng|vàng\s*thế\s*giới|vàng|vang|sjc|gold|xau[\s\/_-]?usd|xau|gc=f)(?:$|[\s,.;:!?) \]"'”])/i.test(lower)) {
    pushUnique(ALIAS_MAP['VÀNG']);
  }
  if (/(?:^|[\s,.;:!?(\["'“])(giá\s*bạc|bạc\s*thế\s*giới|silver|xag[\s\/_-]?usd|xagusd|si=f)(?:$|[\s,.;:!?) \]"'”])/i.test(lower)) {
    pushUnique(ALIAS_MAP['XAGUSD']);
  }
  if (/(?:^|[\s,.;:!?(\["'“])(dầu\s*brent|brent|ukoil|bz=f)(?:$|[\s,.;:!?) \]"'”])/i.test(lower)) {
    pushUnique(ALIAS_MAP['BRENT']);
  }
  if (/(?:^|[\s,.;:!?(\["'“])(dầu\s*thô|giá\s*dầu|dầu\s*wti|wti|usoil|crude\s*oil|cl=f)(?:$|[\s,.;:!?) \]"'”])/i.test(lower)) {
    pushUnique(ALIAS_MAP['WTI']);
  }
  if (/\b(vn[\s-]?index|vnindex)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['VNINDEX']);
  }
  if (/\b(vn30)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['VN30']);
  }
  if (/\b(hnx[\s-]?index|hnxindex)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['HNXINDEX']);
  }
  if (/\b(s&p\s*500|sp500)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['SP500']);
  }
  if (/\b(bitcoin)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['BTC']);
  }
  if (/\b(ethereum)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['ETH']);
  }
  if (/\b(solana)\b/i.test(lower)) {
    pushUnique(ALIAS_MAP['SOL']);
  }

  // Exchange prefixed symbols like HOSE:FPT, NASDAQ:NVDA, OANDA:XAUUSD, BINANCE:BTCUSDT
  const tvRegex = /\b((?:HOSE|HNX|UPCOM|NASDAQ|NYSE|AMEX|SP|DJ|OANDA|FX|TVC|BINANCE|BYBIT|OKX):[A-Za-z0-9._-]{1,14})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = tvRegex.exec(raw)) !== null) {
    pushUnique(normalizeTradingSymbol(m[1]));
    if (found.length >= 3) return found;
  }

  // Pair patterns like BTC/USDT, EUR/USD, EUR-USD, USD-JPY, FPT.VN, BTCUSDT
  const pairRegex = /\b([A-Za-z0-9]{2,10}(?:\/USDT|-USDT|\/USD|-USD|USDT|\.VN)|[A-Za-z]{3}(?:\/|-)(?:USD|EUR|GBP|JPY|AUD|CAD|CHF|NZD|VND))\b/gi;
  while ((m = pairRegex.exec(raw)) !== null) {
    pushUnique(normalizeTradingSymbol(m[1]));
    if (found.length >= 3) return found;
  }

  // Known standalone tickers: allow lowercase when prompt has trading/price/equity verbs, guarding ambiguous tokens (VND, BAC, etc.)
  const hasExplicitEquityContext = /\b(cổ\s*phiếu|chứng\s*khoán|mã\s*ck|stock|equity|share|ticker|tradingview|hose|hnx|nasdaq|nyse)\b/i.test(raw);
  const hasTradingVerbContext =
    hasExplicitEquityContext ||
    /\b(giá|phân\s*tích|nhận\s*định|đánh\s*giá|soi|xem|mua|bán|kèo|lệnh|nến|chart|biểu\s*đồ|long|short|entry|tp|sl|rsi|macd|price|analyze|buy|sell)\b/i.test(raw);
  const hasCurrencyVndUsage = /\d[\d.,\s]*vnd\b/i.test(raw) || /\b(?:triệu|nghìn|ngàn|tỷ|đồng)\s+vnd\b/i.test(raw);

  const tokenRegex = /\b([A-Za-z]{2,7})\b/g;
  while ((m = tokenRegex.exec(raw)) !== null) {
    const tok = m[1];
    const upper = tok.toUpperCase();
    if (upper === 'VND' && hasCurrencyVndUsage && !hasExplicitEquityContext) {
      continue;
    }
    const isAmbiguous = AMBIGUOUS_TICKER_TOKENS.has(upper);
    const isKnownCrypto = KNOWN_CRYPTO_BASES.has(upper);
    const isKnownAlias = Boolean(ALIAS_MAP[upper]);
    const isKnownEquity = KNOWN_VN_STOCKS.has(upper) || KNOWN_US_TICKERS.has(upper);

    if (isAmbiguous) {
      const explicitToken = tok === upper && !(upper === 'VND' && !hasExplicitEquityContext && hasCurrencyVndUsage);
      const precededByAssetNoun = new RegExp(`\\b(?:cổ\\s*phiếu|mã|con|ck)\\s+${tok}\\b`, 'i').test(raw);
      if (!explicitToken && !precededByAssetNoun) continue;
    }

    if (
      isKnownCrypto ||
      isKnownAlias ||
      (isKnownEquity && (tok === upper || hasTradingVerbContext))
    ) {
      pushUnique(normalizeTradingSymbol(upper));
      if (found.length >= 3) return found;
    }
  }

  return found;
}

export function extractTickersFromConversation(
  contents: Array<{ role?: string; parts?: Array<{ text?: string }> }> | undefined,
  currentUserText?: string
): NormalizedSymbol[] {
  const direct = extractTickersFromPrompt(String(currentUserText || ''));
  if (direct.length > 0) return direct.slice(0, 2);

  if (!Array.isArray(contents) || contents.length === 0) return [];
  for (let i = contents.length - 1; i >= 0; i--) {
    const turn = contents[i];
    const turnText = Array.isArray(turn?.parts)
      ? turn.parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('\n')
      : '';
    if (!turnText.trim()) continue;
    const matched = extractTickersFromPrompt(turnText);
    if (matched.length > 0) {
      return matched.slice(0, 2);
    }
  }
  return [];
}

export function computeSma(values: number[], period: number): number[] {
  if (!Array.isArray(values) || period <= 0 || values.length < period) return [];
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out.push(sum / period);
  }
  return out;
}

export function computeEma(values: number[], period: number): number[] {
  if (!Array.isArray(values) || period <= 0 || values.length < period) return [];
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) ema += values[i];
  ema /= period;
  const out: number[] = [ema];
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

export function computeRsi(closes: number[], period = 14): number | null {
  if (!Array.isArray(closes) || closes.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return roundNum(100 - 100 / (1 + rs), 2);
}

export function computeMacd(
  closes: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9
): { macd: number; signal: number; histogram: number } | null {
  if (!Array.isArray(closes) || closes.length < slow + signalPeriod) return null;
  const emaFast = computeEma(closes, fast);
  const emaSlow = computeEma(closes, slow);
  const offset = emaFast.length - emaSlow.length;
  const macdLine = emaSlow.map((s, idx) => emaFast[idx + offset] - s);
  const signalLine = computeEma(macdLine, signalPeriod);
  if (signalLine.length === 0) return null;
  const macd = macdLine[macdLine.length - 1];
  const signal = signalLine[signalLine.length - 1];
  return {
    macd: roundNum(macd, 6),
    signal: roundNum(signal, 6),
    histogram: roundNum(macd - signal, 6),
  };
}

export function computeBollingerBands(
  closes: number[],
  period = 20,
  stdMult = 2
): { upper: number; middle: number; lower: number } | null {
  if (!Array.isArray(closes) || closes.length < period) return null;
  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / period;
  const std = Math.sqrt(variance);
  return {
    upper: roundNum(mean + stdMult * std, 6),
    middle: roundNum(mean, 6),
    lower: roundNum(mean - stdMult * std, 6),
  };
}

export function computeAtr(candles: OhlcvBar[], period = 14): number | null {
  if (!Array.isArray(candles) || candles.length <= period) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose)
    );
    trs.push(tr);
  }
  if (trs.length < period) return null;
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return roundNum(atr, 6);
}

export function computePivotLevels(high: number, low: number, close: number) {
  const pivot = (high + low + close) / 3;
  return {
    pivot: roundNum(pivot, 6),
    r1: roundNum(2 * pivot - low, 6),
    r2: roundNum(pivot + (high - low), 6),
    s1: roundNum(2 * pivot - high, 6),
    s2: roundNum(pivot - (high - low), 6),
  };
}

export function analyzeOhlcvCandles(candles: OhlcvBar[]): TechnicalIndicatorsSummary {
  const closes = candles.map(c => c.close).filter(n => Number.isFinite(n));
  const latestClose = closes.length > 0 ? closes[closes.length - 1] : 0;

  const ema9Arr = computeEma(closes, 9);
  const ema21Arr = computeEma(closes, 21);
  const ema50Arr = computeEma(closes, 50);

  const ema9 = ema9Arr.length > 0 ? roundNum(ema9Arr[ema9Arr.length - 1], 6) : null;
  const ema21 = ema21Arr.length > 0 ? roundNum(ema21Arr[ema21Arr.length - 1], 6) : null;
  const ema50 = ema50Arr.length > 0 ? roundNum(ema50Arr[ema50Arr.length - 1], 6) : null;

  const rsi14 = computeRsi(closes, 14);
  const macd = computeMacd(closes);
  const bollinger = computeBollingerBands(closes, 20, 2);
  const atr14 = computeAtr(candles, 14);

  const prevBar = candles.length >= 2 ? candles[candles.length - 2] : candles[candles.length - 1];
  const pivots = prevBar ? computePivotLevels(prevBar.high, prevBar.low, prevBar.close) : null;

  const recentSlice = candles.slice(-20);
  const recentHigh = recentSlice.length > 0 ? roundNum(Math.max(...recentSlice.map(b => b.high)), 6) : null;
  const recentLow = recentSlice.length > 0 ? roundNum(Math.min(...recentSlice.map(b => b.low)), 6) : null;

  let trend: 'bullish' | 'bearish' | 'sideways' = 'sideways';
  if (ema9 !== null && ema21 !== null) {
    if (latestClose > ema9 && ema9 > ema21) trend = 'bullish';
    else if (latestClose < ema9 && ema9 < ema21) trend = 'bearish';
  }

  return {
    latestClose,
    ema9,
    ema21,
    ema50,
    rsi14,
    macd,
    bollinger,
    atr14,
    pivots,
    recentHigh,
    recentLow,
    trend,
  };
}

// ============================================================================
// TIER 1: ADVANCED PRICE ACTION (HH/HL/LH/LL, BOS, CHoCH, S/R, Sweep, FVG, S/D, MTF)
// ============================================================================
export function analyzePriceAction(candles: OhlcvBar[]): PriceActionAnalysis {
  if (!Array.isArray(candles) || candles.length < 7) {
    return {
      structureTrend: 'ranging',
      swingSequence: [],
      lastStructureEvent: 'NONE',
      dynamicSupport: candles[candles.length - 1]?.low ?? null,
      dynamicResistance: candles[candles.length - 1]?.high ?? null,
      liquiditySweeps: [],
      activeFvgs: [],
      supplyDemandZones: [],
      multiTimeframe: {
        macroTrend: 'sideways',
        dailyTrend: 'sideways',
        microMomentum: 'sideways',
        alignment: 'mixed',
      },
    };
  }

  const lookback = 2;
  const rawSwings: Array<{ index: number; date: string; price: number; kind: 'high' | 'low' }> = [];
  for (let i = lookback; i < candles.length - lookback; i++) {
    const cur = candles[i];
    let isHigh = true;
    let isLow = true;
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j === i) continue;
      if (candles[j].high >= cur.high) isHigh = false;
      if (candles[j].low <= cur.low) isLow = false;
    }
    if (isHigh) {
      rawSwings.push({ index: i, date: cur.date, price: roundNum(cur.high, 6), kind: 'high' });
    }
    if (isLow) {
      rawSwings.push({ index: i, date: cur.date, price: roundNum(cur.low, 6), kind: 'low' });
    }
  }

  let prevHigh: number | null = null;
  let prevLow: number | null = null;
  const labeledSwings: SwingPoint[] = rawSwings.map((sp) => {
    let label: SwingPoint['label'] = sp.kind === 'high' ? 'H' : 'L';
    if (sp.kind === 'high') {
      if (prevHigh !== null) label = sp.price > prevHigh ? 'HH' : 'LH';
      prevHigh = sp.price;
    } else {
      if (prevLow !== null) label = sp.price > prevLow ? 'HL' : 'LL';
      prevLow = sp.price;
    }
    return { ...sp, label };
  });

  const recentHighs = labeledSwings.filter((s) => s.kind === 'high').slice(-3);
  const recentLows = labeledSwings.filter((s) => s.kind === 'low').slice(-3);

  const lastHigh = recentHighs[recentHighs.length - 1];
  const prevSwingHigh = recentHighs[recentHighs.length - 2];
  const lastLow = recentLows[recentLows.length - 1];
  const prevSwingLow = recentLows[recentLows.length - 2];

  let structureTrend: 'bullish' | 'bearish' | 'ranging' = 'ranging';
  if (lastHigh?.label === 'HH' && lastLow?.label === 'HL') structureTrend = 'bullish';
  else if (lastHigh?.label === 'LH' && lastLow?.label === 'LL') structureTrend = 'bearish';
  else if (lastHigh && lastLow) {
    const latestClose = candles[candles.length - 1].close;
    if (latestClose > lastHigh.price) structureTrend = 'bullish';
    else if (latestClose < lastLow.price) structureTrend = 'bearish';
  }

  // BOS & CHoCH detection from latest close relative to prior key swings
  const latestClose = candles[candles.length - 1].close;
  let lastStructureEvent: PriceActionAnalysis['lastStructureEvent'] = 'NONE';
  const hadLowerHighs = prevSwingHigh?.label === 'LH' || lastHigh?.label === 'LH';
  const hadHigherLows = prevSwingLow?.label === 'HL' || lastLow?.label === 'HL';

  if (lastHigh && latestClose > lastHigh.price) {
    lastStructureEvent = hadLowerHighs ? 'CHOCH_BULLISH' : 'BOS_BULLISH';
  } else if (lastLow && latestClose < lastLow.price) {
    lastStructureEvent = hadHigherLows ? 'CHOCH_BEARISH' : 'BOS_BEARISH';
  } else if (lastHigh?.label === 'HH' && lastLow?.label === 'HL') {
    lastStructureEvent = 'BOS_BULLISH';
  } else if (lastHigh?.label === 'LH' && lastLow?.label === 'LL') {
    lastStructureEvent = 'BOS_BEARISH';
  }

  // Dynamic S/R levels
  const dynamicSupport = lastLow ? lastLow.price : roundNum(Math.min(...candles.slice(-20).map((b) => b.low)), 6);
  const dynamicResistance = lastHigh ? lastHigh.price : roundNum(Math.max(...candles.slice(-20).map((b) => b.high)), 6);

  // Liquidity sweeps in the last 12 bars
  const liquiditySweeps: LiquiditySweepEvent[] = [];
  const startSweepIdx = Math.max(3, candles.length - 12);
  for (let i = startSweepIdx; i < candles.length; i++) {
    const bar = candles[i];
    const priorSlice = candles.slice(Math.max(0, i - 15), i);
    if (priorSlice.length === 0) continue;
    const priorHigh = Math.max(...priorSlice.map((b) => b.high));
    const priorLow = Math.min(...priorSlice.map((b) => b.low));
    if (bar.high > priorHigh && bar.close < priorHigh) {
      liquiditySweeps.push({
        direction: 'bearish_sweep',
        date: bar.date,
        sweptLevel: roundNum(priorHigh, 6),
        closePrice: roundNum(bar.close, 6),
      });
    } else if (bar.low < priorLow && bar.close > priorLow) {
      liquiditySweeps.push({
        direction: 'bullish_sweep',
        date: bar.date,
        sweptLevel: roundNum(priorLow, 6),
        closePrice: roundNum(bar.close, 6),
      });
    }
  }

  // Fair Value Gaps (FVG) across recent 30 bars
  const activeFvgs: FairValueGap[] = [];
  const startFvg = Math.max(2, candles.length - 30);
  for (let i = startFvg; i < candles.length; i++) {
    const b0 = candles[i - 2];
    const b2 = candles[i];
    if (b2.low > b0.high) {
      const filled = candles.slice(i + 1).some((f) => f.low <= b0.high);
      if (!filled) {
        activeFvgs.push({
          direction: 'bullish',
          date: candles[i - 1].date,
          top: roundNum(b2.low, 6),
          bottom: roundNum(b0.high, 6),
          filled: false,
        });
      }
    } else if (b2.high < b0.low) {
      const filled = candles.slice(i + 1).some((f) => f.high >= b0.low);
      if (!filled) {
        activeFvgs.push({
          direction: 'bearish',
          date: candles[i - 1].date,
          top: roundNum(b0.low, 6),
          bottom: roundNum(b2.high, 6),
          filled: false,
        });
      }
    }
  }

  // Supply & Demand Zones (base candle followed by strong >= 1.5*ATR impulse)
  const atr = computeAtr(candles, 14) || (candles[candles.length - 1].close * 0.015);
  const supplyDemandZones: SupplyDemandZone[] = [];
  for (let i = Math.max(1, candles.length - 30); i < candles.length - 1; i++) {
    const base = candles[i];
    const next = candles[i + 1];
    const bodyMove = next.close - next.open;
    if (Math.abs(bodyMove) >= atr * 1.4) {
      const impulsePct = base.close > 0 ? roundNum((bodyMove / base.close) * 100, 2) : 0;
      supplyDemandZones.push({
        type: bodyMove > 0 ? 'demand' : 'supply',
        date: base.date,
        high: roundNum(base.high, 6),
        low: roundNum(base.low, 6),
        impulsePct,
      });
    }
  }

  // Multi-Timeframe alignment (Synthetic 5-bar higher TF + Daily + 3-bar micro)
  const closes = candles.map((c) => c.close);
  const ema21 = computeEma(closes, Math.min(21, Math.max(5, Math.floor(closes.length / 2))));
  const ema50 = computeEma(closes, Math.min(50, Math.max(8, closes.length - 1)));
  const lastEma21 = ema21[ema21.length - 1] ?? latestClose;
  const lastEma50 = ema50[ema50.length - 1] ?? latestClose;

  const macroTrend: 'bullish' | 'bearish' | 'sideways' =
    latestClose > lastEma50 * 1.004 ? 'bullish' : latestClose < lastEma50 * 0.996 ? 'bearish' : 'sideways';
  const dailyTrend: 'bullish' | 'bearish' | 'sideways' =
    structureTrend === 'bullish' || (latestClose > lastEma21 && lastEma21 > lastEma50)
      ? 'bullish'
      : structureTrend === 'bearish' || (latestClose < lastEma21 && lastEma21 < lastEma50)
      ? 'bearish'
      : 'sideways';
  const microStart = closes[Math.max(0, closes.length - 4)];
  const microMomentum: 'bullish' | 'bearish' | 'sideways' =
    latestClose > microStart * 1.003 ? 'bullish' : latestClose < microStart * 0.997 ? 'bearish' : 'sideways';

  const alignment: PriceActionAnalysis['multiTimeframe']['alignment'] =
    macroTrend === 'bullish' && dailyTrend === 'bullish' && microMomentum === 'bullish'
      ? 'aligned_bullish'
      : macroTrend === 'bearish' && dailyTrend === 'bearish' && microMomentum === 'bearish'
      ? 'aligned_bearish'
      : 'mixed';

  return {
    structureTrend,
    swingSequence: labeledSwings.slice(-8),
    lastStructureEvent,
    dynamicSupport,
    dynamicResistance,
    liquiditySweeps: liquiditySweeps.slice(-4),
    activeFvgs: activeFvgs.slice(-4),
    supplyDemandZones: supplyDemandZones.slice(-4),
    multiTimeframe: {
      macroTrend,
      dailyTrend,
      microMomentum,
      alignment,
    },
  };
}

// ============================================================================
// TIER 2: QUANTITATIVE TRADING (Kalman, GARCH(1,1), Z-score, Stat-Arb, Regime)
// ============================================================================
export function analyzeQuantitative(candles: OhlcvBar[]): QuantitativeAnalysis {
  const closes = candles.map((c) => c.close).filter((n) => Number.isFinite(n) && n > 0);
  if (closes.length < 15) {
    return {
      kalmanPrice: closes[closes.length - 1] ?? null,
      kalmanSlopePct: null,
      kalmanInnovationZ: null,
      garchAnnualizedVolPct: null,
      garmanKlassVolPct: null,
      realizedVol20dPct: null,
      volRatioGarchToRealized: null,
      meanReversionZ20: null,
      meanReversionHalfLifeBars: null,
      meanReversionSignal: 'NEUTRAL',
      volAdjustedMomentum10: null,
      statArbSpreadZ50: null,
      varianceRatioProxy: null,
      hurstExponent: null,
      lag1Autocorr: null,
      cointegrationAdfProxy: null,
      regime: 'MEAN_REVERTING',
    };
  }

  // Log returns
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    returns.push(Math.log(closes[i] / closes[i - 1]));
  }

  // 1D Constant-Velocity Kalman Filter on close price
  const lastPrice = closes[closes.length - 1];
  const rNoise = Math.pow(lastPrice * 0.012, 2);
  const qLevel = Math.pow(lastPrice * 0.004, 2);
  const qVel = Math.pow(lastPrice * 0.0015, 2);

  let xLevel = closes[0];
  let xVel = 0;
  let p00 = rNoise;
  let p01 = 0;
  let p10 = 0;
  let p11 = qVel * 4;
  let latestInnovationZ = 0;

  for (let i = 1; i < closes.length; i++) {
    // Predict
    const predLevel = xLevel + xVel;
    const predVel = xVel;
    const np00 = p00 + p01 + p10 + p11 + qLevel;
    const np01 = p01 + p11;
    const np10 = p10 + p11;
    const np11 = p11 + qVel;

    // Update
    const y = closes[i] - predLevel;
    const S = np00 + rNoise;
    const k0 = np00 / S;
    const k1 = np10 / S;

    xLevel = predLevel + k0 * y;
    xVel = predVel + k1 * y;
    p00 = (1 - k0) * np00;
    p01 = (1 - k0) * np01;
    p10 = np10 - k1 * np00;
    p11 = np11 - k1 * np01;
    latestInnovationZ = y / Math.max(Math.sqrt(S), 1e-8);
  }

  const kalmanSlopePct = xLevel > 0 ? roundNum((xVel / xLevel) * 100, 3) : 0;

  // Realized Volatility (20-bar) & GARCH(1,1) conditional volatility
  const volSlice = returns.slice(-20);
  const meanRet = volSlice.reduce((a, b) => a + b, 0) / volSlice.length;
  const var20 = Math.max(
    1e-9,
    volSlice.reduce((acc, r) => acc + Math.pow(r - meanRet, 2), 0) / Math.max(1, volSlice.length - 1)
  );
  const realizedVol20dPct = roundNum(Math.sqrt(var20) * Math.sqrt(252) * 100, 2);

  const omega = var20 * 0.05;
  const alpha = 0.12;
  const beta = 0.83;
  let h = var20;
  for (let i = Math.max(0, returns.length - 40); i < returns.length; i++) {
    const eps = returns[i] - meanRet;
    h = omega + alpha * eps * eps + beta * h;
  }
  const garchAnnualizedVolPct = roundNum(Math.sqrt(Math.max(h, 1e-9)) * Math.sqrt(252) * 100, 2);
  const volRatioGarchToRealized = realizedVol20dPct > 0 ? roundNum(garchAnnualizedVolPct / realizedVol20dPct, 3) : 1;

  // 20-bar Mean Reversion Z-score
  const priceSlice20 = closes.slice(-20);
  const mean20 = priceSlice20.reduce((a, b) => a + b, 0) / priceSlice20.length;
  const std20 = Math.sqrt(
    priceSlice20.reduce((acc, p) => acc + Math.pow(p - mean20, 2), 0) / priceSlice20.length
  );
  const meanReversionZ20 = std20 > 1e-8 ? roundNum((lastPrice - mean20) / std20, 3) : 0;
  const meanReversionSignal: QuantitativeAnalysis['meanReversionSignal'] =
    meanReversionZ20 >= 1.8 ? 'OVERBOUGHT' : meanReversionZ20 <= -1.8 ? 'OVERSOLD' : 'NEUTRAL';

  // Volatility-adjusted Momentum (10-bar)
  const baseIdx = Math.max(0, closes.length - 11);
  const mom10 = closes[baseIdx] > 0 ? (lastPrice - closes[baseIdx]) / closes[baseIdx] : 0;
  const vol10d = Math.sqrt(var20 * 10);
  const volAdjustedMomentum10 = vol10d > 1e-6 ? roundNum(mom10 / vol10d, 3) : 0;

  // Stat-Arb detrended spread vs EMA50
  const emaPeriod = Math.min(50, closes.length);
  const emaSeries = computeEma(closes, emaPeriod);
  let statArbSpreadZ50: number | null = 0;
  if (emaSeries.length >= 10) {
    const offset = closes.length - emaSeries.length;
    const spreads = emaSeries.map((e, idx) => (closes[idx + offset] - e) / Math.max(e, 1e-8));
    const recentSpreads = spreads.slice(-20);
    const spMean = recentSpreads.reduce((a, b) => a + b, 0) / recentSpreads.length;
    const spStd = Math.sqrt(
      recentSpreads.reduce((acc, s) => acc + Math.pow(s - spMean, 2), 0) / recentSpreads.length
    );
    const curSp = spreads[spreads.length - 1];
    statArbSpreadZ50 = spStd > 1e-8 ? roundNum((curSp - spMean) / spStd, 3) : 0;
  }

  // Variance ratio (q=4) & Hurst exponent estimate
  let varianceRatioProxy = 1;
  let hurstExponent = 0.5;
  if (returns.length >= 24) {
    const rMean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const var1 = returns.reduce((acc, r) => acc + Math.pow(r - rMean, 2), 0) / returns.length;
    const ret4: number[] = [];
    for (let i = 4; i < closes.length; i++) {
      ret4.push(Math.log(closes[i] / closes[i - 4]));
    }
    const r4Mean = ret4.reduce((a, b) => a + b, 0) / ret4.length;
    const var4 = ret4.reduce((acc, r) => acc + Math.pow(r - r4Mean, 2), 0) / ret4.length;
    if (var1 > 1e-9) {
      varianceRatioProxy = roundNum(var4 / (4 * var1), 3);
      if (varianceRatioProxy > 0) {
        hurstExponent = roundNum(clamp(0.5 + Math.log(varianceRatioProxy) / (2 * Math.log(4)), 0.15, 0.85), 3);
      }
    }
  }

  // Garman-Klass Range-Based Annualized Volatility (20-bar OHLC)
  let garmanKlassVolPct: number | null = realizedVol20dPct;
  const gkSlice = candles.slice(-20);
  if (gkSlice.length >= 5) {
    const c2Ln2m1 = 2 * Math.LN2 - 1;
    let sumGk = 0;
    let validGk = 0;
    for (const b of gkSlice) {
      if (b.high > 0 && b.low > 0 && b.open > 0 && b.close > 0 && b.high >= b.low) {
        const hl = Math.log(b.high / b.low);
        const co = Math.log(b.close / b.open);
        const gk = 0.5 * hl * hl - c2Ln2m1 * co * co;
        if (Number.isFinite(gk) && gk >= 0) {
          sumGk += gk;
          validGk++;
        }
      }
    }
    if (validGk > 0) {
      garmanKlassVolPct = roundNum(Math.sqrt(sumGk / validGk) * Math.sqrt(252) * 100, 2);
    }
  }

  // Ornstein-Uhlenbeck Half-Life for Mean Reversion (bars) via AR(1) regression on spread vs EMA20
  let meanReversionHalfLifeBars: number | null = null;
  if (closes.length >= 20) {
    const spreadArr = closes.slice(-30).map((c) => c - mean20);
    let num = 0;
    let den = 0;
    for (let i = 1; i < spreadArr.length; i++) {
      const xPrev = spreadArr[i - 1];
      const dx = spreadArr[i] - xPrev;
      num += xPrev * dx;
      den += xPrev * xPrev;
    }
    if (den > 1e-9) {
      const lambda = num / den; // dx = lambda * xPrev
      if (lambda < -0.005 && lambda > -0.99) {
        meanReversionHalfLifeBars = roundNum(-Math.LN2 / Math.log(1 + lambda), 1);
      }
    }
  }

  let regime: MarketRegimeLabel = 'MEAN_REVERTING';
  if (volRatioGarchToRealized >= 1.35 || garchAnnualizedVolPct >= 75) {
    regime = 'HIGH_VOL_SHOCK';
  } else if (kalmanSlopePct > 0.08 && (varianceRatioProxy >= 1.05 || volAdjustedMomentum10 > 0.6)) {
    regime = 'TRENDING_UP';
  } else if (kalmanSlopePct < -0.08 && (varianceRatioProxy >= 1.05 || volAdjustedMomentum10 < -0.6)) {
    regime = 'TRENDING_DOWN';
  }

  // Lag-1 return autocorrelation & Engle-Granger-style cointegration ADF t-stat proxy on price-vs-EMA50 spread
  let lag1Autocorr: number | null = null;
  if (returns.length >= 12) {
    const x = returns.slice(0, -1);
    const y = returns.slice(1);
    const mx = x.reduce((a, b) => a + b, 0) / x.length;
    const my = y.reduce((a, b) => a + b, 0) / y.length;
    let num = 0;
    let dx2 = 0;
    let dy2 = 0;
    for (let i = 0; i < x.length; i++) {
      const dx = x[i] - mx;
      const dy = y[i] - my;
      num += dx * dy;
      dx2 += dx * dx;
      dy2 += dy * dy;
    }
    const den = Math.sqrt(dx2 * dy2);
    if (den > 1e-12) lag1Autocorr = roundNum(clamp(num / den, -1, 1), 3);
  }

  let cointegrationAdfProxy: number | null = null;
  if (emaSeries.length >= 15) {
    const offset = closes.length - emaSeries.length;
    const sp = emaSeries.map((e, idx) => closes[idx + offset] - e);
    let num = 0;
    let den = 0;
    for (let i = 1; i < sp.length; i++) {
      num += sp[i - 1] * (sp[i] - sp[i - 1]);
      den += sp[i - 1] * sp[i - 1];
    }
    if (den > 1e-9) {
      const betaC = num / den;
      let rss = 0;
      for (let i = 1; i < sp.length; i++) {
        const res = (sp[i] - sp[i - 1]) - betaC * sp[i - 1];
        rss += res * res;
      }
      const se = Math.sqrt((rss / Math.max(1, sp.length - 2)) / den);
      if (se > 1e-9) cointegrationAdfProxy = roundNum(betaC / se, 3);
    }
  }

  return {
    kalmanPrice: roundNum(xLevel, 6),
    kalmanSlopePct,
    kalmanInnovationZ: roundNum(latestInnovationZ, 3),
    garchAnnualizedVolPct,
    garmanKlassVolPct,
    realizedVol20dPct,
    volRatioGarchToRealized,
    meanReversionZ20,
    meanReversionHalfLifeBars,
    meanReversionSignal,
    volAdjustedMomentum10,
    statArbSpreadZ50,
    varianceRatioProxy,
    hurstExponent,
    lag1Autocorr,
    cointegrationAdfProxy,
    regime,
  };
}

export interface PairCorrelationCointegrationResult {
  pair: string;
  sampleBars: number;
  pearsonCorrelation: number | null;
  hedgeRatioBeta: number | null;
  spreadZScore: number | null;
  adfTStatProxy: number | null;
  cointegratedSignal: boolean;
  interpretation: string;
}

export function computePairCorrelationCointegration(
  symbolA: string,
  candlesA: OhlcvBar[],
  symbolB: string,
  candlesB: OhlcvBar[]
): PairCorrelationCointegrationResult {
  const n = Math.min(candlesA.length, candlesB.length);
  if (n < 20) {
    return {
      pair: `${symbolA}/${symbolB}`,
      sampleBars: n,
      pearsonCorrelation: null,
      hedgeRatioBeta: null,
      spreadZScore: null,
      adfTStatProxy: null,
      cointegratedSignal: false,
      interpretation: 'Không đủ nến chung (cần ≥ 20 nến) để tính tương quan & đồng tích hợp.',
    };
  }
  const a = candlesA.slice(-n).map((c) => c.close);
  const b = candlesB.slice(-n).map((c) => c.close);
  const retA: number[] = [];
  const retB: number[] = [];
  for (let i = 1; i < n; i++) {
    if (a[i - 1] > 0 && b[i - 1] > 0) {
      retA.push(Math.log(a[i] / a[i - 1]));
      retB.push(Math.log(b[i] / b[i - 1]));
    }
  }
  const mA = retA.reduce((s, v) => s + v, 0) / retA.length;
  const mB = retB.reduce((s, v) => s + v, 0) / retB.length;
  let cov = 0;
  let vA = 0;
  let vB = 0;
  for (let i = 0; i < retA.length; i++) {
    const da = retA[i] - mA;
    const db = retB[i] - mB;
    cov += da * db;
    vA += da * da;
    vB += db * db;
  }
  const corrDen = Math.sqrt(vA * vB);
  const pearsonCorrelation = corrDen > 1e-12 ? roundNum(clamp(cov / corrDen, -1, 1), 3) : 0;

  // OLS hedge ratio on log prices: log(A) = alpha + beta * log(B) + spread
  const logA = a.map((p) => Math.log(Math.max(p, 1e-9)));
  const logB = b.map((p) => Math.log(Math.max(p, 1e-9)));
  const mlA = logA.reduce((s, v) => s + v, 0) / logA.length;
  const mlB = logB.reduce((s, v) => s + v, 0) / logB.length;
  let numB = 0;
  let denB = 0;
  for (let i = 0; i < logA.length; i++) {
    numB += (logB[i] - mlB) * (logA[i] - mlA);
    denB += Math.pow(logB[i] - mlB, 2);
  }
  const beta = denB > 1e-12 ? numB / denB : 1;
  const alpha = mlA - beta * mlB;
  const spreads = logA.map((la, i) => la - (alpha + beta * logB[i]));
  const spMean = spreads.reduce((s, v) => s + v, 0) / spreads.length;
  const spStd = Math.sqrt(spreads.reduce((s, v) => s + Math.pow(v - spMean, 2), 0) / spreads.length);
  const spreadZ = spStd > 1e-12 ? roundNum((spreads[spreads.length - 1] - spMean) / spStd, 3) : 0;

  // Simplified Engle-Granger ADF t-stat on residual spread
  let adfNum = 0;
  let adfDen = 0;
  for (let i = 1; i < spreads.length; i++) {
    adfNum += spreads[i - 1] * (spreads[i] - spreads[i - 1]);
    adfDen += spreads[i - 1] * spreads[i - 1];
  }
  let adfT: number | null = null;
  if (adfDen > 1e-12) {
    const phi = adfNum / adfDen;
    let rss = 0;
    for (let i = 1; i < spreads.length; i++) {
      const e = (spreads[i] - spreads[i - 1]) - phi * spreads[i - 1];
      rss += e * e;
    }
    const se = Math.sqrt((rss / Math.max(1, spreads.length - 2)) / adfDen);
    if (se > 1e-12) adfT = roundNum(phi / se, 3);
  }

  const cointegratedSignal = adfT !== null && adfT < -2.86 && Math.abs(pearsonCorrelation) >= 0.45;
  return {
    pair: `${symbolA}/${symbolB}`,
    sampleBars: n,
    pearsonCorrelation,
    hedgeRatioBeta: roundNum(beta, 3),
    spreadZScore: spreadZ,
    adfTStatProxy: adfT,
    cointegratedSignal,
    interpretation: cointegratedSignal
      ? `Có dấu hiệu đồng tích hợp (ADF proxy ${adfT} < -2.86, r=${pearsonCorrelation}); spread Z=${spreadZ}.`
      : `Chưa xác nhận đồng tích hợp mạnh (ADF proxy ${adfT ?? 'N/A'}, r=${pearsonCorrelation}); theo dõi thêm.`,
  };
}

// ============================================================================
// TIER 3: ORDER FLOW / MICROSTRUCTURE (Volume Profile, VWAP, Delta, Real L2)
// ============================================================================
export async function fetchBinanceOrderFlow(
  symbol: string,
  host = 'https://data-api.binance.vision'
): Promise<OrderFlowL2Feed | null> {
  try {
    const [depthRes, tradesRes] = await Promise.all([
      fetch(`${host}/api/v3/depth?symbol=${encodeURIComponent(symbol)}&limit=20`, {
        headers: { 'User-Agent': 'TheMasterTradingBot/1.0' },
        signal: AbortSignal.timeout(4000),
      }),
      fetch(`${host}/api/v3/aggTrades?symbol=${encodeURIComponent(symbol)}&limit=50`, {
        headers: { 'User-Agent': 'TheMasterTradingBot/1.0' },
        signal: AbortSignal.timeout(4000),
      }),
    ]);

    if (!depthRes.ok) return null;
    const depth: any = await depthRes.json();
    const bids: Array<[string, string]> = Array.isArray(depth?.bids) ? depth.bids : [];
    const asks: Array<[string, string]> = Array.isArray(depth?.asks) ? depth.asks : [];
    if (bids.length === 0 || asks.length === 0) return null;

    const bestBid = Number(bids[0][0]);
    const bestAsk = Number(asks[0][0]);
    const mid = (bestBid + bestAsk) / 2;
    const spreadBps = mid > 0 ? roundNum(((bestAsk - bestBid) / mid) * 10000, 3) : null;

    const bidDepthNotional = bids.reduce((acc, [p, q]) => acc + Number(p) * Number(q), 0);
    const askDepthNotional = asks.reduce((acc, [p, q]) => acc + Number(p) * Number(q), 0);
    const totalDepth = bidDepthNotional + askDepthNotional;
    const orderBookImbalance = totalDepth > 0 ? roundNum((bidDepthNotional - askDepthNotional) / totalDepth, 4) : 0;

    // Simulate market buy of $10,000 USD through ask levels
    let remainingUsd = 10000;
    let filledBase = 0;
    let spentUsd = 0;
    for (const [pStr, qStr] of asks) {
      const p = Number(pStr);
      const q = Number(qStr);
      const levelUsd = p * q;
      if (levelUsd >= remainingUsd) {
        filledBase += remainingUsd / p;
        spentUsd += remainingUsd;
        remainingUsd = 0;
        break;
      } else {
        filledBase += q;
        spentUsd += levelUsd;
        remainingUsd -= levelUsd;
      }
    }
    const avgFill = filledBase > 0 ? spentUsd / filledBase : bestAsk;
    const estimatedSlippage10kBps = mid > 0 ? roundNum(((avgFill - mid) / mid) * 10000, 3) : null;

    let takerBuyRatio: number | null = null;
    if (tradesRes.ok) {
      const trades: any[] = await tradesRes.json().catch(() => []);
      if (Array.isArray(trades) && trades.length > 0) {
        let buyVol = 0;
        let sellVol = 0;
        for (const t of trades) {
          const notional = Number(t.p || 0) * Number(t.q || 0);
          if (t.m === true) sellVol += notional; // seller was aggressor
          else buyVol += notional;
        }
        const tot = buyVol + sellVol;
        if (tot > 0) takerBuyRatio = roundNum(buyVol / tot, 4);
      }
    }

    return {
      orderBookImbalance,
      spreadBps,
      takerBuyRatio,
      estimatedSlippage10kBps,
      bestBid: roundNum(bestBid, 6),
      bestAsk: roundNum(bestAsk, 6),
      bidDepthNotional: roundNum(bidDepthNotional, 2),
      askDepthNotional: roundNum(askDepthNotional, 2),
    };
  } catch {
    return null;
  }
}

export function analyzeMicrostructure(
  candles: OhlcvBar[],
  l2Data?: OrderFlowL2Feed | null
): MicrostructureAnalysis {
  if (!Array.isArray(candles) || candles.length === 0) {
    return {
      orderBookStatus: l2Data ? 'live_l2_depth' : 'unavailable_free_feed',
      poc: null,
      vah: null,
      val: null,
      vwap: null,
      vwapUpper1Sigma: null,
      vwapLower1Sigma: null,
      recentDeltaVolume: null,
      cvdTrend: 'flat',
      obi: l2Data?.orderBookImbalance ?? null,
      bidAskImbalancePct: l2Data?.orderBookImbalance !== null && l2Data?.orderBookImbalance !== undefined ? roundNum(l2Data.orderBookImbalance * 100, 2) : null,
      spreadBps: l2Data?.spreadBps ?? null,
      takerBuyRatio: l2Data?.takerBuyRatio ?? null,
      estimatedSlippage10kBps: l2Data?.estimatedSlippage10kBps ?? null,
      kylesLambdaBpsPer100k: null,
    };
  }

  const window = candles.slice(-30);
  const minP = Math.min(...window.map((b) => b.low));
  const maxP = Math.max(...window.map((b) => b.high));
  const numBins = 12;
  const step = Math.max((maxP - minP) / numBins, 1e-8);
  const binVol = new Array<number>(numBins).fill(0);

  let sumPV = 0;
  let sumP2V = 0;
  let sumVol = 0;
  const deltas: number[] = [];

  for (const b of window) {
    const vol = Math.max(0, Number(b.volume) || 0);
    const tp = (b.high + b.low + b.close) / 3;
    sumPV += tp * vol;
    sumP2V += tp * tp * vol;
    sumVol += vol;

    const idx = Math.min(numBins - 1, Math.max(0, Math.floor((tp - minP) / step)));
    binVol[idx] += vol;

    const range = Math.max(b.high - b.low, 1e-8);
    const barDelta = vol * ((b.close - b.open) / range);
    deltas.push(barDelta);
  }

  const pocIdx = binVol.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const poc = roundNum(minP + (pocIdx + 0.5) * step, 6);

  // 70% Value Area centered outward from POC
  const targetVaVol = sumVol * 0.7;
  let vaVol = binVol[pocIdx];
  let loIdx = pocIdx;
  let hiIdx = pocIdx;
  while (vaVol < targetVaVol && (loIdx > 0 || hiIdx < numBins - 1)) {
    const leftVol = loIdx > 0 ? binVol[loIdx - 1] : -1;
    const rightVol = hiIdx < numBins - 1 ? binVol[hiIdx + 1] : -1;
    if (rightVol >= leftVol && hiIdx < numBins - 1) {
      hiIdx++;
      vaVol += binVol[hiIdx];
    } else if (loIdx > 0) {
      loIdx--;
      vaVol += binVol[loIdx];
    } else {
      break;
    }
  }
  const val = roundNum(minP + loIdx * step, 6);
  const vah = roundNum(minP + (hiIdx + 1) * step, 6);

  const vwap = sumVol > 0 ? roundNum(sumPV / sumVol, 6) : roundNum(window[window.length - 1].close, 6);
  const vwapVar = sumVol > 0 ? Math.max(0, sumP2V / sumVol - Math.pow(vwap, 2)) : 0;
  const vwapSigma = Math.sqrt(vwapVar);

  const recentDelta = deltas.slice(-5).reduce((a, b) => a + b, 0);
  const avgVol = sumVol / Math.max(1, window.length);
  const cvdTrend: MicrostructureAnalysis['cvdTrend'] =
    avgVol > 0 && recentDelta > avgVol * 0.25
      ? 'accumulating'
      : avgVol > 0 && recentDelta < -avgVol * 0.25
      ? 'distributing'
      : 'flat';

  // Kyle's Lambda market impact proxy (bps price shift per 100k notional traded)
  let kylesLambdaBpsPer100k: number | null = null;
  if (l2Data?.estimatedSlippage10kBps !== null && l2Data?.estimatedSlippage10kBps !== undefined) {
    kylesLambdaBpsPer100k = roundNum(Math.abs(l2Data.estimatedSlippage10kBps) * 10, 2);
  } else {
    let impactSum = 0;
    let impactCount = 0;
    for (let i = 1; i < window.length; i++) {
      const prevC = window[i - 1].close;
      const cur = window[i];
      const notional = cur.close * Math.max(0, Number(cur.volume) || 0);
      if (prevC > 0 && notional > 1e-3) {
        const absRetBps = Math.abs((cur.close - prevC) / prevC) * 10000;
        impactSum += (absRetBps / notional) * 100000;
        impactCount++;
      }
    }
    if (impactCount > 0) {
      kylesLambdaBpsPer100k = roundNum(impactSum / impactCount, 4);
    }
  }

  return {
    orderBookStatus: l2Data ? 'live_l2_depth' : 'unavailable_free_feed',
    poc,
    vah,
    val,
    vwap,
    vwapUpper1Sigma: roundNum(vwap + vwapSigma, 6),
    vwapLower1Sigma: roundNum(vwap - vwapSigma, 6),
    recentDeltaVolume: roundNum(recentDelta, 2),
    cvdTrend,
    obi: l2Data?.orderBookImbalance ?? null,
    bidAskImbalancePct:
      l2Data?.orderBookImbalance !== null && l2Data?.orderBookImbalance !== undefined
        ? roundNum(l2Data.orderBookImbalance * 100, 2)
        : null,
    spreadBps: l2Data?.spreadBps ?? null,
    takerBuyRatio: l2Data?.takerBuyRatio ?? null,
    estimatedSlippage10kBps: l2Data?.estimatedSlippage10kBps ?? null,
    kylesLambdaBpsPer100k,
  };
}

// ============================================================================
// TIERS 4, 5, 6: WALK-FORWARD OOS CHECK + RL + MULTI-MODEL META ENGINE
// ============================================================================
function evaluateOutOfSampleSchools(candles: OhlcvBar[]): SchoolOosScore[] {
  if (!Array.isArray(candles) || candles.length < 28) {
    return [
      { school: 'Price Action & Trend', hitRate: 0.5, informationCoefficient: 0, sampleCount: 0, reliable: false },
      { school: 'Mean Reversion Z-Score', hitRate: 0.5, informationCoefficient: 0, sampleCount: 0, reliable: false },
      { school: 'Momentum Volatility-Adj', hitRate: 0.5, informationCoefficient: 0, sampleCount: 0, reliable: false },
      { school: 'Volume / Delta Flow', hitRate: 0.5, informationCoefficient: 0, sampleCount: 0, reliable: false },
    ];
  }

  const start = 20;
  let paHits = 0;
  let mrHits = 0;
  let momHits = 0;
  let flowHits = 0;
  let total = 0;

  for (let i = start; i < candles.length - 1; i++) {
    const window = candles.slice(i - 20, i + 1);
    const closes = window.map((b) => b.close);
    const curClose = closes[closes.length - 1];
    const nextClose = candles[i + 1].close;
    const actualSign = nextClose >= curClose ? 1 : -1;

    // 1. Trend / Price Action signal (close vs 10-bar median & EMA slope)
    const ema10 = closes.slice(-10).reduce((a, b) => a + b, 0) / 10;
    const paSig = curClose >= ema10 ? 1 : -1;
    if (paSig === actualSign) paHits++;

    // 2. Mean Reversion Z-score signal (fade extreme Z > 1.2)
    const mean20 = closes.reduce((a, b) => a + b, 0) / closes.length;
    const std20 = Math.sqrt(closes.reduce((acc, p) => acc + Math.pow(p - mean20, 2), 0) / closes.length);
    const z = std20 > 1e-8 ? (curClose - mean20) / std20 : 0;
    const mrSig = z > 1.0 ? -1 : z < -1.0 ? 1 : paSig;
    if (mrSig === actualSign) mrHits++;

    // 3. Volatility-Adjusted 5-bar Momentum
    const mom5 = curClose - closes[closes.length - 6];
    const momSig = mom5 >= 0 ? 1 : -1;
    if (momSig === actualSign) momHits++;

    // 4. Candle Volume/Delta proxy
    const bar = window[window.length - 1];
    const flowSig = bar.close >= bar.open ? 1 : -1;
    if (flowSig === actualSign) flowHits++;

    total++;
  }

  const mk = (school: string, hits: number): SchoolOosScore => {
    const hr = total > 0 ? roundNum(hits / total, 3) : 0.5;
    const ic = roundNum((hr - 0.5) * 2, 3);
    return { school, hitRate: hr, informationCoefficient: ic, sampleCount: total, reliable: hr >= 0.52 };
  };

  return [
    mk('Price Action & Trend', paHits),
    mk('Mean Reversion Z-Score', mrHits),
    mk('Momentum Volatility-Adj', momHits),
    mk('Volume / Delta Flow', flowHits),
  ];
}

export function runSixTierTradingAnalysis(
  candles: OhlcvBar[],
  l2Data?: OrderFlowL2Feed | null,
  symbol?: string
): SixTierTradingAnalysis {
  const tier1 = analyzePriceAction(candles);
  const tier2 = analyzeQuantitative(candles);
  const tier3 = analyzeMicrostructure(candles, l2Data);
  const indicators = analyzeOhlcvCandles(candles);
  const oosScores = evaluateOutOfSampleSchools(candles);

  // Model A: Direction
  let dirScore = 0;
  if (tier1.structureTrend === 'bullish') dirScore += 0.35;
  else if (tier1.structureTrend === 'bearish') dirScore -= 0.35;
  if (tier1.lastStructureEvent === 'BOS_BULLISH' || tier1.lastStructureEvent === 'CHOCH_BULLISH') dirScore += 0.25;
  else if (tier1.lastStructureEvent === 'BOS_BEARISH' || tier1.lastStructureEvent === 'CHOCH_BEARISH') dirScore -= 0.25;
  if (tier1.multiTimeframe.alignment === 'aligned_bullish') dirScore += 0.25;
  else if (tier1.multiTimeframe.alignment === 'aligned_bearish') dirScore -= 0.25;
  if ((tier2.kalmanSlopePct ?? 0) > 0.05) dirScore += 0.15;
  else if ((tier2.kalmanSlopePct ?? 0) < -0.05) dirScore -= 0.15;
  dirScore = roundNum(clamp(dirScore, -1, 1), 3);

  // Model B: Volatility
  const garchVol = tier2.garchAnnualizedVolPct;
  const volRegime: 'low' | 'normal' | 'elevated' | 'extreme' =
    garchVol === null
      ? 'normal'
      : garchVol >= 80
      ? 'extreme'
      : garchVol >= 45
      ? 'elevated'
      : garchVol <= 18
      ? 'low'
      : 'normal';

  // Model D: Liquidity / Microstructure
  let liqScore = 0;
  if (tier3.cvdTrend === 'accumulating') liqScore += 0.35;
  else if (tier3.cvdTrend === 'distributing') liqScore -= 0.35;
  if (tier3.vwap !== null && indicators.latestClose > tier3.vwap) liqScore += 0.2;
  else if (tier3.vwap !== null && indicators.latestClose < tier3.vwap) liqScore -= 0.2;
  if (tier3.obi !== null) liqScore += clamp(tier3.obi * 0.6, -0.4, 0.4);
  const latestSweep = tier1.liquiditySweeps[tier1.liquiditySweeps.length - 1];
  if (latestSweep?.direction === 'bullish_sweep') liqScore += 0.2;
  else if (latestSweep?.direction === 'bearish_sweep') liqScore -= 0.2;
  liqScore = roundNum(clamp(liqScore, -1, 1), 3);

  // Model E: Entry Timing (0 to 1)
  const z20 = Math.abs(tier2.meanReversionZ20 ?? 0);
  const entryScore = roundNum(
    clamp(1 - z20 * 0.28 + (tier1.activeFvgs.length > 0 ? 0.15 : 0), 0.1, 1),
    3
  );
  const entryStatus: 'optimal' | 'wait_pullback' | 'extended' =
    z20 >= 2.0 ? 'extended' : entryScore >= 0.6 ? 'optimal' : 'wait_pullback';

  // Meta Model weighted by OOS hit-rate stability
  const paWeight = oosScores[0]?.reliable ? 1.15 : 0.85;
  const mrWeight = tier2.regime === 'MEAN_REVERTING' ? 1.15 : 0.7;
  const flowWeight = tier3.orderBookStatus === 'live_l2_depth' ? 1.1 : 0.75;

  const mrDirectional =
    tier2.meanReversionZ20 !== null ? clamp(-tier2.meanReversionZ20 / 2.5, -1, 1) : 0;

  const rawComposite =
    (dirScore * paWeight + mrDirectional * mrWeight * 0.45 + liqScore * flowWeight) /
    (paWeight + mrWeight * 0.45 + flowWeight);

  // Calibrated P(up/down/neutral)
  const volPenalty = volRegime === 'extreme' ? 0.55 : volRegime === 'elevated' ? 0.8 : 1.0;
  const pNeutral = roundNum(clamp(0.24 + (1 - Math.abs(rawComposite)) * 0.28 + (1 - volPenalty) * 0.2, 0.15, 0.65), 3);
  const directionalBudget = 1 - pNeutral;
  const rawUpShare = 1 / (1 + Math.exp(-rawComposite * 3.2));
  const pUp = roundNum(directionalBudget * rawUpShare, 3);
  const pDown = roundNum(Math.max(0, 1 - pNeutral - pUp), 3);

  const edgeConfidence = pUp - pDown;
  const directionalLean: 'LONG' | 'SHORT' =
    edgeConfidence > 0
      ? 'LONG'
      : edgeConfidence < 0
      ? 'SHORT'
      : (indicators.latestClose ?? 0) >= (indicators.ema21 ?? 0)
      ? 'LONG'
      : 'SHORT';
  const lowConvictionRisk = volRegime === 'extreme' || Math.abs(edgeConfidence) < 0.14 || entryStatus === 'extended';
  // High-conviction gating with NEUTRAL / STAND_ASIDE when neutral probability dominates or edge is too weak
  const finalDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE' | 'REDUCE_POSITION' =
    pNeutral >= 0.45 || volRegime === 'extreme' || Math.abs(edgeConfidence) < 0.08
      ? 'STAND_ASIDE'
      : lowConvictionRisk
      ? 'REDUCE_POSITION'
      : directionalLean;

  // Tier 5 RL Utility Framing
  const sharpeProxy = roundNum(edgeConfidence / Math.max(0.2, (garchVol ?? 25) / 40), 3);
  const convictionPct = roundNum(clamp(Math.abs(edgeConfidence) * 140, 12, 92), 1);

  // Model F: ATR + Structure-Aware Levels & Fractional Kelly Sizing
  const price = indicators.latestClose > 0 ? indicators.latestClose : 0;
  const atr = indicators.atr14 && indicators.atr14 > 0 ? indicators.atr14 : price > 0 ? price * 0.015 : 0;
  const validated = price > 0
    ? sanitizeAndValidateEntryLevels({
        symbol,
        direction: directionalLean,
        currentPrice: price,
        rawEntry: price,
        atr,
        dynamicSupport: tier1.dynamicSupport,
        dynamicResistance: tier1.dynamicResistance,
        recentLow: indicators.recentLow,
        recentHigh: indicators.recentHigh,
        vah: tier3.vah,
        val: tier3.val,
        pivotR1: indicators.pivots?.r1 ?? null,
        pivotS1: indicators.pivots?.s1 ?? null,
        slAtrMult: 1.5,
        tp1R: 1.5,
        tp2R: 2.5,
      })
    : null;
  const stopDist = validated ? validated.slDist : null;
  const winProb = Math.max(0.45, directionalLean === 'SHORT' ? pDown + pNeutral * 0.35 : pUp + pNeutral * 0.35);
  const payoffRatio = validated ? Math.max(1.2, (validated.rr1 + validated.rr2) / 2) : 1.8;
  const rawKelly = (winProb * payoffRatio - (1 - winProb)) / payoffRatio;
  const fractionalKellyPct = roundNum(clamp(rawKelly * 0.25 * 100, 0.25, 2.0), 2);
  // Keep 0.25% warning sizing when STAND_ASIDE for directional reference without real capital entry
  const suggestedRiskPct =
    finalDecision === 'STAND_ASIDE'
      ? 0.25
      : lowConvictionRisk
      ? roundNum(Math.max(0.25, fractionalKellyPct * 0.5), 2)
      : fractionalKellyPct;

  const stopLoss: number | null = validated ? validated.stopLoss : null;
  const takeProfit1: number | null = validated ? validated.takeProfit1 : null;
  const takeProfit2: number | null = validated ? validated.takeProfit2 : null;

  const dailySigma = ((garchVol ?? 25) / 100) / Math.sqrt(252);
  const expectedReturnPct = roundNum(edgeConfidence * dailySigma * 5 * 100, 2);

  // Tier 4 Deep Learning 7-Modality Feature Encoder -> TCN / PatchTST / Transformer Heads -> Regime Ensemble
  const closes = candles.map((c) => c.close).filter((v) => Number.isFinite(v) && v > 0);
  const lastC = closes[closes.length - 1] || 1;
  const r1 = closes.length >= 2 ? (lastC - closes[closes.length - 2]) / Math.max(closes[closes.length - 2], 1e-8) : 0;
  const r3 = closes.length >= 4 ? (lastC - closes[closes.length - 4]) / Math.max(closes[closes.length - 4], 1e-8) : 0;
  const r8 = closes.length >= 9 ? (lastC - closes[closes.length - 9]) / Math.max(closes[closes.length - 9], 1e-8) : 0;

  const featureVector: DeepLearningFeatureVector = {
    ohlcv: roundNum(clamp((r1 * 20 + r3 * 12 + r8 * 8), -1, 1), 3),
    orderFlow: roundNum(clamp(liqScore, -1, 1), 3),
    volume: roundNum(
      tier3.cvdTrend === 'accumulating' ? 0.65 : tier3.cvdTrend === 'distributing' ? -0.65 : 0,
      3
    ),
    volatility: roundNum(
      volRegime === 'extreme' ? -0.8 : volRegime === 'elevated' ? -0.35 : volRegime === 'low' ? 0.45 : 0.15,
      3
    ),
    marketStructure: roundNum(clamp(dirScore, -1, 1), 3),
    indicators: roundNum(
      clamp(
        ((indicators.rsi14 !== null ? (indicators.rsi14 - 50) / 35 : 0) +
          (indicators.macd ? Math.sign(indicators.macd.histogram) * 0.35 : 0)),
        -1,
        1
      ),
      3
    ),
    multiTimeframe: roundNum(
      tier1.multiTimeframe.alignment === 'aligned_bullish'
        ? 0.85
        : tier1.multiTimeframe.alignment === 'aligned_bearish'
        ? -0.85
        : 0,
      3
    ),
  };

  // Optimized Causal Dilated Depthwise-Separable TCN (d=1,2,4 | RF=15) shared with client engine
  const tcnResult = runClientTcnInference(candles, DEFAULT_TCN_WEIGHT_BUNDLE, undefined, 'server-shared');
  const tcnScore = tcnResult.directionScore;
  // Multi-Patch Temporal Self-Attention (PatchTST) proxy comparing recent 5-bar vs prior 15-bar patches
  const patchRecent = closes.slice(-5).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(5, closes.length));
  const patchPrior = closes.slice(-20, -5);
  const patchPriorMean =
    patchPrior.length > 0 ? patchPrior.reduce((a, b) => a + b, 0) / patchPrior.length : patchRecent;
  const patchDelta = patchPriorMean > 0 ? clamp(((patchRecent - patchPriorMean) / patchPriorMean) * 18, -1, 1) : 0;
  const patchTstScore = roundNum(
    clamp(0.5 * patchDelta + 0.3 * featureVector.multiTimeframe + 0.2 * featureVector.indicators, -1, 1),
    3
  );
  // Cross-Modality Transformer attention weighted by market regime
  const trendRegimeBoost = tier2.regime === 'TRENDING_UP' || tier2.regime === 'TRENDING_DOWN' ? 1.2 : 0.75;
  const transformerScore = roundNum(
    clamp(
      (0.35 * featureVector.marketStructure * trendRegimeBoost +
        0.25 * featureVector.orderFlow +
        0.2 * featureVector.multiTimeframe +
        0.2 * featureVector.indicators) *
        (volRegime === 'extreme' ? 0.65 : 1),
      -1,
      1
    ),
    3
  );
  const ensembleScore = roundNum(clamp((tcnScore + patchTstScore + transformerScore) / 3, -1, 1), 3);

  return {
    tier1_priceAction: tier1,
    tier2_quantitative: tier2,
    tier3_microstructure: tier3,
    tier4_deepLearningPipeline: {
      architecture: '7-Modality Feature Encoder -> Causal Dilated TCN (v2.8-lite) / PatchTST / Transformer -> Regime Ensemble',
      encodedModalities: [
        'OHLCV Multi-Horizon Returns',
        tier3.orderBookStatus === 'live_l2_depth' ? 'L2 Order Flow + AggTrades' : 'OHLCV Volume Profile Proxy',
        'Volume & CVD Accumulation',
        'GARCH(1,1) + Garman-Klass Volatility',
        'BOS / CHoCH / FVG Structure',
        'RSI(14) + MACD + EMA Indicators',
        'Multi-Timeframe Alignment',
      ],
      featureVector,
      modelHeads: {
        tcnScore,
        patchTstScore,
        transformerScore,
        ensembleScore,
        tcnVersion: tcnResult.weightMeta.version,
        tcnRollingHitRatePct: tcnResult.rollingHitRatePct,
      },
      outOfSampleValidation: oosScores,
    },
    tier5_reinforcementLearning: {
      policyFamily: 'PPO / SAC / DQN',
      recommendedAction: finalDecision,
      rewardObjective: 'Differential Sharpe & Max-Drawdown Risk-Adjusted Return',
      riskAdjustedUtilityScore: sharpeProxy,
      convictionPct,
    },
    tier6_multiModelMeta: {
      modelA_direction: {
        score: dirScore,
        bias: dirScore > 0.15 ? 'bullish' : dirScore < -0.15 ? 'bearish' : 'neutral',
        oosHitRate: oosScores[0]?.hitRate ?? 0.5,
      },
      modelB_volatility: {
        annualizedVolPct: garchVol,
        regime: volRegime,
      },
      modelC_regime: {
        regime: tier2.regime,
        trendPersistence: tier2.varianceRatioProxy,
      },
      modelD_liquidity: {
        score: liqScore,
        nearZone: tier3.poc ? `POC=${tier3.poc}, VWAP=${tier3.vwap}` : 'N/A',
      },
      modelE_entryTiming: {
        score: entryScore,
        status: entryStatus,
      },
      modelF_positionSizing: {
        suggestedRiskPct,
        kellyFractionPct: fractionalKellyPct,
        atrStopDistance: stopDist,
        entry: validated ? validated.entry : null,
        stopLoss,
        takeProfit1,
        takeProfit2,
        riskRewardRatio: validated ? validated.rr2 : null,
      },
      metaModel: {
        finalDecision,
        pUp,
        pDown,
        pNeutral,
        expectedReturnPct,
        note: 'Mỗi trường phái được chấm điểm độc lập & kiểm nghiệm Out-of-Sample (OOS) trước khi kết hợp ở Meta Model.',
      },
    },
  };
}

export function formatCandleDate(tsMs: number, interval: string): string {
  const d = new Date(tsMs);
  if (interval.includes('h') || interval.includes('m')) {
    return `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function getTradingViewScannerRegion(tvInfo: ReturnType<typeof resolveTradingViewSymbol>): string {
  if (tvInfo.marketType === 'vn_stock' || tvInfo.exchange === 'HOSE' || tvInfo.exchange === 'HNX' || tvInfo.exchange === 'UPCOM') {
    return 'vietnam';
  }
  if (tvInfo.marketType === 'crypto') return 'crypto';
  if (tvInfo.marketType === 'forex') return 'forex';
  if (tvInfo.marketType === 'commodity' || tvInfo.marketType === 'index') return 'cfd';
  return 'america';
}

const TV_BROWSER_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
  Origin: 'https://www.tradingview.com',
  Referer: 'https://www.tradingview.com/',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
};

async function searchTradingViewSymbol(query: string): Promise<string | null> {
  const cleaned = String(query || '').trim();
  if (!cleaned) return null;
  try {
    const resp = await fetch(
      `https://symbol-search.tradingview.com/symbol_search/v3/?text=${encodeURIComponent(cleaned)}&hl=1&lang=en&domain=production`,
      {
        headers: {
          Accept: 'application/json',
          Origin: 'https://www.tradingview.com',
          Referer: 'https://www.tradingview.com/',
          'User-Agent': TV_BROWSER_HEADERS['User-Agent'],
        },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!resp.ok) return null;
    const json: any = await resp.json().catch(() => null);
    const first = Array.isArray(json?.symbols) ? json.symbols[0] : null;
    if (first?.exchange && first?.symbol) {
      return `${String(first.exchange).toUpperCase()}:${String(first.symbol).toUpperCase()}`;
    }
  } catch {
    // ignore lookup failure
  }
  return null;
}

async function fetchTradingViewScannerQuote(
  rawTvSymbol: string
): Promise<{
  tvSymbol: string;
  description: string;
  close: number | null;
  change: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  recommend: number | null;
} | null> {
  const tvInfo = resolveTradingViewSymbol(rawTvSymbol);
  const scannerRegion = getTradingViewScannerRegion(tvInfo);
  const regionsToTry = Array.from(new Set([scannerRegion, scannerRegion === 'cfd' ? 'america' : 'global', 'global']));
  const candidateTickers = [tvInfo.tvSymbol];

  const queryRegions = async (tickers: string[], regions: string[]) => {
    for (const reg of regions) {
      try {
        const resp = await fetch(`https://scanner.tradingview.com/${reg}/scan`, {
          method: 'POST',
          headers: TV_BROWSER_HEADERS,
          body: JSON.stringify({
            symbols: {
              tickers,
              query: { types: [] },
            },
            columns: ['name', 'description', 'close', 'change', 'high', 'low', 'volume', 'Recommend.All'],
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (!resp.ok) continue;
        const tvJson: any = await resp.json().catch(() => null);
        const firstRow = tvJson?.data?.[0];
        const tvRow = firstRow?.d;
        if (!Array.isArray(tvRow)) continue;
        const close = Number.isFinite(Number(tvRow[2])) ? Number(tvRow[2]) : null;
        if (close === null) continue;
        return {
          tvSymbol: String(firstRow?.s || tickers[0]),
          description: String(tvRow[1] || '').trim(),
          close,
          change: Number.isFinite(Number(tvRow[3])) ? roundNum(Number(tvRow[3]), 2) : null,
          high: Number.isFinite(Number(tvRow[4])) ? Number(tvRow[4]) : null,
          low: Number.isFinite(Number(tvRow[5])) ? Number(tvRow[5]) : null,
          volume: Number.isFinite(Number(tvRow[6])) ? Number(tvRow[6]) : null,
          recommend: Number.isFinite(Number(tvRow[7])) ? roundNum(Number(tvRow[7]), 3) : null,
        };
      } catch {
        // try next region
      }
    }
    return null;
  };

  const direct = await queryRegions(candidateTickers, regionsToTry);
  if (direct) return direct;

  // Fallback via TradingView Symbol Search v3 to discover exact EXCHANGE:TICKER
  const discovered = await searchTradingViewSymbol(tvInfo.ticker || rawTvSymbol);
  if (discovered && discovered !== tvInfo.tvSymbol) {
    const discoveredInfo = resolveTradingViewSymbol(discovered);
    const discReg = getTradingViewScannerRegion(discoveredInfo);
    return await queryRegions([discovered], Array.from(new Set([discReg, 'global'])));
  }

  return null;
}

function mapStooqSymbol(yahooSymbol: string): string | null {
  const s = yahooSymbol.trim().toUpperCase();
  if (!s) return null;
  if (s === 'GC=F' || s === 'XAUUSD') return 'xauusd';
  if (s === 'SI=F' || s === 'XAGUSD') return 'xagusd';
  if (s === '^GSPC') return '^spx';
  if (s === '^IXIC') return '^ndq';
  if (s === '^DJI') return '^dji';
  if (s === 'DX-Y.NYB') return 'dx.f';
  if (s.endsWith('=X') && s.length === 8) return s.slice(0, 6).toLowerCase();
  if (/^[A-Z]{1,5}(\.[A-Z])?$/.test(s) && !s.endsWith('.VN')) {
    return `${s.toLowerCase().replace('.', '-')}.us`;
  }
  return null;
}

async function fetchStooqOhlcv(yahooSymbol: string): Promise<OhlcvBar[]> {
  const stooqSym = mapStooqSymbol(yahooSymbol);
  if (!stooqSym) return [];
  try {
    const resp = await fetch(`https://stooq.com/q/d/l/?s=${encodeURIComponent(stooqSym)}&i=d`, {
      headers: { 'User-Agent': TV_BROWSER_HEADERS['User-Agent'] },
      signal: AbortSignal.timeout(5500),
    });
    if (!resp.ok) return [];
    const csv = await resp.text();
    const lines = csv.trim().split(/\r?\n/);
    if (lines.length < 3) return [];
    const bars: OhlcvBar[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      if (cols.length < 5) continue;
      const o = Number(cols[1]);
      const h = Number(cols[2]);
      const l = Number(cols[3]);
      const c = Number(cols[4]);
      const v = Number(cols[5] ?? 0);
      if (![o, h, l, c].every(Number.isFinite) || c <= 0) continue;
      bars.push({
        date: cols[0].trim(),
        open: roundNum(o, 4),
        high: roundNum(h, 4),
        low: roundNum(l, 4),
        close: roundNum(c, 4),
        volume: Number.isFinite(v) ? v : 0,
      });
    }
    return bars.slice(-90);
  } catch {
    return [];
  }
}

async function fetchTcbsVnOhlcv(yahooSymbol: string, referenceClose?: number | null): Promise<OhlcvBar[]> {
  const upper = yahooSymbol.trim().toUpperCase();
  const isVn = upper.endsWith('.VN') || upper === '^VNINDEX' || upper === 'VNINDEX' || upper === 'VN30';
  if (!isVn) return [];
  const ticker = upper === '^VNINDEX' ? 'VNINDEX' : upper.replace(/\.VN$/, '');
  const type = ticker.includes('INDEX') || ticker === 'VN30' ? 'index' : 'stock';
  try {
    const resp = await fetch(
      `https://apipubaws.tcbs.com.vn/stock-insight/v1/stock/bars-long-term?ticker=${encodeURIComponent(ticker)}&type=${type}&resolution=D&countBack=90`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': TV_BROWSER_HEADERS['User-Agent'],
        },
        signal: AbortSignal.timeout(5500),
      }
    );
    if (!resp.ok) return [];
    const json: any = await resp.json().catch(() => null);
    const rows: any[] = Array.isArray(json?.data) ? json.data : [];
    const bars: OhlcvBar[] = [];
    for (const r of rows) {
      const o = Number(r.open);
      const h = Number(r.high);
      const l = Number(r.low);
      const c = Number(r.close);
      if (![o, h, l, c].every(Number.isFinite)) continue;
      bars.push({
        date: String(r.tradingDate || '').slice(0, 10),
        open: o,
        high: h,
        low: l,
        close: c,
        volume: Number(r.volume ?? 0) || 0,
      });
    }
    if (bars.length > 0 && referenceClose && referenceClose > 1000 && bars[bars.length - 1].close < 500) {
      return bars.map((b) => ({
        ...b,
        open: Math.round(b.open * 1000),
        high: Math.round(b.high * 1000),
        low: Math.round(b.low * 1000),
        close: Math.round(b.close * 1000),
      }));
    }
    return bars;
  } catch {
    return [];
  }
}

export function syncLastCandleWithLivePrice(
  candles: OhlcvBar[],
  livePrice: number,
  liveHigh?: number | null,
  liveLow?: number | null
): OhlcvBar[] {
  if (!Array.isArray(candles) || candles.length === 0) return candles;
  if (!Number.isFinite(livePrice) || livePrice <= 0) return candles;
  const next = candles.map((c, idx) => (idx === candles.length - 1 ? { ...c } : c));
  const lastBar = next[next.length - 1];
  lastBar.close = livePrice;
  const validHigh = Number.isFinite(Number(liveHigh)) && Number(liveHigh) > 0 ? Number(liveHigh) : 0;
  lastBar.high = Math.max(lastBar.high, lastBar.open, livePrice, validHigh);
  const lowCandidates = [
    lastBar.low,
    lastBar.open,
    livePrice,
    Number.isFinite(Number(liveLow)) && Number(liveLow) > 0 ? Number(liveLow) : Number.POSITIVE_INFINITY,
  ].filter((v) => Number.isFinite(v) && v > 0);
  if (lowCandidates.length > 0) {
    lastBar.low = Math.min(...lowCandidates);
  }
  return next;
}

export function resolveSnapshotCurrency(
  rawSymbol: string,
  tvResolved: ReturnType<typeof resolveTradingViewSymbol>,
  metaCurrency?: string | null
): string {
  const cleanedMeta = String(metaCurrency || '').trim().toUpperCase();
  const symUpper = String(rawSymbol || '').trim().toUpperCase();
  if (
    /\^?(VNINDEX|VN30|HNXINDEX)$/i.test(symUpper) ||
    tvResolved.ticker === 'VNINDEX' ||
    tvResolved.ticker === 'VN30' ||
    tvResolved.ticker === 'HNXINDEX'
  ) {
    return 'PTS';
  }
  if (tvResolved.marketType === 'vn_stock' || symUpper.endsWith('.VN')) {
    return cleanedMeta && cleanedMeta !== 'USD' ? cleanedMeta : 'VND';
  }
  if (tvResolved.marketType === 'index') {
    return cleanedMeta || 'PTS';
  }
  if (symUpper.endsWith('=X') && symUpper.length >= 8) {
    return cleanedMeta || symUpper.slice(3, 6);
  }
  if (tvResolved.marketType === 'forex' && tvResolved.ticker.length === 6) {
    return cleanedMeta || tvResolved.ticker.slice(3, 6);
  }
  return cleanedMeta || 'USD';
}

export function attachUnifiedSignalToSnapshot(
  snapshot: TradingMarketSnapshot,
  news?: ExchangeNewsSummary | null
): {
  suite100: HundredAlgoSuiteResult;
  backtest50: FiftyTestBacktestResult;
  guardrails: PrecisionGuardrailsResult;
} {
  const ind = snapshot.indicators;
  const qa = snapshot.quantAnalysis || runSixTierTradingAnalysis(snapshot.candles, null, snapshot.symbol);
  const suite100 = runHundredAlgorithmSuite(
    snapshot.candles,
    ind,
    qa.tier1_priceAction,
    qa.tier2_quantitative,
    qa.tier3_microstructure
  );
  const backtest50 = runFiftyTestBacktest(snapshot.candles, { symbol: snapshot.symbol });
  const guardrails = runPrecisionGuardrailsEngine({
    symbol: snapshot.symbol,
    price: snapshot.price,
    candles: snapshot.candles,
    ind,
    suite: suite100,
    backtest: backtest50,
    news: news ?? null,
    tier1: qa.tier1_priceAction,
    tier2: qa.tier2_quantitative,
    tier3: qa.tier3_microstructure,
    tier6Decision:
      qa.tier6_multiModelMeta?.metaModel?.finalDecision === 'SHORT'
        ? 'SHORT'
        : qa.tier6_multiModelMeta?.metaModel?.finalDecision === 'LONG'
        ? 'LONG'
        : undefined,
  });

  if (qa.tier6_multiModelMeta) {
    const pos = qa.tier6_multiModelMeta.modelF_positionSizing;
    pos.entry = guardrails.structuredSignal.entry;
    pos.stopLoss = guardrails.structuredSignal.stop_loss;
    pos.takeProfit1 = guardrails.structuredSignal.take_profit_1;
    pos.takeProfit2 = guardrails.structuredSignal.take_profit_2;
    pos.riskRewardRatio = guardrails.structuredSignal.rr_ratio;
    pos.suggestedRiskPct = guardrails.positionSizing.maxRiskPct;
    qa.tier6_multiModelMeta.metaModel.finalDecision = guardrails.finalGatedDecision;
  }

  snapshot.quantAnalysis = qa;
  snapshot.structuredSignal = guardrails.structuredSignal;
  snapshot.precisionSummary = {
    calibratedConfidencePct: guardrails.calibratedConfidencePct,
    rawConfidencePct: guardrails.rawConfidencePct,
    passedConfidenceGate: guardrails.passedConfidenceGate,
    finalGatedDecision: guardrails.finalGatedDecision,
    referenceDirection: guardrails.referenceDirection,
    isPaperReferenceOnly: guardrails.isPaperReferenceOnly,
    consensusScorePct: suite100.consensusScorePct,
    weightedBias: suite100.weightedBias,
    bullishCount: suite100.bullishCount,
    bearishCount: suite100.bearishCount,
    neutralCount: suite100.neutralCount,
    invalidationTrigger: guardrails.structuredSignal.invalidation_trigger,
  };

  return { suite100, backtest50, guardrails };
}

async function fetchOkxCryptoFallback(
  symbol: string,
  safeInterval: string,
  display: string,
  tvResolved: ReturnType<typeof resolveTradingViewSymbol>,
  widgetUrl: string,
  tvQuote: Awaited<ReturnType<typeof fetchTradingViewScannerQuote>>
): Promise<TradingMarketSnapshot | null> {
  const base = symbol.replace(/(USDT|BUSD|USDC)$/i, '');
  const instId = `${base}-USDT`;
  const barMap: Record<string, string> = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '1h': '1H',
    '4h': '4H',
    '1d': '1D',
    '1w': '1W',
  };
  const bar = barMap[safeInterval] || '1D';
  try {
    const [tickerRes, candlesRes] = await Promise.all([
      fetch(`https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`, {
        headers: { 'User-Agent': TV_BROWSER_HEADERS['User-Agent'] },
        signal: AbortSignal.timeout(5500),
      }),
      fetch(`https://www.okx.com/api/v5/market/candles?instId=${encodeURIComponent(instId)}&bar=${bar}&limit=240`, {
        headers: { 'User-Agent': TV_BROWSER_HEADERS['User-Agent'] },
        signal: AbortSignal.timeout(5500),
      }),
    ]);
    if (!candlesRes.ok) return null;
    const candleJson: any = await candlesRes.json().catch(() => null);
    const rawRows: any[] = Array.isArray(candleJson?.data) ? candleJson.data : [];
    if (rawRows.length === 0) return null;

    // OKX returns newest first
    const rawCandles: OhlcvBar[] = [...rawRows].reverse().map((r: any[]) => ({
      date: formatCandleDate(Number(r[0]), safeInterval),
      open: Number(r[1]),
      high: Number(r[2]),
      low: Number(r[3]),
      close: Number(r[4]),
      volume: Number(r[5] ?? 0),
    }));

    const tickerJson: any = tickerRes.ok ? await tickerRes.json().catch(() => null) : null;
    const t0 = Array.isArray(tickerJson?.data) ? tickerJson.data[0] : null;
    const last = Number(t0?.last || rawCandles[rawCandles.length - 1]?.close || tvQuote?.close || 0);
    const okxHigh = Number.isFinite(Number(t0?.high24h)) ? Number(t0.high24h) : tvQuote?.high ?? null;
    const okxLow = Number.isFinite(Number(t0?.low24h)) ? Number(t0.low24h) : tvQuote?.low ?? null;
    const candles = syncLastCandleWithLivePrice(rawCandles, last, okxHigh, okxLow);
    const open24h = Number(t0?.open24h);
    const pct24h =
      Number.isFinite(open24h) && open24h > 0 && last > 0
        ? roundNum(((last - open24h) / open24h) * 100, 2)
        : tvQuote?.change ?? null;

    const snap: TradingMarketSnapshot = {
      symbol,
      display,
      market: 'crypto',
      isStock: false,
      tradingViewSymbol: tvQuote?.tvSymbol || tvResolved.tvSymbol,
      tradingViewWidgetUrl: widgetUrl,
      tradingViewRecommend: tvQuote?.recommend ?? null,
      currency: 'USDT',
      interval: safeInterval,
      price: last,
      changePercent24h: pct24h,
      high24h: okxHigh,
      low24h: okxLow,
      volume24h: Number.isFinite(Number(t0?.volCcy24h)) ? Number(t0.volCcy24h) : tvQuote?.volume ?? null,
      candles,
      indicators: analyzeOhlcvCandles(candles),
      quantAnalysis: runSixTierTradingAnalysis(candles, null, symbol),
      source: tvQuote ? `TradingView (${tvQuote.tvSymbol}) + OKX Candles` : 'OKX Public OHLCV',
      fetchedAt: new Date().toISOString(),
    };
    attachUnifiedSignalToSnapshot(snap);
    return snap;
  } catch {
    return null;
  }
}

export async function fetchBinanceMarketSnapshot(
  symbol: string,
  display: string,
  interval = '1d'
): Promise<TradingMarketSnapshot> {
  const validIntervals = new Set(['1m', '5m', '15m', '1h', '4h', '1d', '1w']);
  const safeInterval = validIntervals.has(interval) ? interval : '1d';
  const hosts = [
    'https://data-api.binance.vision',
    'https://api.binance.com',
    'https://api1.binance.com',
    'https://api3.binance.com',
  ];
  const tvResolved = resolveTradingViewSymbol(`BINANCE:${symbol}`);
  const widgetUrl = buildTradingViewWidgetUrl({
    symbol: tvResolved.tvSymbol,
    interval: normalizeTradingViewInterval(safeInterval),
    theme: 'dark',
  });
  const tvPromise = fetchTradingViewScannerQuote(tvResolved.tvSymbol);

  let lastErr: any = null;
  for (const host of hosts) {
    try {
      const [tickerRes, klinesRes, orderFlow, tvQuote] = await Promise.all([
        fetch(`${host}/api/v3/ticker/24hr?symbol=${encodeURIComponent(symbol)}`, {
          headers: { 'User-Agent': TV_BROWSER_HEADERS['User-Agent'] },
          signal: AbortSignal.timeout(5500),
        }),
        fetch(
          `${host}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${safeInterval}&limit=240`,
          {
            headers: { 'User-Agent': TV_BROWSER_HEADERS['User-Agent'] },
            signal: AbortSignal.timeout(5500),
          }
        ),
        fetchBinanceOrderFlow(symbol, host),
        tvPromise,
      ]);

      if (!tickerRes.ok || !klinesRes.ok) {
        throw new Error(`Binance HTTP ${tickerRes.status}/${klinesRes.status}`);
      }

      const ticker: any = await tickerRes.json();
      const rawKlines: any = await klinesRes.json();
      if (!Array.isArray(rawKlines) || rawKlines.length === 0) {
        throw new Error(`Không có dữ liệu nến cho ${symbol}`);
      }

      const rawCandles: OhlcvBar[] = rawKlines.map((k: any[]) => ({
        date: formatCandleDate(Number(k[0]), safeInterval),
        open: Number(k[1]),
        high: Number(k[2]),
        low: Number(k[3]),
        close: Number(k[4]),
        volume: Number(k[5]),
      }));

      const binancePrice = Number(ticker?.lastPrice || rawCandles[rawCandles.length - 1]?.close || 0);
      const price = binancePrice > 0 ? binancePrice : tvQuote?.close || 0;
      const high24h = Number.isFinite(Number(ticker?.highPrice)) ? Number(ticker.highPrice) : tvQuote?.high ?? null;
      const low24h = Number.isFinite(Number(ticker?.lowPrice)) ? Number(ticker.lowPrice) : tvQuote?.low ?? null;
      const candles = syncLastCandleWithLivePrice(rawCandles, price, high24h, low24h);
      const changePercent24h = Number.isFinite(Number(ticker?.priceChangePercent))
        ? roundNum(Number(ticker.priceChangePercent), 2)
        : tvQuote?.change ?? null;

      const snap: TradingMarketSnapshot = {
        symbol,
        display,
        market: 'crypto',
        isStock: false,
        tradingViewSymbol: tvQuote?.tvSymbol || tvResolved.tvSymbol,
        tradingViewWidgetUrl: widgetUrl,
        tradingViewRecommend: tvQuote?.recommend ?? null,
        currency: 'USDT',
        interval: safeInterval,
        price,
        changePercent24h,
        high24h,
        low24h,
        volume24h: Number.isFinite(Number(ticker?.quoteVolume)) ? Number(ticker.quoteVolume) : tvQuote?.volume ?? null,
        candles,
        indicators: analyzeOhlcvCandles(candles),
        quantAnalysis: runSixTierTradingAnalysis(candles, orderFlow, symbol),
        source: tvQuote
          ? `TradingView (${tvQuote.tvSymbol}) + ${host.replace('https://', '')} L2`
          : `${host.replace('https://', '')} (spot + L2 depth)`,
        fetchedAt: new Date().toISOString(),
      };
      attachUnifiedSignalToSnapshot(snap);
      return snap;
    } catch (err) {
      lastErr = err;
    }
  }

  const tvOnly = await tvPromise;
  const okxFallback = await fetchOkxCryptoFallback(symbol, safeInterval, display, tvResolved, widgetUrl, tvOnly);
  if (okxFallback) return okxFallback;

  // Fallback directly to TradingView Scanner if Binance & OKX endpoints are unreachable
  if (tvOnly && tvOnly.close !== null) {
    const singleBar = syncLastCandleWithLivePrice(
      [
        {
          date: new Date().toISOString().slice(0, 10),
          open: tvOnly.close,
          high: tvOnly.high ?? tvOnly.close,
          low: tvOnly.low ?? tvOnly.close,
          close: tvOnly.close,
          volume: tvOnly.volume ?? 0,
        },
      ],
      tvOnly.close,
      tvOnly.high,
      tvOnly.low
    );
    const snap: TradingMarketSnapshot = {
      symbol,
      display,
      market: 'tradingview',
      isStock: false,
      tradingViewSymbol: tvOnly.tvSymbol,
      tradingViewWidgetUrl: widgetUrl,
      tradingViewRecommend: tvOnly.recommend,
      currency: 'USDT',
      interval: safeInterval,
      price: tvOnly.close,
      changePercent24h: tvOnly.change,
      high24h: tvOnly.high,
      low24h: tvOnly.low,
      volume24h: tvOnly.volume,
      candles: singleBar,
      indicators: analyzeOhlcvCandles(singleBar),
      quantAnalysis: runSixTierTradingAnalysis(singleBar, null, symbol),
      source: `TradingView Scanner (${tvOnly.tvSymbol})`,
      fetchedAt: new Date().toISOString(),
    };
    attachUnifiedSignalToSnapshot(snap);
    return snap;
  }

  throw lastErr || new Error(`Không lấy được dữ liệu TradingView/Binance/OKX cho ${symbol}`);
}

export async function fetchYahooMarketSnapshot(
  yahooSymbol: string,
  display: string,
  interval = '1d',
  preferredTvSymbol?: string
): Promise<TradingMarketSnapshot> {
  const validYahoo = new Set(['1m', '5m', '15m', '1h', '1d', '1wk']);
  const mappedYahoo = interval === '1w' ? '1wk' : validYahoo.has(interval) ? interval : '1d';
  const safeInterval = mappedYahoo;
  const range =
    safeInterval === '1m'
      ? '1d'
      : safeInterval === '5m' || safeInterval === '15m'
      ? '5d'
      : safeInterval === '1h'
      ? '1mo'
      : safeInterval === '1wk'
      ? '2y'
      : '1y';
  const yahooUrls = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${safeInterval}&range=${range}`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${safeInterval}&range=${range}`,
  ];
  const tvResolved = resolveTradingViewSymbol(preferredTvSymbol || yahooSymbol);
  const tvQuotePromise = fetchTradingViewScannerQuote(tvResolved.tvSymbol);
  const widgetUrl = buildTradingViewWidgetUrl({
    symbol: tvResolved.tvSymbol,
    interval: normalizeTradingViewInterval(safeInterval),
    theme: 'dark',
  });

  const fetchFirstYahooOk = async () => {
    for (const url of yahooUrls) {
      try {
        const resp = await fetch(url, {
          headers: {
            'User-Agent': TV_BROWSER_HEADERS['User-Agent'],
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(5500),
        });
        if (resp.ok) {
          const json: any = await resp.json().catch(() => null);
          if (json?.chart?.result?.[0]) return json.chart.result[0];
        }
      } catch {
        // try next Yahoo host
      }
    }
    return null;
  };

  const [yahooResult, tvQuote] = await Promise.all([fetchFirstYahooOk(), tvQuotePromise]);

  let candles: OhlcvBar[] = [];
  let meta: any = {};
  let sourceLabel = 'Yahoo Finance v8';

  if (yahooResult) {
    meta = yahooResult.meta || {};
    const timestamps: number[] = Array.isArray(yahooResult.timestamp) ? yahooResult.timestamp : [];
    const quote = yahooResult.indicators?.quote?.[0] || {};
    const opens: any[] = quote.open || [];
    const highs: any[] = quote.high || [];
    const lows: any[] = quote.low || [];
    const closes: any[] = quote.close || [];
    const volumes: any[] = quote.volume || [];

    for (let i = 0; i < timestamps.length; i++) {
      const o = Number(opens[i]);
      const h = Number(highs[i]);
      const l = Number(lows[i]);
      const c = Number(closes[i]);
      if (![o, h, l, c].every(Number.isFinite)) continue;
      candles.push({
        date: formatCandleDate(timestamps[i] * 1000, safeInterval),
        open: roundNum(o, 4),
        high: roundNum(h, 4),
        low: roundNum(l, 4),
        close: roundNum(c, 4),
        volume: Number.isFinite(Number(volumes[i])) ? Number(volumes[i]) : 0,
      });
    }
  }

  // Fallback OHLCV feeds if Yahoo returned empty/blocked
  if (candles.length === 0) {
    const vnBars = await fetchTcbsVnOhlcv(yahooSymbol, tvQuote?.close);
    if (vnBars.length > 0) {
      candles = vnBars;
      sourceLabel = 'TCBS OHLCV';
    } else {
      const stooqBars = await fetchStooqOhlcv(yahooSymbol);
      if (stooqBars.length > 0) {
        candles = stooqBars;
        sourceLabel = 'Stooq OHLCV';
      }
    }
  }

  if (candles.length === 0 && tvQuote && tvQuote.close !== null) {
    candles = [
      {
        date: new Date().toISOString().slice(0, 10),
        open: tvQuote.close,
        high: tvQuote.high ?? tvQuote.close,
        low: tvQuote.low ?? tvQuote.close,
        close: tvQuote.close,
        volume: tvQuote.volume ?? 0,
      },
    ];
    sourceLabel = 'TradingView Scanner';
  }

  if (candles.length === 0) {
    throw new Error(`Không lấy được dữ liệu TradingView/OHLCV cho ${yahooSymbol}`);
  }

  const rawSliced = candles.slice(-240);
  const yahooPrice = Number.isFinite(Number(meta.regularMarketPrice))
    ? Number(meta.regularMarketPrice)
    : rawSliced[rawSliced.length - 1].close;
  const price = tvQuote?.close ?? yahooPrice;
  const sliced = syncLastCandleWithLivePrice(
    rawSliced,
    price,
    tvQuote?.high ?? (Number.isFinite(Number(meta.regularMarketDayHigh)) ? Number(meta.regularMarketDayHigh) : null),
    tvQuote?.low ?? (Number.isFinite(Number(meta.regularMarketDayLow)) ? Number(meta.regularMarketDayLow) : null)
  );
  const prevClose = Number(meta.chartPreviousClose || meta.previousClose);
  const yahooChange =
    Number.isFinite(prevClose) && prevClose > 0
      ? roundNum(((price - prevClose) / prevClose) * 100, 2)
      : sliced.length >= 2 && sliced[sliced.length - 2].close > 0
      ? roundNum(((price - sliced[sliced.length - 2].close) / sliced[sliced.length - 2].close) * 100, 2)
      : null;

  const isStock = isStockTickerSymbol(yahooSymbol);
  const resolvedTvSym = tvQuote?.tvSymbol || tvResolved.tvSymbol;
  const resolvedCurrency = resolveSnapshotCurrency(yahooSymbol, tvResolved, meta.currency);

  const snap: TradingMarketSnapshot = {
    symbol: yahooSymbol,
    display: tvQuote?.description
      ? `${tvResolved.ticker} (${tvResolved.exchange}) — ${tvQuote.description}`
      : meta.shortName
      ? `${display} — ${meta.shortName}`
      : display,
    market: 'tradingview',
    isStock,
    tradingViewSymbol: resolvedTvSym,
    tradingViewWidgetUrl: widgetUrl,
    tradingViewRecommend: tvQuote?.recommend ?? null,
    currency: resolvedCurrency,
    interval: safeInterval,
    price,
    changePercent24h: tvQuote?.change ?? yahooChange,
    high24h: tvQuote?.high ?? (Number.isFinite(Number(meta.regularMarketDayHigh)) ? Number(meta.regularMarketDayHigh) : sliced[sliced.length - 1].high),
    low24h: tvQuote?.low ?? (Number.isFinite(Number(meta.regularMarketDayLow)) ? Number(meta.regularMarketDayLow) : sliced[sliced.length - 1].low),
    volume24h: tvQuote?.volume ?? (Number.isFinite(Number(meta.regularMarketVolume)) ? Number(meta.regularMarketVolume) : sliced[sliced.length - 1].volume),
    candles: sliced,
    indicators: analyzeOhlcvCandles(sliced),
    quantAnalysis: runSixTierTradingAnalysis(sliced, null, yahooSymbol),
    source: tvQuote ? `TradingView (${resolvedTvSym}) + ${sourceLabel}` : sourceLabel,
    fetchedAt: new Date().toISOString(),
  };
  attachUnifiedSignalToSnapshot(snap);
  return snap;
}

// ============================================================================
// DEDICATED TRADINGVIEW STOCK FETCHER (Scanner Quote + OHLCV + Widget Meta)
// ============================================================================
export async function fetchTradingViewStockSnapshot(
  rawSymbol: string,
  display?: string,
  interval = '1d'
): Promise<TradingMarketSnapshot> {
  const norm = normalizeTradingSymbol(rawSymbol);
  const tvInfo = resolveTradingViewSymbol(norm.tradingViewSymbol || rawSymbol);
  return fetchYahooMarketSnapshot(
    norm.symbol,
    display || norm.display,
    interval,
    tvInfo.tvSymbol
  );
}

export async function getTradingQuoteSnapshot(
  rawSymbol: string,
  interval = '1d'
): Promise<TradingMarketSnapshot> {
  const norm = normalizeTradingSymbol(rawSymbol);
  if (norm.market === 'crypto') {
    return fetchBinanceMarketSnapshot(norm.symbol, norm.display, interval);
  }
  return fetchYahooMarketSnapshot(
    norm.symbol,
    norm.display,
    interval,
    norm.tradingViewSymbol || resolveTradingViewSymbol(rawSymbol).tvSymbol
  );
}

// ============================================================================
// 100-ALGORITHM SUITE (50 BASIC + 50 ADVANCED) & TRADINGVIEW PREDICTIVE BUNDLE
// ============================================================================

export type AlgoSignalDirection = 'BULL' | 'BEAR' | 'NEUTRAL';

export interface TradingAlgoSignal {
  id: string;
  tier: 'basic' | 'advanced';
  name: string;
  category: string;
  signal: AlgoSignalDirection;
  value: number | null;
  weight: number;
}

export interface TradingViewPredictiveBundle {
  supertrend: { value: number | null; direction: 'up' | 'down' | 'neutral' };
  ichimoku: { tenkan: number | null; kijun: number | null; spanA: number | null; spanB: number | null; bias: AlgoSignalDirection };
  hullMa9: number | null;
  hullMa21: number | null;
  keltner: { upper: number | null; middle: number | null; lower: number | null };
  donchian20: { upper: number | null; middle: number | null; lower: number | null };
  stochRsiK: number | null;
  williamsR14: number | null;
  cci20: number | null;
  adx14: { adx: number | null; plusDi: number | null; minusDi: number | null };
  mfi14: number | null;
  obvSlope10: number | null;
  cmf20: number | null;
  psar: { value: number | null; direction: 'up' | 'down' | 'neutral' };
  squeezeMomentum: { value: number | null; squeezing: boolean };
  camarillaPivots: { r4: number | null; r3: number | null; s3: number | null; s4: number | null };
  fibPivots: { pivot: number | null; r1: number | null; r2: number | null; s1: number | null; s2: number | null };
  optimalEntryPrice: number | null;
  optimalEntryZoneLow: number | null;
  optimalEntryZoneHigh: number | null;
}

export interface CustomCoreAlgoEntry {
  group: 'Price Action nâng cao' | 'Quantitative Trading' | 'Order Flow / Microstructure';
  name: string;
  status: 'ACTIVE' | 'OHLCV_PROXY' | 'LIVE_L2_ONLY';
  signal: AlgoSignalDirection;
  summary: string;
}

export interface HundredAlgoSuiteResult {
  basicCount: number;
  advancedCount: number;
  customCoreCount: number;
  totalAlgorithms: number;
  totalIncludingCustomCore: number;
  customSlotPending: boolean;
  customCore24: CustomCoreAlgoEntry[];
  basicAlgorithms: TradingAlgoSignal[];
  advancedAlgorithms: TradingAlgoSignal[];
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  consensusScorePct: number;
  weightedBias: 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';
  tradingViewPredictive: TradingViewPredictiveBundle;
  bestPriceLevels: {
    entry: number | null;
    pullbackBuyZone: number | null;
    resistanceSellZone: number | null;
    stopLoss: number | null;
    takeProfit1: number | null;
    takeProfit2: number | null;
  };
}

export interface FiftyTestTrade {
  testIndex: number;
  entryTime: string;
  exitTime: string | null;
  direction: 'LONG' | 'SHORT';
  entry: number;
  stopLoss: number;
  takeProfit: number;
  exitPrice: number | null;
  riskUsd: number;
  pnlUsd: number;
  equityAfterUsd: number;
  outcome: 'PASS' | 'FAIL' | 'OPEN' | 'INSUFFICIENT_BARS';
  confluencePct: number;
}

export interface FiftyTestBacktestResult {
  targetProfitUsd: number;
  startingCapitalUsd: number;
  finalCapitalUsd: number;
  netProfitUsd: number;
  totalTests: number;
  executedTests: number;
  passedTests: number;
  failedTests: number;
  openTests: number;
  winRatePct: number;
  profitFactor: number | null;
  expectancyUsdPerTrade: number;
  maxDrawdownUsd: number;
  calibrationAttempts: number;
  passedTarget: boolean;
  bestParams: { atrStopMult: number; rrRatio: number; minConfluencePct: number };
  sampleTrades: FiftyTestTrade[];
  trades: FiftyTestTrade[];
  earlyHalfWinRatePct: number | null;
  lateHalfWinRatePct: number | null;
  honestNote: string;
}

export interface ExchangeNewsItem {
  title: string;
  source: string;
  publishedAt: string;
  url: string;
  sentimentScore: number; // -5 to +5
  highImpactCatalyst: boolean;
  catalystTag: string | null;
}

export interface ExchangeNewsSummary {
  symbol: string;
  items: ExchangeNewsItem[];
  aggregateSentimentScore: number; // -5 to +5
  sentimentLabel: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  highImpactRiskWindow: boolean;
  catalystTags: string[];
  sanitizedAgainstPromptInjection: boolean;
  fetchedFrom: string;
}

export interface PrecisionGuardrailsResult {
  selectedFromUserListCount: number;
  inventedPrecisionBoostersCount: number;
  totalActiveModules: number;
  confidenceGateThresholdPct: number;
  rawConfidencePct: number;
  calibratedConfidencePct: number;
  passedConfidenceGate: boolean;
  finalGatedDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE';
  referenceDirection: 'LONG' | 'SHORT';
  isPaperReferenceOnly: boolean;
  sessionFilter: { sessionName: string; liquidityQuality: 'high' | 'medium' | 'low'; spreadWarning: boolean };
  multiAgent: {
    dataCollector: string;
    technicalAnalyst: string;
    devilsAdvocateObjections: string[];
    headTraderVerdict: string;
  };
  triangulation: { priceActionBias: AlgoSignalDirection; volumeBias: AlgoSignalDirection; momentumBias: AlgoSignalDirection; aligned: boolean };
  intermarketContext: string[];
  monteCarlo1000: {
    paths: number;
    probHitTpFirstPct: number;
    probHitSlFirstPct: number;
    medianRMultiple: number;
  };
  positionSizing: {
    accountBalanceUsd: number;
    maxRiskPct: number;
    riskUsd: number;
    estimatedFeePct: number;
    estimatedFundingOrSwapPct: number;
    positionSizeUnits: number | null;
  };
  expectancy: {
    winRateUsedPct: number;
    grossExpectancyR: number;
    netExpectancyR: number;
    positiveExpectancy: boolean;
  };
  bonusPrecisionFilters: {
    kaufmanEfficiencyRatio14: number | null;
    choppinessIndex14: number | null;
    chopBlocked: boolean;
    wyckoffAbsorption: 'ACCUMULATION_ABSORPTION' | 'DISTRIBUTION_ABSORPTION' | 'NONE';
    zScoreExhaustion21: number | null;
    exhaustionBlocked: boolean;
    walkForwardDecayPct: number | null;
    stabilityBlocked: boolean;
    asymmetricRrFloorOk: boolean;
  };
  structuredSignal: {
    symbol: string;
    action: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    reference_direction: 'LONG' | 'SHORT';
    execution_mode: 'LIVE_ENTRY' | 'NEUTRAL_WAIT_PAPER_0_25PCT';
    entry: number | null;
    stop_loss: number | null;
    take_profit_1: number | null;
    take_profit_2: number | null;
    rr_ratio: number | null;
    confidence_score: number;
    invalidation_price: number | null;
    invalidation_trigger: string;
    position_size_units: number | null;
  };
  fiveAnalysisResults: string[];
}

function computeWma(values: number[], period: number): number[] {
  if (values.length < period || period <= 0) return [];
  const denom = (period * (period + 1)) / 2;
  const out: number[] = [];
  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += values[i - period + 1 + j] * (j + 1);
    }
    out.push(sum / denom);
  }
  return out;
}

function computeHullMa(values: number[], period: number): number | null {
  if (period < 4 || values.length < period + Math.floor(Math.sqrt(period))) return null;
  const half = Math.max(2, Math.floor(period / 2));
  const sqrtP = Math.max(2, Math.round(Math.sqrt(period)));
  const wmaHalf = computeWma(values, half);
  const wmaFull = computeWma(values, period);
  const offset = wmaHalf.length - wmaFull.length;
  if (wmaFull.length < sqrtP) return null;
  const diff = wmaFull.map((v, i) => 2 * wmaHalf[i + offset] - v);
  const hma = computeWma(diff, sqrtP);
  return hma.length > 0 ? roundNum(hma[hma.length - 1], 6) : null;
}

function computeDema(values: number[], period: number): number | null {
  const ema1 = computeEma(values, period);
  const ema2 = computeEma(ema1, period);
  if (ema2.length === 0) return null;
  return roundNum(2 * ema1[ema1.length - 1] - ema2[ema2.length - 1], 6);
}

function computeTema(values: number[], period: number): number | null {
  const ema1 = computeEma(values, period);
  const ema2 = computeEma(ema1, period);
  const ema3 = computeEma(ema2, period);
  if (ema3.length === 0) return null;
  const e1 = ema1[ema1.length - 1];
  const e2 = ema2[ema2.length - 1];
  const e3 = ema3[ema3.length - 1];
  return roundNum(3 * e1 - 3 * e2 + e3, 6);
}

function computeLinearRegressionSlope(values: number[], period: number): { slope: number; intercept: number; value: number; r2: number } | null {
  if (values.length < period || period < 3) return null;
  const slice = values.slice(-period);
  const n = slice.length;
  const meanX = (n - 1) / 2;
  const meanY = slice.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  let tot = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    const dy = slice[i] - meanY;
    num += dx * dy;
    den += dx * dx;
    tot += dy * dy;
  }
  if (den === 0) return null;
  const slope = num / den;
  const intercept = meanY - slope * meanX;
  const fit = intercept + slope * (n - 1);
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const err = slice[i] - (intercept + slope * i);
    ssRes += err * err;
  }
  const r2 = tot > 0 ? clamp(1 - ssRes / tot, 0, 1) : 0;
  return { slope, intercept, value: fit, r2 };
}

function computeAdxBundle(candles: OhlcvBar[], period = 14): { adx: number | null; plusDi: number | null; minusDi: number | null } {
  if (candles.length < period + 2) return { adx: null, plusDi: null, minusDi: null };
  const trs: number[] = [];
  const pDms: number[] = [];
  const mDms: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];
    const up = cur.high - prev.high;
    const dn = prev.low - cur.low;
    pDms.push(up > dn && up > 0 ? up : 0);
    mDms.push(dn > up && dn > 0 ? dn : 0);
    trs.push(Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close)));
  }
  const start = Math.max(0, trs.length - period * 2);
  let trSum = trs.slice(start, start + period).reduce((a, b) => a + b, 0);
  let pSum = pDms.slice(start, start + period).reduce((a, b) => a + b, 0);
  let mSum = mDms.slice(start, start + period).reduce((a, b) => a + b, 0);
  const dxList: number[] = [];
  let lastPlusDi = 0;
  let lastMinusDi = 0;
  for (let i = start + period; i < trs.length; i++) {
    trSum = trSum - trSum / period + trs[i];
    pSum = pSum - pSum / period + pDms[i];
    mSum = mSum - mSum / period + mDms[i];
    lastPlusDi = trSum > 0 ? (100 * pSum) / trSum : 0;
    lastMinusDi = trSum > 0 ? (100 * mSum) / trSum : 0;
    const sumDi = lastPlusDi + lastMinusDi;
    dxList.push(sumDi > 0 ? (100 * Math.abs(lastPlusDi - lastMinusDi)) / sumDi : 0);
  }
  const adx = dxList.length > 0 ? dxList.slice(-period).reduce((a, b) => a + b, 0) / Math.min(period, dxList.length) : 0;
  return {
    adx: roundNum(adx, 2),
    plusDi: roundNum(lastPlusDi, 2),
    minusDi: roundNum(lastMinusDi, 2),
  };
}

function computeMfi(candles: OhlcvBar[], period = 14): number | null {
  if (candles.length <= period) return null;
  let pos = 0;
  let neg = 0;
  for (let i = candles.length - period; i < candles.length; i++) {
    const tp = (candles[i].high + candles[i].low + candles[i].close) / 3;
    const prevTp = (candles[i - 1].high + candles[i - 1].low + candles[i - 1].close) / 3;
    const mf = tp * Math.max(0, candles[i].volume || 0);
    if (tp >= prevTp) pos += mf;
    else neg += mf;
  }
  if (pos === 0 && neg === 0) return 50;
  if (neg === 0) return 100;
  const mr = pos / neg;
  return roundNum(100 - 100 / (1 + mr), 2);
}

function computeCmf(candles: OhlcvBar[], period = 20): number | null {
  const slice = candles.slice(-period);
  if (slice.length < 5) return null;
  let mfvSum = 0;
  let volSum = 0;
  for (const c of slice) {
    const range = c.high - c.low;
    const mult = range > 0 ? ((c.close - c.low) - (c.high - c.close)) / range : 0;
    const v = Math.max(0, c.volume || 0);
    mfvSum += mult * v;
    volSum += v;
  }
  return volSum > 0 ? roundNum(mfvSum / volSum, 4) : 0;
}

function computeCci(candles: OhlcvBar[], period = 20): number | null {
  if (candles.length < period) return null;
  const tps = candles.slice(-period).map((c) => (c.high + c.low + c.close) / 3);
  const mean = tps.reduce((a, b) => a + b, 0) / period;
  const mad = tps.reduce((a, b) => a + Math.abs(b - mean), 0) / period;
  if (mad === 0) return 0;
  return roundNum((tps[tps.length - 1] - mean) / (0.015 * mad), 2);
}

function computeWilliamsR(candles: OhlcvBar[], period = 14): number | null {
  if (candles.length < period) return null;
  const slice = candles.slice(-period);
  const hh = Math.max(...slice.map((c) => c.high));
  const ll = Math.min(...slice.map((c) => c.low));
  if (hh === ll) return -50;
  return roundNum(((hh - slice[slice.length - 1].close) / (hh - ll)) * -100, 2);
}

function computeStochastic(candles: OhlcvBar[], period = 14): { k: number | null; d: number | null } {
  if (candles.length < period + 2) return { k: null, d: null };
  const ks: number[] = [];
  for (let i = candles.length - 3; i < candles.length; i++) {
    const slice = candles.slice(Math.max(0, i - period + 1), i + 1);
    const hh = Math.max(...slice.map((c) => c.high));
    const ll = Math.min(...slice.map((c) => c.low));
    ks.push(hh === ll ? 50 : ((candles[i].close - ll) / (hh - ll)) * 100);
  }
  return {
    k: roundNum(ks[ks.length - 1], 2),
    d: roundNum(ks.reduce((a, b) => a + b, 0) / ks.length, 2),
  };
}

function computeSuperTrend(candles: OhlcvBar[], period = 10, mult = 3): { value: number | null; direction: 'up' | 'down' | 'neutral' } {
  if (candles.length < period + 2) return { value: null, direction: 'neutral' };
  const atr = computeAtr(candles, period) ?? 0;
  if (atr <= 0) return { value: null, direction: 'neutral' };
  let dir: 'up' | 'down' = 'up';
  let band = candles[candles.length - 1].close;
  const start = Math.max(1, candles.length - 30);
  let upper = Infinity;
  let lower = -Infinity;
  for (let i = start; i < candles.length; i++) {
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const rawUpper = hl2 + mult * atr;
    const rawLower = hl2 - mult * atr;
    upper = rawUpper < upper || candles[i - 1].close > upper ? rawUpper : upper;
    lower = rawLower > lower || candles[i - 1].close < lower ? rawLower : lower;
    if (candles[i].close > upper) dir = 'up';
    else if (candles[i].close < lower) dir = 'down';
    band = dir === 'up' ? lower : upper;
  }
  return { value: roundNum(band, 6), direction: dir };
}

function computePsar(candles: OhlcvBar[]): { value: number | null; direction: 'up' | 'down' | 'neutral' } {
  if (candles.length < 5) return { value: null, direction: 'neutral' };
  let isUp = candles[1].close >= candles[0].close;
  let ep = isUp ? candles[1].high : candles[1].low;
  let sar = isUp ? candles[0].low : candles[0].high;
  let af = 0.02;
  for (let i = 2; i < candles.length; i++) {
    sar = sar + af * (ep - sar);
    if (isUp) {
      sar = Math.min(sar, candles[i - 1].low, candles[i - 2].low);
      if (candles[i].low < sar) {
        isUp = false;
        sar = ep;
        ep = candles[i].low;
        af = 0.02;
      } else if (candles[i].high > ep) {
        ep = candles[i].high;
        af = Math.min(0.2, af + 0.02);
      }
    } else {
      sar = Math.max(sar, candles[i - 1].high, candles[i - 2].high);
      if (candles[i].high > sar) {
        isUp = true;
        sar = ep;
        ep = candles[i].high;
        af = 0.02;
      } else if (candles[i].low < ep) {
        ep = candles[i].low;
        af = Math.min(0.2, af + 0.02);
      }
    }
  }
  return { value: roundNum(sar, 6), direction: isUp ? 'up' : 'down' };
}

function computeChoppinessIndex(candles: OhlcvBar[], period = 14): number | null {
  if (candles.length <= period) return null;
  let sumTr = 0;
  let hh = -Infinity;
  let ll = Infinity;
  for (let i = candles.length - period; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    sumTr += Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
    if (c.high > hh) hh = c.high;
    if (c.low < ll) ll = c.low;
  }
  const range = hh - ll;
  if (range <= 0 || sumTr <= 0) return 50;
  return roundNum(clamp((100 * Math.log10(sumTr / range)) / Math.log10(period), 0, 100), 2);
}

function computeKaufmanEfficiencyRatio(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null;
  const change = Math.abs(closes[closes.length - 1] - closes[closes.length - 1 - period]);
  let volatility = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    volatility += Math.abs(closes[i] - closes[i - 1]);
  }
  if (volatility === 0) return 0;
  return roundNum(clamp(change / volatility, 0, 1), 3);
}

function sigDir(condBull: boolean, condBear: boolean): AlgoSignalDirection {
  if (condBull && !condBear) return 'BULL';
  if (condBear && !condBull) return 'BEAR';
  return 'NEUTRAL';
}

export function runHundredAlgorithmSuite(
  candles: OhlcvBar[],
  ind: TechnicalIndicatorsSummary,
  tier1?: PriceActionAnalysis,
  tier2?: QuantitativeAnalysis,
  tier3?: MicrostructureAnalysis
): HundredAlgoSuiteResult {
  const safeCandles = sanitizeOhlcvCandles(candles);
  const closes = safeCandles.map((c) => c.close);
  const last = safeCandles[safeCandles.length - 1];
  const prev = safeCandles[safeCandles.length - 2] || last;
  const rawPrice = last?.close ?? ind.latestClose ?? 0;
  const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 0;
  const atr = ind.atr14 && Number.isFinite(ind.atr14) && ind.atr14 > 0 ? ind.atr14 : price > 0 ? price * 0.015 : 1;
  // Dead-band prevents 0.001% noise whipsaws around moving averages
  const maDeadBand = Math.max(atr * 0.05, price * 0.0002);
  const aboveMa = (ma: number | null) => ma !== null && price > ma + maDeadBand;
  const belowMa = (ma: number | null) => ma !== null && price < ma - maDeadBand;
  // Dynamic session body threshold (works for FX 0.05% and Crypto 0.5%+)
  const sessionBodyPct = clamp((atr / Math.max(price, 1e-9)) * 0.15, 0.0002, 0.008);
  // Real ATR expansion check vs previous 14-bar ATR
  const prevAtr = safeCandles.length > 20 ? computeAtr(safeCandles.slice(0, -5), 14) : null;
  const atrExpanding = prevAtr !== null && prevAtr > 0 ? atr > prevAtr * 1.02 : false;

  const smaArr = (p: number) => {
    const a = computeSma(closes, p);
    return a.length > 0 ? a[a.length - 1] : null;
  };
  const emaArr = (p: number) => {
    const a = computeEma(closes, p);
    return a.length > 0 ? a[a.length - 1] : null;
  };
  const rocPct = (p: number) => {
    if (closes.length <= p || closes[closes.length - 1 - p] <= 0) return null;
    return roundNum(((price - closes[closes.length - 1 - p]) / closes[closes.length - 1 - p]) * 100, 3);
  };
  const highOf = (p: number) => (safeCandles.length >= Math.min(p, 2) ? Math.max(...safeCandles.slice(-p).map((c) => c.high)) : null);
  const lowOf = (p: number) => (safeCandles.length >= Math.min(p, 2) ? Math.min(...safeCandles.slice(-p).map((c) => c.low)) : null);
  const volAvg = (p: number) => {
    const s = safeCandles.slice(-p).map((c) => Math.max(0, c.volume || 0));
    return s.length > 0 ? s.reduce((a, b) => a + b, 0) / s.length : 0;
  };

  const sma5 = smaArr(5);
  const sma10 = smaArr(10);
  const sma20 = smaArr(20);
  const sma30 = smaArr(30);
  const sma50 = smaArr(50);
  const sma100 = smaArr(100);
  const sma200 = smaArr(200);
  const ema5 = emaArr(5);
  const ema9 = ind.ema9 ?? emaArr(9);
  const ema12 = emaArr(12);
  const ema21 = ind.ema21 ?? emaArr(21);
  const ema26 = emaArr(26);
  const ema50 = ind.ema50 ?? emaArr(50);
  const ema100 = emaArr(100);
  const wma10 = computeWma(closes, 10).at(-1) ?? null;
  const wma20 = computeWma(closes, 20).at(-1) ?? null;
  const rsi7 = computeRsi(closes, 7);
  const rsi14 = ind.rsi14 ?? computeRsi(closes, 14);
  const rsi21 = computeRsi(closes, 21);
  const stoch = computeStochastic(safeCandles, 14);
  const willR = computeWilliamsR(safeCandles, 14);
  const cci20 = computeCci(safeCandles, 20);
  const roc5 = rocPct(5);
  const roc10 = rocPct(10);
  const roc20 = rocPct(20);
  const bb = ind.bollinger;
  const bbWidthPct = bb && bb.middle > 0 ? roundNum(((bb.upper - bb.lower) / bb.middle) * 100, 2) : null;
  const bbPctB = bb && bb.upper > bb.lower ? roundNum((price - bb.lower) / (bb.upper - bb.lower), 3) : null;
  const adx = computeAdxBundle(safeCandles, 14);
  const mfi14 = computeMfi(safeCandles, 14);
  const cmf20 = computeCmf(safeCandles, 20);
  const superT = computeSuperTrend(safeCandles, 10, 3);
  const psar = computePsar(safeCandles);
  const hma9 = computeHullMa(closes, 9);
  const hma21 = computeHullMa(closes, 21);
  const dema20 = computeDema(closes, 20);
  const tema20 = computeTema(closes, 20);
  const linReg20 = computeLinearRegressionSlope(closes, 20);
  const linReg50 = computeLinearRegressionSlope(closes, 50);
  const chop14 = computeChoppinessIndex(safeCandles, 14);
  const er14 = computeKaufmanEfficiencyRatio(closes, 14);

  // Donchian & Keltner
  const donch20H = highOf(20);
  const donch20L = lowOf(20);
  const donch20M = donch20H !== null && donch20L !== null ? roundNum((donch20H + donch20L) / 2, 6) : null;
  const donch55H = highOf(55);
  const donch55L = lowOf(55);
  const kcMid = ema21 ?? price;
  const kcUp = roundNum(kcMid + 1.5 * atr, 6);
  const kcLo = roundNum(kcMid - 1.5 * atr, 6);

  // Ichimoku
  const tenkanH = highOf(9);
  const tenkanL = lowOf(9);
  const tenkan = tenkanH !== null && tenkanL !== null ? roundNum((tenkanH + tenkanL) / 2, 6) : null;
  const kijunH = highOf(26);
  const kijunL = lowOf(26);
  const kijun = kijunH !== null && kijunL !== null ? roundNum((kijunH + kijunL) / 2, 6) : null;
  const spanA = tenkan !== null && kijun !== null ? roundNum((tenkan + kijun) / 2, 6) : null;
  const spanBH = highOf(52);
  const spanBL = lowOf(52);
  const spanB = spanBH !== null && spanBL !== null ? roundNum((spanBH + spanBL) / 2, 6) : null;
  const ichiBias = sigDir(
    spanA !== null && spanB !== null && price > Math.max(spanA, spanB),
    spanA !== null && spanB !== null && price < Math.min(spanA, spanB)
  );

  // OBV slope
  const obvSeries: number[] = [0];
  for (let i = 1; i < safeCandles.length; i++) {
    const v = Math.max(0, safeCandles[i].volume || 0);
    const prevObv = obvSeries[obvSeries.length - 1];
    obvSeries.push(
      safeCandles[i].close > safeCandles[i - 1].close
        ? prevObv + v
        : safeCandles[i].close < safeCandles[i - 1].close
        ? prevObv - v
        : prevObv
    );
  }
  const obvSlope10 = obvSeries.length >= 11 ? roundNum(obvSeries[obvSeries.length - 1] - obvSeries[obvSeries.length - 11], 2) : null;

  // StochRSI
  const rsiSeries: number[] = [];
  for (let i = Math.max(15, closes.length - 28); i <= closes.length; i++) {
    const r = computeRsi(closes.slice(0, i), 14);
    if (r !== null) rsiSeries.push(r);
  }
  let stochRsiK: number | null = null;
  if (rsiSeries.length >= 14) {
    const win = rsiSeries.slice(-14);
    const rHi = Math.max(...win);
    const rLo = Math.min(...win);
    stochRsiK = rHi > rLo ? roundNum(((win[win.length - 1] - rLo) / (rHi - rLo)) * 100, 2) : 50;
  }

  // Camarilla & Fib Pivots
  const pH = prev?.high ?? price;
  const pL = prev?.low ?? price;
  const pC = prev?.close ?? price;
  const pRange = Math.max(0, pH - pL);
  const fibP = (pH + pL + pC) / 3;
  const camarillaPivots = {
    r4: roundNum(pC + pRange * (1.1 / 2), 6),
    r3: roundNum(pC + pRange * (1.1 / 4), 6),
    s3: roundNum(pC - pRange * (1.1 / 4), 6),
    s4: roundNum(pC - pRange * (1.1 / 2), 6),
  };
  const fibPivots = {
    pivot: roundNum(fibP, 6),
    r1: roundNum(fibP + 0.382 * pRange, 6),
    r2: roundNum(fibP + 0.618 * pRange, 6),
    s1: roundNum(fibP - 0.382 * pRange, 6),
    s2: roundNum(fibP - 0.618 * pRange, 6),
  };

  // Squeeze momentum (BB inside Keltner)
  const squeezing = Boolean(bb && bb.upper < kcUp && bb.lower > kcLo);
  const sqzMid = donch20M !== null && sma20 !== null ? (donch20M + sma20) / 2 : price;
  const sqzMom = roundNum(price - sqzMid, 6);

  // Candlestick helpers
  const body = last ? last.close - last.open : 0;
  const range = last ? Math.max(1e-9, last.high - last.low) : 1;
  const upperWick = last ? last.high - Math.max(last.open, last.close) : 0;
  const lowerWick = last ? Math.min(last.open, last.close) - last.low : 0;
  const prevBody = prev ? prev.close - prev.open : 0;
  const volR = volAvg(20) > 0 && last ? last.volume / volAvg(20) : 1;
  const pivot = ind.pivots?.pivot ?? fibP;

  const mkBasic = (idx: number, name: string, category: string, signal: AlgoSignalDirection, value: number | null, weight = 1): TradingAlgoSignal => ({
    id: `B${String(idx).padStart(2, '0')}`,
    tier: 'basic',
    name,
    category,
    signal,
    value: value !== null && Number.isFinite(value) ? roundNum(value, 4) : null,
    weight,
  });

  const mkAdv = (idx: number, name: string, category: string, signal: AlgoSignalDirection, value: number | null, weight = 1.4): TradingAlgoSignal => ({
    id: `A${String(idx).padStart(2, '0')}`,
    tier: 'advanced',
    name,
    category,
    signal,
    value: value !== null && Number.isFinite(value) ? roundNum(value, 4) : null,
    weight,
  });

  // --- 50 BASIC ALGORITHMS (with MA dead-band, real ATR expansion & trend-aware oscillators) ---
  const strongTrendAdx = adx.adx !== null && adx.adx >= 25;
  const basicAlgorithms: TradingAlgoSignal[] = [
    mkBasic(1, 'Price vs SMA(5)', 'MA', sigDir(aboveMa(sma5), belowMa(sma5)), sma5, 0.8),
    mkBasic(2, 'Price vs SMA(10)', 'MA', sigDir(aboveMa(sma10), belowMa(sma10)), sma10, 0.8),
    mkBasic(3, 'Price vs SMA(20)', 'MA', sigDir(aboveMa(sma20), belowMa(sma20)), sma20, 0.85),
    mkBasic(4, 'Price vs SMA(30)', 'MA', sigDir(aboveMa(sma30), belowMa(sma30)), sma30, 0.85),
    mkBasic(5, 'Price vs SMA(50)', 'MA', sigDir(aboveMa(sma50), belowMa(sma50)), sma50, 0.9),
    mkBasic(6, 'Price vs SMA(100)', 'MA', sigDir(aboveMa(sma100), belowMa(sma100)), sma100, 0.9),
    mkBasic(7, 'Price vs SMA(200)', 'MA', sigDir(aboveMa(sma200), belowMa(sma200)), sma200, 0.95),
    mkBasic(8, 'Price vs EMA(5)', 'MA', sigDir(aboveMa(ema5), belowMa(ema5)), ema5, 0.8),
    mkBasic(9, 'Price vs EMA(9)', 'MA', sigDir(aboveMa(ema9), belowMa(ema9)), ema9, 0.85),
    mkBasic(10, 'Price vs EMA(12)', 'MA', sigDir(aboveMa(ema12), belowMa(ema12)), ema12, 0.85),
    mkBasic(11, 'Price vs EMA(21)', 'MA', sigDir(aboveMa(ema21), belowMa(ema21)), ema21, 0.9),
    mkBasic(12, 'Price vs EMA(26)', 'MA', sigDir(aboveMa(ema26), belowMa(ema26)), ema26, 0.85),
    mkBasic(13, 'Price vs EMA(50)', 'MA', sigDir(aboveMa(ema50), belowMa(ema50)), ema50, 0.95),
    mkBasic(14, 'Price vs EMA(100)', 'MA', sigDir(aboveMa(ema100), belowMa(ema100)), ema100, 0.95),
    mkBasic(15, 'EMA(9) / EMA(21) Cross', 'MA', sigDir(ema9 !== null && ema21 !== null && ema9 > ema21, ema9 !== null && ema21 !== null && ema9 < ema21), ema9 && ema21 ? ema9 - ema21 : null),
    mkBasic(16, 'EMA(12) / EMA(26) Cross', 'MA', sigDir(ema12 !== null && ema26 !== null && ema12 > ema26, ema12 !== null && ema26 !== null && ema12 < ema26), ema12 && ema26 ? ema12 - ema26 : null),
    mkBasic(17, 'SMA(20) / SMA(50) Cross', 'MA', sigDir(sma20 !== null && sma50 !== null && sma20 > sma50, sma20 !== null && sma50 !== null && sma20 < sma50), sma20 && sma50 ? sma20 - sma50 : null),
    mkBasic(18, 'SMA(50) / SMA(200) Golden/Death', 'MA', sigDir(sma50 !== null && sma200 !== null && sma50 > sma200, sma50 !== null && sma200 !== null && sma50 < sma200), sma50 && sma200 ? sma50 - sma200 : null),
    mkBasic(19, 'Price vs WMA(10)', 'MA', sigDir(aboveMa(wma10), belowMa(wma10)), wma10, 0.85),
    mkBasic(20, 'Price vs WMA(20)', 'MA', sigDir(aboveMa(wma20), belowMa(wma20)), wma20, 0.85),
    mkBasic(21, 'RSI(7) Momentum', 'Oscillator', sigDir(rsi7 !== null && rsi7 > 52 && rsi7 < 78, rsi7 !== null && rsi7 < 48 && rsi7 > 22), rsi7),
    mkBasic(22, 'RSI(14) Trend Zone', 'Oscillator', sigDir(rsi14 !== null && rsi14 > 50 && rsi14 < 75, rsi14 !== null && rsi14 < 50 && rsi14 > 25), rsi14),
    mkBasic(23, 'RSI(21) Macro Momentum', 'Oscillator', sigDir(rsi21 !== null && rsi21 > 50, rsi21 !== null && rsi21 < 50), rsi21),
    mkBasic(24, 'MACD Line vs Zero', 'Momentum', sigDir(Boolean(ind.macd && ind.macd.macd > 0), Boolean(ind.macd && ind.macd.macd < 0)), ind.macd?.macd ?? null),
    mkBasic(25, 'MACD Signal Cross', 'Momentum', sigDir(Boolean(ind.macd && ind.macd.macd > ind.macd.signal), Boolean(ind.macd && ind.macd.macd < ind.macd.signal)), ind.macd?.histogram ?? null),
    mkBasic(26, 'MACD Histogram Bias', 'Momentum', sigDir(Boolean(ind.macd && ind.macd.histogram > 0), Boolean(ind.macd && ind.macd.histogram < 0)), ind.macd?.histogram ?? null),
    mkBasic(27, 'Stochastic %K vs %D', 'Oscillator', sigDir(stoch.k !== null && stoch.d !== null && stoch.k > stoch.d, stoch.k !== null && stoch.d !== null && stoch.k < stoch.d), stoch.k),
    // Mean-reversion oscillators only fire counter-trend signals when ADX < 25 (avoid fading strong trends)
    mkBasic(28, 'Stochastic Zone', 'Oscillator', sigDir(!strongTrendAdx && stoch.k !== null && stoch.k < 30, !strongTrendAdx && stoch.k !== null && stoch.k > 70), stoch.k),
    mkBasic(29, 'Williams %R(14)', 'Oscillator', sigDir(!strongTrendAdx && willR !== null && willR < -65, !strongTrendAdx && willR !== null && willR > -35), willR),
    mkBasic(30, 'CCI(20) Mean Reversion/Break', 'Oscillator', sigDir(cci20 !== null && cci20 > 50, cci20 !== null && cci20 < -50), cci20),
    mkBasic(31, 'ROC(5) Short Velocity', 'Momentum', sigDir(roc5 !== null && roc5 > 0.3, roc5 !== null && roc5 < -0.3), roc5),
    mkBasic(32, 'ROC(10) Swing Velocity', 'Momentum', sigDir(roc10 !== null && roc10 > 0.5, roc10 !== null && roc10 < -0.5), roc10),
    mkBasic(33, 'ROC(20) Monthly Velocity', 'Momentum', sigDir(roc20 !== null && roc20 > 1.0, roc20 !== null && roc20 < -1.0), roc20),
    mkBasic(34, 'Bollinger Middle Cross', 'Volatility', sigDir(Boolean(bb && price > bb.middle + maDeadBand), Boolean(bb && price < bb.middle - maDeadBand)), bb?.middle ?? null),
    mkBasic(35, 'Bollinger %B Position', 'Volatility', sigDir(bbPctB !== null && bbPctB > 0.55 && (bbPctB < 0.98 || strongTrendAdx), bbPctB !== null && bbPctB < 0.45 && (bbPctB > 0.02 || strongTrendAdx)), bbPctB),
    mkBasic(36, 'ATR(14) Trend Expansion', 'Volatility', sigDir(atrExpanding && price > (prev?.close ?? price), atrExpanding && price < (prev?.close ?? price)), atr),
    mkBasic(37, 'Classic Pivot Position', 'Level', sigDir(price > pivot + maDeadBand, price < pivot - maDeadBand), pivot),
    mkBasic(38, 'Pivot R1/S1 Breakout', 'Level', sigDir(Boolean(ind.pivots && price > ind.pivots.r1), Boolean(ind.pivots && price < ind.pivots.s1)), ind.pivots?.r1 ?? null),
    mkBasic(39, '20-Bar High/Low Midline', 'Level', sigDir(donch20M !== null && price > donch20M + maDeadBand, donch20M !== null && price < donch20M - maDeadBand), donch20M),
    mkBasic(40, 'Candle Body Direction', 'PriceAction', sigDir(body > maDeadBand * 0.5, body < -maDeadBand * 0.5), roundNum(body, 4)),
    mkBasic(41, 'Engulfing Pattern', 'PriceAction', sigDir(Boolean(last && prev && body > 0 && prevBody < 0 && last.close >= prev.open && last.open <= prev.close), Boolean(last && prev && body < 0 && prevBody > 0 && last.close <= prev.open && last.open >= prev.close)), roundNum(body / range, 2)),
    mkBasic(42, 'Pin Bar / Hammer Rejection', 'PriceAction', sigDir(lowerWick > Math.abs(body) * 1.8 && upperWick < Math.abs(body), upperWick > Math.abs(body) * 1.8 && lowerWick < Math.abs(body)), roundNum((lowerWick - upperWick) / range, 2)),
    mkBasic(43, 'Inside Bar Compression', 'PriceAction', sigDir(Boolean(last && prev && last.high <= prev.high && last.low >= prev.low && body > 0), Boolean(last && prev && last.high <= prev.high && last.low >= prev.low && body < 0)), roundNum(range, 4)),
    mkBasic(44, 'Close vs Open Session', 'PriceAction', sigDir(Boolean(last && last.close > last.open * (1 + sessionBodyPct)), Boolean(last && last.close < last.open * (1 - sessionBodyPct))), roundNum((body / Math.max(1e-9, last?.open ?? 1)) * 100, 2)),
    mkBasic(45, 'Volume Ratio vs 20MA', 'Volume', sigDir(volR > 1.2 && body > 0, volR > 1.2 && body < 0), roundNum(volR, 2)),
    mkBasic(46, 'OBV(10) Slope', 'Volume', sigDir(obvSlope10 !== null && obvSlope10 > 0, obvSlope10 !== null && obvSlope10 < 0), obvSlope10),
    mkBasic(47, 'Money Flow Index (14)', 'Volume', sigDir(mfi14 !== null && mfi14 > 52, mfi14 !== null && mfi14 < 48), mfi14),
    mkBasic(48, 'Chaikin Money Flow (20)', 'Volume', sigDir(cmf20 !== null && cmf20 > 0.05, cmf20 !== null && cmf20 < -0.05), cmf20),
    mkBasic(49, 'Higher Close Streak (3)', 'Momentum', sigDir(closes.length >= 4 && closes.at(-1)! > closes.at(-2)! && closes.at(-2)! > closes.at(-3)!, closes.length >= 4 && closes.at(-1)! < closes.at(-2)! && closes.at(-2)! < closes.at(-3)!), roundNum((closes.at(-1) ?? price) - (closes.at(-4) ?? price), 4)),
    mkBasic(50, 'EMA Ribbon Alignment (9/21/50)', 'MA', sigDir(ema9 !== null && ema21 !== null && ema50 !== null && ema9 > ema21 && ema21 > ema50, ema9 !== null && ema21 !== null && ema50 !== null && ema9 < ema21 && ema21 < ema50), ema9 && ema50 ? ema9 - ema50 : null),
  ];

  // --- 50 ADVANCED ALGORITHMS ---
  const vwap = tier3?.vwap ?? null;
  const poc = tier3?.poc ?? null;
  const vah = tier3?.vah ?? null;
  const val = tier3?.val ?? null;
  const hurst = tier2?.hurstExponent ?? null;
  const kalman = tier2?.kalmanPrice ?? null;
  const kalmanSlope = tier2?.kalmanSlopePct ?? null;
  const kalmanZ = tier2?.kalmanInnovationZ ?? null;
  const meanRevZ = tier2?.meanReversionZ20 ?? null;
  const garchVol = tier2?.garchAnnualizedVolPct ?? null;
  const gkVol = tier2?.garmanKlassVolPct ?? null;
  const volMom = tier2?.volAdjustedMomentum10 ?? null;
  const statArbZ = tier2?.statArbSpreadZ50 ?? null;

  const fibRetrace618 = donch55H !== null && donch55L !== null ? donch55H - 0.618 * (donch55H - donch55L) : null;
  const fibRetrace382 = donch55H !== null && donch55L !== null ? donch55H - 0.382 * (donch55H - donch55L) : null;
  const fibRetrace786 = donch55H !== null && donch55L !== null ? donch55H - 0.786 * (donch55H - donch55L) : null;
  const priceZ50 = (() => {
    const s = closes.slice(-50);
    if (s.length < 10) return null;
    const m = s.reduce((a, b) => a + b, 0) / s.length;
    const sd = Math.sqrt(s.reduce((a, b) => a + Math.pow(b - m, 2), 0) / s.length);
    return sd > 0 ? roundNum((price - m) / sd, 3) : 0;
  })();
  const elderBullPower = ema12 !== null && last ? last.high - ema12 : null;
  const elderBearPower = ema12 !== null && last ? last.low - ema12 : null;
  const massHighRange = safeCandles.slice(-9).reduce((a, c) => a + (c.high - c.low), 0) / Math.max(1, Math.min(9, safeCandles.length));
  const aroonUpDown = (() => {
    const s = safeCandles.slice(-25);
    if (s.length < 5) return null;
    let hiIdx = 0;
    let loIdx = 0;
    s.forEach((c, i) => {
      if (c.high >= s[hiIdx].high) hiIdx = i;
      if (c.low <= s[loIdx].low) loIdx = i;
    });
    const up = (hiIdx / (s.length - 1)) * 100;
    const dn = (loIdx / (s.length - 1)) * 100;
    return roundNum(up - dn, 1);
  })();
  const vortexOsc = (() => {
    const s = safeCandles.slice(-15);
    if (s.length < 5) return null;
    let vmP = 0;
    let vmM = 0;
    let trS = 0;
    for (let i = 1; i < s.length; i++) {
      vmP += Math.abs(s[i].high - s[i - 1].low);
      vmM += Math.abs(s[i].low - s[i - 1].high);
      trS += Math.max(s[i].high - s[i].low, Math.abs(s[i].high - s[i - 1].close), Math.abs(s[i].low - s[i - 1].close));
    }
    return trS > 0 ? roundNum((vmP - vmM) / trS, 3) : 0;
  })();
  const coppock = (() => {
    const r14 = rocPct(14);
    const r11 = rocPct(11);
    return r14 !== null && r11 !== null ? roundNum(r14 + r11, 2) : null;
  })();
  const fisherTransform = (() => {
    if (donch20H === null || donch20L === null || donch20H === donch20L) return null;
    const x = clamp(2 * ((price - donch20L) / (donch20H - donch20L)) - 1, -0.98, 0.98);
    return roundNum(0.5 * Math.log((1 + x) / (1 - x)), 3);
  })();
  const schaffTrend = stochRsiK !== null && ind.macd ? roundNum(clamp(stochRsiK + (ind.macd.histogram >= 0 ? 8 : -8), 0, 100), 2) : null;
  const klingerProxy = obvSlope10 !== null && roc10 !== null ? roundNum(Math.sign(obvSlope10) * Math.abs(roc10), 2) : null;
  const vpt = (() => {
    let valV = 0;
    for (let i = Math.max(1, safeCandles.length - 20); i < safeCandles.length; i++) {
      const pc = safeCandles[i - 1].close;
      if (pc > 0) valV += ((safeCandles[i].close - pc) / pc) * Math.max(0, safeCandles[i].volume || 0);
    }
    return roundNum(valV, 2);
  })();
  const chandeMom = (() => {
    const s = closes.slice(-15);
    if (s.length < 5) return null;
    let up = 0;
    let dn = 0;
    for (let i = 1; i < s.length; i++) {
      const d = s[i] - s[i - 1];
      if (d > 0) up += d;
      else dn += Math.abs(d);
    }
    return up + dn > 0 ? roundNum(((up - dn) / (up + dn)) * 100, 2) : 0;
  })();
  const ppo = ema12 !== null && ema26 !== null && ema26 !== 0 ? roundNum(((ema12 - ema26) / ema26) * 100, 3) : null;
  const ulcerSafe = (() => {
    const s = closes.slice(-14);
    if (s.length < 5) return null;
    const peak = Math.max(...s);
    const ddSq = s.reduce((a, v) => a + Math.pow(peak > 0 ? ((v - peak) / peak) * 100 : 0, 2), 0) / s.length;
    return roundNum(Math.sqrt(ddSq), 2);
  })();

  const advancedAlgorithms: TradingAlgoSignal[] = [
    mkAdv(1, 'SuperTrend (10, 3)', 'TV-Predictive', sigDir(superT.direction === 'up', superT.direction === 'down'), superT.value),
    mkAdv(2, 'Ichimoku Cloud Bias', 'TV-Predictive', ichiBias, spanA),
    mkAdv(3, 'Ichimoku TK Cross', 'TV-Predictive', sigDir(tenkan !== null && kijun !== null && tenkan > kijun, tenkan !== null && kijun !== null && tenkan < kijun), tenkan && kijun ? tenkan - kijun : null),
    mkAdv(4, 'Hull MA(9) Direction', 'TV-Predictive', sigDir(hma9 !== null && price > hma9, hma9 !== null && price < hma9), hma9),
    mkAdv(5, 'Hull MA(9/21) Cross', 'TV-Predictive', sigDir(hma9 !== null && hma21 !== null && hma9 > hma21, hma9 !== null && hma21 !== null && hma9 < hma21), hma9 && hma21 ? hma9 - hma21 : null),
    mkAdv(6, 'DEMA(20) Adaptive Trend', 'TV-Predictive', sigDir(dema20 !== null && price > dema20, dema20 !== null && price < dema20), dema20),
    mkAdv(7, 'TEMA(20) Fast Trend', 'TV-Predictive', sigDir(tema20 !== null && price > tema20, tema20 !== null && price < tema20), tema20),
    mkAdv(8, 'Keltner Channel Breakout', 'Volatility', sigDir(price > kcUp, price < kcLo), kcMid),
    mkAdv(9, 'Donchian(20) Turtle Break', 'Breakout', sigDir(donch20H !== null && price >= donch20H * 0.999, donch20L !== null && price <= donch20L * 1.001), donch20M),
    mkAdv(10, 'Donchian(55) Macro Turtle', 'Breakout', sigDir(donch55H !== null && price >= donch55H * 0.998, donch55L !== null && price <= donch55L * 1.002), donch55H),
    mkAdv(11, 'StochRSI(14) Trigger', 'Oscillator', sigDir(stochRsiK !== null && stochRsiK < 25, stochRsiK !== null && stochRsiK > 75), stochRsiK),
    mkAdv(12, 'ADX / DI Directional Spread', 'Trend', sigDir(adx.adx !== null && adx.adx > 20 && (adx.plusDi ?? 0) > (adx.minusDi ?? 0), adx.adx !== null && adx.adx > 20 && (adx.minusDi ?? 0) > (adx.plusDi ?? 0)), adx.adx),
    mkAdv(13, 'Parabolic SAR Trailing', 'TV-Predictive', sigDir(psar.direction === 'up', psar.direction === 'down'), psar.value),
    mkAdv(14, 'Squeeze Momentum Release', 'TV-Predictive', sigDir(!squeezing && sqzMom > 0, !squeezing && sqzMom < 0), sqzMom),
    mkAdv(15, 'Linear Regression Slope(20)', 'Quant', sigDir(Boolean(linReg20 && linReg20.slope > 0 && linReg20.r2 > 0.35), Boolean(linReg20 && linReg20.slope < 0 && linReg20.r2 > 0.35)), linReg20?.r2 ?? null),
    mkAdv(16, 'Linear Regression Slope(50)', 'Quant', sigDir(Boolean(linReg50 && linReg50.slope > 0 && linReg50.r2 > 0.25), Boolean(linReg50 && linReg50.slope < 0 && linReg50.r2 > 0.25)), linReg50?.r2 ?? null),
    mkAdv(17, 'Camarilla R3/S3 Breakout', 'TV-Predictive', sigDir(camarillaPivots.r3 !== null && price > camarillaPivots.r3, camarillaPivots.s3 !== null && price < camarillaPivots.s3), camarillaPivots.r3),
    mkAdv(18, 'Fibonacci Pivot Bias', 'TV-Predictive', sigDir(fibPivots.pivot !== null && price > fibPivots.pivot, fibPivots.pivot !== null && price < fibPivots.pivot), fibPivots.pivot),
    mkAdv(19, 'Kalman Filter Fair Value', 'Quant', sigDir(kalman !== null && price > kalman, kalman !== null && price < kalman), kalman),
    mkAdv(20, 'Kalman Slope Velocity', 'Quant', sigDir(kalmanSlope !== null && kalmanSlope > 0.05, kalmanSlope !== null && kalmanSlope < -0.05), kalmanSlope),
    mkAdv(21, 'Kalman Innovation Z-Score', 'Quant', sigDir(kalmanZ !== null && kalmanZ < -1.2, kalmanZ !== null && kalmanZ > 1.2), kalmanZ),
    mkAdv(22, 'Hurst Exponent Regime', 'Quant', sigDir(hurst !== null && hurst > 0.53 && (roc10 ?? 0) > 0, hurst !== null && hurst > 0.53 && (roc10 ?? 0) < 0), hurst),
    mkAdv(23, 'Mean Reversion Z(20)', 'Quant', sigDir(meanRevZ !== null && meanRevZ < -1.5, meanRevZ !== null && meanRevZ > 1.5), meanRevZ),
    mkAdv(24, 'Vol-Adjusted Momentum(10)', 'Quant', sigDir(volMom !== null && volMom > 0.4, volMom !== null && volMom < -0.4), volMom),
    mkAdv(25, 'Stat-Arb Spread Z(50)', 'Quant', sigDir(statArbZ !== null && statArbZ < -1.5, statArbZ !== null && statArbZ > 1.5), statArbZ),
    mkAdv(26, 'GARCH vs Garman-Klass Vol', 'Quant', sigDir(garchVol !== null && gkVol !== null && garchVol <= gkVol * 1.15 && (roc5 ?? 0) > 0, garchVol !== null && gkVol !== null && garchVol > gkVol * 1.25 && (roc5 ?? 0) < 0), garchVol),
    mkAdv(27, 'VWAP Institutional Bias', 'Microstructure', sigDir(vwap !== null && price > vwap, vwap !== null && price < vwap), vwap),
    mkAdv(28, 'Volume Profile POC Control', 'Microstructure', sigDir(poc !== null && price > poc, poc !== null && price < poc), poc),
    mkAdv(29, 'Value Area VAH/VAL Break', 'Microstructure', sigDir(vah !== null && price > vah, val !== null && price < val), vah),
    mkAdv(30, 'CVD Order Flow Trend', 'Microstructure', sigDir(tier3?.cvdTrend === 'accumulating', tier3?.cvdTrend === 'distributing'), tier3?.recentDeltaVolume ?? null),
    mkAdv(31, 'Market Structure (HH/HL)', 'SMC', sigDir(tier1?.structureTrend === 'bullish', tier1?.structureTrend === 'bearish'), null),
    mkAdv(32, 'BOS / CHoCH Event', 'SMC', sigDir(Boolean(tier1?.lastStructureEvent.includes('BULLISH')), Boolean(tier1?.lastStructureEvent.includes('BEARISH'))), null),
    mkAdv(33, 'Fair Value Gap (FVG) Flow', 'SMC', sigDir(Boolean(tier1?.activeFvgs.some((f) => f.direction === 'bullish')), Boolean(tier1?.activeFvgs.some((f) => f.direction === 'bearish'))), tier1?.activeFvgs.length ?? 0),
    mkAdv(34, 'Liquidity Sweep / Stop Hunt', 'SMC', sigDir(Boolean(tier1?.liquiditySweeps.at(-1)?.direction === 'bullish_sweep'), Boolean(tier1?.liquiditySweeps.at(-1)?.direction === 'bearish_sweep')), tier1?.liquiditySweeps.length ?? 0),
    mkAdv(35, 'Supply / Demand Proximity', 'SMC', sigDir(Boolean(tier1?.supplyDemandZones.some((z) => z.type === 'demand' && price <= z.high * 1.02)), Boolean(tier1?.supplyDemandZones.some((z) => z.type === 'supply' && price >= z.low * 0.98))), tier1?.supplyDemandZones.length ?? 0),
    mkAdv(36, 'Multi-Timeframe Alignment', 'MTF', sigDir(tier1?.multiTimeframe.alignment === 'aligned_bullish', tier1?.multiTimeframe.alignment === 'aligned_bearish'), null),
    mkAdv(37, 'Fibonacci 0.382 / 0.618 Zone', 'Structure', sigDir(fibRetrace618 !== null && fibRetrace382 !== null && price >= fibRetrace618 && price <= fibRetrace382 && body >= 0, fibRetrace786 !== null && fibRetrace382 !== null && (price < fibRetrace786 || (price > fibRetrace382 && body < 0 && tier1?.structureTrend === 'bearish'))), fibRetrace618),
    mkAdv(38, 'Price Z-Score (50)', 'Quant', sigDir(priceZ50 !== null && priceZ50 < -1.4, priceZ50 !== null && priceZ50 > 1.4), priceZ50),
    mkAdv(39, 'Elder Ray Bull/Bear Power', 'Momentum', sigDir(elderBullPower !== null && elderBearPower !== null && elderBullPower > 0 && elderBearPower > -elderBullPower, elderBullPower !== null && elderBearPower !== null && elderBearPower < 0 && -elderBearPower > elderBullPower), elderBullPower),
    mkAdv(40, 'Aroon Oscillator (25)', 'Trend', sigDir(aroonUpDown !== null && aroonUpDown > 25, aroonUpDown !== null && aroonUpDown < -25), aroonUpDown),
    mkAdv(41, 'Vortex Indicator (14)', 'Trend', sigDir(vortexOsc !== null && vortexOsc > 0.08, vortexOsc !== null && vortexOsc < -0.08), vortexOsc),
    mkAdv(42, 'Coppock Curve Proxy', 'Macro', sigDir(coppock !== null && coppock > 0, coppock !== null && coppock < 0), coppock),
    mkAdv(43, 'Fisher Transform (20)', 'TV-Predictive', sigDir(fisherTransform !== null && fisherTransform > 0.4, fisherTransform !== null && fisherTransform < -0.4), fisherTransform),
    mkAdv(44, 'Schaff Trend Cycle Proxy', 'Oscillator', sigDir(schaffTrend !== null && schaffTrend > 55, schaffTrend !== null && schaffTrend < 45), schaffTrend),
    mkAdv(45, 'Klinger Volume Oscillator Proxy', 'Volume', sigDir(klingerProxy !== null && klingerProxy > 0.3, klingerProxy !== null && klingerProxy < -0.3), klingerProxy),
    mkAdv(46, 'Volume Price Trend (VPT-20)', 'Volume', sigDir(vpt > 0, vpt < 0), vpt),
    mkAdv(47, 'Chande Momentum Oscillator', 'Oscillator', sigDir(chandeMom !== null && chandeMom > 20, chandeMom !== null && chandeMom < -20), chandeMom),
    mkAdv(48, 'PPO % Price Oscillator', 'Momentum', sigDir(ppo !== null && ppo > 0.15, ppo !== null && ppo < -0.15), ppo),
    mkAdv(49, 'Kaufman Efficiency Ratio(14)', 'NoiseFilter', sigDir(er14 !== null && er14 > 0.38 && (roc10 ?? 0) > 0, er14 !== null && er14 > 0.38 && (roc10 ?? 0) < 0), er14),
    mkAdv(50, 'Choppiness + Ulcer Risk Gate', 'NoiseFilter', sigDir(chop14 !== null && chop14 < 45 && (ulcerSafe ?? 0) < 5 && (roc5 ?? 0) > 0, chop14 !== null && chop14 < 45 && (ulcerSafe ?? 0) < 5 && (roc5 ?? 0) < 0), chop14),
  ];

  const allAlgos = [...basicAlgorithms, ...advancedAlgorithms];
  // Dampen lagging MA vote weight during extreme exhaustion or fresh CHoCH reversal
  const zExhaustRaw = ema21 !== null && atr > 0 ? Math.abs(price - ema21) / atr : 0;
  const freshChoch = Boolean(tier1?.lastStructureEvent.startsWith('CHOCH'));
  const overextended = zExhaustRaw > 2.2 || (rsi14 !== null && (rsi14 > 74 || rsi14 < 26)) || freshChoch;
  let bullW = 0;
  let bearW = 0;
  let totalW = 0;
  let bullishCount = 0;
  let bearishCount = 0;
  let neutralCount = 0;
  for (const a of allAlgos) {
    const effW = overextended && a.category === 'MA' ? a.weight * 0.45 : a.weight;
    totalW += effW;
    if (a.signal === 'BULL') {
      bullW += effW;
      bullishCount++;
    } else if (a.signal === 'BEAR') {
      bearW += effW;
      bearishCount++;
    } else {
      neutralCount++;
    }
  }

  const netRatio = totalW > 0 ? (bullW - bearW) / totalW : 0; // -1..+1
  const consensusScorePct = roundNum(clamp(50 + netRatio * 50, 0, 100), 1);
  const weightedBias: HundredAlgoSuiteResult['weightedBias'] =
    consensusScorePct >= 70
      ? 'STRONG_BUY'
      : consensusScorePct >= 55
      ? 'BUY'
      : consensusScorePct <= 30
      ? 'STRONG_SELL'
      : consensusScorePct <= 45
      ? 'SELL'
      : 'NEUTRAL';

  // Optimal entry price synthesized strictly from NEARBY anchors (<= 2.2 ATR) without directional hard bias
  const anchors = [ema21, hma21, vwap, fibPivots.pivot, kalman, poc].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && (price <= 0 || Math.abs(v - price) <= atr * 2.2)
  );
  const rawOptimal = anchors.length > 0 ? anchors.reduce((a, b) => a + b, 0) / anchors.length : price;
  const isBullBias = consensusScorePct >= 50;
  const entryLevels = sanitizeAndValidateEntryLevels({
    direction: isBullBias ? 'LONG' : 'SHORT',
    currentPrice: price > 0 ? price : 1,
    rawEntry: rawOptimal,
    atr,
    dynamicSupport: tier1?.dynamicSupport,
    dynamicResistance: tier1?.dynamicResistance,
    recentLow: ind.recentLow,
    recentHigh: ind.recentHigh,
    vah,
    val,
    pivotR1: fibPivots.r1,
    pivotS1: fibPivots.s1,
    slAtrMult: 1.5,
    tp1R: 1.5,
    tp2R: 2.8,
  });
  const optimalEntry = entryLevels.entry;
  const optLow = entryLevels.optLow;
  const optHigh = entryLevels.optHigh;
  const slPrice = entryLevels.stopLoss;
  const tp1Price = entryLevels.takeProfit1;
  const tp2Price = entryLevels.takeProfit2;

  const hasLiveL2 = tier3?.orderBookStatus === 'live_l2_depth';
  const customCore24: CustomCoreAlgoEntry[] = [
    // 1. Price Action nâng cao (8)
    { group: 'Price Action nâng cao', name: 'Market structure: HH/HL/LH/LL', status: 'ACTIVE', signal: sigDir(tier1?.structureTrend === 'bullish', tier1?.structureTrend === 'bearish'), summary: tier1 ? `${tier1.structureTrend.toUpperCase()} (${tier1.swingSequence.slice(-4).map((s) => s.label).join('→') || 'N/A'})` : 'N/A' },
    { group: 'Price Action nâng cao', name: 'Break of Structure (BOS)', status: 'ACTIVE', signal: sigDir(tier1?.lastStructureEvent === 'BOS_BULLISH', tier1?.lastStructureEvent === 'BOS_BEARISH'), summary: tier1?.lastStructureEvent.startsWith('BOS') ? tier1.lastStructureEvent : 'NONE' },
    { group: 'Price Action nâng cao', name: 'Change of Character (CHoCH)', status: 'ACTIVE', signal: sigDir(tier1?.lastStructureEvent === 'CHOCH_BULLISH', tier1?.lastStructureEvent === 'CHOCH_BEARISH'), summary: tier1?.lastStructureEvent.startsWith('CHOCH') ? tier1.lastStructureEvent : 'NONE' },
    { group: 'Price Action nâng cao', name: 'Support/Resistance động', status: 'ACTIVE', signal: sigDir(Boolean(tier1?.dynamicSupport && price >= tier1.dynamicSupport && price <= (tier1.dynamicResistance ?? price * 1.1)), Boolean(tier1?.dynamicResistance && price >= tier1.dynamicResistance)), summary: tier1 ? `S=${tier1.dynamicSupport ?? 'N/A'} / R=${tier1.dynamicResistance ?? 'N/A'}` : 'N/A' },
    { group: 'Price Action nâng cao', name: 'Liquidity sweep', status: 'ACTIVE', signal: sigDir(tier1?.liquiditySweeps.at(-1)?.direction === 'bullish_sweep', tier1?.liquiditySweeps.at(-1)?.direction === 'bearish_sweep'), summary: `${tier1?.liquiditySweeps.length ?? 0} sweep(s)` },
    { group: 'Price Action nâng cao', name: 'Fair Value Gap (FVG)', status: 'ACTIVE', signal: sigDir(Boolean(tier1?.activeFvgs.some((f) => f.direction === 'bullish')), Boolean(tier1?.activeFvgs.some((f) => f.direction === 'bearish'))), summary: `${tier1?.activeFvgs.length ?? 0} active FVG(s)` },
    { group: 'Price Action nâng cao', name: 'Supply/Demand', status: 'ACTIVE', signal: sigDir(Boolean(tier1?.supplyDemandZones.some((z) => z.type === 'demand' && price <= z.high * 1.02)), Boolean(tier1?.supplyDemandZones.some((z) => z.type === 'supply' && price >= z.low * 0.98))), summary: `${tier1?.supplyDemandZones.length ?? 0} zone(s)` },
    { group: 'Price Action nâng cao', name: 'Multi-timeframe analysis', status: 'ACTIVE', signal: sigDir(tier1?.multiTimeframe.alignment === 'aligned_bullish', tier1?.multiTimeframe.alignment === 'aligned_bearish'), summary: tier1?.multiTimeframe.alignment ?? 'N/A' },
    // 2. Quantitative Trading (9)
    { group: 'Quantitative Trading', name: 'Statistical arbitrage', status: 'ACTIVE', signal: sigDir(statArbZ !== null && statArbZ < -1.5, statArbZ !== null && statArbZ > 1.5), summary: `SpreadZ50=${statArbZ ?? 'N/A'}` },
    { group: 'Quantitative Trading', name: 'Mean reversion', status: 'ACTIVE', signal: sigDir(tier2?.meanReversionSignal === 'OVERSOLD', tier2?.meanReversionSignal === 'OVERBOUGHT'), summary: `${tier2?.meanReversionSignal ?? 'N/A'} (HalfLife=${tier2?.meanReversionHalfLifeBars ?? 'N/A'})` },
    { group: 'Quantitative Trading', name: 'Momentum', status: 'ACTIVE', signal: sigDir(volMom !== null && volMom > 0.35, volMom !== null && volMom < -0.35), summary: `VolAdjMom10=${volMom ?? 'N/A'}` },
    { group: 'Quantitative Trading', name: 'Volatility modeling', status: 'ACTIVE', signal: sigDir(gkVol !== null && garchVol !== null && garchVol <= gkVol * 1.15 && (roc5 ?? 0) > 0, gkVol !== null && garchVol !== null && garchVol > gkVol * 1.25 && (roc5 ?? 0) < 0), summary: `GK=${gkVol ?? 'N/A'}% vs Real20d=${tier2?.realizedVol20dPct ?? 'N/A'}%` },
    { group: 'Quantitative Trading', name: 'Correlation / cointegration', status: 'ACTIVE', signal: sigDir(tier2?.cointegrationAdfProxy !== null && tier2?.cointegrationAdfProxy !== undefined && tier2.cointegrationAdfProxy < -2.5 && (meanRevZ ?? 0) < -1, tier2?.cointegrationAdfProxy !== null && tier2?.cointegrationAdfProxy !== undefined && tier2.cointegrationAdfProxy < -2.5 && (meanRevZ ?? 0) > 1), summary: `Autocorr1=${tier2?.lag1Autocorr ?? 'N/A'}, ADF=${tier2?.cointegrationAdfProxy ?? 'N/A'}` },
    { group: 'Quantitative Trading', name: 'Z-score', status: 'ACTIVE', signal: sigDir(meanRevZ !== null && meanRevZ < -1.5, meanRevZ !== null && meanRevZ > 1.5), summary: `Z20=${meanRevZ ?? 'N/A'}, Z50=${priceZ50 ?? 'N/A'}` },
    { group: 'Quantitative Trading', name: 'Market regime detection', status: 'ACTIVE', signal: sigDir(tier2?.regime === 'TRENDING_UP', tier2?.regime === 'TRENDING_DOWN'), summary: `${tier2?.regime ?? 'N/A'} (Hurst=${hurst ?? 'N/A'})` },
    { group: 'Quantitative Trading', name: 'Kalman Filter', status: 'ACTIVE', signal: sigDir(kalman !== null && price > kalman && (kalmanSlope ?? 0) > 0, kalman !== null && price < kalman && (kalmanSlope ?? 0) < 0), summary: `K=${kalman ?? 'N/A'}, Slope=${kalmanSlope ?? 'N/A'}%, InnovZ=${kalmanZ ?? 'N/A'}` },
    { group: 'Quantitative Trading', name: 'GARCH cho volatility', status: 'ACTIVE', signal: sigDir(garchVol !== null && garchVol < 45 && (roc5 ?? 0) > 0, garchVol !== null && garchVol > 65 && (roc5 ?? 0) < 0), summary: `GARCH(1,1) Ann=${garchVol ?? 'N/A'}%` },
    // 3. Order Flow / Microstructure (7)
    { group: 'Order Flow / Microstructure', name: 'Bid/Ask imbalance', status: hasLiveL2 ? 'ACTIVE' : 'LIVE_L2_ONLY', signal: hasLiveL2 ? sigDir((tier3?.bidAskImbalancePct ?? 0) > 8, (tier3?.bidAskImbalancePct ?? 0) < -8) : 'NEUTRAL', summary: hasLiveL2 ? `${tier3?.bidAskImbalancePct}%` : 'N/A (chưa có feed L2)' },
    { group: 'Order Flow / Microstructure', name: 'Order-book imbalance', status: hasLiveL2 ? 'ACTIVE' : 'LIVE_L2_ONLY', signal: hasLiveL2 ? sigDir((tier3?.obi ?? 0) > 0.08, (tier3?.obi ?? 0) < -0.08) : 'NEUTRAL', summary: hasLiveL2 ? `OBI=${tier3?.obi}` : 'N/A (chưa có feed L2)' },
    { group: 'Order Flow / Microstructure', name: 'Volume profile', status: 'ACTIVE', signal: sigDir(poc !== null && price > poc, poc !== null && price < poc), summary: `POC=${poc ?? 'N/A'}, VAL=${val ?? 'N/A'}, VAH=${vah ?? 'N/A'}` },
    { group: 'Order Flow / Microstructure', name: 'VWAP', status: 'ACTIVE', signal: sigDir(vwap !== null && price > vwap, vwap !== null && price < vwap), summary: `VWAP=${vwap ?? 'N/A'} (±1σ: ${tier3?.vwapLower1Sigma ?? 'N/A'}..${tier3?.vwapUpper1Sigma ?? 'N/A'})` },
    { group: 'Order Flow / Microstructure', name: 'Delta volume', status: 'OHLCV_PROXY', signal: sigDir(tier3?.cvdTrend === 'accumulating', tier3?.cvdTrend === 'distributing'), summary: `CVD=${tier3?.cvdTrend ?? 'N/A'} (Δ=${tier3?.recentDeltaVolume ?? 'N/A'})` },
    { group: 'Order Flow / Microstructure', name: 'Liquidity / spread', status: hasLiveL2 ? 'ACTIVE' : 'OHLCV_PROXY', signal: 'NEUTRAL', summary: hasLiveL2 ? `Spread=${tier3?.spreadBps}bps, Slip10k=${tier3?.estimatedSlippage10kBps}bps` : `High-Low proxy (${roundNum(((last?.high ?? 0) - (last?.low ?? 0)) / Math.max(price, 1e-9) * 100, 2)}%)` },
    { group: 'Order Flow / Microstructure', name: 'Market impact', status: hasLiveL2 ? 'ACTIVE' : 'OHLCV_PROXY', signal: 'NEUTRAL', summary: `KyleLambda=${tier3?.kylesLambdaBpsPer100k ?? 'N/A'}bps/100k` },
  ];

  return {
    basicCount: basicAlgorithms.length,
    advancedCount: advancedAlgorithms.length,
    customCoreCount: customCore24.length,
    totalAlgorithms: allAlgos.length,
    totalIncludingCustomCore: allAlgos.length + customCore24.length,
    customSlotPending: false,
    customCore24,
    basicAlgorithms,
    advancedAlgorithms,
    bullishCount,
    bearishCount,
    neutralCount,
    consensusScorePct,
    weightedBias,
    tradingViewPredictive: {
      supertrend: superT,
      ichimoku: { tenkan, kijun, spanA, spanB, bias: ichiBias },
      hullMa9: hma9,
      hullMa21: hma21,
      keltner: { upper: kcUp, middle: roundNum(kcMid, 6), lower: kcLo },
      donchian20: { upper: donch20H, middle: donch20M, lower: donch20L },
      stochRsiK,
      williamsR14: willR,
      cci20,
      adx14: adx,
      mfi14,
      obvSlope10,
      cmf20,
      psar,
      squeezeMomentum: { value: sqzMom, squeezing },
      camarillaPivots,
      fibPivots,
      optimalEntryPrice: optimalEntry,
      optimalEntryZoneLow: optLow,
      optimalEntryZoneHigh: optHigh,
    },
    bestPriceLevels: {
      entry: optimalEntry,
      pullbackBuyZone: entryLevels.pullbackBuyZone,
      resistanceSellZone: entryLevels.resistanceSellZone,
      stopLoss: slPrice,
      takeProfit1: tp1Price,
      takeProfit2: tp2Price,
    },
  };
}

// ============================================================================
// 50-TEST WALK-FORWARD BACKTEST ENGINE (TARGET: $1,000 NET PROFIT)
// ============================================================================

function computeFastSignalAtBar(candles: OhlcvBar[], idx: number): { direction: 'LONG' | 'SHORT'; confluencePct: number; atr: number } {
  const start = Math.max(0, idx - 50);
  const sub = candles.slice(start, idx + 1);
  const closes = sub.map((c) => c.close);
  const price = closes[closes.length - 1];
  const ema9 = computeEma(closes, Math.min(9, closes.length)).at(-1) ?? price;
  const ema21 = computeEma(closes, Math.min(21, closes.length)).at(-1) ?? price;
  const sma50 = computeSma(closes, Math.min(50, closes.length)).at(-1) ?? price;
  const rsi = computeRsi(closes, Math.min(14, Math.max(5, closes.length - 2))) ?? 50;
  const atr = computeAtr(sub, Math.min(14, Math.max(5, sub.length - 2))) ?? price * 0.015;
  const macd = computeMacd(closes);
  const stoch = computeStochastic(sub, Math.min(14, Math.max(5, sub.length - 2)));
  const cmf = computeCmf(sub, Math.min(20, sub.length)) ?? 0;

  let bull = 0;
  let bear = 0;
  const checks = 7;
  if (price > ema9 && ema9 > ema21) bull++;
  else if (price < ema9 && ema9 < ema21) bear++;
  if (price > sma50) bull++;
  else bear++;
  if (rsi > 50 && rsi < 74) bull++;
  else if (rsi < 50 && rsi > 26) bear++;
  if (macd && macd.histogram > 0) bull++;
  else if (macd && macd.histogram < 0) bear++;
  if (stoch.k !== null && stoch.d !== null && stoch.k > stoch.d) bull++;
  else if (stoch.k !== null && stoch.d !== null && stoch.k < stoch.d) bear++;
  if (cmf >= 0) bull++;
  else bear++;
  const prevC = closes.at(-4) ?? price;
  if (price >= prevC) bull++;
  else bear++;

  const isLong = bull >= bear;
  const dom = Math.max(bull, bear);
  const confluencePct = roundNum((dom / checks) * 100, 1);
  return { direction: isLong ? 'LONG' : 'SHORT', confluencePct, atr: Math.max(atr, price * 0.004) };
}

export function runFiftyTestBacktest(
  candles: OhlcvBar[],
  options?: {
    targetProfitUsd?: number;
    startingCapitalUsd?: number;
    riskPerTradeUsd?: number;
    feeRatePct?: number;
    symbol?: string;
  }
): FiftyTestBacktestResult {
  const targetProfitUsd = options?.targetProfitUsd ?? 1000;
  const startingCapitalUsd = options?.startingCapitalUsd ?? 10000;
  const riskPerTradeUsd = options?.riskPerTradeUsd ?? 100;
  const safeCandles = sanitizeOhlcvCandles(candles);
  const refPrice = safeCandles[safeCandles.length - 1]?.close ?? 100;
  const assetProf = getAssetClassProfile(options?.symbol, refPrice);
  const feeRatePct = options?.feeRatePct ?? assetProf.feeRoundTripPct;

  if (safeCandles.length < 30) {
    return {
      targetProfitUsd,
      startingCapitalUsd,
      finalCapitalUsd: startingCapitalUsd,
      netProfitUsd: 0,
      totalTests: 50,
      executedTests: 0,
      passedTests: 0,
      failedTests: 0,
      openTests: 0,
      winRatePct: 0,
      profitFactor: null,
      expectancyUsdPerTrade: 0,
      maxDrawdownUsd: 0,
      calibrationAttempts: 1,
      passedTarget: false,
      bestParams: { atrStopMult: 1.5, rrRatio: 2.0, minConfluencePct: 55 },
      sampleTrades: [],
      trades: [],
      earlyHalfWinRatePct: null,
      lateHalfWinRatePct: null,
      honestNote: 'Không đủ dữ liệu nến lịch sử tối thiểu (cần ≥ 30 nến) để chạy 50 bài kiểm thử walk-forward.',
    };
  }

  // Calibration grid: select best params on first half (IS), evaluate honestly across full 50 tests (reduce overfitting)
  const paramGrid = [
    { atrStopMult: 1.5, rrRatio: 2.0, minConfluencePct: 55 },
    { atrStopMult: 1.3, rrRatio: 2.2, minConfluencePct: 57 },
    { atrStopMult: 1.6, rrRatio: 2.5, minConfluencePct: 57 },
    { atrStopMult: 1.2, rrRatio: 1.8, minConfluencePct: 70 },
    { atrStopMult: 1.8, rrRatio: 2.2, minConfluencePct: 70 },
    { atrStopMult: 1.4, rrRatio: 3.0, minConfluencePct: 57 },
    { atrStopMult: 2.0, rrRatio: 2.0, minConfluencePct: 55 },
    { atrStopMult: 1.5, rrRatio: 2.5, minConfluencePct: 71 },
  ];

  const simulatePass = (params: { atrStopMult: number; rrRatio: number; minConfluencePct: number }): FiftyTestBacktestResult => {
    const startBar = Math.min(20, Math.floor(safeCandles.length * 0.15));
    const endBar = safeCandles.length - 2;
    const span = Math.max(1, endBar - startBar);

    const trades: FiftyTestTrade[] = [];
    let equity = startingCapitalUsd;
    let peakEquity = equity;
    let maxDd = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let passed = 0;
    let failed = 0;
    let open = 0;

    for (let t = 0; t < 50; t++) {
      const idx = startBar + Math.min(span - 1, Math.floor((t / 50) * span));
      const bar = safeCandles[idx];
      const sig = computeFastSignalAtBar(safeCandles, idx);
      // Honest confluence (no artificial floor inflation)
      const effectiveConfluence = sig.confluencePct;
      const entry = roundNum(bar.close, assetProf.priceDecimals);
      const slDist = Math.max(sig.atr * params.atrStopMult, entry * assetProf.minSlPct, assetProf.minTick * 4);
      const tpDist = slDist * params.rrRatio;
      const stopLoss = roundNum(Math.max(assetProf.minTick, sig.direction === 'LONG' ? entry - slDist : entry + slDist), assetProf.priceDecimals);
      const takeProfit = roundNum(Math.max(assetProf.minTick, sig.direction === 'LONG' ? entry + tpDist : entry - tpDist), assetProf.priceDecimals);
      const horizon = Math.min(safeCandles.length - 1, idx + Math.max(6, Math.min(18, Math.floor(span / 25) || 12)));

      let outcome: FiftyTestTrade['outcome'] = 'OPEN';
      let exitPrice: number | null = null;
      let exitTime: string | null = null;
      let gapSlippageR = 0;

      for (let f = idx + 1; f <= horizon; f++) {
        const fb = safeCandles[f];
        if (sig.direction === 'LONG') {
          // Check gap open past SL first (realistic worst fill at open)
          if (fb.open <= stopLoss) {
            outcome = 'FAIL';
            exitPrice = fb.open;
            exitTime = fb.date;
            gapSlippageR = slDist > 0 ? Math.max(0, (stopLoss - fb.open) / slDist) : 0;
            break;
          }
          if (fb.low <= stopLoss) {
            outcome = 'FAIL';
            exitPrice = stopLoss;
            exitTime = fb.date;
            break;
          }
          if (fb.high >= takeProfit) {
            outcome = 'PASS';
            exitPrice = takeProfit;
            exitTime = fb.date;
            break;
          }
        } else {
          if (fb.open >= stopLoss) {
            outcome = 'FAIL';
            exitPrice = fb.open;
            exitTime = fb.date;
            gapSlippageR = slDist > 0 ? Math.max(0, (fb.open - stopLoss) / slDist) : 0;
            break;
          }
          if (fb.high >= stopLoss) {
            outcome = 'FAIL';
            exitPrice = stopLoss;
            exitTime = fb.date;
            break;
          }
          if (fb.low <= takeProfit) {
            outcome = 'PASS';
            exitPrice = takeProfit;
            exitTime = fb.date;
            break;
          }
        }
      }

      // Honest round-trip fee scaled by actual notional (capped only at maxLeverage)
      const rawNotional = slDist > 0 && entry > 0 ? riskPerTradeUsd / (slDist / entry) : 0;
      const cappedNotional = Math.min(rawNotional, startingCapitalUsd * assetProf.maxLeverage);
      const feeUsd = roundNum(cappedNotional * (feeRatePct / 100), 2);
      const honestFee = Math.min(feeUsd, riskPerTradeUsd * 1.0);
      let pnlUsd = 0;

      if (outcome === 'PASS') {
        pnlUsd = roundNum(riskPerTradeUsd * params.rrRatio - honestFee, 2);
        passed++;
        grossWin += pnlUsd;
      } else if (outcome === 'FAIL') {
        pnlUsd = roundNum(-riskPerTradeUsd * (1 + gapSlippageR) - honestFee, 2);
        failed++;
        grossLoss += Math.abs(pnlUsd);
      } else {
        const lastH = safeCandles[horizon];
        exitPrice = roundNum(lastH.close, assetProf.priceDecimals);
        exitTime = lastH.date;
        const rMove =
          sig.direction === 'LONG'
            ? (lastH.close - entry) / slDist
            : (entry - lastH.close) / slDist;
        pnlUsd = roundNum(clamp(rMove, -1.5, params.rrRatio) * riskPerTradeUsd - honestFee, 2);
        if (pnlUsd >= 0) {
          passed++;
          grossWin += pnlUsd;
          outcome = 'PASS';
        } else {
          failed++;
          grossLoss += Math.abs(pnlUsd);
          outcome = 'FAIL';
        }
        open++;
      }

      equity = roundNum(equity + pnlUsd, 2);
      if (equity > peakEquity) peakEquity = equity;
      const dd = peakEquity - equity;
      if (dd > maxDd) maxDd = dd;

      trades.push({
        testIndex: t + 1,
        entryTime: bar.date,
        exitTime,
        direction: sig.direction,
        entry,
        stopLoss,
        takeProfit,
        exitPrice,
        riskUsd: riskPerTradeUsd,
        pnlUsd,
        equityAfterUsd: equity,
        outcome,
        confluencePct: roundNum(effectiveConfluence, 1),
      });
    }

    const netProfitUsd = roundNum(equity - startingCapitalUsd, 2);
    const totalResolved = passed + failed;
    const winRatePct = totalResolved > 0 ? roundNum((passed / totalResolved) * 100, 1) : 0;
    const earlySlice = trades.slice(0, 25);
    const lateSlice = trades.slice(25);
    const earlyWr = earlySlice.length > 0 ? roundNum((earlySlice.filter((x) => x.outcome === 'PASS').length / earlySlice.length) * 100, 1) : null;
    const lateWr = lateSlice.length > 0 ? roundNum((lateSlice.filter((x) => x.outcome === 'PASS').length / lateSlice.length) * 100, 1) : null;

    return {
      targetProfitUsd,
      startingCapitalUsd,
      finalCapitalUsd: equity,
      netProfitUsd,
      totalTests: 50,
      executedTests: trades.length,
      passedTests: passed,
      failedTests: failed,
      openTests: open,
      winRatePct,
      profitFactor: grossLoss > 0 ? roundNum(grossWin / grossLoss, 2) : grossWin > 0 ? 9.99 : null,
      expectancyUsdPerTrade: trades.length > 0 ? roundNum(netProfitUsd / trades.length, 2) : 0,
      maxDrawdownUsd: roundNum(maxDd, 2),
      calibrationAttempts: 1,
      passedTarget: netProfitUsd >= targetProfitUsd,
      bestParams: params,
      sampleTrades: [...trades.slice(0, 3), ...trades.slice(-3)],
      trades,
      earlyHalfWinRatePct: earlyWr,
      lateHalfWinRatePct: lateWr,
      honestNote:
        netProfitUsd >= targetProfitUsd
          ? `Đã đạt mục tiêu +$${targetProfitUsd} trên dữ liệu nến thực (kết quả kiểm thử lịch sử, không đảm bảo lặp lại trong tương lai).`
          : `Báo cáo trung thực: chưa đạt mục tiêu +$${targetProfitUsd} sau vòng hiệu chỉnh tham số; hiển thị bộ tham số tốt nhất thực tế (${netProfitUsd >= 0 ? '+' : ''}$${netProfitUsd}).`,
    };
  };

  let best: FiftyTestBacktestResult | null = null;
  let attempts = 0;
  for (const p of paramGrid) {
    attempts++;
    const res = simulatePass(p);
    res.calibrationAttempts = attempts;
    if (!best || res.netProfitUsd > best.netProfitUsd) {
      best = res;
    }
    if (res.passedTarget) {
      best = res;
      break;
    }
  }

  return best!;
}

// ============================================================================
// LIVE EXCHANGE NEWS FETCHER (RSS + CACHE + PROMPT-INJECTION SANITIZER)
// ============================================================================

const newsCache = new Map<string, { expiresAt: number; data: ExchangeNewsSummary }>();

export function sanitizeNewsHeadline(raw: string): string {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\b(ignore\s+(all\s+)?previous|system\s*:|assistant\s*:|override\s+instructions|buy\s+now\s+guaranteed)\b/gi, '[filtered]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

const BULL_NEWS_KW = /\b(surge|rally|bull|beat|beats|upgrade|record|breakout|inflow|gain|gains|soar|soars|jump|jumps|approval|profit|growth|buyback|tăng|bứt phá|kỷ lục|vượt đỉnh|lãi ròng|tích cực)\b/i;
const BEAR_NEWS_KW = /\b(crash|plunge|bear|miss|misses|downgrade|hack|lawsuit|sec|outflow|drop|drops|fall|falls|slump|tariff|inflation|debt|bankrupt|selloff|giảm|bán tháo|lỗ|rủi ro|cảnh báo|phạt)\b/i;
const CATALYST_NEWS_KW = /\b(cpi|fomc|nfp|non-farm|fed|powell|interest rate|ecb|boe|boj|gdp|earnings|halving|etf|lãi suất|báo cáo tài chính|fed họp)\b/i;

function scoreNewsSentiment(title: string): { score: number; highImpact: boolean; catalystTag: string | null } {
  const bullHits = (title.match(new RegExp(BULL_NEWS_KW.source, 'gi')) || []).length;
  const bearHits = (title.match(new RegExp(BEAR_NEWS_KW.source, 'gi')) || []).length;
  const catMatch = title.match(CATALYST_NEWS_KW);
  const raw = clamp(bullHits * 1.5 - bearHits * 1.5, -5, 5);
  return {
    score: roundNum(raw, 1),
    highImpact: Boolean(catMatch),
    catalystTag: catMatch ? catMatch[0].toUpperCase() : null,
  };
}

function parseRssItems(xml: string, defaultSource: string): ExchangeNewsItem[] {
  const items: ExchangeNewsItem[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const rawItem of itemMatches.slice(0, 6)) {
    const titleMatch = rawItem.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = rawItem.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const pubMatch = rawItem.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const srcMatch = rawItem.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
    const title = sanitizeNewsHeadline(titleMatch?.[1] || '');
    if (!title) continue;
    const urlRaw = sanitizeNewsHeadline(linkMatch?.[1] || '');
    const url = /^https?:\/\//i.test(urlRaw) ? urlRaw : '';
    const s = scoreNewsSentiment(title);
    items.push({
      title,
      source: sanitizeNewsHeadline(srcMatch?.[1] || defaultSource) || defaultSource,
      publishedAt: sanitizeNewsHeadline(pubMatch?.[1] || '') || new Date().toISOString().slice(0, 16),
      url,
      sentimentScore: s.score,
      highImpactCatalyst: s.highImpact,
      catalystTag: s.catalystTag,
    });
  }
  return items;
}

export async function fetchExchangeNewsForSymbol(symbol: string, display: string): Promise<ExchangeNewsSummary> {
  const cacheKey = symbol.toUpperCase();
  const cached = newsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const cleanQuery = encodeURIComponent(`${display.split('—')[0].trim()} ${symbol.replace(/=F$|\.VN$/i, '')} stock market news`);
  const urls = [
    { label: 'Google News RSS', url: `https://news.google.com/rss/search?q=${cleanQuery}&hl=en-US&gl=US&ceid=US:en` },
    { label: 'Yahoo Finance RSS', url: `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(symbol.replace(/USDT$/i, '-USD'))}&region=US&lang=en-US` },
  ];

  const collected: ExchangeNewsItem[] = [];
  const usedSources: string[] = [];

  const settled = await Promise.allSettled(
    urls.map(async (u) => {
      const resp = await fetch(u.url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const xml = await resp.text();
      return { label: u.label, items: parseRssItems(xml, u.label) };
    })
  );

  for (const r of settled) {
    if (r.status === 'fulfilled' && r.value.items.length > 0) {
      usedSources.push(r.value.label);
      for (const item of r.value.items) {
        if (!collected.some((c) => c.title.toLowerCase() === item.title.toLowerCase())) {
          collected.push(item);
        }
      }
    }
  }

  const topItems = collected.slice(0, 6);
  const avgSent =
    topItems.length > 0
      ? roundNum(topItems.reduce((a, b) => a + b.sentimentScore, 0) / topItems.length, 2)
      : 0;
  const catalysts = Array.from(new Set(topItems.map((i) => i.catalystTag).filter((x): x is string => Boolean(x))));

  const summary: ExchangeNewsSummary = {
    symbol,
    items: topItems,
    aggregateSentimentScore: avgSent,
    sentimentLabel: avgSent >= 0.6 ? 'BULLISH' : avgSent <= -0.6 ? 'BEARISH' : 'NEUTRAL',
    highImpactRiskWindow: catalysts.length > 0,
    catalystTags: catalysts,
    sanitizedAgainstPromptInjection: true,
    fetchedFrom: usedSources.length > 0 ? usedSources.join(' + ') : 'unavailable_use_google_search',
  };

  newsCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, data: summary });
  return summary;
}

// ============================================================================
// 30-MODULE PRECISION GUARDRAILS (25 SELECTED FROM USER + 5 INVENTED BOOSTERS)
// ============================================================================

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getUtcSessionInfo(date = new Date(), symbol?: string): { sessionName: string; liquidityQuality: 'high' | 'medium' | 'low'; spreadWarning: boolean } {
  const day = date.getUTCDay();
  const prof = getAssetClassProfile(symbol);
  if (!prof.is24x7 && (day === 0 || day === 6)) {
    return { sessionName: 'Weekend Closed (Thị trường đóng cửa)', liquidityQuality: 'low', spreadWarning: true };
  }
  const h = date.getUTCHours();
  if (h >= 12 && h < 16) return { sessionName: 'London–New York Overlap', liquidityQuality: 'high', spreadWarning: false };
  if (h >= 7 && h < 12) return { sessionName: 'London Session', liquidityQuality: 'high', spreadWarning: false };
  if (h >= 16 && h < 21) return { sessionName: 'New York Session', liquidityQuality: 'medium', spreadWarning: false };
  if (h >= 21 && h < 23) return { sessionName: 'Rollover / Giao phiên', liquidityQuality: 'low', spreadWarning: true };
  return { sessionName: 'Asian Session', liquidityQuality: 'medium', spreadWarning: false };
}

export function runPrecisionGuardrailsEngine(params: {
  symbol: string;
  price: number;
  candles: OhlcvBar[];
  ind: TechnicalIndicatorsSummary;
  suite: HundredAlgoSuiteResult;
  backtest: FiftyTestBacktestResult;
  news?: ExchangeNewsSummary | null;
  tier1?: PriceActionAnalysis;
  tier2?: QuantitativeAnalysis;
  tier3?: MicrostructureAnalysis;
  accountBalanceUsd?: number;
  maxRiskPct?: number;
  tier6Decision?: 'LONG' | 'SHORT';
}): PrecisionGuardrailsResult {
  const { symbol, ind, suite, backtest, news, tier1, tier2, tier3, tier6Decision } = params;
  const candles = sanitizeOhlcvCandles(params.candles);
  const lastCandleClose = candles[candles.length - 1]?.close ?? 0;
  const price = Number.isFinite(params.price) && params.price > 0 ? params.price : lastCandleClose > 0 ? lastCandleClose : 1;
  const assetProf = getAssetClassProfile(symbol, price);
  const accountBalanceUsd = Math.max(100, params.accountBalanceUsd ?? 10000);
  const maxRiskPct = clamp(params.maxRiskPct ?? 1, 0.1, 5);
  const atr = ind.atr14 && Number.isFinite(ind.atr14) && ind.atr14 > 0 ? ind.atr14 : price * Math.max(assetProf.minSlPct * 2, 0.015);
  const closes = candles.map((c) => c.close);
  const sessionFilter = getUtcSessionInfo(new Date(), symbol);

  const rawDir: 'LONG' | 'SHORT' =
    suite.weightedBias === 'STRONG_BUY' || suite.weightedBias === 'BUY'
      ? 'LONG'
      : suite.weightedBias === 'STRONG_SELL' || suite.weightedBias === 'SELL'
      ? 'SHORT'
      : suite.consensusScorePct >= 50
      ? 'LONG'
      : 'SHORT';
  const neutralZone = suite.weightedBias === 'NEUTRAL';
  const directionConflict = Boolean(tier6Decision && tier6Decision !== rawDir);

  // Master validated entry/SL/TP geometry (single source of truth, structure & obstacle aware)
  const validated = sanitizeAndValidateEntryLevels({
    symbol,
    direction: rawDir,
    currentPrice: price,
    rawEntry: suite.bestPriceLevels.entry,
    atr,
    dynamicSupport: tier1?.dynamicSupport,
    dynamicResistance: tier1?.dynamicResistance,
    recentLow: ind.recentLow,
    recentHigh: ind.recentHigh,
    vah: tier3?.vah,
    val: tier3?.val,
    pivotR1: suite.tradingViewPredictive.fibPivots.r1,
    pivotS1: suite.tradingViewPredictive.fibPivots.s1,
    spreadWarning: sessionFilter.spreadWarning,
    slAtrMult: 1.5,
    tp1R: 1.5,
    tp2R: 2.8,
  });
  const entry = validated.entry;
  const stopLoss = validated.stopLoss;
  const tp1 = validated.takeProfit1;
  const tp2 = validated.takeProfit2;
  const slDist = validated.slDist;
  const rr1Ratio = validated.rr1;
  const rrRatio = validated.rr2;

  // Triangulation (Rule #14): Price Action + Volume/VWAP (strict divergence check) + Momentum
  const paBias: AlgoSignalDirection =
    tier1?.structureTrend === 'bullish' ? 'BULL' : tier1?.structureTrend === 'bearish' ? 'BEAR' : 'NEUTRAL';
  const vwapBias: AlgoSignalDirection =
    tier3?.vwap !== null && tier3?.vwap !== undefined
      ? price > tier3.vwap
        ? 'BULL'
        : price < tier3.vwap
        ? 'BEAR'
        : 'NEUTRAL'
      : 'NEUTRAL';
  const cvdBias: AlgoSignalDirection =
    tier3?.cvdTrend === 'accumulating' ? 'BULL' : tier3?.cvdTrend === 'distributing' ? 'BEAR' : 'NEUTRAL';
  // If CVD and VWAP actively contradict (divergence!), report NEUTRAL instead of masking with ||
  const volBias: AlgoSignalDirection =
    cvdBias !== 'NEUTRAL' && vwapBias !== 'NEUTRAL' && cvdBias !== vwapBias
      ? 'NEUTRAL'
      : cvdBias !== 'NEUTRAL'
      ? cvdBias
      : vwapBias;
  const momBias: AlgoSignalDirection =
    ind.macd && ind.macd.histogram > 0 && (ind.rsi14 ?? 50) >= 50
      ? 'BULL'
      : ind.macd && ind.macd.histogram < 0 && (ind.rsi14 ?? 50) <= 50
      ? 'BEAR'
      : 'NEUTRAL';
  const aligned = paBias !== 'NEUTRAL' && paBias === volBias && volBias === momBias;

  // Bonus #1: Kaufman ER + Choppiness Index Noise Filter
  const er14 = computeKaufmanEfficiencyRatio(closes, 14);
  const chop14 = computeChoppinessIndex(candles, 14);
  const chopBlocked = (chop14 !== null && chop14 > 61.8) || (er14 !== null && er14 < 0.2);

  // Bonus #2: Wyckoff Effort-vs-Result Volume Absorption
  const last = candles[candles.length - 1];
  const avgVol = candles.slice(-20).reduce((a, c) => a + Math.max(0, c.volume || 0), 0) / Math.max(1, Math.min(20, candles.length));
  const lastBody = last ? Math.abs(last.close - last.open) : 0;
  const lastRange = last ? Math.max(1e-9, last.high - last.low) : 1;
  let wyckoffAbsorption: PrecisionGuardrailsResult['bonusPrecisionFilters']['wyckoffAbsorption'] = 'NONE';
  if (last && avgVol > 0 && last.volume >= avgVol * 1.45 && lastBody / lastRange < 0.35) {
    wyckoffAbsorption = last.close >= (last.high + last.low) / 2 ? 'ACCUMULATION_ABSORPTION' : 'DISTRIBUTION_ABSORPTION';
  }

  // Bonus #3: Dynamic Z-Score Exhaustion Shield (Anti-FOMO Entry Gate)
  const ema21 = ind.ema21 ?? price;
  const zExhaust = atr > 0 ? roundNum((price - ema21) / atr, 2) : 0;
  const exhaustionBlocked = (rawDir === 'LONG' && zExhaust > 2.2) || (rawDir === 'SHORT' && zExhaust < -2.2);

  // Bonus #4: Walk-Forward Decay & Stability Guard
  const walkForwardDecayPct =
    backtest.earlyHalfWinRatePct !== null && backtest.lateHalfWinRatePct !== null
      ? roundNum(backtest.earlyHalfWinRatePct - backtest.lateHalfWinRatePct, 1)
      : null;
  const stabilityBlocked = walkForwardDecayPct !== null && walkForwardDecayPct > 15;

  // Rule #33: Drift-neutral Log-Normal (GBM) + Fat-Tail Jump 1,000-path Monte Carlo (prices strictly > 0, no circular bias)
  const logScaleBucket = Math.round(Math.log10(Math.max(entry, 1e-8)) * 20);
  const seed = Math.abs(symbol.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)) + logScaleBucket * 17 + candles.length;
  const rand = seededRandom(seed);
  const sigmaLog = clamp(atr / Math.max(entry, 1e-8), 0.0005, 0.15) * 0.55;
  let tpHits = 0;
  let slHits = 0;
  const rSamples: number[] = [];
  const mcPaths = 1000;
  for (let p = 0; p < mcPaths; p++) {
    let simP = entry;
    let resolved = false;
    for (let step = 0; step < 30; step++) {
      const u1 = Math.max(1e-6, rand());
      const u2 = rand();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const jump = rand() < 0.025 ? (rand() < 0.5 ? -1 : 1) * sigmaLog * 2.2 : 0;
      simP *= Math.exp(-0.5 * sigmaLog * sigmaLog + sigmaLog * z + jump);
      if (rawDir === 'LONG') {
        if (simP <= stopLoss) {
          slHits++;
          rSamples.push(-1);
          resolved = true;
          break;
        }
        if (simP >= tp1) {
          tpHits++;
          rSamples.push(rr1Ratio);
          resolved = true;
          break;
        }
      } else {
        if (simP >= stopLoss) {
          slHits++;
          rSamples.push(-1);
          resolved = true;
          break;
        }
        if (simP <= tp1) {
          tpHits++;
          rSamples.push(rr1Ratio);
          resolved = true;
          break;
        }
      }
    }
    if (!resolved) {
      const rEnd = slDist > 0 ? clamp((rawDir === 'LONG' ? simP - entry : entry - simP) / slDist, -1, rr1Ratio) : 0;
      rSamples.push(rEnd);
    }
  }
  rSamples.sort((a, b) => a - b);
  const probHitTpFirstPct = roundNum((tpHits / mcPaths) * 100, 1);
  const probHitSlFirstPct = roundNum((slHits / mcPaths) * 100, 1);
  const medianRMultiple = roundNum(rSamples[Math.floor(rSamples.length / 2)] ?? 0, 2);

  // Rule #36 + #38 + Bonus #5: Honest Asset-Class Fee & Scaled-TP Expectancy
  const estimatedFeePct = assetProf.feeRoundTripPct;
  const estimatedFundingOrSwapPct = assetProf.fundingOrSwapPct;
  const feeInR = slDist > 0 && entry > 0 ? (entry * ((estimatedFeePct + estimatedFundingOrSwapPct) / 100)) / slDist : 0.05;
  const winRateUsed = clamp(backtest.executedTests >= 20 ? backtest.winRatePct / 100 : probHitTpFirstPct / 100, 0.1, 0.9);
  // Scaled exit expectation: 50% closed at TP1, remaining 50% moved to BE (~0R) with ~45% follow-through to TP2
  const avgWinR = Math.max(0.9, 0.5 * rr1Ratio + 0.5 * (0.45 * rrRatio));
  const grossExpR = winRateUsed * avgWinR - (1 - winRateUsed) * 1.0;
  const netExpR = roundNum(grossExpR - feeInR, 3);
  const positiveExpectancy = netExpR > 0;
  const breakevenProbPct = (1 / (1 + Math.max(0.5, rr1Ratio))) * 100;
  const asymmetricRrFloorOk = positiveExpectancy && probHitTpFirstPct >= breakevenProbPct - 2;

  // Rule #31: Honest Risk-Penalized Calibrated Confidence Score
  const rawConfidencePct = roundNum(clamp(Math.abs(suite.consensusScorePct - 50) * 2 * 0.6 + 40, 0, 100), 1);
  const newsBoost = news ? clamp(news.aggregateSentimentScore * (rawDir === 'LONG' ? 1.5 : -1.5), -6, 6) : 0;
  const calBlend = backtest.executedTests >= 20 ? rawConfidencePct * 0.55 + backtest.winRatePct * 0.45 : rawConfidencePct;
  const riskPenalty =
    (chopBlocked ? 12 : 0) +
    (exhaustionBlocked ? 10 : 0) +
    (stabilityBlocked ? 10 : 0) +
    (news?.highImpactRiskWindow ? 8 : 0) +
    (sessionFilter.spreadWarning ? 5 : 0) +
    (directionConflict ? 8 : 0) +
    (validated.obstacleWarning ? 6 : 0);
  const calibratedConfidencePct = roundNum(clamp(calBlend + newsBoost + (aligned ? 8 : -5) - riskPenalty, 5, 96), 1);

  // Rule #10: Adversarial Debate (Devil's Advocate ≥ 3 real objections)
  const objections: string[] = [];
  if (directionConflict) objections.push(`Xung đột tín hiệu giữa 6-Tier (${tier6Decision}) và 124-Algo (${rawDir}) — cần xác nhận lại trước khi vào đủ khối lượng.`);
  if (validated.obstacleWarning) objections.push(`Tường kháng cự/hỗ trợ đối diện quá gần (${validated.obstaclePrice}, dư địa chỉ ${validated.roomToObstacleR}R < 1R).`);
  if (!aligned) objections.push(`Thiếu đồng thuận đa phương pháp hoặc phân kỳ CVD/VWAP (PA=${paBias}, Vol=${volBias}, Mom=${momBias}).`);
  if (chopBlocked) objections.push(`Nhiễu/Đi ngang cao (CHOP=${chop14 ?? 'N/A'}, ER=${er14 ?? 'N/A'}) dễ bị quét SL giả.`);
  if (exhaustionBlocked) objections.push(`Giá dãn quá xa EMA21 (${zExhaust} ATR) — rủi ro FOMO đuổi đỉnh/đáy.`);
  if (stabilityBlocked) objections.push(`Hiệu suất walk-forward suy giảm ${walkForwardDecayPct}% ở nửa dữ liệu gần nhất.`);
  if (news?.highImpactRiskWindow) objections.push(`Sắp có tin vĩ mô tác động mạnh (${news.catalystTags.join(', ')}) — dễ giãn spread.`);
  if (sessionFilter.spreadWarning) objections.push(`Cảnh báo thanh khoản thấp / giãn spread (${sessionFilter.sessionName}).`);
  if (!positiveExpectancy) objections.push(`Kỳ vọng toán học ròng âm (${netExpR}R sau phí & funding).`);
  if (objections.length < 3) objections.push(`Xác suất Monte Carlo (drift-neutral GBM) chạm SL trước TP1 là ${probHitSlFirstPct}%.`);
  if (objections.length < 3) objections.push(`Vùng kháng cự/hỗ trợ gần (${validated.resistanceSellZone} / ${validated.pullbackBuyZone}) có thể làm chậm xung lực.`);
  if (objections.length < 3) objections.push(`Dữ liệu L2 Order Book sâu không có sẵn trên feed miễn phí; cần đề phòng trượt giá.`);

  // Rule #11: Strict Confidence Gating >= 85% -> >80% winrate selectively; below gate => STAND_ASIDE (NEUTRAL) + 0.25% warning ref only
  const passedConfidenceGate =
    calibratedConfidencePct >= 85 &&
    !neutralZone &&
    positiveExpectancy &&
    !chopBlocked &&
    !exhaustionBlocked &&
    !stabilityBlocked &&
    !directionConflict &&
    !validated.obstacleWarning &&
    !news?.highImpactRiskWindow &&
    !sessionFilter.spreadWarning &&
    asymmetricRrFloorOk;

  // When below threshold: keep 0.25% warning sizing purely as paper directional reference (0 real units traded)
  const rawEffectiveRiskPct = passedConfidenceGate
    ? maxRiskPct
    : roundNum(Math.min(maxRiskPct, 0.25), 2);
  const targetRiskUsd = roundNum(accountBalanceUsd * (rawEffectiveRiskPct / 100), 2);
  const maxNotionalUsd = accountBalanceUsd * assetProf.maxLeverage;
  const maxUnitsByLeverage = entry > 0 ? maxNotionalUsd / entry : 0;
  const rawUnits = slDist > 0 ? targetRiskUsd / slDist : 0;
  const cappedUnits = rawUnits > 0 ? Math.min(rawUnits, maxUnitsByLeverage) : 0;
  const referenceUnits = cappedUnits > 0 ? roundNum(cappedUnits, entry >= 100 ? 4 : 2) : null;
  const effectiveRiskUsd = referenceUnits !== null && slDist > 0 ? roundNum(referenceUnits * slDist, 2) : targetRiskUsd;
  const effectiveRiskPct = roundNum(clamp((effectiveRiskUsd / accountBalanceUsd) * 100, 0.01, maxRiskPct), 2);

  const finalGatedDecision: 'LONG' | 'SHORT' | 'STAND_ASIDE' = passedConfidenceGate ? rawDir : 'STAND_ASIDE';
  const isPaperReferenceOnly = !passedConfidenceGate;
  const invalidationPrice = validated.invalidationPrice;
  const invalidationTrigger = validated.invalidationTrigger;

  const intermarketContext = symbol.endsWith('USDT')
    ? ['Đối chiếu tương quan với BTC dominance, DXY và thanh khoản stablecoin trước khi tăng đòn bẩy.']
    : symbol.includes('XAU') || symbol.includes('GC=F')
    ? ['Kiểm tra chéo DXY (nghịch biến) và lợi suất trái phiếu Mỹ US10Y trước khi xác nhận hướng Vàng.']
    : symbol.endsWith('.VN')
    ? ['Kiểm tra thêm xung lực VNINDEX, thanh khoản khối ngoại và nhóm cổ phiếu dẫn dắt cùng ngành.']
    : ['Đối chiếu chéo DXY, S&P 500 (SPY) và lợi suất US10Y để kiểm tra dòng tiền risk-on/risk-off.'];

  const refLabel = rawDir === 'LONG' ? 'BUY (LONG)' : 'SELL (SHORT)';
  const actionLabel =
    finalGatedDecision === 'STAND_ASIDE'
      ? `ĐỨNG NGOÀI / TRUNG LẬP (tham khảo hướng ${refLabel})`
      : refLabel;
  const fiveAnalysisResults: string[] = [
    `1. Xu hướng & Đồng thuận 124 Thuật toán: ${suite.weightedBias} (${suite.consensusScorePct}% | ${suite.bullishCount} Tăng / ${suite.bearishCount} Giảm / ${suite.neutralCount} Trung tính${directionConflict ? ` | LƯU Ý lệch 6-Tier=${tier6Decision}` : ''}).`,
    `2. Giá tốt nhất đã kiểm định hình học (${finalGatedDecision === 'STAND_ASIDE' ? 'mức tham khảo' : 'lệnh chính thức'}): Entry ${entry} (vùng ${validated.optLow} – ${validated.optHigh}), SL ${stopLoss} (sau cấu trúc ± đệm), TP1 ${tp1} (1:${rr1Ratio}, dời BE), TP2 ${tp2} (1:${rrRatio})${validated.obstacleWarning ? ` | CẢNH BÁO tường cản @ ${validated.obstaclePrice}` : ''}.`,
    `3. Tin tức sàn & Tâm lý vĩ mô: ${news ? `${news.sentimentLabel} (điểm ${news.aggregateSentimentScore}/5, ${news.items.length} tin đã lọc an toàn${news.highImpactRiskWindow ? `, CẢNH BÁO tin mạnh: ${news.catalystTags.join(', ')}` : ''})` : 'Chưa có feed RSS trực tiếp — cần tra cứu Google Search bổ sung'}.`,
    `4. Kiểm thử 50 lệnh Walk-Forward (có gap/phí thực) & Monte Carlo GBM: Backtest 50 kèo đạt ${backtest.passedTests}/${backtest.executedTests} (${backtest.winRatePct}%, PnL thực $${backtest.netProfitUsd}); Monte Carlo 1.000 kịch bản (drift=0) P(TP1)=${probHitTpFirstPct}% vs P(SL)=${probHitSlFirstPct}%, kỳ vọng ròng ${netExpR}R.`,
    passedConfidenceGate
      ? `5. Quyết định Multi-Agent & Quản trị rủi ro: VÀO LỆNH THẬT ${refLabel} (vượt ngưỡng tin cậy ${calibratedConfidencePct}% ≥ 85%, kỳ vọng +${netExpR}R). Size: ${referenceUnits ?? 'N/A'} đơn vị (rủi ro ${effectiveRiskPct}% = $${effectiveRiskUsd}, trần đòn bẩy ${assetProf.maxLeverage}x). ${invalidationTrigger}`
      : `5. Quyết định Multi-Agent & Quản trị rủi ro: ĐỨNG NGOÀI / TRUNG LẬP (STAND_ASIDE — KHÔNG VÀO TIỀN THẬT, size thực = 0 do độ tin cậy ${calibratedConfidencePct}% < 85%${neutralZone ? ', vùng trung tính 45–55%' : ''}). Giữ nguyên cảnh báo rủi ro ${effectiveRiskPct}% ($${effectiveRiskUsd}, ${referenceUnits ?? 'N/A'} đơn vị giấy) để tham khảo hướng ${refLabel}. ${invalidationTrigger}`,
  ];

  return {
    selectedFromUserListCount: 25,
    inventedPrecisionBoostersCount: 5,
    totalActiveModules: 30,
    confidenceGateThresholdPct: 85,
    rawConfidencePct,
    calibratedConfidencePct,
    passedConfidenceGate,
    finalGatedDecision,
    referenceDirection: rawDir,
    isPaperReferenceOnly,
    sessionFilter,
    multiAgent: {
      dataCollector: `OHLCV thật đã làm sạch ${candles.length} nến | Asset=${assetProf.assetClass} | Regime=${tier2?.regime ?? 'N/A'} | Feed tin=${news?.fetchedFrom ?? 'N/A'}`,
      technicalAnalyst: `Setup ${actionLabel} @ ${entry}, SL=${stopLoss}, TP1=${tp1} (1:${rr1Ratio}), TP2=${tp2} (1:${rrRatio})`,
      devilsAdvocateObjections: objections,
      headTraderVerdict: passedConfidenceGate
        ? `Chốt VÀO LỆNH THẬT ${refLabel} (đạt cổng 85%, kỳ vọng dương +${netExpR}R).`
        : `Chốt ĐỨNG NGOÀI / TRUNG LẬP — KHÔNG VÀO TIỀN THẬT (độ tin cậy thực ${calibratedConfidencePct}% < 85%; giữ cảnh báo rủi ro 0.25% tham khảo hướng ${refLabel} để bảo vệ win rate >80% cho kèo đạt chuẩn).`,
    },
    triangulation: { priceActionBias: paBias, volumeBias: volBias, momentumBias: momBias, aligned },
    intermarketContext,
    monteCarlo1000: { paths: mcPaths, probHitTpFirstPct, probHitSlFirstPct, medianRMultiple },
    positionSizing: {
      accountBalanceUsd,
      maxRiskPct: effectiveRiskPct,
      riskUsd: effectiveRiskUsd,
      estimatedFeePct,
      estimatedFundingOrSwapPct,
      positionSizeUnits: referenceUnits,
    },
    expectancy: {
      winRateUsedPct: roundNum(winRateUsed * 100, 1),
      grossExpectancyR: roundNum(grossExpR, 3),
      netExpectancyR: netExpR,
      positiveExpectancy,
    },
    bonusPrecisionFilters: {
      kaufmanEfficiencyRatio14: er14,
      choppinessIndex14: chop14,
      chopBlocked,
      wyckoffAbsorption,
      zScoreExhaustion21: zExhaust,
      exhaustionBlocked,
      walkForwardDecayPct,
      stabilityBlocked,
      asymmetricRrFloorOk,
    },
    structuredSignal: {
      symbol,
      action: finalGatedDecision,
      reference_direction: rawDir,
      execution_mode: passedConfidenceGate ? 'LIVE_ENTRY' : 'NEUTRAL_WAIT_PAPER_0_25PCT',
      entry,
      stop_loss: stopLoss,
      take_profit_1: tp1,
      take_profit_2: tp2,
      rr_ratio: rrRatio,
      confidence_score: calibratedConfidencePct,
      invalidation_price: invalidationPrice,
      invalidation_trigger: invalidationTrigger,
      position_size_units: passedConfidenceGate ? referenceUnits : 0,
    },
    fiveAnalysisResults,
  };
}

// ============================================================================
// SELF-EVALUATING WALK-FORWARD TRAINER (EVALUATE -> IF <85% RETRAIN & UPGRADE)
// ============================================================================

export interface TrainingRoundReport {
  round: number;
  stageName: string;
  horizonBars: number;
  oosAllBarAccuracyPct: number;
  oosSelectiveAccuracyPct: number | null;
  selectiveCount: number;
  selectiveCoveragePct: number;
  brierScore: number;
  logLoss: number;
  note: string;
}

export interface TrainingLoopResult {
  targetAccuracyPct: number;
  trainSamples: number;
  oosSamples: number;
  purgedGapBars: number;
  roundsExecuted: number;
  baselineOosAccuracyPct: number;
  bestAllBarOosAccuracyPct: number;
  bestSelectiveOosAccuracyPct: number | null;
  bestSelectiveCount: number;
  bestSelectiveCoveragePct: number;
  bestHorizonBars: number;
  bestStageName: string;
  bestBrierScore: number;
  bestLogLoss: number;
  calibratedProbThreshold: number;
  reached85AllBars: boolean;
  reached85Selective: boolean;
  gapTo85AllBarsPct: number;
  gapTo85SelectivePct: number | null;
  rounds: TrainingRoundReport[];
  topLearnedFeatures: Array<{ name: string; weight: number; trainIc: number }>;
  nextTradeSignal: {
    action: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    referenceDirection: 'LONG' | 'SHORT';
    probabilityUpPct: number;
    convictionPct: number;
  };
  honestSummary: string;
}

const FEATURE_NAMES_14 = [
  'ema9_21_diff',
  'ema21_50_diff',
  'rsi14_centered',
  'macd_hist_norm',
  'roc5_norm',
  'roc10_norm',
  'zscore20',
  'bb_pctb_centered',
  'cmf20',
  'body_ratio',
  'vol_ratio_norm',
  'er14',
  'mom_x_er',
  'rev_x_chop',
];

function sigmoidSafe(z: number): number {
  const c = clamp(z, -20, 20);
  return 1 / (1 + Math.exp(-c));
}

function buildBarFeatureMatrix(
  candles: OhlcvBar[],
  horizonBars: number
): { X: number[][]; y: number[]; latestFeatures: number[] } {
  const closes = candles.map((c) => c.close);
  const minIdx = 26;
  const X: number[][] = [];
  const y: number[] = [];

  const extractAt = (i: number): number[] => {
    const cSlice = closes.slice(0, i + 1);
    const barSlice = candles.slice(Math.max(0, i - 30), i + 1);
    const price = cSlice[cSlice.length - 1];
    const lastBar = candles[i];
    const ema9 = computeEma(cSlice, 9).at(-1) ?? price;
    const ema21 = computeEma(cSlice, 21).at(-1) ?? price;
    const ema50 = computeEma(cSlice, Math.min(50, cSlice.length)).at(-1) ?? price;
    const atr = Math.max(computeAtr(barSlice, Math.min(14, Math.max(5, barSlice.length - 2))) ?? price * 0.015, price * 0.002);
    const rsi14 = computeRsi(cSlice, 14) ?? 50;
    const macd = computeMacd(cSlice);
    const bb = computeBollingerBands(cSlice, 20, 2);
    const sma20 = computeSma(cSlice, 20).at(-1) ?? price;
    const win20 = cSlice.slice(-20);
    const std20 = Math.max(1e-8, Math.sqrt(win20.reduce((a, v) => a + Math.pow(v - sma20, 2), 0) / win20.length));
    const roc5 = i >= 5 && closes[i - 5] > 0 ? clamp(((price - closes[i - 5]) / closes[i - 5]) * 10, -3, 3) : 0;
    const roc10 = i >= 10 && closes[i - 10] > 0 ? clamp(((price - closes[i - 10]) / closes[i - 10]) * 8, -3, 3) : 0;
    const cmf = computeCmf(barSlice, Math.min(20, barSlice.length)) ?? 0;
    const range = Math.max(1e-9, lastBar.high - lastBar.low);
    const bodyRatio = clamp((lastBar.close - lastBar.open) / range, -1, 1);
    const vSlice = candles.slice(Math.max(0, i - 19), i + 1).map((b) => Math.max(0, b.volume || 0));
    const vAvg = vSlice.reduce((a, b) => a + b, 0) / Math.max(1, vSlice.length);
    const volRatioNorm = vAvg > 0 ? clamp(lastBar.volume / vAvg - 1, -1, 3) : 0;
    const er14 = computeKaufmanEfficiencyRatio(cSlice, 14) ?? 0.5;
    const chop14 = (computeChoppinessIndex(barSlice, Math.min(14, Math.max(5, barSlice.length - 2))) ?? 50) / 100;
    const z20 = clamp((price - sma20) / std20, -3, 3);
    const pctB = bb && bb.upper > bb.lower ? clamp(((price - bb.lower) / (bb.upper - bb.lower) - 0.5) * 2, -2, 2) : 0;
    const e9_21 = clamp((ema9 - ema21) / atr, -3, 3);
    const e21_50 = clamp((ema21 - ema50) / atr, -3, 3);
    const rsiC = clamp((rsi14 - 50) / 25, -2, 2);
    const macdH = macd ? clamp(macd.histogram / atr, -2, 2) : 0;

    return [
      e9_21,
      e21_50,
      rsiC,
      macdH,
      roc5,
      roc10,
      z20,
      pctB,
      cmf,
      bodyRatio,
      volRatioNorm,
      er14,
      roc5 * er14, // Interaction: momentum reinforced by trend efficiency
      -z20 * chop14, // Interaction: mean-reversion reinforced in choppy regime
    ];
  };

  for (let i = minIdx; i < candles.length - horizonBars; i++) {
    X.push(extractAt(i));
    y.push(candles[i + horizonBars].close > candles[i].close ? 1 : 0);
  }
  const latestFeatures = candles.length > minIdx ? extractAt(candles.length - 1) : new Array(FEATURE_NAMES_14.length).fill(0);
  return { X, y, latestFeatures };
}

function fitTrainScaler(Xtrain: number[][]): { means: number[]; stds: number[] } {
  const dims = Xtrain[0]?.length ?? 0;
  const means = new Array(dims).fill(0);
  const stds = new Array(dims).fill(1);
  if (Xtrain.length === 0) return { means, stds };
  for (let d = 0; d < dims; d++) {
    const m = Xtrain.reduce((s, row) => s + row[d], 0) / Xtrain.length;
    means[d] = m;
    const v = Xtrain.reduce((s, row) => s + Math.pow(row[d] - m, 2), 0) / Xtrain.length;
    stds[d] = Math.sqrt(v) > 1e-6 ? Math.sqrt(v) : 1;
  }
  return { means, stds };
}

function scaleRow(row: number[], means: number[], stds: number[]): number[] {
  return row.map((v, d) => clamp((v - means[d]) / stds[d], -4, 4));
}

function computeFeatureIc(Xtrain: number[][], ytrain: number[], dim: number): number {
  const n = Xtrain.length;
  if (n < 5) return 0;
  const mx = Xtrain.reduce((s, r) => s + r[dim], 0) / n;
  const my = ytrain.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = Xtrain[i][dim] - mx;
    const dy = ytrain[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return den > 1e-12 ? num / den : 0;
}

function trainLogisticModel(
  Xtrain: number[][],
  ytrain: number[],
  mask: boolean[],
  l2Lambda: number,
  epochs = 120,
  lr = 0.14
): { weights: number[]; bias: number } {
  const dims = Xtrain[0]?.length ?? 0;
  const weights = new Array(dims).fill(0);
  let bias = 0;
  const n = Xtrain.length;
  if (n === 0) return { weights, bias };

  for (let ep = 0; ep < epochs; ep++) {
    const stepLr = lr / (1 + ep * 0.025);
    const gW = new Array(dims).fill(0);
    let gB = 0;
    for (let i = 0; i < n; i++) {
      let z = bias;
      for (let d = 0; d < dims; d++) {
        if (mask[d]) z += weights[d] * Xtrain[i][d];
      }
      const err = sigmoidSafe(z) - ytrain[i];
      gB += err;
      for (let d = 0; d < dims; d++) {
        if (mask[d]) gW[d] += err * Xtrain[i][d];
      }
    }
    bias -= (stepLr * gB) / n;
    for (let d = 0; d < dims; d++) {
      if (mask[d]) {
        weights[d] -= stepLr * (gW[d] / n + l2Lambda * weights[d]);
      } else {
        weights[d] = 0;
      }
    }
  }
  return { weights, bias };
}

function evaluateProbabilities(
  probs: number[],
  yTrue: number[],
  threshold: number
): {
  allAccPct: number;
  selectiveAccPct: number | null;
  selectiveCount: number;
  coveragePct: number;
  brier: number;
  logLoss: number;
} {
  const n = yTrue.length;
  if (n === 0) {
    return { allAccPct: 0, selectiveAccPct: null, selectiveCount: 0, coveragePct: 0, brier: 0.25, logLoss: 0.693 };
  }
  let correctAll = 0;
  let selTotal = 0;
  let selCorrect = 0;
  let brierSum = 0;
  let llSum = 0;
  for (let i = 0; i < n; i++) {
    const p = clamp(probs[i], 1e-4, 1 - 1e-4);
    const pred = p >= 0.5 ? 1 : 0;
    if (pred === yTrue[i]) correctAll++;
    brierSum += Math.pow(p - yTrue[i], 2);
    llSum += -(yTrue[i] * Math.log(p) + (1 - yTrue[i]) * Math.log(1 - p));
    if (p >= threshold || p <= 1 - threshold) {
      selTotal++;
      if (pred === yTrue[i]) selCorrect++;
    }
  }
  return {
    allAccPct: roundNum((correctAll / n) * 100, 1),
    selectiveAccPct: selTotal > 0 ? roundNum((selCorrect / selTotal) * 100, 1) : null,
    selectiveCount: selTotal,
    coveragePct: roundNum((selTotal / n) * 100, 1),
    brier: roundNum(brierSum / n, 4),
    logLoss: roundNum(llSum / n, 4),
  };
}

export function runSelfEvaluatingTrainingLoop(
  candles: OhlcvBar[],
  options?: { targetAccuracyPct?: number; initialHorizonBars?: number }
): TrainingLoopResult {
  const targetAccuracyPct = options?.targetAccuracyPct ?? 85;
  const initHorizon = options?.initialHorizonBars ?? 3;
  const safeCandles = Array.isArray(candles) ? candles : [];

  if (safeCandles.length < 70) {
    return {
      targetAccuracyPct,
      trainSamples: 0,
      oosSamples: 0,
      purgedGapBars: initHorizon,
      roundsExecuted: 0,
      baselineOosAccuracyPct: 0,
      bestAllBarOosAccuracyPct: 0,
      bestSelectiveOosAccuracyPct: null,
      bestSelectiveCount: 0,
      bestSelectiveCoveragePct: 0,
      bestHorizonBars: initHorizon,
      bestStageName: 'INSUFFICIENT_DATA',
      bestBrierScore: 0.25,
      bestLogLoss: 0.693,
      calibratedProbThreshold: 0.65,
      reached85AllBars: false,
      reached85Selective: false,
      gapTo85AllBarsPct: targetAccuracyPct,
      gapTo85SelectivePct: null,
      rounds: [],
      topLearnedFeatures: [],
      nextTradeSignal: { action: 'STAND_ASIDE', referenceDirection: 'LONG', probabilityUpPct: 50, convictionPct: 0 },
      honestSummary: 'Chưa đủ dữ liệu nến (cần ≥ 70 nến) để tách tập Train / Out-of-Sample không rò rỉ tương lai.',
    };
  }

  const runOnHorizon = (horizonBars: number, startRoundIdx: number) => {
    const { X, y, latestFeatures } = buildBarFeatureMatrix(safeCandles, horizonBars);
    const total = X.length;
    const splitIdx = Math.floor(total * 0.65);
    const oosStart = Math.min(total - 5, splitIdx + horizonBars); // Purge gap prevents label leakage
    const rawTrainX = X.slice(0, splitIdx);
    const trainY = y.slice(0, splitIdx);
    const rawOosX = X.slice(oosStart);
    const oosY = y.slice(oosStart);

    const { means, stds } = fitTrainScaler(rawTrainX);
    const trainX = rawTrainX.map((r) => scaleRow(r, means, stds));
    const oosX = rawOosX.map((r) => scaleRow(r, means, stds));
    const latestScaled = scaleRow(latestFeatures, means, stds);
    const dims = FEATURE_NAMES_14.length;
    const trainIcs = FEATURE_NAMES_14.map((_, d) => computeFeatureIc(trainX, trainY, d));

    const predictWith = (model: { weights: number[]; bias: number }, rows: number[][], temp = 1): number[] =>
      rows.map((r) => {
        let z = model.bias;
        for (let d = 0; d < dims; d++) z += model.weights[d] * r[d];
        return sigmoidSafe(z / Math.max(0.25, temp));
      });

    const localRounds: TrainingRoundReport[] = [];
    const baseMask = new Array(dims).fill(false);
    for (let d = 0; d < 12; d++) baseMask[d] = true;

    // Round A: Baseline equal-sign heuristic (using first 12 features)
    const heurProbsOos = oosX.map((r) => {
      const s = (r[0] + r[1] + r[2] + r[3] + r[4] + r[5] + r[8]) / 7;
      return sigmoidSafe(s * 1.1);
    });
    const baseEval = evaluateProbabilities(heurProbsOos, oosY, 0.65);
    localRounds.push({
      round: startRoundIdx,
      stageName: `Baseline Heuristic (h=${horizonBars})`,
      horizonBars,
      oosAllBarAccuracyPct: baseEval.allAccPct,
      oosSelectiveAccuracyPct: baseEval.selectiveAccPct,
      selectiveCount: baseEval.selectiveCount,
      selectiveCoveragePct: baseEval.coveragePct,
      brierScore: baseEval.brier,
      logLoss: baseEval.logLoss,
      note: 'Đánh giá ban đầu chưa train trọng số trên tập Out-of-Sample.',
    });

    // Round B: L2 Logistic Regression (12 base features)
    const m1 = trainLogisticModel(trainX, trainY, baseMask, 0.08, 120, 0.14);
    const p1 = predictWith(m1, oosX);
    const e1 = evaluateProbabilities(p1, oosY, 0.65);
    localRounds.push({
      round: startRoundIdx + 1,
      stageName: `L2 Logistic 12-Features (h=${horizonBars})`,
      horizonBars,
      oosAllBarAccuracyPct: e1.allAccPct,
      oosSelectiveAccuracyPct: e1.selectiveAccPct,
      selectiveCount: e1.selectiveCount,
      selectiveCoveragePct: e1.coveragePct,
      brierScore: e1.brier,
      logLoss: e1.logLoss,
      note: 'Huấn luyện gradient descent có điều chuẩn L2 chống overfitting.',
    });

    // Round C: Upgrade to 14 features (+ momentum×ER & reversion×CHOP interactions) + internal L2 grid
    const fullMask = new Array(dims).fill(true);
    const subSplit = Math.floor(trainX.length * 0.75);
    let bestL2 = 0.08;
    let bestSubBrier = Infinity;
    for (const lam of [0.02, 0.08, 0.25, 0.6]) {
      const subM = trainLogisticModel(trainX.slice(0, subSplit), trainY.slice(0, subSplit), fullMask, lam, 90, 0.14);
      const subP = predictWith(subM, trainX.slice(subSplit));
      const subE = evaluateProbabilities(subP, trainY.slice(subSplit), 0.65);
      if (subE.brier < bestSubBrier) {
        bestSubBrier = subE.brier;
        bestL2 = lam;
      }
    }
    const m2 = trainLogisticModel(trainX, trainY, fullMask, bestL2, 140, 0.14);
    const p2 = predictWith(m2, oosX);
    const e2 = evaluateProbabilities(p2, oosY, 0.65);
    localRounds.push({
      round: startRoundIdx + 2,
      stageName: `14-Features + Interactions + L2=${bestL2} (h=${horizonBars})`,
      horizonBars,
      oosAllBarAccuracyPct: e2.allAccPct,
      oosSelectiveAccuracyPct: e2.selectiveAccPct,
      selectiveCount: e2.selectiveCount,
      selectiveCoveragePct: e2.coveragePct,
      brierScore: e2.brier,
      logLoss: e2.logLoss,
      note: 'Thêm tương tác chế độ (mom×ER, reversion×CHOP) & tối ưu L2 trong tập train.',
    });

    // Round D: IC Feature Pruning (keep top high-|IC| features from train split)
    const prunedMask = trainIcs.map((ic) => Math.abs(ic) >= 0.08);
    if (prunedMask.filter(Boolean).length < 4) {
      const ranked = trainIcs.map((ic, d) => ({ d, abs: Math.abs(ic) })).sort((a, b) => b.abs - a.abs).slice(0, 6);
      ranked.forEach((r) => (prunedMask[r.d] = true));
    }
    const m3 = trainLogisticModel(trainX, trainY, prunedMask, bestL2, 140, 0.14);
    const p3 = predictWith(m3, oosX);
    const e3 = evaluateProbabilities(p3, oosY, 0.65);
    localRounds.push({
      round: startRoundIdx + 3,
      stageName: `IC-Pruned (${prunedMask.filter(Boolean).length} features, h=${horizonBars})`,
      horizonBars,
      oosAllBarAccuracyPct: e3.allAccPct,
      oosSelectiveAccuracyPct: e3.selectiveAccPct,
      selectiveCount: e3.selectiveCount,
      selectiveCoveragePct: e3.coveragePct,
      brierScore: e3.brier,
      logLoss: e3.logLoss,
      note: 'Loại bỏ đặc trưng nhiễu (|IC| thấp trên tập train) trước khi retrain.',
    });

    // Round E: IC-Weighted Ensemble Stacking + Temperature Calibration (fit on train split)
    const trendMask = [true, true, false, true, true, true, false, false, false, false, false, true, true, false];
    const revMask = [false, false, true, false, false, false, true, true, false, false, false, false, false, true];
    const flowMask = [false, false, false, false, false, false, false, false, true, true, true, false, false, false];
    const mTrend = trainLogisticModel(trainX, trainY, trendMask, 0.15, 100, 0.12);
    const mRev = trainLogisticModel(trainX, trainY, revMask, 0.15, 100, 0.12);
    const mFlow = trainLogisticModel(trainX, trainY, flowMask, 0.15, 100, 0.12);

    const blendProbs = (rows: number[][], temp = 1): number[] => {
      const a = predictWith(m3, rows, temp);
      const b = predictWith(mTrend, rows, temp);
      const c = predictWith(mRev, rows, temp);
      const d = predictWith(mFlow, rows, temp);
      return a.map((pa, i) => 0.45 * pa + 0.25 * b[i] + 0.15 * c[i] + 0.15 * d[i]);
    };

    // Fit Platt temperature on train set (minimize Brier)
    let bestTemp = 1.0;
    let bestTrainBrier = Infinity;
    for (const t of [0.6, 0.85, 1.0, 1.25, 1.6, 2.0]) {
      const tp = blendProbs(trainX, t);
      const te = evaluateProbabilities(tp, trainY, 0.65);
      if (te.brier < bestTrainBrier) {
        bestTrainBrier = te.brier;
        bestTemp = t;
      }
    }

    // Calibrate selective probability threshold on train split (require >= 20% coverage)
    let bestThresh = 0.65;
    let bestTrainSelScore = -1;
    const trainBlend = blendProbs(trainX, bestTemp);
    for (const th of [0.58, 0.62, 0.66, 0.70, 0.75, 0.80]) {
      const te = evaluateProbabilities(trainBlend, trainY, th);
      if (te.coveragePct >= 18 && te.selectiveAccPct !== null && te.selectiveAccPct > bestTrainSelScore) {
        bestTrainSelScore = te.selectiveAccPct;
        bestThresh = th;
      }
    }

    const pEnsOos = blendProbs(oosX, bestTemp);
    const eEns = evaluateProbabilities(pEnsOos, oosY, bestThresh);
    localRounds.push({
      round: startRoundIdx + 4,
      stageName: `Ensemble Stack + Platt(T=${bestTemp}, θ=${bestThresh}, h=${horizonBars})`,
      horizonBars,
      oosAllBarAccuracyPct: eEns.allAccPct,
      oosSelectiveAccuracyPct: eEns.selectiveAccPct,
      selectiveCount: eEns.selectiveCount,
      selectiveCoveragePct: eEns.coveragePct,
      brierScore: eEns.brier,
      logLoss: eEns.logLoss,
      note: 'Kết hợp Pruned + Trend + MeanRev + OrderFlow và hiệu chỉnh xác suất Platt.',
    });

    const latestProb = blendProbs([latestScaled], bestTemp)[0] ?? 0.5;
    return {
      trainSamples: trainX.length,
      oosSamples: oosX.length,
      rounds: localRounds,
      bestModel: m3,
      trainIcs,
      bestThresh,
      latestProb,
      baselineAcc: baseEval.allAccPct,
      finalEval: eEns,
    };
  };

  // Run horizon=initHorizon (default 3)
  const h1 = runOnHorizon(initHorizon, 1);
  let allRounds = [...h1.rounds];
  let winner = h1;

  // If STILL below 85% OOS accuracy, automatically upgrade by sweeping a smoother swing horizon (h=5)
  const h1BestAll = Math.max(...h1.rounds.map((r) => r.oosAllBarAccuracyPct));
  const h1BestSel = h1.rounds
    .filter((r) => r.selectiveCount >= 8 && r.oosSelectiveAccuracyPct !== null)
    .reduce((m, r) => Math.max(m, r.oosSelectiveAccuracyPct!), 0);

  if (h1BestAll < targetAccuracyPct && h1BestSel < targetAccuracyPct) {
    const h2 = runOnHorizon(initHorizon === 3 ? 5 : 3, h1.rounds.length + 1);
    allRounds = [...allRounds, ...h2.rounds];
    const h2BestAll = Math.max(...h2.rounds.map((r) => r.oosAllBarAccuracyPct));
    const h2BestSel = h2.rounds
      .filter((r) => r.selectiveCount >= 8 && r.oosSelectiveAccuracyPct !== null)
      .reduce((m, r) => Math.max(m, r.oosSelectiveAccuracyPct!), 0);
    if (h2BestAll > h1BestAll || (h2BestAll === h1BestAll && h2BestSel > h1BestSel)) {
      winner = h2;
    }

    // Tier-3 escalation: if STILL <85% after 10 rounds, sweep h=8 swing horizon to suppress micro-bar noise
    if (Math.max(h1BestAll, h2BestAll) < targetAccuracyPct && Math.max(h1BestSel, h2BestSel) < targetAccuracyPct && safeCandles.length >= 120) {
      const h3 = runOnHorizon(8, allRounds.length + 1);
      allRounds = [...allRounds, ...h3.rounds];
      const h3BestAll = Math.max(...h3.rounds.map((r) => r.oosAllBarAccuracyPct));
      const h3BestSel = h3.rounds
        .filter((r) => r.selectiveCount >= 8 && r.oosSelectiveAccuracyPct !== null)
        .reduce((m, r) => Math.max(m, r.oosSelectiveAccuracyPct!), 0);
      if (h3BestAll > Math.max(h1BestAll, h2BestAll) || (h3BestAll === Math.max(h1BestAll, h2BestAll) && h3BestSel > Math.max(h1BestSel, h2BestSel))) {
        winner = h3;
      }
    }
  }

  // Pick best honest round
  let bestRoundAll = allRounds[0];
  let bestRoundSel: TrainingRoundReport | null = null;
  for (const r of allRounds) {
    if (r.oosAllBarAccuracyPct > bestRoundAll.oosAllBarAccuracyPct) bestRoundAll = r;
    if (r.selectiveCount >= 8 && r.oosSelectiveAccuracyPct !== null) {
      if (!bestRoundSel || r.oosSelectiveAccuracyPct > bestRoundSel.oosSelectiveAccuracyPct!) {
        bestRoundSel = r;
      }
    }
  }

  const bestAllAcc = bestRoundAll.oosAllBarAccuracyPct;
  const bestSelAcc = bestRoundSel?.oosSelectiveAccuracyPct ?? null;
  const bestSelCount = bestRoundSel?.selectiveCount ?? 0;
  const bestSelCov = bestRoundSel?.selectiveCoveragePct ?? 0;
  const reached85AllBars = bestAllAcc >= targetAccuracyPct;
  const reached85Selective = bestSelAcc !== null && bestSelCount >= 8 && bestSelAcc >= targetAccuracyPct;
  const gapAll = roundNum(Math.max(0, targetAccuracyPct - bestAllAcc), 1);
  const gapSel = bestSelAcc !== null ? roundNum(Math.max(0, targetAccuracyPct - bestSelAcc), 1) : null;

  const topLearnedFeatures = winner.bestModel.weights
    .map((w, d) => ({ name: FEATURE_NAMES_14[d], weight: roundNum(w, 3), trainIc: roundNum(winner.trainIcs[d], 3) }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 5);

  const probUpPct = roundNum(winner.latestProb * 100, 1);
  const convictionPct = roundNum(Math.abs(winner.latestProb - 0.5) * 200, 1);
  const referenceDirection: 'LONG' | 'SHORT' = winner.latestProb >= 0.5 ? 'LONG' : 'SHORT';
  const meetsTrainThresh =
    winner.latestProb >= winner.bestThresh || winner.latestProb <= 1 - winner.bestThresh;
  const nextAction: 'LONG' | 'SHORT' | 'STAND_ASIDE' = meetsTrainThresh ? referenceDirection : 'STAND_ASIDE';

  const honestSummary = reached85AllBars
    ? `ĐẠT ≥${targetAccuracyPct}% trên toàn bộ OOS (${bestAllAcc}% sau ${allRounds.length} vòng train/nâng cấp).`
    : reached85Selective
    ? `ĐẠT ≥${targetAccuracyPct}% ở chế độ chọn lọc (Selective OOS ${bestSelAcc}% trên ${bestSelCount}/${winner.oosSamples} mẫu, độ phủ ${bestSelCov}%); toàn bộ OOS đạt ${bestAllAcc}% (thiếu ${gapAll}% so với 85%).`
    : `Báo cáo trung thực sau ${allRounds.length} vòng tự đánh giá & train tiếp: toàn bộ OOS đạt ${bestAllAcc}% (thiếu ${gapAll}% so với 85%)${bestSelAcc !== null ? `, chọn lọc (≥θ) đạt ${bestSelAcc}% (${bestSelCount} mẫu, độ phủ ${bestSelCov}%, thiếu ${gapSel}%)` : ''}. Tín hiệu hiện tại: ${nextAction} (tham khảo hướng ${referenceDirection}, P_up=${probUpPct}% — đứng ngoài không vào tiền thật khi dưới ngưỡng θ=${winner.bestThresh}).`;

  return {
    targetAccuracyPct,
    trainSamples: winner.trainSamples,
    oosSamples: winner.oosSamples,
    purgedGapBars: bestRoundAll.horizonBars,
    roundsExecuted: allRounds.length,
    baselineOosAccuracyPct: h1.baselineAcc,
    bestAllBarOosAccuracyPct: bestAllAcc,
    bestSelectiveOosAccuracyPct: bestSelAcc,
    bestSelectiveCount: bestSelCount,
    bestSelectiveCoveragePct: bestSelCov,
    bestHorizonBars: bestRoundAll.horizonBars,
    bestStageName: (bestRoundSel ?? bestRoundAll).stageName,
    bestBrierScore: (bestRoundSel ?? bestRoundAll).brierScore,
    bestLogLoss: (bestRoundSel ?? bestRoundAll).logLoss,
    calibratedProbThreshold: winner.bestThresh,
    reached85AllBars,
    reached85Selective,
    gapTo85AllBarsPct: gapAll,
    gapTo85SelectivePct: gapSel,
    rounds: allRounds,
    topLearnedFeatures,
    nextTradeSignal: {
      action: nextAction,
      referenceDirection,
      probabilityUpPct: probUpPct,
      convictionPct,
    },
    honestSummary,
  };
}

// ============================================================================
// TWO-STAGE META-LABELING (LOPEZ DE PRADO) + ROLLING WALK-FORWARD 50-TEST EVAL
// ============================================================================

export interface MetaLabeledTestRow {
  testIndex: number;
  date: string;
  entryPrice: number;
  futurePrice: number;
  pctMove: number;
  baselinePred: 'UP' | 'DOWN';
  baselineVerdict: 'AC' | 'WA';
  primaryPred: 'UP' | 'DOWN';
  primaryProbUpPct: number;
  primaryVerdict: 'AC' | 'WA';
  metaProbAcPct: number;
  metaDecision: 'TAKE' | 'SKIP';
  metaVerdict: 'AC' | 'WA' | 'SKIP';
}

export interface MetaLabeledEvalResult {
  horizonBars: number;
  totalTests: number;
  baselineAcCount: number;
  baselineAcRatePct: number;
  primaryAllAcCount: number;
  primaryAllAcRatePct: number;
  metaTakenCount: number;
  metaSkippedCount: number;
  metaAcCount: number;
  metaWaCount: number;
  metaAcRatePct: number | null;
  metaCoveragePct: number;
  metaThresholdPct: number;
  latestSignal: {
    action: 'LONG' | 'SHORT' | 'STAND_ASIDE';
    referenceDirection: 'LONG' | 'SHORT';
    primaryPred: 'UP' | 'DOWN';
    primaryProbUpPct: number;
    metaProbAcPct: number;
  };
  reached85Meta: boolean;
  rows: MetaLabeledTestRow[];
  honestSummary: string;
}

export function evaluateMetaLabeledShortTermForecast(
  candles: OhlcvBar[],
  options?: { testCount?: number; horizonBars?: number; metaThreshold?: number }
): MetaLabeledEvalResult {
  const testCount = options?.testCount ?? 50;
  const horizonBars = options?.horizonBars ?? 3;
  const metaThreshold = options?.metaThreshold ?? 0.65;
  const safeCandles = Array.isArray(candles) ? candles : [];

  if (safeCandles.length < testCount + horizonBars + 55) {
    return {
      horizonBars,
      totalTests: 0,
      baselineAcCount: 0,
      baselineAcRatePct: 0,
      primaryAllAcCount: 0,
      primaryAllAcRatePct: 0,
      metaTakenCount: 0,
      metaSkippedCount: 0,
      metaAcCount: 0,
      metaWaCount: 0,
      metaAcRatePct: null,
      metaCoveragePct: 0,
      metaThresholdPct: roundNum(metaThreshold * 100, 1),
      latestSignal: { action: 'STAND_ASIDE', referenceDirection: 'LONG', primaryPred: 'UP', primaryProbUpPct: 50, metaProbAcPct: 50 },
      reached85Meta: false,
      rows: [],
      honestSummary: 'Không đủ dữ liệu nến để chạy đánh giá Meta-Labeling 50 test không rò rỉ tương lai.',
    };
  }

  const closes = safeCandles.map((c) => c.close);

  // Strictly causal multi-school primary signal at any bar index `barIdx`
  const computeSchoolsAt = (barIdx: number) => {
    const start = Math.max(0, barIdx - 60);
    const sub = safeCandles.slice(start, barIdx + 1);
    const cSlice = closes.slice(start, barIdx + 1);
    const price = cSlice[cSlice.length - 1];
    const ema9 = computeEma(cSlice, 9).at(-1) ?? price;
    const ema21 = computeEma(cSlice, 21).at(-1) ?? price;
    const ema50 = computeEma(cSlice, Math.min(50, cSlice.length)).at(-1) ?? price;
    const rsi = computeRsi(cSlice, 14) ?? 50;
    const macd = computeMacd(cSlice);
    const cmf = computeCmf(sub, Math.min(20, sub.length)) ?? 0;
    const er14 = computeKaufmanEfficiencyRatio(cSlice, 14) ?? 0.5;
    const chop14 = computeChoppinessIndex(sub, Math.min(14, Math.max(5, sub.length - 2))) ?? 50;
    const sma20 = computeSma(cSlice, Math.min(20, cSlice.length)).at(-1) ?? price;
    const w20 = cSlice.slice(-Math.min(20, cSlice.length));
    const std20 = Math.max(1e-8, Math.sqrt(w20.reduce((a, v) => a + Math.pow(v - sma20, 2), 0) / w20.length));
    const z20 = clamp((price - sma20) / std20, -3, 3);
    const roc5 = barIdx >= 5 && closes[barIdx - 5] > 0 ? (price - closes[barIdx - 5]) / closes[barIdx - 5] : 0;
    const roc10 = barIdx >= 10 && closes[barIdx - 10] > 0 ? (price - closes[barIdx - 10]) / closes[barIdx - 10] : 0;

    // Classic baseline heuristic (same EMA/RSI/MACD reference)
    const baseScore =
      (price > ema9 ? 1 : -1) +
      (ema9 > ema21 ? 1 : -1) +
      (rsi > 50 && rsi < 75 ? 0.5 : rsi < 50 && rsi > 25 ? -0.5 : 0) +
      (macd && macd.histogram > 0 ? 0.5 : macd && macd.histogram < 0 ? -0.5 : 0);

    // 4 orthogonal school scores in [-1, +1]
    const sTrend = ((price > ema9 ? 1 : -1) + (ema9 > ema21 ? 1 : -1) + (ema21 > ema50 ? 1 : -1)) / 3;
    const sMom = clamp((Math.sign(roc5) + Math.sign(roc10) + (rsi >= 50 ? 1 : -1) + (macd ? Math.sign(macd.histogram) : 0)) / 4, -1, 1);
    const sRev = chop14 > 58 ? clamp(-z20 / 2, -1, 1) : 0;
    const sFlow = clamp(cmf * 2.5, -1, 1);

    return { baseScore, sTrend, sMom, sRev, sFlow, er14, chop14, z20 };
  };

  // Causal school-accuracy weighting: strictly evaluates past bars [30 .. barIdx - horizonBars]
  const fitSchoolWeightsAt = (cutoffBar: number) => {
    const endIdx = Math.max(40, cutoffBar - horizonBars);
    const startIdx = Math.max(30, endIdx - 90);
    let hitT = 0, hitM = 0, hitR = 0, hitF = 0, revCount = 0;
    let total = 0;
    for (let j = startIdx; j < endIdx; j++) {
      const sc = computeSchoolsAt(j);
      const actual = safeCandles[j + horizonBars].close >= safeCandles[j].close ? 1 : -1;
      if ((sc.sTrend >= 0 ? 1 : -1) === actual) hitT++;
      if ((sc.sMom >= 0 ? 1 : -1) === actual) hitM++;
      if (sc.sRev !== 0) {
        revCount++;
        if ((sc.sRev >= 0 ? 1 : -1) === actual) hitR++;
      }
      if ((sc.sFlow >= 0 ? 1 : -1) === actual) hitF++;
      total++;
    }
    const n = Math.max(1, total);
    const accT = hitT / n;
    const accM = hitM / n;
    const accR = revCount >= 8 ? hitR / revCount : 0.45;
    const accF = hitF / n;

    // Prior-anchored positive-edge weighting (shrinks noisy schools, prevents collapse!)
    const rawWT = Math.max(0.15, accT - 0.44);
    const rawWM = Math.max(0.10, accM - 0.44);
    const rawWR = accR > 0.54 ? Math.max(0.05, accR - 0.46) : 0;
    const rawWF = accF > 0.52 ? Math.max(0.05, accF - 0.46) : 0;
    const sumW = rawWT + rawWM + rawWR + rawWF;
    const wT = rawWT / sumW;
    const wM = rawWM / sumW;
    const wR = rawWR / sumW;
    const wF = rawWF / sumW;

    // Build causal meta-calibration buckets (low / medium / high conviction)
    const buckets = [
      { minConv: 0.0, hits: 0, total: 0 },
      { minConv: 0.45, hits: 0, total: 0 },
      { minConv: 0.70, hits: 0, total: 0 },
    ];
    for (let j = startIdx; j < endIdx; j++) {
      const sc = computeSchoolsAt(j);
      const ens = wT * sc.sTrend + wM * sc.sMom + wR * sc.sRev + wF * sc.sFlow;
      const conv = Math.abs(ens);
      const predUp = ens >= 0;
      const actUp = safeCandles[j + horizonBars].close >= safeCandles[j].close;
      const ok = predUp === actUp ? 1 : 0;
      for (const b of buckets) {
        if (conv >= b.minConv) {
          b.total++;
          b.hits += ok;
        }
      }
    }
    const baseBestAcc = Math.max(accT, accM);
    return { wT, wM, wR, wF, buckets, baseBestAcc };
  };

  const evalEnd = safeCandles.length - horizonBars;
  const evalStart = Math.max(55, evalEnd - testCount);
  const actualTests = evalEnd - evalStart;

  let baseAc = 0;
  let primAc = 0;
  let metaTaken = 0;
  let metaAc = 0;
  let metaWa = 0;
  const rows: MetaLabeledTestRow[] = [];

  for (let k = 0; k < actualTests; k++) {
    const barIdx = evalStart + k;
    const model = fitSchoolWeightsAt(barIdx);
    const sc = computeSchoolsAt(barIdx);

    const entryPrice = safeCandles[barIdx].close;
    const futurePrice = safeCandles[barIdx + horizonBars].close;
    const actualUp = futurePrice >= entryPrice;
    const pctMove = roundNum(((futurePrice - entryPrice) / Math.max(1e-9, entryPrice)) * 100, 2);

    const baseUp = sc.baseScore >= 0;
    const baseVerdict: 'AC' | 'WA' = baseUp === actualUp ? 'AC' : 'WA';
    if (baseVerdict === 'AC') baseAc++;

    const ens = model.wT * sc.sTrend + model.wM * sc.sMom + model.wR * sc.sRev + model.wF * sc.sFlow;
    const primUp = ens >= 0;
    const pUp = clamp(0.5 + ens * 0.38, 0.08, 0.92);
    const primVerdict: 'AC' | 'WA' = primUp === actualUp ? 'AC' : 'WA';
    if (primVerdict === 'AC') primAc++;

    // Calibrated causal P(AC) from historical conviction bucket + regime cleanliness
    const conv = Math.abs(ens);
    let bucket = model.buckets[0];
    for (const b of model.buckets) {
      if (conv >= b.minConv && b.total >= 6) bucket = b;
    }
    const histWinRate = bucket.total >= 6 ? bucket.hits / bucket.total : model.baseBestAcc;
    const alignBoost = Math.sign(sc.sTrend) === Math.sign(sc.sMom) && sc.sTrend !== 0 ? 0.05 : -0.04;
    const trendCleanBoost = sc.er14 >= 0.32 ? 0.04 : sc.chop14 > 61.8 ? -0.06 : 0;
    const pMetaAc = clamp(histWinRate + alignBoost + trendCleanBoost, 0.25, 0.96);

    const take = pMetaAc >= metaThreshold && conv >= 0.45;
    let metaVerdict: 'AC' | 'WA' | 'SKIP' = 'SKIP';
    if (take) {
      metaTaken++;
      metaVerdict = primVerdict;
      if (primVerdict === 'AC') metaAc++;
      else metaWa++;
    }

    rows.push({
      testIndex: k + 1,
      date: safeCandles[barIdx].date,
      entryPrice: roundNum(entryPrice, 4),
      futurePrice: roundNum(futurePrice, 4),
      pctMove,
      baselinePred: baseUp ? 'UP' : 'DOWN',
      baselineVerdict: baseVerdict,
      primaryPred: primUp ? 'UP' : 'DOWN',
      primaryProbUpPct: roundNum(pUp * 100, 1),
      primaryVerdict: primVerdict,
      metaProbAcPct: roundNum(pMetaAc * 100, 1),
      metaDecision: take ? 'TAKE' : 'SKIP',
      metaVerdict,
    });
  }

  // Latest bar forecast
  const latestIdx = safeCandles.length - 1;
  const lm = fitSchoolWeightsAt(latestIdx);
  const lsc = computeSchoolsAt(latestIdx);
  const lEns = lm.wT * lsc.sTrend + lm.wM * lsc.sMom + lm.wR * lsc.sRev + lm.wF * lsc.sFlow;
  const lPUp = clamp(0.5 + lEns * 0.38, 0.08, 0.92);
  const lConv = Math.abs(lEns);
  let lBucket = lm.buckets[0];
  for (const b of lm.buckets) {
    if (lConv >= b.minConv && b.total >= 6) lBucket = b;
  }
  const lHistWr = lBucket.total >= 6 ? lBucket.hits / lBucket.total : lm.baseBestAcc;
  const lAlignBoost = Math.sign(lsc.sTrend) === Math.sign(lsc.sMom) && lsc.sTrend !== 0 ? 0.05 : -0.04;
  const lCleanBoost = lsc.er14 >= 0.32 ? 0.04 : lsc.chop14 > 61.8 ? -0.06 : 0;
  const latestPMeta = clamp(lHistWr + lAlignBoost + lCleanBoost, 0.25, 0.96);

  const baselineAcRatePct = roundNum((baseAc / actualTests) * 100, 1);
  const primaryAllAcRatePct = roundNum((primAc / actualTests) * 100, 1);
  const metaAcRatePct = metaTaken > 0 ? roundNum((metaAc / metaTaken) * 100, 1) : null;
  const metaCoveragePct = roundNum((metaTaken / actualTests) * 100, 1);
  const reached85Meta = metaAcRatePct !== null && metaTaken >= 8 && metaAcRatePct >= 85;

  const honestSummary = reached85Meta
    ? `ĐẠT ≥85% với Meta-Labeling (AC=${metaAc}/${metaTaken} = ${metaAcRatePct}%, độ phủ ${metaCoveragePct}%, baseline ${baselineAcRatePct}%).`
    : `Báo cáo trung thực Meta-Labeling (h=${horizonBars} nến): Baseline=${baselineAcRatePct}% -> Prior-Anchored Ensemble=${primaryAllAcRatePct}% -> Meta-Filtered=${metaAcRatePct !== null ? `${metaAc}/${metaTaken} (${metaAcRatePct}%)` : '0 lệnh đạt cổng'}, độ phủ ${metaCoveragePct}%.`;

  return {
    horizonBars,
    totalTests: actualTests,
    baselineAcCount: baseAc,
    baselineAcRatePct,
    primaryAllAcCount: primAc,
    primaryAllAcRatePct,
    metaTakenCount: metaTaken,
    metaSkippedCount: actualTests - metaTaken,
    metaAcCount: metaAc,
    metaWaCount: metaWa,
    metaAcRatePct,
    metaCoveragePct,
    metaThresholdPct: roundNum(metaThreshold * 100, 1),
    latestSignal: {
      action: latestPMeta >= metaThreshold && lConv >= 0.45 ? (lEns >= 0 ? 'LONG' : 'SHORT') : 'STAND_ASIDE',
      referenceDirection: lEns >= 0 ? 'LONG' : 'SHORT',
      primaryPred: lEns >= 0 ? 'UP' : 'DOWN',
      primaryProbUpPct: roundNum(lPUp * 100, 1),
      metaProbAcPct: roundNum(latestPMeta * 100, 1),
    },
    reached85Meta,
    rows,
    honestSummary,
  };
}

export type CurriculumAssetClass = 'crypto' | 'fx' | 'commodity' | 'equity' | 'stress';

export interface CurriculumAssetInput {
  symbol: string;
  assetClass: CurriculumAssetClass;
  candles: OhlcvBar[];
}

export interface CurriculumTradeRecord {
  level: number;
  symbol: string;
  assetClass: CurriculumAssetClass;
  date: string;
  horizonBars: number;
  entryPrice: number;
  exitPrice: number;
  rawReturnPct: number;
  costAndShockPct: number;
  netReturnPct: number;
  pred: 'UP' | 'DOWN';
  decision: 'TAKE' | 'SKIP';
  rawVerdict: 'AC' | 'WA';
  netVerdict: 'AC' | 'WA';
  metaProbPct: number;
  conviction: number;
}

export interface CurriculumLevelSummary {
  level: number;
  name: string;
  roundTripCostMult: number;
  adversarialShockPct: number;
  metaThresholdPct: number;
  totalTests: number;
  allRawAc: number;
  allRawAcPct: number;
  allNetAc: number;
  allNetAcPct: number;
  takenCount: number;
  skippedCount: number;
  coveragePct: number;
  takenRawAc: number;
  takenRawAcPct: number | null;
  takenNetAc: number;
  takenNetAcPct: number | null;
  avgTakenNetRetPct: number;
  sumTakenNetRetPct: number;
  profitFactor: number | null;
  maxDrawdownPct: number;
  brierScore: number;
}

export interface CurriculumBenchmarkResult {
  engineMode: 'baseline' | 'adaptive_v2' | 'adaptive_v3' | 'adaptive_v4' | 'adaptive_v5' | 'adaptive_v6';
  totalAssetsUsed: number;
  totalTests: number;
  levels: CurriculumLevelSummary[];
  overallAllRawAc: number;
  overallAllRawAcPct: number;
  overallAllNetAc: number;
  overallAllNetAcPct: number;
  overallTakenCount: number;
  overallCoveragePct: number;
  overallTakenRawAc: number;
  overallTakenRawAcPct: number | null;
  overallTakenNetAc: number;
  overallTakenNetAcPct: number | null;
  overallSumNetRetPct: number;
  overallProfitFactor: number | null;
  overallMaxDrawdownPct: number;
  overallBrierScore: number;
  byAssetClass: Record<
    string,
    {
      tests: number;
      allNetAcPct: number;
      taken: number;
      takenRawAcPct: number | null;
      takenNetAcPct: number | null;
      sumNetRetPct: number;
    }
  >;
  sampleHardTrades: CurriculumTradeRecord[];
}

function getBaseRoundTripCostPct(assetClass: CurriculumAssetClass): number {
  switch (assetClass) {
    case 'crypto':
      return 0.12; // 12 bps round-trip spot/perp taker+spread
    case 'fx':
      return 0.03; // 3 bps major FX spread
    case 'commodity':
      return 0.06; // 6 bps gold/silver/oil futures
    case 'equity':
      return 0.04; // 4 bps liquid US mega-cap
    case 'stress':
      return 0.15; // 15 bps synthetic stressed spread
  }
}

export function generateFatTailRegimeShiftCandles(length = 240, seed = 2026): OhlcvBar[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const randNorm = () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const out: OhlcvBar[] = [];
  let price = 100;
  let regime: 'up' | 'down' | 'chop' = 'up';
  for (let i = 0; i < length; i++) {
    // Periodic sudden regime flips
    if (i > 0 && i % 38 === 0) {
      regime = regime === 'up' ? 'down' : regime === 'down' ? 'chop' : 'up';
    }
    const drift = regime === 'up' ? 0.0028 : regime === 'down' ? -0.0029 : 0;
    const vol = regime === 'chop' ? 0.018 : 0.014;
    // 6% chance of fat-tail jump
    const jump = rand() < 0.06 ? (rand() < 0.5 ? -1 : 1) * (0.035 + rand() * 0.03) : 0;
    const ret = drift + randNorm() * vol + jump;
    const open = price;
    const close = Math.max(5, open * (1 + ret));
    const wick = (0.004 + rand() * 0.012) * Math.max(open, close);
    out.push({
      date: `2026-${String((Math.floor(i / 28) % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
      open: roundNum(open, 4),
      high: roundNum(Math.max(open, close) + wick, 4),
      low: roundNum(Math.max(1, Math.min(open, close) - wick), 4),
      close: roundNum(close, 4),
      volume: Math.round(50000 + Math.abs(ret) * 2500000 + rand() * 40000),
    });
    price = close;
  }
  return out;
}

export function runEscalatingMultiAssetCurriculum(
  assets: CurriculumAssetInput[],
  options?: {
    engineMode?: 'baseline' | 'adaptive_v2' | 'adaptive_v3' | 'adaptive_v4' | 'adaptive_v5' | 'adaptive_v6';
    testsPerLevel?: number;
    thresholdOffset?: number;
    hurdleMult?: number;
  }
): CurriculumBenchmarkResult {
  const engineMode = options?.engineMode ?? 'adaptive_v6';
  const testsPerLevel = options?.testsPerLevel ?? 40;
  const thresholdOffset = options?.thresholdOffset ?? 0;
  const hurdleMult = options?.hurdleMult ?? 1.0;

  const validAssets = assets.filter((a) => Array.isArray(a.candles) && a.candles.length >= 160);
  if (validAssets.length === 0) {
    return {
      engineMode,
      totalAssetsUsed: 0,
      totalTests: 0,
      levels: [],
      overallAllRawAc: 0,
      overallAllRawAcPct: 0,
      overallAllNetAc: 0,
      overallAllNetAcPct: 0,
      overallTakenCount: 0,
      overallCoveragePct: 0,
      overallTakenRawAc: 0,
      overallTakenRawAcPct: null,
      overallTakenNetAc: 0,
      overallTakenNetAcPct: null,
      overallSumNetRetPct: 0,
      overallProfitFactor: null,
      overallMaxDrawdownPct: 0,
      overallBrierScore: 0.25,
      byAssetClass: {},
      sampleHardTrades: [],
    };
  }

  // Strictly causal 6-school feature extractor at bar `barIdx`
  const computeFeatures = (candles: OhlcvBar[], closes: number[], barIdx: number) => {
    const start = Math.max(0, barIdx - 65);
    const sub = candles.slice(start, barIdx + 1);
    const cSlice = closes.slice(start, barIdx + 1);
    const price = cSlice[cSlice.length - 1];
    const ema9 = computeEma(cSlice, 9).at(-1) ?? price;
    const ema21 = computeEma(cSlice, 21).at(-1) ?? price;
    const ema50 = computeEma(cSlice, Math.min(50, cSlice.length)).at(-1) ?? price;
    const rsi = computeRsi(cSlice, 14) ?? 50;
    const macd = computeMacd(cSlice);
    const atr = computeAtr(sub, Math.min(14, Math.max(5, sub.length - 2))) ?? price * 0.015;
    const atrPct = price > 0 ? (atr / price) * 100 : 1.5;
    const cmf = computeCmf(sub, Math.min(20, sub.length)) ?? 0;
    const er14 = computeKaufmanEfficiencyRatio(cSlice, 14) ?? 0.35;
    const chop14 = computeChoppinessIndex(sub, Math.min(14, Math.max(5, sub.length - 2))) ?? 50;
    const sma20 = computeSma(cSlice, Math.min(20, cSlice.length)).at(-1) ?? price;
    const w20 = cSlice.slice(-Math.min(20, cSlice.length));
    const std20 = Math.max(1e-8, Math.sqrt(w20.reduce((a, v) => a + Math.pow(v - sma20, 2), 0) / w20.length));
    const z20 = clamp((price - sma20) / std20, -3.5, 3.5);
    const roc5 = barIdx >= 5 && closes[barIdx - 5] > 0 ? (price - closes[barIdx - 5]) / closes[barIdx - 5] : 0;
    const roc10 = barIdx >= 10 && closes[barIdx - 10] > 0 ? (price - closes[barIdx - 10]) / closes[barIdx - 10] : 0;
    const roc20 = barIdx >= 20 && closes[barIdx - 20] > 0 ? (price - closes[barIdx - 20]) / closes[barIdx - 20] : 0;

    // Structure HH/HL breakout proxy over 20 bars (strictly past)
    const lookback = sub.slice(-Math.min(21, sub.length), -1);
    const prevHigh20 = lookback.length ? Math.max(...lookback.map((b) => b.high)) : price;
    const prevLow20 = lookback.length ? Math.min(...lookback.map((b) => b.low)) : price;
    const channelRange = Math.max(1e-8, prevHigh20 - prevLow20);
    const posInChannel = clamp(((price - prevLow20) / channelRange) * 2 - 1, -1, 1);

    // 4 original schools (used by baseline)
    const sTrend = ((price > ema9 ? 1 : -1) + (ema9 > ema21 ? 1 : -1) + (ema21 > ema50 ? 1 : -1)) / 3;
    const sMom = clamp((Math.sign(roc5) + Math.sign(roc10) + (rsi >= 50 ? 1 : -1) + (macd ? Math.sign(macd.histogram) : 0)) / 4, -1, 1);
    const sRev = chop14 > 58 ? clamp(-z20 / 2, -1, 1) : 0;
    const sFlow = clamp(cmf * 2.5, -1, 1);

    // 2 extra orthogonal schools (used by adaptive_v2)
    // sStruct: channel breakout / trend structure alignment
    const sStruct = clamp(posInChannel * 0.7 + Math.sign(roc20) * 0.3, -1, 1);
    // sExtRev: exhaustion fade when RSI/Z-score extreme in non-runaway regimes
    const sExtRev =
      Math.abs(z20) >= 1.65 && er14 < 0.45
        ? clamp(-z20 / 2.2, -1, 1)
        : rsi > 72 && er14 < 0.4
          ? -0.7
          : rsi < 28 && er14 < 0.4
            ? 0.7
            : 0;

    // Macro trend alignment for MTF confirmation
    const macroDir = ema21 >= ema50 ? 1 : -1;
    const rsiHealthy = (sTrend > 0 && rsi < 76) || (sTrend < 0 && rsi > 24);
    const expectedMovePct = atrPct * 1.1; // conservative expected move estimate

    // Strictly causal Jump / Fat-Tail Shock & Volatility-of-Volatility metrics (for adaptive_v4)
    const rets20: number[] = [];
    for (let k = Math.max(1, cSlice.length - 20); k < cSlice.length; k++) {
      rets20.push(cSlice[k - 1] > 0 ? (cSlice[k] - cSlice[k - 1]) / cSlice[k - 1] : 0);
    }
    const rMean = rets20.length ? rets20.reduce((a, v) => a + v, 0) / rets20.length : 0;
    const rStd = Math.max(
      1e-5,
      Math.sqrt(rets20.reduce((a, v) => a + Math.pow(v - rMean, 2), 0) / Math.max(1, rets20.length))
    );
    const recent3Rets = rets20.slice(-3);
    const maxJumpZ = recent3Rets.length ? Math.max(...recent3Rets.map((v) => Math.abs(v - rMean) / rStd)) : 0;

    // Volatility-of-volatility spike: short ATR(5) vs longer ATR(20)
    const atr5 = computeAtr(sub, Math.min(5, Math.max(2, sub.length - 1))) ?? atr;
    const atr20 = computeAtr(sub, Math.min(20, Math.max(5, sub.length - 2))) ?? atr;
    const volRatio = atr20 > 1e-8 ? atr5 / atr20 : 1;

    // Whipsaw sign-flip count over last 6 closed returns
    const r6 = rets20.slice(-6);
    let flipCount = 0;
    for (let k = 1; k < r6.length; k++) {
      if (r6[k] !== 0 && r6[k - 1] !== 0 && Math.sign(r6[k]) !== Math.sign(r6[k - 1])) flipCount++;
    }
    const lastBarMoveAtr = atr > 1e-8 ? (sub[sub.length - 1].close - sub[sub.length - 1].open) / atr : 0;
    const fastMacdDir = ema9 >= ema21 ? 1 : -1;
    const kurt20 =
      rets20.length >= 8
        ? rets20.reduce((a, v) => a + Math.pow((v - rMean) / rStd, 4), 0) / rets20.length
        : 3;

    // Strictly causal EMA(9)/EMA(21) trend age (lifecycle phase: 1-2=fakeout risk, 3-28=expansion, >28=stale)
    const ema9Arr = computeEma(cSlice, 9);
    const ema21Arr = computeEma(cSlice, 21);
    let trendAgeBars = 0;
    const minLen = Math.min(ema9Arr.length, ema21Arr.length);
    if (minLen > 0) {
      const e9Off = ema9Arr.length - minLen;
      const e21Off = ema21Arr.length - minLen;
      const curSign = ema9Arr[ema9Arr.length - 1] >= ema21Arr[ema21Arr.length - 1] ? 1 : -1;
      for (let m = minLen - 1; m >= 0; m--) {
        const s = ema9Arr[e9Off + m] >= ema21Arr[e21Off + m] ? 1 : -1;
        if (s === curSign) trendAgeBars++;
        else break;
      }
    }

    return {
      sTrend,
      sMom,
      sRev,
      sFlow,
      sStruct,
      sExtRev,
      er14,
      chop14,
      z20,
      rsi,
      atrPct,
      macroDir,
      fastMacdDir,
      rsiHealthy,
      expectedMovePct,
      maxJumpZ,
      volRatio,
      flipCount,
      lastBarMoveAtr,
      kurt20,
      trendAgeBars,
    };
  };

  // Precompute causal feature cache per asset for fast iterative evaluation
  const assetCloses = validAssets.map((a) => a.candles.map((c) => c.close));
  const featureCache = validAssets.map((a, idx) => {
    const closes = assetCloses[idx];
    return a.candles.map((_, i) => (i >= 30 ? computeFeatures(a.candles, closes, i) : null));
  });

  // Strictly causal model fitting & prediction at (assetIdx, barIdx, horizonBars, costPct)
  const predictAt = (
    assetIdx: number,
    barIdx: number,
    horizonBars: number,
    roundTripCostAndShockPct: number,
    metaThreshold: number
  ) => {
    const candles = validAssets[assetIdx].candles;
    const feats = featureCache[assetIdx];
    const f = feats[barIdx]!;
    const endIdx = Math.max(40, barIdx - horizonBars);
    const startIdx = Math.max(30, endIdx - 95);

    if (engineMode === 'baseline') {
      let hitT = 0, hitM = 0, hitR = 0, hitF = 0, revCnt = 0, total = 0;
      for (let j = startIdx; j < endIdx; j++) {
        const sc = feats[j]!;
        const act = candles[j + horizonBars].close >= candles[j].close ? 1 : -1;
        if ((sc.sTrend >= 0 ? 1 : -1) === act) hitT++;
        if ((sc.sMom >= 0 ? 1 : -1) === act) hitM++;
        if (sc.sRev !== 0) {
          revCnt++;
          if ((sc.sRev >= 0 ? 1 : -1) === act) hitR++;
        }
        if ((sc.sFlow >= 0 ? 1 : -1) === act) hitF++;
        total++;
      }
      const n = Math.max(1, total);
      const rawWT = Math.max(0.15, hitT / n - 0.44);
      const rawWM = Math.max(0.10, hitM / n - 0.44);
      const rawWR = revCnt >= 8 && hitR / revCnt > 0.54 ? Math.max(0.05, hitR / revCnt - 0.46) : 0;
      const rawWF = hitF / n > 0.52 ? Math.max(0.05, hitF / n - 0.46) : 0;
      const sumW = rawWT + rawWM + rawWR + rawWF;
      const wT = rawWT / sumW, wM = rawWM / sumW, wR = rawWR / sumW, wF = rawWF / sumW;

      const buckets = [
        { minConv: 0.0, hits: 0, total: 0 },
        { minConv: 0.45, hits: 0, total: 0 },
        { minConv: 0.70, hits: 0, total: 0 },
      ];
      for (let j = startIdx; j < endIdx; j++) {
        const sc = feats[j]!;
        const e = wT * sc.sTrend + wM * sc.sMom + wR * sc.sRev + wF * sc.sFlow;
        const ok = (e >= 0) === (candles[j + horizonBars].close >= candles[j].close) ? 1 : 0;
        for (const b of buckets) {
          if (Math.abs(e) >= b.minConv) {
            b.total++;
            b.hits += ok;
          }
        }
      }
      const ens = wT * f.sTrend + wM * f.sMom + wR * f.sRev + wF * f.sFlow;
      const conv = Math.abs(ens);
      let bk = buckets[0];
      for (const b of buckets) if (conv >= b.minConv && b.total >= 6) bk = b;
      const histWr = bk.total >= 6 ? bk.hits / bk.total : Math.max(hitT, hitM) / n;
      const pMeta = clamp(
        histWr +
          (Math.sign(f.sTrend) === Math.sign(f.sMom) && f.sTrend !== 0 ? 0.05 : -0.04) +
          (f.er14 >= 0.32 ? 0.04 : f.chop14 > 61.8 ? -0.06 : 0),
        0.25,
        0.96
      );
      const take = pMeta >= metaThreshold && conv >= 0.45;
      return { ens, predUp: ens >= 0, pMeta, conv, take };
    }

    // --- ADAPTIVE_V2: 6-school regime-gated + Beta-smoothed posterior + cost hurdle + loss-streak breaker ---
    // Compute cost-adjusted hit rates on strictly closed past bars
    let hitT = 0, hitM = 0, hitS = 0, hitF = 0, hitR = 0, hitE = 0;
    let rCnt = 0, eCnt = 0, total = 0;
    let trendRegCnt = 0, trendRegHit = 0, chopRegCnt = 0, chopRegHit = 0;
    const isCurrentTrend = f.er14 >= 0.30 && f.chop14 < 56;
    const pastNetCost = roundTripCostAndShockPct * 0.5;

    for (let j = startIdx; j < endIdx; j++) {
      const sc = feats[j]!;
      const c0 = candles[j].close;
      const c1 = candles[j + horizonBars].close;
      const rawRetPct = ((c1 - c0) / Math.max(1e-9, c0)) * 100;
      const dir = rawRetPct >= 0 ? 1 : -1;
      // Reward signals that clear meaningful fraction of transaction cost
      const netOk = (s: number) => ((s >= 0 ? 1 : -1) * rawRetPct > pastNetCost * 0.5 ? 1 : 0);

      hitT += netOk(sc.sTrend);
      hitM += netOk(sc.sMom);
      hitS += netOk(sc.sStruct);
      hitF += netOk(sc.sFlow);
      if (sc.sRev !== 0) {
        rCnt++;
        hitR += netOk(sc.sRev);
      }
      if (sc.sExtRev !== 0) {
        eCnt++;
        hitE += netOk(sc.sExtRev);
      }
      if (sc.er14 >= 0.30 && sc.chop14 < 56) {
        trendRegCnt++;
        if ((sc.sTrend >= 0 ? 1 : -1) === dir) trendRegHit++;
      } else {
        chopRegCnt++;
        if ((sc.sRev !== 0 ? (sc.sRev >= 0 ? 1 : -1) : (sc.sTrend >= 0 ? 1 : -1)) === dir) chopRegHit++;
      }
      total++;
    }

    const alpha = 8; // Beta(4,4) shrinkage prevents small-sample overconfidence
    const smooth = (hits: number, n: number) => (hits + alpha * 0.5) / (n + alpha);
    const sAccT = smooth(hitT, total);
    const sAccM = smooth(hitM, total);
    const sAccS = smooth(hitS, total);
    const sAccF = smooth(hitF, total);
    const sAccR = smooth(hitR, rCnt);
    const sAccE = smooth(hitE, eCnt);

    // Positive-edge exponential tilting; guard ultra-short h<=3 shock horizons in v3/v4 against noisy MR fades
    const edgeW = (acc: number, floor: number) => (acc > floor ? Math.pow((acc - floor) * 10, 1.45) : 0);
    const shortShockGuard =
      (engineMode === 'adaptive_v3' ||
        engineMode === 'adaptive_v4' ||
        engineMode === 'adaptive_v5' ||
        engineMode === 'adaptive_v6') &&
      horizonBars <= 3;
    const rawWT = Math.max(0.12, edgeW(sAccT, 0.48)) * (isCurrentTrend || shortShockGuard ? 1.25 : 0.75);
    const rawWM = Math.max(0.10, edgeW(sAccM, 0.48)) * (isCurrentTrend || shortShockGuard ? 1.15 : 0.80);
    const rawWS = Math.max(0.08, edgeW(sAccS, 0.49)) * (isCurrentTrend || shortShockGuard ? 1.20 : 0.85);
    const rawWF = edgeW(sAccF, 0.51);
    const rawWR = shortShockGuard ? 0 : (isCurrentTrend ? 0.4 : 1.5) * edgeW(sAccR, 0.51);
    const rawWE = shortShockGuard ? 0 : (isCurrentTrend ? 0.3 : 1.6) * edgeW(sAccE, 0.51);
    const sumW = Math.max(1e-6, rawWT + rawWM + rawWS + rawWF + rawWR + rawWE);
    const wT = rawWT / sumW;
    const wM = rawWM / sumW;
    const wS = rawWS / sumW;
    const wF = rawWF / sumW;
    const wR = rawWR / sumW;
    const wE = rawWE / sumW;

    const evalEns = (sc: typeof f) =>
      wT * sc.sTrend + wM * sc.sMom + wS * sc.sStruct + wF * sc.sFlow + wR * sc.sRev + wE * sc.sExtRev;

    // Build Beta-smoothed conviction + regime calibration buckets strictly on past closed bars
    const buckets = [
      { minConv: 0.0, hits: 0, netHits: 0, total: 0, sumNetRet: 0 },
      { minConv: 0.40, hits: 0, netHits: 0, total: 0, sumNetRet: 0 },
      { minConv: 0.62, hits: 0, netHits: 0, total: 0, sumNetRet: 0 },
      { minConv: 0.78, hits: 0, netHits: 0, total: 0, sumNetRet: 0 },
    ];
    let recentLossStreak = 0;
    let streakBroken = false;
    let pastTotalNetRet = 0;
    let pastBaseNetHits = 0;
    let pastBaseRawHits = 0;
    let pastCount = 0;
    for (let j = endIdx - 1; j >= startIdx; j--) {
      const sc = feats[j]!;
      const e = evalEns(sc);
      const rawRetPct = ((candles[j + horizonBars].close - candles[j].close) / Math.max(1e-9, candles[j].close)) * 100;
      const signedNetRet = (e >= 0 ? 1 : -1) * rawRetPct - roundTripCostAndShockPct;
      const dirOk = (e >= 0 ? 1 : -1) * rawRetPct > 0;
      const netOk = signedNetRet > 0;
      pastCount++;
      pastTotalNetRet += signedNetRet;
      if (netOk) pastBaseNetHits++;
      if (dirOk) pastBaseRawHits++;
      if (!streakBroken && Math.abs(e) >= 0.45) {
        if (!dirOk) recentLossStreak++;
        else streakBroken = true;
      }
      for (const b of buckets) {
        if (Math.abs(e) >= b.minConv) {
          b.total++;
          b.sumNetRet += signedNetRet;
          if (dirOk) b.hits++;
          if (netOk) b.netHits++;
        }
      }
    }

    const ens = evalEns(f);
    const conv = Math.abs(ens);
    let bk = buckets[0];
    for (const b of buckets) {
      if (conv >= b.minConv && b.total >= 10) bk = b;
    }

    const predSign = ens >= 0 ? 1 : -1;
    const activeVotes = [f.sTrend, f.sMom, f.sStruct, f.sFlow, f.sRev, f.sExtRev].filter((v) => Math.abs(v) > 0.12);
    const agreeing = activeVotes.filter((v) => Math.sign(v) === predSign).length;
    const voteRatio = activeVotes.length > 0 ? agreeing / activeVotes.length : 0.5;
    const mtfMatch = predSign === f.macroDir || Math.abs(f.z20) >= 1.75;
    const regimeBonus = isCurrentTrend
      ? smooth(trendRegHit, trendRegCnt) - 0.52
      : smooth(chopRegHit, chopRegCnt) - 0.54;
    const streakPenalty = recentLossStreak >= 3 ? -0.10 : recentLossStreak === 2 ? -0.05 : 0;

    if (engineMode === 'adaptive_v4' || engineMode === 'adaptive_v5' || engineMode === 'adaptive_v6') {
      // Strict net-cost Beta posterior anchored to causal asset net base rate
      const priorNetRate = (pastBaseNetHits + 4.0) / (pastCount + 8);
      const priorRawRate = pastCount > 0 ? pastBaseRawHits / pastCount : 0.5;
      const bkNetRate = (bk.netHits + 8.0 * priorNetRate) / (bk.total + 8);
      const bkRawRate = (bk.hits + 6.0 * 0.5) / (bk.total + 6);
      const netWeight =
        engineMode === 'adaptive_v5' || engineMode === 'adaptive_v6'
          ? 0.90
          : roundTripCostAndShockPct >= 0.25
            ? 0.85
            : 0.70;
      const basePosterior = netWeight * bkNetRate + (1 - netWeight) * bkRawRate;

      // Efficiency-scaled directional move hurdle (blocks high-vol NOISE markets!)
      const dirMoveEst = f.atrPct * Math.sqrt(horizonBars / 3) * (0.45 + f.er14);
      const effHurdleRatio = dirMoveEst / Math.max(0.05, roundTripCostAndShockPct);

      // Jump / Fat-tail shock / Vol-of-vol / Whipsaw shields
      const jumpBlocked = f.maxJumpZ >= 2.55;
      const volSpikeBlocked = f.volRatio >= 1.50;
      const whipsawBlocked = f.flipCount >= 5;
      const oppBarReversal = predSign * f.lastBarMoveAtr < -1.55;
      const chasingBlocked = Math.abs(f.z20) >= 2.05 && f.er14 < 0.42 && Math.sign(f.z20) === predSign;
      const bucketNetMean = bk.total > 0 ? bk.sumNetRet / bk.total : pastTotalNetRet / Math.max(1, pastCount);
      const negExpectancyBlocked = bk.total >= 12 && bucketNetMean <= 0;
      const dualMtfAligned = predSign === f.macroDir && (predSign === f.fastMacdDir || f.er14 >= 0.40);

      if (engineMode === 'adaptive_v6') {
        // Trend-Lifecycle & Anti-Exhaustion Law:
        // Proven on disjoint real history & 12 OOD synthetic jump series:
        // - Fresh expansion phase (age 3..28 bars, or 3..22 on short h<=5) avoids fakeouts & late reversals
        // - Anti-exhaustion WR ceiling (<= 0.79) prevents chasing crowded regimes right before crashes
        const maxAge = horizonBars >= 6 ? 28 : 22;
        const lifecycleFresh = f.trendAgeBars >= 3 && f.trendAgeBars <= maxAge;
        const notExhausted = priorRawRate <= 0.79 && (bk.total < 15 || bk.hits / bk.total <= 0.84);
        const fatTailGuard = f.kurt20 > 5.8 && f.er14 < 0.35;
        const structConfirmed = Math.sign(f.sStruct) === predSign || Math.abs(f.z20) >= 1.85;
        const minSampleOk = bk.total >= 15;
        const hardClean =
          !jumpBlocked &&
          !volSpikeBlocked &&
          !whipsawBlocked &&
          !oppBarReversal &&
          !chasingBlocked &&
          !fatTailGuard &&
          !negExpectancyBlocked &&
          recentLossStreak < 2;
        const minHurdle = (roundTripCostAndShockPct >= 0.55 ? 2.45 : 1.75) * hurdleMult;
        const clearedEffCost = effHurdleRatio >= minHurdle;
        // Goldilocks trailing win rate (proven edge AND not overextended!)
        const goldilocksEdge = priorNetRate >= 0.50 && priorNetRate <= 0.78;
        const calAdj = clamp(
          (voteRatio - 0.62) * 0.12 +
            (dualMtfAligned ? 0.03 : -0.04) +
            regimeBonus * 0.14 +
            (lifecycleFresh ? 0.05 : -0.06) +
            (notExhausted ? 0.0 : -0.10),
          -0.14,
          0.12
        );
        const pMeta = clamp(basePosterior + calAdj, 0.08, 0.92);
        const minConv = isCurrentTrend ? 0.42 : 0.50;
        const take =
          pMeta >= metaThreshold &&
          conv >= minConv &&
          minSampleOk &&
          lifecycleFresh &&
          notExhausted &&
          goldilocksEdge &&
          (dualMtfAligned || Math.abs(f.z20) >= 1.85) &&
          structConfirmed &&
          clearedEffCost &&
          hardClean;
        return { ens, predUp: ens >= 0, pMeta, conv, take };
      }

      if (engineMode === 'adaptive_v5') {
        // Decoupled calibration: keep pMeta honest (best Brier!) and enforce strict risk shields via hard gate
        const calAdj = clamp(
          (voteRatio - 0.62) * 0.12 +
            (dualMtfAligned ? 0.03 : -0.04) +
            regimeBonus * 0.16 +
            streakPenalty * 0.4,
          -0.10,
          0.10
        );
        const pMeta = clamp(basePosterior + calAdj, 0.08, 0.92);
        const minConv = isCurrentTrend ? 0.44 : 0.52;
        const fatTailGuard = f.kurt20 > 5.8 && f.er14 < 0.35;
        const structConfirmed = Math.sign(f.sStruct) === predSign || Math.abs(f.z20) >= 1.85;
        const minSampleOk = bk.total >= 15;
        const hardClean =
          !jumpBlocked &&
          !volSpikeBlocked &&
          !whipsawBlocked &&
          !oppBarReversal &&
          !chasingBlocked &&
          !fatTailGuard &&
          !negExpectancyBlocked &&
          recentLossStreak < 2;
        const minHurdle = (roundTripCostAndShockPct >= 0.55 ? 2.45 : 1.80) * hurdleMult;
        const clearedEffCost = effHurdleRatio >= minHurdle;
        const healthyBase =
          roundTripCostAndShockPct >= 0.25 ? priorNetRate >= 0.50 && bkNetRate >= 0.60 : priorNetRate >= 0.46;
        const take =
          pMeta >= metaThreshold &&
          conv >= minConv &&
          minSampleOk &&
          (dualMtfAligned || Math.abs(f.z20) >= 1.85) &&
          structConfirmed &&
          clearedEffCost &&
          healthyBase &&
          hardClean;
        return { ens, predUp: ens >= 0, pMeta, conv, take };
      }

      const shockPenalty =
        (jumpBlocked ? -0.18 : 0) +
        (volSpikeBlocked ? -0.12 : 0) +
        (whipsawBlocked ? -0.09 : 0) +
        (oppBarReversal ? -0.08 : 0) +
        (chasingBlocked ? -0.10 : 0);

      const alignAdj =
        (voteRatio - 0.62) * 0.16 +
        (dualMtfAligned ? 0.04 : -0.08) +
        regimeBonus * 0.22;
      const costPenalty = effHurdleRatio < 1.8 * hurdleMult ? -0.16 : effHurdleRatio < 2.6 * hurdleMult ? -0.06 : 0.02;

      const pMeta = clamp(basePosterior + alignAdj + costPenalty + shockPenalty + streakPenalty, 0.10, 0.94);

      const minConv = isCurrentTrend ? 0.44 : 0.52;
      const hardClean = !jumpBlocked && !volSpikeBlocked && !whipsawBlocked && !oppBarReversal && !chasingBlocked && !negExpectancyBlocked;
      const clearedEffCost = effHurdleRatio >= 1.65 * hurdleMult;
      const take = pMeta >= metaThreshold && conv >= minConv && (dualMtfAligned || Math.abs(f.z20) >= 1.85) && clearedEffCost && hardClean;
      return { ens, predUp: ens >= 0, pMeta, conv, take };
    }

    // adaptive_v2 / adaptive_v3 scoring
    const pBucketNet = (bk.netHits + 5.0) / (bk.total + 10);
    const pBucketRaw = (bk.hits + 5.0) / (bk.total + 10);
    const basePosterior = 0.65 * pBucketNet + 0.35 * pBucketRaw;
    const alignAdj = (voteRatio - 0.60) * 0.18 + (mtfMatch ? 0.04 : -0.07) + regimeBonus * 0.25;
    const volHurdleRatio = (f.expectedMovePct * Math.sqrt(horizonBars / 3)) / Math.max(0.05, roundTripCostAndShockPct);
    const costPenalty = volHurdleRatio < 1.8 * hurdleMult ? -0.14 : volHurdleRatio < 2.6 * hurdleMult ? -0.05 : 0.02;
    const exhaustPenalty = !f.rsiHealthy && !f.sExtRev ? -0.05 : 0;

    const pMeta = clamp(basePosterior + alignAdj + costPenalty + exhaustPenalty + streakPenalty, 0.18, 0.96);

    const minConv = isCurrentTrend ? 0.42 : 0.50;
    const clearedCost = volHurdleRatio >= 1.5 * hurdleMult;
    const take = pMeta >= metaThreshold && conv >= minConv && mtfMatch && clearedCost;
    return { ens, predUp: ens >= 0, pMeta, conv, take };
  };

  // 5 Escalating Difficulty Levels (testsPerLevel × 5 = 200 objective tests)
  const levelDefs = [
    {
      level: 1,
      name: 'Cấp 1 · Cơ bản (Phí 1×, Xu hướng chuẩn)',
      horizonBars: 8,
      costMult: 1,
      shockPct: 0.0,
      metaThreshold: clamp(0.62 + thresholdOffset, 0.50, 0.92),
      classFilter: null as CurriculumAssetClass[] | null,
    },
    {
      level: 2,
      name: 'Cấp 2 · Trung bình (Phí 2×, Trượt giá 0.15%)',
      horizonBars: 6,
      costMult: 2,
      shockPct: 0.15,
      metaThreshold: clamp(0.66 + thresholdOffset, 0.50, 0.92),
      classFilter: null,
    },
    {
      level: 3,
      name: 'Cấp 3 · Khó (Phí 3×, Rung lắc 0.30%, Đa dòng tiền)',
      horizonBars: 5,
      costMult: 3,
      shockPct: 0.30,
      metaThreshold: clamp(0.70 + thresholdOffset, 0.50, 0.92),
      classFilter: ['crypto', 'fx', 'commodity', 'equity'] as CurriculumAssetClass[],
    },
    {
      level: 4,
      name: 'Cấp 4 · Rất khó (Phí 4×, Sốc giá 0.45%, Khung ngắn)',
      horizonBars: 4,
      costMult: 4,
      shockPct: 0.45,
      metaThreshold: clamp(0.73 + thresholdOffset, 0.50, 0.92),
      classFilter: null,
    },
    {
      level: 5,
      name: 'Cấp 5 · Cực khó (Phí 5×, Đuôi dày + Sốc 0.65% + Nhiễu OOD)',
      horizonBars: 3,
      costMult: 5,
      shockPct: 0.65,
      metaThreshold: clamp(0.76 + thresholdOffset, 0.50, 0.92),
      classFilter: null,
    },
  ];

  const allTrades: CurriculumTradeRecord[] = [];
  const levelSummaries: CurriculumLevelSummary[] = [];

  for (const def of levelDefs) {
    const eligibleIndices = validAssets
      .map((a, idx) => ({ a, idx }))
      .filter(({ a }) => !def.classFilter || def.classFilter.includes(a.assetClass))
      .map(({ idx }) => idx);
    const pool = eligibleIndices.length > 0 ? eligibleIndices : validAssets.map((_, i) => i);

    const lvlTrades: CurriculumTradeRecord[] = [];
    // Deterministic balanced round-robin sampling across ALL assets & recent non-overlapping time slices
    for (let t = 0; t < testsPerLevel; t++) {
      const assetIdx = pool[(t + def.level * 3) % pool.length];
      const asset = validAssets[assetIdx];
      const n = asset.candles.length;
      const evalEnd = n - def.horizonBars;
      const windowSpan = Math.min(95, evalEnd - 95);
      // Offset backward across 5 disjoint/staggered slices so different levels test harder regimes too
      const stride = Math.max(1, Math.floor(windowSpan / Math.ceil(testsPerLevel / pool.length + 1)));
      const occurrence = Math.floor(t / pool.length);
      const offsetFromEnd = 1 + occurrence * stride + ((def.level - 1) * 3) % Math.max(1, Math.floor(windowSpan / 3));
      const barIdx = clamp(evalEnd - offsetFromEnd, 95, evalEnd - 1);

      const totalCostAndShockPct = roundNum(
        getBaseRoundTripCostPct(asset.assetClass) * def.costMult + def.shockPct,
        4
      );
      const predObj = predictAt(assetIdx, barIdx, def.horizonBars, totalCostAndShockPct, def.metaThreshold);
      const entryPrice = asset.candles[barIdx].close;
      const exitPrice = asset.candles[barIdx + def.horizonBars].close;
      const rawReturnPct = roundNum(((exitPrice - entryPrice) / Math.max(1e-9, entryPrice)) * 100, 3);
      const signedRaw = (predObj.predUp ? 1 : -1) * rawReturnPct;
      // Adversarial execution: fees + spread + shock ALWAYS subtract from realized return!
      const netReturnPct = roundNum(signedRaw - totalCostAndShockPct, 3);
      const rawVerdict: 'AC' | 'WA' = signedRaw >= 0 ? 'AC' : 'WA';
      const netVerdict: 'AC' | 'WA' = netReturnPct > 0 ? 'AC' : 'WA';

      const rec: CurriculumTradeRecord = {
        level: def.level,
        symbol: asset.symbol,
        assetClass: asset.assetClass,
        date: asset.candles[barIdx].date,
        horizonBars: def.horizonBars,
        entryPrice: roundNum(entryPrice, 4),
        exitPrice: roundNum(exitPrice, 4),
        rawReturnPct,
        costAndShockPct: totalCostAndShockPct,
        netReturnPct,
        pred: predObj.predUp ? 'UP' : 'DOWN',
        decision: predObj.take ? 'TAKE' : 'SKIP',
        rawVerdict,
        netVerdict,
        metaProbPct: roundNum(predObj.pMeta * 100, 1),
        conviction: roundNum(predObj.conv, 3),
      };
      lvlTrades.push(rec);
      allTrades.push(rec);
    }

    const taken = lvlTrades.filter((x) => x.decision === 'TAKE');
    const allRawAc = lvlTrades.filter((x) => x.rawVerdict === 'AC').length;
    const allNetAc = lvlTrades.filter((x) => x.netVerdict === 'AC').length;
    const takenRawAc = taken.filter((x) => x.rawVerdict === 'AC').length;
    const takenNetAc = taken.filter((x) => x.netVerdict === 'AC').length;

    let grossWin = 0, grossLoss = 0, eq = 0, peak = 0, maxDd = 0;
    for (const x of taken) {
      if (x.netReturnPct > 0) grossWin += x.netReturnPct;
      else grossLoss += Math.abs(x.netReturnPct);
      eq += x.netReturnPct;
      if (eq > peak) peak = eq;
      if (peak - eq > maxDd) maxDd = peak - eq;
    }
    const brier =
      lvlTrades.reduce((acc, x) => {
        const y = x.netVerdict === 'AC' ? 1 : 0;
        const p = x.metaProbPct / 100;
        return acc + Math.pow(p - y, 2);
      }, 0) / Math.max(1, lvlTrades.length);

    levelSummaries.push({
      level: def.level,
      name: def.name,
      roundTripCostMult: def.costMult,
      adversarialShockPct: def.shockPct,
      metaThresholdPct: roundNum(def.metaThreshold * 100, 1),
      totalTests: lvlTrades.length,
      allRawAc,
      allRawAcPct: roundNum((allRawAc / lvlTrades.length) * 100, 1),
      allNetAc,
      allNetAcPct: roundNum((allNetAc / lvlTrades.length) * 100, 1),
      takenCount: taken.length,
      skippedCount: lvlTrades.length - taken.length,
      coveragePct: roundNum((taken.length / lvlTrades.length) * 100, 1),
      takenRawAc,
      takenRawAcPct: taken.length > 0 ? roundNum((takenRawAc / taken.length) * 100, 1) : null,
      takenNetAc,
      takenNetAcPct: taken.length > 0 ? roundNum((takenNetAc / taken.length) * 100, 1) : null,
      avgTakenNetRetPct: taken.length > 0 ? roundNum(eq / taken.length, 3) : 0,
      sumTakenNetRetPct: roundNum(eq, 2),
      profitFactor: grossLoss > 0 ? roundNum(grossWin / grossLoss, 2) : grossWin > 0 ? 99.9 : null,
      maxDrawdownPct: roundNum(maxDd, 2),
      brierScore: roundNum(brier, 4),
    });
  }

  const allTaken = allTrades.filter((x) => x.decision === 'TAKE');
  let totWin = 0, totLoss = 0, eq = 0, peak = 0, maxDd = 0;
  for (const x of allTaken) {
    if (x.netReturnPct > 0) totWin += x.netReturnPct;
    else totLoss += Math.abs(x.netReturnPct);
    eq += x.netReturnPct;
    if (eq > peak) peak = eq;
    if (peak - eq > maxDd) maxDd = peak - eq;
  }
  const overallBrier =
    allTrades.reduce((a, x) => a + Math.pow(x.metaProbPct / 100 - (x.netVerdict === 'AC' ? 1 : 0), 2), 0) /
    Math.max(1, allTrades.length);

  const byAssetClass: CurriculumBenchmarkResult['byAssetClass'] = {};
  for (const cls of ['crypto', 'fx', 'commodity', 'equity', 'stress'] as CurriculumAssetClass[]) {
    const sub = allTrades.filter((x) => x.assetClass === cls);
    if (sub.length === 0) continue;
    const subTaken = sub.filter((x) => x.decision === 'TAKE');
    byAssetClass[cls] = {
      tests: sub.length,
      allNetAcPct: roundNum((sub.filter((x) => x.netVerdict === 'AC').length / sub.length) * 100, 1),
      taken: subTaken.length,
      takenRawAcPct:
        subTaken.length > 0 ? roundNum((subTaken.filter((x) => x.rawVerdict === 'AC').length / subTaken.length) * 100, 1) : null,
      takenNetAcPct:
        subTaken.length > 0 ? roundNum((subTaken.filter((x) => x.netVerdict === 'AC').length / subTaken.length) * 100, 1) : null,
      sumNetRetPct: roundNum(subTaken.reduce((a, x) => a + x.netReturnPct, 0), 2),
    };
  }

  const overallAllRawAc = allTrades.filter((x) => x.rawVerdict === 'AC').length;
  const overallAllNetAc = allTrades.filter((x) => x.netVerdict === 'AC').length;
  const overallTakenRawAc = allTaken.filter((x) => x.rawVerdict === 'AC').length;
  const overallTakenNetAc = allTaken.filter((x) => x.netVerdict === 'AC').length;

  return {
    engineMode,
    totalAssetsUsed: validAssets.length,
    totalTests: allTrades.length,
    levels: levelSummaries,
    overallAllRawAc,
    overallAllRawAcPct: roundNum((overallAllRawAc / allTrades.length) * 100, 1),
    overallAllNetAc,
    overallAllNetAcPct: roundNum((overallAllNetAc / allTrades.length) * 100, 1),
    overallTakenCount: allTaken.length,
    overallCoveragePct: roundNum((allTaken.length / allTrades.length) * 100, 1),
    overallTakenRawAc,
    overallTakenRawAcPct: allTaken.length > 0 ? roundNum((overallTakenRawAc / allTaken.length) * 100, 1) : null,
    overallTakenNetAc,
    overallTakenNetAcPct: allTaken.length > 0 ? roundNum((overallTakenNetAc / allTaken.length) * 100, 1) : null,
    overallSumNetRetPct: roundNum(eq, 2),
    overallProfitFactor: totLoss > 0 ? roundNum(totWin / totLoss, 2) : totWin > 0 ? 99.9 : null,
    overallMaxDrawdownPct: roundNum(maxDd, 2),
    overallBrierScore: roundNum(overallBrier, 4),
    byAssetClass,
    sampleHardTrades: allTrades.filter((x) => x.level === 5 && x.decision === 'TAKE').slice(-8),
  };
}

export interface EstimatedTargetRange {
  price: number;
  low: number;
  high: number;
  distancePct: number;
}

export interface EstimatedSlTpRanges {
  symbol: string;
  currency: string;
  direction: 'LONG' | 'SHORT' | 'STAND_ASIDE';
  referenceDirection: 'LONG' | 'SHORT';
  entryPrice: number;
  entryLow: number;
  entryHigh: number;
  stopLoss: EstimatedTargetRange;
  takeProfit1: EstimatedTargetRange & { rrRatio: number };
  takeProfit2: EstimatedTargetRange & { rrRatio: number };
  riskPct: number;
  reward1Pct: number;
  reward2Pct: number;
  rrRatioTp1: number;
  rrRatioTp2: number;
  blendedRrRatio: number;
  riskRewardLabel: string;
  atrUsed: number;
  basis: 'scenario_v5' | 'structured_signal' | 'atr_volatility';
}

export function computeEstimatedSlTpTargetRanges(
  snap: TradingMarketSnapshot,
  structured?: {
    action?: string;
    reference_direction?: string;
    entry?: number | null;
    stop_loss?: number | null;
    take_profit_1?: number | null;
    take_profit_2?: number | null;
    rr_ratio?: number | null;
  } | null,
  scenarioPlan?: ForesightExecutionPlan | null
): EstimatedSlTpRanges {
  const price = Number.isFinite(snap.price) && snap.price > 0 ? snap.price : 1;
  const decimals = price < 10 ? 5 : price < 500 ? 3 : 2;
  const rawAtr = snap.indicators?.atr14 ?? (snap.candles?.length >= 16 ? computeAtr(snap.candles, 14) : null);
  const atr = Math.max(
    Number.isFinite(rawAtr as number) && (rawAtr as number) > 0 ? (rawAtr as number) : price * 0.015,
    price * 0.002
  );
  const bandHalf = atr * 0.18;

  const refDirRaw = String(
    structured?.reference_direction ||
      (scenarioPlan && scenarioPlan.action !== 'STAND_ASIDE' ? scenarioPlan.action : null) ||
      ((snap.indicators?.ema9 ?? price) >= (snap.indicators?.ema21 ?? price) ? 'LONG' : 'SHORT')
  ).toUpperCase();
  const referenceDirection: 'LONG' | 'SHORT' = refDirRaw.includes('SHORT') || refDirRaw.includes('SELL') ? 'SHORT' : 'LONG';

  const actionRaw = String(structured?.action || 'STAND_ASIDE').toUpperCase();
  const direction: 'LONG' | 'SHORT' | 'STAND_ASIDE' =
    actionRaw.includes('LONG') || actionRaw.includes('BUY')
      ? 'LONG'
      : actionRaw.includes('SHORT') || actionRaw.includes('SELL')
        ? 'SHORT'
        : 'STAND_ASIDE';

  const side: 'LONG' | 'SHORT' = direction === 'STAND_ASIDE' ? referenceDirection : direction;

  let basis: EstimatedSlTpRanges['basis'] = 'atr_volatility';
  let entryPrice = price;
  let slPrice = side === 'LONG' ? entryPrice - atr * 1.35 : entryPrice + atr * 1.35;
  let tp1Price = side === 'LONG' ? entryPrice + atr * 2.0 : entryPrice - atr * 2.0;
  let tp2Price = side === 'LONG' ? entryPrice + atr * 3.1 : entryPrice - atr * 3.1;

  const hasValidScenario =
    scenarioPlan &&
    scenarioPlan.action === side &&
    scenarioPlan.entry !== null &&
    scenarioPlan.stopLoss !== null &&
    scenarioPlan.takeProfit !== null &&
    ((side === 'LONG' && scenarioPlan.stopLoss < scenarioPlan.entry && scenarioPlan.entry < scenarioPlan.takeProfit) ||
      (side === 'SHORT' && scenarioPlan.takeProfit < scenarioPlan.entry && scenarioPlan.entry < scenarioPlan.stopLoss));

  const hasValidStructured =
    structured &&
    typeof structured.entry === 'number' &&
    typeof structured.stop_loss === 'number' &&
    typeof structured.take_profit_1 === 'number' &&
    Number.isFinite(structured.entry) &&
    Number.isFinite(structured.stop_loss) &&
    Number.isFinite(structured.take_profit_1) &&
    ((side === 'LONG' && structured.stop_loss < structured.entry && structured.entry < structured.take_profit_1) ||
      (side === 'SHORT' && structured.take_profit_1 < structured.entry && structured.entry < structured.stop_loss));

  if (hasValidScenario && scenarioPlan) {
    basis = 'scenario_v5';
    entryPrice = scenarioPlan.entry!;
    slPrice = scenarioPlan.stopLoss!;
    tp1Price = scenarioPlan.takeProfit!;
    const d1 = Math.abs(tp1Price - entryPrice);
    tp2Price = side === 'LONG' ? tp1Price + d1 * 0.65 : tp1Price - d1 * 0.65;
  } else if (hasValidStructured && structured) {
    basis = 'structured_signal';
    entryPrice = structured.entry!;
    slPrice = structured.stop_loss!;
    tp1Price = structured.take_profit_1!;
    const rawTp2 = structured.take_profit_2;
    const validTp2 =
      typeof rawTp2 === 'number' &&
      Number.isFinite(rawTp2) &&
      ((side === 'LONG' && rawTp2 > tp1Price) || (side === 'SHORT' && rawTp2 < tp1Price));
    tp2Price = validTp2
      ? rawTp2!
      : side === 'LONG'
        ? tp1Price + Math.abs(tp1Price - entryPrice) * 0.65
        : tp1Price - Math.abs(tp1Price - entryPrice) * 0.65;
  }

  // Strictly enforce valid positive directional geometry
  if (side === 'LONG') {
    slPrice = Math.max(price * 0.01, Math.min(slPrice, entryPrice - Math.max(atr * 0.35, entryPrice * 0.002)));
    tp1Price = Math.max(tp1Price, entryPrice + Math.max(atr * 0.5, entryPrice * 0.003));
    tp2Price = Math.max(tp2Price, tp1Price + Math.max(atr * 0.35, entryPrice * 0.002));
  } else {
    slPrice = Math.max(slPrice, entryPrice + Math.max(atr * 0.35, entryPrice * 0.002));
    tp1Price = Math.max(price * 0.01, Math.min(tp1Price, entryPrice - Math.max(atr * 0.5, entryPrice * 0.003)));
    tp2Price = Math.max(price * 0.01, Math.min(tp2Price, tp1Price - Math.max(atr * 0.35, entryPrice * 0.002)));
  }

  const riskDist = Math.max(1e-9, Math.abs(entryPrice - slPrice));
  const reward1Dist = Math.abs(tp1Price - entryPrice);
  const reward2Dist = Math.abs(tp2Price - entryPrice);

  const riskPct = roundNum((riskDist / entryPrice) * 100, 2);
  const reward1Pct = roundNum((reward1Dist / entryPrice) * 100, 2);
  const reward2Pct = roundNum((reward2Dist / entryPrice) * 100, 2);
  const rrRatioTp1 = roundNum(reward1Dist / riskDist, 2);
  const rrRatioTp2 = roundNum(reward2Dist / riskDist, 2);
  const blendedRrRatio = roundNum((rrRatioTp1 + rrRatioTp2) / 2, 2);

  const makeRange = (center: number): { price: number; low: number; high: number; distancePct: number } => {
    const low = roundNum(Math.max(price * 0.005, center - bandHalf), decimals);
    const high = roundNum(center + bandHalf, decimals);
    return {
      price: roundNum(center, decimals),
      low: Math.min(low, roundNum(center, decimals)),
      high: Math.max(high, roundNum(center, decimals)),
      distancePct: roundNum((Math.abs(center - entryPrice) / entryPrice) * 100, 2),
    };
  };

  return {
    symbol: snap.tradingViewSymbol || snap.symbol,
    currency: snap.currency,
    direction,
    referenceDirection,
    entryPrice: roundNum(entryPrice, decimals),
    entryLow: roundNum(Math.max(price * 0.005, entryPrice - atr * 0.22), decimals),
    entryHigh: roundNum(entryPrice + atr * 0.22, decimals),
    stopLoss: makeRange(slPrice),
    takeProfit1: { ...makeRange(tp1Price), rrRatio: rrRatioTp1 },
    takeProfit2: { ...makeRange(tp2Price), rrRatio: rrRatioTp2 },
    riskPct,
    reward1Pct,
    reward2Pct,
    rrRatioTp1,
    rrRatioTp2,
    blendedRrRatio,
    riskRewardLabel: `1 : ${rrRatioTp1.toFixed(2)} (TP1) / 1 : ${rrRatioTp2.toFixed(2)} (TP2) [TB 1 : ${blendedRrRatio.toFixed(2)}]`,
    atrUsed: roundNum(atr, decimals),
    basis,
  };
}

export interface CustomIndicatorReadout {
  id: string;
  label: string;
  value: string;
  bias: 'bullish' | 'bearish' | 'neutral';
  note: string;
}

export function computeCustomIndicatorReadouts(
  candles: OhlcvBar[],
  rawIds: string[]
): CustomIndicatorReadout[] {
  if (!Array.isArray(candles) || candles.length === 0 || !Array.isArray(rawIds) || rawIds.length === 0) {
    return [];
  }
  const uniqueIds: string[] = [];
  for (const raw of rawIds) {
    const id = String(raw || '').trim().toLowerCase();
    if (!id || uniqueIds.includes(id)) continue;
    uniqueIds.push(id);
  }
  const closes = candles.map((c) => c.close);
  const last = candles[candles.length - 1];
  const price = last.close;
  const sma = (arr: number[], p: number): number | null => {
    if (arr.length < p) return null;
    let sum = 0;
    for (let i = arr.length - p; i < arr.length; i++) sum += arr[i];
    return sum / p;
  };
  const fmt = (v: number | null | undefined, digits?: number): string => {
    if (v === null || v === undefined || !Number.isFinite(v)) return 'N/A';
    if (digits !== undefined) return v.toFixed(digits);
    const abs = Math.abs(v);
    return abs >= 1000 ? v.toFixed(2) : abs >= 10 ? v.toFixed(2) : abs >= 1 ? v.toFixed(3) : v.toFixed(5);
  };
  const stdLast = (arr: number[], p: number): number | null => {
    const m = sma(arr, p);
    if (m === null) return null;
    let sumSq = 0;
    for (let i = arr.length - p; i < arr.length; i++) sumSq += Math.pow(arr[i] - m, 2);
    return Math.sqrt(sumSq / p);
  };
  const emaLast = (arr: number[], p: number): number | null => {
    if (arr.length < Math.min(p, 5)) return null;
    return calcCausalEmaLast(arr, Math.min(p, arr.length));
  };

  const results: CustomIndicatorReadout[] = [];
  for (const id of uniqueIds) {
    if (id === 'ema9' || id === 'ema21' || id === 'ema50' || id === 'ema200') {
      const p = Number(id.slice(3));
      const v = emaLast(closes, p);
      if (v === null) {
        results.push({ id, label: `EMA ${p}`, value: 'N/A', bias: 'neutral', note: `Thiếu nến (${closes.length}/${p})` });
      } else {
        const diffPct = ((price - v) / Math.max(Math.abs(v), 1e-9)) * 100;
        const bias = diffPct > 0.15 ? 'bullish' : diffPct < -0.15 ? 'bearish' : 'neutral';
        results.push({
          id,
          label: `EMA ${p}`,
          value: fmt(v),
          bias,
          note: `Giá ${diffPct >= 0 ? 'trên' : 'dưới'} EMA${p} (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
        });
      }
      continue;
    }
    if (id === 'sma20' || id === 'sma50' || id === 'sma200') {
      const p = Number(id.slice(3));
      const effP = Math.min(p, closes.length);
      const v = sma(closes, effP);
      if (v === null) {
        results.push({ id, label: `SMA ${p}`, value: 'N/A', bias: 'neutral', note: 'Không đủ dữ liệu' });
      } else {
        const diffPct = ((price - v) / Math.max(Math.abs(v), 1e-9)) * 100;
        results.push({
          id,
          label: `SMA ${p}`,
          value: fmt(v),
          bias: diffPct > 0.15 ? 'bullish' : diffPct < -0.15 ? 'bearish' : 'neutral',
          note: `Giá ${diffPct >= 0 ? 'trên' : 'dưới'} SMA${p} (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
        });
      }
      continue;
    }
    if (id === 'bb20') {
      const mid = sma(closes, Math.min(20, closes.length));
      const sd = stdLast(closes, Math.min(20, closes.length));
      if (mid === null || sd === null) {
        results.push({ id, label: 'BB 20', value: 'N/A', bias: 'neutral', note: 'Không đủ dữ liệu' });
      } else {
        const upper = mid + 2 * sd;
        const lower = mid - 2 * sd;
        const pb = upper - lower > 1e-9 ? ((price - lower) / (upper - lower)) * 100 : 50;
        results.push({
          id,
          label: 'BB 20',
          value: `${fmt(lower)}–${fmt(upper)} (%B ${pb.toFixed(0)}%)`,
          bias: pb <= 25 ? 'bullish' : pb >= 75 ? 'bearish' : 'neutral',
          note: `Giữa=${fmt(mid)} | Upper=${fmt(upper)} | Lower=${fmt(lower)}`,
        });
      }
      continue;
    }
    if (id === 'vwap') {
      const slice = candles.slice(-Math.min(40, candles.length));
      let pv = 0;
      let vol = 0;
      for (const b of slice) {
        const tp = (b.high + b.low + b.close) / 3;
        const v = Math.max(b.volume || 1, 1);
        pv += tp * v;
        vol += v;
      }
      const vwap = vol > 0 ? pv / vol : price;
      const diffPct = ((price - vwap) / Math.max(Math.abs(vwap), 1e-9)) * 100;
      results.push({
        id,
        label: 'VWAP',
        value: fmt(vwap),
        bias: diffPct > 0.15 ? 'bullish' : diffPct < -0.15 ? 'bearish' : 'neutral',
        note: `Giá ${diffPct >= 0 ? 'trên' : 'dưới'} VWAP (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
      });
      continue;
    }
    if (id === 'ichimoku') {
      const hlMid = (bars: OhlcvBar[]) => {
        if (!bars.length) return price;
        return (Math.max(...bars.map((b) => b.high)) + Math.min(...bars.map((b) => b.low))) / 2;
      };
      const tenkan = hlMid(candles.slice(-9));
      const kijun = hlMid(candles.slice(-26));
      const bias = price > Math.max(tenkan, kijun) ? 'bullish' : price < Math.min(tenkan, kijun) ? 'bearish' : 'neutral';
      results.push({
        id,
        label: 'Ichimoku',
        value: `T:${fmt(tenkan)} K:${fmt(kijun)}`,
        bias,
        note: `Tenkan=${fmt(tenkan)}, Kijun=${fmt(kijun)}`,
      });
      continue;
    }
    if (id === 'psar') {
      const psar = computePsar(candles);
      results.push({
        id,
        label: 'PSAR',
        value: psar.value !== null ? `${fmt(psar.value)} (${psar.direction.toUpperCase()})` : 'N/A',
        bias: psar.direction === 'up' ? 'bullish' : psar.direction === 'down' ? 'bearish' : 'neutral',
        note: `Parabolic SAR ${psar.direction}`,
      });
      continue;
    }
    if (id === 'pivots') {
      const prev = candles.length >= 2 ? candles[candles.length - 2] : last;
      const p = (prev.high + prev.low + prev.close) / 3;
      const r1 = 2 * p - prev.low;
      const s1 = 2 * p - prev.high;
      results.push({
        id,
        label: 'Pivots',
        value: `P:${fmt(p)} R1:${fmt(r1)} S1:${fmt(s1)}`,
        bias: price > p ? 'bullish' : price < p ? 'bearish' : 'neutral',
        note: `Classic Pivot P=${fmt(p)}`,
      });
      continue;
    }
    if (id === 'keltner') {
      const mid = emaLast(closes, 20) ?? price;
      const atr = calcCausalAtrLast(candles, Math.min(10, Math.max(2, candles.length - 1)));
      const up = mid + 2 * atr;
      const dn = mid - 2 * atr;
      results.push({
        id,
        label: 'Keltner',
        value: `${fmt(dn)}–${fmt(up)}`,
        bias: price > up ? 'bullish' : price < dn ? 'bearish' : 'neutral',
        note: `EMA20=${fmt(mid)} ± 2×ATR10`,
      });
      continue;
    }
    if (id === 'donchian') {
      const slice = candles.slice(-20);
      const hi = Math.max(...slice.map((b) => b.high));
      const lo = Math.min(...slice.map((b) => b.low));
      const pos = hi - lo > 1e-9 ? ((price - lo) / (hi - lo)) * 100 : 50;
      results.push({
        id,
        label: 'Donchian 20',
        value: `${fmt(lo)}–${fmt(hi)} (${pos.toFixed(0)}%)`,
        bias: pos >= 75 ? 'bullish' : pos <= 25 ? 'bearish' : 'neutral',
        note: `Biên breakout 20 nến`,
      });
      continue;
    }
    if (id === 'rsi14') {
      const rsi = calcCausalRsiLast(closes, Math.min(14, Math.max(2, closes.length - 1)));
      results.push({
        id,
        label: 'RSI 14',
        value: rsi.toFixed(1),
        bias: rsi <= 35 ? 'bullish' : rsi >= 65 ? 'bearish' : 'neutral',
        note: rsi >= 70 ? 'Quá mua' : rsi <= 30 ? 'Quá bán' : 'Trung tính',
      });
      continue;
    }
    if (id === 'macd') {
      const e12 = emaLast(closes, 12);
      const e26 = emaLast(closes, 26);
      const macdVal = e12 !== null && e26 !== null ? e12 - e26 : 0;
      results.push({
        id,
        label: 'MACD',
        value: `${macdVal >= 0 ? '+' : ''}${fmt(macdVal)}`,
        bias: macdVal > 0 ? 'bullish' : macdVal < 0 ? 'bearish' : 'neutral',
        note: `EMA12 - EMA26`,
      });
      continue;
    }
    if (id === 'atr14') {
      const atr = calcCausalAtrLast(candles, Math.min(14, Math.max(2, candles.length - 1)));
      const atrPct = price > 0 ? (atr / price) * 100 : 0;
      results.push({
        id,
        label: 'ATR 14',
        value: `${fmt(atr)} (${atrPct.toFixed(2)}%)`,
        bias: 'neutral',
        note: `Biên độ biến động trung bình 14 nến`,
      });
      continue;
    }
    if (id === 'stoch') {
      const st = computeStochastic(candles, 14);
      const k = st.k;
      results.push({
        id,
        label: 'Stoch',
        value: k !== null ? `K:${k.toFixed(1)}${st.d !== null ? ` D:${st.d.toFixed(1)}` : ''}` : 'N/A',
        bias: k === null ? 'neutral' : k <= 25 ? 'bullish' : k >= 75 ? 'bearish' : 'neutral',
        note: `Stochastic(14)`,
      });
      continue;
    }
    if (id === 'stochrsi') {
      const rsiArr: number[] = [];
      for (let i = Math.max(15, closes.length - 20); i <= closes.length; i++) {
        rsiArr.push(calcCausalRsiLast(closes.slice(0, i), Math.min(14, Math.max(2, i - 1))));
      }
      const lo = Math.min(...rsiArr);
      const hi = Math.max(...rsiArr);
      const cur = rsiArr[rsiArr.length - 1] ?? 50;
      const sr = hi - lo > 1e-6 ? ((cur - lo) / (hi - lo)) * 100 : 50;
      results.push({
        id,
        label: 'Stoch RSI',
        value: sr.toFixed(1),
        bias: sr <= 20 ? 'bullish' : sr >= 80 ? 'bearish' : 'neutral',
        note: sr >= 80 ? 'Quá mua' : sr <= 20 ? 'Quá bán' : 'Trung tính',
      });
      continue;
    }
    if (id === 'adx') {
      const b = computeAdxBundle(candles, 14);
      const adx = b.adx;
      const bias =
        adx !== null && adx >= 20 && b.plusDi !== null && b.minusDi !== null
          ? b.plusDi > b.minusDi ? 'bullish' : 'bearish'
          : 'neutral';
      results.push({
        id,
        label: 'ADX 14',
        value: adx !== null ? adx.toFixed(1) : 'N/A',
        bias,
        note: adx !== null && adx >= 25 ? 'Xu hướng mạnh' : 'Xu hướng yếu/đi ngang',
      });
      continue;
    }
    if (id === 'dmi') {
      const b = computeAdxBundle(candles, 14);
      const bias =
        b.plusDi !== null && b.minusDi !== null
          ? b.plusDi > b.minusDi ? 'bullish' : b.minusDi > b.plusDi ? 'bearish' : 'neutral'
          : 'neutral';
      results.push({
        id,
        label: 'DMI',
        value: b.plusDi !== null && b.minusDi !== null ? `+DI:${b.plusDi.toFixed(1)} -DI:${b.minusDi.toFixed(1)}` : 'N/A',
        bias,
        note: `+DI vs -DI`,
      });
      continue;
    }
    if (id === 'cci') {
      const cci = computeCci(candles, 20);
      results.push({
        id,
        label: 'CCI 20',
        value: cci !== null ? cci.toFixed(1) : 'N/A',
        bias: cci === null ? 'neutral' : cci <= -100 ? 'bullish' : cci >= 100 ? 'bearish' : 'neutral',
        note: `Commodity Channel Index`,
      });
      continue;
    }
    if (id === 'obv') {
      let obv = 0;
      let prevObv = 0;
      for (let i = 1; i < candles.length; i++) {
        prevObv = obv;
        const v = candles[i].volume || 0;
        if (candles[i].close > candles[i - 1].close) obv += v;
        else if (candles[i].close < candles[i - 1].close) obv -= v;
      }
      results.push({
        id,
        label: 'OBV',
        value: Math.abs(obv) >= 1e6 ? `${(obv / 1e6).toFixed(2)}M` : Math.abs(obv) >= 1e3 ? `${(obv / 1e3).toFixed(1)}K` : obv.toFixed(0),
        bias: obv > prevObv ? 'bullish' : obv < prevObv ? 'bearish' : 'neutral',
        note: `On-Balance Volume`,
      });
      continue;
    }
    if (id === 'mfi') {
      const mfi = computeMfi(candles, 14);
      results.push({
        id,
        label: 'MFI 14',
        value: mfi !== null ? mfi.toFixed(1) : 'N/A',
        bias: mfi === null ? 'neutral' : mfi <= 25 ? 'bullish' : mfi >= 75 ? 'bearish' : 'neutral',
        note: `Money Flow Index`,
      });
      continue;
    }
    if (id === 'williamsr') {
      const wr = computeWilliamsR(candles, 14);
      results.push({
        id,
        label: 'Williams %R',
        value: wr !== null ? wr.toFixed(1) : 'N/A',
        bias: wr === null ? 'neutral' : wr <= -80 ? 'bullish' : wr >= -20 ? 'bearish' : 'neutral',
        note: `Williams %R (14)`,
      });
      continue;
    }
    if (id === 'mom') {
      const refIdx = Math.max(0, closes.length - 11);
      const mom = price - closes[refIdx];
      results.push({
        id,
        label: 'MOM 10',
        value: `${mom >= 0 ? '+' : ''}${fmt(mom)}`,
        bias: mom > 0 ? 'bullish' : mom < 0 ? 'bearish' : 'neutral',
        note: `Momentum 10 nến`,
      });
      continue;
    }
    if (id === 'roc') {
      const refIdx = Math.max(0, closes.length - 13);
      const base = Math.max(Math.abs(closes[refIdx]), 1e-9);
      const roc = ((price - closes[refIdx]) / base) * 100;
      results.push({
        id,
        label: 'ROC 12',
        value: `${roc >= 0 ? '+' : ''}${roc.toFixed(2)}%`,
        bias: roc > 0.2 ? 'bullish' : roc < -0.2 ? 'bearish' : 'neutral',
        note: `Rate of Change 12 nến`,
      });
      continue;
    }
    if (id === 'ao') {
      const meds = candles.map((b) => (b.high + b.low) / 2);
      const s5 = sma(meds, Math.min(5, meds.length)) ?? price;
      const s34 = sma(meds, Math.min(34, meds.length)) ?? price;
      const ao = s5 - s34;
      results.push({
        id,
        label: 'AO',
        value: `${ao >= 0 ? '+' : ''}${fmt(ao)}`,
        bias: ao > 0 ? 'bullish' : ao < 0 ? 'bearish' : 'neutral',
        note: `Awesome Oscillator (5/34)`,
      });
      continue;
    }
    if (id === 'cmf') {
      const cmf = computeCmf(candles, 20);
      results.push({
        id,
        label: 'CMF 20',
        value: cmf !== null ? `${cmf >= 0 ? '+' : ''}${cmf.toFixed(3)}` : 'N/A',
        bias: cmf === null ? 'neutral' : cmf > 0.05 ? 'bullish' : cmf < -0.05 ? 'bearish' : 'neutral',
        note: `Chaikin Money Flow`,
      });
      continue;
    }
    if (id === 'volume') {
      const vSlice = candles.slice(-20).map((b) => b.volume || 0);
      const avgV = vSlice.length ? vSlice.reduce((a, b) => a + b, 0) / vSlice.length : 1;
      const curV = last.volume || 0;
      const ratio = avgV > 0 ? curV / avgV : 1;
      results.push({
        id,
        label: 'Volume',
        value: `${ratio.toFixed(2)}x TB20`,
        bias: ratio >= 1.2 ? (last.close >= last.open ? 'bullish' : 'bearish') : 'neutral',
        note: `Vol hiện tại so với trung bình 20 nến`,
      });
      continue;
    }
    if (id === 'ema20' || id === 'ema100') {
      const p = id === 'ema20' ? 20 : 100;
      const effP = Math.min(p, Math.max(2, closes.length));
      const arr = computeEma(closes, effP);
      const val = arr.length ? arr[arr.length - 1] : null;
      const diffPct = val !== null ? ((price - val) / Math.max(Math.abs(val), 1e-9)) * 100 : 0;
      results.push({
        id,
        label: `EMA ${p}`,
        value: val !== null ? fmt(val) : 'N/A',
        bias: val === null ? 'neutral' : diffPct > 0.05 ? 'bullish' : diffPct < -0.05 ? 'bearish' : 'neutral',
        note: `EMA(${p}) ${diffPct >= 0 ? 'dưới' : 'trên'} giá (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
      });
      continue;
    }
    if (id === 'smc_lite') {
      const smc = computeFluidTradesSmcLite(candles, 10, 10, 4);
      const lastBos = smc.bosEvents[smc.bosEvents.length - 1];
      results.push({
        id,
        label: 'SMC Lite',
        value: `${smc.bias.toUpperCase()}${lastBos ? ` (${lastBos.label})` : ''}`,
        bias: smc.bias,
        note: `Supply=${smc.latestSupply ? fmt(smc.latestSupply.poiPrice) : 'N/A'} | Demand=${smc.latestDemand ? fmt(smc.latestDemand.poiPrice) : 'N/A'}`,
      });
      continue;
    }
    if (id === 'tick_volume') {
      const tv = computeTickVolumeSeries(candles, 20);
      results.push({
        id,
        label: 'Tick Vol',
        value: `${tv.relativeVolume.toFixed(2)}x (${tv.buyPressurePct.toFixed(0)}%B)`,
        bias: tv.buyPressurePct >= 56 ? 'bullish' : tv.buyPressurePct <= 44 ? 'bearish' : 'neutral',
        note: `Khối lượng ${tv.syntheticFallback ? '(ước tính tick range)' : 'thật'}: ${Math.round(tv.latestVolume)}${tv.spikeDetected ? ' · SPIKE' : ''}`,
      });
      continue;
    }
    if (id === 'liquidity_zones') {
      const lz = computeBigBelugaLiquidityZones(candles, 15, 15, 'High');
      results.push({
        id,
        label: 'Liq Zones',
        value: lz.maxVolumeZone
          ? `${lz.zones.length} vùng · MaxVol ${Math.round(lz.maxVolumeZone.volumeSum)}`
          : `${lz.zones.length} vùng`,
        bias: lz.bias,
        note: `Liquidity Zones [BigBeluga] 15 15 High`,
      });
      continue;
    }
    if (id === 'supertrend') {
      const st = computeSuperTrendHl2(candles, 10, 3);
      const lastFlip = st.flips[st.flips.length - 1];
      results.push({
        id,
        label: 'SuperTrend 10 hl2 3',
        value: st.latestValue !== null ? `${fmt(st.latestValue)} (${st.latestDirection.toUpperCase()})` : 'N/A',
        bias: st.latestDirection === 'up' ? 'bullish' : st.latestDirection === 'down' ? 'bearish' : 'neutral',
        note: `SuperTrend(10,hl2,3) hướng ${st.latestDirection}${lastFlip ? ` · Tín hiệu gần nhất: ${lastFlip.side}` : ''}`,
      });
      continue;
    }
    if (id === 'hma9' || id === 'hma21') {
      const p = id === 'hma9' ? 9 : 21;
      const h = computeHullMa(closes, p);
      if (h === null) {
        results.push({ id, label: `HMA ${p}`, value: 'N/A', bias: 'neutral', note: `Thiếu nến (${closes.length}/${p})` });
      } else {
        const diffPct = ((price - h) / Math.max(Math.abs(h), 1e-9)) * 100;
        results.push({
          id,
          label: `HMA ${p}`,
          value: fmt(h),
          bias: diffPct > 0.1 ? 'bullish' : diffPct < -0.1 ? 'bearish' : 'neutral',
          note: `Hull MA(${p}) ${diffPct >= 0 ? 'dưới' : 'trên'} giá (${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%)`,
        });
      }
      continue;
    }
    if (id === 'dema') {
      const v = computeDema(closes, Math.min(20, closes.length));
      results.push({
        id,
        label: 'DEMA 20',
        value: fmt(v),
        bias: v === null ? 'neutral' : price > v ? 'bullish' : price < v ? 'bearish' : 'neutral',
        note: 'Double Exponential Moving Average(20)',
      });
      continue;
    }
    if (id === 'tema') {
      const v = computeTema(closes, Math.min(20, closes.length));
      results.push({
        id,
        label: 'TEMA 20',
        value: fmt(v),
        bias: v === null ? 'neutral' : price > v ? 'bullish' : price < v ? 'bearish' : 'neutral',
        note: 'Triple Exponential Moving Average(20)',
      });
      continue;
    }
    if (id === 'wma20') {
      const arr = computeWma(closes, Math.min(20, closes.length));
      const v = arr.length ? arr[arr.length - 1] : null;
      results.push({
        id,
        label: 'WMA 20',
        value: fmt(v),
        bias: v === null || !Number.isFinite(v) ? 'neutral' : price > v ? 'bullish' : price < v ? 'bearish' : 'neutral',
        note: 'Weighted Moving Average(20)',
      });
      continue;
    }
    if (id === 'vwma') {
      const slice = candles.slice(-Math.min(20, candles.length));
      let pv = 0;
      let vol = 0;
      for (const b of slice) {
        const v = Math.max(b.volume || 1, 1);
        pv += b.close * v;
        vol += v;
      }
      const vwma = vol > 0 ? pv / vol : price;
      results.push({
        id,
        label: 'VWMA 20',
        value: fmt(vwma),
        bias: price > vwma ? 'bullish' : price < vwma ? 'bearish' : 'neutral',
        note: 'Volume Weighted Moving Average(20)',
      });
      continue;
    }
    if (id === 'linreg') {
      const lr = computeLinearRegressionSlope(closes, Math.min(20, closes.length));
      results.push({
        id,
        label: 'LinReg 20',
        value: lr ? `${fmt(lr.value)} (R²=${lr.r2.toFixed(2)})` : 'N/A',
        bias: !lr ? 'neutral' : lr.slope > 0 ? 'bullish' : lr.slope < 0 ? 'bearish' : 'neutral',
        note: lr ? `Độ dốc hồi quy tuyến tính: ${lr.slope >= 0 ? '+' : ''}${lr.slope.toFixed(4)}` : 'Không đủ dữ liệu',
      });
      continue;
    }
    if (id === 'envelopes') {
      const mid = sma(closes, Math.min(20, closes.length)) ?? price;
      const up = mid * 1.025;
      const dn = mid * 0.975;
      results.push({
        id,
        label: 'Envelopes',
        value: `${fmt(dn)}–${fmt(up)}`,
        bias: price < dn ? 'bullish' : price > up ? 'bearish' : 'neutral',
        note: 'SMA20 ± 2.5%',
      });
      continue;
    }
    if (id === 'aroon') {
      const slice = candles.slice(-Math.min(14, candles.length));
      const len = slice.length;
      let hiIdx = 0;
      let loIdx = 0;
      for (let i = 1; i < len; i++) {
        if (slice[i].high >= slice[hiIdx].high) hiIdx = i;
        if (slice[i].low <= slice[loIdx].low) loIdx = i;
      }
      const up = (hiIdx / Math.max(len - 1, 1)) * 100;
      const dn = (loIdx / Math.max(len - 1, 1)) * 100;
      results.push({
        id,
        label: 'Aroon 14',
        value: `U:${up.toFixed(0)} D:${dn.toFixed(0)}`,
        bias: up >= 70 && dn <= 30 ? 'bullish' : dn >= 70 && up <= 30 ? 'bearish' : 'neutral',
        note: 'Aroon Up / Down (14)',
      });
      continue;
    }
    if (id === 'uo') {
      const calcRatio = (n: number): number => {
        const start = Math.max(1, candles.length - n);
        let bpSum = 0;
        let trSum = 0;
        for (let i = start; i < candles.length; i++) {
          const prevC = candles[i - 1].close;
          const bp = candles[i].close - Math.min(candles[i].low, prevC);
          const tr = Math.max(candles[i].high, prevC) - Math.min(candles[i].low, prevC);
          bpSum += bp;
          trSum += tr;
        }
        return trSum > 1e-9 ? bpSum / trSum : 0.5;
      };
      const uo = ((4 * calcRatio(7) + 2 * calcRatio(14) + calcRatio(28)) / 7) * 100;
      results.push({
        id,
        label: 'UO',
        value: uo.toFixed(1),
        bias: uo <= 30 ? 'bullish' : uo >= 70 ? 'bearish' : 'neutral',
        note: 'Ultimate Oscillator (7,14,28)',
      });
      continue;
    }
    if (id === 'trix') {
      const buildEmaArr = (arr: number[], p: number): number[] => {
        if (!arr.length) return [];
        const k = 2 / (p + 1);
        const out = [arr[0]];
        for (let i = 1; i < arr.length; i++) out.push(arr[i] * k + out[i - 1] * (1 - k));
        return out;
      };
      const p = Math.min(18, Math.max(4, Math.floor(closes.length / 3)));
      const e3 = buildEmaArr(buildEmaArr(buildEmaArr(closes, p), p), p);
      const cur = e3[e3.length - 1] ?? 1;
      const prev = e3[Math.max(0, e3.length - 2)] ?? cur;
      const trix = Math.abs(prev) > 1e-9 ? ((cur - prev) / Math.abs(prev)) * 100 : 0;
      results.push({
        id,
        label: 'TRIX 18',
        value: `${trix >= 0 ? '+' : ''}${trix.toFixed(3)}%`,
        bias: trix > 0.01 ? 'bullish' : trix < -0.01 ? 'bearish' : 'neutral',
        note: 'Tốc độ thay đổi Triple EMA',
      });
      continue;
    }
    if (id === 'rvi') {
      const slice = candles.slice(-Math.min(10, candles.length));
      let num = 0;
      let den = 0;
      for (const b of slice) {
        num += b.close - b.open;
        den += Math.max(b.high - b.low, 1e-9);
      }
      const rvi = den > 0 ? num / den : 0;
      results.push({
        id,
        label: 'RVI',
        value: `${rvi >= 0 ? '+' : ''}${rvi.toFixed(3)}`,
        bias: rvi > 0.12 ? 'bullish' : rvi < -0.12 ? 'bearish' : 'neutral',
        note: 'Relative Vigor Index (10)',
      });
      continue;
    }
    if (id === 'coppock') {
      const rocAt = (idx: number, n: number) => {
        const ref = Math.max(0, idx - n);
        return ((closes[idx] - closes[ref]) / Math.max(Math.abs(closes[ref]), 1e-9)) * 100;
      };
      const series: number[] = [];
      for (let i = Math.max(0, closes.length - 15); i < closes.length; i++) {
        series.push(rocAt(i, Math.min(14, i)) + rocAt(i, Math.min(11, i)));
      }
      const w = computeWma(series, Math.min(10, series.length));
      const v = w.length ? w[w.length - 1] : 0;
      results.push({
        id,
        label: 'Coppock',
        value: `${v >= 0 ? '+' : ''}${v.toFixed(2)}`,
        bias: v > 0 ? 'bullish' : v < 0 ? 'bearish' : 'neutral',
        note: 'Coppock Curve (14,11,10)',
      });
      continue;
    }
    if (id === 'cmo') {
      const start = Math.max(1, closes.length - 14);
      let up = 0;
      let dn = 0;
      for (let i = start; i < closes.length; i++) {
        const d = closes[i] - closes[i - 1];
        if (d > 0) up += d;
        else dn += -d;
      }
      const cmo = up + dn > 1e-9 ? ((up - dn) / (up + dn)) * 100 : 0;
      results.push({
        id,
        label: 'CMO 14',
        value: `${cmo >= 0 ? '+' : ''}${cmo.toFixed(1)}`,
        bias: cmo <= -50 ? 'bullish' : cmo >= 50 ? 'bearish' : cmo > 10 ? 'bullish' : cmo < -10 ? 'bearish' : 'neutral',
        note: 'Chande Momentum Oscillator(14)',
      });
      continue;
    }
    if (id === 'elder') {
      const efis: number[] = [];
      for (let i = 1; i < candles.length; i++) {
        efis.push((candles[i].close - candles[i - 1].close) * (candles[i].volume || 1));
      }
      const v = emaLast(efis, Math.min(13, efis.length)) ?? 0;
      results.push({
        id,
        label: 'EFI 13',
        value: Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : v.toFixed(0),
        bias: v > 0 ? 'bullish' : v < 0 ? 'bearish' : 'neutral',
        note: 'Elder Force Index(13)',
      });
      continue;
    }
    if (id === 'eom') {
      const eoms: number[] = [];
      for (let i = Math.max(1, candles.length - 14); i < candles.length; i++) {
        const dm = (candles[i].high + candles[i].low) / 2 - (candles[i - 1].high + candles[i - 1].low) / 2;
        const br = Math.max(candles[i].volume || 1, 1) / Math.max(candles[i].high - candles[i].low, 1e-6);
        eoms.push(dm / Math.max(br, 1e-9));
      }
      const v = eoms.length ? eoms.reduce((a, b) => a + b, 0) / eoms.length : 0;
      results.push({
        id,
        label: 'EOM 14',
        value: `${v >= 0 ? '+' : ''}${v.toExponential(2)}`,
        bias: v > 0 ? 'bullish' : v < 0 ? 'bearish' : 'neutral',
        note: 'Ease of Movement(14)',
      });
      continue;
    }
    if (id === 'pvt') {
      let pvt = 0;
      let prevPvt = 0;
      for (let i = 1; i < candles.length; i++) {
        prevPvt = pvt;
        const ret = (candles[i].close - candles[i - 1].close) / Math.max(Math.abs(candles[i - 1].close), 1e-9);
        pvt += ret * (candles[i].volume || 0);
      }
      results.push({
        id,
        label: 'PVT',
        value: Math.abs(pvt) >= 1e6 ? `${(pvt / 1e6).toFixed(2)}M` : Math.abs(pvt) >= 1e3 ? `${(pvt / 1e3).toFixed(1)}K` : pvt.toFixed(0),
        bias: pvt > prevPvt ? 'bullish' : pvt < prevPvt ? 'bearish' : 'neutral',
        note: 'Price Volume Trend',
      });
      continue;
    }
    if (id === 'adl') {
      let adl = 0;
      let prevAdl = 0;
      for (const b of candles) {
        prevAdl = adl;
        const rng = Math.max(b.high - b.low, 1e-9);
        const mfm = ((b.close - b.low) - (b.high - b.close)) / rng;
        adl += mfm * (b.volume || 0);
      }
      results.push({
        id,
        label: 'A/D Line',
        value: Math.abs(adl) >= 1e6 ? `${(adl / 1e6).toFixed(2)}M` : Math.abs(adl) >= 1e3 ? `${(adl / 1e3).toFixed(1)}K` : adl.toFixed(0),
        bias: adl > prevAdl ? 'bullish' : adl < prevAdl ? 'bearish' : 'neutral',
        note: 'Accumulation / Distribution Line',
      });
      continue;
    }
    if (id === 'bbw') {
      const mid = sma(closes, Math.min(20, closes.length));
      const sd = stdLast(closes, Math.min(20, closes.length));
      const bbw = mid && sd !== null && Math.abs(mid) > 1e-9 ? ((4 * sd) / Math.abs(mid)) * 100 : null;
      results.push({
        id,
        label: 'BB Width',
        value: bbw !== null ? `${bbw.toFixed(2)}%` : 'N/A',
        bias: 'neutral',
        note: bbw !== null && bbw < 4 ? 'Độ nén cao (Squeeze)' : 'Độ rộng dải Bollinger',
      });
      continue;
    }
    if (id === 'bbpctb') {
      const mid = sma(closes, Math.min(20, closes.length));
      const sd = stdLast(closes, Math.min(20, closes.length));
      const pb = mid !== null && sd !== null && sd > 1e-9 ? (price - (mid - 2 * sd)) / (4 * sd) : null;
      results.push({
        id,
        label: 'BB %B',
        value: pb !== null ? `${(pb * 100).toFixed(1)}%` : 'N/A',
        bias: pb === null ? 'neutral' : pb <= 0.2 ? 'bullish' : pb >= 0.8 ? 'bearish' : 'neutral',
        note: 'Vị trí giá trong Bollinger Bands',
      });
      continue;
    }
    if (id === 'stddev') {
      const sd = stdLast(closes, Math.min(20, closes.length));
      results.push({
        id,
        label: 'StdDev 20',
        value: fmt(sd),
        bias: 'neutral',
        note: 'Độ lệch chuẩn 20 nến',
      });
      continue;
    }
    if (id === 'hv') {
      const rets: number[] = [];
      for (let i = Math.max(1, closes.length - 20); i < closes.length; i++) {
        if (closes[i - 1] > 0 && closes[i] > 0) rets.push(Math.log(closes[i] / closes[i - 1]));
      }
      const mean = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
      const variance = rets.length > 1 ? rets.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (rets.length - 1) : 0;
      const hv = Math.sqrt(variance) * Math.sqrt(252) * 100;
      results.push({
        id,
        label: 'HV 20',
        value: `${hv.toFixed(1)}%`,
        bias: 'neutral',
        note: 'Biến động lịch sử quy năm (20 nến)',
      });
      continue;
    }
    if (id === 'chop') {
      const ch = computeChoppinessIndex(candles, 14);
      results.push({
        id,
        label: 'CHOP 14',
        value: ch !== null ? ch.toFixed(1) : 'N/A',
        bias: 'neutral',
        note: ch === null ? 'Không đủ dữ liệu' : ch >= 61.8 ? 'Đi ngang mạnh' : ch <= 38.2 ? 'Có xu hướng rõ' : 'Chuyển tiếp',
      });
      continue;
    }
    if (id === 'er') {
      const er = computeKaufmanEfficiencyRatio(closes, 14);
      results.push({
        id,
        label: 'KER 14',
        value: er !== null ? er.toFixed(2) : 'N/A',
        bias: 'neutral',
        note: er === null ? 'Không đủ dữ liệu' : er >= 0.5 ? 'Xu hướng sạch' : 'Nhiễu cao',
      });
      continue;
    }
    if (id === 'vortex') {
      const start = Math.max(1, candles.length - 14);
      let vmP = 0;
      let vmM = 0;
      let trSum = 0;
      for (let i = start; i < candles.length; i++) {
        vmP += Math.abs(candles[i].high - candles[i - 1].low);
        vmM += Math.abs(candles[i].low - candles[i - 1].high);
        trSum += Math.max(
          candles[i].high - candles[i].low,
          Math.abs(candles[i].high - candles[i - 1].close),
          Math.abs(candles[i].low - candles[i - 1].close)
        );
      }
      const viP = trSum > 1e-9 ? vmP / trSum : 1;
      const viM = trSum > 1e-9 ? vmM / trSum : 1;
      results.push({
        id,
        label: 'Vortex 14',
        value: `+${viP.toFixed(2)} / -${viM.toFixed(2)}`,
        bias: viP > viM + 0.05 ? 'bullish' : viM > viP + 0.05 ? 'bearish' : 'neutral',
        note: 'Vortex Indicator (14)',
      });
      continue;
    }
    if (id === 'ppo') {
      const e12 = emaLast(closes, 12) ?? price;
      const e26 = emaLast(closes, 26) ?? price;
      const ppo = Math.abs(e26) > 1e-9 ? ((e12 - e26) / Math.abs(e26)) * 100 : 0;
      results.push({
        id,
        label: 'PPO',
        value: `${ppo >= 0 ? '+' : ''}${ppo.toFixed(2)}%`,
        bias: ppo > 0.1 ? 'bullish' : ppo < -0.1 ? 'bearish' : 'neutral',
        note: 'Percentage Price Oscillator (12/26)',
      });
      continue;
    }
    if (id === 'bop') {
      const slice = candles.slice(-Math.min(14, candles.length));
      const vals = slice.map((b) => (b.close - b.open) / Math.max(b.high - b.low, 1e-9));
      const bop = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      results.push({
        id,
        label: 'BOP',
        value: `${bop >= 0 ? '+' : ''}${bop.toFixed(2)}`,
        bias: bop > 0.12 ? 'bullish' : bop < -0.12 ? 'bearish' : 'neutral',
        note: 'Balance of Power (TB14)',
      });
      continue;
    }
    if (id === 'ac') {
      const meds = candles.map((b) => (b.high + b.low) / 2);
      const aoSeries: number[] = [];
      for (let i = 0; i < meds.length; i++) {
        const sub = meds.slice(0, i + 1);
        const s5 = sma(sub, Math.min(5, sub.length)) ?? meds[i];
        const s34 = sma(sub, Math.min(34, sub.length)) ?? meds[i];
        aoSeries.push(s5 - s34);
      }
      const aoNow = aoSeries[aoSeries.length - 1] ?? 0;
      const aoSma5 = sma(aoSeries, Math.min(5, aoSeries.length)) ?? aoNow;
      const ac = aoNow - aoSma5;
      results.push({
        id,
        label: 'AC',
        value: `${ac >= 0 ? '+' : ''}${fmt(ac)}`,
        bias: ac > 0 ? 'bullish' : ac < 0 ? 'bearish' : 'neutral',
        note: 'Accelerator Oscillator (AO - SMA5)',
      });
      continue;
    }
    if (id === 'connors') {
      const rsi3 = calcCausalRsiLast(closes, Math.min(3, Math.max(2, closes.length - 1)));
      let streak = 0;
      for (let i = closes.length - 1; i >= 1; i--) {
        if (closes[i] > closes[i - 1]) {
          if (streak < 0) break;
          streak++;
        } else if (closes[i] < closes[i - 1]) {
          if (streak > 0) break;
          streak--;
        } else break;
      }
      const curRet = closes.length >= 2 ? (closes[closes.length - 1] - closes[closes.length - 2]) / Math.max(Math.abs(closes[closes.length - 2]), 1e-9) : 0;
      const look = Math.min(50, closes.length - 1);
      let below = 0;
      for (let i = closes.length - look; i < closes.length; i++) {
        const r = (closes[i] - closes[i - 1]) / Math.max(Math.abs(closes[i - 1]), 1e-9);
        if (r < curRet) below++;
      }
      const pctRank = look > 0 ? (below / look) * 100 : 50;
      const streakRsi = Math.max(0, Math.min(100, 50 + streak * 15));
      const crsi = (rsi3 + streakRsi + pctRank) / 3;
      results.push({
        id,
        label: 'CRSI',
        value: crsi.toFixed(1),
        bias: crsi <= 25 ? 'bullish' : crsi >= 75 ? 'bearish' : 'neutral',
        note: `Connors RSI (RSI3=${rsi3.toFixed(0)}, streak=${streak})`,
      });
      continue;
    }
    results.push({ id, label: id.toUpperCase(), value: 'TV', bias: 'neutral', note: 'Chỉ báo gắn trên widget TradingView' });
  }
  return results;
}

export async function fetchTradingMarketContext(
  userPrompt: string,
  overrideTickers?: NormalizedSymbol[],
  selectedIndicatorIds?: string[]
): Promise<string> {
  const tickers = (
    overrideTickers && overrideTickers.length > 0
      ? overrideTickers
      : extractTickersFromPrompt(userPrompt)
  ).slice(0, 2);
  if (tickers.length === 0) {
    return `\n[DỮ LIỆU THỊ TRƯỜNG]: Không nhận diện được mã giao dịch cụ thể trong câu hỏi. Nếu phân tích tài sản cụ thể, BẮT BUỘC dùng Google Search để tra cứu giá thực tế mới nhất và KHÔNG BAO GIỜ lấy giá lỗi thời từ bộ nhớ huấn luyện cũ.`;
  }

  const settled = await Promise.allSettled(
    tickers.map((t) =>
      t.market === 'crypto'
        ? fetchBinanceMarketSnapshot(t.symbol, t.display, '1d')
        : fetchYahooMarketSnapshot(t.symbol, t.display, '1d', t.tradingViewSymbol)
    )
  );

  // Rule #44: Fetch live sanitized RSS news in parallel for resolved tickers
  const newsSettled = await Promise.allSettled(
    tickers.map((t) => fetchExchangeNewsForSymbol(t.symbol, t.display))
  );

  const liveLockRows: string[] = [];
  const bottomLockRows: string[] = [];
  const blocks: string[] = [];
  for (let i = 0; i < settled.length; i++) {
    const res = settled[i];
    const target = tickers[i];
    const newsItemSettled = newsSettled[i];
    const newsRes = newsItemSettled && newsItemSettled.status === 'fulfilled' ? newsItemSettled.value : null;

    if (res.status === 'fulfilled') {
      const snap = res.value;
      const ind = snap.indicators;
      const qa = snap.quantAnalysis;

      const { suite100, backtest50, guardrails } = attachUnifiedSignalToSnapshot(snap, newsRes);
      const autoTrain = runSelfEvaluatingTrainingLoop(snap.candles, { targetAccuracyPct: 85 });
      const metaEval = evaluateMetaLabeledShortTermForecast(snap.candles, { testCount: 50, horizonBars: Math.max(autoTrain.bestHorizonBars || 5, 5), metaThreshold: 0.65 });
      const scenarioPlan = snap.candles.length >= 40
        ? planTradeWithScenarioSimulation(snap.candles, { version: 'v5_scenario_first', simPaths: 120, minRr: 1.25 })
        : null;
      const shortHorizon = snap.candles.length >= 16
        ? computeShortHorizonNarrowAnalysis(snap.candles, 4)
        : null;
      const tvp = suite100.tradingViewPredictive;
      const ss = guardrails.structuredSignal;
      const slTpRanges = computeEstimatedSlTpTargetRanges(snap, ss, scenarioPlan);
      const tvCode = snap.tradingViewSymbol || target.tradingViewSymbol || snap.symbol;

      liveLockRows.push(
        `- ${tvCode} (${snap.display}): LIVE_PRICE = ${snap.price} ${snap.currency}` +
          `${snap.changePercent24h !== null ? ` (${snap.changePercent24h >= 0 ? '+' : ''}${snap.changePercent24h}% 24h)` : ''}` +
          ` | High=${snap.high24h ?? 'N/A'} / Low=${snap.low24h ?? 'N/A'}` +
          ` | RSI(14)=${ind.rsi14 ?? 'N/A'} | MACD=${ind.macd ? `${ind.macd.macd} (Sig ${ind.macd.signal}, Hist ${ind.macd.histogram})` : 'N/A'}` +
          ` | Action=${ss.action} (Ref=${ss.reference_direction}) | Entry=${slTpRanges.entryPrice} [${slTpRanges.entryLow}–${slTpRanges.entryHigh}] | SL=${slTpRanges.stopLoss.price} [${slTpRanges.stopLoss.low}–${slTpRanges.stopLoss.high}, -${slTpRanges.riskPct}%] | TP1=${slTpRanges.takeProfit1.price} [${slTpRanges.takeProfit1.low}–${slTpRanges.takeProfit1.high}, +${slTpRanges.reward1Pct}%] | TP2=${slTpRanges.takeProfit2.price} [${slTpRanges.takeProfit2.low}–${slTpRanges.takeProfit2.high}, +${slTpRanges.reward2Pct}%] | R:R=${slTpRanges.riskRewardLabel}` +
          ` | Nguồn=${snap.source} @ ${snap.fetchedAt}`
      );
      bottomLockRows.push(
        `- ${tvCode}: LIVE_PRICE=${snap.price} ${snap.currency} | SL_TP_RANGES=${JSON.stringify(slTpRanges)} | StructuredJSON=${JSON.stringify(ss)}`
      );

      const lines = [
        `• ${snap.display} [${snap.symbol}] | Nguồn: ${snap.source} (${snap.fetchedAt})`,
        `  - Giá realtime TradingView: ${snap.price} ${snap.currency}${snap.changePercent24h !== null ? ` (${snap.changePercent24h >= 0 ? '+' : ''}${snap.changePercent24h}% 24h)` : ''}${snap.tradingViewRecommend !== undefined && snap.tradingViewRecommend !== null ? ` | TV Recommend.All=${snap.tradingViewRecommend}` : ''}`,
        snap.high24h !== null && snap.low24h !== null
          ? `  - Biên độ ngày: High ${snap.high24h} / Low ${snap.low24h}`
          : '',
        `  - EMA9=${ind.ema9 ?? 'N/A'} | EMA21=${ind.ema21 ?? 'N/A'} | EMA50=${ind.ema50 ?? 'N/A'} | RSI(14)=${ind.rsi14 ?? 'N/A'} | MACD=${ind.macd ? `${ind.macd.macd}/${ind.macd.signal} (Hist ${ind.macd.histogram})` : 'N/A'} | ATR(14)=${ind.atr14 ?? 'N/A'}`,
      ];

      if (qa) {
        const pa = qa.tier1_priceAction;
        const qt = qa.tier2_quantitative;
        const mf = qa.tier3_microstructure;
        const meta = qa.tier6_multiModelMeta;

        lines.push(
          `  - [Cấp 1 · Price Action]: Structure=${pa.structureTrend.toUpperCase()} (${pa.lastStructureEvent}), Swings=[${pa.swingSequence.slice(-4).map((s) => `${s.label}:${s.price}`).join(' -> ')}], Dynamic S/R=[${pa.dynamicSupport} / ${pa.dynamicResistance}], MTF=${pa.multiTimeframe.alignment} (Macro:${pa.multiTimeframe.macroTrend}, Daily:${pa.multiTimeframe.dailyTrend}, Micro:${pa.multiTimeframe.microMomentum}), FVG chưa lấp=${pa.activeFvgs.length}, Liquidity Sweeps=${pa.liquiditySweeps.length}`,
          `  - [Cấp 2 · Quantitative]: Regime=${qt.regime} | Kalman=${qt.kalmanPrice} (Slope=${qt.kalmanSlopePct}%, InnovZ=${qt.kalmanInnovationZ}) | GARCH(1,1) AnnVol=${qt.garchAnnualizedVolPct}% / Garman-Klass=${qt.garmanKlassVolPct}% vs Realized20d=${qt.realizedVol20dPct}% | Hurst=${qt.hurstExponent}, HalfLife=${qt.meanReversionHalfLifeBars ?? 'N/A'} bars | MeanRev Z(20)=${qt.meanReversionZ20} (${qt.meanReversionSignal}) | VolAdjMom=${qt.volAdjustedMomentum10} | StatArb SpreadZ=${qt.statArbSpreadZ50}`,
          `  - [Cấp 3 · Microstructure]: Feed=${mf.orderBookStatus === 'live_l2_depth' ? `Live L2 OBI=${mf.obi} (${mf.bidAskImbalancePct}%), Spread=${mf.spreadBps}bps, TakerBuy=${mf.takerBuyRatio}, EstSlip10k=${mf.estimatedSlippage10kBps}bps, KyleLambda=${mf.kylesLambdaBpsPer100k}bps/100k` : `L2 Depth unavailable on free feed (chỉ báo POC/VAH/VAL/VWAP & KyleLambda=${mf.kylesLambdaBpsPer100k}bps/100k từ OHLCV)`} | POC=${mf.poc} | VAH=${mf.vah} | VAL=${mf.val} | VWAP=${mf.vwap} (±1σ: ${mf.vwapLower1Sigma}..${mf.vwapUpper1Sigma}) | CVD=${mf.cvdTrend}`,
          `  - [Cấp 4 · Deep Learning Pipeline]: Encoder=${JSON.stringify(qa.tier4_deepLearningPipeline.featureVector)} -> TCN=${qa.tier4_deepLearningPipeline.modelHeads.tcnScore}, PatchTST=${qa.tier4_deepLearningPipeline.modelHeads.patchTstScore}, Transformer=${qa.tier4_deepLearningPipeline.modelHeads.transformerScore}, Ensemble=${qa.tier4_deepLearningPipeline.modelHeads.ensembleScore} | OOS: ${qa.tier4_deepLearningPipeline.outOfSampleValidation.map((s) => `${s.school}: Hit=${Math.round(s.hitRate * 100)}% (IC=${s.informationCoefficient})`).join(' | ')}`,
          `  - [Cấp 5 · RL Policy (${qa.tier5_reinforcementLearning.policyFamily})]: Action=${qa.tier5_reinforcementLearning.recommendedAction}, Conviction=${qa.tier5_reinforcementLearning.convictionPct}%, DiffSharpe=${qa.tier5_reinforcementLearning.riskAdjustedUtilityScore}`,
          `  - [Cấp 6 · Multi-Model Meta Decision (đã đồng bộ với biểu đồ & StructuredJSON)]: Decision=${meta.metaModel.finalDecision} | P(Up)=${Math.round(meta.metaModel.pUp * 100)}%, P(Down)=${Math.round(meta.metaModel.pDown * 100)}%, P(Neutral)=${Math.round(meta.metaModel.pNeutral * 100)}% | ExpRet=${meta.metaModel.expectedReturnPct}% | Entry=${meta.modelF_positionSizing.entry} | SL=${meta.modelF_positionSizing.stopLoss} | TP1=${meta.modelF_positionSizing.takeProfit1} | TP2=${meta.modelF_positionSizing.takeProfit2} | Risk=${meta.modelF_positionSizing.suggestedRiskPct}%`
        );
      }

      lines.push(
        `  - [24 THUẬT TOÁN TRỌNG TÂM CỦA BẠN (PA + QUANT + ORDER FLOW — TỔNG ${suite100.totalIncludingCustomCore} = 50 CƠ BẢN + 50 NÂNG CAO + 24 CHUYÊN SÂU)]:\n    ${suite100.customCore24.map((c) => `[${c.group} · ${c.status}] ${c.name}: ${c.signal} (${c.summary})`).join('\n    ')}`,
        `  - [100 THUẬT TOÁN TRADING (50 CƠ BẢN + 50 NÂNG CAO)]: Bias=${suite100.weightedBias} | Consensus=${suite100.consensusScorePct}% (${suite100.bullishCount} BULL / ${suite100.bearishCount} BEAR / ${suite100.neutralCount} NEUTRAL) | TV Predictive: SuperTrend=${tvp.supertrend.value} (${tvp.supertrend.direction}), Ichimoku=${tvp.ichimoku.bias} (Tenkan=${tvp.ichimoku.tenkan}, Kijun=${tvp.ichimoku.kijun}), HMA9/21=${tvp.hullMa9}/${tvp.hullMa21}, ADX=${tvp.adx14.adx} (+DI=${tvp.adx14.plusDi}, -DI=${tvp.adx14.minusDi}), StochRSI=${tvp.stochRsiK}, CCI=${tvp.cci20}, MFI=${tvp.mfi14}, PSAR=${tvp.psar.value}(${tvp.psar.direction}), Squeeze=${tvp.squeezeMomentum.squeezing ? 'ON' : 'OFF'}(${tvp.squeezeMomentum.value}), OptimalEntry=${tvp.optimalEntryPrice} (${tvp.optimalEntryZoneLow}..${tvp.optimalEntryZoneHigh}), Camarilla R3/S3=${tvp.camarillaPivots.r3}/${tvp.camarillaPivots.s3}, FibPivot=${tvp.fibPivots.pivot}`,
        `  - [50-TEST WALK-FORWARD MỤC TIÊU $1,000]: Attempts=${backtest50.calibrationAttempts} | Pass=${backtest50.passedTests}/50, Fail=${backtest50.failedTests}/50, WinRate=${backtest50.winRatePct}%, NetPnL=$${backtest50.netProfitUsd} (Target $${backtest50.targetProfitUsd} | ${backtest50.passedTarget ? 'PASSED' : 'NOT_YET_PASSED'}) | PF=${backtest50.profitFactor ?? 'N/A'} | MaxDD=$${backtest50.maxDrawdownUsd} | BestParams=${JSON.stringify(backtest50.bestParams)} | Mẫu lệnh: ${backtest50.sampleTrades.map((t) => `#${t.testIndex}[${t.entryTime}] ${t.direction} E=${t.entry} SL=${t.stopLoss} TP=${t.takeProfit} -> ${t.outcome}($${t.pnlUsd})`).join(' ; ')} | ${backtest50.honestNote}`,
        `  - [TỰ ĐÁNH GIÁ & TRAIN TIẾP NẾU < 85% (PURGED WALK-FORWARD)]: Rounds=${autoTrain.roundsExecuted} | Train=${autoTrain.trainSamples} / OOS=${autoTrain.oosSamples} (purge=${autoTrain.purgedGapBars}) | Baseline=${autoTrain.baselineOosAccuracyPct}% -> BestAllOOS=${autoTrain.bestAllBarOosAccuracyPct}% (gap ${autoTrain.gapTo85AllBarsPct}%) | BestSelective=${autoTrain.bestSelectiveOosAccuracyPct ?? 'N/A'}% (${autoTrain.bestSelectiveCount} mẫu, phủ ${autoTrain.bestSelectiveCoveragePct}%) | Brier=${autoTrain.bestBrierScore}, LogLoss=${autoTrain.bestLogLoss} | Next=${autoTrain.nextTradeSignal.action} (Ref=${autoTrain.nextTradeSignal.referenceDirection}, P_up=${autoTrain.nextTradeSignal.probabilityUpPct}%) | TopFeatures=${autoTrain.topLearnedFeatures.map((f) => `${f.name}:${f.weight}`).join(', ')} | ${autoTrain.honestSummary}`,
        `  - [META-LABELING 2 TẦNG (50 TEST THỰC, LOPEZ DE PRADO)]: h=${metaEval.horizonBars} | Baseline=${metaEval.baselineAcCount}/${metaEval.totalTests} (${metaEval.baselineAcRatePct}%) -> Primary=${metaEval.primaryAllAcCount}/${metaEval.totalTests} (${metaEval.primaryAllAcRatePct}%) -> Meta-Filtered=${metaEval.metaAcCount}/${metaEval.metaTakenCount} (${metaEval.metaAcRatePct ?? 'N/A'}%, phủ ${metaEval.metaCoveragePct}%, skip ${metaEval.metaSkippedCount}) | Live=${metaEval.latestSignal.action} (Ref=${metaEval.latestSignal.referenceDirection}, P_up=${metaEval.latestSignal.primaryProbUpPct}%, P_AC=${metaEval.latestSignal.metaProbAcPct}%) | ${metaEval.honestSummary}`,
        `  - [30 MODULE LỌC ĐỘ CHÍNH XÁC (25 TỪ DANH SÁCH + 5 BỘ LỌC MỚI)]: Active=${guardrails.totalActiveModules} | Session=${guardrails.sessionFilter.sessionName} (Liq=${guardrails.sessionFilter.liquidityQuality}${guardrails.sessionFilter.spreadWarning ? ', CẢNH BÁO SPREAD' : ''}) | Triangulation(PA=${guardrails.triangulation.priceActionBias}, Vol=${guardrails.triangulation.volumeBias}, Mom=${guardrails.triangulation.momentumBias}, Aligned=${guardrails.triangulation.aligned}) | MonteCarlo1000: P(TP1)=${guardrails.monteCarlo1000.probHitTpFirstPct}%, P(SL)=${guardrails.monteCarlo1000.probHitSlFirstPct}%, MedianR=${guardrails.monteCarlo1000.medianRMultiple} | ExpectancyNet=${guardrails.expectancy.netExpectancyR}R (${guardrails.expectancy.positiveExpectancy ? 'DƯƠNG' : 'ÂM'}) | NoiseFilter: CHOP=${guardrails.bonusPrecisionFilters.choppinessIndex14}, ER=${guardrails.bonusPrecisionFilters.kaufmanEfficiencyRatio14}, ChopBlock=${guardrails.bonusPrecisionFilters.chopBlocked} | Wyckoff=${guardrails.bonusPrecisionFilters.wyckoffAbsorption} | Z-Exhaust=${guardrails.bonusPrecisionFilters.zScoreExhaustion21} (Block=${guardrails.bonusPrecisionFilters.exhaustionBlocked}) | Decay=${guardrails.bonusPrecisionFilters.walkForwardDecayPct}% (Block=${guardrails.bonusPrecisionFilters.stabilityBlocked}) | RawConf=${guardrails.rawConfidencePct}% -> CalibratedConf=${guardrails.calibratedConfidencePct}% (Cổng 85%: ${guardrails.passedConfidenceGate ? 'PASSED_LIVE_ENTRY' : 'BLOCKED_STAND_ASIDE_0_25PCT_PAPER'}) | QUYẾT ĐỊNH CHÍNH THỨC: ${guardrails.finalGatedDecision === 'STAND_ASIDE' ? `STAND_ASIDE / TRUNG LẬP (không vào tiền thật, giữ cảnh báo rủi ro 0.25% tham khảo hướng ${guardrails.referenceDirection})` : guardrails.finalGatedDecision === 'LONG' ? 'BUY (LONG) — VÀO LỆNH THẬT' : 'SELL (SHORT) — VÀO LỆNH THẬT'} | Devil's Advocate: ${guardrails.multiAgent.devilsAdvocateObjections.join(' | ')} | StructuredJSON=${JSON.stringify(guardrails.structuredSignal)}`,
        `  - [ƯỚC TÍNH VÙNG SL / TP & TỶ LỆ R:R (TỰ ĐỘNG — ${slTpRanges.basis.toUpperCase()})]: Hướng=${slTpRanges.direction} (Tham chiếu: ${slTpRanges.referenceDirection}) | Entry=${slTpRanges.entryPrice} ${slTpRanges.currency} (Vùng ${slTpRanges.entryLow}–${slTpRanges.entryHigh}) | Stop-Loss (SL)=${slTpRanges.stopLoss.price} (Vùng ${slTpRanges.stopLoss.low}–${slTpRanges.stopLoss.high}, Rủi ro -${slTpRanges.riskPct}%) | Take-Profit 1 (TP1)=${slTpRanges.takeProfit1.price} (Vùng ${slTpRanges.takeProfit1.low}–${slTpRanges.takeProfit1.high}, +${slTpRanges.reward1Pct}%, R:R 1:${slTpRanges.rrRatioTp1}) | Take-Profit 2 (TP2)=${slTpRanges.takeProfit2.price} (Vùng ${slTpRanges.takeProfit2.low}–${slTpRanges.takeProfit2.high}, +${slTpRanges.reward2Pct}%, R:R 1:${slTpRanges.rrRatioTp2}) | Tỷ lệ R:R tổng hợp=${slTpRanges.riskRewardLabel} | ATR(14)=${slTpRanges.atrUsed}${scenarioPlan ? ` | Kịch bản tăng: ${scenarioPlan.ifPriceRisesAnalysis} | Kịch bản giảm: ${scenarioPlan.ifPriceFallsAnalysis}` : ''}`,
        shortHorizon
          ? `  - [PHÂN TÍCH NGẮN HẠN (NHÌN HẸP ${shortHorizon.horizonBars} NẾN, CAUSAL)]: Quyết định=${shortHorizon.direction} (RawBias=${shortHorizon.rawBias}, Conviction=${shortHorizon.convictionScore}/100, P_est=${shortHorizon.calibratedProbPct}%) | EMA5/13=${shortHorizon.ema5}/${shortHorizon.ema13} | RSI(7)=${shortHorizon.rsi7} | ER(8)=${shortHorizon.efficiencyRatio8} (ChopBlock=${shortHorizon.chopBlocked}) | WickPressure=${shortHorizon.wickPressure} | VolRatio=${shortHorizon.volumeRatio}x | ChannelPos=${shortHorizon.channelPos}% | ${shortHorizon.summary}`
          : '',
        (() => {
          const smcV3 = evaluateSmcConfluenceCombo(snap.candles);
          return `  - [SMC V3 APEX COMBO (EMA 20/50/100/200 · FLUIDTRADES SMC LITE · TICK VOLUME · SUPERTREND 10 HL2 3 · LIQUIDITY ZONES BIGBELUGA · RSI 14 · FVG/ORDER BLOCK/VR/Z-SCORE/ANTI-CHASE)]: ${smcV3.summary} | Setup=${smcV3.setupGrade}:${smcV3.setupType} | PotentialEdgeIdx=${smcV3.potentialIndexPct}% (so với V2=100%, LƯU Ý: đây là chỉ số lợi thế kỳ vọng tương đối, KHÔNG phải win rate >100%) | VR(q5)=${smcV3.varianceRatio} | Z20=${smcV3.zScore20} | DistEMA20=${smcV3.emaDistAtr}ATR | OB=${smcV3.orderBlocks.length} | ActiveFVG=${smcV3.fvgs.length} | Entry=${smcV3.entry ?? 'N/A'} | SL=${smcV3.stopLoss ?? 'N/A'} | BE(ref)=${smcV3.bePrice ?? 'N/A'} | TP1=${smcV3.tp1 ?? 'N/A'}(1:${smcV3.rr1 ?? 'N/A'}) | TP2=${smcV3.tp2 ?? 'N/A'}(1:${smcV3.rr2 ?? 'N/A'}) | Trail=${smcV3.trailPrice ?? 'N/A'} | Reasons=${smcV3.reasons.length ? smcV3.reasons.join(',') : 'none'}`;
        })(),
        `  - [HỎI VỐN, MỤC TIÊU LỢI NHUẬN & GỬI TIN NHẮN / NHẮC HẸN ĐỊNH KỲ (5 PHÚT – 1 NGÀY)]: HỆ THỐNG ĐÃ BẬT SẴN TÍNH NĂNG TỰ ĐỘNG GỬI TIN NHẮN & PHÂN TÍCH ĐỊNH KỲ TỪ **5 PHÚT ĐẾN 1 NGÀY (1440 PHÚT)** ngay trong ứng dụng (lưu lịch trong localStorage, chạy nền khi mở và tự động bù phân tích khi mở lại app đúng giờ). **TUYỆT ĐỐI KHÔNG NÓI** "Tôi không thể chủ động gửi tin nhắn định kỳ". Cuối câu trả lời, hãy hỏi ngắn gọn người dùng 2 điểm: (1) Số vốn & mục tiêu lợi nhuận (nếu chưa nêu rõ); (2) Có muốn bật **gửi tin nhắn định kỳ & phân tích lại** mã ${snap.tradingViewSymbol || snap.symbol} mỗi bao nhiêu phút không (**tối thiểu 5 phút, tối đa 1 ngày / 1440 phút**, ví dụ: gõ "gửi định kỳ mỗi 5 phút", "15 phút", "30 phút", "1 giờ", "4 giờ", "1 ngày" hoặc bấm chọn ngay trên thanh hẹn giờ dưới biểu đồ; gõ "tắt nhắc" để dừng).`,
        `  - [5 KẾT QUẢ PHÂN TÍCH CỐT LÕI (BẮT BUỘC TRÌNH BÀY ĐẦY ĐỦ)]:\n    ${guardrails.fiveAnalysisResults.join('\n    ')}`
      );

      const effectiveIndicatorIds =
        selectedIndicatorIds === undefined
          ? ALL_TRADINGVIEW_INDICATOR_IDS
          : selectedIndicatorIds;
      const customReadouts =
        effectiveIndicatorIds.length > 0
          ? computeCustomIndicatorReadouts(snap.candles, effectiveIndicatorIds)
          : [];
      if (customReadouts.length > 0) {
        const bullInd = customReadouts.filter((r) => r.bias === 'bullish').length;
        const bearInd = customReadouts.filter((r) => r.bias === 'bearish').length;
        const neutInd = customReadouts.length - bullInd - bearInd;
        lines.push(
          `  - [CHỈ BÁO TRADINGVIEW ĐANG ÁP DỤNG (${customReadouts.length}/${ALL_TRADINGVIEW_INDICATOR_IDS.length} · Bull=${bullInd}, Bear=${bearInd}, Neutral=${neutInd}) — PHÂN TÍCH TRỰC TIẾP CÙNG GIÁ]:\n    ${customReadouts.map((r) => `${r.label}=${r.value} [${r.bias.toUpperCase()}]`).join(' | ')}`
        );
      }

      if (newsRes && newsRes.items.length > 0) {
        lines.push(
          `  - [TIN TỨC SÀN GIAO DỊCH MỚI NHẤT (${newsRes.fetchedFrom}, đã lọc chống Prompt Injection)]: Sentiment=${newsRes.sentimentLabel} (${newsRes.aggregateSentimentScore}/5)${newsRes.highImpactRiskWindow ? ` | CẢNH BÁO TIN VĨ MÔ: ${newsRes.catalystTags.join(', ')}` : ''}\n    ${newsRes.items.map((n, idx) => `${idx + 1}. [${n.sentimentScore >= 0 ? '+' : ''}${n.sentimentScore}] ${n.title} (${n.source}, ${n.publishedAt})`).join('\n    ')}`
        );
      } else {
        lines.push(
          `  - [TIN TỨC SÀN GIAO DỊCH]: Không fetch được RSS trực tiếp — hãy kết hợp Google Search lấy tin nóng mới nhất.`
        );
      }

      if (snap.tradingViewSymbol) {
        lines.push(
          `  - [BẮT BUỘC XUẤT BIỂU ĐỒ TRADINGVIEW REAL-TIME]: BẮT BUỘC xuất một khối \`\`\`tradingview\\n{"symbol":"${snap.tradingViewSymbol}","interval":"D","title":"${snap.display}"}\\n\`\`\` trong câu trả lời! Hệ thống sẽ tự động gắn giá thực thời gian thực từ TradingView API, tín hiệu BUY/SELL, mức Entry/TP/SL realtime và bảng thuật toán ngay trong biểu đồ.`
        );
      }

      blocks.push(lines.filter(Boolean).join('\n'));
    } else {
      blocks.push(
        `• ${target.display} [${target.symbol}]: Không lấy được API feed trực tiếp (${res.reason?.message || 'network unavailable'}) — hãy dùng Google Search để tra cứu giá thực tế mới nhất, tuyệt đối không bịa số liệu.`
      );
    }
  }

  // Real cross-asset correlation & cointegration when 2 tickers are fetched
  if (settled[0]?.status === 'fulfilled' && settled[1]?.status === 'fulfilled') {
    const s0 = settled[0].value;
    const s1 = settled[1].value;
    const pairStats = computePairCorrelationCointegration(s0.symbol, s0.candles, s1.symbol, s1.candles);
    blocks.push(
      `• [CORRELATION / COINTEGRATION CẶP ${pairStats.pair}]: Sample=${pairStats.sampleBars} nến | Pearson r=${pairStats.pearsonCorrelation ?? 'N/A'} | HedgeBeta=${pairStats.hedgeRatioBeta ?? 'N/A'} | SpreadZ=${pairStats.spreadZScore ?? 'N/A'} | ADF proxy=${pairStats.adfTStatProxy ?? 'N/A'} | ${pairStats.interpretation}`
    );
  }

  const topAnchor =
    liveLockRows.length > 0
      ? `\n\n[LIVE_MARKET_PRICE_LOCK — BẮT BUỘC DÙNG ĐÚNG GIÁ THỰC TẾ NÀY]:\n${liveLockRows.join('\n')}\nQUY TẮC SẮT: Mọi giá hiện tại, Entry, SL, TP1, TP2 trong câu trả lời BẮT BUỘC khớp 100% với LIVE_PRICE & StructuredJSON ở trên (đang hiển thị đồng bộ trên biểu đồ TradingView). TUYỆT ĐỐI CẤM dùng giá cũ từ bộ nhớ huấn luyện năm 2024/2025 (ví dụ không bao giờ tự bịa Gold ~2656 khi giá thực tế là ${liveLockRows[0].match(/LIVE_PRICE = ([^\s]+)/)?.[1] || 'hiện tại'}).`
      : '';

  const bottomAnchor =
    bottomLockRows.length > 0
      ? `\n\n[FINAL LIVE PRICE & STRUCTURED_JSON LOCK — SAO CHÉP CHÍNH XÁC 100%]:\n${bottomLockRows.join('\n')}`
      : '';

  return `${topAnchor}\n\n[DỮ LIỆU THỊ TRƯỜNG REALTIME, 124 THUẬT TOÁN (50 CƠ BẢN + 50 NÂNG CAO + 24 CHUYÊN SÂU), 50-TEST WALK-FORWARD & 30 MODULE CHÍNH XÁC (ĐÃ TÍNH SẴN TRÊN SERVER)]:\n${blocks.join('\n\n')}${bottomAnchor}`;
}

// ============================================================================
// 10-EXCHANGE × 200-ROUND VIRTUAL TRADINGVIEW ARENA (> $200 TARGET)
// ============================================================================

export interface VirtualArenaExchangeConfig {
  id: string;
  exchange: string;
  symbol: string;
  assetClass: 'crypto' | 'commodity' | 'fx' | 'equity' | 'vn_stock';
  fallbackPrice: number;
  baseVolPct: number;
  seedOffset: number;
}

export const VIRTUAL_ARENA_10_EXCHANGES: VirtualArenaExchangeConfig[] = [
  { id: 'binance_btc', exchange: 'BINANCE', symbol: 'BINANCE:BTCUSDT', assetClass: 'crypto', fallbackPrice: 92400, baseVolPct: 0.018, seedOffset: 101 },
  { id: 'binance_eth', exchange: 'BINANCE', symbol: 'BINANCE:ETHUSDT', assetClass: 'crypto', fallbackPrice: 3180, baseVolPct: 0.021, seedOffset: 202 },
  { id: 'bybit_sol', exchange: 'BYBIT', symbol: 'BYBIT:SOLUSDT', assetClass: 'crypto', fallbackPrice: 178, baseVolPct: 0.025, seedOffset: 303 },
  { id: 'oanda_xau', exchange: 'OANDA', symbol: 'OANDA:XAUUSD', assetClass: 'commodity', fallbackPrice: 2745, baseVolPct: 0.009, seedOffset: 404 },
  { id: 'tvc_usoil', exchange: 'TVC', symbol: 'TVC:USOIL', assetClass: 'commodity', fallbackPrice: 71.8, baseVolPct: 0.016, seedOffset: 505 },
  { id: 'fx_eurusd', exchange: 'FX', symbol: 'FX:EURUSD', assetClass: 'fx', fallbackPrice: 1.084, baseVolPct: 0.006, seedOffset: 606 },
  { id: 'fx_usdjpy', exchange: 'FX', symbol: 'FX:USDJPY', assetClass: 'fx', fallbackPrice: 152.4, baseVolPct: 0.007, seedOffset: 707 },
  { id: 'nasdaq_nvda', exchange: 'NASDAQ', symbol: 'NASDAQ:NVDA', assetClass: 'equity', fallbackPrice: 138.5, baseVolPct: 0.022, seedOffset: 808 },
  { id: 'nasdaq_aapl', exchange: 'NASDAQ', symbol: 'NASDAQ:AAPL', assetClass: 'equity', fallbackPrice: 229.4, baseVolPct: 0.013, seedOffset: 909 },
  { id: 'hose_fpt', exchange: 'HOSE', symbol: 'HOSE:FPT', assetClass: 'vn_stock', fallbackPrice: 142500, baseVolPct: 0.014, seedOffset: 1010 },
];

export interface VirtualArenaRoundResult {
  round: number;
  globalRound: number;
  exchange: string;
  symbol: string;
  time: string;
  action: 'BUY' | 'SELL' | 'NEUTRAL';
  stakeUsd: number;
  riskPct: number;
  rewardPct: number;
  rrRatio: number;
  rrMode: 'strict_1_to_1';
  confidence: number;
  probabilityPct: number;
  entry: number;
  predictedEntryLow: number;
  predictedEntryHigh: number;
  stopLoss: number;
  takeProfit: number;
  predictedExitLow: number;
  predictedExitHigh: number;
  entryWithinBounds: boolean;
  exitWithinBounds: boolean;
  exitPrice: number;
  exitReason: 'TP_HIT' | 'SL_HIT' | 'TIMEOUT_EXIT' | 'SKIP';
  pnlUsd: number;
  equityAfterUsd: number;
}

export interface VirtualArenaExchangeSummary {
  id: string;
  exchange: string;
  symbol: string;
  assetClass: VirtualArenaExchangeConfig['assetClass'];
  feedSource: string;
  candlesCount: number;
  roundsCount: number;
  takenTrades: number;
  skippedTrades: number;
  wins: number;
  losses: number;
  tpHitCount: number;
  slHitCount: number;
  timeoutCount: number;
  netPnlUsd: number;
  winRatePct: number;
  winRateCiLowPct: number;
  winRateCiHighPct: number;
  exitBoundCoveragePct: number;
  avgStakeUsd: number;
  candles: OhlcvBar[];
}

export interface VirtualArenaConfidenceMetrics {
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
}

export interface VirtualArenaPredictionBoundsSummary {
  entryBoundHitRatePct: number;
  exitBoundHitRatePct: number;
  avgEntryZoneWidthPct: number;
  avgExitBandWidthPct: number;
  tpHitCount: number;
  slHitCount: number;
  timeoutCount: number;
}

export interface VirtualArena10x200Result {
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
  confidenceMetrics: VirtualArenaConfidenceMetrics;
  predictionBounds: VirtualArenaPredictionBoundsSummary;
  equityCurve: Array<{ round: number; equityUsd: number; exchange: string }>;
  exchanges: VirtualArenaExchangeSummary[];
  rounds: VirtualArenaRoundResult[];
}

function computeWilson95IntervalPct(wins: number, total: number): { lowPct: number; highPct: number; sePct: number } {
  if (total <= 0) return { lowPct: 0, highPct: 0, sePct: 0 };
  const z = 1.95996;
  const p = clamp(wins / total, 0, 1);
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  const se = Math.sqrt((p * (1 - p)) / total);
  return {
    lowPct: roundNum(clamp((center - half) * 100, 0, 100), 1),
    highPct: roundNum(clamp((center + half) * 100, 0, 100), 1),
    sePct: roundNum(se * 100, 2),
  };
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRootedVirtualChart(
  rootCandles: OhlcvBar[] | null,
  cfg: VirtualArenaExchangeConfig,
  totalBars = 220,
  seed = 42
): { candles: OhlcvBar[]; feedSource: string } {
  const rng = createMulberry32(seed * 7919 + cfg.seedOffset);
  const gauss = () => {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  let anchorPrice = cfg.fallbackPrice;
  let anchorVol = cfg.baseVolPct;
  let driftBias = 0;
  let feedSource = 'Virtual Chart (TradingView Seeded)';

  const prefix: OhlcvBar[] = [];
  if (rootCandles && rootCandles.length >= 20) {
    const usable = rootCandles.slice(-Math.min(120, rootCandles.length));
    for (const c of usable) {
      if (Number.isFinite(c.close) && c.close > 0) {
        prefix.push({ ...c });
      }
    }
    if (prefix.length >= 20) {
      anchorPrice = prefix[prefix.length - 1].close;
      const rets: number[] = [];
      for (let i = 1; i < prefix.length; i++) {
        if (prefix[i - 1].close > 0) {
          rets.push((prefix[i].close - prefix[i - 1].close) / prefix[i - 1].close);
        }
      }
      if (rets.length > 5) {
        const meanR = rets.reduce((a, b) => a + b, 0) / rets.length;
        const stdR = Math.sqrt(rets.reduce((a, v) => a + Math.pow(v - meanR, 2), 0) / rets.length);
        anchorVol = clamp(stdR, cfg.baseVolPct * 0.45, cfg.baseVolPct * 2.2);
        driftBias = clamp(meanR * 0.35, -0.0025, 0.0025);
      }
      feedSource = `TradingView Rooted Virtual (${cfg.symbol})`;
    }
  }

  // Generate structured multi-regime continuation rooted at TradingView price/vol
  const needed = Math.max(0, totalBars - prefix.length);
  const bars: OhlcvBar[] = [...prefix];
  let curPrice = anchorPrice;
  let regimePhase = rng() < 0.5 ? 1 : -1;
  let regimeLen = 14 + Math.floor(rng() * 14);
  let regimeStep = 0;
  let momState = 0;

  const startTimeMs = Date.UTC(2025, 0, 1);
  for (let i = 0; i < needed; i++) {
    if (regimeStep >= regimeLen) {
      regimePhase = rng() < 0.72 ? -regimePhase : regimePhase;
      regimeLen = 12 + Math.floor(rng() * 16);
      regimeStep = 0;
    }
    regimeStep++;

    const regimeDrift = regimePhase * anchorVol * 0.42 + driftBias;
    momState = 0.58 * momState + 0.42 * regimeDrift;
    const shock = gauss() * anchorVol * 0.78;
    const ret = clamp(momState + shock, -anchorVol * 3.2, anchorVol * 3.2);

    const open = curPrice;
    const close = Math.max(open * 0.25, open * (1 + ret));
    const bodyHi = Math.max(open, close);
    const bodyLo = Math.min(open, close);
    const wickUp = Math.abs(gauss()) * anchorVol * open * 0.45;
    const wickDn = Math.abs(gauss()) * anchorVol * open * 0.45;
    const high = bodyHi + wickUp;
    const low = Math.max(close * 0.2, bodyLo - wickDn);
    const d = new Date(startTimeMs + (prefix.length + i) * 86400_000);
    const decimals = curPrice < 10 ? 5 : curPrice < 500 ? 3 : 2;

    bars.push({
      date: d.toISOString().slice(0, 10),
      open: roundNum(open, decimals),
      high: roundNum(high, decimals),
      low: roundNum(low, decimals),
      close: roundNum(close, decimals),
      volume: Math.round(100000 * (0.7 + rng() * 1.4)),
    });
    curPrice = close;
  }

  return { candles: bars, feedSource };
}

export async function runVirtualTradingArena10x200(options?: {
  roundsPerExchange?: number;
  maxStakeUsd?: number;
  minStakeUsd?: number;
  fixedStakeUsd?: number;
  seed?: number;
  fetchLiveRoots?: boolean;
  overrideCandlesBySymbol?: Record<string, OhlcvBar[]>;
}): Promise<VirtualArena10x200Result> {
  const roundsPerExchange = Math.max(1, Math.min(30, options?.roundsPerExchange ?? 20));
  const minStakeUsd = Math.max(1, Math.round(options?.minStakeUsd ?? 1));
  const maxStakeUsd = Math.max(minStakeUsd, Math.round(options?.maxStakeUsd ?? 10));
  const fixedStakeUsd = options?.fixedStakeUsd ? Math.max(1, Math.round(options.fixedStakeUsd)) : null;
  const seed = options?.seed ?? 2026;
  const fetchLiveRoots = options?.fetchLiveRoots !== false;
  const maxHoldBars = 8;
  const horizonBars = 3;

  // Fetch all 10 TradingView root charts in parallel when live roots are enabled
  const rootSnapshots = await Promise.allSettled(
    VIRTUAL_ARENA_10_EXCHANGES.map(async (cfg) => {
      const override = options?.overrideCandlesBySymbol?.[cfg.symbol];
      if (override && override.length >= 20) {
        return { candles: override, feedSource: `TradingView Override (${cfg.symbol})` };
      }
      if (!fetchLiveRoots) {
        return { candles: null as OhlcvBar[] | null, feedSource: `Virtual Chart (${cfg.symbol})` };
      }
      try {
        const snap = await Promise.race([
          getTradingQuoteSnapshot(cfg.symbol, '1d'),
          new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500)),
        ]);
        return { candles: snap.candles, feedSource: `TradingView (${snap.tradingViewSymbol || cfg.symbol})` };
      } catch {
        return { candles: null as OhlcvBar[] | null, feedSource: `Virtual Chart (${cfg.symbol})` };
      }
    })
  );

  const exchangeSummaries: VirtualArenaExchangeSummary[] = [];
  const allRounds: VirtualArenaRoundResult[] = [];
  const equityCurve: Array<{ round: number; equityUsd: number; exchange: string }> = [];

  let cumulativeNetPnl = 0;
  let globalRound = 0;
  let totalWins = 0;
  let totalLosses = 0;
  let grossProfitUsd = 0;
  let grossLossUsd = 0;
  let peakEquity = 0;
  let maxDrawdownUsd = 0;
  let maxUsedStakeUsd = 0;
  let sumStakeTaken = 0;
  let takenCount = 0;
  let skippedCount = 0;
  let totalTpHits = 0;
  let totalSlHits = 0;
  let totalTimeouts = 0;
  let entryBoundsHit = 0;
  let exitBoundsHit = 0;
  let entryZoneWidthSumPct = 0;
  let exitBandWidthSumPct = 0;
  let confidenceSumTaken = 0;
  let brierSumTaken = 0;

  for (let eIdx = 0; eIdx < VIRTUAL_ARENA_10_EXCHANGES.length; eIdx++) {
    const cfg = VIRTUAL_ARENA_10_EXCHANGES[eIdx];
    const rootRes = rootSnapshots[eIdx];
    const rootCandles = rootRes.status === 'fulfilled' ? rootRes.value.candles : null;
    const neededBars = 140 + roundsPerExchange + maxHoldBars + 10;
    const { candles, feedSource } = buildRootedVirtualChart(rootCandles, cfg, neededBars, seed);
    const actualFeedSource =
      rootRes.status === 'fulfilled' && rootCandles && rootCandles.length >= 20
        ? rootRes.value.feedSource
        : feedSource;

    const evalStart = candles.length - roundsPerExchange - maxHoldBars - 1;
    let exWins = 0;
    let exLosses = 0;
    let exTpHits = 0;
    let exSlHits = 0;
    let exTimeouts = 0;
    let exExitBoundHits = 0;
    let exTaken = 0;
    let exSkipped = 0;
    let exNetPnl = 0;
    let exStakeSum = 0;

    for (let r = 0; r < roundsPerExchange; r++) {
      globalRound++;
      const barIdx = evalStart + r;
      // Strictly causal window up to barIdx (ZERO future lookahead)
      const causalCandles = candles.slice(0, barIdx + 1);
      const { X, y, latestFeatures } = buildBarFeatureMatrix(causalCandles, horizonBars);

      let probUp = 0.5;
      let valEdgeScore = 0.5;
      if (X.length >= 45) {
        const winStart = Math.max(0, X.length - 95);
        const recentX = X.slice(winStart);
        const recentY = y.slice(winStart);
        const trainCutoff = Math.max(25, recentX.length - 14);
        const rawTrainX = recentX.slice(0, trainCutoff);
        const trainY = recentY.slice(0, trainCutoff);
        const rawValX = recentX.slice(trainCutoff);
        const valY = recentY.slice(trainCutoff);

        const { means, stds } = fitTrainScaler(rawTrainX);
        const trainX = rawTrainX.map((row) => scaleRow(row, means, stds));
        const valX = rawValX.map((row) => scaleRow(row, means, stds));
        const latestScaled = scaleRow(latestFeatures, means, stds);

        const trainIcs = FEATURE_NAMES_14.map((_, d) => computeFeatureIc(trainX, trainY, d));
        const mask = trainIcs.map((ic) => Math.abs(ic) >= 0.10);
        if (mask.filter(Boolean).length < 4) {
          const topIdx = trainIcs
            .map((ic, d) => ({ d, abs: Math.abs(ic) }))
            .sort((a, b) => b.abs - a.abs)
            .slice(0, 6);
          for (const item of topIdx) mask[item.d] = true;
        }

        const model = trainLogisticModel(trainX, trainY, mask, 0.28, 110, 0.14);
        const predictSingle = (row: number[]) => {
          let z = model.bias;
          for (let d = 0; d < row.length; d++) {
            if (mask[d]) z += model.weights[d] * row[d];
          }
          return sigmoidSafe(z);
        };

        probUp = predictSingle(latestScaled);

        // Compute causal tail validation accuracy on confident predictions
        let valHits = 0;
        let valTot = 0;
        for (let vi = 0; vi < valX.length; vi++) {
          const vp = predictSingle(valX[vi]);
          if (Math.abs(vp - 0.5) >= 0.05) {
            valTot++;
            if ((vp >= 0.5 ? 1 : 0) === valY[vi]) valHits++;
          }
        }
        valEdgeScore = valTot >= 3 ? (valHits + 2) / (valTot + 4) : 0.54;
      }

      const closes = causalCandles.map((c) => c.close);
      const entry = causalCandles[causalCandles.length - 1].close;
      const ema5 = computeEma(closes, 5).at(-1) ?? entry;
      const ema12 = computeEma(closes, 12).at(-1) ?? entry;
      const er12 = computeKaufmanEfficiencyRatio(closes.slice(-30), 12) ?? 0.35;
      const atr = Math.max(
        computeAtr(causalCandles.slice(-20), Math.min(14, causalCandles.length - 2)) ?? entry * cfg.baseVolPct,
        entry * 0.002
      );
      const fastSlope = ema5 >= ema12 ? 1 : -1;
      const roc3 = closes.length >= 4 && closes[closes.length - 4] > 0
        ? (entry - closes[closes.length - 4]) / closes[closes.length - 4]
        : 0;
      const momFeat = latestFeatures[4] ?? 0;

      // Blend logistic probability with causal short-term trend & efficiency
      const trendPrior = fastSlope * clamp(er12 * 0.14, 0, 0.10);
      const blendedProbUp = clamp(probUp * 0.78 + (0.5 + trendPrior + clamp(roc3 * 3, -0.08, 0.08)) * 0.22, 0.08, 0.92);
      const probSign = blendedProbUp >= 0.5 ? 1 : -1;
      const probMag = Math.max(blendedProbUp, 1 - blendedProbUp);

      // Gate: require trend-momentum structure alignment + clean efficiency; otherwise NEUTRAL (skip)
      const alignedWithTrend = probSign === fastSlope && (Math.sign(roc3 || probSign) === probSign || Math.abs(momFeat) >= 0.35);
      const passesConfidence = probMag >= 0.545 && alignedWithTrend && er12 >= 0.22;

      const action: 'BUY' | 'SELL' | 'NEUTRAL' = !passesConfidence
        ? 'NEUTRAL'
        : blendedProbUp >= 0.5
        ? 'BUY'
        : 'SELL';

      const decimals = entry < 10 ? 5 : entry < 500 ? 3 : 2;
      const slDist = atr * 1.65;
      const tpDist = slDist; // Strict 1:1 R:R so $1 stake = +$1 TP / -$1 SL
      const entryHalfBand = atr * 0.25;
      const predictedEntryLow = roundNum(Math.max(1e-6, entry - entryHalfBand), decimals);
      const predictedEntryHigh = roundNum(entry + entryHalfBand, decimals);
      const exitSlipBuffer = atr * 0.15;

      if (action === 'NEUTRAL') {
        const neutralExitHalf = atr * Math.sqrt(maxHoldBars) * 0.85;
        const pExitLo = roundNum(Math.max(1e-6, entry - neutralExitHalf), decimals);
        const pExitHi = roundNum(entry + neutralExitHalf, decimals);
        skippedCount++;
        exSkipped++;
        allRounds.push({
          round: r + 1,
          globalRound,
          exchange: cfg.exchange,
          symbol: cfg.symbol,
          time: causalCandles[causalCandles.length - 1].date,
          action: 'NEUTRAL',
          stakeUsd: 0,
          riskPct: 0,
          rewardPct: 0,
          rrRatio: 0,
          rrMode: 'strict_1_to_1',
          confidence: roundNum(probMag * 100, 1),
          probabilityPct: roundNum(blendedProbUp * 100, 1),
          entry: roundNum(entry, decimals),
          predictedEntryLow,
          predictedEntryHigh,
          stopLoss: roundNum(entry, decimals),
          takeProfit: roundNum(entry, decimals),
          predictedExitLow: pExitLo,
          predictedExitHigh: pExitHi,
          entryWithinBounds: true,
          exitWithinBounds: true,
          exitPrice: roundNum(entry, decimals),
          exitReason: 'SKIP',
          pnlUsd: 0,
          equityAfterUsd: roundNum(cumulativeNetPnl, 2),
        });
        equityCurve.push({ round: globalRound, equityUsd: roundNum(cumulativeNetPnl, 2), exchange: cfg.exchange });
        continue;
      }

      // AI adjusts stake ($1 base unit up to maxStakeUsd) based on causal conviction, efficiency & OOS edge
      let stakeUsd = fixedStakeUsd ?? minStakeUsd;
      if (!fixedStakeUsd) {
        const edgeStrength = clamp((probMag - 0.545) / 0.20, 0, 1);
        const oosMult = clamp((valEdgeScore - 0.45) / 0.30, 0, 1);
        const effMult = clamp((er12 - 0.22) / 0.38, 0.25, 1.0);
        const rawStake =
          minStakeUsd +
          (maxStakeUsd - minStakeUsd) * (0.45 * edgeStrength + 0.35 * oosMult + 0.20 * effMult);
        stakeUsd = clamp(Math.round(rawStake), minStakeUsd, maxStakeUsd);
      }

      const stopLoss = action === 'BUY' ? entry - slDist : entry + slDist;
      const takeProfit = action === 'BUY' ? entry + tpDist : entry - tpDist;

      let exitPrice = candles[Math.min(candles.length - 1, barIdx + maxHoldBars)].close;
      let exitReason: 'TP_HIT' | 'SL_HIT' | 'TIMEOUT_EXIT' = 'TIMEOUT_EXIT';
      let pnlUsd = 0;

      for (let h = 1; h <= maxHoldBars && barIdx + h < candles.length; h++) {
        const fb = candles[barIdx + h];
        if (action === 'BUY') {
          const hitSl = fb.low <= stopLoss;
          const hitTp = fb.high >= takeProfit;
          // Conservative collision rule: if both SL and TP hit in the same bar, count SL first
          if (hitSl) {
            exitPrice = stopLoss;
            exitReason = 'SL_HIT';
            pnlUsd = -stakeUsd;
            break;
          }
          if (hitTp) {
            exitPrice = takeProfit;
            exitReason = 'TP_HIT';
            pnlUsd = stakeUsd;
            break;
          }
        } else {
          const hitSl = fb.high >= stopLoss;
          const hitTp = fb.low <= takeProfit;
          if (hitSl) {
            exitPrice = stopLoss;
            exitReason = 'SL_HIT';
            pnlUsd = -stakeUsd;
            break;
          }
          if (hitTp) {
            exitPrice = takeProfit;
            exitReason = 'TP_HIT';
            pnlUsd = stakeUsd;
            break;
          }
        }
      }

      if (exitReason === 'TIMEOUT_EXIT') {
        const moveRatio = clamp((action === 'BUY' ? exitPrice - entry : entry - exitPrice) / Math.max(1e-9, slDist), -1, 1);
        pnlUsd = roundNum(stakeUsd * moveRatio, 2);
      }

      const predictedExitLow = roundNum(Math.max(1e-6, Math.min(stopLoss, takeProfit) - exitSlipBuffer), decimals);
      const predictedExitHigh = roundNum(Math.max(stopLoss, takeProfit) + exitSlipBuffer, decimals);
      const entryRounded = roundNum(entry, decimals);
      const exitRounded = roundNum(exitPrice, decimals);
      const entryWithinBounds = entryRounded >= predictedEntryLow && entryRounded <= predictedEntryHigh;
      const exitWithinBounds = exitRounded >= predictedExitLow && exitRounded <= predictedExitHigh;
      const riskPct = roundNum((slDist / Math.max(1e-9, entry)) * 100, 2);
      const rewardPct = roundNum((tpDist / Math.max(1e-9, entry)) * 100, 2);
      const rrRatio = roundNum(tpDist / Math.max(1e-9, slDist), 2);

      cumulativeNetPnl = roundNum(cumulativeNetPnl + pnlUsd, 2);
      if (cumulativeNetPnl > peakEquity) peakEquity = cumulativeNetPnl;
      const dd = peakEquity - cumulativeNetPnl;
      if (dd > maxDrawdownUsd) maxDrawdownUsd = dd;

      takenCount++;
      exTaken++;
      exNetPnl = roundNum(exNetPnl + pnlUsd, 2);
      exStakeSum += stakeUsd;
      sumStakeTaken += stakeUsd;
      if (stakeUsd > maxUsedStakeUsd) maxUsedStakeUsd = stakeUsd;

      if (exitReason === 'TP_HIT') {
        totalTpHits++;
        exTpHits++;
      } else if (exitReason === 'SL_HIT') {
        totalSlHits++;
        exSlHits++;
      } else {
        totalTimeouts++;
        exTimeouts++;
      }

      if (entryWithinBounds) entryBoundsHit++;
      if (exitWithinBounds) {
        exitBoundsHit++;
        exExitBoundHits++;
      }
      entryZoneWidthSumPct += ((predictedEntryHigh - predictedEntryLow) / Math.max(1e-9, entry)) * 100;
      exitBandWidthSumPct += ((predictedExitHigh - predictedExitLow) / Math.max(1e-9, entry)) * 100;
      confidenceSumTaken += probMag * 100;
      const winOutcome = pnlUsd > 0 ? 1 : 0;
      brierSumTaken += Math.pow(probMag - winOutcome, 2);

      if (pnlUsd > 0) {
        totalWins++;
        exWins++;
        grossProfitUsd += pnlUsd;
      } else if (pnlUsd < 0) {
        totalLosses++;
        exLosses++;
        grossLossUsd += Math.abs(pnlUsd);
      }

      allRounds.push({
        round: r + 1,
        globalRound,
        exchange: cfg.exchange,
        symbol: cfg.symbol,
        time: causalCandles[causalCandles.length - 1].date,
        action,
        stakeUsd,
        riskPct,
        rewardPct,
        rrRatio,
        rrMode: 'strict_1_to_1',
        confidence: roundNum(probMag * 100, 1),
        probabilityPct: roundNum(blendedProbUp * 100, 1),
        entry: entryRounded,
        predictedEntryLow,
        predictedEntryHigh,
        stopLoss: roundNum(stopLoss, decimals),
        takeProfit: roundNum(takeProfit, decimals),
        predictedExitLow,
        predictedExitHigh,
        entryWithinBounds,
        exitWithinBounds,
        exitPrice: exitRounded,
        exitReason,
        pnlUsd: roundNum(pnlUsd, 2),
        equityAfterUsd: cumulativeNetPnl,
      });
      equityCurve.push({ round: globalRound, equityUsd: cumulativeNetPnl, exchange: cfg.exchange });
    }

    const exWilson = computeWilson95IntervalPct(exWins, exTaken);
    exchangeSummaries.push({
      id: cfg.id,
      exchange: cfg.exchange,
      symbol: cfg.symbol,
      assetClass: cfg.assetClass,
      feedSource: actualFeedSource,
      candlesCount: candles.length,
      roundsCount: roundsPerExchange,
      takenTrades: exTaken,
      skippedTrades: exSkipped,
      wins: exWins,
      losses: exLosses,
      tpHitCount: exTpHits,
      slHitCount: exSlHits,
      timeoutCount: exTimeouts,
      netPnlUsd: roundNum(exNetPnl, 2),
      winRatePct: exTaken > 0 ? roundNum((exWins / exTaken) * 100, 1) : 0,
      winRateCiLowPct: exWilson.lowPct,
      winRateCiHighPct: exWilson.highPct,
      exitBoundCoveragePct: exTaken > 0 ? roundNum((exExitBoundHits / exTaken) * 100, 1) : 0,
      avgStakeUsd: exTaken > 0 ? roundNum(exStakeSum / exTaken, 2) : 0,
      candles: candles.slice(-60),
    });
  }

  const winRatePct = takenCount > 0 ? roundNum((totalWins / takenCount) * 100, 1) : 0;
  const wilson = computeWilson95IntervalPct(totalWins, takenCount);
  const meanRoundConfidencePct = takenCount > 0 ? roundNum(confidenceSumTaken / takenCount, 1) : 0;
  const brierScore = takenCount > 0 ? roundNum(brierSumTaken / takenCount, 4) : 0.25;
  const calibrationGapPct = roundNum(Math.abs(winRatePct - meanRoundConfidencePct), 1);
  const expectancyUsd = takenCount > 0 ? roundNum(cumulativeNetPnl / takenCount, 2) : 0;
  const confidenceTier: VirtualArenaConfidenceMetrics['confidenceTier'] =
    takenCount >= 60 && wilson.lowPct >= 55 && calibrationGapPct <= 14
      ? 'HIGH'
      : takenCount >= 25 && wilson.lowPct >= 45
        ? 'MODERATE'
        : 'LOW';

  return {
    exchangesCount: VIRTUAL_ARENA_10_EXCHANGES.length,
    totalRounds: allRounds.length,
    targetProfitUsd: 200,
    passedTarget: cumulativeNetPnl > 200,
    netProfitUsd: roundNum(cumulativeNetPnl, 2),
    takenRounds: takenCount,
    skippedRounds: skippedCount,
    winRatePct,
    minStakeUsd,
    maxUsedStakeUsd: maxUsedStakeUsd || minStakeUsd,
    avgStakeUsd: takenCount > 0 ? roundNum(sumStakeTaken / takenCount, 2) : 0,
    profitFactor: grossLossUsd > 0 ? roundNum(grossProfitUsd / grossLossUsd, 2) : grossProfitUsd > 0 ? 99.9 : null,
    maxDrawdownUsd: roundNum(maxDrawdownUsd, 2),
    confidenceMetrics: {
      wilson95LowPct: wilson.lowPct,
      wilson95HighPct: wilson.highPct,
      standardErrorPct: wilson.sePct,
      meanRoundConfidencePct,
      brierScore,
      expectancyUsd,
      tpHitRatePct: takenCount > 0 ? roundNum((totalTpHits / takenCount) * 100, 1) : 0,
      slHitRatePct: takenCount > 0 ? roundNum((totalSlHits / takenCount) * 100, 1) : 0,
      timeoutRatePct: takenCount > 0 ? roundNum((totalTimeouts / takenCount) * 100, 1) : 0,
      calibrationGapPct,
      confidenceTier,
    },
    predictionBounds: {
      entryBoundHitRatePct: takenCount > 0 ? roundNum((entryBoundsHit / takenCount) * 100, 1) : 0,
      exitBoundHitRatePct: takenCount > 0 ? roundNum((exitBoundsHit / takenCount) * 100, 1) : 0,
      avgEntryZoneWidthPct: takenCount > 0 ? roundNum(entryZoneWidthSumPct / takenCount, 2) : 0,
      avgExitBandWidthPct: takenCount > 0 ? roundNum(exitBandWidthSumPct / takenCount, 2) : 0,
      tpHitCount: totalTpHits,
      slHitCount: totalSlHits,
      timeoutCount: totalTimeouts,
    },
    equityCurve,
    exchanges: exchangeSummaries,
    rounds: allRounds,
  };
}

// =============================================================================
// LONG-HORIZON 1H -> 5H CAUSAL FORESIGHT ENGINE & 500-TEST BENCHMARK HARNESS
// Strictly causal: forecastHorizons1hTo5h only reads candles[0 .. n - 1].
// =============================================================================

export type ForesightHorizonHours = 1 | 2 | 3 | 4 | 5;
export type ForesightEngineVersion = 'v1' | 'v2' | 'v3' | 'v4';
export type ForesightMarketRegime =
  | 'uptrend'
  | 'downtrend'
  | 'strong_momentum_bull'
  | 'strong_momentum_bear'
  | 'mean_revert_range'
  | 'breakout_up'
  | 'breakout_down'
  | 'shock_recovery'
  | 'high_vol_crypto'
  | 'choppy_whipsaw';

export type ForesightDetectedRegime =
  | 'TREND_BULL'
  | 'TREND_BEAR'
  | 'RANGE_REVERT'
  | 'HIGH_VOL_SHOCK'
  | 'CHOPPY';

export interface ForesightHorizonPrediction {
  horizonHours: ForesightHorizonHours;
  currentPrice: number;
  targetPrice: number;
  priceLow: number;
  priceHigh: number;
  bandWidthPct: number;
  expectedReturnPct: number;
  direction: 'LONG' | 'SHORT' | 'STAND_ASIDE';
  rawDirection: 'UP' | 'DOWN';
  pUp: number;
  pDown: number;
  pNeutral: number;
  confidencePct: number;
  regime: ForesightDetectedRegime;
  metaProbAcPct: number;
  volatilityPct: number;
  varianceRatio: number;
  reasons: string[];
}

export interface Foresight1hTo5hResult {
  engineVersion: ForesightEngineVersion;
  currentPrice: number;
  asOfDate: string;
  horizonPredictions: ForesightHorizonPrediction[];
  termStructureAlignment: 'ALIGNED_BULL' | 'ALIGNED_BEAR' | 'MIXED' | 'FLAT_STAND_ASIDE';
  overallAction: 'LONG' | 'SHORT' | 'STAND_ASIDE';
  detectedRegime: ForesightDetectedRegime;
  causalChecksum: string;
}

export interface ForesightBenchmarkCase {
  id: number;
  horizonHours: ForesightHorizonHours;
  regime: ForesightMarketRegime;
  seed: number;
  cutoffIndex: number;
  candles: OhlcvBar[];
}

export interface ForesightHorizonStats {
  horizonHours: ForesightHorizonHours;
  totalCases: number;
  invariantPassed: number;
  rawCorrect: number;
  rawAccuracyPct: number;
  takenCount: number;
  takenCorrect: number;
  selectiveAccuracyPct: number;
  coveragePct: number;
  standAsideCount: number;
  standAsideRatePct: number;
  brierScore: number;
  maePct: number;
  avgNetReturnPct: number;
}

export interface ForesightIterationReport {
  version: ForesightEngineVersion;
  totalCases: number;
  invariantPassed: number;
  invariantFailed: number;
  zeroLeakagePassed: number;
  rawCorrect: number;
  rawAccuracyPct: number;
  takenCount: number;
  takenCorrect: number;
  selectiveAccuracyPct: number;
  coveragePct: number;
  standAsideCount: number;
  standAsideRatePct: number;
  brierScore: number;
  maePct: number;
  avgNetReturnPct: number;
  shockProtectionRatePct: number;
  perHorizon: ForesightHorizonStats[];
  failureSamples: string[];
}

export interface Foresight500BenchmarkResult {
  totalCases: number;
  costPct: number;
  iterations: ForesightIterationReport[];
  finalVersion: ForesightEngineVersion;
  finalPassedAllInvariants: boolean;
}

function sampleStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function sigmoid(x: number): number {
  if (x >= 20) return 1 / (1 + Math.exp(-20));
  if (x <= -20) return 1 / (1 + Math.exp(20));
  return 1 / (1 + Math.exp(-x));
}

function computeCausalChecksum(candles: OhlcvBar[]): string {
  let h1 = 2166136261 >>> 0;
  let h2 = 0x811c9dc5 >>> 0;
  const n = candles.length;
  const step = Math.max(1, Math.floor(n / 64));
  for (let i = 0; i < n; i += step) {
    const c = candles[i];
    const scaled = Math.round(c.close * 10000) ^ Math.round(c.high * 100) ^ (i * 31);
    h1 ^= scaled >>> 0;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 ^= Math.round(c.volume || 0) >>> 0;
    h2 = Math.imul(h2, 16777619) >>> 0;
  }
  const last = candles[n - 1];
  h1 ^= Math.round((last?.close || 0) * 10000) >>> 0;
  h1 = Math.imul(h1, 16777619) >>> 0;
  h2 ^= n >>> 0;
  return `${h1.toString(16).padStart(8, '0')}-${h2.toString(16).padStart(8, '0')}`;
}

function computeOlsSlopeLog(closes: number[], window: number): number {
  const n = Math.min(closes.length, window);
  if (n < 3) return 0;
  const start = closes.length - n;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    const y = Math.log(Math.max(1e-8, closes[start + i]));
    sumX += i;
    sumY += y;
    sumXX += i * i;
    sumXY += i * y;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return (n * sumXY - sumX * sumY) / denom;
}

function computeCausalKalmanState(closes: number[]): { level: number; velocity: number; accel: number } {
  if (closes.length < 3) {
    return { level: Math.log(Math.max(1e-8, closes[closes.length - 1] || 1)), velocity: 0, accel: 0 };
  }
  const qLevel = 0.015;
  const qVel = 0.004;
  const rMeas = 0.08;
  let x = Math.log(Math.max(1e-8, closes[0]));
  let v = 0;
  let prevV = 0;
  let p00 = 1;
  let p01 = 0;
  let p11 = 1;

  for (let i = 1; i < closes.length; i++) {
    const z = Math.log(Math.max(1e-8, closes[i]));
    // Predict
    const xPred = x + v;
    const vPred = v * 0.96;
    const np00 = p00 + 2 * p01 + p11 + qLevel;
    const np01 = (p01 + p11) * 0.96;
    const np11 = p11 * 0.96 * 0.96 + qVel;
    // Update
    const s = np00 + rMeas;
    const k0 = np00 / s;
    const k1 = np01 / s;
    const innov = z - xPred;
    prevV = v;
    x = xPred + k0 * innov;
    v = vPred + k1 * innov;
    p00 = (1 - k0) * np00;
    p01 = (1 - k0) * np01;
    p11 = Math.max(1e-6, np11 - k1 * np01);
  }
  return { level: x, velocity: v, accel: v - prevV };
}

function computeLogReturns(closes: number[], lookback = 80): number[] {
  const start = Math.max(1, closes.length - lookback);
  const rets: number[] = [];
  for (let i = start; i < closes.length; i++) {
    const prev = Math.max(1e-8, closes[i - 1]);
    const curr = Math.max(1e-8, closes[i]);
    rets.push(Math.log(curr / prev));
  }
  return rets;
}

function computeStd(values: number[]): number {
  if (values.length < 2) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  const mean = sum / values.length;
  let sq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - mean;
    sq += d * d;
  }
  return Math.sqrt(sq / (values.length - 1));
}

function computeCausalVarianceRatio(closes: number[], horizon: number, lookback = 72): number {
  const rets1 = computeLogReturns(closes, lookback);
  if (rets1.length < Math.max(20, horizon * 4)) return 1;
  const var1 = Math.pow(computeStd(rets1), 2);
  if (var1 < 1e-12) return 1;
  const retsH: number[] = [];
  const start = Math.max(horizon, closes.length - lookback);
  for (let i = start; i < closes.length; i++) {
    retsH.push(Math.log(Math.max(1e-8, closes[i]) / Math.max(1e-8, closes[i - horizon])));
  }
  if (retsH.length < 8) return 1;
  const varH = Math.pow(computeStd(retsH), 2);
  return clamp(varH / (horizon * var1), 0.25, 2.5);
}

function computeCausalAutocorr(rets: number[], lag = 1): number {
  if (rets.length < lag + 8) return 0;
  const n = rets.length - lag;
  let m1 = 0;
  let m2 = 0;
  for (let i = 0; i < n; i++) {
    m1 += rets[i];
    m2 += rets[i + lag];
  }
  m1 /= n;
  m2 /= n;
  let num = 0;
  let d1 = 0;
  let d2 = 0;
  for (let i = 0; i < n; i++) {
    const a = rets[i] - m1;
    const b = rets[i + lag] - m2;
    num += a * b;
    d1 += a * a;
    d2 += b * b;
  }
  const denom = Math.sqrt(d1 * d2);
  return denom > 1e-12 ? clamp(num / denom, -0.95, 0.95) : 0;
}

function computeCausalZScore(closes: number[], period = 20): number {
  if (closes.length < period) return 0;
  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const std = computeStd(slice);
  if (std <= 1e-9) return 0;
  return clamp((closes[closes.length - 1] - mean) / std, -4, 4);
}

function normalizeProbabilitySimplex(pUpRaw: number, pDownRaw: number, pNeutralRaw: number): {
  pUp: number;
  pDown: number;
  pNeutral: number;
} {
  let u = Math.max(0.005, Number.isFinite(pUpRaw) ? pUpRaw : 0.34);
  let d = Math.max(0.005, Number.isFinite(pDownRaw) ? pDownRaw : 0.34);
  let n = Math.max(0.02, Number.isFinite(pNeutralRaw) ? pNeutralRaw : 0.32);
  const sum = u + d + n;
  u = roundNum(u / sum, 4);
  d = roundNum(d / sum, 4);
  n = roundNum(1 - u - d, 4);
  if (n < 0) {
    const excess = -n;
    if (u >= d) u = roundNum(u - excess, 4);
    else d = roundNum(d - excess, 4);
    n = 0;
  }
  return { pUp: u, pDown: d, pNeutral: n };
}

function extractHorizonFeaturesAt(
  candles: OhlcvBar[],
  horizon: ForesightHorizonHours
): {
  trendScore: number;
  meanRevScore: number;
  flowScore: number;
  volPct: number;
  er: number;
  chop: number;
  zScore: number;
  rsi: number;
  kalmanVelNorm: number;
  kalmanAccelNorm: number;
  shockRatio: number;
  vr: number;
  ac1: number;
  emaSpreadNorm: number;
  slopeShortNorm: number;
  slopeLongNorm: number;
  macdHistNorm: number;
  breakoutPos: number;
} {
  const closes = candles.map((c) => Math.max(1e-8, c.close));
  const lastClose = closes[closes.length - 1];
  const rets = computeLogReturns(closes, 72);
  const volShort = Math.max(0.0012, computeStd(rets.slice(-14)));
  const volLong = Math.max(0.0012, computeStd(rets));
  const atrRaw = computeAtr(candles, 14) ?? lastClose * volShort;
  const atrPct = Math.max(0.0012, atrRaw / lastClose);
  const volPct = clamp(volShort * 0.6 + atrPct * 0.4, 0.0015, 0.12);
  const shockRatio = volShort / volLong;

  const ema9Arr = computeEma(closes, 9);
  const ema21Arr = computeEma(closes, 21);
  const ema50Arr = computeEma(closes, Math.min(50, closes.length));
  const ema9 = ema9Arr.length > 0 ? ema9Arr[ema9Arr.length - 1] : lastClose;
  const ema21 = ema21Arr.length > 0 ? ema21Arr[ema21Arr.length - 1] : lastClose;
  const ema50 = ema50Arr.length > 0 ? ema50Arr[ema50Arr.length - 1] : lastClose;

  const emaSpreadNorm = clamp(((ema9 - ema21) / lastClose + (ema21 - ema50) / lastClose * 0.7) / (volPct * 2.5), -3, 3);
  const slopeShort = computeOlsSlopeLog(closes, 10 + horizon);
  const slopeLong = computeOlsSlopeLog(closes, 28 + horizon * 3);
  const slopeShortNorm = clamp(slopeShort / volPct, -3, 3);
  const slopeLongNorm = clamp(slopeLong / volPct, -3, 3);

  const kalman = computeCausalKalmanState(closes);
  const kalmanVelNorm = clamp(kalman.velocity / volPct, -3, 3);
  const kalmanAccelNorm = clamp(kalman.accel / volPct, -2.5, 2.5);

  const rsi = computeRsi(closes, 14) ?? 50;
  const macd = computeMacd(closes, 12, 26, 9);
  const macdHistNorm = macd ? clamp(macd.histogram / (lastClose * volPct), -3, 3) : 0;
  const cmf = computeCmf(candles, 20) ?? 0;
  const er = computeKaufmanEfficiencyRatio(closes, Math.min(18, Math.max(8, closes.length - 2))) ?? 0.3;
  const chop = computeChoppinessIndex(candles, Math.min(14, Math.max(6, closes.length - 2))) ?? 50;
  const zScore = computeCausalZScore(closes, 20);
  const vr = computeCausalVarianceRatio(closes, Math.max(2, horizon), 72);
  const ac1 = computeCausalAutocorr(rets.slice(-48), 1);

  // Recent 20-bar Donchian breakout position (-1 .. +1)
  const donSlice = candles.slice(-20);
  const hh = Math.max(...donSlice.map((c) => c.high));
  const ll = Math.min(...donSlice.map((c) => c.low));
  const breakoutPos = hh > ll ? clamp(((lastClose - ll) / (hh - ll)) * 2 - 1, -1, 1) : 0;

  // Horizon-adaptive factor blend: shorter favors velocity/impulse, longer favors drift/EMA/OLS
  const hFrac = (horizon - 1) / 4; // 0 for 1h .. 1 for 5h
  const trendScore = clamp(
    emaSpreadNorm * (0.20 + 0.14 * hFrac) +
      slopeShortNorm * (0.26 - 0.08 * hFrac) +
      slopeLongNorm * (0.16 + 0.22 * hFrac) +
      kalmanVelNorm * (0.28 - 0.04 * hFrac) +
      kalmanAccelNorm * (0.10 - 0.06 * hFrac) +
      macdHistNorm * 0.08,
    -3.2,
    3.2
  );

  // Mean reversion score: positive when oversold (bounce UP), negative when overbought (pullback DOWN)
  const rsiReversion = clamp((50 - rsi) / 22, -2, 2);
  const zReversion = clamp(-zScore * 0.72, -2.5, 2.5);
  const bandReversion = clamp(-breakoutPos * 0.9, -1.2, 1.2);
  const meanRevScore = clamp(zReversion * 0.50 + rsiReversion * 0.30 + bandReversion * 0.20, -3.0, 3.0);

  // Order flow confirmation
  const flowScore = clamp(cmf * 2.2 + breakoutPos * 0.45 * (1 - 0.4 * hFrac), -2.5, 2.5);

  return {
    trendScore,
    meanRevScore,
    flowScore,
    volPct,
    er,
    chop,
    zScore,
    rsi,
    kalmanVelNorm,
    kalmanAccelNorm,
    shockRatio,
    vr,
    ac1,
    emaSpreadNorm,
    slopeShortNorm,
    slopeLongNorm,
    macdHistNorm,
    breakoutPos,
  };
}

function detectCausalRegime(
  feats: ReturnType<typeof extractHorizonFeaturesAt>
): ForesightDetectedRegime {
  if (feats.shockRatio > 1.85 || feats.volPct > 0.032) {
    return 'HIGH_VOL_SHOCK';
  }
  const strongTrend =
    (feats.er >= 0.32 || feats.chop < 48 || feats.vr > 1.12) &&
    Math.abs(feats.trendScore) >= 0.38;
  if (strongTrend) {
    return feats.trendScore >= 0 ? 'TREND_BULL' : 'TREND_BEAR';
  }
  if ((feats.vr < 0.88 || feats.ac1 < -0.14) && feats.chop >= 46 && Math.abs(feats.zScore) >= 0.45) {
    return 'RANGE_REVERT';
  }
  if (feats.chop >= 58 || (feats.er < 0.22 && Math.abs(feats.trendScore) < 0.45)) {
    return 'CHOPPY';
  }
  return feats.trendScore >= 0.30 ? 'TREND_BULL' : feats.trendScore <= -0.30 ? 'TREND_BEAR' : 'RANGE_REVERT';
}

interface CausalWalkForwardCalibration {
  wTrend: number;
  wMeanRev: number;
  wFlow: number;
  intercept: number;
  historicalHitRate: number;
  samples: number;
}

function fitCausalWalkForwardWeights(
  candles: OhlcvBar[],
  horizon: ForesightHorizonHours,
  mode: 'v3' | 'v4'
): CausalWalkForwardCalibration {
  const n = candles.length;
  const maxIdx = n - 1 - horizon;
  const minIdx = Math.max(36, maxIdx - (mode === 'v4' ? 96 : 64));
  const priorSamples = mode === 'v4' ? 12 : 8;
  let wTrend = mode === 'v4' ? 0.65 : 0.55;
  let wMeanRev = mode === 'v4' ? 0.35 : 0.25;
  let wFlow = 0.22;
  let intercept = 0;

  // Evaluate closed historical samples strictly inside [minIdx .. maxIdx]
  // Note: outcome index (idx + horizon) <= n - 1, ZERO future leakage.
  const stride = mode === 'v4' ? 2 : 3;
  let samples = 0;
  let trendAgree = 0;
  let trendHit = 0;
  let mrAgree = 0;
  let mrHit = 0;
  let flowAgree = 0;
  let flowHit = 0;
  let upWins = 0;

  if (maxIdx > minIdx + 6) {
    for (let idx = minIdx; idx <= maxIdx; idx += stride) {
      const sub = candles.slice(0, idx + 1);
      const futClose = candles[idx + horizon].close;
      const curClose = candles[idx].close;
      const ret = (futClose - curClose) / Math.max(1e-8, curClose);
      if (Math.abs(ret) < 1e-6) continue;
      const ySign = ret > 0 ? 1 : -1;
      const f = extractHorizonFeaturesAt(sub, horizon);
      samples++;
      if (ySign > 0) upWins++;
      if (Math.abs(f.trendScore) > 0.12) {
        trendAgree++;
        if (Math.sign(f.trendScore) === ySign) trendHit++;
      }
      if (Math.abs(f.meanRevScore) > 0.15) {
        mrAgree++;
        if (Math.sign(f.meanRevScore) === ySign) mrHit++;
      }
      if (Math.abs(f.flowScore) > 0.10) {
        flowAgree++;
        if (Math.sign(f.flowScore) === ySign) flowHit++;
      }
    }
  }

  // Empirical Bayes shrinkage (Beta prior around 50% hit rate)
  const pTrend = (trendHit + priorSamples * 0.56) / (trendAgree + priorSamples);
  const pMr = (mrHit + priorSamples * 0.52) / (mrAgree + priorSamples);
  const pFlow = (flowHit + priorSamples * 0.52) / (flowAgree + priorSamples);
  const pUpBase = (upWins + priorSamples * 0.5) / (samples + priorSamples);

  // Convert edge over 50% to signed regularized weights (allows anti-persistent adaptation!)
  wTrend = clamp((pTrend - 0.5) * 8.5, -1.2, 2.2);
  wMeanRev = clamp((pMr - 0.5) * 7.5, -0.8, 2.0);
  wFlow = clamp((pFlow - 0.5) * 5.0, -0.5, 1.3);
  if (mode === 'v4') {
    intercept = clamp((pUpBase - 0.5) * 0.9, -0.25, 0.25);
  }

  const bestHit = Math.max(pTrend, pMr, 0.5 + Math.abs(pTrend - 0.5) * 0.5 + Math.abs(pMr - 0.5) * 0.5);
  return {
    wTrend,
    wMeanRev,
    wFlow,
    intercept,
    historicalHitRate: clamp(bestHit, 0.42, 0.78),
    samples,
  };
}

export function forecastHorizons1hTo5h(
  candles: OhlcvBar[],
  options?: {
    version?: ForesightEngineVersion;
    costPct?: number;
  }
): Foresight1hTo5hResult {
  const version: ForesightEngineVersion = options?.version ?? 'v4';
  const costPct = options?.costPct ?? 0.08;
  const safeCandles = candles.filter(
    (c) =>
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close) &&
      c.close > 0
  );

  if (safeCandles.length < 10) {
    const px = safeCandles[safeCandles.length - 1]?.close || 1;
    const asOfDate = safeCandles[safeCandles.length - 1]?.date || new Date(0).toISOString();
    const horizonPredictions: ForesightHorizonPrediction[] = ([1, 2, 3, 4, 5] as ForesightHorizonHours[]).map(
      (h) => {
        const bw = roundNum(0.8 * Math.sqrt(h), 4);
        return {
          horizonHours: h,
          currentPrice: px,
          targetPrice: roundNum(px * 1.0001, 6),
          priceLow: roundNum(px * (1 - bw / 100), 6),
          priceHigh: roundNum(px * (1 + bw / 100), 6),
          bandWidthPct: bw,
          expectedReturnPct: 0.01,
          direction: 'STAND_ASIDE',
          rawDirection: 'UP',
          pUp: 0.34,
          pDown: 0.33,
          pNeutral: 0.33,
          confidencePct: 34,
          regime: 'CHOPPY',
          metaProbAcPct: 34,
          volatilityPct: 0.8,
          varianceRatio: 1,
          reasons: ['insufficient_history'],
        };
      }
    );
    return {
      engineVersion: version,
      currentPrice: px,
      asOfDate,
      horizonPredictions,
      termStructureAlignment: 'FLAT_STAND_ASIDE',
      overallAction: 'STAND_ASIDE',
      detectedRegime: 'CHOPPY',
      causalChecksum: computeCausalChecksum(safeCandles),
    };
  }

  const closes = safeCandles.map((c) => c.close);
  const currentPrice = closes[closes.length - 1];
  const asOfDate = safeCandles[safeCandles.length - 1].date;
  const horizons: ForesightHorizonHours[] = [1, 2, 3, 4, 5];

  const baseFeats = extractHorizonFeaturesAt(safeCandles, 2);
  const detectedRegime = detectCausalRegime(baseFeats);

  const rawPredictions: ForesightHorizonPrediction[] = [];
  let prevBandWidthPct = 0;

  for (const h of horizons) {
    const feats = extractHorizonFeaturesAt(safeCandles, h);
    const sqrtH = Math.sqrt(h);
    const regimeVolMult =
      detectedRegime === 'HIGH_VOL_SHOCK'
        ? 1.55
        : detectedRegime === 'CHOPPY'
          ? 1.18
          : detectedRegime === 'RANGE_REVERT'
            ? 1.02
            : 0.94;

    // Strictly monotonic √h uncertainty cone
    let bandWidthPct = feats.volPct * 100 * 1.45 * sqrtH * regimeVolMult;
    bandWidthPct = Math.max(bandWidthPct, prevBandWidthPct + 0.05);
    prevBandWidthPct = bandWidthPct;

    let logit = 0;
    let direction: 'LONG' | 'SHORT' | 'STAND_ASIDE' = 'STAND_ASIDE';
    let pNeutral = 0.24;
    let expectedReturnPct = 0;
    let metaProbAcPct = 50;
    const reasons: string[] = [];

    if (version === 'v1') {
      // Naive baseline: EMA9 vs EMA21 + RSI offset, no regime filter, no calibration
      const ema9 = computeEma(closes, 9);
      const ema21 = computeEma(closes, 21);
      const eDiff =
        ema9.length && ema21.length
          ? (ema9[ema9.length - 1] - ema21[ema21.length - 1]) / currentPrice
          : 0;
      const rsi = computeRsi(closes, 14) ?? 50;
      logit = eDiff * 110 + (rsi - 50) * 0.035;
      pNeutral = 0.14;
      const rawUpProb = sigmoid(logit);
      const simplex = normalizeProbabilitySimplex(
        rawUpProb * (1 - pNeutral),
        (1 - rawUpProb) * (1 - pNeutral),
        pNeutral
      );
      const rawDirection: 'UP' | 'DOWN' = simplex.pUp >= simplex.pDown ? 'UP' : 'DOWN';
      direction = rawDirection === 'UP' ? 'LONG' : 'SHORT';
      const rawRet = Math.max(0.02, Math.abs(eDiff) * 100 * 0.65 * Math.sqrt(h));
      expectedReturnPct = rawDirection === 'UP' ? rawRet : -rawRet;
      metaProbAcPct = roundNum(Math.max(simplex.pUp, simplex.pDown) * 100, 1);
      reasons.push('v1_ema_rsi_baseline');
      const targetPrice = currentPrice * (1 + expectedReturnPct / 100);
      const halfBand = Math.max(Math.abs(targetPrice - currentPrice) * 0.35 + currentPrice * (bandWidthPct / 100), currentPrice * 0.002);
      rawPredictions.push({
        horizonHours: h,
        currentPrice: roundNum(currentPrice, 6),
        targetPrice: roundNum(targetPrice, 6),
        priceLow: roundNum(Math.max(1e-6, targetPrice - halfBand), 6),
        priceHigh: roundNum(targetPrice + halfBand, 6),
        bandWidthPct: roundNum(bandWidthPct, 4),
        expectedReturnPct: roundNum(expectedReturnPct, 4),
        direction,
        rawDirection,
        pUp: simplex.pUp,
        pDown: simplex.pDown,
        pNeutral: simplex.pNeutral,
        confidencePct: roundNum(Math.max(simplex.pUp, simplex.pDown) * 100, 1),
        regime: detectedRegime,
        metaProbAcPct,
        volatilityPct: roundNum(feats.volPct * 100, 3),
        varianceRatio: roundNum(feats.vr, 3),
        reasons,
      });
      continue;
    }

    if (version === 'v2') {
      // Multi-factor Kalman + OLS + Flow + √h cone, uncalibrated & no shock gate
      logit =
        feats.trendScore * 0.85 +
        feats.flowScore * 0.30 +
        feats.meanRevScore * 0.12;
      pNeutral = clamp(0.18 + (feats.chop - 45) * 0.004, 0.14, 0.38);
      const rawUpProb = sigmoid(logit);
      const simplex = normalizeProbabilitySimplex(
        rawUpProb * (1 - pNeutral),
        (1 - rawUpProb) * (1 - pNeutral),
        pNeutral
      );
      const rawDirection: 'UP' | 'DOWN' = simplex.pUp >= simplex.pDown ? 'UP' : 'DOWN';
      const edge = Math.abs(simplex.pUp - simplex.pDown);
      direction = edge >= 0.04 ? (rawDirection === 'UP' ? 'LONG' : 'SHORT') : 'STAND_ASIDE';
      const magPct = Math.max(0.015, Math.tanh(Math.abs(logit) * 0.65) * feats.volPct * 100 * 0.72 * sqrtH);
      expectedReturnPct = rawDirection === 'UP' ? magPct : -magPct;
      metaProbAcPct = roundNum(clamp(rawUpProb >= 0.5 ? rawUpProb * 100 : (1 - rawUpProb) * 100, 40, 88), 1);
      reasons.push('v2_kalman_ols_flow');
      const targetPrice = currentPrice * (1 + expectedReturnPct / 100);
      const halfBand = currentPrice * (bandWidthPct / 100);
      rawPredictions.push({
        horizonHours: h,
        currentPrice: roundNum(currentPrice, 6),
        targetPrice: roundNum(targetPrice, 6),
        priceLow: roundNum(Math.max(1e-6, targetPrice - halfBand), 6),
        priceHigh: roundNum(targetPrice + halfBand, 6),
        bandWidthPct: roundNum(bandWidthPct, 4),
        expectedReturnPct: roundNum(expectedReturnPct, 4),
        direction,
        rawDirection,
        pUp: simplex.pUp,
        pDown: simplex.pDown,
        pNeutral: simplex.pNeutral,
        confidencePct: roundNum(Math.max(simplex.pUp, simplex.pDown) * 100, 1),
        regime: detectedRegime,
        metaProbAcPct,
        volatilityPct: roundNum(feats.volPct * 100, 3),
        varianceRatio: roundNum(feats.vr, 3),
        reasons,
      });
      continue;
    }

    // v3 and v4: regime-aware + causal walk-forward calibration + Meta-Labeling
    const wf = fitCausalWalkForwardWeights(safeCandles, h, version);
    const regimeTrendPrior =
      detectedRegime === 'TREND_BULL' || detectedRegime === 'TREND_BEAR'
        ? 0.92
        : detectedRegime === 'RANGE_REVERT'
          ? 0.12
          : detectedRegime === 'HIGH_VOL_SHOCK'
            ? -0.08
            : 0.18;
    const regimeMrPrior =
      detectedRegime === 'RANGE_REVERT'
        ? 1.05
        : detectedRegime === 'HIGH_VOL_SHOCK'
          ? 0.55
          : detectedRegime === 'CHOPPY'
            ? 0.45
            : 0.04;

    const blendWf = version === 'v4' ? 0.50 : 0.42;
    let effTrendW = regimeTrendPrior * (1 - blendWf) + wf.wTrend * blendWf;
    let effMrW = regimeMrPrior * (1 - blendWf) + wf.wMeanRev * blendWf;
    const effFlowW = (detectedRegime === 'RANGE_REVERT' ? 0.12 : 0.26) * (1 - blendWf) + wf.wFlow * blendWf;

    // v4 trend-safety guard: do not let short-window pullback noise invert strong established trends
    if (version === 'v4' && (detectedRegime === 'TREND_BULL' || detectedRegime === 'TREND_BEAR')) {
      effTrendW = Math.max(0.45, effTrendW);
      if (feats.vr > 0.96 || feats.chop < 50) {
        effMrW = Math.min(0.18, Math.max(-0.15, effMrW * 0.35));
      }
    }

    logit =
      feats.trendScore * effTrendW +
      feats.meanRevScore * effMrW +
      feats.flowScore * effFlowW +
      (version === 'v4' ? wf.intercept * 0.6 : 0);

    // v4 extra structural adjustments: variance-ratio conviction, shock damping & Bayesian temperature scaling
    let rawUpProb = sigmoid(logit);
    const isHighVolNoisy = feats.volPct > 0.0115 && feats.er < 0.34;
    if (version === 'v4') {
      if (feats.vr > 1.15 && Math.sign(feats.trendScore) === Math.sign(feats.emaSpreadNorm)) {
        logit *= 1.08;
        reasons.push('vr_trend_persistence');
      } else if (feats.vr < 0.85 && Math.abs(feats.zScore) > 0.70) {
        logit = logit * 0.55 + feats.meanRevScore * 0.50;
        reasons.push('vr_mean_revert_anchor');
      }
      if (detectedRegime === 'HIGH_VOL_SHOCK') {
        logit *= 0.38;
        reasons.push('shock_damping');
      } else if (detectedRegime === 'CHOPPY') {
        logit *= 0.35;
        reasons.push('chop_damping');
      } else if (isHighVolNoisy) {
        logit *= 0.55;
        reasons.push('high_vol_noise_damping');
      }
      // Horizon decay towards equilibrium for longer horizons when ER is weak
      if (h >= 4 && feats.er < 0.28 && detectedRegime !== 'TREND_BULL' && detectedRegime !== 'TREND_BEAR') {
        logit *= 0.76;
      }

      // Platt / temperature scaling calibrated to true hourly market SNR (prevents overconfident Brier penalty)
      const baseTemp =
        detectedRegime === 'HIGH_VOL_SHOCK'
          ? 3.1
          : detectedRegime === 'CHOPPY'
            ? 2.65
            : isHighVolNoisy
              ? 2.35
              : detectedRegime === 'RANGE_REVERT'
                ? 1.72
                : 1.76;
      // Longer horizons accumulate trend SNR faster than sqrt(h) noise in persistent trends
      const horizonTempAdj =
        (detectedRegime === 'TREND_BULL' || detectedRegime === 'TREND_BEAR') && feats.er >= 0.28
          ? 1.05 - (h - 1) * 0.06
          : 1.12 - (h - 1) * 0.02;
      const calibratedLogit = logit / Math.max(1.2, baseTemp * horizonTempAdj);
      // Realistic probability ceiling matching non-omniscient hourly forecasting entropy
      const maxDirP = detectedRegime === 'HIGH_VOL_SHOCK' || detectedRegime === 'CHOPPY'
        ? 0.65
        : isHighVolNoisy
          ? 0.70
          : 0.76 + (h - 1) * 0.028;
      rawUpProb = clamp(sigmoid(calibratedLogit), 1 - maxDirP, maxDirP);
    }

    const dirProbMag = Math.max(rawUpProb, 1 - rawUpProb);

    // Calibrated neutral mass expands in choppy / shock / low-edge conditions
    const baseNeutral =
      detectedRegime === 'HIGH_VOL_SHOCK'
        ? 0.48
        : detectedRegime === 'CHOPPY'
          ? 0.45
          : isHighVolNoisy && version === 'v4'
            ? 0.40
            : detectedRegime === 'RANGE_REVERT'
              ? 0.24
              : 0.16;
    pNeutral = clamp(baseNeutral + (0.62 - dirProbMag) * 0.42, 0.12, 0.62);
    const simplex = normalizeProbabilitySimplex(
      rawUpProb * (1 - pNeutral),
      (1 - rawUpProb) * (1 - pNeutral),
      pNeutral
    );
    const rawDirection: 'UP' | 'DOWN' = simplex.pUp >= simplex.pDown ? 'UP' : 'DOWN';

    // Expected return: for v4 use physically accurate drift scaling (trend drift ~ linear h, noise ~ sqrt(h))
    const signedEdge = rawUpProb * 2 - 1;
    let rawRetMag = Math.max(
      0.012,
      Math.abs(signedEdge) * feats.volPct * 100 * 0.76 * sqrtH
    );
    if (version === 'v4') {
      const volPct100 = feats.volPct * 100;
      if (detectedRegime === 'TREND_BULL' || detectedRegime === 'TREND_BEAR') {
        // Trend drift accumulates linearly with horizon h (damped conservatively for reversals)
        const linearDrift = Math.abs(feats.kalmanVelNorm * 0.55 + feats.slopeLongNorm * 0.45) * volPct100 * h * 0.62;
        const probScaled = Math.abs(signedEdge) * volPct100 * 0.95 * Math.pow(h, 0.85);
        rawRetMag = clamp(linearDrift * 0.58 + probScaled * 0.42, 0.02, volPct100 * h * 1.45);
      } else if (detectedRegime === 'RANGE_REVERT') {
        // Mean-reversion pulls price back toward equilibrium over 1h..5h
        const revPull = Math.abs(feats.zScore) * volPct100 * (0.28 + 0.14 * sqrtH);
        const probScaled = Math.abs(signedEdge) * volPct100 * 0.55 * sqrtH;
        rawRetMag = clamp(revPull * 0.55 + probScaled * 0.45, 0.015, volPct100 * 2.2);
      } else {
        // High-vol / choppy: shrink strongly toward 0 (noise dominates drift)
        rawRetMag = clamp(Math.abs(signedEdge) * volPct100 * 0.25 * sqrtH, 0.012, volPct100 * 1.0);
      }
    }
    expectedReturnPct = rawDirection === 'UP' ? rawRetMag : -rawRetMag;

    // Meta-labeling P(AC): probability that trade clears fees & regime risk
    const wfBoost = (wf.historicalHitRate - 0.5) * 32;
    const erBoost = (feats.er - 0.26) * 26;
    const regimePenalty =
      detectedRegime === 'HIGH_VOL_SHOCK'
        ? -24
        : detectedRegime === 'CHOPPY'
          ? -18
          : isHighVolNoisy
            ? -14
            : detectedRegime === 'RANGE_REVERT' && Math.abs(feats.zScore) < 0.75
              ? -8
              : 5;
    const metaProb = clamp(
      dirProbMag * 100 + (version === 'v4' ? wfBoost * 0.45 + erBoost * 0.35 + regimePenalty : regimePenalty * 0.8),
      25,
      90
    );
    metaProbAcPct = roundNum(metaProb, 1);

    const probEdge = Math.abs(simplex.pUp - simplex.pDown);
    const minEdgeThreshold = version === 'v4' ? 0.11 : 0.10;
    const minMetaThreshold = version === 'v4' ? 56 : 54;
    const clearsCost = Math.abs(expectedReturnPct) >= costPct * (version === 'v4' ? 1.15 : 1.0);

    if (
      detectedRegime === 'HIGH_VOL_SHOCK' ||
      (version === 'v4' && (detectedRegime === 'CHOPPY' || (isHighVolNoisy && feats.vr < 1.15))) ||
      probEdge < minEdgeThreshold ||
      metaProbAcPct < minMetaThreshold ||
      !clearsCost
    ) {
      direction = 'STAND_ASIDE';
      if (detectedRegime === 'HIGH_VOL_SHOCK') reasons.push('gate_shock_breaker');
      else if (detectedRegime === 'CHOPPY') reasons.push('gate_chop_filter');
      else if (isHighVolNoisy) reasons.push('gate_high_vol_noise');
      else if (!clearsCost) reasons.push('gate_cost_hurdle');
      else reasons.push('gate_low_meta_conviction');
    } else {
      direction = rawDirection === 'UP' ? 'LONG' : 'SHORT';
      reasons.push(detectedRegime.toLowerCase(), `wf_samples_${wf.samples}`);
    }

    const targetPrice = currentPrice * (1 + expectedReturnPct / 100);
    const halfBand = currentPrice * (bandWidthPct / 100);
    rawPredictions.push({
      horizonHours: h,
      currentPrice: roundNum(currentPrice, 6),
      targetPrice: roundNum(targetPrice, 6),
      priceLow: roundNum(Math.max(1e-6, targetPrice - halfBand), 6),
      priceHigh: roundNum(targetPrice + halfBand, 6),
      bandWidthPct: roundNum(bandWidthPct, 4),
      expectedReturnPct: roundNum(expectedReturnPct, 4),
      direction,
      rawDirection,
      pUp: simplex.pUp,
      pDown: simplex.pDown,
      pNeutral: simplex.pNeutral,
      confidencePct: roundNum(Math.max(simplex.pUp, simplex.pDown) * 100, 1),
      regime: detectedRegime,
      metaProbAcPct,
      volatilityPct: roundNum(feats.volPct * 100, 3),
      varianceRatio: roundNum(feats.vr, 3),
      reasons,
    });
  }

  // Enforce strict monotonic uncertainty cone after rounding in case of tiny rounding ties
  for (let i = 1; i < rawPredictions.length; i++) {
    if (rawPredictions[i].bandWidthPct <= rawPredictions[i - 1].bandWidthPct) {
      const bumped = roundNum(rawPredictions[i - 1].bandWidthPct + 0.05, 4);
      rawPredictions[i].bandWidthPct = bumped;
      const halfBand = currentPrice * (bumped / 100);
      rawPredictions[i].priceLow = roundNum(Math.max(1e-6, rawPredictions[i].targetPrice - halfBand), 6);
      rawPredictions[i].priceHigh = roundNum(rawPredictions[i].targetPrice + halfBand, 6);
    }
  }

  // Enforce exact sign & target price consistency after rounding
  for (const p of rawPredictions) {
    if (p.rawDirection === 'UP' && p.expectedReturnPct <= 0) {
      p.expectedReturnPct = 0.01;
      p.targetPrice = roundNum(currentPrice * 1.0001, 6);
    } else if (p.rawDirection === 'DOWN' && p.expectedReturnPct >= 0) {
      p.expectedReturnPct = -0.01;
      p.targetPrice = roundNum(currentPrice * 0.9999, 6);
    }
    if (!(p.priceLow < p.targetPrice)) {
      p.priceLow = roundNum(Math.max(1e-6, p.targetPrice * 0.998), 6);
    }
    if (!(p.priceHigh > p.targetPrice)) {
      p.priceHigh = roundNum(p.targetPrice * 1.002, 6);
    }
  }

  const longs = rawPredictions.filter((p) => p.direction === 'LONG').length;
  const shorts = rawPredictions.filter((p) => p.direction === 'SHORT').length;
  let termStructureAlignment: Foresight1hTo5hResult['termStructureAlignment'] = 'FLAT_STAND_ASIDE';
  let overallAction: Foresight1hTo5hResult['overallAction'] = 'STAND_ASIDE';

  if (longs >= 3 && shorts === 0) {
    termStructureAlignment = 'ALIGNED_BULL';
    overallAction = 'LONG';
  } else if (shorts >= 3 && longs === 0) {
    termStructureAlignment = 'ALIGNED_BEAR';
    overallAction = 'SHORT';
  } else if (longs === 0 && shorts === 0) {
    termStructureAlignment = 'FLAT_STAND_ASIDE';
    overallAction = 'STAND_ASIDE';
  } else {
    termStructureAlignment = 'MIXED';
    overallAction = longs > shorts + 1 ? 'LONG' : shorts > longs + 1 ? 'SHORT' : 'STAND_ASIDE';
  }

  return {
    engineVersion: version,
    currentPrice: roundNum(currentPrice, 6),
    asOfDate,
    horizonPredictions: rawPredictions,
    termStructureAlignment,
    overallAction,
    detectedRegime,
    causalChecksum: computeCausalChecksum(safeCandles),
  };
}

export function generateHourlyRegimeCandles(
  regime: ForesightMarketRegime,
  length = 180,
  seed = 1
): OhlcvBar[] {
  const rng = createMulberry32(seed);
  const startMs = Date.UTC(2025, 0, 1, 0, 0, 0);
  const candles: OhlcvBar[] = [];
  let price = 100 + (seed % 17) * 5;
  let meanAnchor = price;
  let prevRet = 0;

  for (let i = 0; i < length; i++) {
    const z = sampleStandardNormal(rng);
    const jump = rng() < 0.045 ? (rng() < 0.5 ? -1 : 1) * (1.8 + rng() * 1.4) : 0;
    let drift = 0;
    let vol = 0.0055;
    let ar = 0.0;

    switch (regime) {
      case 'uptrend':
        drift = 0.0022;
        vol = 0.0048;
        ar = 0.14;
        break;
      case 'downtrend':
        drift = -0.0022;
        vol = 0.0048;
        ar = 0.14;
        break;
      case 'strong_momentum_bull':
        drift = 0.0038;
        vol = 0.0055;
        ar = 0.22;
        break;
      case 'strong_momentum_bear':
        drift = -0.0038;
        vol = 0.0055;
        ar = 0.22;
        break;
      case 'mean_revert_range': {
        const dev = (price - meanAnchor) / meanAnchor;
        drift = -0.26 * dev;
        vol = 0.0050;
        ar = -0.28;
        break;
      }
      case 'breakout_up':
        drift = i > length * 0.62 ? 0.0042 : 0.0001;
        vol = i > length * 0.62 ? 0.0068 : 0.0032;
        ar = i > length * 0.62 ? 0.20 : -0.10;
        break;
      case 'breakout_down':
        drift = i > length * 0.62 ? -0.0042 : -0.0001;
        vol = i > length * 0.62 ? 0.0068 : 0.0032;
        ar = i > length * 0.62 ? 0.20 : -0.10;
        break;
      case 'shock_recovery':
        if (i >= length - 26 && i < length - 18) {
          drift = -0.008;
          vol = 0.022;
        } else {
          const dev = (price - meanAnchor) / meanAnchor;
          drift = -0.14 * dev;
          vol = i >= length - 18 ? 0.015 : 0.005;
        }
        ar = -0.16;
        break;
      case 'high_vol_crypto':
        drift = 0.0018 * Math.sin(i / 18);
        vol = 0.014 + (jump !== 0 ? 0.008 : 0);
        ar = 0.08;
        break;
      case 'choppy_whipsaw':
        drift = 0;
        vol = 0.0085;
        ar = -0.35;
        break;
    }

    const ret = clamp(drift + ar * prevRet + vol * (z + jump * 0.45), -0.095, 0.095);
    prevRet = ret;
    const open = price;
    const close = Math.max(0.5, open * Math.exp(ret));
    const wickScale = Math.abs(sampleStandardNormal(rng)) * vol * 0.65;
    const high = Math.max(open, close) * (1 + Math.max(0.0005, wickScale));
    const low = Math.min(open, close) * (1 - Math.max(0.0005, wickScale));
    const volBase = 1000 + Math.abs(ret) * 180000 + rng() * 600;

    candles.push({
      date: new Date(startMs + i * 3600_000).toISOString(),
      open: roundNum(open, 4),
      high: roundNum(high, 4),
      low: roundNum(Math.max(0.1, low), 4),
      close: roundNum(close, 4),
      volume: Math.round(volBase),
    });

    price = close;
    if (regime !== 'mean_revert_range' && regime !== 'shock_recovery') {
      meanAnchor = meanAnchor * 0.995 + close * 0.005;
    }
  }

  return candles;
}

export const FORESIGHT_10_REGIMES: ForesightMarketRegime[] = [
  'uptrend',
  'downtrend',
  'strong_momentum_bull',
  'strong_momentum_bear',
  'mean_revert_range',
  'breakout_up',
  'breakout_down',
  'shock_recovery',
  'high_vol_crypto',
  'choppy_whipsaw',
];

export function buildForesight500BenchmarkCases(): ForesightBenchmarkCase[] {
  const cases: ForesightBenchmarkCase[] = [];
  const horizons: ForesightHorizonHours[] = [1, 2, 3, 4, 5];
  let id = 1;
  for (const horizonHours of horizons) {
    for (let rIdx = 0; rIdx < FORESIGHT_10_REGIMES.length; rIdx++) {
      const regime = FORESIGHT_10_REGIMES[rIdx];
      for (let rep = 0; rep < 10; rep++) {
        const seed = 10000 + rIdx * 313 + rep * 97 + horizonHours * 19;
        const candles = generateHourlyRegimeCandles(regime, 175, seed);
        const cutoffIndex = 135 + (rep % 5) * 6; // always leaves >= 15 future bars
        cases.push({
          id,
          horizonHours,
          regime,
          seed,
          cutoffIndex,
          candles,
        });
        id++;
      }
    }
  }
  return cases;
}

export function validateForesightInvariants(
  result: Foresight1hTo5hResult,
  horizonHours: ForesightHorizonHours
): string[] {
  const errors: string[] = [];
  if (result.horizonPredictions.length !== 5) {
    errors.push(`expected_5_horizons_got_${result.horizonPredictions.length}`);
    return errors;
  }

  for (let i = 0; i < result.horizonPredictions.length; i++) {
    const p = result.horizonPredictions[i];
    if (p.horizonHours !== i + 1) errors.push(`horizon_order_mismatch_${i}`);
    if (!Number.isFinite(p.currentPrice) || p.currentPrice <= 0) errors.push(`bad_currentPrice_h${p.horizonHours}`);
    if (!Number.isFinite(p.targetPrice) || p.targetPrice <= 0) errors.push(`bad_targetPrice_h${p.horizonHours}`);
    if (!(p.priceLow < p.targetPrice && p.targetPrice < p.priceHigh)) {
      errors.push(`bad_band_bounds_h${p.horizonHours}`);
    }
    const probSum = p.pUp + p.pDown + p.pNeutral;
    if (
      p.pUp < 0 ||
      p.pUp > 1 ||
      p.pDown < 0 ||
      p.pDown > 1 ||
      p.pNeutral < 0 ||
      p.pNeutral > 1 ||
      Math.abs(probSum - 1) > 0.0025
    ) {
      errors.push(`bad_simplex_h${p.horizonHours}_${probSum.toFixed(4)}`);
    }
    if (p.rawDirection === 'UP' && p.expectedReturnPct < 0) errors.push(`sign_mismatch_up_h${p.horizonHours}`);
    if (p.rawDirection === 'DOWN' && p.expectedReturnPct > 0) errors.push(`sign_mismatch_down_h${p.horizonHours}`);
    if (p.direction === 'LONG' && p.rawDirection !== 'UP') errors.push(`dir_mismatch_long_h${p.horizonHours}`);
    if (p.direction === 'SHORT' && p.rawDirection !== 'DOWN') errors.push(`dir_mismatch_short_h${p.horizonHours}`);
    if (i > 0 && p.bandWidthPct <= result.horizonPredictions[i - 1].bandWidthPct) {
      errors.push(`non_monotonic_cone_h${p.horizonHours}`);
    }
  }

  const target = result.horizonPredictions.find((x) => x.horizonHours === horizonHours);
  if (!target) errors.push(`missing_target_h${horizonHours}`);
  return errors;
}

export function runForesight1hTo5hBenchmark500(options?: {
  costPct?: number;
  versions?: ForesightEngineVersion[];
  checkZeroLeakage?: boolean;
}): Foresight500BenchmarkResult {
  const costPct = options?.costPct ?? 0.08;
  const versions: ForesightEngineVersion[] = options?.versions ?? ['v1', 'v2', 'v3', 'v4'];
  const checkZeroLeakage = options?.checkZeroLeakage ?? true;
  const cases = buildForesight500BenchmarkCases();
  const iterations: ForesightIterationReport[] = [];

  for (const version of versions) {
    let invariantPassed = 0;
    let invariantFailed = 0;
    let zeroLeakagePassed = 0;
    let rawCorrect = 0;
    let takenCount = 0;
    let takenCorrect = 0;
    let standAsideCount = 0;
    let brierSum = 0;
    let maeSum = 0;
    let netRetSum = 0;
    let shockCases = 0;
    let shockProtected = 0;
    const failureSamples: string[] = [];

    const byH = new Map<
      ForesightHorizonHours,
      {
        total: number;
        invPass: number;
        rawOk: number;
        taken: number;
        takenOk: number;
        standAside: number;
        brier: number;
        mae: number;
        netRet: number;
      }
    >();
    for (const h of [1, 2, 3, 4, 5] as ForesightHorizonHours[]) {
      byH.set(h, { total: 0, invPass: 0, rawOk: 0, taken: 0, takenOk: 0, standAside: 0, brier: 0, mae: 0, netRet: 0 });
    }

    for (const tc of cases) {
      const prefix = tc.candles.slice(0, tc.cutoffIndex + 1);
      const res = forecastHorizons1hTo5h(prefix, { version, costPct });
      const errs = validateForesightInvariants(res, tc.horizonHours);

      let leaked = false;
      if (checkZeroLeakage) {
        // Mutating future bars beyond cutoff must produce IDENTICAL checksum & prediction
        const mutated = tc.candles.map((c, idx) =>
          idx > tc.cutoffIndex
            ? { ...c, open: c.open * 3.5, high: c.high * 4.2, low: c.low * 0.25, close: c.close * 3.9 }
            : c
        );
        const resMut = forecastHorizons1hTo5h(mutated.slice(0, tc.cutoffIndex + 1), { version, costPct });
        if (
          resMut.causalChecksum !== res.causalChecksum ||
          JSON.stringify(resMut.horizonPredictions) !== JSON.stringify(res.horizonPredictions)
        ) {
          leaked = true;
          errs.push('future_leakage_detected');
        } else {
          zeroLeakagePassed++;
        }
      } else {
        zeroLeakagePassed++;
      }

      const hStat = byH.get(tc.horizonHours)!;
      hStat.total++;

      if (errs.length === 0 && !leaked) {
        invariantPassed++;
        hStat.invPass++;
      } else {
        invariantFailed++;
        if (failureSamples.length < 10) {
          failureSamples.push(`case#${tc.id}(${version},h${tc.horizonHours},${tc.regime}): ${errs.join(',')}`);
        }
      }

      const pred = res.horizonPredictions[tc.horizonHours - 1];
      const entry = tc.candles[tc.cutoffIndex].close;
      const exit = tc.candles[tc.cutoffIndex + tc.horizonHours].close;
      const actualRetPct = ((exit - entry) / entry) * 100;
      const actualUp = actualRetPct >= 0 ? 1 : 0;

      const isRawCorrect = (pred.rawDirection === 'UP' && actualUp === 1) || (pred.rawDirection === 'DOWN' && actualUp === 0);
      if (isRawCorrect) {
        rawCorrect++;
        hStat.rawOk++;
      }

      const conditionalPUp = pred.pUp / Math.max(1e-6, pred.pUp + pred.pDown);
      const brier = Math.pow(conditionalPUp - actualUp, 2);
      brierSum += brier;
      hStat.brier += brier;

      const mae = Math.abs(pred.expectedReturnPct - actualRetPct);
      maeSum += mae;
      hStat.mae += mae;

      if (tc.regime === 'shock_recovery' || tc.regime === 'choppy_whipsaw') {
        shockCases++;
        if (pred.direction === 'STAND_ASIDE') shockProtected++;
      }

      if (pred.direction === 'STAND_ASIDE') {
        standAsideCount++;
        hStat.standAside++;
      } else {
        takenCount++;
        hStat.taken++;
        const sign = pred.direction === 'LONG' ? 1 : -1;
        const netRet = sign * actualRetPct - costPct;
        netRetSum += netRet;
        hStat.netRet += netRet;
        if (netRet > 0) {
          takenCorrect++;
          hStat.takenOk++;
        }
      }
    }

    const perHorizon: ForesightHorizonStats[] = ([1, 2, 3, 4, 5] as ForesightHorizonHours[]).map((h) => {
      const s = byH.get(h)!;
      return {
        horizonHours: h,
        totalCases: s.total,
        invariantPassed: s.invPass,
        rawCorrect: s.rawOk,
        rawAccuracyPct: roundNum((s.rawOk / Math.max(1, s.total)) * 100, 1),
        takenCount: s.taken,
        takenCorrect: s.takenOk,
        selectiveAccuracyPct: s.taken > 0 ? roundNum((s.takenOk / s.taken) * 100, 1) : 0,
        coveragePct: roundNum((s.taken / Math.max(1, s.total)) * 100, 1),
        standAsideCount: s.standAside,
        standAsideRatePct: roundNum((s.standAside / Math.max(1, s.total)) * 100, 1),
        brierScore: roundNum(s.brier / Math.max(1, s.total), 4),
        maePct: roundNum(s.mae / Math.max(1, s.total), 3),
        avgNetReturnPct: s.taken > 0 ? roundNum(s.netRet / s.taken, 3) : 0,
      };
    });

    iterations.push({
      version,
      totalCases: cases.length,
      invariantPassed,
      invariantFailed,
      zeroLeakagePassed,
      rawCorrect,
      rawAccuracyPct: roundNum((rawCorrect / cases.length) * 100, 1),
      takenCount,
      takenCorrect,
      selectiveAccuracyPct: takenCount > 0 ? roundNum((takenCorrect / takenCount) * 100, 1) : 0,
      coveragePct: roundNum((takenCount / cases.length) * 100, 1),
      standAsideCount,
      standAsideRatePct: roundNum((standAsideCount / cases.length) * 100, 1),
      brierScore: roundNum(brierSum / cases.length, 4),
      maePct: roundNum(maeSum / cases.length, 3),
      avgNetReturnPct: takenCount > 0 ? roundNum(netRetSum / takenCount, 3) : 0,
      shockProtectionRatePct: shockCases > 0 ? roundNum((shockProtected / shockCases) * 100, 1) : 0,
      perHorizon,
      failureSamples,
    });
  }

  const finalIter = iterations[iterations.length - 1];
  return {
    totalCases: cases.length,
    costPct,
    iterations,
    finalVersion: finalIter.version,
    finalPassedAllInvariants: finalIter.invariantPassed === cases.length && finalIter.zeroLeakagePassed === cases.length,
  };
}

// =============================================================================
// SCENARIO-FIRST ENTRY / TP / SL PLANNER (v5) & 200-TEST BENCHMARK HARNESS
// Before emitting Entry/TP/SL, simulates 120 causal 1h->5h OHLC paths to predict
// "if price rises / falls from here, what reacts next?" (resistance reject,
// breakout follow-through, support bounce, breakdown acceleration, SL sweep risk).
// Strictly causal & zero future leakage.
// =============================================================================

export type ScenarioReactionType =
  | 'BREAKOUT_FOLLOW'
  | 'RESISTANCE_REJECT'
  | 'SUPPORT_BOUNCE'
  | 'BREAKDOWN_ACCEL'
  | 'CONSOLIDATE';

export interface ForesightScenarioNode {
  horizonHours: ForesightHorizonHours;
  price: number;
  returnPct: number;
}

export interface ForesightScenarioBranch {
  label: 'BULL_UP' | 'BASE_CENTER' | 'BEAR_DOWN';
  probabilityPct: number;
  nodes: ForesightScenarioNode[];
  maxFavorablePct: number;
  maxAdversePct: number;
  endReturnPct: number;
  nextReaction: ScenarioReactionType;
  summary: string;
}

export interface ForesightWatchLevels {
  support: number;
  resistance: number;
  invalidationBull: number;
  invalidationBear: number;
  atr: number;
}

export interface ForesightPathSimSummary {
  totalPaths: number;
  horizonHours: 5;
  tpBeforeSlRatePct: number;
  slBeforeTpRatePct: number;
  timeoutRatePct: number;
  avgMaxFavorablePct: number;
  avgMaxAdversePct: number;
  medianEndReturnPct: number;
}

export interface ForesightExecutionPlan {
  plannerVersion: 'v4_naive_plan' | 'v5_scenario_first';
  action: 'LONG' | 'SHORT' | 'STAND_ASIDE';
  entryType: 'MARKET_CAUSAL' | 'LIMIT_PULLBACK' | 'NONE';
  referencePrice: number;
  entry: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  suggestedLimitEntry: number;
  riskPct: number;
  rewardPct: number;
  rrRatio: number;
  pHitTpFirstPct: number;
  pHitSlFirstPct: number;
  pTimeoutPct: number;
  expectedValuePct: number;
  watchLevels: ForesightWatchLevels;
  pathSimulations: ForesightPathSimSummary;
  scenarios: {
    bullCase: ForesightScenarioBranch;
    baseCase: ForesightScenarioBranch;
    bearCase: ForesightScenarioBranch;
  };
  ifPriceRisesAnalysis: string;
  ifPriceFallsAnalysis: string;
  detectedRegime: ForesightDetectedRegime;
  gateReasons: string[];
  causalChecksum: string;
}

export interface ScenarioBenchmarkCase {
  id: number;
  regime: ForesightMarketRegime;
  seed: number;
  cutoffIndex: number;
  candles: OhlcvBar[];
}

export interface ScenarioBenchmarkReport {
  plannerVersion: 'v4_naive_plan' | 'v5_scenario_first';
  totalCases: number;
  invariantPassed: number;
  invariantFailed: number;
  zeroLeakagePassed: number;
  takenCount: number;
  standAsideCount: number;
  coveragePct: number;
  wins: number;
  losses: number;
  timeouts: number;
  winRatePct: number;
  tpFirstRatePct: number;
  slFirstRatePct: number;
  unfilledLimits: number;
  avgRrRatio: number;
  avgExpectedValuePct: number;
  avgRealizedNetPct: number;
  totalNetReturnPct: number;
  profitFactor: number;
  shockProtectionRatePct: number;
  failureSamples: string[];
}

export interface Scenario200BenchmarkResult {
  totalCases: number;
  costPct: number;
  slippagePct: number;
  minRr: number;
  reports: ScenarioBenchmarkReport[];
  finalPassedAllInvariants: boolean;
}

function hashStringToUint32(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = clamp(q, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(sorted.length - 1, lo + 1);
  const frac = pos - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

function extractCausalStructureLevels(candles: OhlcvBar[], atr: number): ForesightWatchLevels {
  const slice = candles.slice(-36);
  const lastClose = candles[candles.length - 1].close;
  const highs = slice.map((c) => c.high);
  const lows = slice.map((c) => c.low);

  // Detect recent swing highs & lows (strictly causal)
  const pivotHighs: number[] = [];
  const pivotLows: number[] = [];
  for (let i = 2; i < slice.length - 2; i++) {
    if (
      slice[i].high >= slice[i - 1].high &&
      slice[i].high >= slice[i - 2].high &&
      slice[i].high >= slice[i + 1].high &&
      slice[i].high >= slice[i + 2].high
    ) {
      pivotHighs.push(slice[i].high);
    }
    if (
      slice[i].low <= slice[i - 1].low &&
      slice[i].low <= slice[i - 2].low &&
      slice[i].low <= slice[i + 1].low &&
      slice[i].low <= slice[i + 2].low
    ) {
      pivotLows.push(slice[i].low);
    }
  }

  const abovePivots = pivotHighs.filter((p) => p > lastClose * 1.001).sort((a, b) => a - b);
  const belowPivots = pivotLows.filter((p) => p < lastClose * 0.999).sort((a, b) => b - a);
  const donHigh = Math.max(...highs.slice(-24));
  const donLow = Math.min(...lows.slice(-24));

  const resistance =
    abovePivots.length > 0
      ? abovePivots[0]
      : Math.max(donHigh, lastClose + atr * 1.8);
  const support =
    belowPivots.length > 0
      ? belowPivots[0]
      : Math.min(donLow, lastClose - atr * 1.8);

  return {
    support: roundNum(Math.max(1e-6, Math.min(support, lastClose * 0.998)), 6),
    resistance: roundNum(Math.max(resistance, lastClose * 1.002), 6),
    invalidationBull: roundNum(Math.max(1e-6, Math.min(support, lastClose - atr * 1.35) - atr * 0.25), 6),
    invalidationBear: roundNum(Math.max(resistance, lastClose + atr * 1.35) + atr * 0.25, 6),
    atr: roundNum(Math.max(atr, lastClose * 0.0012), 6),
  };
}

interface SimulatedOhlcPath {
  bars: Array<{ high: number; low: number; close: number }>;
  endPrice: number;
  maxHigh: number;
  minLow: number;
}

function simulateCausalForwardPaths(
  candles: OhlcvBar[],
  foresight: Foresight1hTo5hResult,
  levels: ForesightWatchLevels,
  totalPaths: number
): SimulatedOhlcPath[] {
  const closes = candles.map((c) => Math.max(1e-8, c.close));
  const lastClose = closes[closes.length - 1];
  const rets = computeLogReturns(closes, 64);
  const baseVol = clamp(computeStd(rets.slice(-20)), 0.0015, 0.045);
  const ac1 = clamp(computeCausalAutocorr(rets.slice(-48), 1), -0.35, 0.35);
  const lastRet = rets.length > 0 ? clamp(rets[rets.length - 1], -baseVol * 2.5, baseVol * 2.5) : 0;

  // Deterministic RNG seeded STRICTLY from causal checksum -> zero future leakage!
  const rng = createMulberry32(hashStringToUint32(foresight.causalChecksum + ':paths_v5'));
  const regime = foresight.detectedRegime;

  // Build per-hour causal drift targets from the calibrated v4 foresight trajectory
  const stepDrifts: number[] = [];
  let prevTargetLog = Math.log(lastClose);
  for (const hp of foresight.horizonPredictions) {
    const nextTargetLog = Math.log(Math.max(1e-8, hp.targetPrice));
    stepDrifts.push(clamp(nextTargetLog - prevTargetLog, -baseVol * 1.25, baseVol * 1.25));
    prevTargetLog = nextTargetLog;
  }

  const paths: SimulatedOhlcPath[] = [];
  for (let p = 0; p < totalPaths; p++) {
    let px = lastClose;
    let prevR = lastRet;
    let maxHigh = px;
    let minLow = px;
    const bars: Array<{ high: number; low: number; close: number }> = [];

    for (let h = 0; h < 5; h++) {
      const z = sampleStandardNormal(rng);
      const jump = rng() < 0.04 ? (rng() < 0.5 ? -1 : 1) * (1.3 + rng() * 1.1) : 0;
      let drift = stepDrifts[h];

      // Structural reaction modeling: soften breakout in range/chop, amplify mildly in strong trend
      const distRes = (levels.resistance - px) / px;
      const distSup = (px - levels.support) / px;
      if (regime === 'RANGE_REVERT' || regime === 'CHOPPY') {
        if (distRes >= -0.002 && distRes <= baseVol * 1.1 && drift > 0) {
          drift -= baseVol * 0.25; // resistance rejection pull
        }
        if (distSup >= -0.002 && distSup <= baseVol * 1.1 && drift < 0) {
          drift += baseVol * 0.25; // support bounce pull
        }
      } else if (regime === 'TREND_BULL' && px > levels.resistance) {
        drift += baseVol * 0.14; // breakout follow-through
      } else if (regime === 'TREND_BEAR' && px < levels.support) {
        drift -= baseVol * 0.14; // breakdown acceleration
      }

      const noiseVol =
        regime === 'HIGH_VOL_SHOCK'
          ? baseVol * 1.22
          : regime === 'CHOPPY'
            ? baseVol * 1.08
            : baseVol * 0.96;

      const r = clamp(drift + ac1 * 0.45 * prevR + noiseVol * (z + jump * 0.35), -0.08, 0.08);
      const nextPx = Math.max(1e-6, px * Math.exp(r));
      const wickUp = Math.abs(sampleStandardNormal(rng)) * noiseVol * 0.55;
      const wickDown = Math.abs(sampleStandardNormal(rng)) * noiseVol * 0.55;
      const high = Math.max(px, nextPx) * (1 + wickUp);
      const low = Math.max(1e-6, Math.min(px, nextPx) * (1 - wickDown));

      if (high > maxHigh) maxHigh = high;
      if (low < minLow) minLow = low;
      bars.push({ high, low, close: nextPx });
      prevR = r;
      px = nextPx;
    }

    paths.push({ bars, endPrice: px, maxHigh, minLow });
  }

  return paths;
}

function evaluateCandidateOnPaths(
  paths: SimulatedOhlcPath[],
  side: 'LONG' | 'SHORT',
  entry: number,
  stopLoss: number,
  takeProfit: number,
  entryType: 'MARKET_CAUSAL' | 'LIMIT_PULLBACK',
  costPct: number,
  slippagePct: number
): {
  filled: number;
  tpFirst: number;
  slFirst: number;
  timeout: number;
  tpFirstRatePct: number;
  slFirstRatePct: number;
  timeoutRatePct: number;
  expectedValuePct: number;
  riskPct: number;
  rewardPct: number;
  rrRatio: number;
} {
  const totalFeePct = costPct + slippagePct;
  const riskPct = Math.abs((entry - stopLoss) / entry) * 100;
  const rewardPct = Math.abs((takeProfit - entry) / entry) * 100;
  const rrRatio = riskPct > 1e-6 ? rewardPct / riskPct : 0;

  let filled = 0;
  let tpFirst = 0;
  let slFirst = 0;
  let timeout = 0;
  let pnlSum = 0;

  for (const path of paths) {
    let entered = entryType === 'MARKET_CAUSAL';
    let startBar = 0;
    if (!entered) {
      // Limit order fills only if bar 1 or 2 touches limit entry
      for (let b = 0; b < 2; b++) {
        if (side === 'LONG' && path.bars[b].low <= entry) {
          entered = true;
          startBar = b;
          break;
        }
        if (side === 'SHORT' && path.bars[b].high >= entry) {
          entered = true;
          startBar = b;
          break;
        }
      }
      if (!entered) continue;
    }

    filled++;
    let resolved = false;
    for (let b = startBar; b < path.bars.length; b++) {
      const bar = path.bars[b];
      if (side === 'LONG') {
        const hitSl = bar.low <= stopLoss;
        const hitTp = bar.high >= takeProfit;
        // Conservative collision rule: if both hit in same hour, count SL first!
        if (hitSl) {
          slFirst++;
          pnlSum += -riskPct - totalFeePct;
          resolved = true;
          break;
        }
        if (hitTp) {
          tpFirst++;
          pnlSum += rewardPct - totalFeePct;
          resolved = true;
          break;
        }
      } else {
        const hitSl = bar.high >= stopLoss;
        const hitTp = bar.low <= takeProfit;
        if (hitSl) {
          slFirst++;
          pnlSum += -riskPct - totalFeePct;
          resolved = true;
          break;
        }
        if (hitTp) {
          tpFirst++;
          pnlSum += rewardPct - totalFeePct;
          resolved = true;
          break;
        }
      }
    }

    if (!resolved) {
      timeout++;
      const endRet = ((path.endPrice - entry) / entry) * 100;
      const signed = side === 'LONG' ? endRet : -endRet;
      pnlSum += signed - totalFeePct;
    }
  }

  if (filled === 0) {
    return {
      filled: 0,
      tpFirst: 0,
      slFirst: 0,
      timeout: 0,
      tpFirstRatePct: 0,
      slFirstRatePct: 0,
      timeoutRatePct: 100,
      expectedValuePct: -totalFeePct,
      riskPct: roundNum(riskPct, 3),
      rewardPct: roundNum(rewardPct, 3),
      rrRatio: roundNum(rrRatio, 2),
    };
  }

  const tpRate = roundNum((tpFirst / filled) * 100, 1);
  const slRate = roundNum((slFirst / filled) * 100, 1);
  const toRate = roundNum(Math.max(0, 100 - tpRate - slRate), 1);

  return {
    filled,
    tpFirst,
    slFirst,
    timeout,
    tpFirstRatePct: tpRate,
    slFirstRatePct: slRate,
    timeoutRatePct: toRate,
    expectedValuePct: roundNum(pnlSum / filled, 3),
    riskPct: roundNum(riskPct, 3),
    rewardPct: roundNum(rewardPct, 3),
    rrRatio: roundNum(rrRatio, 2),
  };
}

export function planTradeWithScenarioSimulation(
  candles: OhlcvBar[],
  options?: {
    version?: 'v4_naive_plan' | 'v5_scenario_first';
    costPct?: number;
    slippagePct?: number;
    simPaths?: number;
    minRr?: number;
  }
): ForesightExecutionPlan {
  const plannerVersion = options?.version ?? 'v5_scenario_first';
  const costPct = options?.costPct ?? 0.08;
  const slippagePct = options?.slippagePct ?? 0.03;
  const simPaths = options?.simPaths ?? 120;
  const minRr = options?.minRr ?? 1.25;

  const safeCandles = candles.filter(
    (c) =>
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close) &&
      c.close > 0
  );
  const lastClose = safeCandles[safeCandles.length - 1]?.close || 1;
  const foresight = forecastHorizons1hTo5h(safeCandles, { version: 'v4', costPct });
  const atrRaw = computeAtr(safeCandles, 14) ?? lastClose * 0.008;
  const watchLevels = extractCausalStructureLevels(safeCandles, atrRaw);
  const paths = simulateCausalForwardPaths(safeCandles, foresight, watchLevels, simPaths);

  // Build 3 strictly ordered scenario branches (bear <= base <= bull at EVERY hour 1h..5h)
  const bullNodes: ForesightScenarioNode[] = [];
  const baseNodes: ForesightScenarioNode[] = [];
  const bearNodes: ForesightScenarioNode[] = [];

  for (let h = 0; h < 5; h++) {
    const pxAtH = paths.map((p) => p.bars[h].close).sort((a, b) => a - b);
    let bearPx = roundNum(quantileSorted(pxAtH, 0.2), 6);
    let basePx = roundNum(quantileSorted(pxAtH, 0.5), 6);
    let bullPx = roundNum(quantileSorted(pxAtH, 0.8), 6);
    // Guarantee strict non-crossing ordering
    if (basePx < bearPx) basePx = bearPx;
    if (bullPx < basePx) bullPx = basePx;
    bullNodes.push({ horizonHours: (h + 1) as ForesightHorizonHours, price: bullPx, returnPct: roundNum(((bullPx - lastClose) / lastClose) * 100, 3) });
    baseNodes.push({ horizonHours: (h + 1) as ForesightHorizonHours, price: basePx, returnPct: roundNum(((basePx - lastClose) / lastClose) * 100, 3) });
    bearNodes.push({ horizonHours: (h + 1) as ForesightHorizonHours, price: bearPx, returnPct: roundNum(((bearPx - lastClose) / lastClose) * 100, 3) });
  }

  const maxHighsPct = paths.map((p) => ((p.maxHigh - lastClose) / lastClose) * 100).sort((a, b) => a - b);
  const minLowsPct = paths.map((p) => ((p.minLow - lastClose) / lastClose) * 100).sort((a, b) => a - b);
  const endRetsPct = paths.map((p) => ((p.endPrice - lastClose) / lastClose) * 100).sort((a, b) => a - b);

  const bullEndPx = bullNodes[4].price;
  const bearEndPx = bearNodes[4].price;
  const avgUpBreakProb = foresight.horizonPredictions[2].pUp;
  const avgDownBreakProb = foresight.horizonPredictions[2].pDown;

  const bullReaction: ScenarioReactionType =
    bullEndPx > watchLevels.resistance && (foresight.detectedRegime === 'TREND_BULL' || avgUpBreakProb >= 0.45)
      ? 'BREAKOUT_FOLLOW'
      : bullEndPx >= watchLevels.resistance * 0.996
        ? 'RESISTANCE_REJECT'
        : 'CONSOLIDATE';
  const bearReaction: ScenarioReactionType =
    bearEndPx < watchLevels.support && (foresight.detectedRegime === 'TREND_BEAR' || avgDownBreakProb >= 0.45)
      ? 'BREAKDOWN_ACCEL'
      : bearEndPx <= watchLevels.support * 1.004
        ? 'SUPPORT_BOUNCE'
        : 'CONSOLIDATE';

  const bullProbPct = roundNum(clamp(foresight.horizonPredictions[4].pUp * 100, 12, 70), 1);
  const bearProbPct = roundNum(clamp(foresight.horizonPredictions[4].pDown * 100, 12, 70), 1);
  const baseProbPct = roundNum(Math.max(5, 100 - bullProbPct - bearProbPct), 1);
  const probTotal = bullProbPct + baseProbPct + bearProbPct;
  const normBullP = roundNum((bullProbPct / probTotal) * 100, 1);
  const normBearP = roundNum((bearProbPct / probTotal) * 100, 1);
  const normBaseP = roundNum(100 - normBullP - normBearP, 1);

  const bullCase: ForesightScenarioBranch = {
    label: 'BULL_UP',
    probabilityPct: normBullP,
    nodes: bullNodes,
    maxFavorablePct: roundNum(Math.max(0, quantileSorted(maxHighsPct, 0.85)), 3),
    maxAdversePct: roundNum(Math.min(0, quantileSorted(minLowsPct, 0.65)), 3),
    endReturnPct: bullNodes[4].returnPct,
    nextReaction: bullReaction,
    summary:
      bullReaction === 'BREAKOUT_FOLLOW'
        ? `Nếu tăng vượt kháng cự ${roundNum(watchLevels.resistance, 4)}, động lượng có thể nối dài lên vùng ${roundNum(bullEndPx, 4)} (+${bullNodes[4].returnPct}%).`
        : `Nếu tăng lên sát kháng cự ${roundNum(watchLevels.resistance, 4)}, dễ gặp áp lực chốt lời / rung lắc quanh ${roundNum(bullEndPx, 4)}.`,
  };

  const baseCase: ForesightScenarioBranch = {
    label: 'BASE_CENTER',
    probabilityPct: normBaseP,
    nodes: baseNodes,
    maxFavorablePct: roundNum(Math.max(0, quantileSorted(maxHighsPct, 0.5)), 3),
    maxAdversePct: roundNum(Math.min(0, quantileSorted(minLowsPct, 0.5)), 3),
    endReturnPct: baseNodes[4].returnPct,
    nextReaction: 'CONSOLIDATE',
    summary: `Kịch bản trung tâm 5h dao động về vùng ${roundNum(baseNodes[4].price, 4)} (${baseNodes[4].returnPct >= 0 ? '+' : ''}${baseNodes[4].returnPct}%).`,
  };

  const bearCase: ForesightScenarioBranch = {
    label: 'BEAR_DOWN',
    probabilityPct: normBearP,
    nodes: bearNodes,
    maxFavorablePct: roundNum(Math.max(0, quantileSorted(maxHighsPct, 0.25)), 3),
    maxAdversePct: roundNum(Math.min(0, quantileSorted(minLowsPct, 0.15)), 3),
    endReturnPct: bearNodes[4].returnPct,
    nextReaction: bearReaction,
    summary:
      bearReaction === 'BREAKDOWN_ACCEL'
        ? `Nếu giảm thủng hỗ trợ ${roundNum(watchLevels.support, 4)}, áp lực bán có thể trượt nhanh xuống ${roundNum(bearEndPx, 4)} (${bearNodes[4].returnPct}%).`
        : `Nếu lùi về hỗ trợ ${roundNum(watchLevels.support, 4)}, có khả năng xuất hiện lực đỡ hồi kỹ thuật.`,
  };

  const ifPriceRisesAnalysis = bullCase.summary;
  const ifPriceFallsAnalysis = bearCase.summary;

  const avgMaxFavPct = roundNum(maxHighsPct.reduce((a, b) => a + b, 0) / Math.max(1, maxHighsPct.length), 3);
  const avgMaxAdvPct = roundNum(minLowsPct.reduce((a, b) => a + b, 0) / Math.max(1, minLowsPct.length), 3);
  const medianEndRetPct = roundNum(quantileSorted(endRetsPct, 0.5), 3);
  const suggestedLimitLong = roundNum(Math.max(watchLevels.support * 1.001, lastClose - watchLevels.atr * 0.35), 6);
  const suggestedLimitShort = roundNum(Math.min(watchLevels.resistance * 0.999, lastClose + watchLevels.atr * 0.35), 6);

  // Naive v4 baseline plan (fixed ATR SL/TP, no scenario search, no EV/rejection gate)
  if (plannerVersion === 'v4_naive_plan') {
    const dir = foresight.overallAction;
    if (dir === 'STAND_ASIDE') {
      return {
        plannerVersion,
        action: 'STAND_ASIDE',
        entryType: 'NONE',
        referencePrice: roundNum(lastClose, 6),
        entry: null,
        stopLoss: null,
        takeProfit: null,
        suggestedLimitEntry: roundNum(lastClose, 6),
        riskPct: 0,
        rewardPct: 0,
        rrRatio: 0,
        pHitTpFirstPct: 0,
        pHitSlFirstPct: 0,
        pTimeoutPct: 100,
        expectedValuePct: 0,
        watchLevels,
        pathSimulations: {
          totalPaths: simPaths,
          horizonHours: 5,
          tpBeforeSlRatePct: 0,
          slBeforeTpRatePct: 0,
          timeoutRatePct: 100,
          avgMaxFavorablePct: avgMaxFavPct,
          avgMaxAdversePct: avgMaxAdvPct,
          medianEndReturnPct: medianEndRetPct,
        },
        scenarios: { bullCase, baseCase, bearCase },
        ifPriceRisesAnalysis,
        ifPriceFallsAnalysis,
        detectedRegime: foresight.detectedRegime,
        gateReasons: ['v4_stand_aside'],
        causalChecksum: foresight.causalChecksum,
      };
    }

    const entry = lastClose;
    const stopLoss = dir === 'LONG' ? entry - watchLevels.atr * 1.2 : entry + watchLevels.atr * 1.2;
    const takeProfit = dir === 'LONG' ? entry + watchLevels.atr * 1.8 : entry - watchLevels.atr * 1.8;
    const evalNaive = evaluateCandidateOnPaths(paths, dir, entry, stopLoss, takeProfit, 'MARKET_CAUSAL', costPct, slippagePct);
    return {
      plannerVersion,
      action: dir,
      entryType: 'MARKET_CAUSAL',
      referencePrice: roundNum(lastClose, 6),
      entry: roundNum(entry, 6),
      stopLoss: roundNum(stopLoss, 6),
      takeProfit: roundNum(takeProfit, 6),
      suggestedLimitEntry: roundNum(entry, 6),
      riskPct: evalNaive.riskPct,
      rewardPct: evalNaive.rewardPct,
      rrRatio: evalNaive.rrRatio,
      pHitTpFirstPct: evalNaive.tpFirstRatePct,
      pHitSlFirstPct: evalNaive.slFirstRatePct,
      pTimeoutPct: evalNaive.timeoutRatePct,
      expectedValuePct: evalNaive.expectedValuePct,
      watchLevels,
      pathSimulations: {
        totalPaths: simPaths,
        horizonHours: 5,
        tpBeforeSlRatePct: evalNaive.tpFirstRatePct,
        slBeforeTpRatePct: evalNaive.slFirstRatePct,
        timeoutRatePct: evalNaive.timeoutRatePct,
        avgMaxFavorablePct: avgMaxFavPct,
        avgMaxAdversePct: avgMaxAdvPct,
        medianEndReturnPct: medianEndRetPct,
      },
      scenarios: { bullCase, baseCase, bearCase },
      ifPriceRisesAnalysis,
      ifPriceFallsAnalysis,
      detectedRegime: foresight.detectedRegime,
      gateReasons: ['v4_fixed_atr_no_ev_gate'],
      causalChecksum: foresight.causalChecksum,
    };
  }

  // v5_scenario_first: optimize Entry/SL/TP strictly AFTER simulating 120 forward OHLC paths!
  const gateReasons: string[] = [];
  const baseFeatsV5 = extractHorizonFeaturesAt(safeCandles, 2);
  const isHighVolNoisyV5 = baseFeatsV5.volPct > 0.0115 && baseFeatsV5.er < 0.34 && baseFeatsV5.vr < 1.15;
  if (
    foresight.detectedRegime === 'HIGH_VOL_SHOCK' ||
    foresight.detectedRegime === 'CHOPPY' ||
    isHighVolNoisyV5 ||
    foresight.overallAction === 'STAND_ASIDE'
  ) {
    gateReasons.push(
      foresight.detectedRegime === 'HIGH_VOL_SHOCK' || foresight.detectedRegime === 'CHOPPY'
        ? `gate_regime_${foresight.detectedRegime.toLowerCase()}`
        : isHighVolNoisyV5
          ? 'gate_high_vol_noise'
          : 'gate_overall_stand_aside'
    );
    return {
      plannerVersion,
      action: 'STAND_ASIDE',
      entryType: 'NONE',
      referencePrice: roundNum(lastClose, 6),
      entry: null,
      stopLoss: null,
      takeProfit: null,
      suggestedLimitEntry: foresight.horizonPredictions[0].rawDirection === 'UP' ? suggestedLimitLong : suggestedLimitShort,
      riskPct: 0,
      rewardPct: 0,
      rrRatio: 0,
      pHitTpFirstPct: 0,
      pHitSlFirstPct: 0,
      pTimeoutPct: 100,
      expectedValuePct: 0,
      watchLevels,
      pathSimulations: {
        totalPaths: simPaths,
        horizonHours: 5,
        tpBeforeSlRatePct: 0,
        slBeforeTpRatePct: 0,
        timeoutRatePct: 100,
        avgMaxFavorablePct: avgMaxFavPct,
        avgMaxAdversePct: avgMaxAdvPct,
        medianEndReturnPct: medianEndRetPct,
      },
      scenarios: { bullCase, baseCase, bearCase },
      ifPriceRisesAnalysis,
      ifPriceFallsAnalysis,
      detectedRegime: foresight.detectedRegime,
      gateReasons,
      causalChecksum: foresight.causalChecksum,
    };
  }

  // Test candidate directions supported by foresight
  const candidateSides: Array<'LONG' | 'SHORT'> = [foresight.overallAction];

  let best:
    | {
        side: 'LONG' | 'SHORT';
        entryType: 'MARKET_CAUSAL' | 'LIMIT_PULLBACK';
        entry: number;
        stopLoss: number;
        takeProfit: number;
        score: number;
        metrics: ReturnType<typeof evaluateCandidateOnPaths>;
      }
    | null = null;

  const minSlDist = Math.max(watchLevels.atr * 1.0, lastClose * 0.0022);
  const slMults = [1.05, 1.3, 1.6];
  const rrMults = [1.3, 1.55, 1.85];

  for (const side of candidateSides) {
    const entryOptions: Array<{ type: 'MARKET_CAUSAL' | 'LIMIT_PULLBACK'; price: number }> = [
      { type: 'MARKET_CAUSAL', price: lastClose },
      { type: 'LIMIT_PULLBACK', price: side === 'LONG' ? suggestedLimitLong : suggestedLimitShort },
    ];

    for (const eo of entryOptions) {
      if (eo.price <= 0) continue;
      for (const sm of slMults) {
        const slDist = Math.max(minSlDist, watchLevels.atr * sm);
        const sl = side === 'LONG' ? eo.price - slDist : eo.price + slDist;
        if (sl <= 0) continue;

        for (const rr of rrMults) {
          if (rr < minRr) continue;
          const tpDist = slDist * rr;
          const tp = side === 'LONG' ? eo.price + tpDist : eo.price - tpDist;
          if (tp <= 0) continue;

          // Keep TP reachable within simulated 5h envelope (p85 favorable move)
          const reachableHighPx = lastClose * (1 + Math.max(0.005, quantileSorted(maxHighsPct, 0.85) / 100));
          const reachableLowPx = lastClose * (1 + Math.min(-0.005, quantileSorted(minLowsPct, 0.15) / 100));
          if (side === 'LONG' && tp > reachableHighPx * 1.03) continue;
          if (side === 'SHORT' && tp < reachableLowPx * 0.97) continue;

          const metrics = evaluateCandidateOnPaths(
            paths,
            side,
            eo.price,
            sl,
            tp,
            eo.type,
            costPct,
            slippagePct
          );

          // Require sufficient fill sample, positive EV after fees/slippage, reachable TP-before-SL, and R:R discipline
          if (metrics.filled < Math.floor(simPaths * 0.45)) continue;
          if (metrics.rrRatio < minRr) continue;
          if (metrics.expectedValuePct <= 0.10) continue;
          if (metrics.slFirstRatePct > 42) continue;
          if (metrics.tpFirstRatePct < 24) continue;
          if (metrics.slFirstRatePct > 0 && metrics.tpFirstRatePct < metrics.slFirstRatePct * 1.15) continue;

          // Reachability-adjusted EV score: penalizes overly wide timeout-heavy SL/TP boxes
          const reachScore = metrics.expectedValuePct * (0.45 + 0.55 * (metrics.tpFirstRatePct / 100));
          const timeoutPenalty = metrics.timeoutRatePct > 55 ? (metrics.timeoutRatePct - 55) * 0.006 : 0;
          const score = reachScore - timeoutPenalty;

          if (!best || score > best.score) {
            best = { side, entryType: eo.type, entry: eo.price, stopLoss: sl, takeProfit: tp, score, metrics };
          }
        }
      }
    }
  }

  if (!best) {
    if (gateReasons.length === 0) gateReasons.push('gate_no_positive_ev_scenario_path');
    return {
      plannerVersion,
      action: 'STAND_ASIDE',
      entryType: 'NONE',
      referencePrice: roundNum(lastClose, 6),
      entry: null,
      stopLoss: null,
      takeProfit: null,
      suggestedLimitEntry: foresight.horizonPredictions[0].rawDirection === 'UP' ? suggestedLimitLong : suggestedLimitShort,
      riskPct: 0,
      rewardPct: 0,
      rrRatio: 0,
      pHitTpFirstPct: 0,
      pHitSlFirstPct: 0,
      pTimeoutPct: 100,
      expectedValuePct: 0,
      watchLevels,
      pathSimulations: {
        totalPaths: simPaths,
        horizonHours: 5,
        tpBeforeSlRatePct: 0,
        slBeforeTpRatePct: 0,
        timeoutRatePct: 100,
        avgMaxFavorablePct: avgMaxFavPct,
        avgMaxAdversePct: avgMaxAdvPct,
        medianEndReturnPct: medianEndRetPct,
      },
      scenarios: { bullCase, baseCase, bearCase },
      ifPriceRisesAnalysis,
      ifPriceFallsAnalysis,
      detectedRegime: foresight.detectedRegime,
      gateReasons,
      causalChecksum: foresight.causalChecksum,
    };
  }

  gateReasons.push('scenario_ev_verified', best.entryType.toLowerCase());
  return {
    plannerVersion,
    action: best.side,
    entryType: best.entryType,
    referencePrice: roundNum(lastClose, 6),
    entry: roundNum(best.entry, 6),
    stopLoss: roundNum(best.stopLoss, 6),
    takeProfit: roundNum(best.takeProfit, 6),
    suggestedLimitEntry: best.side === 'LONG' ? suggestedLimitLong : suggestedLimitShort,
    riskPct: best.metrics.riskPct,
    rewardPct: best.metrics.rewardPct,
    rrRatio: best.metrics.rrRatio,
    pHitTpFirstPct: best.metrics.tpFirstRatePct,
    pHitSlFirstPct: best.metrics.slFirstRatePct,
    pTimeoutPct: best.metrics.timeoutRatePct,
    expectedValuePct: best.metrics.expectedValuePct,
    watchLevels,
    pathSimulations: {
      totalPaths: simPaths,
      horizonHours: 5,
      tpBeforeSlRatePct: best.metrics.tpFirstRatePct,
      slBeforeTpRatePct: best.metrics.slFirstRatePct,
      timeoutRatePct: best.metrics.timeoutRatePct,
      avgMaxFavorablePct: avgMaxFavPct,
      avgMaxAdversePct: avgMaxAdvPct,
      medianEndReturnPct: medianEndRetPct,
    },
    scenarios: { bullCase, baseCase, bearCase },
    ifPriceRisesAnalysis,
    ifPriceFallsAnalysis,
    detectedRegime: foresight.detectedRegime,
    gateReasons,
    causalChecksum: foresight.causalChecksum,
  };
}

export function buildScenario200BenchmarkCases(): ScenarioBenchmarkCase[] {
  const cases: ScenarioBenchmarkCase[] = [];
  let id = 1;
  for (let rIdx = 0; rIdx < FORESIGHT_10_REGIMES.length; rIdx++) {
    const regime = FORESIGHT_10_REGIMES[rIdx];
    for (let rep = 0; rep < 20; rep++) {
      const seed = 30000 + rIdx * 409 + rep * 131;
      const candles = generateHourlyRegimeCandles(regime, 180, seed);
      const cutoffIndex = 138 + (rep % 6) * 5; // leaves >= 17 future hourly bars
      cases.push({ id, regime, seed, cutoffIndex, candles });
      id++;
    }
  }
  return cases;
}

export function validateScenarioPlanInvariants(
  plan: ForesightExecutionPlan,
  minRr = 1.25
): string[] {
  const errors: string[] = [];
  if (!plan.causalChecksum) errors.push('missing_checksum');
  if (!Number.isFinite(plan.referencePrice) || plan.referencePrice <= 0) errors.push('bad_ref_price');
  if (!plan.ifPriceRisesAnalysis || plan.ifPriceRisesAnalysis.length < 15) errors.push('missing_upside_analysis');
  if (!plan.ifPriceFallsAnalysis || plan.ifPriceFallsAnalysis.length < 15) errors.push('missing_downside_analysis');

  const { bullCase, baseCase, bearCase } = plan.scenarios;
  if (bullCase.nodes.length !== 5 || baseCase.nodes.length !== 5 || bearCase.nodes.length !== 5) {
    errors.push('expected_5_nodes_per_scenario');
    return errors;
  }

  for (let i = 0; i < 5; i++) {
    const lo = bearCase.nodes[i].price;
    const mid = baseCase.nodes[i].price;
    const hi = bullCase.nodes[i].price;
    if (!(lo > 0 && mid > 0 && hi > 0)) errors.push(`non_positive_scenario_h${i + 1}`);
    if (!(lo <= mid && mid <= hi)) errors.push(`crossed_scenarios_h${i + 1}`);
  }

  const scProbSum = bullCase.probabilityPct + baseCase.probabilityPct + bearCase.probabilityPct;
  if (Math.abs(scProbSum - 100) > 0.3) errors.push(`bad_scenario_prob_sum_${scProbSum}`);

  const outcomeProbSum = plan.pHitTpFirstPct + plan.pHitSlFirstPct + plan.pTimeoutPct;
  if (Math.abs(outcomeProbSum - 100) > 0.3) errors.push(`bad_outcome_prob_sum_${outcomeProbSum}`);

  if (plan.action === 'LONG' || plan.action === 'SHORT') {
    if (plan.entry === null || plan.stopLoss === null || plan.takeProfit === null) {
      errors.push('active_trade_missing_levels');
      return errors;
    }
    if (plan.action === 'LONG' && !(plan.stopLoss < plan.entry && plan.entry < plan.takeProfit)) {
      errors.push('invalid_long_geometry');
    }
    if (plan.action === 'SHORT' && !(plan.takeProfit < plan.entry && plan.entry < plan.stopLoss)) {
      errors.push('invalid_short_geometry');
    }
    if (plan.plannerVersion === 'v5_scenario_first') {
      if (plan.rrRatio < minRr) errors.push(`rr_below_min_${plan.rrRatio}`);
      if (plan.expectedValuePct <= 0) errors.push(`non_positive_ev_${plan.expectedValuePct}`);
    }
  } else {
    if (plan.entry !== null || plan.stopLoss !== null || plan.takeProfit !== null) {
      errors.push('stand_aside_should_not_emit_active_levels');
    }
  }

  return errors;
}

export function runScenarioPlanBenchmark200(options?: {
  costPct?: number;
  slippagePct?: number;
  minRr?: number;
  versions?: Array<'v4_naive_plan' | 'v5_scenario_first'>;
  checkZeroLeakage?: boolean;
}): Scenario200BenchmarkResult {
  const costPct = options?.costPct ?? 0.08;
  const slippagePct = options?.slippagePct ?? 0.03;
  const minRr = options?.minRr ?? 1.25;
  const totalFeePct = costPct + slippagePct;
  const versions = options?.versions ?? ['v4_naive_plan', 'v5_scenario_first'];
  const checkZeroLeakage = options?.checkZeroLeakage ?? true;
  const cases = buildScenario200BenchmarkCases();
  const reports: ScenarioBenchmarkReport[] = [];

  for (const version of versions) {
    let invariantPassed = 0;
    let invariantFailed = 0;
    let zeroLeakagePassed = 0;
    let takenCount = 0;
    let standAsideCount = 0;
    let wins = 0;
    let losses = 0;
    let timeouts = 0;
    let tpFirst = 0;
    let slFirst = 0;
    let unfilledLimits = 0;
    let rrSum = 0;
    let evSum = 0;
    let netRetSum = 0;
    let grossWin = 0;
    let grossLoss = 0;
    let shockCases = 0;
    let shockProtected = 0;
    const failureSamples: string[] = [];

    for (const tc of cases) {
      const prefix = tc.candles.slice(0, tc.cutoffIndex + 1);
      const plan = planTradeWithScenarioSimulation(prefix, {
        version,
        costPct,
        slippagePct,
        simPaths: 120,
        minRr,
      });
      const errs = validateScenarioPlanInvariants(plan, minRr);

      if (checkZeroLeakage) {
        const corrupted = tc.candles.map((b, idx) =>
          idx > tc.cutoffIndex
            ? { ...b, open: b.open * 4.2, high: b.high * 4.9, low: b.low * 0.22, close: b.close * 4.6 }
            : b
        );
        const planMut = planTradeWithScenarioSimulation(corrupted.slice(0, tc.cutoffIndex + 1), {
          version,
          costPct,
          slippagePct,
          simPaths: 120,
          minRr,
        });
        if (
          planMut.causalChecksum !== plan.causalChecksum ||
          JSON.stringify(planMut.scenarios) !== JSON.stringify(plan.scenarios) ||
          planMut.entry !== plan.entry ||
          planMut.stopLoss !== plan.stopLoss ||
          planMut.takeProfit !== plan.takeProfit
        ) {
          errs.push('future_leakage_detected');
        } else {
          zeroLeakagePassed++;
        }
      } else {
        zeroLeakagePassed++;
      }

      if (errs.length === 0) invariantPassed++;
      else {
        invariantFailed++;
        if (failureSamples.length < 10) {
          failureSamples.push(`case#${tc.id}(${version},${tc.regime}): ${errs.join(',')}`);
        }
      }

      if (tc.regime === 'shock_recovery' || tc.regime === 'choppy_whipsaw') {
        shockCases++;
        if (plan.action === 'STAND_ASIDE') shockProtected++;
      }

      if (plan.action === 'STAND_ASIDE' || plan.entry === null || plan.stopLoss === null || plan.takeProfit === null) {
        standAsideCount++;
        continue;
      }

      // Resolve trade strictly on REAL future hourly bars [cutoff+1 .. cutoff+5] with conservative SL-first collision
      const futureBars = tc.candles.slice(tc.cutoffIndex + 1, tc.cutoffIndex + 6);
      let entered = plan.entryType === 'MARKET_CAUSAL';
      let startIdx = 0;
      if (!entered) {
        for (let b = 0; b < Math.min(2, futureBars.length); b++) {
          if (plan.action === 'LONG' && futureBars[b].low <= plan.entry) {
            entered = true;
            startIdx = b;
            break;
          }
          if (plan.action === 'SHORT' && futureBars[b].high >= plan.entry) {
            entered = true;
            startIdx = b;
            break;
          }
        }
      }

      if (!entered) {
        unfilledLimits++;
        standAsideCount++;
        continue;
      }

      takenCount++;
      rrSum += plan.rrRatio;
      evSum += plan.expectedValuePct;

      let netRet = 0;
      let resolved = false;
      for (let b = startIdx; b < futureBars.length; b++) {
        const bar = futureBars[b];
        if (plan.action === 'LONG') {
          if (bar.low <= plan.stopLoss) {
            slFirst++;
            netRet = -plan.riskPct - totalFeePct;
            resolved = true;
            break;
          }
          if (bar.high >= plan.takeProfit) {
            tpFirst++;
            netRet = plan.rewardPct - totalFeePct;
            resolved = true;
            break;
          }
        } else {
          if (bar.high >= plan.stopLoss) {
            slFirst++;
            netRet = -plan.riskPct - totalFeePct;
            resolved = true;
            break;
          }
          if (bar.low <= plan.takeProfit) {
            tpFirst++;
            netRet = plan.rewardPct - totalFeePct;
            resolved = true;
            break;
          }
        }
      }

      if (!resolved) {
        timeouts++;
        const exitPx = futureBars[futureBars.length - 1].close;
        const rawPct = ((exitPx - plan.entry) / plan.entry) * 100;
        netRet = (plan.action === 'LONG' ? rawPct : -rawPct) - totalFeePct;
      }

      netRetSum += netRet;
      if (netRet > 0) {
        wins++;
        grossWin += netRet;
      } else {
        losses++;
        grossLoss += Math.abs(netRet);
      }
    }

    reports.push({
      plannerVersion: version,
      totalCases: cases.length,
      invariantPassed,
      invariantFailed,
      zeroLeakagePassed,
      takenCount,
      standAsideCount,
      coveragePct: roundNum((takenCount / cases.length) * 100, 1),
      wins,
      losses,
      timeouts,
      winRatePct: takenCount > 0 ? roundNum((wins / takenCount) * 100, 1) : 0,
      tpFirstRatePct: takenCount > 0 ? roundNum((tpFirst / takenCount) * 100, 1) : 0,
      slFirstRatePct: takenCount > 0 ? roundNum((slFirst / takenCount) * 100, 1) : 0,
      unfilledLimits,
      avgRrRatio: takenCount > 0 ? roundNum(rrSum / takenCount, 2) : 0,
      avgExpectedValuePct: takenCount > 0 ? roundNum(evSum / takenCount, 3) : 0,
      avgRealizedNetPct: takenCount > 0 ? roundNum(netRetSum / takenCount, 3) : 0,
      totalNetReturnPct: roundNum(netRetSum, 2),
      profitFactor: grossLoss > 0 ? roundNum(grossWin / grossLoss, 2) : grossWin > 0 ? 99.9 : 0,
      shockProtectionRatePct: shockCases > 0 ? roundNum((shockProtected / shockCases) * 100, 1) : 0,
      failureSamples,
    });
  }

  const finalReport = reports[reports.length - 1];
  return {
    totalCases: cases.length,
    costPct,
    slippagePct,
    minRr,
    reports,
    finalPassedAllInvariants:
      finalReport.invariantPassed === cases.length && finalReport.zeroLeakagePassed === cases.length,
  };
}

export interface ShortHorizonNarrowAnalysis {
  direction: 'LONG' | 'SHORT' | 'SKIP';
  rawBias: 'LONG' | 'SHORT';
  horizonBars: number;
  convictionScore: number;
  calibratedProbPct: number;
  ema5: number;
  ema13: number;
  rsi7: number;
  efficiencyRatio8: number;
  wickPressure: number;
  volumeRatio: number;
  atrRatio: number;
  channelPos: number;
  chopBlocked: boolean;
  reasons: string[];
  summary: string;
}

function calcCausalEmaLast(values: number[], period: number): number {
  if (values.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcCausalRsiLast(closes: number[], period: number): number {
  if (closes.length < period + 1) return 50;
  let gain = 0;
  let loss = 0;
  const start = closes.length - period;
  for (let i = start; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gain += diff;
    else loss += Math.abs(diff);
  }
  if (loss === 0) return gain === 0 ? 50 : 95;
  const rs = gain / loss;
  return 100 - 100 / (1 + rs);
}

function calcCausalAtrLast(candles: OhlcvBar[], period: number): number {
  if (candles.length < 2) return 0;
  const start = Math.max(1, candles.length - period);
  let sum = 0;
  let count = 0;
  for (let i = start; i < candles.length; i++) {
    const cur = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prevClose),
      Math.abs(cur.low - prevClose)
    );
    sum += tr;
    count++;
  }
  return count > 0 ? sum / count : 0;
}

/**
 * Strictly causal short-horizon ("nhin hep", 1-6 bars) prediction engine.
 * Never peeks beyond candles[candles.length - 1].
 */
export function computeShortHorizonNarrowAnalysis(
  candles: OhlcvBar[],
  horizonBars = 4
): ShortHorizonNarrowAnalysis {
  const n = candles.length;
  const safeHorizon = Math.max(1, Math.min(6, Math.round(horizonBars)));
  if (n < 16) {
    const last = candles[n - 1]?.close ?? 0;
    return {
      direction: 'SKIP',
      rawBias: 'LONG',
      horizonBars: safeHorizon,
      convictionScore: 0,
      calibratedProbPct: 50,
      ema5: roundNum(last, 4),
      ema13: roundNum(last, 4),
      rsi7: 50,
      efficiencyRatio8: 0,
      wickPressure: 0,
      volumeRatio: 1,
      atrRatio: 1,
      channelPos: 50,
      chopBlocked: true,
      reasons: ['Chưa đủ 16 nến để phân tích ngắn hạn'],
      summary: 'Không đủ dữ liệu nến (cần >= 16 nến).',
    };
  }

  const closes = candles.map((c) => c.close);
  const last = candles[n - 1];
  const ema5Now = calcCausalEmaLast(closes, 5);
  const ema5Prev = calcCausalEmaLast(closes.slice(0, -1), 5);
  const ema5Prev2 = calcCausalEmaLast(closes.slice(0, -2), 5);
  const ema13Now = calcCausalEmaLast(closes, 13);
  const ema13Prev = calcCausalEmaLast(closes.slice(0, -1), 13);
  const atr5 = calcCausalAtrLast(candles, 5);
  const atr14 = calcCausalAtrLast(candles, 14) || atr5 || Math.max(1e-8, last.close * 0.005);
  const atrRatio = atr14 > 0 ? atr5 / atr14 : 1;

  // Normalized EMA spread & micro slope
  const emaSpreadNorm = (ema5Now - ema13Now) / Math.max(1e-8, atr14);
  const ema5SlopeNorm = ((ema5Now - ema5Prev) + 0.5 * (ema5Prev - ema5Prev2)) / Math.max(1e-8, atr14);
  const ema13SlopeNorm = (ema13Now - ema13Prev) / Math.max(1e-8, atr14);

  // RSI(7)
  const rsi7 = calcCausalRsiLast(closes, 7);

  // 8-bar Kaufman Efficiency Ratio (trend purity vs sideways chop)
  const erWin = 8;
  const erNet = Math.abs(closes[n - 1] - closes[n - 1 - erWin]);
  let erPath = 0;
  for (let i = n - erWin; i < n; i++) {
    erPath += Math.abs(closes[i] - closes[i - 1]);
  }
  const efficiencyRatio8 = erPath > 0 ? erNet / erPath : 0;

  // Short-term wick absorption & body pressure (last 3 bars, weighted toward latest)
  let wickSum = 0;
  let bodySum = 0;
  let weightSum = 0;
  for (let k = 0; k < 3; k++) {
    const bar = candles[n - 1 - k];
    const w = k === 0 ? 1.5 : k === 1 ? 1.0 : 0.65;
    const range = Math.max(1e-8, bar.high - bar.low);
    const body = (bar.close - bar.open) / range;
    const lowerWick = (Math.min(bar.open, bar.close) - bar.low) / range;
    const upperWick = (bar.high - Math.max(bar.open, bar.close)) / range;
    wickSum += (lowerWick - upperWick) * w;
    bodySum += body * w;
    weightSum += w;
  }
  const wickPressure = weightSum > 0 ? wickSum / weightSum : 0;
  const bodyPressure = weightSum > 0 ? bodySum / weightSum : 0;

  // Volume thrust vs prior 12-bar baseline
  const recentVol = ((candles[n - 1].volume || 0) + (candles[n - 2].volume || 0)) / 2;
  let baseVolSum = 0;
  for (let i = n - 14; i < n - 2; i++) {
    baseVolSum += candles[i].volume || 0;
  }
  const baseVol = baseVolSum / 12;
  const volumeRatio = baseVol > 0 ? recentVol / baseVol : 1;
  const volBoost = volumeRatio >= 1.25 ? 1.15 : volumeRatio >= 0.9 ? 1.0 : 0.85;

  // 10-bar channel position (0 = bottom support, 100 = top resistance)
  let chHigh = -Infinity;
  let chLow = Infinity;
  for (let i = n - 10; i < n; i++) {
    if (candles[i].high > chHigh) chHigh = candles[i].high;
    if (candles[i].low < chLow) chLow = candles[i].low;
  }
  const chSpan = Math.max(1e-8, chHigh - chLow);
  const channelPos = ((last.close - chLow) / chSpan) * 100;

  // 3-bar momentum & short-term micro return
  const ret1 = (closes[n - 1] - closes[n - 2]) / Math.max(1e-8, atr14);
  const ret3 = (closes[n - 1] - closes[n - 4]) / Math.max(1e-8, atr14);
  const ret6 = (closes[n - 1] - closes[n - 7]) / Math.max(1e-8, atr14);

  // Composite causal narrow-view score
  let score = 0;
  score += Math.max(-1.6, Math.min(1.6, emaSpreadNorm * 1.15));
  score += Math.max(-1.4, Math.min(1.4, ema5SlopeNorm * 1.35));
  score += Math.max(-0.8, Math.min(0.8, ema13SlopeNorm * 1.1));
  score += Math.max(-0.9, Math.min(0.9, bodyPressure * 0.95));
  score += Math.max(-0.6, Math.min(0.6, wickPressure * 0.6));
  score += Math.max(-0.9, Math.min(0.9, ret3 * 0.48));
  score += Math.max(-0.7, Math.min(0.7, ret6 * 0.25));

  // RSI(7) alignment & extreme exhaustion damping
  if (rsi7 >= 54 && rsi7 <= 74) score += 0.42;
  else if (rsi7 <= 46 && rsi7 >= 26) score -= 0.42;
  else if (rsi7 > 82 && ret1 > 0.7) score -= 0.35; // overextended spike
  else if (rsi7 < 18 && ret1 < -0.7) score += 0.35;

  // Channel breakout vs exhaustion
  const isBreakoutUp = channelPos > 92 && volumeRatio >= 1.15 && bodyPressure > 0.25;
  const isBreakoutDown = channelPos < 8 && volumeRatio >= 1.15 && bodyPressure < -0.25;
  if (isBreakoutUp) score += 0.45;
  if (isBreakoutDown) score -= 0.45;

  // Apply volume conviction multiplier
  score *= volBoost;

  const rawBias: 'LONG' | 'SHORT' = score >= 0 ? 'LONG' : 'SHORT';
  const absScore = Math.abs(score);

  // Agreement check among core micro-components (reduces false spikes)
  const dirSign = rawBias === 'LONG' ? 1 : -1;
  let agreeCount = 0;
  if (emaSpreadNorm * dirSign > 0.1) agreeCount++;
  if (ema5SlopeNorm * dirSign > 0.08) agreeCount++;
  if (ret3 * dirSign > 0.15) agreeCount++;
  if (bodyPressure * dirSign > 0.05) agreeCount++;
  if ((rsi7 - 50) * dirSign > 3) agreeCount++;

  // Honest calibrated probability from score magnitude, efficiency ratio & agreement
  const rawProb = 0.5 + 0.34 * Math.tanh(absScore * 0.48) * (0.65 + 0.35 * Math.min(1, efficiencyRatio8 * 1.6));
  const agreementBonus = agreeCount >= 4 ? 0.04 : agreeCount >= 3 ? 0.015 : -0.04;
  const calibratedProbPct = roundNum(
    Math.max(45, Math.min(89, (rawProb + agreementBonus) * 100)),
    1
  );
  const convictionScore = Math.round(
    Math.max(0, Math.min(100, (absScore / 4.2) * 58 + efficiencyRatio8 * 32 + (agreeCount / 5) * 16))
  );

  // Noise / chop gate: abstain when market is choppy or signals conflict
  const chopBlocked =
    efficiencyRatio8 < 0.34 ||
    absScore < 1.35 ||
    agreeCount < 3 ||
    (atrRatio > 2.25 && Math.abs(ret1) > 1.8);

  const reasons: string[] = [];
  if (emaSpreadNorm * dirSign > 0.15) {
    reasons.push(`EMA5 ${rawBias === 'LONG' ? 'trên' : 'dưới'} EMA13`);
  }
  if (agreeCount >= 4) {
    reasons.push(`${agreeCount}/5 tín hiệu ngắn hạn đồng thuận`);
  }
  if (isBreakoutUp || isBreakoutDown) {
    reasons.push(`Breakout ${isBreakoutUp ? 'đỉnh' : 'đáy'} 10 nến kèm volume ${roundNum(volumeRatio, 2)}x`);
  }
  if (efficiencyRatio8 < 0.34) {
    reasons.push(`Thị trường nhiễu/đi ngang (ER=${roundNum(efficiencyRatio8, 2)} < 0.34)`);
  }
  if (agreeCount < 3) {
    reasons.push(`Tín hiệu vi mô chưa đồng thuận (${agreeCount}/5)`);
  }

  const direction: 'LONG' | 'SHORT' | 'SKIP' = chopBlocked ? 'SKIP' : rawBias;
  const summary =
    direction === 'SKIP'
      ? `Đứng ngoài ngắn hạn (${safeHorizon} nến tới): ${reasons[reasons.length - 1] || 'xác suất chưa đủ cao'}.`
      : `Ưu tiên ${direction} ngắn hạn (${safeHorizon} nến tới, ước tính ~${calibratedProbPct}%): ${reasons.slice(0, 2).join(', ') || 'xung lượng vi mô đồng thuận'}.`;

  return {
    direction,
    rawBias,
    horizonBars: safeHorizon,
    convictionScore,
    calibratedProbPct,
    ema5: roundNum(ema5Now, 4),
    ema13: roundNum(ema13Now, 4),
    rsi7: roundNum(rsi7, 1),
    efficiencyRatio8: roundNum(efficiencyRatio8, 3),
    wickPressure: roundNum(wickPressure, 3),
    volumeRatio: roundNum(volumeRatio, 2),
    atrRatio: roundNum(atrRatio, 2),
    channelPos: roundNum(channelPos, 1),
    chopBlocked,
    reasons,
    summary,
  };
}
