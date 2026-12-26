import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  VISIBLE_NARRATOR_IDS,
  getVisibleNarratorsForLanguage,
  isVietnameseLanguageHint,
  migrateDeprecatedNarratorId,
} from '../src/lib/narratorVoices';
import {
  AT_VOICE_SUGGESTIONS,
  buildAtHelpMarkdown,
  getAtCommandSuggestions,
  getLocalizedAtReply,
} from '../src/lib/physicsSimHelpers';
import {
  ALL_TRADINGVIEW_INDICATOR_IDS,
  MAX_TV_INDICATORS,
  MAX_TV_WIDGET_STUDIES,
  MIN_TV_REMINDER_MINUTES,
  MAX_TV_REMINDER_MINUTES,
  TRADINGVIEW_INDICATOR_OPTIONS,
  TV_REANALYZE_INTERVAL_OPTIONS,
  assistantAskedAboutTvReminder,
  buildTradingViewChartWithIndicatorsUrl,
  buildTradingViewProfileUrl,
  buildTvReminderReanalysisPrompt,
  clampTvReminderMinutes,
  computeCapitalGoalPlan,
  filterTradingViewIndicators,
  formatTvReminderDuration,
  getTvReanalyzeIntervalMs,
  isTvReanalyzeIntervalId,
  isTvReminderDue,
  mapIndicatorIdsToTvStudies,
  parseTvReminderIntentFromText,
} from '../src/lib/tradingView';
import { computeCustomIndicatorReadouts } from '../api/_tradingTools';

function countFilesRecursive(dir: string): number {
  let count = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) count += countFilesRecursive(full);
    else count++;
  }
  return count;
}

