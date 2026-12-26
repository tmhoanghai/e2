import { describe, expect, it, beforeEach } from 'vitest';
import {
  buildNarrationCacheKeys,
  clearNarrationAudioCache,
  getCachedNarrationAudio,
  getCachedNarrationAudioSync,
  getCachedSpeechSegmentSync,
  getCachedSpeechSegments,
  listCachedSegmentHashes,
  setCachedNarrationAudio,
  setCachedSpeechSegments,
  updateCachedDecodedBuffers,
} from '../src/lib/narratorAudioCache';
import { buildWorkspaceProject } from '../src/lib/workspaceBuilder';
import {
  isRetryableTradingFetchError,
  retryTradingFetcherWithBackoff,
} from '../api/_app';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { classifyImplicitVisualIntent, getSystemPrompt } from '../src/lib/neuralBridge';
import { isDynamicImportError } from '../src/lib/lazyWithRetry';
import {
  buildAtHelpMarkdown,
  getAtCommandSuggestions,
  parseAtCommand,
} from '../src/lib/physicsSimHelpers';
import ChatInput from '../src/components/ChatInput';
import { UI_TRANSLATIONS } from '../src/constants';
import { AIMode, Language, Theme } from '../src/types';

describe('narratorAudioCache', () => {
  beforeEach(() => {
    clearNarrationAudioCache();
  });

  it('builds distinct keys across narrators and work task flags', () => {
    const groxWork = buildNarrationCacheKeys({
      narratorId: 'grox',
      text: 'Done building the chart.',
      userPrompt: 've bieu do giup minh',
      isWorkTask: true,
      messageId: 'msg-1',
    });
    const groxChill = buildNarrationCacheKeys({
      narratorId: 'grox',
      text: 'Done building the chart.',
      userPrompt: 've bieu do giup minh',
      isWorkTask: false,
      messageId: 'msg-1',
    });
    const lookout = buildNarrationCacheKeys({
      narratorId: 'lookout3d',
      text: 'Done building the chart.',
      userPrompt: 've bieu do giup minh',
      isWorkTask: true,
      messageId: 'msg-1',
    });

    expect(groxWork.contentKey).not.toBe(groxChill.contentKey);
    expect(groxWork.contentKey).not.toBe(lookout.contentKey);
  });

  it('hits synchronously by exact key and by messageKey fallback without calling API again', async () => {
    const initialKeys = buildNarrationCacheKeys({
      narratorId: 'grox',
      text: 'Hello there, finished!',
      userPrompt: 'lam giup minh bai nay',
      isWorkTask: true,
      messageId: 'msg-42',
    });
    const sampleBytes = new Uint8Array([1, 2, 3, 4]);
    setCachedNarrationAudio(initialKeys, [{ bytes: sampleBytes, mimeType: 'audio/mpeg' }]);

    const syncExact = getCachedNarrationAudioSync(initialKeys);
    expect(syncExact?.chunks).toHaveLength(1);
    expect(Array.from(syncExact?.chunks[0].bytes || [])).toEqual([1, 2, 3, 4]);

    const replayKeysWithoutPrompt = buildNarrationCacheKeys({
      narratorId: 'grox',
      text: 'Hello there, finished!',
      userPrompt: '',
      isWorkTask: false,
      messageId: 'msg-42',
    });
    const syncFallback = getCachedNarrationAudioSync(replayKeysWithoutPrompt);
    expect(syncFallback?.chunks).toHaveLength(1);

    const asyncFallback = await getCachedNarrationAudio(replayKeysWithoutPrompt);
    expect(asyncFallback?.chunks).toHaveLength(1);
  });

  it('evicts oldest entries beyond 40 cached clips', () => {
    for (let i = 0; i < 45; i++) {
      const k = buildNarrationCacheKeys({
        narratorId: 'grox',
        text: `Clip number ${i}`,
        messageId: `m-${i}`,
      });
      setCachedNarrationAudio(k, [{ bytes: new Uint8Array([i + 1]), mimeType: 'audio/mpeg' }]);
    }

    const evicted = getCachedNarrationAudioSync(
      buildNarrationCacheKeys({ narratorId: 'grox', text: 'Clip number 0', messageId: 'm-0' })
    );
    const retained = getCachedNarrationAudioSync(
      buildNarrationCacheKeys({ narratorId: 'grox', text: 'Clip number 44', messageId: 'm-44' })
    );
    expect(evicted).toBeNull();
    expect(retained?.chunks[0].bytes[0]).toBe(45);
  });

  it('stores and reuses granular speech segments across re-triggers and tracks decoded buffers', async () => {
    setCachedSpeechSegments([
      {
        segmentHash: 'seg:grox:asset_aight_bet_mp3',
        narratorId: 'grox',
        segmentText: '__aight_bet_mp3__',
        bytes: new Uint8Array([9, 8, 7]),
        mimeType: 'audio/mpeg',
      },
      {
        segmentHash: 'seg:grox:chunk1',
        narratorId: 'grox',
        segmentText: "[playful]let's [playful] go!!",
        bytes: new Uint8Array([5, 6, 7]),
        mimeType: 'audio/mpeg',
      },
      {
        segmentHash: 'seg:lookout3d:chunk2',
        narratorId: 'lookout3d',
        segmentText: "Everything is solid, let's go!",
        bytes: new Uint8Array([1, 2]),
        mimeType: 'audio/mpeg',
      },
    ]);

    const groxHashes = listCachedSegmentHashes('grox');
    expect(groxHashes).toContain('seg:grox:asset_aight_bet_mp3');
    expect(groxHashes).toContain('seg:grox:chunk1');
    expect(groxHashes).not.toContain('seg:lookout3d:chunk2');

    const segSync = getCachedSpeechSegmentSync('seg:grox:chunk1');
    expect(Array.from(segSync?.bytes || [])).toEqual([5, 6, 7]);

    const fetchedMap = await getCachedSpeechSegments([
      'seg:grox:asset_aight_bet_mp3',
      'seg:grox:chunk1',
      'seg:missing:hash',
    ]);
    expect(fetchedMap.size).toBe(2);

    const k = buildNarrationCacheKeys({ narratorId: 'grox', text: 'Test clip', messageId: 'm-seg' });
    setCachedNarrationAudio(k, [{ bytes: new Uint8Array([1, 2]), mimeType: 'audio/mpeg' }]);
    const mockBuffer = { duration: 1.5 } as unknown as AudioBuffer;
    updateCachedDecodedBuffers(k, [mockBuffer], null);
    expect(getCachedNarrationAudioSync(k)?.decodedBuffers).toHaveLength(1);
  });
});

