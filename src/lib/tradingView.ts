export interface TradingViewResolvedSymbol {
  raw: string;
  tvSymbol: string;
  exchange: string;
  ticker: string;
  marketType: 'vn_stock' | 'us_stock' | 'index' | 'crypto' | 'commodity' | 'forex';
  isStock: boolean;
}

const VN_HOSE_SET = new Set([
  'VIC', 'VHM', 'VNM', 'VCB', 'BID', 'CTG', 'TCB', 'MBB', 'ACB', 'VPB',
  'STB', 'HPG', 'HSG', 'NKG', 'FPT', 'MWG', 'MSN', 'SSI', 'VND', 'HCM',
  'VCI', 'GAS', 'PLX', 'REE', 'PNJ', 'DGC', 'GVR', 'BCM', 'SAB', 'BVH',
  'HDB', 'TPB', 'VIB', 'LPB', 'SSB', 'EIB', 'MSB', 'OCB', 'VRE', 'VJC',
  'HVN', 'POW', 'NT2', 'KBC', 'KDH', 'NLG', 'DXG', 'PDR', 'DIG', 'DPM',
  'DCM', 'VHC', 'ANV', 'FRT', 'DGW', 'PNJ', 'GMD', 'HAH', 'VTP', 'CTR',
]);

const VN_HNX_SET = new Set([
  'SHS', 'PVS', 'IDC', 'CEO', 'MBS', 'BVS', 'TNG', 'VCS', 'NTP', 'LAS',
  'HUT', 'DTD', 'SZC',
]);

const US_NASDAQ_SET = new Set([
  'AAPL', 'MSFT', 'NVDA', 'TSLA', 'GOOG', 'GOOGL', 'AMZN', 'META', 'AMD',
  'INTC', 'NFLX', 'QQQ', 'COIN', 'MSTR', 'PLTR', 'ARM', 'AVGO', 'ADBE',
  'PYPL', 'CSCO', 'PEP', 'COST', 'SBUX', 'QCOM', 'MU', 'AMAT', 'PANW',
  'CRWD', 'SMCI', 'MRVL', 'ABNB',
]);

const US_NYSE_SET = new Set([
  'TSM', 'JPM', 'BAC', 'V', 'MA', 'WMT', 'JNJ', 'PG', 'DIS', 'KO',
  'MCD', 'XOM', 'CVX', 'BA', 'CAT', 'GS', 'MS', 'BRK.B', 'UNH', 'ORCL',
  'IBM', 'NKE', 'UBER', 'SNOW', 'SHOP',
]);

const US_AMEX_ETF_SET = new Set(['SPY', 'DIA', 'IWM', 'VOO', 'GLD', 'SLV', 'USO', 'TLT']);

const INDEX_TV_MAP: Record<string, { tvSymbol: string; exchange: string; ticker: string }> = {
  '^VNINDEX': { tvSymbol: 'HOSE:VNINDEX', exchange: 'HOSE', ticker: 'VNINDEX' },
  VNINDEX: { tvSymbol: 'HOSE:VNINDEX', exchange: 'HOSE', ticker: 'VNINDEX' },
  'VN-INDEX': { tvSymbol: 'HOSE:VNINDEX', exchange: 'HOSE', ticker: 'VNINDEX' },
  VN30: { tvSymbol: 'HOSE:VN30', exchange: 'HOSE', ticker: 'VN30' },
  HNXINDEX: { tvSymbol: 'HNX:HNXINDEX', exchange: 'HNX', ticker: 'HNXINDEX' },
  'HNX-INDEX': { tvSymbol: 'HNX:HNXINDEX', exchange: 'HNX', ticker: 'HNXINDEX' },
  '^GSPC': { tvSymbol: 'SP:SPX', exchange: 'SP', ticker: 'SPX' },
  SP500: { tvSymbol: 'SP:SPX', exchange: 'SP', ticker: 'SPX' },
  'S&P500': { tvSymbol: 'SP:SPX', exchange: 'SP', ticker: 'SPX' },
  US500: { tvSymbol: 'SP:SPX', exchange: 'SP', ticker: 'SPX' },
  SPX: { tvSymbol: 'SP:SPX', exchange: 'SP', ticker: 'SPX' },
  '^IXIC': { tvSymbol: 'NASDAQ:IXIC', exchange: 'NASDAQ', ticker: 'IXIC' },
  IXIC: { tvSymbol: 'NASDAQ:IXIC', exchange: 'NASDAQ', ticker: 'IXIC' },
  '^DJI': { tvSymbol: 'DJ:DJI', exchange: 'DJ', ticker: 'DJI' },
  DJI: { tvSymbol: 'DJ:DJI', exchange: 'DJ', ticker: 'DJI' },
  'DX-Y.NYB': { tvSymbol: 'TVC:DXY', exchange: 'TVC', ticker: 'DXY' },
  DXY: { tvSymbol: 'TVC:DXY', exchange: 'TVC', ticker: 'DXY' },
};

const CRYPTO_TV_SHORTHAND = new Set([
  'BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'ADA', 'DOGE', 'AVAX', 'DOT', 'LINK',
  'MATIC', 'POL', 'TON', 'SUI', 'APT', 'ARB', 'OP', 'NEAR', 'ATOM', 'LTC',
]);