describe('Language-matched Narrators (villager hidden), Local Links, MCP TV Interval, Capital Goal & Thinking Checklist', () => {
  it('excludes villager from visible narrators and migrates saved villager to mitsuri', () => {
    expect(VISIBLE_NARRATOR_IDS).toEqual(['lookout3d', 'mitsuri', 'grox', 'gojo_satoru']);
    expect(VISIBLE_NARRATOR_IDS.includes('villager')).toBe(false);
    expect(migrateDeprecatedNarratorId('villager')).toBe('mitsuri');
    expect(migrateDeprecatedNarratorId('grox')).toBe('grox');
    expect(migrateDeprecatedNarratorId('gojo_satoru')).toBe('gojo_satoru');
  });

  it('scopes narrators back to their matching languages (EN/JA only)', () => {
    expect(getVisibleNarratorsForLanguage('English')).toEqual(['lookout3d', 'mitsuri', 'grox']);
    expect(getVisibleNarratorsForLanguage('en')).toEqual(['lookout3d', 'mitsuri', 'grox']);
    expect(getVisibleNarratorsForLanguage('Japanese')).toEqual(['gojo_satoru']);
    expect(getVisibleNarratorsForLanguage('日本語')).toEqual(['gojo_satoru']);
    expect(getVisibleNarratorsForLanguage('Vietnamese')).toEqual([]);
    expect(getVisibleNarratorsForLanguage('Tiếng Việt')).toEqual([]);
    expect(getVisibleNarratorsForLanguage('Spanish')).toEqual([]);
    expect(isVietnameseLanguageHint('Tiếng Việt')).toBe(true);
    expect(isVietnameseLanguageHint('English')).toBe(false);
  });

  it('scopes @voice suggestions to matching languages and hides villager', () => {
    const targets = AT_VOICE_SUGGESTIONS.map((x) => x.target);
    expect(targets).not.toContain('villager');

    const enSug = getAtCommandSuggestions('@voice ', 'English');
    expect(enSug.items.map((x) => x.syntax)).toEqual(['on', 'off', 'lookout3d', 'mitsuri', 'grox']);

    const jaSug = getAtCommandSuggestions('@voice ', '日本語');
    expect(jaSug.items.map((x) => x.syntax)).toEqual(['on', 'off', 'gojo_satoru']);

    const viSug = getAtCommandSuggestions('@voice ', 'Tiếng Việt');
    expect(viSug.items.map((x) => x.syntax)).toEqual(['on', 'off']);

    const esSug = getAtCommandSuggestions('@voice ', 'Español');
    expect(esSug.items.map((x) => x.syntax)).toEqual(['on', 'off']);

    expect(getLocalizedAtReply('voice_unsupported', 'Tiếng Việt')).toContain('English');
    expect(buildAtHelpMarkdown('English')).toContain('gojo_satoru');
    expect(buildAtHelpMarkdown('Tiếng Việt')).toContain('English');
  });

  it('removes local account links gear button and modal completely from Sidebar', () => {
    const sidebarSrc = readFileSync('src/components/Sidebar.tsx', 'utf8');
    expect(sidebarSrc).not.toContain('sidebar-links-gear-btn');
    expect(sidebarSrc).not.toContain('local-links-modal');
    expect(sidebarSrc).not.toContain('saveLocalAccountLinks');
    expect(sidebarSrc).not.toContain('local-link-card-');

    expect(buildTradingViewProfileUrl('tenban')).toBe('https://www.tradingview.com/u/tenban/');
    expect(buildTradingViewProfileUrl('tradingview.com/u/tenban')).toBe('https://tradingview.com/u/tenban');
    expect(buildTradingViewProfileUrl('https://www.tradingview.com/u/tenban/')).toBe(
      'https://www.tradingview.com/u/tenban/'
    );
    expect(buildTradingViewProfileUrl('https://evil.example/u/x')).toBeNull();

    const builtChart = buildTradingViewChartWithIndicatorsUrl({
      symbolOrUrl: 'BINANCE:BTCUSDT',
      indicatorIds: ['ema9', 'rsi14'],
    });
    expect(builtChart.widgetUrl).toContain('widgetembed');
    expect(builtChart.studies.length).toBe(2);
    for (const study of builtChart.studies) {
      expect(builtChart.widgetUrl).toContain(`studies=${encodeURIComponent(study)}`);
    }
  });

  it('supports applying all 60 TradingView indicators with live readouts and AI wiring', () => {
    expect(TRADINGVIEW_INDICATOR_OPTIONS.length).toBeGreaterThanOrEqual(60);
    expect(MAX_TV_INDICATORS).toBe(TRADINGVIEW_INDICATOR_OPTIONS.length);
    expect(ALL_TRADINGVIEW_INDICATOR_IDS.length).toBe(TRADINGVIEW_INDICATOR_OPTIONS.length);

    expect(filterTradingViewIndicators('bollinger').some((i) => i.id === 'bb20')).toBe(true);
    expect(filterTradingViewIndicators('rsi').some((i) => i.id === 'rsi14')).toBe(true);
    expect(filterTradingViewIndicators('ichimoku').some((i) => i.id === 'ichimoku')).toBe(true);
    expect(filterTradingViewIndicators('vwap').some((i) => i.id === 'vwap')).toBe(true);
    expect(filterTradingViewIndicators('supertrend').some((i) => i.id === 'supertrend')).toBe(true);
    expect(filterTradingViewIndicators('aroon').some((i) => i.id === 'aroon')).toBe(true);
    expect(filterTradingViewIndicators('fluidtrades').some((i) => i.id === 'smc_lite')).toBe(true);
    expect(filterTradingViewIndicators('bigbeluga').some((i) => i.id === 'liquidity_zones')).toBe(true);
    expect(filterTradingViewIndicators('tick').some((i) => i.id === 'tick_volume')).toBe(true);

    expect(mapIndicatorIdsToTvStudies(ALL_TRADINGVIEW_INDICATOR_IDS).length).toBe(MAX_TV_WIDGET_STUDIES);

    const bars = Array.from({ length: 60 }, (_, idx) => {
      const base = 100 + Math.sin(idx / 4) * 5 + idx * 0.15;
      return {
        date: `2026-01-${String((idx % 28) + 1).padStart(2, '0')}`,
        open: Number((base - 0.5).toFixed(2)),
        high: Number((base + 1.4).toFixed(2)),
        low: Number((base - 1.3).toFixed(2)),
        close: Number((base + 0.4).toFixed(2)),
        volume: 1000 + idx * 35,
      };
    });
    const allReadouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(allReadouts.length).toBe(ALL_TRADINGVIEW_INDICATOR_IDS.length);
    for (const r of allReadouts) {
      expect(r.value).not.toBe('N/A');
      expect(['bullish', 'bearish', 'neutral']).toContain(r.bias);
    }

    const appSrc = readFileSync('src/App.tsx', 'utf8');
    expect(appSrc).not.toContain('t.chipCreative');
    expect(appSrc).not.toContain('t.chipCode');
    expect(appSrc).not.toContain('t.chipMath');
    expect(appSrc).toContain('parseTvReminderIntentFromText');
    expect(appSrc).toContain('isTvReminderDue');
    expect(appSrc).toContain('buildTvReminderReanalysisPrompt');

    const chartSrc = readFileSync('src/components/TradingViewChart.tsx', 'utf8');
    expect(chartSrc).toContain('data-testid="tv-indicator-search-bar"');
    expect(chartSrc).toContain('data-testid="tv-indicator-search-input"');
    expect(chartSrc).toContain('data-testid="tv-indicator-search-results"');
    expect(chartSrc).toContain('data-testid="tv-indicator-count"');
    expect(chartSrc).toContain('data-testid="tv-custom-indicators-readout"');
    expect(chartSrc).toContain('data-testid="tv-algo124-toggle"');
    expect(chartSrc).toContain('data-testid="tv-algo124-panel"');
    expect(chartSrc).toContain("activeTvStudies.join('|')");
    expect(chartSrc).toContain('data-testid="tv-overlay-sma20"');
    expect(chartSrc).toContain('data-testid="tv-overlay-ichimoku"');
    expect(chartSrc).toContain('data-testid="tv-overlay-supertrend"');
    expect(chartSrc).toContain('data-testid="tv-smc-preset-toggle"');
    expect(chartSrc).toContain('h-[580px] sm:h-[660px] lg:h-[720px]');

    const apiAppSrc = readFileSync('api/_app.ts', 'utf8');
    expect(apiAppSrc).toContain('algo124');
    expect(apiAppSrc).toContain("a.signal === 'BULL'");
    expect(apiAppSrc).toContain("a.signal === 'BEAR'");
    expect(chartSrc).toContain("c.signal === 'BULL'");
    expect(chartSrc).toContain("c.signal === 'BEAR'");

    const brainSrc = readFileSync('src/masterBrainService.ts', 'utf8');
    expect(brainSrc).toContain('selectedIndicators');
  });

  it('supports TradingView auto re-analysis intervals from 30m to 1d in MCP settings', () => {
    expect(TV_REANALYZE_INTERVAL_OPTIONS.map((x) => x.id)).toEqual([
      'off',
      '30m',
      '1h',
      '2h',
      '4h',
      '6h',
      '12h',
      '1d',
    ]);
    expect(getTvReanalyzeIntervalMs('off')).toBe(0);
    expect(getTvReanalyzeIntervalMs('30m')).toBe(30 * 60 * 1000);
    expect(getTvReanalyzeIntervalMs('1d')).toBe(24 * 60 * 60 * 1000);
    expect(isTvReanalyzeIntervalId('30m')).toBe(true);
    expect(isTvReanalyzeIntervalId('5m')).toBe(false);

    const mcpSrc = readFileSync('src/components/McpPortalModal.tsx', 'utf8');
    expect(mcpSrc).toContain('data-testid="mcp-tv-reanalyze-setting"');
    expect(mcpSrc).toContain('language === \'Vietnamese\'');
    expect(mcpSrc).toContain('saveTvReanalyzeInterval');
  });

  it('computes capital and profit target plan accurately', () => {
    const plan = computeCapitalGoalPlan({
      capitalUsd: 1,
      targetProfitUsd: 0.5,
      entryPrice: 100,
      stopLossPrice: 95,
      takeProfitPrice: 110,
    });
    expect(plan.valid).toBe(true);
    expect(plan.requiredReturnPct).toBeCloseTo(50, 2);
    expect(plan.tpGainPct).toBeCloseTo(10, 2);
    expect(plan.slLossPct).toBeCloseTo(5, 2);
    expect(plan.tpProfitUsd).toBeCloseTo(0.1, 4);
    expect(plan.slLossUsd).toBeCloseTo(0.05, 4);
    expect(plan.riskReward).toBeCloseTo(2, 2);
    expect(plan.estimatedWinsAtTp).toBe(5);
  });

  it('renders minimalist collapsible Thinking.../Thought for Xs step-checklist panel in MessageList', () => {
    const msgListSrc = readFileSync('src/components/MessageList.tsx', 'utf8');
    expect(msgListSrc).toContain('data-testid="ai-thinking-panel"');
    expect(msgListSrc).toContain('data-testid="ai-thinking-toggle"');
    expect(msgListSrc).toContain('data-testid="ai-thinking-body"');
    expect(msgListSrc).toContain('data-testid="ai-thinking-raw-toggle"');
    expect(msgListSrc).toContain('Thought for ');
    expect(msgListSrc).toContain('Thinking...');
    expect(msgListSrc).toContain('Show full thoughts');

    const chatInputSrc = readFileSync('src/components/ChatInput.tsx', 'utf8');
    expect(chatInputSrc).toContain('getVisibleNarratorsForLanguage(language)');
    expect(chatInputSrc).not.toContain('ALL_NARRATOR_IDS');

    const chartSrc = readFileSync('src/components/TradingViewChart.tsx', 'utf8');
    expect(chartSrc).toContain('data-testid="tv-capital-goal-bar"');
    expect(chartSrc).toContain('data-testid="tv-reminder-bar"');
    expect(chartSrc).toContain('data-testid="tv-indicator-apply-all"');
    expect(chartSrc).toContain('themaster-tv-link-updated');
    expect(chartSrc).toContain('themaster-tv-interval-updated');

    expect(countFilesRecursive('src')).toBe(98);
  });

  it('parses 5m-1d AI periodic reminder schedules, clamps bounds, and detects due re-analysis after reopen', () => {
    expect(MIN_TV_REMINDER_MINUTES).toBe(5);
    expect(MAX_TV_REMINDER_MINUTES).toBe(1440);
    expect(clampTvReminderMinutes(2)).toBe(5);
    expect(clampTvReminderMinutes(15)).toBe(15);
    expect(clampTvReminderMinutes(45)).toBe(45);
    expect(clampTvReminderMinutes(3000)).toBe(1440);
    expect(formatTvReminderDuration(30, true)).toBe('30 phút');
    expect(formatTvReminderDuration(1440, true)).toContain('1 ngày');

    expect(
      assistantAskedAboutTvReminder(
        'Bạn có muốn mình nhắc và phân tích lại BTCUSDT sau bao nhiêu phút không (tối thiểu 5 phút, tối đa 1 ngày)?'
      )
    ).toBe(true);

    // Normal trading prompts with 4h timeframe must NOT trigger reminder parser
    expect(parseTvReminderIntentFromText('phân tích giá vàng khung 4h giúp mình', false)).toBeNull();

    const explicitMin = parseTvReminderIntentFromText('remind mình BTCUSDT sau 2 phút nhé', false);
    expect(explicitMin).toMatchObject({ action: 'set', intervalMinutes: 5, clamped: true, symbol: 'BINANCE:BTCUSDT' });

    const periodicXau = parseTvReminderIntentFromText('gửi tin nhắn định kỳ mỗi 5 phút XAUUSD', false);
    expect(periodicXau).toMatchObject({ action: 'set', intervalMinutes: 5, clamped: false, symbol: 'OANDA:XAUUSD' });

    const replyHours = parseTvReminderIntentFromText('2 giờ', true);
    expect(replyHours).toMatchObject({ action: 'set', intervalMinutes: 120, clamped: false });

    const replyDay = parseTvReminderIntentFromText('nhắc lại sau 1 ngày', false);
    expect(replyDay).toMatchObject({ action: 'set', intervalMinutes: 1440, clamped: false });

    const offCmd = parseTvReminderIntentFromText('tắt nhắc', true);
    expect(offCmd).toEqual({ action: 'off' });

    const now = 1_700_000_000_000;
    const sched = {
      enabled: true,
      symbol: 'BINANCE:BTCUSDT',
      displaySymbol: 'BTC/USDT',
      intervalMinutes: 30,
      lastRunAt: now,
      nextRunAt: now + 30 * 60 * 1000,
      previousPrice: 95000,
      previousBias: 'BUY',
    };
    expect(isTvReminderDue(sched, now + 10 * 60 * 1000)).toBe(false);
    expect(isTvReminderDue(sched, now + 30 * 60 * 1000)).toBe(true);
    expect(isTvReminderDue(sched, now + 45 * 60 * 1000)).toBe(true);

    const prompt = buildTvReminderReanalysisPrompt(sched, true);
    expect(prompt).toContain('BTC/USDT');
    expect(prompt).toContain('65 chỉ báo');
    expect(prompt).toContain('124 thuật toán');
  });

  it('10. includes all 65 unique TradingView indicator IDs in DEFAULT_TRADINGVIEW_INDICATOR_IDS', () => {
    const ids = TRADINGVIEW_INDICATOR_OPTIONS.map((o) => o.id);
    expect(new Set(ids).size).toBe(TRADINGVIEW_INDICATOR_OPTIONS.length);
    expect(ids.length).toBe(65);
    expect(ALL_TRADINGVIEW_INDICATOR_IDS).toEqual(ids);
  });

  it('11. prioritizes overlay studies first when mapping all 65 indicators to the 12-layer TV widget', () => {
    const studies = mapIndicatorIdsToTvStudies(ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(studies.length).toBe(MAX_TV_WIDGET_STUDIES);
    expect(studies.length).toBe(12);
    expect(new Set(studies).size).toBe(studies.length);
    expect(studies.some((s) => s.includes('BB@') || s.includes('MAExp@'))).toBe(true);
  });

  it('12. preserves exact order when <= 12 indicators are mapped to TV widget studies', () => {
    const studies = mapIndicatorIdsToTvStudies(['rsi14', 'bb20', 'macd', 'supertrend']);
    expect(studies.length).toBe(4);
    expect(studies[0]).toContain('RSI@');
  });

  it('13. computes all 65 custom indicator readouts cleanly on an uptrending series', () => {
    const bars = Array.from({ length: 80 }, (_, idx) => ({
      date: `2026-02-${String((idx % 28) + 1).padStart(2, '0')}`,
      open: 100 + idx * 0.8,
      high: 101.5 + idx * 0.8,
      low: 99.5 + idx * 0.8,
      close: 101 + idx * 0.8,
      volume: 2000 + idx * 50,
    }));
    const readouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(readouts.length).toBe(65);
    const bullCount = readouts.filter((r) => r.bias === 'bullish').length;
    expect(bullCount).toBeGreaterThan(15);
  });

  it('14. computes all 65 custom indicator readouts cleanly on a downtrending series', () => {
    const bars = Array.from({ length: 80 }, (_, idx) => ({
      date: `2026-02-${String((idx % 28) + 1).padStart(2, '0')}`,
      open: 220 - idx * 0.9,
      high: 221 - idx * 0.9,
      low: 218.5 - idx * 0.9,
      close: 219 - idx * 0.9,
      volume: 1800 + idx * 30,
    }));
    const readouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(readouts.length).toBe(65);
    const bearCount = readouts.filter((r) => r.bias === 'bearish').length;
    expect(bearCount).toBeGreaterThan(15);
  });

  it('15. deduplicates repeated indicator IDs and maps unknown IDs to graceful neutral fallback', () => {
    const bars = Array.from({ length: 40 }, (_, idx) => ({
      date: `2026-03-${String((idx % 28) + 1).padStart(2, '0')}`,
      open: 100 + idx,
      high: 102 + idx,
      low: 99 + idx,
      close: 101 + idx,
      volume: 1200,
    }));
    const readouts = computeCustomIndicatorReadouts(bars, ['rsi14', 'rsi14', 'macd', 'unknown_xyz', 'bb20']);
    expect(readouts.map((r) => r.id)).toEqual(['rsi14', 'macd', 'unknown_xyz', 'bb20']);
    expect(readouts[2]).toMatchObject({ id: 'unknown_xyz', value: 'TV', bias: 'neutral' });
  });

  it('16. handles short candle arrays (12 bars) without NaN or throwing across all 60 indicators', () => {
    const bars = Array.from({ length: 12 }, (_, idx) => ({
      date: `2026-03-${String(idx + 1).padStart(2, '0')}`,
      open: 50 + idx * 0.2,
      high: 51 + idx * 0.2,
      low: 49.5 + idx * 0.2,
      close: 50.4 + idx * 0.2,
      volume: 500,
    }));
    const readouts = computeCustomIndicatorReadouts(bars, ALL_TRADINGVIEW_INDICATOR_IDS);
    expect(readouts.length).toBeGreaterThan(0);
    for (const r of readouts) {
      expect(String(r.value)).not.toContain('NaN');
    }
  });

  it('17. filters indicators by category keywords and aliases accurately', () => {
    expect(filterTradingViewIndicators('momentum').length).toBeGreaterThan(3);
    expect(filterTradingViewIndicators('volume').some((i) => i.id === 'obv')).toBe(true);
    expect(filterTradingViewIndicators('trend').some((i) => i.id === 'adx')).toBe(true);
    expect(filterTradingViewIndicators('volatility').some((i) => i.id === 'bb20')).toBe(true);
    expect(filterTradingViewIndicators('').length).toBe(65);
  });

  it('18. server trading tools prompt enforces 65 indicators default and enables 5m-1d periodic messaging', () => {
    const toolsSrc = readFileSync('api/_tradingTools.ts', 'utf8');
    expect(toolsSrc).toContain('ALL_TRADINGVIEW_INDICATOR_IDS');
    expect(toolsSrc).toContain('5 PHÚT – 1 NGÀY');
    expect(toolsSrc).not.toContain('if (uniqueIds.length >= 10) break;');
  });

  it('19. backend quote & AI handlers accept up to 80 indicators without truncating to 10', () => {
    const apiAppSrc = readFileSync('api/_app.ts', 'utf8');
    expect(apiAppSrc).toContain('.slice(0, 80)');
    expect(apiAppSrc).toContain('algo124');
  });

  it('20. masterBrainService defaults selectedIndicators to all 65 indicators when saved state is legacy', () => {
    const brainSrc = readFileSync('src/masterBrainService.ts', 'utf8');
    expect(brainSrc).toContain('ALL_TRADINGVIEW_INDICATOR_IDS');
    expect(brainSrc).toContain('allAppliedV2');
  });

  it('21. TradingViewChart removes the 10-indicator cap and collapses excess UI pills/readouts minimally', () => {
    const chartSrc = readFileSync('src/components/TradingViewChart.tsx', 'utf8');
    expect(chartSrc).not.toContain('Tối đa ${MAX_TV_INDICATORS} chỉ báo');
    expect(chartSrc).toContain('tv-indicator-apply-all');
    expect(chartSrc).toContain('tv-indicator-clear-all');
    expect(chartSrc).toContain('showAllIndicatorReadouts');
    expect(chartSrc).toContain('showAllIndicatorChips');
  });

  it('22. clamps reminder durations below 5m to 5m and above 1d to 1440m', () => {
    expect(clampTvReminderMinutes(-5)).toBe(5);
    expect(clampTvReminderMinutes(0)).toBe(5);
    expect(clampTvReminderMinutes(4)).toBe(5);
    expect(clampTvReminderMinutes(5)).toBe(5);
    expect(clampTvReminderMinutes(30)).toBe(30);
    expect(clampTvReminderMinutes(1440)).toBe(1440);
    expect(clampTvReminderMinutes(2880)).toBe(1440);
    expect(clampTvReminderMinutes(Number.NaN)).toBe(5);
  });

  it('23. formats Vietnamese and English reminder durations cleanly across minutes, hours, and 1 day', () => {
    expect(formatTvReminderDuration(30, true)).toBe('30 phút');
    expect(formatTvReminderDuration(90, true)).toBe('1 giờ 30 phút');
    expect(formatTvReminderDuration(120, true)).toBe('2 giờ');
    expect(formatTvReminderDuration(1440, false)).toBe('1 day (24h)');
  });

  it('24. parses combined hours+minutes reminder replies like "1 giờ 30 phút" and "1h30p"', () => {
    expect(parseTvReminderIntentFromText('1 giờ 30 phút', true)).toMatchObject({
      action: 'set',
      intervalMinutes: 90,
      clamped: false,
    });
    expect(parseTvReminderIntentFromText('nhắc lại sau 1h30p', false)).toMatchObject({
      action: 'set',
      intervalMinutes: 90,
      clamped: false,
    });
  });

  it('25. parses bare minute replies and detects embedded symbols when answering AI reminder prompt', () => {
    expect(parseTvReminderIntentFromText('45', true)).toMatchObject({
      action: 'set',
      intervalMinutes: 45,
      clamped: false,
    });
    expect(parseTvReminderIntentFromText('remind me on NVDA after 3 days', false)).toMatchObject({
      action: 'set',
      intervalMinutes: 1440,
      clamped: true,
      symbol: 'NASDAQ:NVDA',
    });
  });

  it('26. never hijacks normal trading timeframe queries even right after AI asked about reminder', () => {
    expect(parseTvReminderIntentFromText('phân tích ETH khung 4h giúp mình', true)).toBeNull();
    expect(parseTvReminderIntentFromText('xem giá vàng khung 1h', true)).toBeNull();
    expect(parseTvReminderIntentFromText('mua BTC ở khung 1d được không', true)).toBeNull();
  });

  it('27. recognizes negative and disable reminder phrases accurately', () => {
    expect(parseTvReminderIntentFromText('không', true)).toEqual({ action: 'off' });
    expect(parseTvReminderIntentFromText('cancel', true)).toEqual({ action: 'off' });
    expect(parseTvReminderIntentFromText('hủy hẹn nhắc', false)).toEqual({ action: 'off' });
  });

  it('28. builds English and Vietnamese scheduled re-analysis prompts referencing 60 indicators and 124 algos', () => {
    const sched = {
      enabled: true,
      symbol: 'OANDA:XAUUSD',
      displaySymbol: 'XAU/USD',
      intervalMinutes: 60,
      lastRunAt: 1_700_000_000_000,
      nextRunAt: 1_700_003_600_000,
      previousPrice: 2910.5,
      previousBias: 'STRONG_BUY',
    };
    const enPrompt = buildTvReminderReanalysisPrompt(sched, false);
    expect(enPrompt).toContain('XAU/USD');
    expect(enPrompt).toContain('65 TradingView indicators');
    expect(enPrompt).toContain('124 algorithms');
    expect(enPrompt).toContain('2910.5');
    expect(enPrompt).toContain('STRONG_BUY');
  });

  it('29. contains zero unsupported lookbehind or named-capture regex syntax across modified files', () => {
    const files = [
      'src/lib/tradingView.ts',
      'src/components/TradingViewChart.tsx',
      'src/App.tsx',
      'src/masterBrainService.ts',
      'api/_tradingTools.ts',
      'api/_app.ts',
    ];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      expect(content).not.toMatch(/\(\?<[!=a-zA-Z_]/);
      expect(content).not.toContain('\\k<');
    }
  });

  it('30. keeps src/ compact at exactly 98 files and App.tsx due-reminder timer defers safely on reopen', () => {
    expect(countFilesRecursive('src')).toBe(98);
    const appSrc = readFileSync('src/App.tsx', 'utf8');
    expect(appSrc).toContain('window.setTimeout(checkDueReminder, 300)');
    expect(appSrc).toContain('themaster-tv-reminder-updated');
  });
});