describe('workspaceBuilder standalone JS/TS console fallback', () => {
  it('includes console capture and terminal output fallback for non-React TypeScript files', () => {
    const built = buildWorkspaceProject(
      [
        {
          path: 'main.ts',
          name: 'main.ts',
          mimeType: 'text/typescript',
          size: 64,
          content: 'const total: number = 21 * 2;\nconsole.log("Result:", total);',
          isBinary: false,
        },
      ],
      'ts-console-test'
    );

    expect(built.mode).toBe('web');
    expect(built.framework).toBe('TypeScript Web');
    expect(built.html).toContain('window.__TM_CONSOLE_LOGS__');
    expect(built.html).toContain('!IS_REACT_PROJECT && rootEl && rootEl.children.length === 0');
    expect(built.html).toContain('Output · ');
  });
});

describe('trading market fetcher exponential backoff', () => {
  it('detects retryable 429/transient errors and retries with exponential delays', async () => {
    expect(isRetryableTradingFetchError(Object.assign(new Error('HTTP 429'), { status: 429 }))).toBe(true);
    expect(isRetryableTradingFetchError(new Error('Không lấy được dữ liệu TradingView/OHLCV'))).toBe(true);
    expect(isRetryableTradingFetchError(Object.assign(new Error('Bad Request'), { status: 400 }))).toBe(false);

    const waits: number[] = [];
    let attempts = 0;
    const result = await retryTradingFetcherWithBackoff(
      async () => {
        attempts++;
        if (attempts < 4) {
          throw Object.assign(new Error('Too Many Requests 429'), { status: 429 });
        }
        return 'ok-quote';
      },
      {
        maxAttempts: 4,
        baseDelayMs: 350,
        maxDelayMs: 4000,
        jitterRatio: 0,
        sleepFn: async (ms) => {
          waits.push(ms);
        },
      }
    );

    expect(result).toBe('ok-quote');
    expect(attempts).toBe(4);
    expect(waits).toEqual([350, 700, 1400]);
  });

  it('fails fast on non-retryable 400 error without sleeping', async () => {
    const waits: number[] = [];
    let attempts = 0;
    await expect(
      retryTradingFetcherWithBackoff(
        async () => {
          attempts++;
          throw Object.assign(new Error('Invalid ticker symbol'), { status: 400 });
        },
        {
          maxAttempts: 4,
          sleepFn: async (ms) => {
            waits.push(ms);
          },
        }
      )
    ).rejects.toThrow('Invalid ticker symbol');
    expect(attempts).toBe(1);
    expect(waits).toEqual([]);
  });
});

