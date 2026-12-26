// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/index';
import {
  callGroqChatCompletion,
  clearProviderCooldowns,
  convertGeminiContentsToGroqMessages,
  DEFAULT_GROQ_MODEL,
  detectUnsupportedGroqMedia,
  getGroqModelCandidates,
  GROQ_CHAT_COMPLETIONS_URL,
  GROQ_VISION_MODELS,
  markSlotCooldown,
  polishVietnameseTextSpacing,
  streamGroqChatCompletion,
} from '../api/_llmFailover';
import MarkdownRenderer from '../src/components/MarkdownRenderer';
import { getSystemPrompt } from '../src/lib/neuralBridge';
import { AIMode, Language } from '../src/types';

const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function countFilesRecursive(dir: string): number {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countFilesRecursive(full);
    else if (entry.isFile()) count += 1;
  }
  return count;
}

async function callLocalApi(
  route: string,
  method = 'GET',
  body?: unknown
): Promise<{ status: number; text: string }> {
  const server = http.createServer((req, res) => (handler as any)(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  try {
    const addr = server.address() as { port: number };
    const resp = await fetch(`http://127.0.0.1:${addr.port}${route}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: resp.status, text: await resp.text() };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const savedEnv = { ...process.env };

function makeTinyPngBase64(tag = '1'): string {
  return Buffer.from(`fake-png-payload-${tag}`).toString('base64');
}

function makeGroqJsonResponse(content: string, model = 'qwen/qwen3.8-27b') {
  return new Response(
    JSON.stringify({
      model,
      choices: [{ message: { content } }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

function makeGroqSseResponse(chunks: string[]) {
  const sse = [...chunks.map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`), 'data: [DONE]\n\n'].join('');
  return new Response(
    new ReadableStream({
      start(ctrl) {
        ctrl.enqueue(new TextEncoder().encode(sse));
        ctrl.close();
      },
    }),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
  );
}

describe('Groq Vision, Speed, Gemini 3.8 Flash & Vietnamese Prose Polish (34 tests)', () => {
  beforeEach(() => {
    clearProviderCooldowns();
    for (const k of [
      'GEMINI_API_KEY',
      'GEMINI_API_KEY_1',
      'GEMINI_API_KEY_2',
      'GEMINI_API_KEYS',
      'GOOGLE_API_KEY',
      'API_KEY',
      'GROQ_API_KEY',
      'GROQ_API_KEY_1',
      'GROQ_API_KEY_2',
      'GROQ_API_KEYS',
    ]) {
      delete process.env[k];
    }
  });

  afterEach(() => {
    cleanup();
    clearProviderCooldowns();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const k of Object.keys(process.env)) {
      if (!(k in savedEnv)) delete process.env[k];
    }
    Object.assign(process.env, savedEnv);
  });

  it('01: GROQ_VISION_MODELS lists Llama 4 Scout primary and Qwen 3.8 27B fallback (excluding text-only)', () => {
    expect(DEFAULT_GROQ_MODEL).toBe('qwen/qwen3.8-27b');
    expect(GROQ_VISION_MODELS).toEqual([
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3.8-27b',
    ]);
    expect(GROQ_VISION_MODELS).not.toContain('qwen/qwen3-32b');
  });

  it('02: getGroqModelCandidates({ hasImages: true }) returns Llama 4 Scout then Qwen 3.8 27B and excludes qwen/qwen3-32b', () => {
    const candidates = getGroqModelCandidates({ hasImages: true });
    expect(candidates).toEqual([
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3.8-27b',
    ]);
    expect(candidates).not.toContain('qwen/qwen3-32b');
  });

  it('03: getGroqModelCandidates({ hasImages: false }) keeps text fallback chain', () => {
    expect(getGroqModelCandidates({ hasImages: false })).toEqual([
      'qwen/qwen3.8-27b',
      'qwen/qwen3-32b',
    ]);
  });

  it('04: getGroqModelCandidates() default preserves text fallback chain', () => {
    expect(getGroqModelCandidates()).toEqual([
      'qwen/qwen3.8-27b',
      'qwen/qwen3-32b',
    ]);
  });

  it('05: convertGeminiContentsToGroqMessages converts inline image into image_url data URL', () => {
    const b64 = makeTinyPngBase64('a');
    const msgs = convertGeminiContentsToGroqMessages(
      [
        {
          role: 'user',
          parts: [
            { text: 'Giải bài này giúp mình' },
            { inlineData: { mimeType: 'image/png', data: b64 } },
          ],
        },
      ],
      'Bạn là trợ lý học tập.'
    );
    expect(msgs[0]).toEqual({ role: 'system', content: 'Bạn là trợ lý học tập.' });
    expect(Array.isArray(msgs[1].content)).toBe(true);
    const parts = msgs[1].content as Array<{ type: string; text?: string; image_url?: { url: string } }>;
    expect(parts).toHaveLength(2);
    expect(parts[1]).toEqual({
      type: 'image_url',
      image_url: { url: `data:image/png;base64,${b64}` },
    });
  });

  it('06: convertGeminiContentsToGroqMessages caps images at 3 and retains newest images', () => {
    const turns = [1, 2, 3, 4].map((n) => ({
      role: 'user',
      parts: [
        { text: `Turn ${n}` },
        { inlineData: { mimeType: 'image/jpeg', data: makeTinyPngBase64(String(n)) } },
      ],
    }));
    const msgs = convertGeminiContentsToGroqMessages(turns, undefined, { supportsVision: true, maxImages: 3 });
    const imgUrls = msgs
      .flatMap((m) => (Array.isArray(m.content) ? m.content : []))
      .filter((p) => p.type === 'image_url')
      .map((p) => p.image_url?.url || '');
    expect(imgUrls).toHaveLength(3);
    expect(imgUrls[0]).toContain(makeTinyPngBase64('2'));
    expect(imgUrls[1]).toContain(makeTinyPngBase64('3'));
    expect(imgUrls[2]).toContain(makeTinyPngBase64('4'));
  });

  it('07: convertGeminiContentsToGroqMessages drops images when supportsVision is false', () => {
    const msgs = convertGeminiContentsToGroqMessages(
      [
        {
          role: 'user',
          parts: [
            { text: 'Mô tả ảnh' },
            { inlineData: { mimeType: 'image/png', data: makeTinyPngBase64('drop') } },
          ],
        },
      ],
      undefined,
      { supportsVision: false }
    );
    expect(msgs).toEqual([{ role: 'user', content: 'Mô tả ảnh' }]);
  });

  it('08: detectUnsupportedGroqMedia counts images and flags non-image binary', () => {
    const imgOnly = detectUnsupportedGroqMedia([
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: makeTinyPngBase64('i1') } },
          { inlineData: { mimeType: 'image/png', data: makeTinyPngBase64('i2') } },
        ],
      },
    ]);
    expect(imgOnly).toEqual({ hasNonImageBinary: false, imageCount: 2 });

    const withPdf = detectUnsupportedGroqMedia([
      {
        role: 'user',
        parts: [{ inlineData: { mimeType: 'application/pdf', data: 'cGRm' } }],
      },
    ]);
    expect(withPdf).toEqual({ hasNonImageBinary: true, imageCount: 0 });
  });

  it('09: callGroqChatCompletion sends temperature 0.35, frequency_penalty 0.12, and reasoning_effort none for prose', async () => {
    let sentBody: any = null;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      sentBody = JSON.parse(String(init.body));
      return makeGroqJsonResponse('Chào bạn!');
    }) as unknown as typeof fetch;

    const res = await callGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Hi' }],
      reasoningEffort: 'none',
      fetchImpl,
    });

    expect(res.text).toBe('Chào bạn!');
    expect(sentBody.temperature).toBe(0.35);
    expect(sentBody.frequency_penalty).toBe(0.12);
    expect(sentBody.reasoning_effort).toBe('none');
    expect(sentBody.response_format).toBeUndefined();
  });

  it('10: callGroqChatCompletion sends temperature 0.15 and omits frequency_penalty for JSON object mode', async () => {
    let sentBody: any = null;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      sentBody = JSON.parse(String(init.body));
      return makeGroqJsonResponse('{"ok":true}');
    }) as unknown as typeof fetch;

    const res = await callGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Return JSON' }],
      responseJsonObject: true,
      fetchImpl,
    });

    expect(res.text).toBe('{"ok":true}');
    expect(sentBody.temperature).toBe(0.15);
    expect(sentBody.frequency_penalty).toBeUndefined();
    expect(sentBody.response_format).toEqual({ type: 'json_object' });
  });

  it('11: callGroqChatCompletion retries once without frequency_penalty on HTTP 400 rejection', async () => {
    const bodies: any[] = [];
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      const parsed = JSON.parse(String(init.body));
      bodies.push(parsed);
      if (bodies.length === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'Unsupported parameter: frequency_penalty' } }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return makeGroqJsonResponse('Retry succeeded');
    }) as unknown as typeof fetch;

    const res = await callGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Test' }],
      reasoningEffort: 'none',
      fetchImpl,
    });

    expect(res.text).toBe('Retry succeeded');
    expect(bodies).toHaveLength(2);
    expect(bodies[0].frequency_penalty).toBe(0.12);
    expect(bodies[1].frequency_penalty).toBeUndefined();
  });

  it('12: callGroqChatCompletion retries once without reasoning_effort on HTTP 400 rejection', async () => {
    const bodies: any[] = [];
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      const parsed = JSON.parse(String(init.body));
      bodies.push(parsed);
      if (bodies.length === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'Invalid field reasoning_effort for tier' } }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return makeGroqJsonResponse('Recovered without reasoning_effort');
    }) as unknown as typeof fetch;

    const res = await callGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Test' }],
      reasoningEffort: 'none',
      fetchImpl,
    });

    expect(res.text).toBe('Recovered without reasoning_effort');
    expect(bodies).toHaveLength(2);
    expect(bodies[0].reasoning_effort).toBe('none');
    expect(bodies[1].reasoning_effort).toBeUndefined();
  });

  it('13: streamGroqChatCompletion passes reasoning_effort none and yields fast text chunks', async () => {
    let sentBody: any = null;
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      sentBody = JSON.parse(String(init.body));
      return makeGroqSseResponse(['Xin chào ', 'bạn nhé!']);
    }) as unknown as typeof fetch;

    const pieces: string[] = [];
    for await (const chunk of streamGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Chào' }],
      reasoningEffort: 'none',
      fetchImpl,
    })) {
      if (chunk.text) pieces.push(chunk.text);
    }

    expect(sentBody.stream).toBe(true);
    expect(sentBody.reasoning_effort).toBe('none');
    expect(sentBody.frequency_penalty).toBe(0.12);
    expect(pieces.join('')).toBe('Xin chào bạn nhé!');
  });

  it('14: streamGroqChatCompletion retries cleanly without frequency_penalty on HTTP 400', async () => {
    const bodies: any[] = [];
    const fetchImpl = vi.fn(async (_url: any, init: any) => {
      const parsed = JSON.parse(String(init.body));
      bodies.push(parsed);
      if (bodies.length === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'unknown property frequency_penalty' } }),
          { status: 400 }
        );
      }
      return makeGroqSseResponse(['OK']);
    }) as unknown as typeof fetch;

    let full = '';
    for await (const chunk of streamGroqChatCompletion({
      apiKey: 'gsk_test',
      model: 'qwen/qwen3.8-27b',
      messages: [{ role: 'user', content: 'Hi' }],
      reasoningEffort: 'none',
      fetchImpl,
    })) {
      full += chunk.text;
    }

    expect(full).toBe('OK');
    expect(bodies).toHaveLength(2);
    expect(bodies[1].frequency_penalty).toBeUndefined();
  });

  it('15: polishVietnameseTextSpacing inserts missing space after =D.Bạn', () => {
    expect(polishVietnameseTextSpacing('không phải chịu rủi ro nào =D.Bạn có muốn thử không?')).toBe(
      'không phải chịu rủi ro nào =D. Bạn có muốn thử không?'
    );
  });

  it('16: polishVietnameseTextSpacing fixes spacing after =)).Nếu, :).Mình, and :D!Tuyệt', () => {
    expect(polishVietnameseTextSpacing('Hay quá =)).Nếu muốn thì làm tiếp nhé.')).toBe(
      'Hay quá =)). Nếu muốn thì làm tiếp nhé.'
    );
    expect(polishVietnameseTextSpacing('Cảm ơn bạn :).Mình đã rõ rồi.')).toBe(
      'Cảm ơn bạn :). Mình đã rõ rồi.'
    );
    expect(polishVietnameseTextSpacing('Xong rồi :D!Tuyệt vời.')).toBe(
      'Xong rồi :D! Tuyệt vời.'
    );
  });

  it('17: polishVietnameseTextSpacing collapses accidental triple+ identical adjacent words', () => {
    expect(polishVietnameseTextSpacing('Thám hiểm đại dương sâu sâu sâu rất rất rất thú vị')).toBe(
      'Thám hiểm đại dương sâu rất thú vị'
    );
    expect(polishVietnameseTextSpacing('đi đi đi nhanh lên')).toBe('đi nhanh lên');
  });

  it('18: polishVietnameseTextSpacing preserves legitimate 2-word Vietnamese từ láy', () => {
    const input = 'Ngọn gió nhẹ nhẹ, từ xa xa sóng vỗ dần dần, cứ đi từ từ thôi.';
    expect(polishVietnameseTextSpacing(input)).toBe(input);
  });

  it('19: polishVietnameseTextSpacing leaves URLs, decimals, and filenames untouched', () => {
    const input = 'Xem https://example.com/a.b?x=1, file app.ts và số 3.14159.';
    expect(polishVietnameseTextSpacing(input)).toBe(input);
  });

  it('20: polishVietnameseTextSpacing handles empty string safely', () => {
    expect(polishVietnameseTextSpacing('')).toBe('');
  });

  it('21: /api/health reports gemini-3.8-flash as primary and includes gemini-3.1-flash-lite fallback', async () => {
    const res = await callLocalApi('/api/health');
    expect(res.status).toBe(200);
    const json = JSON.parse(res.text);
    expect(json.model).toBe('gemini-3.8-flash');
    expect(json.fallbackModels).toContain('gemini-3.8-flash');
    expect(json.fallbackModels).toContain('gemini-3.1-flash-lite');
  });

  it('22: /api/v2/kernel/cognitive-tensor resolves gemini-3.8-flash-preview alias to gemini-3.8-flash', async () => {
    process.env.GEMINI_API_KEY = 'gem_alias_key';
    const realFetch = globalThis.fetch;
    let calledUrl = '';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        const url = String(input);
        if (url.includes('generativelanguage.googleapis.com')) {
          calledUrl = url;
          return new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: 'Gemini 3.8 response' }] } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Chào bạn' }] }],
      model: 'gemini-3.8-flash-preview',
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    expect(calledUrl).toContain('models/gemini-3.8-flash:');
    expect(calledUrl).not.toContain('gemini-3.8-flash-preview');
  });

  it('23: /api/v2/kernel/cognitive-tensor passes reasoning_effort none in Chat mode and low in Deep mode on Groq', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_mode_key';
    const realFetch = globalThis.fetch;
    const seenEfforts: Array<string | undefined> = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          seenEfforts.push(JSON.parse(String(init.body)).reasoning_effort);
          return makeGroqJsonResponse('ok');
        }
        return realFetch(input, init);
      })
    );

    const chatRes = await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
      mode: 'Chat',
    });
    expect(chatRes.status).toBe(200);

    const deepRes = await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Deep analysis' }] }],
      mode: 'Deep',
    });
    expect(deepRes.status).toBe(200);

    expect(seenEfforts).toEqual(['none', 'low']);
  });

  it('24: /api/v2/kernel/cognitive-tensor stays strictly on qwen/qwen3.8-27b when image is attached', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_vis_key';
    const realFetch = globalThis.fetch;
    const groqModelsTried: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          const body = JSON.parse(String(init.body));
          groqModelsTried.push(body.model);
          return new Response(
            JSON.stringify({ error: { message: 'model_not_found temporary test error' } }),
            { status: 404, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return realFetch(input, init);
      })
    );

    await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Đọc giúp ảnh này' },
            { inlineData: { mimeType: 'image/png', data: makeTinyPngBase64('vis') } },
          ],
        },
      ],
      mode: 'Chat',
    });

    expect(groqModelsTried).toEqual([
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3.8-27b',
    ]);
    expect(groqModelsTried).not.toContain('qwen/qwen3-32b');
  });

  it('25: /api/v2/kernel/cognitive-tensor still falls back to qwen/qwen3-32b for text-only 404', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_txt_key';
    const realFetch = globalThis.fetch;
    const groqModelsTried: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          const body = JSON.parse(String(init.body));
          groqModelsTried.push(body.model);
          if (body.model === 'qwen/qwen3.8-27b') {
            return new Response(
              JSON.stringify({ error: { message: 'model_not_found' } }),
              { status: 404, headers: { 'Content-Type': 'application/json' } }
            );
          }
          return makeGroqJsonResponse('Served by qwen3-32b', 'qwen/qwen3-32b');
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Chỉ là chữ thôi' }] }],
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    expect(JSON.parse(res.text).text).toBe('Served by qwen3-32b');
    expect(groqModelsTried).toEqual(['qwen/qwen3.8-27b', 'qwen/qwen3-32b']);
  });

  it('26: /api/v2/kernel/neural-matrix-compute SSE sends thinkingLevel LOW (never MINIMAL) to gemini-3.8-flash in Fast mode', async () => {
    process.env.GEMINI_API_KEY = 'gem_sse_fast';
    const realFetch = globalThis.fetch;
    let sentGeminiBody: any = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        const url = String(input);
        if (url.includes('generativelanguage.googleapis.com')) {
          sentGeminiBody = JSON.parse(String(init.body));
          const payload = 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Fast reply' }] } }] }) + '\n\n';
          return new Response(
            new ReadableStream({
              start(ctrl) {
                ctrl.enqueue(new TextEncoder().encode(payload));
                ctrl.close();
              },
            }),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
          );
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Trả lời nhanh' }] }],
      mode: 'Fast',
      model: 'gemini-3.8-flash',
    });

    expect(res.status).toBe(200);
    expect(sentGeminiBody?.generationConfig?.thinkingConfig?.thinkingLevel).toBe('LOW');
    expect(sentGeminiBody?.generationConfig?.thinkingConfig?.thinkingLevel).not.toBe('MINIMAL');
  });

  it('27: /api/v2/kernel/neural-matrix-compute SSE sends reasoning_effort none on Groq for normal chat and quick vision', async () => {
    process.env.GEMINI_API_KEY = 'gem_down';
    process.env.GROQ_API_KEY_1 = 'gsk_sse_fast';
    markSlotCooldown({ slotId: 'gemini:1', provider: 'gemini', label: 'gemini' }, 60_000);

    const realFetch = globalThis.fetch;
    const groqBodies: any[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          groqBodies.push(JSON.parse(String(init.body)));
          return makeGroqSseResponse(['Phản hồi nhanh!']);
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Xem ảnh này là gì?' },
            { inlineData: { mimeType: 'image/jpeg', data: makeTinyPngBase64('quick') } },
          ],
        },
      ],
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    expect(groqBodies).toHaveLength(1);
    expect(groqBodies[0].model).toBe('meta-llama/llama-4-scout-17b-16e-instruct');
    expect(groqBodies[0].reasoning_effort).toBeUndefined();
    expect(groqBodies[0].frequency_penalty).toBe(0.12);
    expect(res.text).toContain('Phản hồi nhanh!');
  });

  it('28: /api/v2/kernel/neural-matrix-compute SSE sends reasoning_effort low on Groq for Deep mode', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_sse_deep';
    const realFetch = globalThis.fetch;
    let sentBody: any = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          sentBody = JSON.parse(String(init.body));
          return makeGroqSseResponse(['Phân tích sâu']);
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Phân tích kiến trúc' }] }],
      mode: 'Deep',
    });

    expect(res.status).toBe(200);
    expect(sentBody.reasoning_effort).toBe('low');
  });

  it('29: /api/v2/kernel/neural-matrix-compute SSE prunes stale images from >3 turns ago and retains newest image', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_prune';
    const realFetch = globalThis.fetch;
    let sentMessages: any[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          sentMessages = JSON.parse(String(init.body)).messages;
          return makeGroqSseResponse(['Đã nhận ảnh mới nhất']);
        }
        return realFetch(input, init);
      })
    );

    const oldImg = makeTinyPngBase64('OLD_STALE_TURN_0');
    const newImg = makeTinyPngBase64('NEW_TURN_4');

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [
        { role: 'user', parts: [{ text: 'Ảnh cũ' }, { inlineData: { mimeType: 'image/png', data: oldImg } }] },
        { role: 'model', parts: [{ text: 'Đã hiểu ảnh cũ.' }] },
        { role: 'user', parts: [{ text: 'Hỏi thêm 1' }] },
        { role: 'model', parts: [{ text: 'Đáp 1' }] },
        { role: 'user', parts: [{ text: 'Xem ảnh mới này' }, { inlineData: { mimeType: 'image/png', data: newImg } }] },
      ],
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    const serialized = JSON.stringify(sentMessages);
    expect(serialized).not.toContain(oldImg);
    expect(serialized).toContain('Ảnh cũ ở lượt trước đã được lược bỏ');
    expect(serialized).toContain(newImg);
  });

  it('30: /api/v2/kernel/neural-matrix-compute SSE injects Vietnamese spelling and anti-repetition rules into system prompt', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_sys';
    const realFetch = globalThis.fetch;
    let sysContent = '';

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          const body = JSON.parse(String(init.body));
          sysContent = body.messages?.[0]?.content || '';
          return makeGroqSseResponse(['Chuẩn tiếng Việt']);
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Viết đoạn văn ngắn' }] }],
      mode: 'Chat',
      language: 'Vietnamese',
    });

    expect(res.status).toBe(200);
    expect(sysContent).toContain('CHUẨN CHÍNH TẢ & DIỄN ĐẠT TIẾNG VIỆT');
    expect(sysContent).toContain('sâu sâu');
    expect(sysContent).toContain('chịu rủi ro');
    expect(sysContent).toContain('=D. Bạn');
  });

  it('31: MarkdownRenderer fixes =D.Bạn spacing and triple repeats in prose without mutating fenced code', () => {
    const sample = [
      'Không phải chịu rủi ro nào =D.Bạn có muốn khám phá đại dương sâu sâu sâu không?',
      '',
      '```txt',
      'const raw = "=D.Bạn sâu sâu sâu";',
      '```',
    ].join('\n');

    const { container } = render(<MarkdownRenderer content={sample} language={Language.VIETNAMESE} />);
    const renderedText = container.textContent || '';
    expect(renderedText).toContain('=D. Bạn có muốn khám phá đại dương sâu không?');
    expect(renderedText).not.toContain('=D.Bạn có muốn');
    expect(screen.getByText(/const raw = "=D\.Bạn sâu sâu sâu";/)).toBeInTheDocument();
  });

  it('32: neuralBridge.getSystemPrompt includes Vietnamese prose quality rules and defaults to gemini-3.8-flash', () => {
    const prompt = getSystemPrompt(AIMode.CHAT, Language.VIETNAMESE, '', '', false);
    expect(prompt).toContain('CHUẨN TIẾNG VIỆT & CHỐNG LẶP TỪ / SAI CHÍNH TẢ');
    expect(prompt).toContain('đại dương sâu');
    expect(prompt).toContain('chịu rủi ro');
    expect(prompt).toContain('=D. Bạn');

    const src = readRepoFile('src/lib/neuralBridge.ts');
    expect(src).toMatch(/generateStream\([^)]*model:\s*string\s*=\s*'gemini-3\.8-flash'/);
    expect(src).toMatch(/generateResponse\([^)]*model:\s*string\s*=\s*'gemini-3\.8-flash'/);
  });

  it('33: masterBrainService.ts and App.tsx default to gemini-3.8-flash and App.tsx compresses non-SVG/GIF images', () => {
    const brainSrc = readRepoFile('src/masterBrainService.ts');
    expect(brainSrc).toMatch(/model:\s*string\s*=\s*'gemini-3\.8-flash'/);

    const appSrc = readRepoFile('src/App.tsx');
    expect(appSrc).toContain("const currentModel = 'gemini-3.8-flash';");
    expect(appSrc).toContain('const maxDim = 1280;');
    expect(appSrc).toContain("canvas.toDataURL('image/jpeg', 0.82)");
    expect(appSrc).toMatch(/svg|gif/i);
  });

  it('34: keeps exact 98-file invariant under src/', () => {
    expect(countFilesRecursive(path.join(ROOT, 'src'))).toBe(98);
  });

  it('35: Gemini-only setup falls back from gemini-3.8-flash 429 to gemini-3.1-flash-lite without locking out Gemini slot', async () => {
    process.env.GEMINI_API_KEY = 'gem_only_key';
    const realFetch = globalThis.fetch;
    const calledModels: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        const url = String(input);
        if (url.includes('generativelanguage.googleapis.com')) {
          calledModels.push(url);
          if (url.includes('models/gemini-3.8-flash')) {
            return new Response(
              JSON.stringify({ error: { code: 429, message: 'Free tier 5 RPM limit', status: 'RESOURCE_EXHAUSTED' } }),
              { status: 429, headers: { 'Content-Type': 'application/json' } }
            );
          }
          return new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: 'Fallback OK from gemini-3.1-flash-lite' }] } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/cognitive-tensor', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Xin chào' }] }],
      model: 'gemini-3.8-flash',
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    expect(JSON.parse(res.text).text).toBe('Fallback OK from gemini-3.1-flash-lite');
    expect(calledModels.length).toBeGreaterThanOrEqual(2);
    expect(calledModels[0]).toContain('models/gemini-3.8-flash');
    expect(calledModels[1]).toContain('models/gemini-3.1-flash-lite');
  });

  it('36: vision request falls back from Llama 4 Scout unsupported error to Qwen 3.8 27B with reasoning_effort none', async () => {
    process.env.GROQ_API_KEY_1 = 'gsk_vis_fb';
    const realFetch = globalThis.fetch;
    const groqBodies: any[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        if (String(input) === GROQ_CHAT_COMPLETIONS_URL) {
          const body = JSON.parse(String(init.body));
          groqBodies.push(body);
          if (body.model === 'meta-llama/llama-4-scout-17b-16e-instruct') {
            return new Response(
              JSON.stringify({ error: { message: 'The model is not supported on this tier' } }),
              { status: 400, headers: { 'Content-Type': 'application/json' } }
            );
          }
          return makeGroqSseResponse(['Mô tả ảnh từ Qwen']);
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Mô tả ảnh' },
            { inlineData: { mimeType: 'image/png', data: makeTinyPngBase64('fb') } },
          ],
        },
      ],
      mode: 'Chat',
    });

    expect(res.status).toBe(200);
    expect(groqBodies.map((b) => b.model)).toEqual([
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3.8-27b',
    ]);
    expect(groqBodies[1].reasoning_effort).toBe('none');
    expect(res.text).toContain('Mô tả ảnh từ Qwen');
  });

  it('37: normal Chat SSE omits includeThoughts on gemini-3.8-flash for faster first token', async () => {
    process.env.GEMINI_API_KEY = 'gem_fast_chat';
    const realFetch = globalThis.fetch;
    let sentGeminiBody: any = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        const url = String(input);
        if (url.includes('generativelanguage.googleapis.com')) {
          sentGeminiBody = JSON.parse(String(init.body));
          const payload = 'data: ' + JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Chào nhanh!' }] } }] }) + '\n\n';
          return new Response(
            new ReadableStream({
              start(ctrl) {
                ctrl.enqueue(new TextEncoder().encode(payload));
                ctrl.close();
              },
            }),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
          );
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Chào bạn' }] }],
      mode: 'Chat',
      model: 'gemini-3.8-flash',
    });

    expect(res.status).toBe(200);
    expect(sentGeminiBody?.generationConfig?.thinkingConfig?.thinkingLevel).toBe('LOW');
    expect(sentGeminiBody?.generationConfig?.thinkingConfig?.includeThoughts).toBeUndefined();
  });

  it('38: Gemini 502 transient error in SSE fails over straight to Groq without returning 502 to user', async () => {
    process.env.GEMINI_API_KEY = 'gem_502';
    process.env.GROQ_API_KEY_1 = 'gsk_502_backup';
    const realFetch = globalThis.fetch;
    const called: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any, init?: any) => {
        const url = String(input);
        called.push(url);
        if (url.includes('generativelanguage.googleapis.com')) {
          return new Response(
            JSON.stringify({ error: { code: 502, message: 'Bad Gateway', status: 'UNAVAILABLE' } }),
            { status: 502, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url === GROQ_CHAT_COMPLETIONS_URL) {
          return makeGroqSseResponse(['Phản hồi tức thì từ Groq sau 502!']);
        }
        return realFetch(input, init);
      })
    );

    const res = await callLocalApi('/api/v2/kernel/neural-matrix-compute', 'POST', {
      contents: [{ role: 'user', parts: [{ text: 'Xin chào' }] }],
      mode: 'Chat',
      model: 'gemini-3.8-flash',
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Phản hồi tức thì từ Groq sau 502!');
    expect(called.some((u) => u === GROQ_CHAT_COMPLETIONS_URL)).toBe(true);
  });
});
