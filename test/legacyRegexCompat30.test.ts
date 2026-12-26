import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { polishVietnameseTextSpacing } from '../api/_llmFailover';
import { maskMedicalPii, unmaskMedicalPii } from '../src/lib/medicalEngine';
import {
  annotateAudioEmotionsAndEmphasis,
  normalizeSpeechPunctuation,
  splitNarrationChunks,
  stripEmoticonsAndEmojis,
} from '../src/lib/narratorVoices';

const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string, exts: RegExp): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      results.push(...walkFiles(full, exts));
    } else if (exts.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const UNSAFE_GROUP_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: 'lookbehind', re: /\(\?<[=!]/g },
  { name: 'namedGroup', re: /\(\?<[A-Za-z_$][A-Za-z0-9_$]*>/g },
  { name: 'namedBackref', re: /\\k<[A-Za-z_$][A-Za-z0-9_$]*>/g },
  { name: 'inlineModifier', re: /\(\?[ims-]+:/g },
];

describe('legacy iOS Safari & old Chrome regex compatibility (30 tests)', () => {
  // 1-4: Static source safety checks across src/ and api/
  it('T01: src/ contains zero lookbehind assertions (?<= or (?<!', () => {
    const files = walkFiles(path.join(ROOT, 'src'), /\.(ts|tsx|js|jsx|mjs|cjs)$/);
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\(\?<[=!]/.test(content)) hits.push(path.relative(ROOT, file));
    }
    expect(hits).toEqual([]);
  });

  it('T02: src/ contains zero named capture groups (?<name> or \\k<name>', () => {
    const files = walkFiles(path.join(ROOT, 'src'), /\.(ts|tsx|js|jsx|mjs|cjs)$/);
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\(\?<[A-Za-z_$][A-Za-z0-9_$]*>|\\k<[A-Za-z_$][A-Za-z0-9_$]*>/.test(content)) {
        hits.push(path.relative(ROOT, file));
      }
    }
    expect(hits).toEqual([]);
  });

  it('T03: src/ contains zero inline regex modifier groups (?i:/?m:/?s:', () => {
    const files = walkFiles(path.join(ROOT, 'src'), /\.(ts|tsx|js|jsx|mjs|cjs)$/);
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      if (/\(\?[ims-]+:/.test(content)) hits.push(path.relative(ROOT, file));
    }
    expect(hits).toEqual([]);
  });

  it('T04: api/ contains zero incompatible regex group specifiers', () => {
    const files = walkFiles(path.join(ROOT, 'api'), /\.(ts|tsx|js|jsx|mjs|cjs)$/);
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const { name, re } of UNSAFE_GROUP_PATTERNS) {
        re.lastIndex = 0;
        if (re.test(content)) hits.push(`${path.relative(ROOT, file)}:${name}`);
      }
    }
    expect(hits).toEqual([]);
  });

  // 5-9: Built bundle checks (dist/assets/*.js & dist/server.cjs)
  it('T05: dist/assets index chunk contains zero unsafe regex group specifiers', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const indexFiles = fs.readdirSync(assetsDir).filter((f) => /^index-.*\.js$/.test(f));
    expect(indexFiles.length).toBeGreaterThan(0);
    for (const f of indexFiles) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8');
      for (const { re } of UNSAFE_GROUP_PATTERNS) {
        re.lastIndex = 0;
        expect(re.test(content)).toBe(false);
      }
    }
  });

  it('T06: dist/assets MarkdownRenderer chunk contains zero unsafe regex group specifiers', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const files = fs.readdirSync(assetsDir).filter((f) => /^MarkdownRenderer-.*\.js$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8');
      for (const { re } of UNSAFE_GROUP_PATTERNS) {
        re.lastIndex = 0;
        expect(re.test(content)).toBe(false);
      }
    }
  });

  it('T07: dist/assets vendor-markdown chunk patches mdast email autolink lookbehind', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const files = fs.readdirSync(assetsDir).filter((f) => /^vendor-markdown-.*\.js$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8');
      expect(content).not.toContain('(?<=^|\\s|\\p{P}|\\p{S})');
      expect(content).toContain('/([-.' + '\\w+]+)@([-\\w]+(?:\\.[-\\w]+)+)/gu');
      for (const { re } of UNSAFE_GROUP_PATTERNS) {
        re.lastIndex = 0;
        expect(re.test(content)).toBe(false);
      }
    }
  });

  it('T08: dist/assets ganttDiagram chunk replaces named (?<ids>) groups with positional group [1]', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const files = fs.readdirSync(assetsDir).filter((f) => /^ganttDiagram-.*\.js$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8');
      expect(content).not.toContain('(?<ids>');
      expect(content).not.toContain('.groups.ids');
      expect(content).toContain('/^after\\s+([\\d\\w- ]+)/');
      expect(content).toContain('/^until\\s+([\\d\\w- ]+)/');
    }
  });

  it('T09: dist/assets mermaid.core chunk replaces marked (?<a>)/(?<b>) named groups and keeps only try/catch feature detect', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const files = fs.readdirSync(assetsDir).filter((f) => /^mermaid\.core-.*\.js$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const content = fs.readFileSync(path.join(assetsDir, f), 'utf8');
      expect(content).not.toContain('(?<a>');
      expect(content).not.toContain('(?<b>');
      expect(content).not.toContain('\\k<a>');
      expect(content).not.toContain('\\k<b>');
      expect(content).not.toContain('"(?<!`)()"');
      expect(content).toContain('(`+)[^`]+\\1(?!`)');
      expect(content).toContain('(`+)[^`]+\\3(?!`)');
    }
  });

  it('T10: dist/server.cjs contains zero unsafe regex group specifiers', () => {
    const content = fs.readFileSync(path.join(ROOT, 'dist', 'server.cjs'), 'utf8');
    for (const { re } of UNSAFE_GROUP_PATTERNS) {
      re.lastIndex = 0;
      expect(re.test(content)).toBe(false);
    }
  });

  // 11-15: polishVietnameseTextSpacing & MarkdownRenderer parity
  it('T11: collapses 3+ identical Vietnamese words at start of string', () => {
    expect(polishVietnameseTextSpacing('sâu sâu sâu')).toBe('sâu');
  });

  it('T12: collapses 3+ identical Vietnamese words mid-sentence while preserving leading space', () => {
    expect(polishVietnameseTextSpacing('tôi rất rất rất vui')).toBe('tôi rất vui');
  });

  it('T13: preserves legitimate 2-word Vietnamese reduplications', () => {
    expect(polishVietnameseTextSpacing('nhìn xa xa thấy nhẹ nhẹ')).toBe('nhìn xa xa thấy nhẹ nhẹ');
  });

  it('T14: collapses two adjacent triple-word loops separated by a single space', () => {
    expect(polishVietnameseTextSpacing('hay hay hay quá quá quá')).toBe('hay quá');
  });

  it('T15: respects word boundary when preceded by a letter (does not collapse partial word)', () => {
    expect(polishVietnameseTextSpacing('xabc abc abc')).toBe('xabc abc abc');
    expect(polishVietnameseTextSpacing('xabc abc abc abc')).toBe('xabc abc');
  });

  // 16-20: medicalEngine.ts Vietnamese phone masking
  it('T16: masks Vietnamese phone at start of string and unmasks identically', () => {
    const raw = '0912345678';
    const res = maskMedicalPii(raw);
    expect(res.maskedText).toMatch(/^\[SDT_\d+\]$/);
    expect(unmaskMedicalPii(res.maskedText, res.tokenMap)).toBe(raw);
  });

  it('T17: masks Vietnamese phone immediately after punctuation without losing prefix', () => {
    const raw = 'SĐT:0987654321, gọi lại nhé';
    const res = maskMedicalPii(raw);
    expect(res.maskedText).toMatch(/^SĐT:\[SDT_\d+\], gọi lại nhé$/);
    expect(unmaskMedicalPii(res.maskedText, res.tokenMap)).toBe(raw);
  });

  it('T18: masks two adjacent Vietnamese phone numbers separated by a space', () => {
    const raw = '0912345678 0387654321';
    const res = maskMedicalPii(raw);
    expect(res.maskedText).toMatch(/^\[SDT_\d+\] \[SDT_\d+\]$/);
    expect(unmaskMedicalPii(res.maskedText, res.tokenMap)).toBe(raw);
  });

  it('T19: masks +84 international Vietnamese phone number format', () => {
    const raw = 'Liên hệ +84912345678 gấp';
    const res = maskMedicalPii(raw);
    expect(res.maskedText).toMatch(/^Liên hệ \[SDT_\d+\] gấp$/);
    expect(unmaskMedicalPii(res.maskedText, res.tokenMap)).toBe(raw);
  });

  it('T20: does not mask 11+ digit numeric IDs containing a phone-like suffix', () => {
    const raw = 'Mã GD: 10912345678';
    const res = maskMedicalPii(raw);
    expect(res.maskedText).toBe(raw);
  });

  // 21-26: narratorVoices.ts emoticon stripping, punctuation spacing & sentence splitting
  it('T21: strips emoticons at start, middle, and adjacent positions', () => {
    expect(stripEmoticonsAndEmojis(':) :) xin chào UwU,OwO <3')).toBe('xin chào ,');
  });

  it('T22: strips parenthesized emoticons while preserving surrounding text', () => {
    expect(stripEmoticonsAndEmojis('hello (xD) world')).toBe('hello ( ) world');
  });

  it('T23: preserves clock times and ratios while stripping standalone emoticons', () => {
    expect(stripEmoticonsAndEmojis('Hẹn lúc 10:30 tỉ lệ 3:1 :)')).toBe('Hẹn lúc 10:30 tỉ lệ 3:1');
  });

  it('T24: collapses spaces before punctuation except right after closing bracket ]', () => {
    expect(normalizeSpeechPunctuation('Xin chào , bạn khỏe không ?')).toBe('Xin chào, bạn khỏe không?');
    expect(normalizeSpeechPunctuation('[playful] , hello !')).toBe('[playful] , hello!');
    expect(normalizeSpeechPunctuation('[playful]  , hello')).toBe('[playful] , hello');
  });

  it('T25: splitNarrationChunks keeps decimal numbers intact and splits English/CJK sentences', () => {
    const text = 'Version 1.2 is out. Cool! 你好。世界！'.repeat(20);
    const chunks = splitNarrationChunks(text, 60);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 60)).toBe(true);
    expect(chunks.some((c) => c.includes('Version 1.2 is out.'))).toBe(true);
  });

  it('T26: annotateAudioEmotionsAndEmphasis splits sentences cleanly without lookbehind', () => {
    const out = annotateAudioEmotionsAndEmphasis('We built it! Version 2.0 is ready. Nice work?', 'playful');
    expect(out).toContain('Version 2.0 is Ready.');
    expect(out).toContain('[');
  });

  // 27-29: Patched third-party regex semantic verification
  it('T27: patched mdast email regex matches valid emails with zero lookbehind', () => {
    const emailRe = /([-.\w+]+)@([-\w]+(?:\.[-\w]+)+)/gu;
    const matches = Array.from('Contact a.b+1@example.co.uk or test@site.org'.matchAll(emailRe), (m) => m[0]);
    expect(matches).toEqual(['a.b+1@example.co.uk', 'test@site.org']);
  });

  it('T28: patched gantt after/until regexes capture task IDs via positional group [1]', () => {
    const afterRe = /^after\s+([\d\w- ]+)/;
    const untilRe = /^until\s+([\d\w- ]+)/;
    expect(afterRe.exec('after task_1 task-2')?.[1]).toBe('task_1 task-2');
    expect(untilRe.exec('until milestone-a')?.[1]).toBe('milestone-a');
  });

  it('T29: patched marked blockSkip regex preserves group indices r[1], r[2], r[3]', () => {
    const blockSkip =
      /\[(?:[^\[\]`]|(`+)[^`]+\1(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)|(^|[^`])(`+)[^`]+\3(?!`)|<(?! )[^<>]*?>/g;
    const codeMatch = blockSkip.exec('x ``code`` y');
    expect(codeMatch).not.toBeNull();
    expect(codeMatch?.[2]).toBe(' ');
    expect(codeMatch?.[3]).toBe('``');
  });

  // 30: Global dist/assets sweep + src file count guard
  it('T30: all dist/assets/*.js only contain allowlisted try/catch feature-detects and src/ keeps 98 files', () => {
    const assetsDir = path.join(ROOT, 'dist', 'assets');
    const unexpected: string[] = [];
    for (const name of fs.readdirSync(assetsDir)) {
      if (!name.endsWith('.js')) continue;
      const txt = fs.readFileSync(path.join(assetsDir, name), 'utf8');
      for (const { name: kind, re } of UNSAFE_GROUP_PATTERNS) {
        re.lastIndex = 0;
        let m: RegExpExecArray | null;
        while ((m = re.exec(txt)) !== null) {
          const context = txt.slice(Math.max(0, m.index - 40), Math.min(txt.length, m.index + 80));
          const isTryCatchDetect =
            context.includes('new RegExp("(?<=1)(?<!1)")') ||
            context.includes('"(?<a>b)"');
          if (!isTryCatchDetect) {
            unexpected.push(`${name}:${kind}@${m.index}:${context}`);
          }
        }
      }
    }
    expect(unexpected).toEqual([]);
    const srcFiles = walkFiles(path.join(ROOT, 'src'), /.*/);
    expect(srcFiles.length).toBe(98);
  });
});