describe('fast prompt compaction and resilient dynamic imports', () => {
  it('compacts getSystemPrompt for plain Q&A while retaining relevant schemas on demand', () => {
    const fullPrompt = getSystemPrompt(AIMode.CHAT, Language.ENGLISH, '', '', false, 1);
    const leanQaPrompt = getSystemPrompt(AIMode.CHAT, Language.ENGLISH, '', '', false, 1, {
      userPrompt: 'What is HTTP 404?',
      hasWorkspace: false,
      hasAttachments: false,
    });
    expect(fullPrompt.length).toBeGreaterThan(7000);
    expect(fullPrompt.length).toBeGreaterThan(leanQaPrompt.length * 2);
    expect(leanQaPrompt.length).toBeLessThan(3500);
    expect(leanQaPrompt).not.toContain('model3d');
    expect(leanQaPrompt).not.toContain('ddos_map');

    const model3dPrompt = getSystemPrompt(AIMode.CHAT, Language.ENGLISH, '', '', false, 1, {
      userPrompt: 'Vẽ mô hình 3D tesseract',
      hasWorkspace: false,
      hasAttachments: false,
    });
    expect(model3dPrompt).toContain('model3d');
  });

  it('detects dynamic module fetch errors accurately', () => {
    expect(
      isDynamicImportError(
        new Error('Failed to fetch dynamically imported module: https://example.com/src/components/LazySyntaxHighlighter.tsx')
      )
    ).toBe(true);
    expect(isDynamicImportError(new Error('Invalid JSON input'))).toBe(false);
  });

  it('keeps everyday Vietnamese/English questions out of SDD code mode even when mentioning app/web/game/python/hàm', () => {
    const nonCodeQuestions = [
      'app nghe nhạc nào hay?',
      'web nào xem phim miễn phí?',
      'game gì vui để chơi với bạn?',
      'python với javascript cái nào dễ học hơn?',
      'react là gì vậy?',
      'sửa giúp tôi đoạn văn này cho tự nhiên hơn',
      'hàm số bậc 2 là gì?',
      'tại sao game hay bị bug?',
      'thư mục tải về trên windows nằm ở đâu?',
      'api là gì?',
      'sql khác nosql chỗ nào?',
      'class nhân vật nào mạnh nhất trong game?',
      'chào bạn, hôm nay trời đẹp nhỉ',
    ];
    for (const q of nonCodeQuestions) {
      const intent = classifyImplicitVisualIntent(q);
      expect(intent.reason).not.toBe('code_or_folder');
      const prompt = getSystemPrompt(AIMode.CHAT, Language.VIETNAMESE, '', '', false, 1, {
        userPrompt: q,
        hasWorkspace: true,
        hasAttachments: false,
        visualIntent: intent,
      });
      expect(prompt).not.toContain('SPEC-DRIVEN DEVELOPMENT');
      expect(prompt).toContain('CHỈ CODE Ở MODE LẬP TRÌNH');
    }

    const realCodePrompts = [
      'code me an website',
      'viết code python turtle vẽ hình tròn',
      'cho xin code python mô phỏng con lắc',
      'Fix App.tsx',
      'sửa lỗi file main.py',
      'tạo web bán hàng đơn giản',
    ];
    for (const q of realCodePrompts) {
      const intent = classifyImplicitVisualIntent(q);
      expect(intent.reason).toBe('code_or_folder');
      // Outside coding mode, AI MUST NOT enter coding / SDD mode even for explicit code requests
      const chatPrompt = getSystemPrompt(AIMode.CHAT, Language.VIETNAMESE, '', '', false, 1, {
        userPrompt: q,
        hasWorkspace: false,
        hasAttachments: false,
        visualIntent: intent,
      });
      expect(chatPrompt).not.toContain('SPEC-DRIVEN DEVELOPMENT');
      expect(chatPrompt).toContain('CHỈ CODE Ở MODE LẬP TRÌNH');

      // Only AIMode.CODE and AIMode.APP_PREVIEW activate coding / SDD mode
      const codePrompt = getSystemPrompt(AIMode.CODE, Language.VIETNAMESE, '', '', false, 1, {
        userPrompt: q,
        hasWorkspace: false,
        hasAttachments: false,
        visualIntent: intent,
      });
      expect(codePrompt).toContain('SPEC-DRIVEN DEVELOPMENT');

      const appPrompt = getSystemPrompt(AIMode.APP_PREVIEW, Language.VIETNAMESE, '', '', false, 1, {
        userPrompt: q,
        hasWorkspace: false,
        hasAttachments: false,
        visualIntent: intent,
      });
      expect(appPrompt).toContain('SPEC-DRIVEN DEVELOPMENT');
    }
  });

  it('provides Minecraft-style @ command suggestions (level 1 & 2, accent-folded), @mode-only switching, language-scoped @voice, parses all commands, and renders the @ button & listbox', () => {
    // Level 1: bare @ shows commands ONLY (no direct @code / @medical shortcuts)
    const rootMenu = getAtCommandSuggestions('@', Language.VIETNAMESE);
    expect(rootMenu.active).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax.startsWith('@draw'))).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax.startsWith('@simulate'))).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax.startsWith('@music'))).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax.startsWith('@theme'))).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax.startsWith('@mode'))).toBe(true);
    expect(rootMenu.items.some((i) => i.syntax === '@code')).toBe(false);
    expect(rootMenu.items.some((i) => i.syntax === '@medical')).toBe(false);

    // Level 1 filtering
    const moMenu = getAtCommandSuggestions('@mo', Language.VIETNAMESE);
    expect(moMenu.active).toBe(true);
    expect(moMenu.items.some((i) => i.insertText === '@mode ')).toBe(true);
    expect(getAtCommandSuggestions('@medical', Language.VIETNAMESE).active).toBe(false);

    // Email addresses must NOT trigger @ command autocomplete
    expect(getAtCommandSuggestions('contact@gmail.com').active).toBe(false);

    // Level 2: @draw with accent-folded query
    const drawMenu = getAtCommandSuggestions('@draw ho den');
    expect(drawMenu.active).toBe(true);
    expect(drawMenu.items.some((i) => i.syntax.includes('hố đen'))).toBe(true);

    const draw4d = getAtCommandSuggestions('@draw 4d');
    expect(draw4d.active).toBe(true);
    expect(draw4d.items.some((i) => i.syntax.includes('4d'))).toBe(true);

    // Level 2: @simulate shows ALL simulations (no 12-item cap) + quantum 100 theorems
    const simAll = getAtCommandSuggestions('@simulate ', Language.VIETNAMESE);
    expect(simAll.active).toBe(true);
    expect(simAll.items.length).toBeGreaterThan(25);
    expect(simAll.items.some((i) => i.syntax.includes('quantum'))).toBe(true);
    expect(simAll.items.some((i) => i.syntax.includes('esp32'))).toBe(true);

    const simMenu = getAtCommandSuggestions('@simulate con lac');
    expect(simMenu.active).toBe(true);
    expect(simMenu.items.some((i) => i.syntax === 'con lắc kép')).toBe(true);

    const quantumAll = getAtCommandSuggestions('@simulate quantum ', Language.VIETNAMESE);
    expect(quantumAll.active).toBe(true);
    expect(quantumAll.items.length).toBe(100);

    const quantumnBell = getAtCommandSuggestions('@simulate quantumn bell', Language.VIETNAMESE);
    expect(quantumnBell.active).toBe(true);
    expect(quantumnBell.items.some((i) => i.syntax.startsWith('#13'))).toBe(true);

    // Level 2: @music custom song & control action
    const musicCtrl = getAtCommandSuggestions('@music pa');
    expect(musicCtrl.active).toBe(true);
    expect(musicCtrl.items.some((i) => i.syntax === 'pause')).toBe(true);
    const musicCustom = getAtCommandSuggestions('@music lac troi');
    expect(musicCustom.active).toBe(true);
    expect(musicCustom.items[0].insertText).toBe('@music lac troi');

    // Level 2: @theme & @mode
    expect(getAtCommandSuggestions('@theme cy').items.some((i) => i.insertText === '@theme cyberpunk')).toBe(true);
    expect(getAtCommandSuggestions('@mode ma').items.some((i) => i.insertText === '@mode math')).toBe(true);
    expect(getAtCommandSuggestions('@mode me').items.some((i) => i.insertText === '@mode medical')).toBe(true);

    // Level 2: @voice available across ALL languages with ALL characters
    const enVoice = getAtCommandSuggestions('@voice ', Language.ENGLISH);
    expect(enVoice.items.map((i) => i.syntax)).toEqual(['on', 'off', 'lookout3d', 'mitsuri', 'grox', 'gojo_satoru', 'villager']);
    const jaVoice = getAtCommandSuggestions('@voice ', Language.JAPANESE);
    expect(jaVoice.items.map((i) => i.syntax)).toEqual(['on', 'off', 'lookout3d', 'mitsuri', 'grox', 'gojo_satoru', 'villager']);
    const viVoice = getAtCommandSuggestions('@voice ', Language.VIETNAMESE);
    expect(viVoice.header).toContain('Mọi ngôn ngữ');
    expect(viVoice.items.map((i) => i.syntax)).toEqual(['on', 'off', 'lookout3d', 'mitsuri', 'grox', 'gojo_satoru', 'villager']);

    // Parser coverage: direct @code / @medical MUST NOT work; @mode <name> works
    expect(parseAtCommand('@code')).toBeNull();
    expect(parseAtCommand('@app')).toBeNull();
    expect(parseAtCommand('@medical')).toBeNull();
    expect(parseAtCommand('@mode code')).toEqual({ kind: 'mode', mode: AIMode.CODE, label: 'Code' });
    expect(parseAtCommand('@mode app')).toEqual({ kind: 'mode', mode: AIMode.APP_PREVIEW, label: 'AppRunner' });
    expect(parseAtCommand('@mode creative')).toEqual({ kind: 'mode', mode: AIMode.CREATIVE, label: 'Creative' });
    expect(parseAtCommand('@mode medical')).toEqual({ kind: 'mode', mode: AIMode.MEDICAL, label: 'Medical' });
    expect(parseAtCommand('@mode math')).toEqual({ kind: 'mode', mode: AIMode.MATH, label: 'Math' });
    expect(parseAtCommand('@theme cyberpunk')).toEqual({ kind: 'theme', theme: Theme.CYBERPUNK, label: 'Cyberpunk' });
    expect(parseAtCommand('@music https://youtu.be/dQw4w9WgXcQ')).toEqual({
      kind: 'music',
      action: 'play',
      query: 'https://youtu.be/dQw4w9WgXcQ',
    });
    expect(parseAtCommand('@music pause')).toEqual({ kind: 'music', action: 'pause' });
    expect(parseAtCommand('@music loop')).toEqual({ kind: 'music', action: 'loop' });
    expect(parseAtCommand('@voice grox')).toEqual({ kind: 'voice', value: 'grox' });
    expect(parseAtCommand('@new')).toEqual({ kind: 'new' });
    expect(parseAtCommand('@clear')).toEqual({ kind: 'clear' });
    expect(parseAtCommand('@help')).toEqual({ kind: 'help' });
    expect(parseAtCommand('@search thoi tiet ha noi')).toEqual({ kind: 'search', query: 'thoi tiet ha noi' });
    expect(parseAtCommand('@simulate con lắc kép')).toEqual({
      kind: 'simulate',
      target: 'con lắc kép',
      prompt: 'mô phỏng con lắc kép',
    });

    // @simulate quantumn #13 maps directly to theorem_lab
    const qCmd = parseAtCommand('@simulate quantumn #13');
    expect(qCmd?.kind).toBe('simulate');
    if (qCmd?.kind === 'simulate') {
      expect(qCmd.prompt).toContain('theorem_lab');
      expect(qCmd.prompt).toContain('#13');
    }

    // @mode localization across Vietnamese / English / Japanese
    expect(parseAtCommand('@mode math', Language.VIETNAMESE)?.kind).toBe('mode');
    expect(parseAtCommand('@mode math', Language.VIETNAMESE)).toMatchObject({ mode: AIMode.MATH, label: 'Toán học' });
    expect(parseAtCommand('@mode math', Language.ENGLISH)).toMatchObject({ mode: AIMode.MATH, label: 'Math' });
    expect(parseAtCommand('@mode math', Language.JAPANESE)).toMatchObject({ mode: AIMode.MATH, label: '数学' });
    expect(getAtCommandSuggestions('@mode ', Language.JAPANESE).items.some((i) => i.description.includes('数学'))).toBe(true);
    expect(getAtCommandSuggestions('@mode ', Language.ENGLISH).items.some((i) => i.description.includes('Mathematics'))).toBe(true);

    const draw1d = parseAtCommand('@draw 1d trục số');
    expect(draw1d?.kind).toBe('draw');
    if (draw1d?.kind === 'draw') expect(draw1d.prompt).toContain('1D');

    const draw4dCmd = parseAtCommand('@draw 4d tesseract');
    expect(draw4dCmd?.kind).toBe('draw');
    if (draw4dCmd?.kind === 'draw') expect(draw4dCmd.prompt).toContain('shape_4d');

    const drawBh = parseAtCommand('@draw hố đen');
    expect(drawBh?.kind).toBe('draw');
    if (drawBh?.kind === 'draw') expect(drawBh.prompt).toBe('vẽ hố đen');

    const help = buildAtHelpMarkdown();
    expect(help).toContain('@mode <tên>');
    expect(help).toContain('@draw');
    expect(help).toContain('@simulate');
    expect(help).toContain('@music');
    expect(help).toContain('@theme');
    expect(help).toContain('mọi ngôn ngữ, tất cả nhân vật');

    // ChatInput renders the @ button and Minecraft-style listbox
    const noop = () => {};
    const html = renderToStaticMarkup(
      React.createElement(ChatInput, {
        input: '@',
        suggestion: '',
        isThinking: false,
        isRecording: false,
        isFocused: true,
        theme: Theme.DARK,
        mode: AIMode.CHAT,
        language: Language.VIETNAMESE,
        t: UI_TRANSLATIONS[Language.VIETNAMESE],
        attachments: [],
        modeStyles: {},
        mentionMenu: null,
        mentionIndex: 0,
        atMenu: rootMenu,
        atIndex: 0,
        onAtSelect: noop,
        onAtHover: noop,
        onOpenAtMenu: noop,
        magicChips: [],
        typingParticles: [],
        tiltStyle: {},
        chatMousePos: { x: 0, y: 0 },
        wpm: 0,
        isCyberpunkDeleting: false,
        isMatrixFading: false,
        isBlackHoleActive: false,
        isSucking: false,
        isExploding: false,
        onInputChange: noop,
        onInputKeyDown: noop,
        onSend: noop,
        onClear: noop,
        onToggleRecording: noop,
        onFocus: noop,
        onBlur: noop,
        onRemoveAttachment: noop,
        onSuggestionClick: noop,
        onMentionSelect: noop,
        nukeConversation: noop,
        chatBarRef: React.createRef<HTMLDivElement>(),
        textareaRef: React.createRef<HTMLTextAreaElement>(),
        replyTo: null,
        onCancelReply: noop,
        onShowTools: noop,
        isToolsMenuOpen: false,
        isEcoMode: false,
        onToggleEco: noop,
        chargeProgress: 0,
        startCharge: noop,
        endCharge: noop,
        onOpenPromptBuilder: noop,
      })
    );
    expect(html).toContain('role="listbox"');
    expect(html).toContain('aria-label="Gợi ý lệnh @"');
    expect(html).toContain('@draw');
    expect(html).toContain('@mode');
    expect(html).toContain('aria-label="Mở danh sách lệnh @"');
    expect(html).not.toContain('SIM</');
    expect(html).not.toContain('LÝ10');
    expect(html).not.toContain('GRID</');
  });
});
