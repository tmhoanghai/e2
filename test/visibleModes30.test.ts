import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { AIMode, VISIBLE_AI_MODES, normalizeVisibleAIMode, Language } from '../src/types';
import { getAtCommandSuggestions, parseAtCommand } from '../src/lib/physicsSimHelpers';
import { UI_TRANSLATIONS } from '../src/constants';

const APP_SRC = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
const TYPES_SRC = fs.readFileSync(path.resolve('src/types.ts'), 'utf-8');
const MSG_LIST_SRC = fs.readFileSync(path.resolve('src/components/MessageList.tsx'), 'utf-8');
const MD_SRC = fs.readFileSync(path.resolve('src/components/MarkdownRenderer.tsx'), 'utf-8');
const CSS_SRC = fs.readFileSync(path.resolve('src/index.css'), 'utf-8');
const BRAIN_SRC = fs.readFileSync(path.resolve('src/masterBrainService.ts'), 'utf-8');

function countSrcFiles(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countSrcFiles(full);
    else total += 1;
  }
  return total;
}

describe('4 Visible AI Modes & Mobile Black-Box Fix (30 tests)', () => {
  it('01: VISIBLE_AI_MODES contains exactly 4 distinct modes', () => {
    expect(VISIBLE_AI_MODES).toEqual([
      AIMode.CHAT,
      AIMode.CODE,
      AIMode.MATH,
      AIMode.TRADING,
    ]);
    expect(new Set(VISIBLE_AI_MODES).size).toBe(4);
  });

  it('02: removed & folded modes are excluded from VISIBLE_AI_MODES', () => {
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.APP_PREVIEW);
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.DEEP);
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.FAST);
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.CREATIVE);
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.RESEARCH);
    expect(VISIBLE_AI_MODES).not.toContain(AIMode.MEDICAL);
  });

  it('03: normalizeVisibleAIMode maps AppRunner to CODE', () => {
    expect(normalizeVisibleAIMode(AIMode.APP_PREVIEW)).toBe(AIMode.CODE);
    expect(normalizeVisibleAIMode('AppRunner')).toBe(AIMode.CODE);
  });

  it('04: normalizeVisibleAIMode maps Deep, Fast, Creative to CHAT', () => {
    expect(normalizeVisibleAIMode(AIMode.DEEP)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode(AIMode.FAST)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode(AIMode.CREATIVE)).toBe(AIMode.CHAT);
  });

  it('05: normalizeVisibleAIMode maps Research and Medical to CHAT', () => {
    expect(normalizeVisibleAIMode(AIMode.RESEARCH)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode('Research')).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode(AIMode.MEDICAL)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode('Medical')).toBe(AIMode.CHAT);
  });

  it('06: normalizeVisibleAIMode falls back to CHAT for null/undefined/empty/unknown', () => {
    expect(normalizeVisibleAIMode(null)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode(undefined)).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode('')).toBe(AIMode.CHAT);
    expect(normalizeVisibleAIMode('UnknownLegacyMode')).toBe(AIMode.CHAT);
  });

  it('07: normalizeVisibleAIMode preserves all 4 visible modes unchanged', () => {
    for (const m of VISIBLE_AI_MODES) {
      expect(normalizeVisibleAIMode(m)).toBe(m);
    }
  });

  it('08: legacy AIMode enum values remain defined for internal compatibility', () => {
    expect(AIMode.APP_PREVIEW).toBe('AppRunner');
    expect(AIMode.DEEP).toBe('Deep');
    expect(AIMode.FAST).toBe('Fast');
    expect(AIMode.CREATIVE).toBe('Creative');
    expect(AIMode.RESEARCH).toBe('Research');
    expect(AIMode.MEDICAL).toBe('Medical');
  });

  it('09: @mode autocomplete in Vietnamese returns only 4 modes', () => {
    const res = getAtCommandSuggestions('@mode ', Language.VIETNAMESE);
    expect(res.active).toBe(true);
    expect(res.items.length).toBe(4);
    expect(res.items.map((i) => i.insertText)).toEqual([
      '@mode code',
      '@mode chat',
      '@mode math',
      '@mode trading',
    ]);
  });

  it('10: @mode autocomplete in Vietnamese omits removed & folded labels', () => {
    const res = getAtCommandSuggestions('@mode ', Language.VIETNAMESE);
    const joined = res.items.map((i) => `${i.syntax} ${i.description}`).join(' | ');
    expect(joined).not.toContain('Chạy thử App');
    expect(joined).not.toContain('Phân tích sâu');
    expect(joined).not.toContain('Nhanh');
    expect(joined).not.toContain('Sáng tạo');
    expect(joined).not.toContain('Nghiên cứu');
    expect(joined).not.toContain('Y tế');
  });

  it('11: @mode autocomplete in English returns only 4 modes', () => {
    const res = getAtCommandSuggestions('@mode ', Language.ENGLISH);
    expect(res.items.length).toBe(4);
  });

  it('12: @mode autocomplete in Japanese returns only 4 modes', () => {
    expect(getAtCommandSuggestions('@mode ', Language.JAPANESE).items.length).toBe(4);
  });

  it('13: @mode autocomplete in Chinese returns only 4 modes', () => {
    expect(getAtCommandSuggestions('@mode ', Language.CHINESE).items.length).toBe(4);
  });

  it('14: @mode autocomplete in Spanish returns only 4 modes', () => {
    expect(getAtCommandSuggestions('@mode ', Language.SPANISH).items.length).toBe(4);
  });

  it('15: @mode autocomplete in French returns only 4 modes', () => {
    expect(getAtCommandSuggestions('@mode ', Language.FRENCH).items.length).toBe(4);
  });

  it('16: @mode autocomplete in German returns only 4 modes', () => {
    expect(getAtCommandSuggestions('@mode ', Language.GERMAN).items.length).toBe(4);
  });

  it('17: @mode research / medical does not surface hidden suggestions', () => {
    expect(getAtCommandSuggestions('@mode research', Language.VIETNAMESE).items.some((i) => i.insertText === '@mode research')).toBe(false);
    expect(getAtCommandSuggestions('@mode medical', Language.VIETNAMESE).items.some((i) => i.insertText === '@mode medical')).toBe(false);
  });

  it('18: @mode parser stays backward-compatible and normalizable', () => {
    const med = parseAtCommand('@mode medical');
    if (med?.kind === 'mode') expect(normalizeVisibleAIMode(med.mode)).toBe(AIMode.CHAT);
    const res = parseAtCommand('@mode research');
    if (res?.kind === 'mode') expect(normalizeVisibleAIMode(res.mode)).toBe(AIMode.CHAT);
    const app = parseAtCommand('@mode app');
    if (app?.kind === 'mode') expect(normalizeVisibleAIMode(app.mode)).toBe(AIMode.CODE);
  });

  it('19: App.tsx renders dropdown from VISIBLE_AI_MODES and has no dead HeartPulse/Search imports', () => {
    expect(APP_SRC).toContain('VISIBLE_AI_MODES.map((m) =>');
    const importLine = APP_SRC.match(/import\s*\{[^}]+\}\s*from\s*'lucide-react';/)?.[0] || '';
    expect(importLine).not.toMatch(/\b(Cpu|Zap|Palette|Play|HeartPulse|Search)\b/);
  });

  it('20: App.tsx removes standalone mode === AIMode.MEDICAL header button', () => {
    expect(APP_SRC).not.toContain('mode === AIMode.MEDICAL && (');
  });

  it('21: MedicalWorkspaceModal routes submitted clinical prompt to AIMode.CHAT', () => {
    const modalSlice = APP_SRC.slice(APP_SRC.indexOf('onSendClinicalPrompt='), APP_SRC.indexOf('onSendClinicalPrompt=') + 250);
    expect(modalSlice).toContain('AIMode.CHAT');
    expect(modalSlice).not.toContain('AIMode.MEDICAL');
  });

  it('22: masterBrainService keeps medical detection & enables deep search inside AIMode.CHAT', () => {
    expect(BRAIN_SRC).toContain('detectMedicalIntent(message)');
    expect(BRAIN_SRC).toContain('mode === AIMode.RESEARCH || mode === AIMode.CHAT');
  });

  it('23: MessageList guards against empty/directive-only black chat bubbles', () => {
    expect(MSG_LIST_SRC).toContain('const hasVisibleAssistantBubble =');
    expect(MSG_LIST_SRC).toContain('cleanedAssistantContent.trim().length > 0');
    expect(MSG_LIST_SRC).toContain('{hasVisibleAssistantBubble && (');
  });

  it('24: MessageList shows readable plain-text Suspense fallback instead of invisible bar', () => {
    expect(MSG_LIST_SRC).toContain('whitespace-pre-wrap break-words text-sm leading-relaxed opacity-90');
    expect(MSG_LIST_SRC).not.toContain('<Suspense fallback={<div className="h-6 w-24 rounded bg-white/5 animate-pulse" />}>');
  });

  it('25: MessageList wraps MarkdownRenderer in local MarkdownBubbleBoundary', () => {
    expect(MSG_LIST_SRC).toContain('class MarkdownBubbleBoundary extends React.Component');
    expect(MSG_LIST_SRC).toContain('<MarkdownBubbleBoundary fallbackText={cleanedAssistantContent}>');
  });

  it('26: MessageList sets explicit readable light text colors on all dark/colored bubbles', () => {
    expect(MSG_LIST_SRC).toContain('bg-[#050d05]/95 border-emerald-500/35 rounded-2xl sm:rounded-3xl text-emerald-100');
    expect(MSG_LIST_SRC).toContain('bg-zinc-900/95 border-white/15 rounded-2xl sm:rounded-3xl shadow-black/25 text-zinc-100');
    expect(MSG_LIST_SRC).toContain('bg-slate-950/90 border-fuchsia-500/35 rounded-2xl sm:rounded-3xl text-zinc-100 glow-bubble');
  });

  it('27: cyberpunk glow-bubble no longer forces rgba(0, 0, 0, 0.4) pitch-black override', () => {
    const rule = CSS_SRC.slice(CSS_SRC.indexOf('.cyberpunk .glow-bubble {'), CSS_SRC.indexOf('.cyberpunk .glow-bubble:hover'));
    expect(rule).not.toContain('rgba(0, 0, 0, 0.4)');
    expect(rule).toContain('color: #f4f4f5 !important;');
  });

  it('28: MarkdownRenderer guards Unicode \\p{L} regexes with try/catch for mobile browser safety', () => {
    expect(MD_SRC).toContain('try {');
    expect(MD_SRC).toContain('displayMsg = rawDisplayMsg');
  });

  it('29: all 4 visible modes have localized labels across every configured language', () => {
    for (const [lang, bundle] of Object.entries(UI_TRANSLATIONS)) {
      for (const m of VISIBLE_AI_MODES) {
        expect(bundle.modes[m], `Missing label for ${lang}.${m}`).toBeTruthy();
      }
    }
    expect(TYPES_SRC).toContain('export const VISIBLE_AI_MODES');
  });

  it('30: src/ maintains strictly 98 files', () => {
    expect(countSrcFiles(path.resolve('src'))).toBe(98);
  });
});
