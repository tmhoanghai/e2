import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import handler from '../api/index';
import { polishVietnameseTextSpacing } from '../api/_llmFailover';

const MAX_ESSAY_ATTEMPTS = 2;
const MAX_CODE_ROUND_RESTARTS = 2;
const CALL_PACING_MS = 600;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface ApiResult {
  status: number;
  text: string;
  thought: string;
  error?: string;
}

let server: http.Server | null = null;
let baseUrl = '';

async function startLocalApiServer() {
  server = http.createServer((req, res) => (handler as any)(req, res));
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
}

async function stopLocalApiServer() {
  if (!server) return;
  await new Promise<void>((resolve) => server!.close(() => resolve()));
  server = null;
}

async function askApp(prompt: string, options?: { mode?: string; language?: string; system?: string }): Promise<ApiResult> {
  const res = await fetch(`${baseUrl}/api/v2/kernel/cognitive-tensor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      model: 'gemini-3.8-flash',
      mode: options?.mode ?? 'Chat',
      language: options?.language ?? 'Vietnamese',
      config: options?.system ? { systemInstruction: options.system } : undefined,
    }),
  });
  const raw = await res.text();
  try {
    const json = JSON.parse(raw);
    return {
      status: res.status,
      text: String(json?.text || ''),
      thought: String(json?.thought || ''),
      error: json?.error ? String(json.error) : undefined,
    };
  } catch {
    return { status: res.status, text: raw, thought: '', error: `Non-JSON HTTP ${res.status}` };
  }
}

function extractFirstCodeBlock(md: string, langHint?: string): string {
  const re = /```([a-zA-Z0-9_+#-]*)\s*\n([\s\S]*?)```/g;
  const matches: Array<{ lang: string; code: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    matches.push({ lang: m[1].toLowerCase(), code: m[2].trim() });
  }
  if (matches.length === 0) return md.trim();
  if (langHint) {
    const found = matches.find((x) => x.lang === langHint || x.lang.includes(langHint));
    if (found) return found.code;
  }
  return matches[0].code;
}

function checkVietnameseEssayDeterministic(text: string): string[] {
  const issues: string[] = [];
  const clean = String(text || '').trim();
  if (clean.length < 220) issues.push(`Quá ngắn (${clean.length} ký tự)`);

  // Triple+ repeated words (Unicode-safe)
  const repeatMatch = clean.match(/(?<!\p{L})([\p{L}]{2,})(?:\s+\1){2,}(?!\p{L})/giu);
  if (repeatMatch) issues.push(`Lặp từ 3+ lần: ${repeatMatch.join(', ')}`);

  // Suspicious accidental adjacent 2-word repeat (excluding common valid Vietnamese từ láy)
  const allowedRedup = new Set([
    'xa', 'gần', 'nhẹ', 'chậm', 'nhanh', 'dần', 'từ', 'lâu', 'nhiều', 'ít', 'khẽ',
    'đều', 'đỏ', 'xanh', 'trắng', 'đen', 'vàng', 'tím', 'hồng', 'nâu', 'cao', 'thấp',
    'nhỏ', 'lớn', 'mới', 'cũ', 'vui', 'buồn', 'đẹp', 'xinh', 'tươi', 'ấm', 'mát',
    'lạnh', 'nóng', 'sáng', 'tối', 'yên', 'lặng', 'bình', 'nhân', 'cứ', 'hay', 'lần',
    'ngày', 'đêm', 'năm', 'tháng', 'người', 'nhà', 'đi', 'lại', 'qua', 'ai', 'gì',
    'nào', 'sao', 'mãi', 'luôn', 'càng', 'nghe', 'nói', 'nhìn', 'thương', 'nhớ', 'đúng',
  ]);
  for (const m of clean.matchAll(/(?<!\p{L})([\p{L}]{2,})\s+\1(?!\p{L})/giu)) {
    const w = m[1].toLowerCase();
    if (!allowedRedup.has(w)) {
      issues.push(`Nghi lặp từ bất thường: "${m[0]}"`);
      break;
    }
  }

  // Glued emoticon punctuation (e.g. =D.Bạn)
  const gluedMatch = clean.match(/(?:=\)+|=\(+|:\)+|:\(+|:D|=D|;[\)D])+[.!?][\p{L}\p{N}]/u);
  if (gluedMatch) issues.push(`Dính chữ sau dấu câu/emoticon: "${gluedMatch[0]}"`);

  // Missing space after sentence-ending punctuation before capitalized word
  const missingSpaceMatch = clean.match(/[\p{Ll}][.!?][\p{Lu}]/u);
  if (missingSpaceMatch) issues.push(`Thiếu dấu cách sau dấu câu: "${missingSpaceMatch[0]}"`);

  // Forbidden emojis/kaomoji
  if (/(?:\bXD\b|:3|>_<|UwU|[✨🌟⭐🌠💫✦✧★☆])/u.test(clean)) {
    issues.push('Chứa icon/emoji bị cấm (XD, kaomoji hoặc ngôi sao)');
  }

  // Known bad feedback phrases
  const banned = [
    /không quan trọng nhất/i,
    /chịu bất kỳ kinh nghiệm nào/i,
    /đại sâu sâu/i,
  ];
  for (const rx of banned) {
    if (rx.test(clean)) issues.push(`Chứa cụm từ sai ngữ nghĩa bị cấm: ${rx.source}`);
  }

  // Check if spacing polish mutates the raw output
  if (polishVietnameseTextSpacing(clean) !== clean) {
    issues.push('Cần chỉnh lại khoảng trắng/lặp từ');
  }

  return issues;
}

function parseJsonObjectLoose(raw: string): Record<string, any> | null {
  const trimmed = String(raw || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

const ESSAY_PROMPTS = [
  'Viết một đoạn văn ngắn (120-200 chữ) nghị luận về ý nghĩa của sự kiên trì đối với học sinh.',
  'Miêu tả ngắn (120-200 chữ) buổi sáng mùa thu yên bình ở một con phố nhỏ.',
  'Viết một bức thư ngắn (120-200 chữ) cảm ơn người thầy hoặc cô giáo đã truyền cảm hứng.',
  'Viết đoạn văn (120-200 chữ) bàn về lợi ích của thói quen đọc sách mỗi ngày.',
  'Viết một câu chuyện rất ngắn (120-200 chữ) về một lần biết lắng nghe người khác.',
  'Viết đoạn văn (120-200 chữ) suy ngẫm về việc dùng công nghệ sao cho lành mạnh.',
  'Miêu tả ngắn (120-200 chữ) cơn mưa rào bất chợt giữa buổi chiều hè.',
  'Viết đoạn văn (120-200 chữ) nói về giá trị của tình bạn chân thành.',
  'Viết đoạn văn (120-200 chữ) về cảm giác khi đứng trước biển lúc bình minh.',
  'Viết đoạn văn ngắn (120-200 chữ) truyền cảm hứng cho người đang mất tự tin trước kỳ thi.',
];

interface MathProblem {
  id: number;
  level: string;
  question: string;
  verify: (answer: string) => boolean;
  expectedLabel: string;
}

const MATH_PROBLEMS: MathProblem[] = [
  {
    id: 1,
    level: 'Cơ bản',
    question: 'Tính giá trị biểu thức: (12 + 8) * 3 - 15 / 5',
    expectedLabel: '57',
    verify: (s) => /\b57\b/.test(s),
  },
  {
    id: 2,
    level: 'Cơ bản',
    question: 'Một món hàng giá 400000 đồng được giảm giá 15%, sau đó tăng thêm 10% trên giá đã giảm. Hỏi giá cuối cùng là bao nhiêu đồng?',
    expectedLabel: '374000',
    verify: (s) => /374[.,\s]?000/.test(s),
  },
  {
    id: 3,
    level: 'Trung bình',
    question: 'Giải phương trình: 3x - 7 = 2x + 5',
    expectedLabel: 'x = 12',
    verify: (s) => /x\s*=\s*12\b|\b12\b/.test(s),
  },
  {
    id: 4,
    level: 'Trung bình',
    question: 'Giải hệ phương trình: x + y = 20 và 2x - y = 7',
    expectedLabel: 'x = 9, y = 11',
    verify: (s) => /\b9\b/.test(s) && /\b11\b/.test(s),
  },
  {
    id: 5,
    level: 'Trung bình',
    question: 'Giải phương trình bậc hai: x^2 - 7x + 12 = 0',
    expectedLabel: 'x = 3 hoặc x = 4',
    verify: (s) => /\b3\b/.test(s) && /\b4\b/.test(s),
  },
  {
    id: 6,
    level: 'Khá',
    question: 'Tam giác vuông có hai cạnh góc vuông là 6 cm và 8 cm. Tính độ dài cạnh huyền và diện tích tam giác.',
    expectedLabel: 'cạnh huyền 10 cm, diện tích 24 cm^2',
    verify: (s) => /\b10\b/.test(s) && /\b24\b/.test(s),
  },
  {
    id: 7,
    level: 'Khá',
    question: 'Cho cấp số cộng có u1 = 5 và công sai d = 3. Tính tổng 10 số hạng đầu tiên S10.',
    expectedLabel: '185',
    verify: (s) => /\b185\b/.test(s),
  },
  {
    id: 8,
    level: 'Khá',
    question: 'Trong hộp có 4 bi đỏ và 6 bi xanh. Lấy ngẫu nhiên đồng thời 2 bi. Tính xác suất cả 2 bi đều màu đỏ (dưới dạng phân số tối giản).',
    expectedLabel: '2/15',
    verify: (s) => /2\s*\/\s*15|\\frac\{2\}\{15\}|0[.,]133/.test(s),
  },
  {
    id: 9,
    level: 'Nâng cao',
    question: 'Tìm giá trị nhỏ nhất của hàm số f(x) = x^3 - 3x^2 + 2 trên đoạn [0, 3].',
    expectedLabel: '-2 (tại x = 2)',
    verify: (s) => /-\s*2\b/.test(s) && /\b2\b/.test(s),
  },
  {
    id: 10,
    level: 'Nâng cao',
    question: 'Tính tích phân xác định: I = ∫ từ 0 đến 2 của (3x^2 + 2x) dx.',
    expectedLabel: '12',
    verify: (s) => /\b12\b/.test(s),
  },
];

interface CodeTask {
  id: number;
  lang: 'bash' | 'js' | 'python' | 'c' | 'ts' | 'cpp';
  level: string;
  title: string;
  prompt: string;
  stdin?: string;
  expectedStdout: string;
}

const CODE_TASKS: CodeTask[] = [
  {
    id: 1,
    lang: 'bash',
    level: 'Cơ bản',
    title: 'Tổng số chẵn 1..N (Bash)',
    prompt: 'Viết script Bash đọc một số nguyên N từ stdin và chỉ in ra tổng các số chẵn từ 1 đến N. Trả về duy nhất 1 code block ```bash ... ```.',
    stdin: '10\n',
    expectedStdout: '30',
  },
  {
    id: 2,
    lang: 'js',
    level: 'Cơ bản',
    title: 'Kiểm tra Palindrome (JavaScript)',
    prompt: 'Viết chương trình Node.js (không dùng thư viện ngoài) đọc 1 dòng chuỗi từ stdin, bỏ khoảng trắng và không phân biệt hoa thường, chỉ in ra YES nếu là palindrome, NO nếu không. Trả về duy nhất 1 code block ```js ... ```.',
    stdin: 'A man a plan a canal Panama\n',
    expectedStdout: 'YES',
  },
  {
    id: 3,
    lang: 'python',
    level: 'Cơ bản',
    title: 'Dãy Fibonacci N số đầu (Python)',
    prompt: 'Viết chương trình Python đọc số nguyên N từ stdin và in ra N số Fibonacci đầu tiên (bắt đầu từ 0 1 1 2 ...) trên một dòng, cách nhau bởi 1 dấu cách. Trả về duy nhất 1 code block ```python ... ```.',
    stdin: '8\n',
    expectedStdout: '0 1 1 2 3 5 8 13',
  },
  {
    id: 4,
    lang: 'c',
    level: 'Trung bình',
    title: 'Đếm số nguyên tố trong [1, N] (C)',
    prompt: 'Viết chương trình C (chuẩn C11, chỉ dùng stdio.h/math.h/stdbool.h) đọc số nguyên N từ stdin và chỉ in ra số lượng số nguyên tố trong đoạn [1, N]. Trả về duy nhất 1 code block ```c ... ```.',
    stdin: '30\n',
    expectedStdout: '10',
  },
  {
    id: 5,
    lang: 'ts',
    level: 'Trung bình',
    title: 'Binary Search (TypeScript)',
    prompt: 'Viết chương trình TypeScript (chạy bằng tsx, dùng fs.readFileSync(0, "utf8")) đọc dòng 1 là mảng số nguyên tăng dần cách nhau bởi dấu cách, dòng 2 là số target. Cài đặt binary search và chỉ in ra chỉ số (0-indexed) hoặc -1. Trả về duy nhất 1 code block ```ts ... ```.',
    stdin: '1 3 5 7 9 11 13\n9\n',
    expectedStdout: '4',
  },
  {
    id: 6,
    lang: 'python',
    level: 'Trung bình',
    title: 'Kiểm tra ngoặc hợp lệ (Python)',
    prompt: 'Viết chương trình Python đọc 1 dòng chuỗi chứa các ký tự ()[]{} từ stdin, dùng stack kiểm tra hợp lệ và chỉ in ra VALID hoặc INVALID. Trả về duy nhất 1 code block ```python ... ```.',
    stdin: '({[]}())\n',
    expectedStdout: 'VALID',
  },
  {
    id: 7,
    lang: 'cpp',
    level: 'Khá',
    title: 'Merge Sort (C++)',
    prompt: 'Viết chương trình C++17 đọc N rồi N số nguyên từ stdin, tự cài đặt merge sort sắp xếp tăng dần và chỉ in ra mảng đã sắp xếp cách nhau 1 dấu cách. Trả về duy nhất 1 code block ```cpp ... ```.',
    stdin: '6\n5 2 9 1 5 6\n',
    expectedStdout: '1 2 5 5 6 9',
  },
  {
    id: 8,
    lang: 'js',
    level: 'Khá',
    title: 'BFS mê cung 2D (JavaScript)',
    prompt: 'Viết chương trình Node.js đọc R C từ dòng đầu, tiếp theo R dòng mỗi dòng gồm C ký tự (`.` đi được, `#` tường). Tìm số bước ngắn nhất bằng BFS từ (0,0) đến (R-1,C-1) theo 4 hướng, in ra số bước hoặc -1. Trả về duy nhất 1 code block ```js ... ```.',
    stdin: '3 3\n..#\n#..\n#..\n',
    expectedStdout: '4',
  },
  {
    id: 9,
    lang: 'python',
    level: 'Nâng cao',
    title: '0/1 Knapsack DP (Python)',
    prompt: 'Viết chương trình Python đọc N W ở dòng đầu, tiếp theo N dòng mỗi dòng gồm trọng lượng wi và giá trị vi. Dùng quy hoạch động 0/1 Knapsack, chỉ in ra tổng giá trị lớn nhất. Trả về duy nhất 1 code block ```python ... ```.',
    stdin: '3 50\n10 60\n20 100\n30 120\n',
    expectedStdout: '220',
  },
  {
    id: 10,
    lang: 'cpp',
    level: 'Nâng cao',
    title: 'Dijkstra đường đi ngắn nhất (C++)',
    prompt: 'Viết chương trình C++17 đọc N M (đỉnh 1..N, cạnh có hướng không âm), tiếp theo M dòng u v w. Dùng Dijkstra với priority_queue tìm khoảng cách ngắn nhất từ đỉnh 1 đến đỉnh N, chỉ in ra kết quả (hoặc -1 nếu không tới được). Trả về duy nhất 1 code block ```cpp ... ```.',
    stdin: '4 4\n1 2 4\n1 3 1\n3 2 2\n2 4 1\n',
    expectedStdout: '4',
  },
];

function executeCodeTask(task: CodeTask, code: string): { ok: boolean; output: string; error?: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `qa30-${task.id}-`));
  try {
    const input = task.stdin ?? '';
    const opts = { input, encoding: 'utf8' as const, timeout: 6000, stdio: 'pipe' as const };
    let stdout = '';

    if (task.lang === 'bash') {
      const fp = path.join(dir, 'main.sh');
      fs.writeFileSync(fp, code, 'utf8');
      stdout = execFileSync('bash', [fp], opts);
    } else if (task.lang === 'js') {
      const fp = path.join(dir, 'main.js');
      fs.writeFileSync(fp, code, 'utf8');
      stdout = execFileSync('node', [fp], opts);
    } else if (task.lang === 'ts') {
      const fp = path.join(dir, 'main.ts');
      fs.writeFileSync(fp, code, 'utf8');
      stdout = execFileSync('npx', ['tsx', fp], { ...opts, timeout: 12000 });
    } else if (task.lang === 'python') {
      const fp = path.join(dir, 'main.py');
      fs.writeFileSync(fp, code, 'utf8');
      stdout = execFileSync('python3', [fp], opts);
    } else if (task.lang === 'c') {
      const fp = path.join(dir, 'main.c');
      const bin = path.join(dir, 'main');
      fs.writeFileSync(fp, code, 'utf8');
      execFileSync('gcc', ['-std=c11', '-O1', fp, '-lm', '-o', bin], { encoding: 'utf8', timeout: 8000, stdio: 'pipe' });
      stdout = execFileSync(bin, [], opts);
    } else if (task.lang === 'cpp') {
      const fp = path.join(dir, 'main.cpp');
      const bin = path.join(dir, 'main');
      fs.writeFileSync(fp, code, 'utf8');
      execFileSync('g++', ['-std=c++17', '-O1', fp, '-o', bin], { encoding: 'utf8', timeout: 8000, stdio: 'pipe' });
      stdout = execFileSync(bin, [], opts);
    }

    const cleaned = String(stdout || '').trim().replace(/\s+/g, ' ');
    const expected = task.expectedStdout.trim().replace(/\s+/g, ' ');
    return {
      ok: cleaned === expected,
      output: cleaned,
      error: cleaned === expected ? undefined : `Output "${cleaned}" !== expected "${expected}"`,
    };
  } catch (err: any) {
    const stderr = String(err?.stderr || err?.message || err).slice(0, 300);
    return { ok: false, output: '', error: stderr };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function runEssaySuite() {
  console.log('\n=== PHẦN 1: 10 ĐỀ VĂN (YÊU CẦU 10/10, KHÔNG LỖI) ===');
  let passed = 0;

  for (let i = 0; i < ESSAY_PROMPTS.length; i++) {
    const topic = ESSAY_PROMPTS[i];
    let ok = false;
    let lastReason = '';

    for (let attempt = 1; attempt <= MAX_ESSAY_ATTEMPTS; attempt++) {
      await sleep(CALL_PACING_MS);
      const writeRes = await askApp(topic, { mode: 'Chat', language: 'Vietnamese' });
      if (writeRes.status !== 200 || !writeRes.text.trim()) {
        lastReason = `API lỗi HTTP ${writeRes.status}: ${writeRes.error || 'empty'}`;
        continue;
      }

      const detIssues = checkVietnameseEssayDeterministic(writeRes.text);
      if (detIssues.length > 0) {
        lastReason = `Lỗi tự động: ${detIssues.join('; ')}`;
        continue;
      }

      await sleep(CALL_PACING_MS);
      const gradePrompt = [
        'Bạn là giám khảo kiểm lỗi văn bản tiếng Việt nghiêm ngặt.',
        `Đề bài: "${topic}"`,
        `Bài làm:\n"""\n${writeRes.text.trim()}\n"""`,
        'Kiểm tra CHẶT 4 lỗi cơ bản sau (có bất kỳ lỗi nào thì KHÔNG cho 10 điểm và ghi rõ trong issues):',
        '1. Lặp từ vô nghĩa hoặc lặp ý vụng về trong cùng câu/cạnh nhau (ví dụ: "sâu sâu", "rất rất").',
        '2. Lỗi chính tả, sai dấu thanh, thiếu khoảng trắng sau dấu câu (ví dụ: "=D.Bạn"), nuốt chữ (ví dụ: "đại dương sâu" -> "đại sâu").',
        '3. Dùng từ sai nghĩa/sai ngữ cảnh (ví dụ: "chịu rủi ro" -> "chịu kinh nghiệm", "khôn ngoan" -> "không quan trọng").',
        '4. Câu lủng củng, sai ngữ pháp, thiếu chủ ngữ/vị ngữ hoặc lạc đề hoàn toàn.',
        'Nếu KHÔNG mắc lỗi cơ bản nào, mạch lạc và bám đề thì chấm 10 với issues: [] (không trừ điểm vì sở thích văn phong chủ quan).',
        'CHỈ trả về JSON hợp lệ dạng: {"score": 10, "issues": []}',
      ].join('\n');

      const gradeRes = await askApp(gradePrompt, { mode: 'Chat', language: 'Vietnamese' });
      const parsed = parseJsonObjectLoose(gradeRes.text);
      const score = Number(parsed?.score ?? -1);
      const issues = Array.isArray(parsed?.issues) ? parsed.issues.join('; ') : '';

      if (score === 10 && (!parsed?.issues || parsed.issues.length === 0)) {
        ok = true;
        console.log(`  [PASS] Văn ${i + 1}/10 — 10/10 (lần ${attempt})`);
        break;
      } else {
        lastReason = `Chấm được ${score}/10${issues ? ` | ${issues}` : ''}`;
      }
    }

    if (ok) passed++;
    else console.log(`  [FAIL] Văn ${i + 1}/10 — ${lastReason}`);
  }

  return { passed, total: ESSAY_PROMPTS.length };
}

async function runMathSuite() {
  console.log('\n=== PHẦN 2: 10 CÂU TOÁN (CƠ BẢN -> NÂNG CAO) ===');
  let passed = 0;

  for (const prob of MATH_PROBLEMS) {
    await sleep(CALL_PACING_MS);
    const res = await askApp(
      `${prob.question}\nTrình bày rõ các bước giải và ghi rõ dòng cuối "Đáp số: ...".`,
      { mode: 'Deep', language: 'Vietnamese' }
    );
    const hasSteps = res.text.trim().length >= 40;
    const ok = res.status === 200 && hasSteps && prob.verify(res.text);
    if (ok) {
      passed++;
      console.log(`  [PASS] Toán ${prob.id}/10 (${prob.level}) — đáp án khớp ${prob.expectedLabel}`);
    } else {
      console.log(
        `  [FAIL] Toán ${prob.id}/10 (${prob.level}) — mong đợi ${prob.expectedLabel} | HTTP ${res.status} | preview: ${res.text.slice(0, 140).replace(/\n/g, ' ')}`
      );
    }
  }

  return { passed, total: MATH_PROBLEMS.length };
}

async function runCodeSuite() {
  console.log('\n=== PHẦN 3: 10 CHƯƠNG TRÌNH ĐA NGÔN NGỮ (SAI 1 CÁI LÀM LẠI TỪ ĐẦU) ===');
  let round = 0;

  while (round < MAX_CODE_ROUND_RESTARTS) {
    round++;
    console.log(`  --- Lượt chạy Code #${round} ---`);
    let passedInRound = 0;
    let failedDetail = '';

    for (const task of CODE_TASKS) {
      await sleep(CALL_PACING_MS);
      const res = await askApp(task.prompt, { mode: 'Chat', language: 'Vietnamese' });
      if (res.status !== 200 || !res.text.trim()) {
        failedDetail = `Code ${task.id}/10 (${task.title}) API HTTP ${res.status}`;
        break;
      }
      const code = extractFirstCodeBlock(res.text, task.lang);
      const execResult = executeCodeTask(task, code);
      if (!execResult.ok) {
        failedDetail = `Code ${task.id}/10 (${task.title}) lỗi: ${execResult.error}`;
        break;
      }
      passedInRound++;
      console.log(`  [PASS] Code ${task.id}/10 (${task.level}) ${task.title} -> "${execResult.output}"`);
    }

    if (passedInRound === CODE_TASKS.length) {
      return { passed: passedInRound, total: CODE_TASKS.length, rounds: round };
    }

    console.log(`  [RESET] ${failedDetail}`);
    if (round >= MAX_CODE_ROUND_RESTARTS) {
      return { passed: passedInRound, total: CODE_TASKS.length, rounds: round, lastError: failedDetail };
    }
  }

  return { passed: 0, total: CODE_TASKS.length, rounds: round };
}

async function main() {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.API_KEY);
  const hasGroq = Boolean(process.env.GROQ_API_KEY || process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY_2);
  if (!hasGemini && !hasGroq) {
    console.error('Thiếu GEMINI_API_KEY / GROQ_API_KEY để chạy bộ kiểm thử AI trực tiếp 30 câu.');
    process.exit(2);
  }

  const partArg = process.argv.find((a) => a.startsWith('--part='))?.split('=')[1] || 'all';
  const runEssay = partArg === 'all' || partArg === 'essay';
  const runMath = partArg === 'all' || partArg === 'math';
  const runCode = partArg === 'all' || partArg === 'code';

  await startLocalApiServer();
  try {
    const essay = runEssay ? await runEssaySuite() : null;
    const math = runMath ? await runMathSuite() : null;
    const code = runCode ? await runCodeSuite() : null;

    console.log('\n=== TỔNG KẾT QA 30 BÀI ===');
    if (essay) console.log(`Văn (10/10): ${essay.passed}/${essay.total}`);
    if (math) console.log(`Toán:        ${math.passed}/${math.total}`);
    if (code) console.log(`Code:        ${code.passed}/${code.total} (số lượt: ${code.rounds})`);

    if (
      (essay && essay.passed < essay.total) ||
      (math && math.passed < math.total) ||
      (code && code.passed < code.total)
    ) {
      process.exitCode = 1;
    }
  } finally {
    await stopLocalApiServer();
  }
}

main().catch((err) => {
  console.error('QA30 Runner Error:', err);
  process.exit(1);
});