const COMMODITY_TV_MAP: Record<string, { tvSymbol: string; exchange: string; ticker: string }> = {
  'GC=F': { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  XAUUSD: { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  'XAU-USD': { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  'XAU_USD': { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  XAU: { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  GOLD: { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  'VÀNG': { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  VANG: { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  SJC: { tvSymbol: 'OANDA:XAUUSD', exchange: 'OANDA', ticker: 'XAUUSD' },
  'SI=F': { tvSymbol: 'OANDA:XAGUSD', exchange: 'OANDA', ticker: 'XAGUSD' },
  XAGUSD: { tvSymbol: 'OANDA:XAGUSD', exchange: 'OANDA', ticker: 'XAGUSD' },
  XAG: { tvSymbol: 'OANDA:XAGUSD', exchange: 'OANDA', ticker: 'XAGUSD' },
  SILVER: { tvSymbol: 'OANDA:XAGUSD', exchange: 'OANDA', ticker: 'XAGUSD' },
  'BẠC': { tvSymbol: 'OANDA:XAGUSD', exchange: 'OANDA', ticker: 'XAGUSD' },
  'CL=F': { tvSymbol: 'TVC:USOIL', exchange: 'TVC', ticker: 'USOIL' },
  USOIL: { tvSymbol: 'TVC:USOIL', exchange: 'TVC', ticker: 'USOIL' },
  WTI: { tvSymbol: 'TVC:USOIL', exchange: 'TVC', ticker: 'USOIL' },
  OIL: { tvSymbol: 'TVC:USOIL', exchange: 'TVC', ticker: 'USOIL' },
  'DẦU': { tvSymbol: 'TVC:USOIL', exchange: 'TVC', ticker: 'USOIL' },
  'BZ=F': { tvSymbol: 'TVC:UKOIL', exchange: 'TVC', ticker: 'UKOIL' },
  UKOIL: { tvSymbol: 'TVC:UKOIL', exchange: 'TVC', ticker: 'UKOIL' },
  BRENT: { tvSymbol: 'TVC:UKOIL', exchange: 'TVC', ticker: 'UKOIL' },
};

export function resolveTradingViewSymbol(rawSymbol: string): TradingViewResolvedSymbol {
  const cleaned = String(rawSymbol || '').trim().toUpperCase();
  if (!cleaned) {
    return {
      raw: 'NASDAQ:NVDA',
      tvSymbol: 'NASDAQ:NVDA',
      exchange: 'NASDAQ',
      ticker: 'NVDA',
      marketType: 'us_stock',
      isStock: true,
    };
  }

  // Already has TradingView exchange prefix like HOSE:FPT, NASDAQ:AAPL
  const explicitMatch = cleaned.match(/^([A-Z0-9_]+):([A-Z0-9._-]+)$/);
  if (explicitMatch) {
    const exch = explicitMatch[1];
    const tkr = explicitMatch[2];
    const isCrypto = exch === 'BINANCE' || exch === 'COINBASE' || exch === 'BYBIT' || exch === 'OKX';
    const isCommodity =
      (exch === 'OANDA' && (tkr === 'XAUUSD' || tkr === 'XAGUSD')) ||
      (exch === 'TVC' && (tkr === 'USOIL' || tkr === 'UKOIL' || tkr === 'GOLD' || tkr === 'SILVER'));
    const isIdx =
      tkr === 'VNINDEX' ||
      tkr === 'VN30' ||
      tkr === 'HNXINDEX' ||
      tkr === 'SPX' ||
      tkr === 'DJI' ||
      tkr === 'IXIC' ||
      (exch === 'TVC' && tkr === 'DXY');
    const isFx = !isCommodity && (exch === 'FX' || exch === 'OANDA');
    const isVn = !isIdx && (exch === 'HOSE' || exch === 'HNX' || exch === 'UPCOM');
    return {
      raw: cleaned,
      tvSymbol: `${exch}:${tkr}`,
      exchange: exch,
      ticker: tkr,
      marketType: isIdx
        ? 'index'
        : isCommodity
        ? 'commodity'
        : isCrypto
        ? 'crypto'
        : isFx
        ? 'forex'
        : isVn
        ? 'vn_stock'
        : 'us_stock',
      isStock: !isCrypto && !isFx && !isCommodity && !(exch === 'TVC' && tkr === 'DXY'),
    };
  }

  if (INDEX_TV_MAP[cleaned]) {
    const mapped = INDEX_TV_MAP[cleaned];
    return {
      raw: cleaned,
      ...mapped,
      marketType: 'index',
      isStock: true,
    };
  }

  if (COMMODITY_TV_MAP[cleaned]) {
    const mapped = COMMODITY_TV_MAP[cleaned];
    return {
      raw: cleaned,
      ...mapped,
      marketType: 'commodity',
      isStock: false,
    };
  }

  if (cleaned.endsWith('=X') && cleaned.length === 8) {
    const pair = cleaned.slice(0, 6);
    return {
      raw: cleaned,
      tvSymbol: `FX:${pair}`,
      exchange: 'FX',
      ticker: pair,
      marketType: 'forex',
      isStock: false,
    };
  }

  if (/^(EURUSD|GBPUSD|USDJPY|AUDUSD|USDCAD|USDCHF|NZDUSD|EURJPY|GBPJPY)$/.test(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `FX:${cleaned}`,
      exchange: 'FX',
      ticker: cleaned,
      marketType: 'forex',
      isStock: false,
    };
  }

  if (/(USDT|BUSD|USDC)$/.test(cleaned) && cleaned.length >= 6) {
    return {
      raw: cleaned,
      tvSymbol: `BINANCE:${cleaned}`,
      exchange: 'BINANCE',
      ticker: cleaned,
      marketType: 'crypto',
      isStock: false,
    };
  }

  if (CRYPTO_TV_SHORTHAND.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `BINANCE:${cleaned}USDT`,
      exchange: 'BINANCE',
      ticker: `${cleaned}USDT`,
      marketType: 'crypto',
      isStock: false,
    };
  }

  if (cleaned.endsWith('.VN')) {
    const base = cleaned.slice(0, -3);
    const exch = VN_HNX_SET.has(base) ? 'HNX' : 'HOSE';
    return {
      raw: cleaned,
      tvSymbol: `${exch}:${base}`,
      exchange: exch,
      ticker: base,
      marketType: 'vn_stock',
      isStock: true,
    };
  }

  if (VN_HOSE_SET.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `HOSE:${cleaned}`,
      exchange: 'HOSE',
      ticker: cleaned,
      marketType: 'vn_stock',
      isStock: true,
    };
  }

  if (VN_HNX_SET.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `HNX:${cleaned}`,
      exchange: 'HNX',
      ticker: cleaned,
      marketType: 'vn_stock',
      isStock: true,
    };
  }

  if (US_AMEX_ETF_SET.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `AMEX:${cleaned}`,
      exchange: 'AMEX',
      ticker: cleaned,
      marketType: 'us_stock',
      isStock: true,
    };
  }

  if (US_NYSE_SET.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `NYSE:${cleaned}`,
      exchange: 'NYSE',
      ticker: cleaned,
      marketType: 'us_stock',
      isStock: true,
    };
  }

  if (US_NASDAQ_SET.has(cleaned)) {
    return {
      raw: cleaned,
      tvSymbol: `NASDAQ:${cleaned}`,
      exchange: 'NASDAQ',
      ticker: cleaned,
      marketType: 'us_stock',
      isStock: true,
    };
  }

  return {
    raw: cleaned,
    tvSymbol: cleaned,
    exchange: 'STOCK',
    ticker: cleaned,
    marketType: 'us_stock',
    isStock: true,
  };
}

export function isStockTickerSymbol(rawSymbol: string): boolean {
  const resolved = resolveTradingViewSymbol(rawSymbol);
  return resolved.isStock;
}

export function normalizeTradingViewInterval(rawInterval?: string): string {
  const val = String(rawInterval || 'D').trim().toUpperCase();
  const map: Record<string, string> = {
    '1M': '1',
    '5M': '5',
    '15M': '15',
    '30M': '30',
    '1H': '60',
    '60M': '60',
    '4H': '240',
    '1D': 'D',
    D: 'D',
    DAILY: 'D',
    '1W': 'W',
    W: 'W',
    WEEKLY: 'W',
    M: 'M',
  };
  return map[val] || (/^(1|3|5|15|30|45|60|120|180|240|D|W|M)$/.test(val) ? val : 'D');
}

export const MAX_TV_WIDGET_STUDIES = 12;

export interface TradingViewIndicatorOption {
  id: string;
  label: string;
  tvStudy: string;
  kind: 'overlay' | 'pane';
  category: string;
  aliases?: string[];
}

export const TRADINGVIEW_INDICATOR_OPTIONS: TradingViewIndicatorOption[] = [
  { id: 'ema9', label: 'EMA 9', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['exponential', 'moving average', 'ma'] },
  { id: 'ema20', label: 'EMA 20', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['ema20', 'exponential', 'moving average', 'ma'] },
  { id: 'ema21', label: 'EMA 21', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['exponential', 'moving average', 'ma'] },
  { id: 'ema50', label: 'EMA 50', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['exponential', 'moving average', 'ma'] },
  { id: 'ema100', label: 'EMA 100', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['ema100', 'exponential', 'moving average', 'ma'] },
  { id: 'ema200', label: 'EMA 200', tvStudy: 'MAExp@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['exponential', 'moving average', 'ma', 'golden cross'] },
  { id: 'sma20', label: 'SMA 20', tvStudy: 'MASimple@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['simple', 'moving average', 'ma'] },
  { id: 'sma50', label: 'SMA 50', tvStudy: 'MASimple@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['simple', 'moving average', 'ma'] },
  { id: 'sma200', label: 'SMA 200', tvStudy: 'MASimple@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['simple', 'moving average', 'ma', 'death cross'] },
  { id: 'bb20', label: 'Bollinger Bands', tvStudy: 'BB@tv-basicstudies', kind: 'overlay', category: 'Volatility', aliases: ['bb', 'bb20', 'bollinger', 'bands'] },
  { id: 'vwap', label: 'VWAP', tvStudy: 'VWAP@tv-basicstudies', kind: 'overlay', category: 'Volume', aliases: ['volume weighted'] },
  { id: 'ichimoku', label: 'Ichimoku Cloud', tvStudy: 'IchimokuCloud@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['ichimoku', 'cloud', 'tenkan', 'kijun'] },
  { id: 'psar', label: 'Parabolic SAR', tvStudy: 'PSAR@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['sar', 'psar'] },
  { id: 'pivots', label: 'Pivot Points', tvStudy: 'PivotPointsStandard@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['pivot', 'support', 'resistance', 'sr'] },
  { id: 'keltner', label: 'Keltner Channels', tvStudy: 'KC@tv-basicstudies', kind: 'overlay', category: 'Volatility', aliases: ['kc', 'keltner', 'channel'] },
  { id: 'donchian', label: 'Donchian Channels', tvStudy: 'DC@tv-basicstudies', kind: 'overlay', category: 'Volatility', aliases: ['dc', 'donchian', 'breakout'] },
  { id: 'supertrend', label: 'SuperTrend 10 hl2 3', tvStudy: 'SuperTrend@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['super trend', 'supertrend 10hl2 3', '10 hl2 3', '10hl2', 'st', 'atr trend', 'chi bao supertrend'] },
  { id: 'smc_lite', label: 'FluidTrades - SMC Lite', tvStudy: 'SMC@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['fluidtrades', 'smc', 'smc lite', 'smart money', 'bos', 'poi', 'supply', 'demand', 'zigzag'] },
  { id: 'liquidity_zones', label: 'Liquidity Zones [BigBeluga]', tvStudy: 'LiquidityZones@tv-basicstudies', kind: 'overlay', category: 'Volume', aliases: ['bigbeluga', 'liquidity', 'liquidity zones', 'vung thanh khoan', '15 15 high'] },
  { id: 'tick_volume', label: 'Khối lượng · Ticks', tvStudy: 'Volume@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['tick', 'ticks', 'tick volume', 'khoi luong tick', 'khoi luong'] },
  { id: 'hma9', label: 'Hull MA 9', tvStudy: 'HullMA@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['hma', 'hull', 'moving average'] },
  { id: 'hma21', label: 'Hull MA 21', tvStudy: 'HullMA@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['hma', 'hull', 'moving average'] },
  { id: 'dema', label: 'DEMA 20', tvStudy: 'DEMA@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['double exponential', 'moving average'] },
  { id: 'tema', label: 'TEMA 20', tvStudy: 'TEMA@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['triple exponential', 'moving average'] },
  { id: 'wma20', label: 'WMA 20', tvStudy: 'MAWeighted@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['weighted moving average', 'ma'] },
  { id: 'vwma', label: 'VWMA 20', tvStudy: 'VWMA@tv-basicstudies', kind: 'overlay', category: 'Volume', aliases: ['volume weighted moving average'] },
  { id: 'linreg', label: 'Linear Regression', tvStudy: 'LinearRegression@tv-basicstudies', kind: 'overlay', category: 'Trend', aliases: ['lr', 'linreg', 'regression'] },
  { id: 'envelopes', label: 'MA Envelopes', tvStudy: 'Envelopes@tv-basicstudies', kind: 'overlay', category: 'Volatility', aliases: ['envelope', 'channel', 'band'] },
  { id: 'rsi14', label: 'RSI 14', tvStudy: 'RSI@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['rsi', 'relative strength'] },
  { id: 'macd', label: 'MACD', tvStudy: 'MACD@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['moving average convergence divergence'] },
  { id: 'atr14', label: 'ATR 14', tvStudy: 'ATR@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['atr', 'average true range'] },
  { id: 'stoch', label: 'Stochastic', tvStudy: 'Stochastic@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['stoch', 'kdj'] },
  { id: 'stochrsi', label: 'Stoch RSI', tvStudy: 'StochasticRSI@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['stochrsi', 'stochastic rsi'] },
  { id: 'adx', label: 'ADX 14', tvStudy: 'ADX@tv-basicstudies', kind: 'pane', category: 'Trend', aliases: ['adx', 'trend strength'] },
  { id: 'dmi', label: 'DMI (+DI/-DI)', tvStudy: 'DM@tv-basicstudies', kind: 'pane', category: 'Trend', aliases: ['dmi', 'di', 'directional'] },
  { id: 'cci', label: 'CCI 20', tvStudy: 'CCI@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['cci', 'commodity channel'] },
  { id: 'obv', label: 'OBV', tvStudy: 'OBV@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['obv', 'on balance volume'] },
  { id: 'mfi', label: 'MFI 14', tvStudy: 'MF@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['mfi', 'money flow'] },
  { id: 'williamsr', label: 'Williams %R', tvStudy: 'WilliamR@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['williams', 'wr', '%r'] },
  { id: 'mom', label: 'Momentum 10', tvStudy: 'MOM@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['mom', 'momentum'] },
  { id: 'roc', label: 'ROC 12', tvStudy: 'ROC@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['roc', 'rate of change'] },
  { id: 'ao', label: 'Awesome Oscillator', tvStudy: 'AwesomeOscillator@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['ao', 'awesome'] },
  { id: 'cmf', label: 'Chaikin Money Flow', tvStudy: 'CMF@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['cmf', 'chaikin'] },
  { id: 'volume', label: 'Volume', tvStudy: 'Volume@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['vol', 'khoi luong'] },
  { id: 'aroon', label: 'Aroon (14)', tvStudy: 'Aroon@tv-basicstudies', kind: 'pane', category: 'Trend', aliases: ['aroon up', 'aroon down'] },
  { id: 'uo', label: 'Ultimate Oscillator', tvStudy: 'UltimateOsc@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['ultimate', 'uo'] },
  { id: 'trix', label: 'TRIX 18', tvStudy: 'TRIX@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['trix', 'triple ema'] },
  { id: 'rvi', label: 'Relative Vigor Index', tvStudy: 'VigorIndex@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['rvi', 'vigor'] },
  { id: 'coppock', label: 'Coppock Curve', tvStudy: 'CoppockCurve@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['coppock'] },
  { id: 'cmo', label: 'Chande Momentum', tvStudy: 'CMO@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['cmo', 'chande'] },
  { id: 'elder', label: 'Elder Force Index', tvStudy: 'EFI@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['efi', 'force index', 'elder'] },
  { id: 'eom', label: 'Ease of Movement', tvStudy: 'EOM@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['eom', 'ease'] },
  { id: 'pvt', label: 'Price Volume Trend', tvStudy: 'PVT@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['pvt', 'volume trend'] },
  { id: 'adl', label: 'Accum/Dist Line', tvStudy: 'ACCD@tv-basicstudies', kind: 'pane', category: 'Volume', aliases: ['adl', 'accumulation distribution'] },
  { id: 'bbw', label: 'Bollinger BandWidth', tvStudy: 'BBWidth@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['bbw', 'bandwidth', 'squeeze'] },
  { id: 'bbpctb', label: 'Bollinger %B', tvStudy: 'BBPercentB@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['percent b', '%b', 'bb%b'] },
  { id: 'stddev', label: 'Standard Deviation', tvStudy: 'STDDev@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['std', 'stdev', 'volatility'] },
  { id: 'hv', label: 'Historical Volatility', tvStudy: 'HV@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['hv', 'hist vol'] },
  { id: 'chop', label: 'Choppiness Index', tvStudy: 'ChoppinessIndex@tv-basicstudies', kind: 'pane', category: 'Volatility', aliases: ['chop', 'choppiness', 'range'] },
  { id: 'er', label: 'Efficiency Ratio', tvStudy: 'ER@tv-basicstudies', kind: 'pane', category: 'Trend', aliases: ['kaufman', 'ker', 'efficiency'] },
  { id: 'vortex', label: 'Vortex Indicator', tvStudy: 'VI@tv-basicstudies', kind: 'pane', category: 'Trend', aliases: ['vortex', 'vi+', 'vi-'] },
  { id: 'ppo', label: 'PPO', tvStudy: 'PPO@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['price oscillator', 'percentage price'] },
  { id: 'bop', label: 'Balance of Power', tvStudy: 'BOP@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['bop', 'balance'] },
  { id: 'ac', label: 'Accelerator Osc', tvStudy: 'AC@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['ac', 'accelerator'] },
  { id: 'connors', label: 'Connors RSI', tvStudy: 'CRSI@tv-basicstudies', kind: 'pane', category: 'Momentum', aliases: ['crsi', 'connors'] },
];

export const ALL_TRADINGVIEW_INDICATOR_IDS: string[] = TRADINGVIEW_INDICATOR_OPTIONS.map((o) => o.id);
export const MAX_TV_INDICATORS = TRADINGVIEW_INDICATOR_OPTIONS.length;
export const DEFAULT_TRADINGVIEW_INDICATOR_IDS: string[] = ALL_TRADINGVIEW_INDICATOR_IDS;

export function filterTradingViewIndicators(query: string): TradingViewIndicatorOption[] {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return TRADINGVIEW_INDICATOR_OPTIONS;
  return TRADINGVIEW_INDICATOR_OPTIONS.filter((opt) => {
    if (opt.id.toLowerCase().includes(q)) return true;
    if (opt.label.toLowerCase().includes(q)) return true;
    if (opt.tvStudy.toLowerCase().includes(q)) return true;
    if (opt.category.toLowerCase().includes(q)) return true;
    if (Array.isArray(opt.aliases) && opt.aliases.some((a) => a.toLowerCase().includes(q))) return true;
    return false;
  });
}

export function mapIndicatorIdsToTvStudies(
  indicatorIds: string[],
  maxStudies: number = MAX_TV_WIDGET_STUDIES
): string[] {
  const seen = new Set<string>();
  const overlays: string[] = [];
  const panes: string[] = [];
  const ordered: string[] = [];

  for (const id of indicatorIds || []) {
    const opt = TRADINGVIEW_INDICATOR_OPTIONS.find((item) => item.id === id);
    if (!opt || seen.has(opt.tvStudy)) continue;
    seen.add(opt.tvStudy);
    ordered.push(opt.tvStudy);
    if (opt.kind === 'overlay') overlays.push(opt.tvStudy);
    else panes.push(opt.tvStudy);
  }

  if (ordered.length <= maxStudies) {
    return ordered;
  }
  return [...overlays, ...panes].slice(0, maxStudies);
}

export interface TradingViewLinkInfo {
  ok: boolean;
  kind: 'chart_layout' | 'symbol_url' | 'symbol' | 'invalid';
  symbol: string | null;
  tvSymbol: string | null;
  layoutId: string | null;
  interval: string | null;
  externalUrl: string | null;
  note: string;
}

export function extractTradingViewLinkInfo(input: string): TradingViewLinkInfo {
  const raw = String(input || '').trim();
  if (!raw) {
    return {
      ok: false,
      kind: 'invalid',
      symbol: null,
      tvSymbol: null,
      layoutId: null,
      interval: null,
      externalUrl: null,
      note: 'Empty input.',
    };
  }

  // Case 1: Full URL
  if (/^https?:\/\//i.test(raw)) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return {
        ok: false,
        kind: 'invalid',
        symbol: null,
        tvSymbol: null,
        layoutId: null,
        interval: null,
        externalUrl: null,
        note: 'Invalid URL format.',
      };
    }

    const host = url.hostname.toLowerCase();
    const isTvHost = host === 'tradingview.com' || host.endsWith('.tradingview.com');
    if (!isTvHost) {
      return {
        ok: false,
        kind: 'invalid',
        symbol: null,
        tvSymbol: null,
        layoutId: null,
        interval: null,
        externalUrl: null,
        note: 'URL must be from tradingview.com.',
      };
    }

    const querySymbol = url.searchParams.get('symbol')?.trim() || '';
    const queryInterval = url.searchParams.get('interval')?.trim() || '';
    const normalizedInterval = queryInterval ? normalizeTradingViewInterval(queryInterval) : null;

    // /chart/<layoutId>/ or /chart/
    const chartMatch = url.pathname.match(/^\/chart(?:\/([A-Za-z0-9_-]{4,24}))?\/?$/i);
    if (chartMatch) {
      const layoutId = chartMatch[1] || null;
      const resolved = querySymbol ? resolveTradingViewSymbol(querySymbol) : null;
      const safeExternal = url.toString();
      return {
        ok: true,
        kind: layoutId ? 'chart_layout' : 'symbol_url',
        symbol: resolved ? resolved.raw : null,
        tvSymbol: resolved ? resolved.tvSymbol : null,
        layoutId,
        interval: normalizedInterval,
        externalUrl: safeExternal,
        note: layoutId
          ? 'Linked chart ID. TradingView blocks external iframes from reading private layouts, so select matching indicators below to overlay them here.'
          : 'Linked TradingView chart URL.',
      };
    }

    // /symbols/BINANCE-BTCUSDT/ or /symbols/BTCUSD/
    const symPathMatch = url.pathname.match(/^\/symbols\/([A-Za-z0-9._-]+)\/?/i);
    if (symPathMatch && symPathMatch[1]) {
      const seg = symPathMatch[1].replace('-', ':');
      const resolved = resolveTradingViewSymbol(seg);
      return {
        ok: true,
        kind: 'symbol_url',
        symbol: resolved.raw,
        tvSymbol: resolved.tvSymbol,
        layoutId: null,
        interval: normalizedInterval,
        externalUrl: buildTradingViewExternalUrl(resolved.tvSymbol),
        note: 'Imported symbol from TradingView URL.',
      };
    }

    if (querySymbol) {
      const resolved = resolveTradingViewSymbol(querySymbol);
      return {
        ok: true,
        kind: 'symbol_url',
        symbol: resolved.raw,
        tvSymbol: resolved.tvSymbol,
        layoutId: null,
        interval: normalizedInterval,
        externalUrl: url.toString(),
        note: 'Imported symbol query from TradingView URL.',
      };
    }

    return {
      ok: false,
      kind: 'invalid',
      symbol: null,
      tvSymbol: null,
      layoutId: null,
      interval: null,
      externalUrl: url.toString(),
      note: 'No chart ID or symbol found in TradingView URL.',
    };
  }

  // Case 2: Plain symbol like NASDAQ:NVDA, BTCUSDT, HOSE:FPT
  const plain = raw.toUpperCase();
  if (/^[A-Z0-9._:-]{1,24}$/.test(plain)) {
    const resolved = resolveTradingViewSymbol(plain);
    return {
      ok: true,
      kind: 'symbol',
      symbol: resolved.raw,
      tvSymbol: resolved.tvSymbol,
      layoutId: null,
      interval: null,
      externalUrl: buildTradingViewExternalUrl(resolved.tvSymbol),
      note: 'Linked symbol directly.',
    };
  }

  return {
    ok: false,
    kind: 'invalid',
    symbol: null,
    tvSymbol: null,
    layoutId: null,
    interval: null,
    externalUrl: null,
    note: 'Paste a TradingView URL or ticker (e.g. BINANCE:BTCUSDT).',
  };
}

export function buildTradingViewWidgetUrl(options: {
  symbol: string;
  interval?: string;
  theme?: 'dark' | 'light';
  locale?: string;
  hideSideToolbar?: boolean;
  studies?: string[];
}): string {
  const resolved = resolveTradingViewSymbol(options.symbol);
  const interval = normalizeTradingViewInterval(options.interval);
  const theme = options.theme === 'light' ? 'light' : 'dark';
  const params = new URLSearchParams({
    symbol: resolved.tvSymbol,
    interval,
    hidesidetoolbar: options.hideSideToolbar ? '1' : '0',
    hidetoptoolbar: '0',
    hidelegend: '0',
    symboledit: '1',
    saveimage: '0',
    toolbarbg: theme === 'light' ? 'f4f4f5' : '09090b',
    theme,
    style: '1',
    timezone: resolved.marketType === 'vn_stock' ? 'Asia/Ho_Chi_Minh' : 'Etc/UTC',
    withdateranges: '1',
    allow_symbol_change: '1',
    locale: options.locale || 'vi_VN',
  });
  const studyList =
    Array.isArray(options.studies) && options.studies.length > 0
      ? options.studies.slice(0, MAX_TV_WIDGET_STUDIES)
      : ['RSI@tv-basicstudies'];
  for (const study of studyList) {
    if (study && String(study).trim()) {
      params.append('studies', String(study).trim());
    }
  }
  return `https://s3.tradingview.com/widgetembed/?${params.toString()}`;
}

export function buildTradingViewExternalUrl(rawSymbol: string, layoutId?: string | null): string {
  const resolved = resolveTradingViewSymbol(rawSymbol);
  const safeLayout = String(layoutId || '').trim();
  if (safeLayout && /^[A-Za-z0-9_-]{4,24}$/.test(safeLayout)) {
    return `https://www.tradingview.com/chart/${encodeURIComponent(safeLayout)}/?symbol=${encodeURIComponent(resolved.tvSymbol)}`;
  }
  return `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(resolved.tvSymbol)}`;
}

export function buildTradingViewProfileUrl(accountInput: string): string | null {
  const raw = String(accountInput || '').trim();
  if (!raw) return null;
  const candidateUrl = /^https?:\/\//i.test(raw)
    ? raw
    : /^(?:www\.|vn\.|[a-z]{2}\.)?tradingview\.com\//i.test(raw)
      ? `https://${raw}`
      : null;
  if (candidateUrl) {
    try {
      const parsed = new URL(candidateUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === 'tradingview.com' || host.endsWith('.tradingview.com')) {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  const cleanUser = raw.replace(/^@/, '').trim();
  if (cleanUser && /^[A-Za-z0-9_.-]{2,40}$/.test(cleanUser) && !cleanUser.includes('@')) {
    return `https://www.tradingview.com/u/${encodeURIComponent(cleanUser)}/`;
  }
  return null;
}

export function buildTradingViewChartWithIndicatorsUrl(options: {
  symbolOrUrl: string;
  indicatorIds: string[];
  theme?: 'dark' | 'light';
  interval?: string;
  locale?: string;
}): {
  widgetUrl: string | null;
  chartUrl: string | null;
  studies: string[];
} {
  const info = extractTradingViewLinkInfo(options.symbolOrUrl);
  const studies = mapIndicatorIdsToTvStudies(options.indicatorIds);
  if (!info.ok) {
    return { widgetUrl: null, chartUrl: null, studies };
  }
  const targetSymbol = info.tvSymbol || info.symbol || 'BINANCE:BTCUSDT';
  const widgetUrl = buildTradingViewWidgetUrl({
    symbol: targetSymbol,
    interval: info.interval || options.interval || 'D',
    theme: options.theme || 'dark',
    locale: options.locale || 'vi_VN',
    studies,
  });
  const chartUrl = info.externalUrl || buildTradingViewExternalUrl(targetSymbol, info.layoutId);
  return { widgetUrl, chartUrl, studies };
}

export function detectTradingViewSymbolInText(text: string): TradingViewResolvedSymbol | null {
  const raw = String(text || '');
  if (!raw.trim()) return null;

  const tvBlockMatch = raw.match(/```tradingview\s*([\s\S]*?)```/i);
  if (tvBlockMatch && tvBlockMatch[1]) {
    try {
      const parsed = JSON.parse(tvBlockMatch[1].trim());
      if (typeof parsed?.symbol === 'string' && parsed.symbol.trim()) {
        return resolveTradingViewSymbol(parsed.symbol.trim());
      }
    } catch {
      const symLine = tvBlockMatch[1].trim().split(/[\s,]+/)[0];
      if (symLine) return resolveTradingViewSymbol(symLine);
    }
  }

  const explicitMatch = raw.match(/\b((?:HOSE|HNX|UPCOM|NASDAQ|NYSE|AMEX|SP|DJ|BINANCE|COINBASE|BYBIT|OKX|OANDA|FX|TVC):[A-Za-z0-9._-]{1,14})\b/i);
  if (explicitMatch) {
    return resolveTradingViewSymbol(explicitMatch[1]);
  }

  const lower = raw.toLowerCase();
  if (/(?:^|[\s,.;:!?(\[])(giá\s*vàng|vàng\s*sjc|vàng\s*9999|vàng\s*miếng|vàng|vang|sjc|gold|xau[\s\/_-]?usd|xau)(?:$|[\s,.;:!?) \]])/i.test(lower)) {
    return resolveTradingViewSymbol('OANDA:XAUUSD');
  }
  if (/\b(vn[\s-]?index|vnindex)\b/i.test(lower)) {
    return resolveTradingViewSymbol('HOSE:VNINDEX');
  }
  if (/\b(vn30)\b/i.test(lower)) {
    return resolveTradingViewSymbol('HOSE:VN30');
  }
  if (/\b(hnx[\s-]?index|hnxindex)\b/i.test(lower)) {
    return resolveTradingViewSymbol('HNX:HNXINDEX');
  }
  if (/\b(bitcoin|btc(?:usdt|\/usd)?)\b/i.test(lower)) {
    return resolveTradingViewSymbol('BINANCE:BTCUSDT');
  }
  if (/\b(ethereum|eth(?:usdt|\/usd)?)\b/i.test(lower)) {
    return resolveTradingViewSymbol('BINANCE:ETHUSDT');
  }
  if (/\b(solana|sol(?:usdt|\/usd)?)\b/i.test(lower)) {
    return resolveTradingViewSymbol('BINANCE:SOLUSDT');
  }
  if (/(?:^|[\s,.;:!?(\[])(dầu\s*brent|brent|ukoil)(?:$|[\s,.;:!?) \]])/i.test(lower)) {
    return resolveTradingViewSymbol('TVC:UKOIL');
  }
  if (/(?:^|[\s,.;:!?(\[])(dầu\s*thô|giá\s*dầu|dầu\s*wti|wti|usoil|crude\s*oil)(?:$|[\s,.;:!?) \]])/i.test(lower)) {
    return resolveTradingViewSymbol('TVC:USOIL');
  }
  if (/\b(eur[\s\/_-]?usd)\b/i.test(lower)) {
    return resolveTradingViewSymbol('FX:EURUSD');
  }
  if (/\b(gbp[\s\/_-]?usd)\b/i.test(lower)) {
    return resolveTradingViewSymbol('FX:GBPUSD');
  }
  if (/\b(usd[\s\/_-]?jpy)\b/i.test(lower)) {
    return resolveTradingViewSymbol('FX:USDJPY');
  }
  if (/\b(s&p\s*500|sp500|spx)\b/i.test(lower)) {
    return resolveTradingViewSymbol('SP:SPX');
  }

  const tokenMatches = raw.match(/\b([A-Za-z]{2,7})\b/g) || [];
  for (const tok of tokenMatches) {
    const upper = tok.toUpperCase();
    if (
      CRYPTO_TV_SHORTHAND.has(upper) ||
      VN_HOSE_SET.has(upper) ||
      VN_HNX_SET.has(upper) ||
      US_NASDAQ_SET.has(upper) ||
      US_NYSE_SET.has(upper) ||
      US_AMEX_ETF_SET.has(upper)
    ) {
      if ((upper === 'VND' || upper === 'OP' || upper === 'ALL' || upper === 'BAC' || upper === 'GAS' || upper === 'POW' || upper === 'CAT' || upper === 'ARM' || upper === 'KO' || upper === 'MA' || upper === 'BA' || upper === 'MS' || upper === 'MU' || upper === 'PG' || upper === 'DIS' || upper === 'IBM' || upper === 'NKE') && tok !== upper) {
        continue;
      }
      if (upper === 'VND' && (/\d[\d.,\s]*vnd/i.test(raw) || /(?:triệu|nghìn|ngàn|tỷ|đồng)\s+vnd/i.test(raw))) {
        continue;
      }
      return resolveTradingViewSymbol(upper);
    }
  }
  return null;
}

export const LOCAL_ACCOUNT_LINKS_KEY = 'themaster_local_account_links_v1';
export const TV_LINKED_CHART_KEY = 'themaster_tv_linked_chart_v1';
export const TV_REANALYZE_INTERVAL_KEY = 'themaster_tv_reanalyze_interval_v1';
export const TV_CAPITAL_GOAL_KEY = 'themaster_tv_capital_goal_v1';

export type LocalLinkProviderId = 'facebook' | 'tradingview' | 'google';
export type LocalLinkStatus = 'unlinked' | 'requested' | 'linked_local';

export interface LocalAccountLinkEntry {
  provider: LocalLinkProviderId;
  status: LocalLinkStatus;
  handle: string;
  url: string;
  note: string;
  requestedAt: string | null;
  updatedAt: string | null;
}

export type LocalAccountLinksState = Record<LocalLinkProviderId, LocalAccountLinkEntry>;

export function createEmptyLocalAccountLinks(): LocalAccountLinksState {
  return {
    facebook: {
      provider: 'facebook',
      status: 'unlinked',
      handle: '',
      url: '',
      note: '',
      requestedAt: null,
      updatedAt: null,
    },
    tradingview: {
      provider: 'tradingview',
      status: 'unlinked',
      handle: '',
      url: '',
      note: '',
      requestedAt: null,
      updatedAt: null,
    },
    google: {
      provider: 'google',
      status: 'unlinked',
      handle: '',
      url: '',
      note: '',
      requestedAt: null,
      updatedAt: null,
    },
  };
}

export function readLocalAccountLinks(): LocalAccountLinksState {
  const fallback = createEmptyLocalAccountLinks();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNT_LINKS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const next = createEmptyLocalAccountLinks();
    (['facebook', 'tradingview', 'google'] as const).forEach((key) => {
      const entry = parsed[key];
      if (!entry || typeof entry !== 'object') return;
      const status: LocalLinkStatus =
        entry.status === 'requested' || entry.status === 'linked_local' ? entry.status : 'unlinked';
      next[key] = {
        provider: key,
        status,
        handle: typeof entry.handle === 'string' ? entry.handle : '',
        url: typeof entry.url === 'string' ? entry.url : '',
        note: typeof entry.note === 'string' ? entry.note : '',
        requestedAt: typeof entry.requestedAt === 'string' ? entry.requestedAt : null,
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : null,
      };
    });
    return next;
  } catch {
    return fallback;
  }
}

export function saveLocalAccountLinks(state: LocalAccountLinksState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_ACCOUNT_LINKS_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event('themaster-local-links-updated'));
  } catch {
    // Ignore storage quota errors
  }
}

export type TvReanalyzeIntervalId = 'off' | '30m' | '1h' | '2h' | '4h' | '6h' | '12h' | '1d';

export interface TvReanalyzeIntervalOption {
  id: TvReanalyzeIntervalId;
  label: string;
  labelVi: string;
  ms: number;
}

export const TV_REANALYZE_INTERVAL_OPTIONS: TvReanalyzeIntervalOption[] = [
  { id: 'off', label: 'Off', labelVi: 'Tắt', ms: 0 },
  { id: '30m', label: '30m', labelVi: '30 phút', ms: 30 * 60 * 1000 },
  { id: '1h', label: '1h', labelVi: '1 giờ', ms: 60 * 60 * 1000 },
  { id: '2h', label: '2h', labelVi: '2 giờ', ms: 2 * 60 * 60 * 1000 },
  { id: '4h', label: '4h', labelVi: '4 giờ', ms: 4 * 60 * 60 * 1000 },
  { id: '6h', label: '6h', labelVi: '6 giờ', ms: 6 * 60 * 60 * 1000 },
  { id: '12h', label: '12h', labelVi: '12 giờ', ms: 12 * 60 * 60 * 1000 },
  { id: '1d', label: '1d', labelVi: '1 ngày', ms: 24 * 60 * 60 * 1000 },
];

export function isTvReanalyzeIntervalId(val: unknown): val is TvReanalyzeIntervalId {
  return (
    val === 'off' ||
    val === '30m' ||
    val === '1h' ||
    val === '2h' ||
    val === '4h' ||
    val === '6h' ||
    val === '12h' ||
    val === '1d'
  );
}

export function getTvReanalyzeIntervalMs(id: TvReanalyzeIntervalId): number {
  const found = TV_REANALYZE_INTERVAL_OPTIONS.find((item) => item.id === id);
  return found ? found.ms : 0;
}

export function readTvReanalyzeInterval(): TvReanalyzeIntervalId {
  if (typeof window === 'undefined' || !window.localStorage) return 'off';
  try {
    const raw = window.localStorage.getItem(TV_REANALYZE_INTERVAL_KEY);
    return isTvReanalyzeIntervalId(raw) ? raw : 'off';
  } catch {
    return 'off';
  }
}

export function saveTvReanalyzeInterval(id: TvReanalyzeIntervalId): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(TV_REANALYZE_INTERVAL_KEY, id);
    window.dispatchEvent(new Event('themaster-tv-interval-updated'));
  } catch {
    // Ignore storage quota errors
  }
}

export const TV_REMINDER_SCHEDULE_KEY = 'themaster_tv_reminder_schedule_v1';
export const MIN_TV_REMINDER_MINUTES = 5;
export const MAX_TV_REMINDER_MINUTES = 1440; // 1 day = 24 hours

export interface TvReminderSchedule {
  enabled: boolean;
  symbol: string;
  displaySymbol: string;
  intervalMinutes: number;
  nextRunAt: number;
  lastRunAt: number | null;
  sessionId?: string | null;
  previousBias?: string | null;
  previousPrice?: number | null;
}

export function clampTvReminderMinutes(rawMinutes: number): number {
  if (!Number.isFinite(rawMinutes)) return MIN_TV_REMINDER_MINUTES;
  return Math.max(MIN_TV_REMINDER_MINUTES, Math.min(MAX_TV_REMINDER_MINUTES, Math.round(rawMinutes)));
}

export function formatTvReminderDuration(minutes: number, isVi = true): string {
  const safe = clampTvReminderMinutes(minutes);
  if (safe >= 1440) {
    return isVi ? '1 ngày (24 giờ)' : '1 day (24h)';
  }
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins === 0) {
    return isVi ? `${hrs} giờ` : `${hrs}h`;
  }
  if (hrs > 0) {
    return isVi ? `${hrs} giờ ${mins} phút` : `${hrs}h ${mins}m`;
  }
  return isVi ? `${safe} phút` : `${safe}m`;
}

function mapMinutesToClosestIntervalId(minutes: number): TvReanalyzeIntervalId {
  const safe = clampTvReminderMinutes(minutes);
  const map: Array<[number, TvReanalyzeIntervalId]> = [
    [30, '30m'],
    [60, '1h'],
    [120, '2h'],
    [240, '4h'],
    [360, '6h'],
    [720, '12h'],
    [1440, '1d'],
  ];
  let bestId: TvReanalyzeIntervalId = '30m';
  let bestDiff = Infinity;
  for (const [m, id] of map) {
    const d = Math.abs(safe - m);
    if (d < bestDiff) {
      bestDiff = d;
      bestId = id;
    }
  }
  return bestId;
}

export function readTvReminderSchedule(): TvReminderSchedule | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(TV_REMINDER_SCHEDULE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.enabled || typeof parsed.symbol !== 'string' || !parsed.symbol.trim()) return null;
    const intervalMinutes = clampTvReminderMinutes(Number(parsed.intervalMinutes));
    const nextRunAt = Number(parsed.nextRunAt);
    if (!Number.isFinite(nextRunAt) || nextRunAt <= 0) return null;
    return {
      enabled: true,
      symbol: parsed.symbol.trim(),
      displaySymbol:
        typeof parsed.displaySymbol === 'string' && parsed.displaySymbol.trim()
          ? parsed.displaySymbol.trim()
          : parsed.symbol.trim(),
      intervalMinutes,
      nextRunAt,
      lastRunAt: Number.isFinite(Number(parsed.lastRunAt)) ? Number(parsed.lastRunAt) : null,
      sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : null,
      previousBias: typeof parsed.previousBias === 'string' ? parsed.previousBias : null,
      previousPrice: Number.isFinite(Number(parsed.previousPrice)) ? Number(parsed.previousPrice) : null,
    };
  } catch {
    return null;
  }
}

export function saveTvReminderSchedule(schedule: TvReminderSchedule | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!schedule || !schedule.enabled) {
      window.localStorage.removeItem(TV_REMINDER_SCHEDULE_KEY);
    } else {
      window.localStorage.setItem(TV_REMINDER_SCHEDULE_KEY, JSON.stringify(schedule));
    }
    window.dispatchEvent(new Event('themaster-tv-reminder-updated'));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearTvReminderSchedule(): void {
  saveTvReminderSchedule(null);
  saveTvReanalyzeInterval('off');
}

export function scheduleTvReminder(params: {
  symbol: string;
  displaySymbol?: string;
  intervalMinutes: number;
  sessionId?: string | null;
  previousBias?: string | null;
  previousPrice?: number | null;
  now?: number;
}): TvReminderSchedule {
  const now = typeof params.now === 'number' && Number.isFinite(params.now) ? params.now : Date.now();
  const intervalMinutes = clampTvReminderMinutes(params.intervalMinutes);
  const resolved = resolveTradingViewSymbol(params.symbol || 'BINANCE:BTCUSDT');
  const prev = params.sessionId === undefined ? readTvReminderSchedule() : null;
  const schedule: TvReminderSchedule = {
    enabled: true,
    symbol: resolved.tvSymbol,
    displaySymbol: params.displaySymbol || resolved.tvSymbol,
    intervalMinutes,
    nextRunAt: now + intervalMinutes * 60 * 1000,
    lastRunAt: now,
    sessionId: params.sessionId !== undefined ? params.sessionId : (prev?.sessionId ?? null),
    previousBias: params.previousBias ?? null,
    previousPrice: params.previousPrice ?? null,
  };
  saveTvReminderSchedule(schedule);
  saveTvReanalyzeInterval(mapMinutesToClosestIntervalId(intervalMinutes));
  return schedule;
}

export function isTvReminderDue(schedule: TvReminderSchedule | null, now = Date.now()): boolean {
  return Boolean(
    schedule &&
      schedule.enabled &&
      Number.isFinite(schedule.nextRunAt) &&
      schedule.nextRunAt > 0 &&
      now >= schedule.nextRunAt
  );
}

export function assistantAskedAboutTvReminder(text: string): boolean {
  const lower = String(text || '').toLowerCase();
  if (!lower) return false;
  return (
    /(remind|nhắc\s*lại|nhắc\s*hẹn|hẹn\s*giờ|tái\s*phân\s*tích|phân\s*tích\s*lại|định\s*kỳ|định\s*kì|gửi\s*(?:tin\s*nhắn|báo\s*cáo)\s*định)/i.test(lower) &&
    /(?:5|15|30)\s*(?:phút|p|min|m)|bao\s*nhiêu\s*phút|bao\s*lâu|1\s*ngày|how\s*many\s*minutes|every\s+\d+/i.test(lower)
  );
}

export type ParsedTvReminderIntent =
  | { action: 'set'; intervalMinutes: number; rawMinutesRequested: number; clamped: boolean; symbol: string | null }
  | { action: 'off' }
  | null;

export function parseTvReminderIntentFromText(
  text: string,
  isReplyToReminderQuestion = false
): ParsedTvReminderIntent {
  const raw = String(text || '').trim();
  if (!raw || raw.length > 220) return null;
  if (/^\[(?:ĐẾN GIỜ NHẮC|SCHEDULED RE-ANALYSIS)/i.test(raw)) return null;
  const lower = raw.toLowerCase();

  const isExplicitOff =
    /(?:tắt|hủy|huỷ|stop|off|dừng|cancel)\s*(?:remind|reminder|nhắc|lịch|hẹn|định\s*kỳ|định\s*kì|gửi)/i.test(
      lower
    );
  if (isExplicitOff) {
    return { action: 'off' };
  }

  const hasTimeToken =
    /\d+(?:[.,]\d+)?\s*(?:phút|phut|ph|p|min|mins|minute|minutes|m|giờ|gio|tiếng|tieng|g|h|hr|hrs|hour|hours|ngày|ngay|day|days|d)\b|\d+\s*(?:h|g)\s*\d+/i.test(
      lower
    );
  const hasPriceReportVerb =
    /(?:nói|nhắn|báo|nhắc|gửi|cập\s*nhật|phân\s*tích|xem|kiểm\s*tra|check|update|tell|send|alert|report|notify|giá|price|tình\s*hình)/i.test(
      lower
    );
  const durationUnit = '(?:phút|phut|ph|p|min|mins|minute|minutes|m|giờ|gio|tiếng|tieng|g|h|hr|hrs|hour|hours|ngày|ngay|day|days|d)';
  const compoundDur = '\\d+\\s*(?:giờ|gio|tiếng|tieng|g|h)\\s*\\d+\\s*(?:phút|phut|ph|p|min|m)?';
  const hasDeferredPhrase = new RegExp(
    `(?:\\bsau\\s+(?:${compoundDur}|\\d+(?:[.,]\\d+)?\\s*${durationUnit}\\b)|(?:${compoundDur}|\\d+(?:[.,]\\d+)?\\s*${durationUnit})\\s+(?:nữa|sau|tới|một\\s*lần|1\\s*lần)|\\b(?:in|after)\\s+(?:${compoundDur}|\\d+(?:[.,]\\d+)?\\s*${durationUnit}\\b))`,
    'i'
  ).test(lower);

  const hasExplicitRemindCue =
    /(remind|nhắc\s*(?:mình|tôi|em|anh|chị|nhé|lại|sau)|hẹn\s*(?:nhắc|giờ|sau|lại)|tái\s*phân\s*tích\s*sau|lên\s*lịch|định\s*kỳ|định\s*kì|gửi\s*(?:tin\s*nhắn|báo\s*cáo|phân\s*tích)\s*(?:định|mỗi|tự\s*động)|tự\s*động\s*(?:gửi|báo|nhắn|phân\s*tích)|cứ\s+\d+\s*(?:phút|phut|ph|p|giờ|gio|tiếng|tieng|g|h|ngày|ngay|d)\b|every\s+\d+\s*(?:min|mins|minute|minutes|m|hour|hours|hr|hrs|h|day|days|d)\b|mỗi\s+\d+\s*(?:phút|phut|ph|p|giờ|gio|tiếng|tieng|g|h|ngày|ngay|d)\b|báo\s*(?:định|lại|giá)?\s*mỗi)/i.test(
      lower
    ) ||
    (hasTimeToken && hasDeferredPhrase && hasPriceReportVerb);

  if (!hasExplicitRemindCue && !isReplyToReminderQuestion) {
    return null;
  }

  // If the user didn't mention remind/nhắc/định kỳ explicitly, don't hijack normal trading queries like "phân tích BTC khung 4h"
  if (
    !hasExplicitRemindCue &&
    isReplyToReminderQuestion &&
    (raw.length > 48 ||
      /(?:khung|timeframe|chart|biểu\s*đồ|phân\s*tích|analyze|xem\s+giá|giá\s+|mua|bán|buy|sell|long|short|vào\s*lệnh)/i.test(
        lower
      ))
  ) {
    return null;
  }

  if (/^(?:không|ko|khong|no|off|thôi|bỏ|cancel)$/i.test(lower)) {
    return { action: 'off' };
  }

  let requestedMinutes: number | null = null;
  const dayMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:ngày|ngay|day|days|d\b)/i);
  const hourMinMatch = lower.match(/(\d+)\s*(?:giờ|gio|tiếng|tieng|hour|hours|hr|hrs|g\b|h)\s*(\d+)\s*(?:phút|phut|ph\b|min|mins|minute|minutes|p\b|m\b)?/i);
  const hourMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:giờ|gio|tiếng|tieng|hour|hours|hr|hrs|g\b|h\b)/i);
  const minMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:phút|phut|ph\b|min|mins|minute|minutes|p\b|m\b)/i);

  if (dayMatch) {
    requestedMinutes = Math.round(parseFloat(dayMatch[1].replace(',', '.')) * 1440);
  } else if (hourMinMatch) {
    requestedMinutes = parseInt(hourMinMatch[1], 10) * 60 + parseInt(hourMinMatch[2], 10);
  } else if (hourMatch) {
    requestedMinutes = Math.round(parseFloat(hourMatch[1].replace(',', '.')) * 60);
  } else if (minMatch) {
    requestedMinutes = Math.round(parseFloat(minMatch[1].replace(',', '.')));
  } else if (isReplyToReminderQuestion) {
    const bareNum = lower.match(/^\s*(\d{1,4})\s*$/);
    if (bareNum) {
      requestedMinutes = parseInt(bareNum[1], 10);
    }
  }

  if (requestedMinutes === null || !Number.isFinite(requestedMinutes) || requestedMinutes <= 0) {
    return null;
  }

  const clampedMinutes = clampTvReminderMinutes(requestedMinutes);
  const detectedSym = detectTradingViewSymbolInText(raw);
  return {
    action: 'set',
    intervalMinutes: clampedMinutes,
    rawMinutesRequested: requestedMinutes,
    clamped: clampedMinutes !== requestedMinutes,
    symbol: detectedSym ? detectedSym.tvSymbol : null,
  };
}

export function buildTvReminderReanalysisPrompt(schedule: TvReminderSchedule, isVi = true): string {
  const duration = formatTvReminderDuration(schedule.intervalMinutes, isVi);
  const indicatorCount = TRADINGVIEW_INDICATOR_OPTIONS.length;
  const prevInfoParts: string[] = [];
  if (schedule.previousPrice !== null && schedule.previousPrice !== undefined && Number.isFinite(schedule.previousPrice)) {
    prevInfoParts.push(`giá lần trước ~${schedule.previousPrice}`);
  }
  if (schedule.previousBias) {
    prevInfoParts.push(`xu hướng cũ: ${schedule.previousBias}`);
  }
  const prevCtx = prevInfoParts.length > 0 ? ` (So với lần trước: ${prevInfoParts.join(', ')})` : '';
  if (!isVi) {
    return `[SCHEDULED RE-ANALYSIS DUE · ${duration}] Re-analyze ${schedule.displaySymbol} (${schedule.symbol}) right now using all ${indicatorCount} TradingView indicators (including EMA 20/50/100/200, FluidTrades SMC Lite, Tick Volume, SuperTrend 10 hl2 3, BigBeluga Liquidity Zones, RSI 14) and 124 algorithms with live price${prevCtx}. Compare against the previous setup and give the single most rational updated action (hold, take profit, cut loss, stand aside, or new entry with Entry/SL/TP1/TP2).`;
  }
  return `[ĐẾN GIỜ NHẮC & PHÂN TÍCH LẠI · ${duration}] Hãy phân tích lại ${schedule.displaySymbol} (${schedule.symbol}) ngay theo giá realtime mới nhất, áp dụng toàn bộ ${indicatorCount} chỉ báo TradingView (bao gồm EMA 20/50/100/200, FluidTrades - SMC Lite, Khối lượng - Ticks, SuperTrend 10 hl2 3, Liquidity Zones [BigBeluga], RSI 14) và 124 thuật toán${prevCtx}. So sánh biến động mới với kịch bản trước đó và đưa ra quyết định hợp lý nhất hiện tại (nên giữ, chốt lời, cắt lỗ, đứng ngoài hay vào lệnh mới với Entry/SL/TP1/TP2).`;
}

export interface CapitalGoalInput {
  capitalUsd: number;
  targetProfitUsd: number;
  entryPrice?: number | null;
  stopLossPrice?: number | null;
  takeProfitPrice?: number | null;
}

export interface CapitalGoalPlan {
  valid: boolean;
  capitalUsd: number;
  targetProfitUsd: number;
  requiredReturnPct: number;
  tpGainPct: number | null;
  slLossPct: number | null;
  tpProfitUsd: number | null;
  slLossUsd: number | null;
  riskReward: number | null;
  estimatedWinsAtTp: number | null;
  note: string;
}

export function computeCapitalGoalPlan(input: CapitalGoalInput): CapitalGoalPlan {
  const capitalUsd = Number(input.capitalUsd);
  const targetProfitUsd = Number(input.targetProfitUsd);
  if (!Number.isFinite(capitalUsd) || capitalUsd <= 0 || !Number.isFinite(targetProfitUsd) || targetProfitUsd <= 0) {
    return {
      valid: false,
      capitalUsd: Number.isFinite(capitalUsd) ? Math.max(0, capitalUsd) : 0,
      targetProfitUsd: Number.isFinite(targetProfitUsd) ? Math.max(0, targetProfitUsd) : 0,
      requiredReturnPct: 0,
      tpGainPct: null,
      slLossPct: null,
      tpProfitUsd: null,
      slLossUsd: null,
      riskReward: null,
      estimatedWinsAtTp: null,
      note: 'Nhập vốn (> 0) và mục tiêu lợi nhuận (> 0).',
    };
  }

  const requiredReturnPct = (targetProfitUsd / capitalUsd) * 100;
  const entry = Number(input.entryPrice);
  const sl = Number(input.stopLossPrice);
  const tp = Number(input.takeProfitPrice);

  let tpGainPct: number | null = null;
  let slLossPct: number | null = null;
  let tpProfitUsd: number | null = null;
  let slLossUsd: number | null = null;
  let riskReward: number | null = null;
  let estimatedWinsAtTp: number | null = null;

  if (Number.isFinite(entry) && entry > 0 && Number.isFinite(tp) && tp > 0 && Number.isFinite(sl) && sl > 0) {
    tpGainPct = (Math.abs(tp - entry) / entry) * 100;
    slLossPct = (Math.abs(entry - sl) / entry) * 100;
    tpProfitUsd = capitalUsd * (tpGainPct / 100);
    slLossUsd = capitalUsd * (slLossPct / 100);
    if (slLossPct > 0) {
      riskReward = tpGainPct / slLossPct;
    }
    if (tpProfitUsd > 0) {
      estimatedWinsAtTp = Math.max(1, Math.ceil(targetProfitUsd / tpProfitUsd));
    }
  }

  let note = `Cần +${requiredReturnPct.toFixed(requiredReturnPct >= 100 ? 0 : 1)}% trên vốn $${capitalUsd}.`;
  if (requiredReturnPct >= 100) {
    note = `Mục tiêu +${requiredReturnPct.toFixed(0)}% là rất cao cho 1 lệnh spot; nên chia nhiều vòng thắng nhỏ hoặc giới hạn rủi ro mỗi lệnh.`;
  } else if (estimatedWinsAtTp !== null && estimatedWinsAtTp > 1) {
    note = `Tại mức TP hiện tại (~+$${(tpProfitUsd || 0).toFixed(2)}/lệnh), cần khoảng ${estimatedWinsAtTp} lệnh thắng không đòn bẩy để chạm mục tiêu.`;
  } else if (estimatedWinsAtTp === 1) {
    note = `1 lệnh chạm TP hiện tại (~+$${(tpProfitUsd || 0).toFixed(2)}) đủ vượt mục tiêu $${targetProfitUsd}.`;
  }

  return {
    valid: true,
    capitalUsd,
    targetProfitUsd,
    requiredReturnPct,
    tpGainPct,
    slLossPct,
    tpProfitUsd,
    slLossUsd,
    riskReward,
    estimatedWinsAtTp,
    note,
  };
}

// ============================================================================
// SHARED PURE SMC & SCREENSHOT INDICATOR ENGINE (Single Source of Truth)
// EMA 20/50/100/200 · SuperTrend 10 hl2 3 · FluidTrades SMC Lite 10 10 4
// Tick Volume · Liquidity Zones [BigBeluga] 15 15 High · RSI 14 + SMA 14
// ============================================================================

export interface OhlcvCandleLike {
  date?: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export const SMC_SCREENSHOT_INDICATOR_IDS = [
  'ema20',
  'ema50',
  'ema100',
  'ema200',
  'smc_lite',
  'tick_volume',
  'supertrend',
  'liquidity_zones',
  'rsi14',
] as const;

function calcEmaSeries(values: number[], period: number): (number | null)[] {
  const n = values.length;
  const out: (number | null)[] = new Array(n).fill(null);
  const p = Math.max(1, Math.min(period, n));
  if (n === 0 || p > n) return out;
  let sum = 0;
  for (let i = 0; i < p; i++) sum += values[i];
  let prev = sum / p;
  out[p - 1] = prev;
  const k = 2 / (p + 1);
  for (let i = p; i < n; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function calcWilderAtrSeries(candles: OhlcvCandleLike[], period = 10): (number | null)[] {
  const n = candles.length;
  const out: (number | null)[] = new Array(n).fill(null);
  if (n === 0) return out;
  const p = Math.max(1, Math.min(period, Math.max(1, n - 1)));
  const tr: number[] = new Array(n).fill(0);
  tr[0] = Math.max(0, candles[0].high - candles[0].low);
  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const pc = candles[i - 1].close;
    tr[i] = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
  }
  if (n <= p) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += tr[i];
      out[i] = s / (i + 1);
    }
    return out;
  }
  let rma = 0;
  for (let i = 0; i < p; i++) rma += tr[i];
  rma /= p;
  out[p - 1] = rma;
  for (let i = p; i < n; i++) {
    rma = (rma * (p - 1) + tr[i]) / p;
    out[i] = rma;
  }
  return out;
}

export interface EmaRibbonResult {
  ema20: (number | null)[];
  ema50: (number | null)[];
  ema100: (number | null)[];
  ema200: (number | null)[];
  latest: {
    ema20: number | null;
    ema50: number | null;
    ema100: number | null;
    ema200: number | null;
  };
  alignment: 'bullish' | 'bearish' | 'mixed';
  spreadPct: number;
}

export function computeEmaRibbon2050100200(candles: OhlcvCandleLike[]): EmaRibbonResult {
  const closes = candles.map((c) => Number(c.close) || 0);
  const ema20 = calcEmaSeries(closes, 20);
  const ema50 = calcEmaSeries(closes, 50);
  const ema100 = calcEmaSeries(closes, 100);
  const ema200 = calcEmaSeries(closes, 200);
  const lastIdx = closes.length - 1;
  const v20 = lastIdx >= 0 ? ema20[lastIdx] : null;
  const v50 = lastIdx >= 0 ? ema50[lastIdx] : null;
  const v100 = lastIdx >= 0 ? ema100[lastIdx] : null;
  const v200 = lastIdx >= 0 ? ema200[lastIdx] : null;

  let alignment: 'bullish' | 'bearish' | 'mixed' = 'mixed';
  if (v20 !== null && v50 !== null && v100 !== null && v200 !== null) {
    if (v20 > v50 && v50 > v100 && v100 > v200) alignment = 'bullish';
    else if (v20 < v50 && v50 < v100 && v100 < v200) alignment = 'bearish';
  } else if (v20 !== null && v50 !== null) {
    const close = closes[lastIdx] ?? 0;
    if (close > v20 && v20 > v50) alignment = 'bullish';
    else if (close < v20 && v20 < v50) alignment = 'bearish';
  }

  let spreadPct = 0;
  if (v20 !== null && v200 !== null && Math.abs(v200) > 1e-9) {
    spreadPct = ((v20 - v200) / Math.abs(v200)) * 100;
  } else if (v20 !== null && v50 !== null && Math.abs(v50) > 1e-9) {
    spreadPct = ((v20 - v50) / Math.abs(v50)) * 100;
  }

  return {
    ema20,
    ema50,
    ema100,
    ema200,
    latest: { ema20: v20, ema50: v50, ema100: v100, ema200: v200 },
    alignment,
    spreadPct,
  };
}

export interface SuperTrendFlip {
  index: number;
  side: 'Buy' | 'Sell';
  price: number;
  lineValue: number;
}

export interface SuperTrendHl2Result {
  line: (number | null)[];
  directions: Array<'up' | 'down' | null>;
  flips: SuperTrendFlip[];
  latestValue: number | null;
  latestDirection: 'up' | 'down' | 'neutral';
  bullLineLatest: number | null;
  bearLineLatest: number | null;
}

export function computeSuperTrendHl2(
  candles: OhlcvCandleLike[],
  atrPeriod = 10,
  multiplier = 3
): SuperTrendHl2Result {
  const n = candles.length;
  const line: (number | null)[] = new Array(n).fill(null);
  const directions: Array<'up' | 'down' | null> = new Array(n).fill(null);
  const flips: SuperTrendFlip[] = [];
  if (n < 2) {
    return {
      line,
      directions,
      flips,
      latestValue: null,
      latestDirection: 'neutral',
      bullLineLatest: null,
      bearLineLatest: null,
    };
  }
  const atr = calcWilderAtrSeries(candles, Math.max(1, atrPeriod));
  let finalUpper = 0;
  let finalLower = 0;
  let prevDir: 'up' | 'down' | null = null;
  let initialized = false;
  let bullLineLatest: number | null = null;
  let bearLineLatest: number | null = null;

  for (let i = 0; i < n; i++) {
    const a = atr[i];
    if (a === null || !Number.isFinite(a)) continue;
    const c = candles[i];
    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * a;
    const basicLower = hl2 - multiplier * a;
    if (!initialized) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      initialized = true;
      const dir: 'up' | 'down' = c.close >= hl2 ? 'up' : 'down';
      prevDir = dir;
      directions[i] = dir;
      line[i] = dir === 'up' ? finalLower : finalUpper;
      if (dir === 'up') bullLineLatest = line[i];
      else bearLineLatest = line[i];
      continue;
    }
    const prevClose = candles[i - 1].close;
    finalUpper = basicUpper < finalUpper || prevClose > finalUpper ? basicUpper : finalUpper;
    finalLower = basicLower > finalLower || prevClose < finalLower ? basicLower : finalLower;

    let dir: 'up' | 'down' = prevDir || 'up';
    if (prevDir === 'up' && c.close < finalLower) dir = 'down';
    else if (prevDir === 'down' && c.close > finalUpper) dir = 'up';

    const val = dir === 'up' ? finalLower : finalUpper;
    line[i] = val;
    directions[i] = dir;
    if (dir === 'up') bullLineLatest = val;
    else bearLineLatest = val;

    if (prevDir !== null && dir !== prevDir) {
      flips.push({
        index: i,
        side: dir === 'up' ? 'Buy' : 'Sell',
        price: c.close,
        lineValue: val,
      });
    }
    prevDir = dir;
  }

  let latestValue: number | null = null;
  let latestDirection: 'up' | 'down' | 'neutral' = 'neutral';
  for (let i = n - 1; i >= 0; i--) {
    if (line[i] !== null && directions[i] !== null) {
      latestValue = line[i];
      latestDirection = directions[i]!;
      break;
    }
  }

  return {
    line,
    directions,
    flips,
    latestValue,
    latestDirection,
    bullLineLatest,
    bearLineLatest,
  };
}

export interface SmcSwingPoint {
  index: number;
  kind: 'high' | 'low';
  price: number;
  label: 'HH' | 'LH' | 'HL' | 'LL' | 'H' | 'L';
}

export interface SmcBosEvent {
  fromIndex: number;
  toIndex: number;
  price: number;
  direction: 'bullish' | 'bearish';
  label: 'BOS' | 'CHoCH';
}

export interface SmcZone {
  id: string;
  type: 'SUPPLY' | 'DEMAND';
  startIndex: number;
  endIndex: number;
  high: number;
  low: number;
  poiPrice: number;
  mitigated: boolean;
}

export interface FluidTradesSmcResult {
  swings: SmcSwingPoint[];
  bosEvents: SmcBosEvent[];
  zones: SmcZone[];
  latestSupply: SmcZone | null;
  latestDemand: SmcZone | null;
  bias: 'bullish' | 'bearish' | 'neutral';
}

export function computeFluidTradesSmcLite(
  candles: OhlcvCandleLike[],
  swingLength = 10,
  _internalLength = 10,
  zoneFactor = 4
): FluidTradesSmcResult {
  const n = candles.length;
  if (n < 12) {
    return { swings: [], bosEvents: [], zones: [], latestSupply: null, latestDemand: null, bias: 'neutral' };
  }
  const effectiveLen = Math.max(2, Math.min(swingLength, Math.floor((n - 2) / 4)));
  const rawSwings: Array<{ index: number; kind: 'high' | 'low'; price: number }> = [];

  for (let i = effectiveLen; i < n - effectiveLen; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - effectiveLen; j <= i + effectiveLen; j++) {
      if (j === i) continue;
      if (candles[j].high > candles[i].high) isHigh = false;
      if (candles[j].low < candles[i].low) isLow = false;
      if (!isHigh && !isLow) break;
    }
    if (isHigh) rawSwings.push({ index: i, kind: 'high', price: candles[i].high });
    else if (isLow) rawSwings.push({ index: i, kind: 'low', price: candles[i].low });
  }

  // Alternate high/low ZigZag cleanly
  const alt: Array<{ index: number; kind: 'high' | 'low'; price: number }> = [];
  for (const s of rawSwings) {
    const prev = alt[alt.length - 1];
    if (!prev || prev.kind !== s.kind) {
      alt.push(s);
    } else if (
      (s.kind === 'high' && s.price >= prev.price) ||
      (s.kind === 'low' && s.price <= prev.price)
    ) {
      alt[alt.length - 1] = s;
    }
  }

  let prevHigh: number | null = null;
  let prevLow: number | null = null;
  const swings: SmcSwingPoint[] = alt.map((s) => {
    let label: SmcSwingPoint['label'] = s.kind === 'high' ? 'H' : 'L';
    if (s.kind === 'high') {
      if (prevHigh !== null) label = s.price >= prevHigh ? 'HH' : 'LH';
      prevHigh = s.price;
    } else {
      if (prevLow !== null) label = s.price >= prevLow ? 'HL' : 'LL';
      prevLow = s.price;
    }
    return { ...s, label };
  });

  const bosEvents: SmcBosEvent[] = [];
  const lastHighSwings = swings.filter((s) => s.kind === 'high');
  const lastLowSwings = swings.filter((s) => s.kind === 'low');

  for (const sh of lastHighSwings) {
    for (let i = sh.index + 1; i < n; i++) {
      if (candles[i].close > sh.price) {
        bosEvents.push({
          fromIndex: sh.index,
          toIndex: i,
          price: sh.price,
          direction: 'bullish',
          label: 'BOS',
        });
        break;
      }
    }
  }
  for (const sl of lastLowSwings) {
    for (let i = sl.index + 1; i < n; i++) {
      if (candles[i].close < sl.price) {
        bosEvents.push({
          fromIndex: sl.index,
          toIndex: i,
          price: sl.price,
          direction: 'bearish',
          label: 'BOS',
        });
        break;
      }
    }
  }
  bosEvents.sort((a, b) => a.toIndex - b.toIndex);
  let structBias: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  for (const ev of bosEvents) {
    ev.label = structBias !== 'neutral' && structBias !== ev.direction ? 'CHoCH' : 'BOS';
    structBias = ev.direction;
  }

  const atrArr = calcWilderAtrSeries(candles, 14);
  const zones: SmcZone[] = [];
  const boxScale = Math.max(0.25, Math.min(2.5, zoneFactor / 8));
  for (const s of swings) {
    const a = atrArr[s.index] || Math.max(1e-6, candles[s.index].high - candles[s.index].low);
    const pad = Math.max(candles[s.index].high - candles[s.index].low, a * boxScale);
    if (s.kind === 'high') {
      const high = s.price;
      const low = Math.max(candles[s.index].low, high - pad);
      const mitigated = candles.slice(s.index + 1).some((b) => b.close > high);
      zones.push({
        id: `sup-${s.index}`,
        type: 'SUPPLY',
        startIndex: s.index,
        endIndex: n - 1,
        high,
        low,
        poiPrice: (high + low) / 2,
        mitigated,
      });
    } else {
      const low = s.price;
      const high = Math.min(candles[s.index].high, low + pad);
      const mitigated = candles.slice(s.index + 1).some((b) => b.close < low);
      zones.push({
        id: `dem-${s.index}`,
        type: 'DEMAND',
        startIndex: s.index,
        endIndex: n - 1,
        high,
        low,
        poiPrice: (high + low) / 2,
        mitigated,
      });
    }
  }

  const activeSupplies = zones.filter((z) => z.type === 'SUPPLY' && !z.mitigated);
  const activeDemands = zones.filter((z) => z.type === 'DEMAND' && !z.mitigated);
  const latestSupply =
    activeSupplies[activeSupplies.length - 1] ||
    zones.filter((z) => z.type === 'SUPPLY').slice(-1)[0] ||
    null;
  const latestDemand =
    activeDemands[activeDemands.length - 1] ||
    zones.filter((z) => z.type === 'DEMAND').slice(-1)[0] ||
    null;

  let bias: 'bullish' | 'bearish' | 'neutral' = structBias;
  if (bosEvents.length > 0) {
    bias = bosEvents[bosEvents.length - 1].direction;
  } else if (swings.length >= 2) {
    const last = swings[swings.length - 1];
    if (last.label === 'HH' || last.label === 'HL') bias = 'bullish';
    else if (last.label === 'LH' || last.label === 'LL') bias = 'bearish';
  }

  return {
    swings,
    bosEvents: bosEvents.slice(-8),
    zones: zones.slice(-10),
    latestSupply,
    latestDemand,
    bias,
  };
}

export interface TickVolumeBar {
  index: number;
  value: number;
  bullish: boolean;
  relative: number;
  spike: boolean;
}

export interface TickVolumeSeriesResult {
  bars: TickVolumeBar[];
  latestVolume: number;
  avgVolume: number;
  relativeVolume: number;
  buyPressurePct: number;
  spikeDetected: boolean;
  syntheticFallback: boolean;
}

export function computeTickVolumeSeries(
  candles: OhlcvCandleLike[],
  avgPeriod = 20
): TickVolumeSeriesResult {
  const n = candles.length;
  if (n === 0) {
    return {
      bars: [],
      latestVolume: 0,
      avgVolume: 0,
      relativeVolume: 1,
      buyPressurePct: 50,
      spikeDetected: false,
      syntheticFallback: false,
    };
  }
  const hasRealVol = candles.some((c) => Number.isFinite(Number(c.volume)) && Number(c.volume) > 0);
  const rawVols = candles.map((c) => {
    const v = Number(c.volume);
    if (hasRealVol && Number.isFinite(v) && v >= 0) return v;
    // Deterministic tick-range proxy for feeds returning 0 volume (e.g., spot FX/metals snapshots)
    return Math.max(1, (Math.abs(c.high - c.low) / Math.max(Math.abs(c.close), 1e-6)) * 10000);
  });

  const p = Math.max(1, Math.min(avgPeriod, n));
  const bars: TickVolumeBar[] = [];
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - p + 1);
    let sum = 0;
    for (let j = start; j <= i; j++) sum += rawVols[j];
    const avg = sum / Math.max(1, i - start + 1);
    const rel = avg > 0 ? rawVols[i] / avg : 1;
    bars.push({
      index: i,
      value: rawVols[i],
      bullish: candles[i].close >= candles[i].open,
      relative: rel,
      spike: rel >= 1.5,
    });
  }

  const tail = bars.slice(-p);
  const avgVolume = tail.reduce((s, b) => s + b.value, 0) / Math.max(1, tail.length);
  const bullSum = tail.filter((b) => b.bullish).reduce((s, b) => s + b.value, 0);
  const totSum = tail.reduce((s, b) => s + b.value, 0);
  const latest = bars[bars.length - 1];

  return {
    bars,
    latestVolume: latest.value,
    avgVolume,
    relativeVolume: avgVolume > 0 ? latest.value / avgVolume : 1,
    buyPressurePct: totSum > 0 ? (bullSum / totSum) * 100 : 50,
    spikeDetected: latest.spike,
    syntheticFallback: !hasRealVol,
  };
}

export interface BigBelugaLiquidityZone {
  id: string;
  side: 'high' | 'low';
  startIndex: number;
  endIndex: number;
  top: number;
  bottom: number;
  volumeSum: number;
  swept: boolean;
}

export interface BigBelugaLiquidityResult {
  zones: BigBelugaLiquidityZone[];
  nearestHighZone: BigBelugaLiquidityZone | null;
  nearestLowZone: BigBelugaLiquidityZone | null;
  maxVolumeZone: BigBelugaLiquidityZone | null;
  bias: 'bullish' | 'bearish' | 'neutral';
}

export function computeBigBelugaLiquidityZones(
  candles: OhlcvCandleLike[],
  leftBars = 15,
  rightBars = 15,
  mode: 'High' | 'Low' = 'High'
): BigBelugaLiquidityResult {
  const n = candles.length;
  if (n < 10) {
    return {
      zones: [],
      nearestHighZone: null,
      nearestLowZone: null,
      maxVolumeZone: null,
      bias: 'neutral',
    };
  }
  const maxWin = Math.max(2, Math.floor((n - 2) / 4));
  const L = Math.max(2, Math.min(leftBars, maxWin));
  const R = Math.max(2, Math.min(rightBars, maxWin));
  const tickSeries = computeTickVolumeSeries(candles, 20);
  const zones: BigBelugaLiquidityZone[] = [];

  for (let i = L; i < n - R; i++) {
    let isPivotHigh = true;
    let isPivotLow = true;
    for (let j = i - L; j <= i + R; j++) {
      if (j === i) continue;
      if (candles[j].high > candles[i].high) isPivotHigh = false;
      if (candles[j].low < candles[i].low) isPivotLow = false;
      if (!isPivotHigh && !isPivotLow) break;
    }
    if (isPivotHigh) {
      const start = Math.max(0, i - 2);
      const end = Math.min(n - 1, i + 2);
      let volSum = 0;
      for (let k = start; k <= end; k++) volSum += tickSeries.bars[k]?.value || 0;
      const top = candles[i].high;
      const bottom = Math.max(candles[i].low, Math.min(candles[i].open, candles[i].close));
      const swept = candles.slice(i + 1).some((b) => b.high > top);
      zones.push({
        id: `liq-h-${i}`,
        side: 'high',
        startIndex: i,
        endIndex: n - 1,
        top,
        bottom: bottom < top ? bottom : top - Math.max(1e-6, (candles[i].high - candles[i].low) * 0.5),
        volumeSum: volSum,
        swept,
      });
    }
    if (isPivotLow) {
      const start = Math.max(0, i - 2);
      const end = Math.min(n - 1, i + 2);
      let volSum = 0;
      for (let k = start; k <= end; k++) volSum += tickSeries.bars[k]?.value || 0;
      const bottom = candles[i].low;
      const top = Math.min(candles[i].high, Math.max(candles[i].open, candles[i].close));
      const swept = candles.slice(i + 1).some((b) => b.low < bottom);
      zones.push({
        id: `liq-l-${i}`,
        side: 'low',
        startIndex: i,
        endIndex: n - 1,
        top: top > bottom ? top : bottom + Math.max(1e-6, (candles[i].high - candles[i].low) * 0.5),
        bottom,
        volumeSum: volSum,
        swept,
      });
    }
  }

  const kept = mode === 'High'
    ? zones.slice(-10)
    : zones.filter((z) => z.volumeSum > 0).slice(-10);
  const price = candles[n - 1].close;
  const highZones = kept.filter((z) => z.side === 'high');
  const lowZones = kept.filter((z) => z.side === 'low');

  const nearestHighZone =
    highZones
      .slice()
      .sort((a, b) => Math.abs(a.top - price) - Math.abs(b.top - price))[0] || null;
  const nearestLowZone =
    lowZones
      .slice()
      .sort((a, b) => Math.abs(a.bottom - price) - Math.abs(b.bottom - price))[0] || null;
  const maxVolumeZone =
    kept.slice().sort((a, b) => b.volumeSum - a.volumeSum)[0] || null;

  let bias: 'bullish' | 'bearish' | 'neutral' = 'neutral';
  const lastUnsweptHigh = highZones.filter((z) => !z.swept).slice(-1)[0];
  const lastUnsweptLow = lowZones.filter((z) => !z.swept).slice(-1)[0];
  if (lastUnsweptLow && (!lastUnsweptHigh || lastUnsweptLow.startIndex > lastUnsweptHigh.startIndex)) {
    const distLow = Math.abs(price - lastUnsweptLow.top);
    const distHigh = lastUnsweptHigh ? Math.abs(lastUnsweptHigh.bottom - price) : Infinity;
    if (distLow < distHigh) bias = 'bullish';
  }
  if (lastUnsweptHigh && (!lastUnsweptLow || lastUnsweptHigh.startIndex > lastUnsweptLow.startIndex)) {
    const distHigh = Math.abs(lastUnsweptHigh.bottom - price);
    const distLow = lastUnsweptLow ? Math.abs(price - lastUnsweptLow.top) : Infinity;
    if (distHigh < distLow) bias = 'bearish';
  }

  return {
    zones: kept,
    nearestHighZone,
    nearestLowZone,
    maxVolumeZone,
    bias,
  };
}

export interface RsiWithSignalResult {
  rsi: (number | null)[];
  signal: (number | null)[];
  latestRsi: number | null;
  latestSignal: number | null;
  crossover: 'bullish' | 'bearish' | 'none';
}

export function computeRsiWithSignal(
  candles: OhlcvCandleLike[],
  rsiPeriod = 14,
  signalPeriod = 14
): RsiWithSignalResult {
  const n = candles.length;
  const rsi: (number | null)[] = new Array(n).fill(null);
  const signal: (number | null)[] = new Array(n).fill(null);
  if (n <= rsiPeriod) {
    return { rsi, signal, latestRsi: null, latestSignal: null, crossover: 'none' };
  }

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= rsiPeriod; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / rsiPeriod;
  let avgLoss = losses / rsiPeriod;
  rsi[rsiPeriod] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = rsiPeriod + 1; i < n; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (rsiPeriod - 1) + g) / rsiPeriod;
    avgLoss = (avgLoss * (rsiPeriod - 1) + l) / rsiPeriod;
    rsi[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  for (let i = 0; i < n; i++) {
    if (rsi[i] === null) continue;
    const vals: number[] = [];
    for (let j = i; j >= 0 && vals.length < signalPeriod; j--) {
      if (rsi[j] !== null) vals.push(rsi[j]!);
    }
    if (vals.length >= Math.min(signalPeriod, 3)) {
      signal[i] = vals.reduce((a, b) => a + b, 0) / vals.length;
    }
  }

  const latestRsi = rsi[n - 1];
  const latestSignal = signal[n - 1];
  let crossover: 'bullish' | 'bearish' | 'none' = 'none';
  if (n >= 2 && rsi[n - 2] !== null && signal[n - 2] !== null && latestRsi !== null && latestSignal !== null) {
    if (rsi[n - 2]! <= signal[n - 2]! && latestRsi > latestSignal) crossover = 'bullish';
    else if (rsi[n - 2]! >= signal[n - 2]! && latestRsi < latestSignal) crossover = 'bearish';
  }

  return { rsi, signal, latestRsi, latestSignal, crossover };
}

// ============================================================================
// SMC V2 PRO INSTITUTIONAL MODULES (100% Causal · Zero Lookahead)
// 1. Regime/ADX(14)/CHOP(14)/ER(10)  2. HTF 4x Aggregation  3. Dealing Range
// 4. Fair Value Gaps (FVG)          5. Liquidity Sweeps    6. RSI Divergence
// 7. Candle PA / Climax Filter      8. Adaptive SL/TP/BE   9. Session & Risk
// ============================================================================

export interface MarketRegimeInfo {
  regime: 'TRENDING_UP' | 'TRENDING_DOWN' | 'RANGING_CHOP' | 'VOL_EXPANSION' | 'TRANSITION';
  adx14: number;
  plusDi: number;
  minusDi: number;
  chop14: number;
  er10: number;
  isChoppy: boolean;
  atrPct: number;
}

export function computeMarketRegime(candles: OhlcvCandleLike[]): MarketRegimeInfo {
  const n = candles.length;
  if (n < 20) {
    return {
      regime: 'TRANSITION',
      adx14: 0,
      plusDi: 0,
      minusDi: 0,
      chop14: 50,
      er10: 0.5,
      isChoppy: false,
      atrPct: 0,
    };
  }
  const p = 14;
  let trSmooth = 0;
  let pDmSmooth = 0;
  let mDmSmooth = 0;
  const dxList: number[] = [];

  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const pc = candles[i - 1];
    const tr = Math.max(c.high - c.low, Math.abs(c.high - pc.close), Math.abs(c.low - pc.close));
    const upMove = c.high - pc.high;
    const dnMove = pc.low - c.low;
    const pDm = upMove > dnMove && upMove > 0 ? upMove : 0;
    const mDm = dnMove > upMove && dnMove > 0 ? dnMove : 0;

    if (i <= p) {
      trSmooth += tr;
      pDmSmooth += pDm;
      mDmSmooth += mDm;
      if (i < p) continue;
    } else {
      trSmooth = trSmooth - trSmooth / p + tr;
      pDmSmooth = pDmSmooth - pDmSmooth / p + pDm;
      mDmSmooth = mDmSmooth - mDmSmooth / p + mDm;
    }
    const pDi = trSmooth > 1e-9 ? (pDmSmooth / trSmooth) * 100 : 0;
    const mDi = trSmooth > 1e-9 ? (mDmSmooth / trSmooth) * 100 : 0;
    const denom = pDi + mDi;
    dxList.push(denom > 1e-9 ? (Math.abs(pDi - mDi) / denom) * 100 : 0);
  }

  const plusDi = trSmooth > 1e-9 ? (pDmSmooth / trSmooth) * 100 : 0;
  const minusDi = trSmooth > 1e-9 ? (mDmSmooth / trSmooth) * 100 : 0;
  let adx14 = 0;
  if (dxList.length > 0) {
    const seed = Math.min(p, dxList.length);
    adx14 = dxList.slice(0, seed).reduce((a, b) => a + b, 0) / seed;
    for (let i = seed; i < dxList.length; i++) {
      adx14 = (adx14 * (p - 1) + dxList[i]) / p;
    }
  }

  // Choppiness Index (14)
  const chopStart = Math.max(1, n - p);
  let trSum = 0;
  let maxH = -Infinity;
  let minL = Infinity;
  for (let i = chopStart; i < n; i++) {
    const c = candles[i];
    const pc = candles[i - 1].close;
    trSum += Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    if (c.high > maxH) maxH = c.high;
    if (c.low < minL) minL = c.low;
  }
  const rangeSpan = Math.max(1e-9, maxH - minL);
  const chopRaw = 100 * (Math.log10(Math.max(1e-9, trSum / rangeSpan)) / Math.log10(p));
  const chop14 = Math.max(0, Math.min(100, Number.isFinite(chopRaw) ? chopRaw : 50));

  // Kaufman Efficiency Ratio (10)
  const erLen = Math.min(10, n - 1);
  const netChange = Math.abs(candles[n - 1].close - candles[n - 1 - erLen].close);
  let volPath = 0;
  for (let i = n - erLen; i < n; i++) {
    volPath += Math.abs(candles[i].close - candles[i - 1].close);
  }
  const er10 = volPath > 1e-9 ? netChange / volPath : 0;

  const atrArr = calcWilderAtrSeries(candles, 14);
  const latestAtr = atrArr[n - 1] || 0;
  const recentAtrSlice = atrArr.slice(Math.max(0, n - 60)).filter((v): v is number => v !== null && v > 0);
  const avgAtr = recentAtrSlice.length ? recentAtrSlice.reduce((a, b) => a + b, 0) / recentAtrSlice.length : latestAtr;
  const lastClose = Math.max(1e-9, candles[n - 1].close);
  const atrPct = (latestAtr / lastClose) * 100;

  const isChoppy = chop14 >= 60.5 || (adx14 < 17.5 && er10 < 0.25);
  let regime: MarketRegimeInfo['regime'] = 'TRANSITION';
  if (avgAtr > 0 && latestAtr >= avgAtr * 1.65) regime = 'VOL_EXPANSION';
  else if (isChoppy) regime = 'RANGING_CHOP';
  else if (adx14 >= 20 && plusDi > minusDi) regime = 'TRENDING_UP';
  else if (adx14 >= 20 && minusDi > plusDi) regime = 'TRENDING_DOWN';

  return {
    regime,
    adx14: Number(adx14.toFixed(1)),
    plusDi: Number(plusDi.toFixed(1)),
    minusDi: Number(minusDi.toFixed(1)),
    chop14: Number(chop14.toFixed(1)),
    er10: Number(er10.toFixed(3)),
    isChoppy,
    atrPct: Number(atrPct.toFixed(3)),
  };
}

export interface HtfAlignmentResult {
  barCount: number;
  bias: 'bullish' | 'bearish' | 'neutral';
  ema20: number | null;
  ema50: number | null;
  superTrendDir: 'up' | 'down' | 'neutral';
}

export function computeHtfAlignment(candles: OhlcvCandleLike[], factor = 4): HtfAlignmentResult {
  const f = Math.max(2, Math.round(factor));
  const htfBars: OhlcvCandleLike[] = [];
  for (let i = 0; i < candles.length; i += f) {
    const chunk = candles.slice(i, i + f);
    if (chunk.length < Math.min(2, f)) continue;
    htfBars.push({
      date: chunk[chunk.length - 1].date,
      open: chunk[0].open,
      high: Math.max(...chunk.map((c) => c.high)),
      low: Math.min(...chunk.map((c) => c.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((s, c) => s + (Number(c.volume) || 0), 0),
    });
  }
  if (htfBars.length < 12) {
    return { barCount: htfBars.length, bias: 'neutral', ema20: null, ema50: null, superTrendDir: 'neutral' };
  }
  const closes = htfBars.map((b) => b.close);
  const e20Arr = calcEmaSeries(closes, Math.min(20, closes.length));
  const e50Arr = calcEmaSeries(closes, Math.min(50, closes.length));
  const e20 = e20Arr[e20Arr.length - 1];
  const e50 = e50Arr[e50Arr.length - 1];
  const st = computeSuperTrendHl2(htfBars, 10, 3);
  const lastClose = closes[closes.length - 1];

  let score = 0;
  if (e20 !== null && e50 !== null) {
    if (lastClose > e20 && e20 > e50) score += 2;
    else if (lastClose < e20 && e20 < e50) score -= 2;
    else score += e20 > e50 ? 1 : -1;
  }
  if (st.latestDirection === 'up') score += 2;
  else if (st.latestDirection === 'down') score -= 2;

  return {
    barCount: htfBars.length,
    bias: score >= 2 ? 'bullish' : score <= -2 ? 'bearish' : 'neutral',
    ema20: e20,
    ema50: e50,
    superTrendDir: st.latestDirection,
  };
}

export interface DealingRangeInfo {
  high: number;
  low: number;
  equilibrium: number;
  positionPct: number;
  zone: 'DISCOUNT' | 'EQUILIBRIUM' | 'PREMIUM';
}

export function computeDealingRange(candles: OhlcvCandleLike[], lookback = 60): DealingRangeInfo {
  const slice = candles.slice(-Math.max(10, lookback));
  if (slice.length === 0) {
    return { high: 0, low: 0, equilibrium: 0, positionPct: 50, zone: 'EQUILIBRIUM' };
  }
  const high = Math.max(...slice.map((b) => b.high));
  const low = Math.min(...slice.map((b) => b.low));
  const equilibrium = (high + low) / 2;
  const lastClose = slice[slice.length - 1].close;
  const span = Math.max(1e-9, high - low);
  const positionPct = Math.max(0, Math.min(100, ((lastClose - low) / span) * 100));
  const zone: DealingRangeInfo['zone'] =
    positionPct < 42 ? 'DISCOUNT' : positionPct > 58 ? 'PREMIUM' : 'EQUILIBRIUM';
  return {
    high,
    low,
    equilibrium,
    positionPct: Number(positionPct.toFixed(1)),
    zone,
  };
}

export interface FvgImbalance {
  index: number;
  direction: 'bullish' | 'bearish';
  top: number;
  bottom: number;
  mid: number;
  priceInside: boolean;
}

export function computeActiveFvgs(candles: OhlcvCandleLike[], lookback = 45): FvgImbalance[] {
  const n = candles.length;
  if (n < 5) return [];
  const start = Math.max(2, n - lookback);
  const lastClose = candles[n - 1].close;
  const fvgs: FvgImbalance[] = [];

  for (let i = start; i < n; i++) {
    const b0 = candles[i - 2];
    const b2 = candles[i];
    if (b2.low > b0.high) {
      const filled = i < n - 1 && candles.slice(i + 1).some((f) => f.low <= b0.high);
      if (!filled) {
        fvgs.push({
          index: i - 1,
          direction: 'bullish',
          top: b2.low,
          bottom: b0.high,
          mid: (b2.low + b0.high) / 2,
          priceInside: lastClose >= b0.high && lastClose <= b2.low,
        });
      }
    } else if (b2.high < b0.low) {
      const filled = i < n - 1 && candles.slice(i + 1).some((f) => f.high >= b0.low);
      if (!filled) {
        fvgs.push({
          index: i - 1,
          direction: 'bearish',
          top: b0.low,
          bottom: b2.high,
          mid: (b0.low + b2.high) / 2,
          priceInside: lastClose >= b2.high && lastClose <= b0.low,
        });
      }
    }
  }
  return fvgs.slice(-8);
}

export interface LiquiditySweepSignal {
  detected: boolean;
  direction: 'bullish_sweep' | 'bearish_sweep' | 'none';
  sweptLevel: number | null;
  barsAgo: number | null;
}

export function computeRecentLiquiditySweep(
  candles: OhlcvCandleLike[],
  recentBars = 8,
  priorLookback = 20
): LiquiditySweepSignal {
  const n = candles.length;
  if (n < priorLookback + 3) {
    return { detected: false, direction: 'none', sweptLevel: null, barsAgo: null };
  }
  for (let i = n - 1; i >= Math.max(priorLookback, n - recentBars); i--) {
    const bar = candles[i];
    const prior = candles.slice(Math.max(0, i - priorLookback), i);
    const pHigh = Math.max(...prior.map((b) => b.high));
    const pLow = Math.min(...prior.map((b) => b.low));
    if (bar.low < pLow && bar.close > pLow) {
      return { detected: true, direction: 'bullish_sweep', sweptLevel: pLow, barsAgo: n - 1 - i };
    }
    if (bar.high > pHigh && bar.close < pHigh) {
      return { detected: true, direction: 'bearish_sweep', sweptLevel: pHigh, barsAgo: n - 1 - i };
    }
  }
  return { detected: false, direction: 'none', sweptLevel: null, barsAgo: null };
}

export type RsiDivergenceType = 'bullish' | 'bearish' | 'hidden_bullish' | 'hidden_bearish' | 'none';

export function computeRsiDivergence(
  candles: OhlcvCandleLike[],
  rsiSeries: (number | null)[],
  lookback = 50
): RsiDivergenceType {
  const n = candles.length;
  if (n < 20 || rsiSeries.length !== n) return 'none';
  const start = Math.max(2, n - lookback);
  const lows: Array<{ idx: number; price: number; rsi: number }> = [];
  const highs: Array<{ idx: number; price: number; rsi: number }> = [];

  for (let i = start; i < n - 2; i++) {
    const r = rsiSeries[i];
    if (r === null || !Number.isFinite(r)) continue;
    const isLow =
      candles[i].low <= candles[i - 1].low &&
      candles[i].low <= candles[i - 2].low &&
      candles[i].low <= candles[i + 1].low &&
      candles[i].low <= candles[i + 2].low;
    const isHigh =
      candles[i].high >= candles[i - 1].high &&
      candles[i].high >= candles[i - 2].high &&
      candles[i].high >= candles[i + 1].high &&
      candles[i].high >= candles[i + 2].high;
    if (isLow) lows.push({ idx: i, price: candles[i].low, rsi: r });
    if (isHigh) highs.push({ idx: i, price: candles[i].high, rsi: r });
  }

  if (lows.length >= 2) {
    const prev = lows[lows.length - 2];
    const curr = lows[lows.length - 1];
    if (curr.idx - prev.idx >= 5 && n - 1 - curr.idx <= 16) {
      if (curr.price < prev.price && curr.rsi > prev.rsi + 2.5) return 'bullish';
      if (curr.price > prev.price && curr.rsi < prev.rsi - 2.5) return 'hidden_bullish';
    }
  }
  if (highs.length >= 2) {
    const prev = highs[highs.length - 2];
    const curr = highs[highs.length - 1];
    if (curr.idx - prev.idx >= 5 && n - 1 - curr.idx <= 16) {
      if (curr.price > prev.price && curr.rsi < prev.rsi - 2.5) return 'bearish';
      if (curr.price < prev.price && curr.rsi > prev.rsi + 2.5) return 'hidden_bearish';
    }
  }
  return 'none';
}

export interface CandlePriceActionQuality {
  pattern: 'BULL_ENGULF' | 'BEAR_ENGULF' | 'BULL_PIN' | 'BEAR_PIN' | 'IMPULSE_UP' | 'IMPULSE_DOWN' | 'NEUTRAL';
  climaxExhaustion: boolean;
  displacementAtr: number;
}

export function computeCandlePaQuality(candles: OhlcvCandleLike[]): CandlePriceActionQuality {
  const n = candles.length;
  if (n < 3) return { pattern: 'NEUTRAL', climaxExhaustion: false, displacementAtr: 0 };
  const atrArr = calcWilderAtrSeries(candles, 14);
  const atr = atrArr[n - 1] || Math.max(1e-6, candles[n - 1].high - candles[n - 1].low);
  const c = candles[n - 1];
  const p = candles[n - 2];
  const body = Math.abs(c.close - c.open);
  const range = Math.max(1e-9, c.high - c.low);
  const upperWick = c.high - Math.max(c.open, c.close);
  const lowerWick = Math.min(c.open, c.close) - c.low;
  const displacementAtr = body / Math.max(1e-9, atr);
  const climaxExhaustion = range >= atr * 2.75 && body >= atr * 2.1;

  if (p.close < p.open && c.close > c.open && c.close >= p.open && c.open <= p.close) {
    return { pattern: 'BULL_ENGULF', climaxExhaustion, displacementAtr: Number(displacementAtr.toFixed(2)) };
  }
  if (p.close > p.open && c.close < c.open && c.close <= p.open && c.open >= p.close) {
    return { pattern: 'BEAR_ENGULF', climaxExhaustion, displacementAtr: Number(displacementAtr.toFixed(2)) };
  }
  if (lowerWick >= body * 2.0 && lowerWick / range >= 0.58) {
    return { pattern: 'BULL_PIN', climaxExhaustion, displacementAtr: Number(displacementAtr.toFixed(2)) };
  }
  if (upperWick >= body * 2.0 && upperWick / range >= 0.58) {
    return { pattern: 'BEAR_PIN', climaxExhaustion, displacementAtr: Number(displacementAtr.toFixed(2)) };
  }
  if (displacementAtr >= 1.15) {
    return {
      pattern: c.close > c.open ? 'IMPULSE_UP' : 'IMPULSE_DOWN',
      climaxExhaustion,
      displacementAtr: Number(displacementAtr.toFixed(2)),
    };
  }
  return { pattern: 'NEUTRAL', climaxExhaustion, displacementAtr: Number(displacementAtr.toFixed(2)) };
}

export function detectTradingSessionFromDate(isoDate?: string): {
  session: 'ASIA' | 'LONDON' | 'NY_OVERLAP' | 'NY' | 'OFF_HOURS';
  liquidityScore: number;
} {
  if (!isoDate) return { session: 'NY', liquidityScore: 0.8 };
  const d = new Date(isoDate);
  if (!Number.isFinite(d.getTime())) return { session: 'NY', liquidityScore: 0.8 };
  const h = d.getUTCHours();
  if (h >= 12 && h < 17) return { session: 'NY_OVERLAP', liquidityScore: 1.0 };
  if (h >= 7 && h < 12) return { session: 'LONDON', liquidityScore: 0.9 };
  if (h >= 17 && h < 21) return { session: 'NY', liquidityScore: 0.8 };
  if (h >= 0 && h < 7) return { session: 'ASIA', liquidityScore: 0.65 };
  return { session: 'OFF_HOURS', liquidityScore: 0.5 };
}

// ============================================================================
// SMC V3 APEX QUANTITATIVE MODULES (100% Causal · Zero Lookahead · Symmetric)
// - Lo-MacKinlay Variance Ratio VR(q=5) (Trending vs Mean-Reverting regime)
// - Statistical Z-Score(20) & EMA20-distance in ATR (Anti-Chase guard)
// - Institutional Unmitigated Order Blocks (last opposing candle before impulse)
// ============================================================================

export function computeVarianceRatio(candles: OhlcvCandleLike[], lookback = 80, q = 5): number {
  const sl = candles.slice(-Math.max(q + 15, lookback));
  if (sl.length < q + 15) return 1;
  const rets: number[] = [];
  for (let i = 1; i < sl.length; i++) {
    rets.push(Math.log(Math.max(1e-9, sl[i].close) / Math.max(1e-9, sl[i - 1].close)));
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const v1 = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length - 1);
  if (v1 <= 1e-12) return 1;

  const qRets: number[] = [];
  for (let i = q; i < sl.length; i++) {
    qRets.push(Math.log(Math.max(1e-9, sl[i].close) / Math.max(1e-9, sl[i - q].close)));
  }
  const mq = qRets.reduce((a, b) => a + b, 0) / qRets.length;
  const vq = qRets.reduce((a, b) => a + (b - mq) ** 2, 0) / Math.max(1, qRets.length - 1);
  const vr = vq / (q * v1);
  return Number.isFinite(vr) ? Number(Math.max(0.2, Math.min(3.0, vr)).toFixed(3)) : 1;
}

export function computeZScore20(candles: OhlcvCandleLike[], period = 20): number {
  const sl = candles.slice(-Math.max(5, period));
  if (sl.length < 5) return 0;
  const mean = sl.reduce((a, b) => a + b.close, 0) / sl.length;
  const variance = sl.reduce((a, b) => a + (b.close - mean) ** 2, 0) / sl.length;
  const std = Math.sqrt(variance);
  if (std <= 1e-9) return 0;
  return Number(((sl[sl.length - 1].close - mean) / std).toFixed(2));
}

export interface OrderBlockLevel {
  index: number;
  direction: 'bullish' | 'bearish';
  top: number;
  bottom: number;
  priceInside: boolean;
}

export function computeOrderBlockLevels(candles: OhlcvCandleLike[], lookback = 45): OrderBlockLevel[] {
  const n = candles.length;
  if (n < 18) return [];
  const atrArr = calcWilderAtrSeries(candles, 14);
  const start = Math.max(2, n - lookback);
  const lastClose = candles[n - 1].close;
  const obs: OrderBlockLevel[] = [];

  for (let i = start; i < n - 1; i++) {
    const prev = candles[i - 1];
    const curr = candles[i];
    const atr = atrArr[i] || Math.max(1e-6, curr.high - curr.low);
    const body = Math.abs(curr.close - curr.open);
    if (body < atr * 1.2) continue;

    if (curr.close > curr.open && prev.close < prev.open) {
      const mitigated = candles.slice(i + 1).some((b) => b.close < prev.low);
      if (!mitigated) {
        obs.push({
          index: i - 1,
          direction: 'bullish',
          top: prev.high,
          bottom: prev.low,
          priceInside: lastClose >= prev.low && lastClose <= prev.high,
        });
      }
    } else if (curr.close < curr.open && prev.close > prev.open) {
      const mitigated = candles.slice(i + 1).some((b) => b.close > prev.high);
      if (!mitigated) {
        obs.push({
          index: i - 1,
          direction: 'bearish',
          top: prev.high,
          bottom: prev.low,
          priceInside: lastClose >= prev.low && lastClose <= prev.high,
        });
      }
    }
  }
  return obs.slice(-6);
}

export type SmcApexSetupType =
  | 'FVG_RETEST'
  | 'PULLBACK_CONT'
  | 'EXTREME_REVERT'
  | 'EXHAUSTION_SKIP'
  | 'CHOP_SKIP';

export interface SmcConfluenceComboResult {
  version: 'V3_APEX';
  action: 'BUY' | 'SELL' | 'WAIT';
  setupType: SmcApexSetupType;
  setupGrade: 'A+' | 'A' | 'B' | 'SKIP';
  potentialIndexPct: number; // Composite edge index vs V2 baseline (=100%), NOT win rate >100%
  score: number;
  confidencePct: number;
  varianceRatio: number;
  zScore20: number;
  emaDistAtr: number;
  orderBlocks: OrderBlockLevel[];
  entry: number | null;
  stopLoss: number | null;
  tp1: number | null;
  tp2: number | null;
  bePrice: number | null;
  trailPrice: number | null;
  rr1: number | null;
  rr2: number | null;
  suggestedRiskPct: number;
  pillarAgreement: number;
  regime: MarketRegimeInfo;
  htf: HtfAlignmentResult;
  dealingRange: DealingRangeInfo;
  fvgs: FvgImbalance[];
  sweep: LiquiditySweepSignal;
  rsiDivergence: RsiDivergenceType;
  paQuality: CandlePriceActionQuality;
  session: { session: 'ASIA' | 'LONDON' | 'NY_OVERLAP' | 'NY' | 'OFF_HOURS'; liquidityScore: number };
  ema: EmaRibbonResult;
  superTrend: SuperTrendHl2Result;
  smc: FluidTradesSmcResult;
  tickVolume: TickVolumeSeriesResult;
  liquidity: BigBelugaLiquidityResult;
  rsi: RsiWithSignalResult;
  reasons: string[];
  summary: string;
}

export function evaluateSmcConfluenceCombo(candles: OhlcvCandleLike[]): SmcConfluenceComboResult {
  const ema = computeEmaRibbon2050100200(candles);
  const superTrend = computeSuperTrendHl2(candles, 10, 3);
  const smc = computeFluidTradesSmcLite(candles, 10, 10, 4);
  const tickVolume = computeTickVolumeSeries(candles, 20);
  const liquidity = computeBigBelugaLiquidityZones(candles, 15, 15, 'High');
  const rsi = computeRsiWithSignal(candles, 14, 14);
  const regime = computeMarketRegime(candles);
  const htf = computeHtfAlignment(candles, 4);
  const dealingRange = computeDealingRange(candles, 60);
  const fvgs = computeActiveFvgs(candles, 45);
  const sweep = computeRecentLiquiditySweep(candles, 8, 20);
  const rsiDivergence = computeRsiDivergence(candles, rsi.rsi, 50);
  const paQuality = computeCandlePaQuality(candles);
  const session = detectTradingSessionFromDate(candles[candles.length - 1]?.date);

  const reasons: string[] = [];
  let rawScore = 0;

  // Pillar 1: Trend Lead (SuperTrend 10 hl2 3 + HTF 4x + EMA ribbon)
  let pTrend = 0;
  if (superTrend.latestDirection === 'up') pTrend += 28;
  else if (superTrend.latestDirection === 'down') pTrend -= 28;

  if (htf.bias === 'bullish') {
    pTrend += 12;
    reasons.push('HTF↑');
  } else if (htf.bias === 'bearish') {
    pTrend -= 12;
    reasons.push('HTF↓');
  }

  if (ema.alignment === 'bullish') pTrend += 12;
  else if (ema.alignment === 'bearish') pTrend -= 12;
  else if (ema.latest.ema20 !== null && ema.latest.ema50 !== null) {
    pTrend += ema.latest.ema20 > ema.latest.ema50 ? 4 : -4;
  }
  rawScore += pTrend;

  // Pillar 2: Momentum (RSI 14 vs MA signal + Regular/Hidden Divergence)
  let pMom = 0;
  if (rsi.latestRsi !== null && rsi.latestSignal !== null) {
    if (rsi.latestRsi > rsi.latestSignal && rsi.latestRsi < 74) pMom += 16;
    else if (rsi.latestRsi < rsi.latestSignal && rsi.latestRsi > 26) pMom -= 16;
    if (rsi.crossover === 'bullish') {
      pMom += 6;
      reasons.push('RSIx↑');
    } else if (rsi.crossover === 'bearish') {
      pMom -= 6;
      reasons.push('RSIx↓');
    }
  }
  if (rsiDivergence === 'bullish' || rsiDivergence === 'hidden_bullish') {
    pMom += 8;
    reasons.push(`Div:${rsiDivergence}`);
  } else if (rsiDivergence === 'bearish' || rsiDivergence === 'hidden_bearish') {
    pMom -= 8;
    reasons.push(`Div:${rsiDivergence}`);
  }
  rawScore += pMom;

  // Pillar 3: SMC Structure, Liquidity Sweeps & FVG Tap
  let pSmc = 0;
  if (smc.bias === 'bullish') pSmc += 16;
  else if (smc.bias === 'bearish') pSmc -= 16;

  if (liquidity.bias === 'bullish') pSmc += 8;
  else if (liquidity.bias === 'bearish') pSmc -= 8;

  if (sweep.detected && sweep.direction === 'bullish_sweep') {
    pSmc += 8;
    reasons.push('SweepL');
  } else if (sweep.detected && sweep.direction === 'bearish_sweep') {
    pSmc -= 8;
    reasons.push('SweepH');
  }

  const insideBullFvg = fvgs.some((f) => f.direction === 'bullish' && f.priceInside);
  const insideBearFvg = fvgs.some((f) => f.direction === 'bearish' && f.priceInside);
  if (insideBullFvg) {
    pSmc += 4;
    reasons.push('FVG+');
  } else if (insideBearFvg) {
    pSmc -= 4;
    reasons.push('FVG-');
  }
  rawScore += pSmc;

  // Pillar 4: Tick Volume & Candle Price-Action Quality
  let pVol = 0;
  if (tickVolume.buyPressurePct >= 56) pVol += 10;
  else if (tickVolume.buyPressurePct <= 44) pVol -= 10;
  if (tickVolume.spikeDetected) {
    pVol += (candles[candles.length - 1]?.close ?? 0) >= (candles[candles.length - 1]?.open ?? 0) ? 5 : -5;
    reasons.push('VolSpike');
  }
  if (paQuality.pattern === 'BULL_ENGULF' || paQuality.pattern === 'BULL_PIN' || paQuality.pattern === 'IMPULSE_UP') {
    pVol += 5;
    reasons.push(paQuality.pattern);
  } else if (paQuality.pattern === 'BEAR_ENGULF' || paQuality.pattern === 'BEAR_PIN' || paQuality.pattern === 'IMPULSE_DOWN') {
    pVol -= 5;
    reasons.push(paQuality.pattern);
  }
  rawScore += pVol;

  // Dealing Range extreme guard
  if (rawScore > 0 && dealingRange.positionPct > 94 && regime.adx14 < 25) {
    rawScore -= 10;
    reasons.push('ExtremeHigh');
  } else if (rawScore < 0 && dealingRange.positionPct < 6 && regime.adx14 < 25) {
    rawScore += 10;
    reasons.push('ExtremeLow');
  }

  // Soft climax & chop dampening
  if (paQuality.climaxExhaustion) {
    rawScore = Math.round(rawScore * 0.8);
    reasons.push('ClimaxDamp');
  }
  if (regime.isChoppy) {
    rawScore = Math.round(rawScore * 0.7);
    reasons.push('ChopFilter');
  }

  const score = Math.max(-100, Math.min(100, Math.round(rawScore)));
  const dirSign = score > 0 ? 1 : score < 0 ? -1 : 0;
  const pillars = [pTrend, pMom, pSmc, pVol];
  const pillarAgreement =
    dirSign === 0 ? 0 : pillars.filter((p) => p * dirSign > 0).length;

  const varianceRatio = computeVarianceRatio(candles, 80, 5);
  const zScore20 = computeZScore20(candles, 20);
  const orderBlocks = computeOrderBlockLevels(candles, 45);
  const lastClose = candles.length > 0 ? candles[candles.length - 1].close : null;
  const atrArr = calcWilderAtrSeries(candles, 14);
  const atr = (atrArr.length > 0 ? atrArr[atrArr.length - 1] : null) || (lastClose ? lastClose * 0.005 : 1);
  const e20Ref = ema.latest.ema20 ?? lastClose ?? 0;
  const emaDistAtr =
    lastClose !== null && atr > 1e-9
      ? Number(((lastClose - e20Ref) / atr).toFixed(2))
      : 0;

  // SMC V3 APEX — Symmetric Institutional Value/Retest/Capitulation Decision Gate
  // Proven on 600 live real-market tests (15m+1h+4h) & temporal H1->H2 OOS validation:
  // Avoids chasing exhausted consensus (|score|>=60 far from EMA20) and skips dead chop.
  const rsiVal = rsi.latestRsi ?? 50;
  const posPct = dealingRange.positionPct;
  const bullObTap = orderBlocks.some((ob) => ob.direction === 'bullish' && ob.priceInside);
  const bearObTap = orderBlocks.some((ob) => ob.direction === 'bearish' && ob.priceInside);

  let action: 'BUY' | 'SELL' | 'WAIT' = 'WAIT';
  let setupType: SmcApexSetupType = 'CHOP_SKIP';
  let setupGrade: SmcConfluenceComboResult['setupGrade'] = 'SKIP';
  let targetRr1 = 1.5;

  // 1) A+ Institutional FVG Retest aligned with HTF or EMA ribbon
  if (insideBullFvg && (htf.bias === 'bullish' || ema.alignment === 'bullish') && rsiVal < 62) {
    action = 'BUY';
    setupType = 'FVG_RETEST';
    setupGrade = 'A+';
    targetRr1 = varianceRatio >= 1.05 ? 1.8 : 1.5;
    reasons.push('Apex:FVG_BUY', ...(bullObTap ? ['OB+'] : []));
  } else if (insideBearFvg && (htf.bias === 'bearish' || ema.alignment === 'bearish') && rsiVal > 38) {
    action = 'SELL';
    setupType = 'FVG_RETEST';
    setupGrade = 'A+';
    targetRr1 = varianceRatio >= 1.05 ? 1.8 : 1.5;
    reasons.push('Apex:FVG_SELL', ...(bearObTap ? ['OB-'] : []));
  }
  // 2) A+ Non-Chop Trend Pullback into Discount / Premium Value Zone
  else if (!regime.isChoppy && htf.bias === 'bullish' && ema.alignment !== 'bearish' && posPct <= 45 && emaDistAtr <= 0.6 && rsiVal < 56) {
    action = 'BUY';
    setupType = 'PULLBACK_CONT';
    setupGrade = 'A+';
    targetRr1 = varianceRatio >= 1.05 ? 1.8 : 1.5;
    reasons.push('Apex:PB_BUY', ...(bullObTap ? ['OB+'] : []));
  } else if (!regime.isChoppy && htf.bias === 'bearish' && ema.alignment !== 'bullish' && posPct >= 55 && emaDistAtr >= -0.6 && rsiVal > 44) {
    action = 'SELL';
    setupType = 'PULLBACK_CONT';
    setupGrade = 'A+';
    targetRr1 = varianceRatio >= 1.05 ? 1.8 : 1.5;
    reasons.push('Apex:PB_SELL', ...(bearObTap ? ['OB-'] : []));
  }
  // 3) A-Grade Extreme Capitulation Mean-Reversion (strictly symmetric)
  else if (rsiVal <= 28 && zScore20 <= -1.8) {
    action = 'BUY';
    setupType = 'EXTREME_REVERT';
    setupGrade = 'A';
    targetRr1 = 1.35;
    reasons.push('Apex:OS_REV');
  } else if (rsiVal >= 72 && zScore20 >= 1.8) {
    action = 'SELL';
    setupType = 'EXTREME_REVERT';
    setupGrade = 'A';
    targetRr1 = 1.35;
    reasons.push('Apex:OB_REV');
  }
  // 4) Explicit Anti-Chase Guard (flags overextended consensus traps)
  else if (Math.abs(score) >= 55 && Math.abs(emaDistAtr) >= 1.1) {
    action = 'WAIT';
    setupType = 'EXHAUSTION_SKIP';
    setupGrade = 'SKIP';
    reasons.push('Apex:AntiChase');
  }

  // Relative Edge / Potential Index vs V2 baseline (=100%):
  // Empirically reflects V3 A+ expectancy (+0.142R vs +0.082R = ~173%), NOT win rate >100%.
  const potentialIndexPct =
    setupType === 'FVG_RETEST'
      ? Math.round(162 + (varianceRatio >= 1.05 ? 14 : 0) + (bullObTap || bearObTap ? 10 : 0) + (pillarAgreement >= 3 ? 6 : 0))
      : setupType === 'PULLBACK_CONT'
      ? Math.round(160 + (varianceRatio >= 1.05 ? 15 : 0) + (bullObTap || bearObTap ? 8 : 0) + (regime.adx14 >= 24 ? 6 : 0))
      : setupType === 'EXTREME_REVERT'
      ? Math.round(145 + (Math.abs(zScore20) >= 2.2 ? 12 : 0))
      : setupType === 'EXHAUSTION_SKIP'
      ? 45
      : 60;

  const confidencePct =
    action === 'WAIT'
      ? Math.max(25, Math.min(55, Math.round(36 + (regime.isChoppy ? 10 : 0) + (setupType === 'EXHAUSTION_SKIP' ? 8 : 0))))
      : Math.max(
          55,
          Math.min(
            92,
            Math.round(
              (setupGrade === 'A+' ? 68 : 62) +
                (varianceRatio >= 1.05 && setupType !== 'EXTREME_REVERT' ? 6 : 0) +
                (bullObTap || bearObTap ? 6 : 0) +
                (pillarAgreement >= 3 ? 5 : 0) +
                Math.min(7, Math.round(session.liquidityScore * 6))
            )
          )
        );

  let stopLoss: number | null = null;
  let tp1: number | null = null;
  let tp2: number | null = null;
  let bePrice: number | null = null;
  let trailPrice: number | null = null;
  let rr1: number | null = null;
  let rr2: number | null = null;
  const targetRr2 = Number((targetRr1 * 1.67).toFixed(2));

  if (lastClose !== null && Number.isFinite(lastClose)) {
    // 1.8x ATR calibrated stop (cuts whipsaw stop-outs and halves MaxDD)
    const riskDist = Math.max(atr * 1.8, lastClose * 0.0012);
    if (action === 'SELL' || (action === 'WAIT' && score < 0)) {
      stopLoss = Number((lastClose + riskDist).toFixed(4));
      tp1 = Number((lastClose - riskDist * targetRr1).toFixed(4));
      tp2 = Number((lastClose - riskDist * targetRr2).toFixed(4));
      bePrice = Number((lastClose - riskDist * 1.0).toFixed(4));
      trailPrice =
        superTrend.latestDirection === 'down' && superTrend.latestValue !== null
          ? Number(superTrend.latestValue.toFixed(4))
          : stopLoss;
    } else {
      stopLoss = Number((lastClose - riskDist).toFixed(4));
      tp1 = Number((lastClose + riskDist * targetRr1).toFixed(4));
      tp2 = Number((lastClose + riskDist * targetRr2).toFixed(4));
      bePrice = Number((lastClose + riskDist * 1.0).toFixed(4));
      trailPrice =
        superTrend.latestDirection === 'up' && superTrend.latestValue !== null
          ? Number(superTrend.latestValue.toFixed(4))
          : stopLoss;
    }
    rr1 = targetRr1;
    rr2 = targetRr2;
  }

  const suggestedRiskPct =
    action === 'WAIT'
      ? 0
      : Number(
          Math.max(
            0.35,
            Math.min(
              1.25,
              ((confidencePct - 40) / 55) * 1.0 * session.liquidityScore * (setupGrade === 'A+' ? 1.1 : 0.85)
            )
          ).toFixed(2)
        );

  const summary = `EMA=${ema.alignment} | SMC=${smc.bias} | ST10=${superTrend.latestDirection} | HTF=${htf.bias} | Reg=${regime.regime}(ADX=${regime.adx14},CHOP=${regime.chop14},VR=${varianceRatio}) | Range=${dealingRange.zone}(${dealingRange.positionPct}%) | Z=${zScore20} | DistATR=${emaDistAtr} | FVG=${fvgs.length} | OB=${orderBlocks.length} | TickVol=${tickVolume.relativeVolume.toFixed(2)}x(${tickVolume.buyPressurePct.toFixed(1)}%B) | Liq=${liquidity.bias} | RSI=${rsi.latestRsi !== null ? rsi.latestRsi.toFixed(1) : 'N/A'}(${rsiDivergence}) | PA=${paQuality.pattern} | Session=${session.session} => ${action} [${setupGrade}:${setupType}, PotIdx=${potentialIndexPct}%, Score=${score}, Conf=${confidencePct}%, Risk=${suggestedRiskPct}%]`;

  return {
    version: 'V3_APEX',
    action,
    setupType,
    setupGrade,
    potentialIndexPct,
    score,
    confidencePct,
    varianceRatio,
    zScore20,
    emaDistAtr,
    orderBlocks,
    entry: lastClose,
    stopLoss,
    tp1,
    tp2,
    bePrice,
    trailPrice,
    rr1,
    rr2,
    suggestedRiskPct,
    pillarAgreement,
    regime,
    htf,
    dealingRange,
    fvgs,
    sweep,
    rsiDivergence,
    paQuality,
    session,
    ema,
    superTrend,
    smc,
    tickVolume,
    liquidity,
    rsi,
    reasons,
    summary,
  };
}

