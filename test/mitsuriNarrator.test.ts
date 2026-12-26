import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  cleanTextForNarration,
  computeSpeechSegmentHash,
  getNarratorChatPromptDirective,
  hasPersonaSignature,
  NARRATOR_VOICES,
  normalizeSpeechPunctuation,
  resolveNarratorForText,
  splitNarrationChunks,
  styleNarrationScript,
} from '../src/lib/narratorVoices';

const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('Mitsuri English narrator voice (replaces Villager temporarily)', () => {
  const EXPECTED_ID = 'cbe13152c7ff4da98be9a95d448a1f39';
  const OLD_JA_ID = 'e0229f9c45e543219c4a10d9f3803337';
  const EXPECTED_AVATAR =
    'https://i.pinimg.com/474x/9c/1c/eb/9c1ceb2891d4719f188184b2a40e9c88.jpg';

  it('01: registers Mitsuri preset in NARRATOR_VOICES with English config', () => {
    expect(NARRATOR_VOICES.mitsuri).toBeDefined();
    expect(NARRATOR_VOICES.mitsuri.id).toBe('mitsuri');
    expect(NARRATOR_VOICES.mitsuri.name).toBe('Mitsuri');
    expect(NARRATOR_VOICES.mitsuri.shortLabel).toBe('Mitsuri');
    expect(NARRATOR_VOICES.mitsuri.lang).toBe('en');
    expect(NARRATOR_VOICES.mitsuri.langTag).toBe('en-US');
    expect(NARRATOR_VOICES.mitsuri.geminiVoice).toBe('Kore');
    expect(NARRATOR_VOICES.mitsuri.avatarUrl).toBe(EXPECTED_AVATAR);
  });

  it('02: uses exact Fish Audio reference ID cbe13152c7ff4da98be9a95d448a1f39', () => {
    expect(NARRATOR_VOICES.mitsuri.fishReferenceId).toBe(EXPECTED_ID);
    expect(NARRATOR_VOICES.mitsuri.fishReferenceId).not.toBe(OLD_JA_ID);
    expect(NARRATOR_VOICES.mitsuri.fishUrl).toBe(`https://fish.audio/m/${EXPECTED_ID}/`);
  });

  it('03: keeps Gojo Satoru strictly Japanese', () => {
    expect(NARRATOR_VOICES.gojo_satoru.lang).toBe('ja');
    expect(NARRATOR_VOICES.gojo_satoru.langTag).toBe('ja-JP');
  });

  it('04: resolves explicit mitsuri and English auto preference to mitsuri', () => {
    expect(resolveNarratorForText('mitsuri', 'Hello world', 'en').id).toBe('mitsuri');
    expect(resolveNarratorForText('auto', 'Hello world', 'en', 'mitsuri', 'gojo_satoru').id).toBe('mitsuri');
    expect(resolveNarratorForText('auto', 'Hello world', 'en', 'villager', 'gojo_satoru').id).toBe('mitsuri');
  });

  it('05: resolves Japanese hints and Japanese kana text to gojo_satoru', () => {
    expect(resolveNarratorForText('auto', 'テストです。', 'ja', 'mitsuri', 'gojo_satoru').id).toBe('gojo_satoru');
    expect(resolveNarratorForText('auto', '桜餅がとても美味しいですね！', '', 'mitsuri', 'gojo_satoru').id).toBe('gojo_satoru');
  });

  it('06: directive instructs strict natural English and forbids sparkles/tags', () => {
    const directive = getNarratorChatPromptDirective('mitsuri');
    expect(directive).toContain('MITSURI KANROJI ENGLISH STYLE');
    expect(directive).toContain('STRICTLY speak in natural English');
    expect(directive).toContain('NEVER use Gemini star/sparkle emojis');
    expect(directive).toContain('NEVER output Fish Audio emotion bracket tags');
  });

  it('07: styleNarrationScript strips Japanese characters and keeps warm English framing', () => {
    const out = styleNarrationScript('Your setup is ready! 桜餅', NARRATOR_VOICES.mitsuri);
    expect(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/.test(out)).toBe(false);
    expect(out.toLowerCase()).toContain('setup is ready');
    expect(hasPersonaSignature(out, 'mitsuri')).toBe(true);
  });

  it('08: cleans emojis, kaomoji, and code blocks before speaking', () => {
    const cleaned = cleanTextForNarration('Oh wow✨ (≧▽≦) ```ts\nconst a = 1;\n``` Ready!');
    expect(cleaned).not.toContain('✨');
    expect(cleaned).not.toContain('(≧▽≦)');
    expect(cleaned).not.toContain('const a');
    expect(cleaned).toContain('Ready!');
  });

  it('09: splits long English Mitsuri text cleanly within maxChunkChars', () => {
    const longEn = Array.from({ length: 16 }, (_, i) => `Point ${i + 1} is completely verified and clear.`).join(' ');
    const styled = styleNarrationScript(longEn, NARRATOR_VOICES.mitsuri);
    const chunks = splitNarrationChunks(styled, 160, 20);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(160);
    }
  });

  it('10: computes distinct speech segment cache hashes and updates ChatInput/App/API', () => {
    const text = normalizeSpeechPunctuation('Great job on this chart!');
    expect(computeSpeechSegmentHash('mitsuri', text)).not.toBe(computeSpeechSegmentHash('gojo_satoru', text));
    const chatInputSrc = readRepoFile('src/components/ChatInput.tsx');
    expect(chatInputSrc).toContain('getVisibleNarratorsForLanguage');
    expect(chatInputSrc).toContain('data-testid="narrator-picker-btn"');
    expect(readRepoFile('src/App.tsx')).toContain("preset.id === 'mitsuri'");
    expect(readRepoFile('api/_app.ts')).toContain("req.body?.preferredEnglishNarrator === 'mitsuri'");
  });
});
