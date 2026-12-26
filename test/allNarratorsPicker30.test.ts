import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_NARRATOR_IDS,
  isNarratorId,
  NARRATOR_VOICES,
  needsSpeechLanguageTranslation,
  resolveNarratorForText,
} from '../src/lib/narratorVoices';
import { AT_VOICE_SUGGESTIONS, getAtCommandSuggestions } from '../src/lib/physicsSimHelpers';
import { Language } from '../src/types';

const ROOT = path.resolve(__dirname, '..');
const readRepo = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('All-character narrator speaker button across all languages (30 tests)', () => {
  const ALL_LANGUAGES: Language[] = [
    Language.VIETNAMESE,
    Language.ENGLISH,
    Language.JAPANESE,
    Language.CHINESE,
    Language.SPANISH,
    Language.FRENCH,
    Language.GERMAN,
  ];

  it('01: ALL_NARRATOR_IDS contains all 5 characters without duplicates', () => {
    expect(ALL_NARRATOR_IDS).toEqual(['lookout3d', 'mitsuri', 'grox', 'gojo_satoru', 'villager']);
    expect(new Set(ALL_NARRATOR_IDS).size).toBe(5);
  });

  it('02: every ID in ALL_NARRATOR_IDS exists in NARRATOR_VOICES with name and Fish ID', () => {
    for (const id of ALL_NARRATOR_IDS) {
      expect(NARRATOR_VOICES[id]).toBeDefined();
      expect(NARRATOR_VOICES[id].name.length).toBeGreaterThan(0);
      expect(NARRATOR_VOICES[id].fishReferenceId.length).toBe(32);
    }
  });

  it('03: isNarratorId validates all 5 narrator IDs and rejects invalid values', () => {
    for (const id of ALL_NARRATOR_IDS) {
      expect(isNarratorId(id)).toBe(true);
    }
    expect(isNarratorId('auto')).toBe(false);
    expect(isNarratorId('unknown')).toBe(false);
    expect(isNarratorId('')).toBe(false);
    expect(isNarratorId(null)).toBe(false);
    expect(isNarratorId(undefined)).toBe(false);
  });

  // 04..08: Every character resolves in EVERY language regardless of script
  it.each(ALL_NARRATOR_IDS)(
    '04-08: explicit selection "%s" stays active across all 7 UI languages',
    (id) => {
      for (const lang of ALL_LANGUAGES) {
        const resolved = resolveNarratorForText(id, 'Sample text こんにちは Xin chào', lang);
        expect(resolved.id).toBe(id);
      }
    }
  );

  // 09..15: needsSpeechLanguageTranslation detects every non-native script
  it('09: English voice detects Vietnamese diacritics as needing translation', () => {
    expect(needsSpeechLanguageTranslation('Hôm nay thời tiết rất đẹp.', 'en')).toBe(true);
  });

  it('10: English voice detects Japanese kana as needing translation', () => {
    expect(needsSpeechLanguageTranslation('こんにちは世界', 'en')).toBe(true);
  });

  it('11: English voice detects Chinese CJK as needing translation', () => {
    expect(needsSpeechLanguageTranslation('你好世界', 'en')).toBe(true);
  });

  it('12: English voice detects Korean Hangul as needing translation', () => {
    expect(needsSpeechLanguageTranslation('안녕하세요', 'en')).toBe(true);
  });

  it('13: English voice detects Spanish/French/German accented letters as needing translation', () => {
    expect(needsSpeechLanguageTranslation('¿Cómo estás, niño?', 'en')).toBe(true);
    expect(needsSpeechLanguageTranslation('Très bien, ça marche.', 'en')).toBe(true);
    expect(needsSpeechLanguageTranslation('Grüße für dich.', 'en')).toBe(true);
  });

  it('14: English voice does NOT re-translate plain English text', () => {
    expect(needsSpeechLanguageTranslation('Everything on the chart looks clear today.', 'en')).toBe(false);
  });

  it('15: Japanese voice translates non-Japanese text and preserves Japanese kana', () => {
    expect(needsSpeechLanguageTranslation('Hello world', 'ja')).toBe(true);
    expect(needsSpeechLanguageTranslation('Xin chào bạn', 'ja')).toBe(true);
    expect(needsSpeechLanguageTranslation('はい、わかりました！', 'ja')).toBe(false);
  });

  it('16: needsSpeechLanguageTranslation returns false for empty input', () => {
    expect(needsSpeechLanguageTranslation('', 'en')).toBe(false);
    expect(needsSpeechLanguageTranslation('   ', 'ja')).toBe(false);
  });

  // 17..23: @voice suggestions include ALL 5 characters in ALL 7 languages
  it.each(ALL_LANGUAGES)(
    '17-23: @voice suggests all 5 characters when UI language is %s',
    (lang) => {
      const res = getAtCommandSuggestions('@voice ', lang);
      expect(res.active).toBe(true);
      const syntaxes = res.items.map((item) => item.syntax);
      for (const id of ALL_NARRATOR_IDS) {
        expect(syntaxes).toContain(id);
      }
    }
  );

  it('24: AT_VOICE_SUGGESTIONS includes on, off, and all 5 character IDs', () => {
    const targets = AT_VOICE_SUGGESTIONS.map((s) => s.target);
    expect(targets).toEqual(['on', 'off', 'lookout3d', 'mitsuri', 'grox', 'gojo_satoru', 'villager']);
  });

  // 25..30: UI & Server Integration Checks
  it('25: ChatInput always renders narrator-picker-btn next to speaker icon (even when read-aloud off)', () => {
    const src = readRepo('src/components/ChatInput.tsx');
    expect(src).toContain('data-testid="narrator-picker-btn"');
    expect(src).not.toContain('onChangeNarratorVoice && (readAloudEnabled || isSpeaking)');
    expect(src).not.toContain('if (!readAloudEnabled && !isSpeaking) {\n      setIsNarratorMenuOpen(false);');
  });

  it('26: ChatInput modal shows ALL_NARRATOR_IDS with All languages label and individual card test ids', () => {
    const src = readRepo('src/components/ChatInput.tsx');
    expect(src).toContain('data-testid="narrator-picker-modal"');
    expect(src).toContain('All languages');
    expect(src).toContain('ALL_NARRATOR_IDS.map((id) =>');
    expect(src).toContain('data-testid={`narrator-card-${id}`}');
  });

  it('27: App.tsx keeps unified selectedNarrator across all languages', () => {
    const app = readRepo('src/App.tsx');
    expect(app).toContain('[selectedNarrator, setSelectedNarrator]');
    expect(app).toContain('const narratorVoice: NarratorSelection = selectedNarrator;');
    expect(app).toContain('needsSpeechLanguageTranslation(baseSpeechText, preset.lang)');
  });

  it('28: App.tsx @voice handler allows all characters in all languages without EN/JA gate', () => {
    const app = readRepo('src/App.tsx');
    expect(app).toContain('const allowedVoices: NarratorSelection[] = [...ALL_NARRATOR_IDS];');
    expect(app).not.toContain("if (!isEn && !isJa)");
  });

  it('29: api/_app.ts uses universal needsSpeechLanguageTranslation in /api/tts/narrate', () => {
    const api = readRepo('api/_app.ts');
    expect(api).toContain('needsSpeechLanguageTranslation(');
    expect(api).toContain('baseForSpeech,');
  });

  it('30: new regexes in narratorVoices.ts remain legacy-browser safe', () => {
    const nv = readRepo('src/lib/narratorVoices.ts');
    expect(/\(\?<=|\(\?<!/.test(nv)).toBe(false);
    expect(/\(\?<[A-Za-z]/.test(nv)).toBe(false);
    expect(/\\k<[A-Za-z]/.test(nv)).toBe(false);
  });
});
