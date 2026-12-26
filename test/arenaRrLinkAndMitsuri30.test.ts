import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildTradingViewExternalUrl,
  buildTradingViewWidgetUrl,
  DEFAULT_TRADINGVIEW_INDICATOR_IDS,
  extractTradingViewLinkInfo,
  mapIndicatorIdsToTvStudies,
  TRADINGVIEW_INDICATOR_OPTIONS,
} from '../src/lib/tradingView';
import {
  cleanTextForNarration,
  computeSpeechSegmentHash,
  getNarratorChatPromptDirective,
  hasPersonaSignature,
  NARRATOR_VOICES,
  resolveNarratorForText,
  splitNarrationChunks,
  styleNarrationScript,
} from '../src/lib/narratorVoices';
import { AT_VOICE_SUGGESTIONS, getAtCommandSuggestions } from '../src/lib/physicsSimHelpers';
import { Language } from '../src/types';

const ROOT = path.resolve(__dirname, '..');
const readRepo = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function countSrcFiles(dir: string): number {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countSrcFiles(full);
    else count++;
  }
  return count;
}

describe('Arena R:R Overlay + TradingView Link/Indicators + English Mitsuri (32 tests)', () => {
  const MITSURI_EN_ID = 'cbe13152c7ff4da98be9a95d448a1f39';
  const OLD_MITSURI_JA_ID = 'e0229f9c45e543219c4a10d9f3803337';

  // --- 1..10: TradingView Link Parser & Multi-Study URLs ---
  it('01: parses TradingView chart layout URL with symbol and interval', () => {
    const info = extractTradingViewLinkInfo(
      'https://www.tradingview.com/chart/AbCd1234/?symbol=BINANCE:BTCUSDT&interval=60'
    );
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('chart_layout');
    expect(info.layoutId).toBe('AbCd1234');
    expect(info.tvSymbol).toBe('BINANCE:BTCUSDT');
    expect(info.interval).toBe('60');
  });

  it('02: parses TradingView chart layout URL without symbol query and notes iframe limit', () => {
    const info = extractTradingViewLinkInfo('https://vn.tradingview.com/chart/MyLab99/');
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('chart_layout');
    expect(info.layoutId).toBe('MyLab99');
    expect(info.note.toLowerCase()).toContain('private layouts');
  });

  it('03: parses TradingView /symbols/ URL into tvSymbol', () => {
    const info = extractTradingViewLinkInfo('https://www.tradingview.com/symbols/BINANCE-ETHUSDT/');
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('symbol_url');
    expect(info.tvSymbol).toBe('BINANCE:ETHUSDT');
  });

  it('04: parses plain ticker/exchange symbol directly', () => {
    const info = extractTradingViewLinkInfo('NASDAQ:NVDA');
    expect(info.ok).toBe(true);
    expect(info.kind).toBe('symbol');
    expect(info.tvSymbol).toBe('NASDAQ:NVDA');
  });

  it('05: rejects empty input cleanly', () => {
    const info = extractTradingViewLinkInfo('   ');
    expect(info.ok).toBe(false);
    expect(info.kind).toBe('invalid');
  });

  it('06: rejects non-TradingView URL cleanly', () => {
    const info = extractTradingViewLinkInfo('https://evil.example.com/chart/AbCd1234/');
    expect(info.ok).toBe(false);
    expect(info.kind).toBe('invalid');
  });

  it('07: rejects invalid TradingView URL without chart id or symbol', () => {
    const info = extractTradingViewLinkInfo('https://www.tradingview.com/pricing/');
    expect(info.ok).toBe(false);
    expect(info.kind).toBe('invalid');
  });

  it('08: maps indicator IDs to deduplicated TradingView study codes', () => {
    const studies = mapIndicatorIdsToTvStudies(['ema9', 'ema21', 'bb20', 'rsi14', 'macd', 'unknown']);
    expect(studies).toEqual([
      'MAExp@tv-basicstudies',
      'BB@tv-basicstudies',
      'RSI@tv-basicstudies',
      'MACD@tv-basicstudies',
    ]);
  });

  it('09: buildTradingViewWidgetUrl encodes multiple studies query params', () => {
    const url = buildTradingViewWidgetUrl({
      symbol: 'BINANCE:BTCUSDT',
      interval: '60',
      theme: 'dark',
      studies: ['RSI@tv-basicstudies', 'MACD@tv-basicstudies', 'BB@tv-basicstudies'],
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.getAll('studies')).toEqual([
      'RSI@tv-basicstudies',
      'MACD@tv-basicstudies',
      'BB@tv-basicstudies',
    ]);
  });

  it('10: buildTradingViewExternalUrl preserves linked layoutId when valid', () => {
    const ext = buildTradingViewExternalUrl('NASDAQ:AAPL', 'Chart99x');
    expect(ext).toBe('https://www.tradingview.com/chart/Chart99x/?symbol=NASDAQ%3AAAPL');
  });

  // --- 11..22: English Mitsuri & Temporary Villager Replacement ---
  it('11: configures Mitsuri preset for English with exact Fish Audio ID cbe13152c7ff4da98be9a95d448a1f39', () => {
    expect(NARRATOR_VOICES.mitsuri.lang).toBe('en');
    expect(NARRATOR_VOICES.mitsuri.langTag).toBe('en-US');
    expect(NARRATOR_VOICES.mitsuri.fishReferenceId).toBe(MITSURI_EN_ID);
    expect(NARRATOR_VOICES.mitsuri.fishReferenceId).not.toBe(OLD_MITSURI_JA_ID);
    expect(NARRATOR_VOICES.mitsuri.fishUrl).toBe(`https://fish.audio/m/${MITSURI_EN_ID}/`);
  });

  it('12: keeps Gojo Satoru as Japanese voice', () => {
    expect(NARRATOR_VOICES.gojo_satoru.lang).toBe('ja');
    expect(NARRATOR_VOICES.gojo_satoru.langTag).toBe('ja-JP');
  });

  it('13: resolves English auto mode with preferred mitsuri to English Mitsuri preset', () => {
    const resolved = resolveNarratorForText('auto', 'Hello friend', 'en', 'mitsuri', 'gojo_satoru');
    expect(resolved.id).toBe('mitsuri');
    expect(resolved.lang).toBe('en');
    expect(resolved.fishReferenceId).toBe(MITSURI_EN_ID);
  });

  it('14: temporarily maps legacy preferredEnglishNarrator="villager" to Mitsuri', () => {
    const resolved = resolveNarratorForText('auto', 'Hello friend', 'en', 'villager', 'gojo_satoru');
    expect(resolved.id).toBe('mitsuri');
  });

  it('15: Japanese auto mode stays on gojo_satoru', () => {
    const resolved = resolveNarratorForText('auto', 'こんにちは世界', 'ja', 'mitsuri', 'gojo_satoru');
    expect(resolved.id).toBe('gojo_satoru');
  });

  it('16: Mitsuri prompt directive enforces natural English and forbids sparkles/tags', () => {
    const dir = getNarratorChatPromptDirective('mitsuri');
    expect(dir).toContain('MITSURI KANROJI ENGLISH STYLE');
    expect(dir).toContain('STRICTLY speak in natural English');
    expect(dir).toContain('NEVER use Gemini star/sparkle emojis');
    expect(dir).toContain('NEVER output Fish Audio emotion bracket tags');
  });

  it('17: styleNarrationScript outputs warm English Mitsuri script and strips JP kana/CJK', () => {
    const out = styleNarrationScript('The chart is ready! 桜餅テスト', NARRATOR_VOICES.mitsuri);
    expect(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(out)).toBe(false);
    expect(out.toLowerCase()).toContain('chart is ready');
    expect(out.length).toBeGreaterThan(30);
  });

  it('18: styleNarrationScript does not duplicate opener if text already opens warmly', () => {
    const out = styleNarrationScript('Oh wow, this chart looks accurate!', NARRATOR_VOICES.mitsuri);
    expect(out.match(/oh wow/gi)?.length || 0).toBe(1);
  });

  it('19: hasPersonaSignature recognizes English Mitsuri phrases', () => {
    expect(hasPersonaSignature("Oh wow! You've got this!", 'mitsuri')).toBe(true);
    expect(hasPersonaSignature('Let us do our best together.', 'mitsuri')).toBe(true);
  });

  it('20: cleanTextForNarration strips code, emojis, and kaomoji cleanly for English Mitsuri', () => {
    const cleaned = cleanTextForNarration('Oh wow✨ (≧▽≦) ```ts\nconst x=1;\n``` Ready!');
    expect(cleaned).not.toContain('✨');
    expect(cleaned).not.toContain('const x');
    expect(cleaned).toContain('Ready!');
  });

  it('21: computeSpeechSegmentHash produces distinct hashes for mitsuri vs lookout3d', () => {
    expect(computeSpeechSegmentHash('mitsuri', 'Ready to trade')).not.toBe(
      computeSpeechSegmentHash('lookout3d', 'Ready to trade')
    );
  });

  it('22: splitNarrationChunks keeps long English Mitsuri text under chunk limit', () => {
    const longEn = Array.from({ length: 15 }, (_, i) => `Step ${i + 1} verifies the setup cleanly.`).join(' ');
    const styled = styleNarrationScript(longEn, NARRATOR_VOICES.mitsuri);
    const chunks = splitNarrationChunks(styled, 180, 20);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(180);
  });

  // --- 23..28: UI & API Wiring Checks ---
  it('23: ChatInput renders ALL_NARRATOR_IDS inside always-available speaker narrator picker', () => {
    const src = readRepo('src/components/ChatInput.tsx');
    expect(src).toContain('ALL_NARRATOR_IDS.map');
    expect(src).toContain('data-testid="narrator-picker-btn"');
    expect(src).toContain('data-testid="narrator-picker-modal"');
  });

  it('24: @voice suggestions include all 5 characters in every language', () => {
    expect(AT_VOICE_SUGGESTIONS.some((x) => x.target === 'mitsuri')).toBe(true);
    expect(AT_VOICE_SUGGESTIONS.some((x) => x.target === 'villager')).toBe(true);
    const en = getAtCommandSuggestions('@voice ', Language.ENGLISH);
    expect(en.items.map((i) => i.syntax)).toEqual([
      'on',
      'off',
      'lookout3d',
      'mitsuri',
      'grox',
      'gojo_satoru',
      'villager',
    ]);
  });

  it('25: App.tsx persists unified selectedNarrator across all languages', () => {
    const app = readRepo('src/App.tsx');
    expect(app).toContain('[selectedNarrator, setSelectedNarrator]');
    expect(app).toContain('const narratorVoice: NarratorSelection = selectedNarrator;');
    expect(app).toContain('const allowedVoices: NarratorSelection[] = [...ALL_NARRATOR_IDS];');
    expect(app).toContain("Oh wow! Everything is all set");
  });

  it('26: api/_app.ts maps legacy villager to mitsuri and uses English fallback', () => {
    const api = readRepo('api/_app.ts');
    expect(api).toContain("req.body?.preferredEnglishNarrator === 'mitsuri' || req.body?.preferredEnglishNarrator === 'villager'");
    expect(api).toContain("Oh wow! Everything is all set");
  });

  it('27: TradingViewChart renders interactive R:R overlay container and SL/TP sliders', () => {
    const chart = readRepo('src/components/TradingViewChart.tsx');
    expect(chart).toContain('data-testid="arena-rr-overlay"');
    expect(chart).toContain('Reset R:R');
    expect(chart).toContain('arenaSlAdjustPct');
    expect(chart).toContain('arenaTpAdjustPct');
    expect(chart).toContain('R:R Overlay & Bounds');
  });

  it('28: TradingViewChart renders TradingView Link & Indicators bar persisted in localStorage', () => {
    const chart = readRepo('src/components/TradingViewChart.tsx');
    expect(chart).toContain('data-testid="tv-link-indicators-bar"');
    expect(chart).toContain('themaster_tv_linked_chart_v1');
    expect(chart).toContain('mapIndicatorIdsToTvStudies');
    expect(chart).toContain('ema50Path');
  });

  // --- 29..32: Defaults, Regex Safety & Compactness ---
  it('29: TRADINGVIEW_INDICATOR_OPTIONS includes core overlays and oscillator panes', () => {
    const ids = TRADINGVIEW_INDICATOR_OPTIONS.map((o) => o.id);
    for (const expected of DEFAULT_TRADINGVIEW_INDICATOR_IDS) {
      expect(ids).toContain(expected);
    }
    expect(ids).toContain('bb20');
    expect(ids).toContain('vwap');
    expect(ids).toContain('ema50');
  });

  it('30: new tradingView.ts code uses zero lookbehind or named capture regexes', () => {
    const tv = readRepo('src/lib/tradingView.ts');
    expect(/\(\?<=|\(\?<!/.test(tv)).toBe(false);
    expect(/\(\?<[A-Za-z]/.test(tv)).toBe(false);
    expect(/\\k<[A-Za-z]/.test(tv)).toBe(false);
  });

  it('31: new mitsuri updates in narratorVoices.ts use zero lookbehind or named capture regexes', () => {
    const nv = readRepo('src/lib/narratorVoices.ts');
    expect(/\(\?<=|\(\?<!/.test(nv)).toBe(false);
    expect(/\(\?<[A-Za-z]/.test(nv)).toBe(false);
    expect(/\\k<[A-Za-z]/.test(nv)).toBe(false);
  });

  it('32: src/ directory strictly stays at 98 files', () => {
    expect(countSrcFiles(path.join(ROOT, 'src'))).toBe(98);
  });
});
