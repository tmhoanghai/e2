import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Theme, Language } from '../src/types';
import {
  THEME_HTML_CLASSES,
  UNKNOWN_FONT_FAMILY,
  applyThemeToDocument,
  getThemeDocumentClasses,
  isLightTheme,
  isTransparentCanvasTheme,
  parseStoredTheme,
} from '../src/lib/themeUtils';
import { UI_TRANSLATIONS } from '../src/constants';
import {
  AT_THEME_ENTRIES,
  getAtCommandSuggestions,
  parseAtCommand,
  resolveAtTheme,
} from '../src/lib/physicsSimHelpers';
import {
  HOLLOW_PURPLE_AUDIO_URL,
  HOLLOW_PURPLE_TIMELINE,
  UnlimitedVoidBackground,
} from '../src/components/AmbientEffects';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), 'utf8');

describe('Theme ??? (Unlimited Void + JJK Font + Hollow Purple Nuke & Glass Shatter) - 30 tests', () => {
  const ambientSrc = read('src/components/AmbientEffects.tsx');
  const appSrc = read('src/App.tsx');
  const cssSrc = read('src/index.css');
  const htmlSrc = read('index.html');
  const msgSrc = read('src/components/MessageList.tsx');
  const inputSrc = read('src/components/ChatInput.tsx');
  const sidebarSrc = read('src/components/Sidebar.tsx');

  it('01: Theme.UNKNOWN equals "???"', () => {
    expect(Theme.UNKNOWN).toBe('???');
  });

  it('02: Theme.UNKNOWN is placed immediately after Theme.PIXEL in Theme enum order', () => {
    const vals = Object.values(Theme);
    const pixelIdx = vals.indexOf(Theme.PIXEL);
    const unknownIdx = vals.indexOf(Theme.UNKNOWN);
    expect(pixelIdx).toBeGreaterThan(-1);
    expect(unknownIdx).toBe(pixelIdx + 1);
  });

  it('03: parseStoredTheme parses "???" accurately', () => {
    expect(parseStoredTheme('???')).toBe(Theme.UNKNOWN);
    expect(parseStoredTheme('  ???  ')).toBe(Theme.UNKNOWN);
  });

  it('04: THEME_HTML_CLASSES includes "unknown-theme"', () => {
    expect(THEME_HTML_CLASSES).toContain('unknown-theme');
  });

  it('05: getThemeDocumentClasses returns ["unknown-theme", "dark"] for Theme.UNKNOWN', () => {
    expect(getThemeDocumentClasses(Theme.UNKNOWN)).toEqual(['unknown-theme', 'dark']);
  });

  it('06: Theme.UNKNOWN is dark and uses a transparent canvas backdrop', () => {
    expect(isLightTheme(Theme.UNKNOWN)).toBe(false);
    expect(isTransparentCanvasTheme(Theme.UNKNOWN)).toBe(true);
  });

  it('07: applyThemeToDocument sets data-theme="???" and unknown-theme class', () => {
    const attrs: Record<string, string> = {};
    const classes = new Set<string>();
    const fakeDoc = {
      documentElement: {
        style: { colorScheme: '' },
        setAttribute: (k: string, v: string) => { attrs[k] = v; },
        classList: {
          add: (...xs: string[]) => xs.forEach((x) => classes.add(x)),
          remove: (...xs: string[]) => xs.forEach((x) => classes.delete(x)),
        },
      },
    } as unknown as Document;

    applyThemeToDocument(Theme.UNKNOWN, fakeDoc);
    expect(attrs['data-theme']).toBe('???');
    expect(classes.has('unknown-theme')).toBe(true);
    expect(classes.has('dark')).toBe(true);
    expect(fakeDoc.documentElement.style.colorScheme).toBe('dark');
  });

  it('08: UI_TRANSLATIONS defines "???" theme label across all 7 languages', () => {
    for (const lang of Object.values(Language)) {
      expect(UI_TRANSLATIONS[lang].themes[Theme.UNKNOWN]).toBe('???');
    }
  });

  it('09: AT_THEME_ENTRIES includes "???" immediately after Pixel', () => {
    const pixelIdx = AT_THEME_ENTRIES.findIndex((e) => e.theme === 'Pixel');
    const unknownIdx = AT_THEME_ENTRIES.findIndex((e) => e.theme === '???');
    expect(unknownIdx).toBe(pixelIdx + 1);
  });

  it('10: resolveAtTheme resolves aliases ???, unknown, void, gojo, jjk, hollow', () => {
    for (const alias of ['???', 'unknown', 'void', 'gojo', 'jjk', 'hollow']) {
      expect(resolveAtTheme(alias)?.theme).toBe('???');
    }
  });

  it('11: parseAtCommand parses "@theme void" and "@theme ???" to Theme "???"', () => {
    expect(parseAtCommand('@theme void')).toEqual({ kind: 'theme', theme: '???', label: '???' });
    expect(parseAtCommand('@theme ???')).toEqual({ kind: 'theme', theme: '???', label: '???' });
  });

  it('12: getAtCommandSuggestions shows "???" under @theme autocomplete', () => {
    const sugg = getAtCommandSuggestions('@theme ', Language.VIETNAMESE);
    expect(sugg.active).toBe(true);
    expect(sugg.items.some((i) => i.syntax.includes('???'))).toBe(true);
  });

  it('13: index.html loads Vietnamese-native Pixel fonts (Tiny5/Handjet) and JJK fonts (Cormorant Garamond + Yuji Syuku)', () => {
    expect(htmlSrc).toContain('family=Tiny5');
    expect(htmlSrc).toContain('family=Handjet');
    expect(htmlSrc).toContain('family=Cormorant+Garamond');
    expect(htmlSrc).toContain('family=Yuji+Syuku');
  });

  it('14: UNKNOWN_FONT_FAMILY and .unknown-theme CSS prioritize Cormorant Garamond ahead of Yuji Syuku for clean Vietnamese glyphs', () => {
    expect(UNKNOWN_FONT_FAMILY).toContain('Cormorant Garamond');
    expect(UNKNOWN_FONT_FAMILY).toContain('Yuji Syuku');
    expect(UNKNOWN_FONT_FAMILY.indexOf('Cormorant Garamond')).toBeLessThan(UNKNOWN_FONT_FAMILY.indexOf('Yuji Syuku'));
    expect(cssSrc).toContain('.unknown-theme');
    expect(cssSrc).toContain("'Cormorant Garamond', 'Yuji Syuku'");
  });

  it('15: Gojo maximum hollow purple MP3 asset exists in public/asset/', () => {
    const mp3Path = path.resolve(ROOT, "public/asset/Gojo's maximum hollow purple - Hexal.mp3");
    expect(fs.existsSync(mp3Path)).toBe(true);
    expect(fs.statSync(mp3Path).size).toBeGreaterThan(10000);
  });

  it('16: HOLLOW_PURPLE_AUDIO_URL decodes cleanly to the exact public MP3 filename', () => {
    expect(decodeURI(HOLLOW_PURPLE_AUDIO_URL)).toBe("/asset/Gojo's maximum hollow purple - Hexal.mp3");
  });

  it('17: UnlimitedVoidBackground component is exported from AmbientEffects.tsx', () => {
    expect(typeof UnlimitedVoidBackground).toBe('function');
  });

  it('18: Hollow Purple timeline hits merge 16.45s, nuke blast 18.0s, 0.5s white-purple flash end 18.5s, restore 26.0s', () => {
    expect(HOLLOW_PURPLE_TIMELINE.mergeTime).toBe(16.45);
    expect(HOLLOW_PURPLE_TIMELINE.blastTime).toBe(18.0);
    expect(HOLLOW_PURPLE_TIMELINE.flashEnd).toBe(18.5);
    expect(HOLLOW_PURPLE_TIMELINE.restoreTime).toBe(26.0);
    expect(HOLLOW_PURPLE_TIMELINE.idleTime).toBeGreaterThan(26.0);
  });

  it('19: UnlimitedVoidBackground contains the Unlimited Void WebGL shader uniforms & ink brush stamps', () => {
    expect(ambientSrc).toContain('uniform float uBhScale;');
    expect(ambientSrc).toContain('uniform float uBhTwist;');
    expect(ambientSrc).toContain('uniform float uDustReveal;');
    expect(ambientSrc).toContain('createVoidInkStamp');
    expect(ambientSrc).toContain('createVoidDryBrush');
  });

  it('20: UnlimitedVoidBackground contains Hollow Purple shader (Blue, Red, Catalyst, Orb, Aftermath Vortex)', () => {
    expect(ambientSrc).toContain('vec4 drawBlue(');
    expect(ambientSrc).toContain('vec4 drawRed(');
    expect(ambientSrc).toContain('vec4 drawPurpleCatalyst(');
    expect(ambientSrc).toContain('vec4 drawHollowPurpleOrb(');
    expect(ambientSrc).toContain('vec4 drawAftermathVortex(');
  });

  it('21: UnlimitedVoidBackground removes click/Space/B replay listeners and timer HUD overlay', () => {
    const startIdx = ambientSrc.indexOf('// --- UnlimitedVoidBackground');
    const slice = ambientSrc.slice(startIdx);
    expect(slice).not.toContain('timerText');
    expect(slice).not.toContain('controls-hint');
    expect(slice).not.toContain("addEventListener('click'");
    expect(slice).not.toContain("addEventListener('keydown'");
    expect(slice).not.toContain('Space');
  });

  it('22: UnlimitedVoidBackground captures Unlimited Void snapshot & shatters domain into glass shards', () => {
    expect(ambientSrc).toContain('preserveDrawingBuffer: true');
    expect(ambientSrc).toContain('captureDomainSnapshot');
    expect(ambientSrc).toContain('buildDomainGlassShards');
    expect(ambientSrc).toContain('domainHiddenRef.current = true');
  });

  it('23: Glass shatter restores Unlimited Void cleanly at restoreTime (26.0s)', () => {
    expect(ambientSrc).toContain('seqTime >= HOLLOW_PURPLE_TIMELINE.restoreTime');
    expect(ambientSrc).toContain('domainHiddenRef.current = false');
    expect(ambientSrc).toContain("onPhaseChangeRef.current?.('restoring')");
  });

  it('24: App.tsx wires UnlimitedVoidBackground, lazy import, and unknown-theme root class', () => {
    expect(appSrc).toContain("import('./components/AmbientEffects').then(m => ({ default: m.UnlimitedVoidBackground }))");
    expect(appSrc).toContain("theme === Theme.UNKNOWN ? 'unknown-theme' : ''");
    expect(appSrc).toContain('<UnlimitedVoidBackground');
  });

  it('25: App.tsx triggers Hollow Purple + Gojo MP3 audio on handleClear in Theme.UNKNOWN', () => {
    expect(appSrc).toContain('if (theme === Theme.UNKNOWN)');
    expect(appSrc).toContain('playHollowAudio()');
    expect(appSrc).toContain('setHollowTrigger(prev => prev + 1)');
    expect(appSrc).toContain('new Audio(HOLLOW_PURPLE_AUDIO_URL)');
  });

  it('26: App.tsx hides all UI on nuke explosion and restores UI + stops audio at restoring/idle', () => {
    expect(appSrc).toContain("if (phase === 'nuke')");
    expect(appSrc).toContain('setIsUiHidden(true)');
    expect(appSrc).toContain("else if (phase === 'restoring')");
    expect(appSrc).toContain('setIsUiHidden(false)');
    expect(appSrc).toContain('stopHollowAudio()');
  });

  it('27: App.tsx stops Hollow Purple audio and resets state when switching away from Theme.UNKNOWN', () => {
    expect(appSrc).toContain("if (theme !== Theme.UNKNOWN && hollowPhase !== 'idle')");
    expect(appSrc).toContain("setHollowPhase('idle')");
  });

  it('28: Theme switcher menu renders Infinity icon for Theme.UNKNOWN', () => {
    expect(appSrc).toContain('theme === Theme.UNKNOWN ? <InfinityIcon');
    expect(appSrc).toContain('th === Theme.UNKNOWN ? <InfinityIcon');
  });

  it('29: Sidebar, MessageList, and ChatInput use Six Eyes glow, black TheMaster, zero purple UI, and lock chat bar while clearing', () => {
    expect(sidebarSrc).toContain('theme === Theme.UNKNOWN');
    expect(sidebarSrc).toContain('text-black drop-shadow-[0_0_4px_rgba(186,230,253,0.65)]');
    expect(msgSrc).toContain('unknown-void-bubble-ai');
    expect(msgSrc).toContain('unknown-void-bubble-user');
    expect(msgSrc).toContain('text-black tracking-[0.28em]');
    expect(inputSrc).toContain('case Theme.UNKNOWN:');
    expect(inputSrc).toContain('const isClearLocked = Boolean(');
    expect(inputSrc).toContain('data-clear-locked={isClearLocked ? "true" : undefined}');
    expect(inputSrc).toContain('disabled={isClearLocked}');
    expect(appSrc).toContain('isClearLocked={Boolean(');
    const unknownBlockStart = inputSrc.indexOf('case Theme.UNKNOWN:');
    const unknownBlockEnd = inputSrc.indexOf('case Theme.LIGHT:');
    const unknownBlock = inputSrc.slice(unknownBlockStart, unknownBlockEnd);
    expect(unknownBlock).toContain('six-eyes-bar');
    expect(unknownBlock).toContain('six-eyes-bar-focused');
    expect(unknownBlock).toContain('six-eyes-send-btn');
    expect(unknownBlock).not.toContain('purple');
    expect(unknownBlock).not.toContain('violet');
    expect(cssSrc).not.toContain('rgba(168, 85, 247, 0.34)');
    expect(cssSrc).toContain('.six-eyes-send-btn');
    expect(appSrc).not.toContain('Theme.UNKNOWN ? <InfinityIcon size={16} className="text-purple-400"');
    expect(appSrc).not.toContain('Theme.UNKNOWN ? <InfinityIcon size={14} className="text-purple-400"');
  });

  it('30: src/ directory remains strictly 98 files with zero extra files added', () => {
    const countFiles = (dir: string): number => {
      let n = 0;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        n += e.isDirectory() ? countFiles(p) : 1;
      }
      return n;
    };
    expect(countFiles(path.resolve(ROOT, 'src'))).toBe(98);
  });
});
