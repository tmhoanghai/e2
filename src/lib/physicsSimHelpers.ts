export function extractDallePromptText(text: string): string | null {
  const trimmed = String(text || '').trim();
  if (!trimmed || !/dalle\.text2im/i.test(trimmed)) return null;

  try {
    const startIdx = trimmed.indexOf('{');
    const endIdx = trimmed.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      const outer = JSON.parse(trimmed.slice(startIdx, endIdx + 1));
      if (outer && typeof outer.action === 'string' && /dalle/i.test(outer.action)) {
        if (typeof outer.action_input === 'string') {
          try {
            const inner = JSON.parse(outer.action_input);
            if (inner?.prompt) return String(inner.prompt);
          } catch {
            const m = outer.action_input.match(/"prompt"\s*:\s*"([^"]+)"/i);
            if (m) return m[1];
            return outer.action_input;
          }
        } else if (outer.action_input && typeof outer.action_input.prompt === 'string') {
          return outer.action_input.prompt;
        }
      }
    }
  } catch {
    // Fallback regex extraction when streaming/partially malformed JSON
  }

  const promptMatch = trimmed.match(/\\?"prompt\\?"\s*:\s*\\?"((?:[^"\\]|\\.)*)\\?"/i);
  if (promptMatch?.[1]) {
    return promptMatch[1].replace(/\\"/g, '"');
  }
  return trimmed;
}

export function isDalleToolJsonPayload(text: string): boolean {
  const s = String(text || '').trim();
  return /\{\s*"action"\s*:\s*"dalle\.text2im"/i.test(s) || (s.includes('"dalle.text2im"') && s.includes('"action_input"'));
}

export function normalizeVietnameseFold(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

const CELESTIAL_BODY_FOLDED_RE =
  /(?:^|[^\p{L}])(?:planets?[\s_-]*3d|celestial|hanh[\s-]*tinh|thien[\s-]*the|mat[\s-]*troi|mat[\s-]*trang|sao[\s-]*thuy|sao[\s-]*kim|trai[\s-]*dat|sao[\s-]*hoa|sao[\s-]*moc|sao[\s-]*tho|sao[\s-]*thien[\s-]*vuong|thien[\s-]*vuong|sao[\s-]*hai[\s-]*vuong|hai[\s-]*vuong|sao[\s-]*diem[\s-]*vuong|diem[\s-]*vuong|mtr|sun|mercury|venus|earth|moon|luna|mars|jupiter|saturn|uranus|neptune|pluto|vesta|tethys|callisto|europa|io|titan|mimas|ganymede|triton|phobos|deimos|dione|rhea|iapetus)(?=$|[^\p{L}])/iu;

const CELESTIAL_QUESTION_ONLY_FOLDED_RE =
  /(?:^|[^\p{L}])(?:bao\s+nhieu|bao\s+xa|tai\s+sao|vi\s+sao|la\s+gi|khi\s+nao|mat\s+bao\s+lau|cach\s+nhau|nang\s+bao|lon\s+bao|nhiet\s+do\s+bao|o\s+dau|how\s+(?:far|big|hot|old|many)|what\s+is|why\s+is|distance\s+to|mass\s+of|radius\s+of)(?=$|[^\p{L}])/iu;

const CELESTIAL_DRAW_VERB_FOLDED_RE =
  /(?:^|[^\p{L}])(?:ve|draw|render|dung|tao|mo\s*phong|sim(?:ulate|ulation)?|minh\s*hoa|xem|hien|show|3d|webgl|list|danh\s*sach|planets?[\s_-]*3d|celestial|hanh[\s-]*tinh|thien[\s-]*the|he\s*mat\s*troi|solar\s*system)(?=$|[^\p{L}])/iu;

export function isSolarSystemOrbitPrompt(text: string): boolean {
  const f = normalizeVietnameseFold(text);
  if (!f) return false;
  const hasExplicitOrbit =
    /(?:quy[\s_-]*dao|orbit|kepler|n[\s_-]*body|xoay[\s_-]*quanh|quay[\s_-]*quanh|chuyen[\s_-]*dong[\s_-]*quanh|xung[\s_-]*quanh)/.test(f);
  const mentionsSolarSystem = /(?:solar[\s_-]*system|he[\s_-]*mat[\s_-]*troi)/.test(f);
  const isPlanetListInSystem =
    /(?:danh[\s_-]*sach|list|trong[\s_-]*he[\s_-]*mat[\s_-]*troi)/.test(f) && !hasExplicitOrbit;
  if (mentionsSolarSystem && !isPlanetListInSystem) return true;
  if (hasExplicitOrbit && /(?:mat[\s_-]*troi|mtr|sun|hanh[\s_-]*tinh|planet)/.test(f)) return true;
  return false;
}

export function hasCelestialBodyPrompt(text: string): boolean {
  const f = normalizeVietnameseFold(text);
  if (!f) return false;
  return CELESTIAL_BODY_FOLDED_RE.test(f) || isSolarSystemOrbitPrompt(f);
}

export function isCelestialDrawOrSimPrompt(text: string): boolean {
  const f = normalizeVietnameseFold(text);
  if (!f || !hasCelestialBodyPrompt(f)) return false;
  if (CELESTIAL_DRAW_VERB_FOLDED_RE.test(f)) return true;
  if (CELESTIAL_QUESTION_ONLY_FOLDED_RE.test(f) || String(text || '').includes('?')) return false;
  // Bare list of planets/moons like "mặt trời, sao thổ, europa"
  return f.length <= 140;
}

const DRAW_OR_SIM_VERB_FOLDED_RE =
  /(?:^|[^\p{L}])(?:ve|mo[\s_-]*phong|thi[\s_-]*nghiem|minh[\s_-]*hoa|draw|render|dung|sim(?:ulate|ulation)?|show|hien)(?=$|[^\p{L}])/iu;

const PHYSICS_SIM_FOLDED_RE =
  /(?:^|[^\p{L}])(?:black[\s_-]*hole|ho[\s_-]*den|gargantua|interstellar|phoenix[\s_-]*a|m87|sgr[\s_-]*a|ton[\s_-]*618|cygnus|accretion[\s_-]*disk|dia[\s_-]*boi[\s_-]*tu|event[\s_-]*horizon|chan[\s_-]*troi[\s_-]*su[\s_-]*kien|gravitational[\s_-]*lensing|thau[\s_-]*kinh[\s_-]*hap[\s_-]*dan|spacetime[\s_-]*grid|luoi[\s_-]*khong[\s_-]*thoi[\s_-]*gian|solar[\s_-]*system|he[\s_-]*mat[\s_-]*troi|mat[\s_-]*phang[\s_-]*nghieng|truot[\s_-]*doc|roi[\s_-]*tu[\s_-]*do|tang[\s_-]*toc[\s_-]*roi|rong[\s_-]*roc|dinh[\s_-]*luat[\s_-]*newton|con[\s_-]*lac|nem[\s_-]*(?:xien|ngang|thang[\s_-]*dung)|lo[\s_-]*xo|va[\s_-]*cham|giao[\s_-]*thoa|khi[\s_-]*ly[\s_-]*tuong|dien[\s_-]*truong|luc[\s_-]*lorentz|nam[\s_-]*cham|nam[\s_-]*tram|tu[\s_-]*truong|tu[\s_-]*quyen|cam[\s_-]*ung[\s_-]*dien[\s_-]*tu|phanh[\s_-]*tu|lam[\s_-]*cham[\s_-]*vat|phan[\s_-]*hach|nhiet[\s_-]*hach|duong[\s_-]*ham[\s_-]*luong[\s_-]*tu|nguyen[\s_-]*tu[\s_-]*bohr|quang[\s_-]*pho|gian[\s_-]*no[\s_-]*thoi[\s_-]*gian|khe[\s_-]*y[\s_-]*ang|phong[\s_-]*xa|chu[\s_-]*ky[\s_-]*ban[\s_-]*ra|may[\s_-]*gia[\s_-]*toc|gia[\s_-]*toc[\s_-]*hat|song[\s_-]*(?:co|am|anh[\s_-]*sang|dung|nuoc|dien[\s_-]*tu)|redstone|da[\s_-]*do)(?=$|[^\p{L}])/iu;

export function hasDrawOrSimVerb(text: string): boolean {
  const f = normalizeVietnameseFold(text);
  if (!f) return false;
  return DRAW_OR_SIM_VERB_FOLDED_RE.test(f);
}

export function isPhysicsOrBlackHolePrompt(text: string): boolean {
  const s = String(text || '').toLowerCase();
  if (hasCelestialBodyPrompt(s)) return true;
  if (PHYSICS_SIM_FOLDED_RE.test(normalizeVietnameseFold(s))) return true;
  return /(?:^|[^\p{L}])(black\s*hole|hố\s*đen|gargantua|interstellar|phoenix\s*a|m87\*?|sgr\s*a\*?|sagittarius\s*a|ton\s*618|cygnus\s*x-?1|accretion\s*disk|đĩa\s*bồi\s*tụ|event\s*horizon|chân\s*trời\s*sự\s*kiện|spaghettification|gravitational\s*lensing|thấu\s*kính\s*hấp\s*dẫn|spacetime\s*grid|không[\s-]*thời\s*gian|solar\s*system|hệ\s*mặt\s*trời|mô\s*phỏng\s*vật\s*l[ýí]|vật\s*l[ýí]\s*(?:10|11|12|đại\s*học|nâng\s*cao)|physics\s*sim(?:ulation)?|mặt\s*phẳng\s*nghiêng|trượt\s*dốc|incline|rơi\s*tự\s*do|tăng\s*tốc\s*rơi|free[\s-]*fall|ròng\s*rọc|atwood|pulley|định\s*luật\s*newton|newton|quán\s*tính|phản\s*lực|con\s*lắc|pendulum|ném\s*(?:xiên|ngang|đứng)|projectile|con\s*lắc\s*lò\s*xo|harmonic\s*oscillator|va\s*chạm\s*đàn\s*hồi|collision\s*sim|giao\s*thoa\s*sóng|wave\s*interference|khí\s*lý\s*tưởng|ideal\s*gas|điện\s*trường|lực\s*lorentz|electric\s*field|nam\s*châm|năm\s*trâm|từ\s*trường|từ\s*quyển|magnetic\s*field|magnetosphere|cảm\s*ứng\s*điện\s*từ|faraday|phanh\s*từ|eddy\s*brake|làm\s*chậm\s*vật|phân\s*hạch|nhiệt\s*hạch|fission|fusion|urani\w*|u-?235|lượng\s*tử|quantum|đường\s*hầm|bohr|quang\s*phổ|giãn\s*nở\s*thời\s*gian|time\s*dilation|khe\s*y-?âng|double[\s-]*slit|phóng\s*xạ|bán\s*rã|radioactive|n-body|kepler|gia\s*tốc\s*(?:hạt|thẳng)|máy\s*gia\s*tốc|particle\s*accelerator|lhc|cyclotron|linac|synchrotron|cern|higgs|định\s*l[íý]\s*(?:lượng\s*tử|vật\s*l[ýí])|redstone(?:\s*minecraft)?|minecraft\s*(?:redstone|piston|mạch|logic)|đá\s*đỏ)(?=$|[^\p{L}])/iu.test(
    s
  );
}

export type AtCommandModeId =
  | 'Chat'
  | 'Code'
  | 'AppRunner'
  | 'Deep'
  | 'Fast'
  | 'Creative'
  | 'Math'
  | 'Trading'
  | 'Research'
  | 'Medical';

export type AtCommandThemeId = 'Dark' | 'Light' | 'Matrix' | 'Cyberpunk' | 'Galaxy' | 'Pixel' | '???';

export interface AtSuggestionItem {
  key: string;
  insertText: string;
  syntax: string;
  description: string;
  badge?: string;
  immediate?: boolean;
  kind: 'command' | 'mode' | 'arg';
}

export interface AtSuggestionState {
  active: boolean;
  query: string;
  replaceStart: number;
  header: string;
  items: AtSuggestionItem[];
}

export type ParsedAtCommand =
  | { kind: 'mode'; mode: AtCommandModeId; label: string }
  | { kind: 'theme'; theme: AtCommandThemeId; label: string }
  | {
      kind: 'music';
      query?: string;
      action: 'play' | 'pause' | 'resume' | 'next' | 'prev' | 'stop' | 'loop';
    }
  | { kind: 'draw'; target: string; prompt: string }
  | { kind: 'simulate'; target: string; prompt: string }
  | { kind: 'search'; query: string }
  | { kind: 'voice'; value: string }
  | { kind: 'new' }
  | { kind: 'clear' }
  | { kind: 'help' };

export const AT_MODE_ENTRIES: Array<{
  alias: string;
  aliases: string[];
  mode: AtCommandModeId;
  label: string;
  description: string;
}> = [
  { alias: 'code', aliases: ['code', 'laptrinh', 'dev', 'coding'], mode: 'Code', label: 'Code', description: 'Chế độ lập trình (mới xuất code)' },
  { alias: 'app', aliases: ['app', 'apprunner', 'preview', 'runner'], mode: 'AppRunner', label: 'AppRunner', description: 'Chạy thử app & đa tệp' },
  { alias: 'chat', aliases: ['chat', 'talk', 'normal'], mode: 'Chat', label: 'Chat', description: 'Trò chuyện tự nhiên' },
  { alias: 'fast', aliases: ['fast', 'nhanh', 'eco'], mode: 'Fast', label: 'Fast', description: 'Trả lời siêu nhanh' },
  { alias: 'deep', aliases: ['deep', 'sau', 'think'], mode: 'Deep', label: 'Deep', description: 'Phân tích chuyên sâu' },
  { alias: 'research', aliases: ['research', 'nghiencuu'], mode: 'Research', label: 'Research', description: 'Nghiên cứu đa nguồn' },
  { alias: 'creative', aliases: ['creative', 'sangtao'], mode: 'Creative', label: 'Creative', description: 'Sáng tạo nội dung' },
  { alias: 'math', aliases: ['math', 'toan'], mode: 'Math', label: 'Math', description: 'Toán học & KaTeX' },
  { alias: 'trading', aliases: ['trading', 'trade', 'ck'], mode: 'Trading', label: 'Trading', description: 'Phân tích Trading 6 cấp' },
  { alias: 'medical', aliases: ['medical', 'yte', 'doctor'], mode: 'Medical', label: 'Medical', description: 'Y tế lâm sàng' },
];

export const AT_THEME_ENTRIES: Array<{
  alias: string;
  aliases: string[];
  theme: AtCommandThemeId;
  label: string;
  description: string;
}> = [
  { alias: 'dark', aliases: ['dark', 'toi'], theme: 'Dark', label: 'Dark', description: 'Giao diện tối mặc định' },
  { alias: 'light', aliases: ['light', 'sang'], theme: 'Light', label: 'Light', description: 'Giao diện sáng gọn gàng' },
  { alias: 'matrix', aliases: ['matrix', 'xanhla'], theme: 'Matrix', label: 'Matrix', description: 'Xanh lá terminal' },
  { alias: 'cyberpunk', aliases: ['cyberpunk', 'cyber', 'neon'], theme: 'Cyberpunk', label: 'Cyberpunk', description: 'Neon tím hồng tương lai' },
  { alias: 'galaxy', aliases: ['galaxy', 'vutru', 'space'], theme: 'Galaxy', label: 'Galaxy', description: 'Không gian vũ trụ' },
  { alias: 'pixel', aliases: ['pixel', 'retro', '8bit'], theme: 'Pixel', label: 'Pixel', description: 'Retro khối vuông 8-bit' },
  { alias: '???', aliases: ['???', 'unknown', 'void', 'gojo', 'jjk', 'hollow'], theme: '???', label: '???', description: 'Vô Lượng Không Xứ' },
];

export interface AtDrawLocalizedEntry {
  target: string;
  folder: 'uni' | '2d' | '3d' | '4d' | '5d';
  badge: string;
  labels: Record<AtLangKey, { target: string; desc: string }>;
}

export const AT_DRAW_CATEGORY_SUGGESTIONS: Array<{
  folder: 'uni' | '2d' | '3d' | '4d' | '5d';
  insertText: string;
  syntax: Record<AtLangKey, string>;
  description: Record<AtLangKey, string>;
  badge: string;
}> = [
  {
    folder: 'uni',
    insertText: '@draw uni ',
    syntax: {
      vi: 'uni <thiên thể / hố đen>',
      en: 'uni <celestial / black hole>',
      ja: 'uni <天体 / ブラックホール>',
      zh: 'uni <天体 / 黑洞>',
      es: 'uni <cuerpo celeste / agujero negro>',
      fr: 'uni <astre / trou noir>',
      de: 'uni <Himmelskörper / Schwarzes Loch>',
    },
    description: {
      vi: 'Vũ trụ: Hệ Mặt Trời, hố đen, hành tinh',
      en: 'Universe: Solar System, black holes, planets',
      ja: '宇宙: 太陽系・ブラックホール・惑星',
      zh: '宇宙：太阳系、黑洞、行星',
      es: 'Universo: Sistema Solar, agujeros negros, planetas',
      fr: 'Univers : Système solaire, trous noirs, planètes',
      de: 'Universum: Sonnensystem, Schwarze Löcher, Planeten',
    },
    badge: 'uni',
  },
  {
    folder: '2d',
    insertText: '@draw 2d ',
    syntax: {
      vi: '2d <tên hình / đồ thị>',
      en: '2d <shape / graph>',
      ja: '2d <図形 / グラフ>',
      zh: '2d <平面图形 / 函数图>',
      es: '2d <figura / gráfico>',
      fr: '2d <figure / graphe>',
      de: '2d <Figur / Graph>',
    },
    description: {
      vi: 'Hình học phẳng 2D, đồ thị, vector, biểu đồ, CAD',
      en: '2D geometry, graphs, vectors, charts, CAD blueprints',
      ja: '2D幾何・関数グラフ・ベクトル・図表・CAD',
      zh: '2D几何图形、函数图、向量、图表与CAD',
      es: 'Geometría 2D, gráficos, vectores, diagramas y CAD',
      fr: 'Géométrie 2D, graphes, vecteurs, diagrammes, CAO',
      de: '2D-Geometrie, Graphen, Vektoren, Diagramme & CAD',
    },
    badge: '2d',
  },
  {
    folder: '3d',
    insertText: '@draw 3d ',
    syntax: {
      vi: '3d <tên hình>',
      en: '3d <shape name>',
      ja: '3d <3D形状名>',
      zh: '3d <三维模型名称>',
      es: '3d <nombre del modelo>',
      fr: '3d <nom du modèle>',
      de: '3d <Modellname>',
    },
    description: {
      vi: 'Khối 3D tương tác (hỗ trợ nhập tên hình tùy ý)',
      en: 'Interactive 3D models (supports custom shape names)',
      ja: '対話型3Dモデル（任意の名前を入力可能）',
      zh: '交互式3D模型（支持自定义名称）',
      es: 'Modelos 3D interactivos (acepta nombre personalizado)',
      fr: 'Modèles 3D interactifs (nom personnalisé accepté)',
      de: 'Interaktive 3D-Modelle (eigene Namen möglich)',
    },
    badge: '3d',
  },
  {
    folder: '4d',
    insertText: '@draw 4d ',
    syntax: {
      vi: '4d <tên hình 4D>',
      en: '4d <4D shape name>',
      ja: '4d <4次元形状>',
      zh: '4d <四维图形名称>',
      es: '4d <nombre figura 4D>',
      fr: '4d <forme 4D>',
      de: '4d <4D-Formname>',
    },
    description: {
      vi: 'Hình học 4 chiều (Tesseract, 16-cell, tùy ý)',
      en: '4D hypershapes (Tesseract, 16-cell, or custom)',
      ja: '4次元幾何（テッセラクト・16胞体など）',
      zh: '四维超几何体（超立方体、十六胞体等）',
      es: 'Hiperfiguras 4D (Teseracto, 16-cell o libre)',
      fr: 'Hyperformes 4D (Tesseract, 16-cellules, libre)',
      de: '4D-Hyperformen (Tesserakt, 16-Zeller, frei)',
    },
    badge: '4d',
  },
  {
    folder: '5d',
    insertText: '@draw 5d ',
    syntax: {
      vi: '5d <tên hình 5D>',
      en: '5d <5D shape name>',
      ja: '5d <5次元形状>',
      zh: '5d <五维图形名称>',
      es: '5d <nombre figura 5D>',
      fr: '5d <forme 5D>',
      de: '5d <5D-Formname>',
    },
    description: {
      vi: 'Hình học 5 chiều (Penteract, 5-simplex, tùy ý)',
      en: '5D hypershapes (Penteract, 5-simplex, or custom)',
      ja: '5次元幾何（ペンテラクト・5単体など）',
      zh: '五维超几何体（五维超立方体等）',
      es: 'Hiperfiguras 5D (Penteracto, 5-símplex o libre)',
      fr: 'Hyperformes 5D (Penteract, 5-simplexe, libre)',
      de: '5D-Hyperformen (Penterakt, 5-Simplex, frei)',
    },
    badge: '5d',
  },
];

export const AT_DRAW_ITEMS_LOCALIZED: AtDrawLocalizedEntry[] = [
  // UNI
  {
    target: 'hố đen',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'hố đen', desc: 'Gargantua (chế độ visual)' },
      en: { target: 'black hole', desc: 'Gargantua (visual mode)' },
      ja: { target: 'ブラックホール', desc: 'ガルガンチュア (ビジュアル)' },
      zh: { target: '黑洞', desc: '卡冈图雅 (视觉模式)' },
      es: { target: 'agujero negro', desc: 'Gargantúa (modo visual)' },
      fr: { target: 'trou noir', desc: 'Gargantua (mode visuel)' },
      de: { target: 'Schwarzes Loch', desc: 'Gargantua (Visuell)' },
    },
  },
  {
    target: 'hố đen m87',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'hố đen m87', desc: 'M87* chân trời sự kiện' },
      en: { target: 'black hole m87', desc: 'M87* event horizon' },
      ja: { target: 'm87 ブラックホール', desc: 'M87* 事象の地平線' },
      zh: { target: 'm87 黑洞', desc: 'M87* 事件视界' },
      es: { target: 'agujero negro m87', desc: 'M87* horizonte de eventos' },
      fr: { target: 'trou noir m87', desc: 'M87* horizon des événements' },
      de: { target: 'Schwarzes Loch m87', desc: 'M87* Ereignishorizont' },
    },
  },
  {
    target: 'hệ mặt trời',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'hệ mặt trời', desc: '10 thiên thể xoay quanh Mặt Trời' },
      en: { target: 'solar system', desc: '10 celestial bodies orbiting the Sun' },
      ja: { target: '太陽系', desc: '太陽を周回する10天体' },
      zh: { target: '太阳系', desc: '绕太阳运行的10颗天体' },
      es: { target: 'sistema solar', desc: '10 cuerpos orbitando el Sol' },
      fr: { target: 'système solaire', desc: '10 astres autour du Soleil' },
      de: { target: 'Sonnensystem', desc: '10 Himmelskörper um die Sonne' },
    },
  },
  {
    target: 'trái đất',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'trái đất', desc: 'Trái Đất 3D có mây & khí quyển' },
      en: { target: 'earth', desc: '3D Earth with clouds & atmosphere' },
      ja: { target: '地球', desc: '雲と大気を持つ3D地球' },
      zh: { target: '地球', desc: '带云层与大气的3D地球' },
      es: { target: 'tierra', desc: 'Tierra 3D con nubes y atmósfera' },
      fr: { target: 'terre', desc: 'Terre 3D avec nuages et atmosphère' },
      de: { target: 'Erde', desc: '3D-Erde mit Wolken & Atmosphäre' },
    },
  },
  {
    target: 'sao thổ',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'sao thổ', desc: 'Sao Thổ 3D với vành Cassini' },
      en: { target: 'saturn', desc: '3D Saturn with Cassini rings' },
      ja: { target: '土星', desc: 'カッシーニの輪を持つ3D土星' },
      zh: { target: '土星', desc: '带卡西尼环的3D土星' },
      es: { target: 'saturno', desc: 'Saturno 3D con anillos de Cassini' },
      fr: { target: 'saturne', desc: 'Saturne 3D avec anneaux de Cassini' },
      de: { target: 'Saturn', desc: '3D-Saturn mit Cassini-Ringen' },
    },
  },
  {
    target: 'sao mộc',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: 'sao mộc', desc: 'Sao Mộc 3D Vết Đỏ Lớn' },
      en: { target: 'jupiter', desc: '3D Jupiter with Great Red Spot' },
      ja: { target: '木星', desc: '大赤斑のある3D木星' },
      zh: { target: '木星', desc: '带大红斑的3D木星' },
      es: { target: 'júpiter', desc: 'Júpiter 3D con la Gran Mancha Roja' },
      fr: { target: 'jupiter', desc: 'Jupiter 3D et Grande Tache Rouge' },
      de: { target: 'Jupiter', desc: '3D-Jupiter mit Großem Roten Fleck' },
    },
  },
  {
    target: '25 thiên thể',
    folder: 'uni',
    badge: 'uni',
    labels: {
      vi: { target: '25 thiên thể', desc: 'Danh sách 25 thiên thể Hệ Mặt Trời' },
      en: { target: '25 celestial bodies', desc: 'Catalog of 25 Solar System objects' },
      ja: { target: '25天体一覧', desc: '太陽系25天体のカタログ' },
      zh: { target: '25颗天体', desc: '太阳系25天体图谱' },
      es: { target: '25 cuerpos celestes', desc: 'Catálogo de 25 astros del sistema' },
      fr: { target: '25 astres', desc: 'Catalogue des 25 astres du système' },
      de: { target: '25 Himmelskörper', desc: 'Katalog von 25 Sonnensystem-Objekten' },
    },
  },

  // 2D
  {
    target: 'tam giác vuông',
    folder: '2d',
    badge: '2d',
    labels: {
      vi: { target: 'tam giác vuông', desc: 'Tam giác vuông 2D có ký hiệu góc & cạnh' },
      en: { target: 'right triangle', desc: '2D right triangle with labeled sides & angle' },
      ja: { target: '直角三角形', desc: '辺と角度ラベル付き2D直角三角形' },
      zh: { target: '直角三角形', desc: '带边长与直角标记的2D直角三角形' },
      es: { target: 'triángulo rectángulo', desc: 'Triángulo rectángulo 2D con etiquetas' },
      fr: { target: 'triangle rectangle', desc: 'Triangle rectangle 2D annoté' },
      de: { target: 'rechtwinkliges Dreieck', desc: '2D-Dreieck mit Beschriftung' },
    },
  },
  {
    target: 'đường tròn và tiếp tuyến',
    folder: '2d',
    badge: '2d',
    labels: {
      vi: { target: 'đường tròn và tiếp tuyến', desc: 'Hình tròn 2D chính xác tâm O & bán kính R' },
      en: { target: 'circle and tangent', desc: '2D circle with radius and tangent line' },
      ja: { target: '円と接線', desc: '中心・半径・接線付き2D円' },
      zh: { target: '圆与切线', desc: '带圆心、半径和切线的2D圆' },
      es: { target: 'círculo y tangente', desc: 'Círculo 2D con radio y tangente' },
      fr: { target: 'cercle et tangente', desc: 'Cercle 2D avec rayon et tangente' },
      de: { target: 'Kreis und Tangente', desc: '2D-Kreis mit Radius und Tangente' },
    },
  },
  {
    target: 'graph y = x^2 - 4',
    folder: '2d',
    badge: 'graph',
    labels: {
      vi: { target: 'graph y = x^2 - 4', desc: 'Đồ thị hàm số trên hệ trục Oxy' },
      en: { target: 'graph y = x^2 - 4', desc: 'Function graph on Oxy plane' },
      ja: { target: 'graph y = x^2 - 4', desc: 'Oxy平面上の関数グラフ' },
      zh: { target: 'graph y = x^2 - 4', desc: 'Oxy坐标系函数图像' },
      es: { target: 'graph y = x^2 - 4', desc: 'Gráfico de función en el plano Oxy' },
      fr: { target: 'graph y = x^2 - 4', desc: 'Graphe de fonction sur Oxy' },
      de: { target: 'graph y = x^2 - 4', desc: 'Funktionsgraph im Oxy-System' },
    },
  },
  {
    target: 'vector 2d',
    folder: '2d',
    badge: 'vec',
    labels: {
      vi: { target: 'vector 2d', desc: 'Hệ vector tương tác 2D' },
      en: { target: 'vector 2d', desc: 'Interactive 2D vector system' },
      ja: { target: '2d ベクトル', desc: '対話型2Dベクトル' },
      zh: { target: '二维向量', desc: '交互式2D向量系' },
      es: { target: 'vector 2d', desc: 'Sistema de vectores 2D' },
      fr: { target: 'vecteur 2d', desc: 'Système vectoriel 2D' },
      de: { target: '2D-Vektor', desc: 'Interaktives 2D-Vektorsystem' },
    },
  },
  {
    target: 'biểu đồ cột',
    folder: '2d',
    badge: 'chart',
    labels: {
      vi: { target: 'biểu đồ cột', desc: 'Biểu đồ so sánh Recharts' },
      en: { target: 'bar chart', desc: 'Comparison bar chart' },
      ja: { target: '棒グラフ', desc: '比較棒グラフ' },
      zh: { target: '柱状图', desc: '对比柱状图' },
      es: { target: 'gráfico de barras', desc: 'Gráfico de barras comparativo' },
      fr: { target: 'histogramme', desc: 'Graphique en barres' },
      de: { target: 'Balkendiagramm', desc: 'Vergleichs-Balkendiagramm' },
    },
  },
  {
    target: 'flowchart',
    folder: '2d',
    badge: 'flow',
    labels: {
      vi: { target: 'flowchart', desc: 'Sơ đồ luồng / quy trình hoạt động' },
      en: { target: 'flowchart', desc: 'Workflow / process diagram' },
      ja: { target: 'フローチャート', desc: '処理フロー図' },
      zh: { target: '流程图', desc: '工艺与逻辑流程图' },
      es: { target: 'diagrama de flujo', desc: 'Diagrama de flujo de proceso' },
      fr: { target: 'organigramme', desc: 'Diagramme de flux' },
      de: { target: 'Flussdiagramm', desc: 'Ablaufdiagramm' },
    },
  },
  {
    target: 'blueprint cutaway',
    folder: '2d',
    badge: 'cad',
    labels: {
      vi: { target: 'blueprint cutaway', desc: 'Bản vẽ kỹ thuật CAD 2D' },
      en: { target: 'blueprint cutaway', desc: '2D CAD technical cutaway drawing' },
      ja: { target: 'blueprint cutaway', desc: '2D CADテクニカル断面図' },
      zh: { target: 'blueprint cutaway', desc: '2D CAD工程剖视图' },
      es: { target: 'blueprint cutaway', desc: 'Plano técnico CAD 2D' },
      fr: { target: 'blueprint cutaway', desc: 'Plan technique CAO 2D' },
      de: { target: 'blueprint cutaway', desc: '2D-CAD-Schnittzeichnung' },
    },
  },

  // 3D
  {
    target: 'hình lập phương',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'hình lập phương', desc: 'Khối lập phương 3D xoay & cắt lớp' },
      en: { target: 'cube', desc: 'Interactive rotatable 3D cube' },
      ja: { target: '立方体', desc: '回転可能な3D立方体' },
      zh: { target: '立方体', desc: '可旋转3D立方体' },
      es: { target: 'cubo', desc: 'Cubo 3D interactivo' },
      fr: { target: 'cube', desc: 'Cube 3D interactif' },
      de: { target: 'Würfel', desc: 'Interaktiver 3D-Würfel' },
    },
  },
  {
    target: 'hình chóp tứ giác',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'hình chóp tứ giác', desc: 'Hình chóp 3D đáy vuông & chiều cao' },
      en: { target: 'square pyramid', desc: '3D square-base pyramid' },
      ja: { target: '四角錐', desc: '3D四角錐モデル' },
      zh: { target: '正四棱锥', desc: '3D四棱锥模型' },
      es: { target: 'pirámide cuadrangular', desc: 'Pirámide 3D de base cuadrada' },
      fr: { target: 'pyramide carrée', desc: 'Pyramide 3D à base carrée' },
      de: { target: 'quadratische Pyramide', desc: '3D-Pyramide' },
    },
  },
  {
    target: 'hình cầu',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'hình cầu', desc: 'Mặt cầu 3D có kinh tuyến & tâm' },
      en: { target: 'sphere', desc: '3D sphere with center & meridians' },
      ja: { target: '球体', desc: '中心・子午線付き3D球体' },
      zh: { target: '球体', desc: '带球心与经线的3D球体' },
      es: { target: 'esfera', desc: 'Esfera 3D con meridianos' },
      fr: { target: 'sphère', desc: 'Sphère 3D avec méridiens' },
      de: { target: 'Kugel', desc: '3D-Kugel mit Meridianen' },
    },
  },
  {
    target: 'hình xuyến torus',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'hình xuyến torus', desc: 'Khối xuyến torus 3D vật liệu PBR' },
      en: { target: 'torus', desc: 'PBR 3D torus ring model' },
      ja: { target: 'トーラス', desc: 'PBR材質3Dトーラス' },
      zh: { target: '圆环体 torus', desc: 'PBR材质3D圆环体' },
      es: { target: 'toroide', desc: 'Toroide 3D interactivo' },
      fr: { target: 'tore', desc: 'Tore 3D interactif' },
      de: { target: 'Torus', desc: '3D-Torus-Modell' },
    },
  },
  {
    target: 'vector 3d',
    folder: '3d',
    badge: 'vec',
    labels: {
      vi: { target: 'vector 3d', desc: 'Hệ vector không gian Oxyz' },
      en: { target: 'vector 3d', desc: '3D Oxyz vector coordinate space' },
      ja: { target: '3d ベクトル', desc: 'Oxyz 3次元ベクトル空間' },
      zh: { target: '三维向量', desc: 'Oxyz 三维向量空间' },
      es: { target: 'vector 3d', desc: 'Espacio de vectores Oxyz 3D' },
      fr: { target: 'vecteur 3d', desc: 'Espace vectoriel 3D Oxyz' },
      de: { target: '3D-Vektor', desc: '3D-Oxyz-Vektorraum' },
    },
  },
  {
    target: 'dải ngân hà',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'dải ngân hà', desc: 'Thiên hà xoắn ốc Three.js shader sao thật' },
      en: { target: 'milky way galaxy', desc: 'Three.js GLSL spiral galaxy simulation' },
      ja: { target: '天の川銀河', desc: 'Three.js GLSL 渦巻銀河' },
      zh: { target: '银河系', desc: 'Three.js GLSL 旋涡星系模拟' },
      es: { target: 'vía láctea', desc: 'Galaxia espiral 3D en Three.js' },
      fr: { target: 'voie lactée', desc: 'Galaxie spirale 3D en Three.js' },
      de: { target: 'Milchstraße', desc: 'Three.js-Spiralgalaxie' },
    },
  },
  {
    target: 'vũ trụ',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'vũ trụ', desc: 'Mạng lưới thiên hà & dịch chuyển đỏ Hubble' },
      en: { target: 'universe cosmic web', desc: '3D cosmic web & Hubble redshift expansion' },
      ja: { target: '宇宙の大規模構造', desc: '3D銀河団と赤方偏移膨張' },
      zh: { target: '宇宙大尺度网', desc: '3D星系超团与哈勃红移膨胀' },
      es: { target: 'universo 3d', desc: 'Red cósmica y expansión Hubble' },
      fr: { target: 'univers 3d', desc: 'Toile cosmique et expansion Hubble' },
      de: { target: 'Universum 3D', desc: 'Kosmisches Netz und Rotverschiebung' },
    },
  },
  {
    target: 'quốc gia việt nam',
    folder: '3d',
    badge: '3d',
    labels: {
      vi: { target: 'quốc gia việt nam', desc: 'Địa hình 3D, đô thị sáng đèn & quả địa cầu PBR' },
      en: { target: 'vietnam 3d nation', desc: '3D terrain diorama, lit cities & PBR globe' },
      ja: { target: 'ベトナム3D国モデル', desc: '3D地形・夜景都市・地球儀' },
      zh: { target: '越南3D国家模型', desc: '3D地形、城市夜景与PBR地球仪' },
      es: { target: 'vietnam 3d', desc: 'Diorama 3D de país y globo PBR' },
      fr: { target: 'vietnam 3d', desc: 'Diorama 3D de pays et globe PBR' },
      de: { target: 'Vietnam 3D', desc: '3D-Länderdiorama und PBR-Globus' },
    },
  },

  // 4D
  {
    target: 'tesseract',
    folder: '4d',
    badge: '4d',
    labels: {
      vi: { target: 'tesseract', desc: 'Siêu lập phương 4 chiều (8 ô lập phương)' },
      en: { target: 'tesseract', desc: '4D hypercube (8-cell projection)' },
      ja: { target: 'テッセラクト', desc: '4次元超立方体 (8胞体)' },
      zh: { target: '超立方体 tesseract', desc: '四维超立方体 (八胞体投影)' },
      es: { target: 'teseracto', desc: 'Hipercubo 4D (proyección 8-cell)' },
      fr: { target: 'tesseract', desc: 'Hypercube 4D (projection 8-cellules)' },
      de: { target: 'Tesserakt', desc: '4D-Hyperwürfel (8-Zeller)' },
    },
  },
  {
    target: '16-cell',
    folder: '4d',
    badge: '4d',
    labels: {
      vi: { target: '16-cell', desc: 'Thập lục diện chính quy 4D (Orthoplex)' },
      en: { target: '16-cell', desc: '4D regular orthoplex polytope' },
      ja: { target: '16胞体', desc: '正16胞体 (4次元正軸体)' },
      zh: { target: '十六胞体 16-cell', desc: '四维正轴体' },
      es: { target: '16-cell', desc: 'Ortopléx regular 4D' },
      fr: { target: '16-cellules', desc: 'Orthoplexe régulier 4D' },
      de: { target: '16-Zeller', desc: 'Reguläres 4D-Orthoplex' },
    },
  },
  {
    target: '5-cell',
    folder: '4d',
    badge: '4d',
    labels: {
      vi: { target: '5-cell', desc: 'Đơn hình 4 chiều (Pentachoron)' },
      en: { target: '5-cell', desc: '4D simplex (Pentachoron)' },
      ja: { target: '5胞体', desc: '4次元単体 (ペンタコロン)' },
      zh: { target: '五胞体 5-cell', desc: '四维单纯形' },
      es: { target: '5-cell', desc: 'Símplex 4D (Pentacoron)' },
      fr: { target: '5-cellules', desc: 'Simplexe 4D (Pentachore)' },
      de: { target: '5-Zeller', desc: '4D-Simplex (Pentachoron)' },
    },
  },
  {
    target: 'duoprism',
    folder: '4d',
    badge: '4d',
    labels: {
      vi: { target: 'duoprism', desc: 'Song lăng trụ 4D xoay đa mặt phẳng' },
      en: { target: 'duoprism', desc: '4D duoprism with double rotation' },
      ja: { target: 'デュオプリズム', desc: '二重回転4D角柱' },
      zh: { target: '双棱柱 duoprism', desc: '双平面旋转四维柱体' },
      es: { target: 'duoprisma', desc: 'Duoprisma 4D' },
      fr: { target: 'duoprisme', desc: 'Duoprisme 4D' },
      de: { target: 'Duoprisma', desc: '4D-Duoprisma' },
    },
  },

  // 5D
  {
    target: 'penteract',
    folder: '5d',
    badge: '5d',
    labels: {
      vi: { target: 'penteract', desc: 'Siêu khối 5 chiều (32 đỉnh · 80 cạnh)' },
      en: { target: 'penteract', desc: '5D hypercube (32 vertices · 80 edges)' },
      ja: { target: 'ペンテラクト', desc: '5次元超立方体 (32頂点・80辺)' },
      zh: { target: '五维超立方体 penteract', desc: '五维超立方体（32顶点·80棱）' },
      es: { target: 'penteracto', desc: 'Hipercubo 5D (32 vértices)' },
      fr: { target: 'penteract', desc: 'Hypercube 5D (32 sommets)' },
      de: { target: 'Penterakt', desc: '5D-Hyperwürfel (32 Ecken)' },
    },
  },
  {
    target: '5-orthoplex',
    folder: '5d',
    badge: '5d',
    labels: {
      vi: { target: '5-orthoplex', desc: 'Siêu bát diện 5 chiều (Triacontaditeron)' },
      en: { target: '5-orthoplex', desc: '5D cross-polytope projection' },
      ja: { target: '5次元正軸体', desc: '5-orthoplex 射影' },
      zh: { target: '五维正轴体 5-orthoplex', desc: '五维交叉多胞体' },
      es: { target: '5-ortopléx', desc: 'Politopo cruzado 5D' },
      fr: { target: '5-orthoplexe', desc: 'Polytope croisé 5D' },
      de: { target: '5-Orthoplex', desc: '5D-Kreuzpolytop' },
    },
  },
  {
    target: '5-simplex',
    folder: '5d',
    badge: '5d',
    labels: {
      vi: { target: '5-simplex', desc: 'Đơn hình 5 chiều (Hexateron)' },
      en: { target: '5-simplex', desc: '5D regular simplex (Hexateron)' },
      ja: { target: '5単体', desc: '5次元単体 (ヘキサテロン)' },
      zh: { target: '五维单形 5-simplex', desc: '六超胞体 (Hexateron)' },
      es: { target: '5-símplex', desc: 'Símplex regular 5D' },
      fr: { target: '5-simplexe', desc: 'Simplexe régulier 5D' },
      de: { target: '5-Simplex', desc: 'Reguläres 5D-Simplex' },
    },
  },
  {
    target: '5-torus',
    folder: '5d',
    badge: '5d',
    labels: {
      vi: { target: '5-torus', desc: 'Siêu mặt xuyến 5 chiều' },
      en: { target: '5-torus', desc: '5D Clifford flat hypertorus' },
      ja: { target: '5次元トーラス', desc: '5D クリフォード超トーラス' },
      zh: { target: '五维超环面 5-torus', desc: '五维克利福德超环面' },
      es: { target: '5-toroide', desc: 'Hipertoroide plano 5D' },
      fr: { target: '5-tore', desc: 'Hypertore plat 5D' },
      de: { target: '5-Torus', desc: '5D-Hypertorus' },
    },
  },
];

export const AT_DRAW_SUGGESTIONS: Array<{ target: string; description: string; badge: string }> =
  AT_DRAW_ITEMS_LOCALIZED.map((item) => ({
    target: item.target,
    description: item.labels.vi.desc,
    badge: item.badge,
  }));

export const AT_SIMULATE_SUGGESTIONS: Array<{ target: string; description: string; badge: string }> = [
  { target: 'hố đen', description: 'Hố đen Gargantua (mặc định visual)', badge: 'sim' },
  { target: 'hệ mặt trời', description: 'Quỹ đạo 10 thiên thể quanh Mặt Trời', badge: 'sim' },
  { target: 'lưới không thời gian trái đất', description: 'Trái Đất bẻ cong lưới trọng lực', badge: 'grid' },
  { target: 'trượt mặt phẳng nghiêng', description: 'Ma sát, góc dốc & rơi sau dốc', badge: 'lý10' },
  { target: 'rơi tự do', description: 'Rơi tự do & lực cản không khí', badge: 'lý10' },
  { target: 'ròng rọc', description: 'Hệ ròng rọc Atwood & lực căng', badge: 'lý10' },
  { target: 'định luật newton', description: 'Quán tính · F=ma · Phản lực', badge: 'lý10' },
  { target: 'ném xiên', description: 'Chuyển động ném xiên / ném ngang', badge: 'lý10' },
  { target: 'va chạm đàn hồi', description: 'Bảo toàn động lượng 2 vật', badge: 'lý10' },
  { target: 'khí lý tưởng', description: 'PV=nRT & chuyển động Brown', badge: 'lý10' },
  { target: 'con lắc đơn', description: 'Dao động con lắc đơn', badge: 'lý11' },
  { target: 'con lắc kép', description: 'Con lắc kép hỗn loạn', badge: 'lý11' },
  { target: 'lò xo', description: 'Con lắc lò xo & tắt dần', badge: 'lý11' },
  { target: 'sóng cơ giao thoa', description: 'Giao thoa sóng 2 nguồn', badge: 'lý11' },
  { target: 'điện trường', description: 'Điện trường & lực Lorentz', badge: 'lý11' },
  { target: 'từ trường nam châm', description: 'Đường sức từ & từ quyển Trái Đất', badge: 'từ' },
  { target: 'phanh từ faraday', description: 'Cảm ứng điện từ & dòng Foucault', badge: 'từ' },
  { target: 'khe y-âng', description: 'Giao thoa ánh sáng & photon', badge: 'lý12' },
  { target: 'phóng xạ', description: 'Chu kỳ bán rã T₁/₂', badge: 'lý12' },
  { target: 'phân hạch hạt nhân', description: 'Phản ứng dây chuyền U-235', badge: 'hn' },
  { target: 'nhiệt hạch', description: 'Buồng Plasma Tokamak D–T', badge: 'hn' },
  { target: 'đường hầm lượng tử', description: 'Hàm sóng ψ(x,t) xuyên rào', badge: 'lt' },
  { target: 'nguyên tử bohr', description: 'Quỹ đạo electron & quang phổ', badge: 'lt' },
  { target: 'giãn nở thời gian', description: 'Thuyết tương đối hẹp (v/c)', badge: 'lt' },
  { target: 'máy gia tốc hạt lhc', description: 'LHC Collider & Cyclotron', badge: 'lhc' },
  { target: 'hấp dẫn n-vật', description: 'Mô phỏng quỹ đạo hấp dẫn N-vật & lưới trọng lực', badge: 'sim' },
  { target: 'quantum', description: 'Phòng thí nghiệm 100 Định lí Vật lý (@simulate quantum <tên>)', badge: '100' },
  { target: 'mạch điện tử esp32', description: 'Thiết kế & chạy mạch điện tử EDA/SPICE (Arduino/ESP32)', badge: 'eda' },
  { target: 'redstone minecraft', description: 'Mạch logic & piston 3D', badge: '3d' },
];

export const AT_QUANTUM_THEOREMS_100: Array<{ id: number; name: string; domain: string }> = [
  { id: 1, name: 'Phương trình Schrödinger phụ thuộc thời gian', domain: 'Lượng tử' },
  { id: 2, name: 'Phương trình Schrödinger dừng', domain: 'Lượng tử' },
  { id: 3, name: 'Nguyên lý bất định Heisenberg (Vị trí – Động lượng)', domain: 'Lượng tử' },
  { id: 4, name: 'Nguyên lý bất định Năng lượng – Thời gian', domain: 'Lượng tử' },
  { id: 5, name: 'Giả thuyết sóng vật chất de Broglie', domain: 'Lượng tử' },
  { id: 6, name: 'Lượng tử hóa năng lượng Planck', domain: 'Lượng tử' },
  { id: 7, name: 'Hiệu ứng quang điện Einstein', domain: 'Lượng tử' },
  { id: 8, name: 'Quy tắc xác suất Born', domain: 'Lượng tử' },
  { id: 9, name: 'Nguyên lý loại trừ Pauli', domain: 'Lượng tử' },
  { id: 10, name: 'Định lý Ehrenfest', domain: 'Lượng tử' },
  { id: 11, name: 'Định lý Không sao chép lượng tử (No-Cloning)', domain: 'Lượng tử' },
  { id: 12, name: 'Định lý Không xóa lượng tử (No-Deleting)', domain: 'Lượng tử' },
  { id: 13, name: 'Bất đẳng thức Bell (CHSH)', domain: 'Lượng tử' },
  { id: 14, name: 'Định lý Kochen–Specker', domain: 'Lượng tử' },
  { id: 15, name: 'Định lý Gleason', domain: 'Lượng tử' },
  { id: 16, name: 'Định lý Stone–von Neumann', domain: 'Lượng tử' },
  { id: 17, name: 'Định lý Hellmann–Feynman', domain: 'Lượng tử' },
  { id: 18, name: 'Định lý Virial lượng tử', domain: 'Lượng tử' },
  { id: 19, name: 'Định lý đoạn nhiệt (Adiabatic Theorem)', domain: 'Lượng tử' },
  { id: 20, name: 'Pha hình học Berry', domain: 'Lượng tử' },
  { id: 21, name: 'Hiệu ứng Zeno lượng tử', domain: 'Lượng tử' },
  { id: 22, name: 'Hiệu ứng xuyên rào lượng tử (Tunneling)', domain: 'Lượng tử' },
  { id: 23, name: 'Định lý Wigner–Eckart', domain: 'Lượng tử' },
  { id: 24, name: 'Định lý Kramers (Suy biến đảo thời gian)', domain: 'Lượng tử' },
  { id: 25, name: 'Định lý Lieb–Robinson', domain: 'Lượng tử' },
  { id: 26, name: 'Định lý Bloch (Mạng tinh thể)', domain: 'Lượng tử' },
  { id: 27, name: 'Định lý Hohenberg–Kohn (DFT)', domain: 'Lượng tử' },
  { id: 28, name: 'Phương trình Dirac tương đối tính', domain: 'Lượng tử' },
  { id: 29, name: 'Hiệu ứng Aharonov–Bohm', domain: 'Lượng tử' },
  { id: 30, name: 'Định lý Wigner (Đối xứng lượng tử)', domain: 'Lượng tử' },
  { id: 31, name: 'Định lý Noether (Đối xứng – Bảo toàn)', domain: 'Hạt & Hạt nhân' },
  { id: 32, name: 'Định lý CPT', domain: 'Hạt & Hạt nhân' },
  { id: 33, name: 'Định lý Spin–Thống kê (Spin–Statistics)', domain: 'Hạt & Hạt nhân' },
  { id: 34, name: 'Định lý Goldstone', domain: 'Hạt & Hạt nhân' },
  { id: 35, name: 'Cơ chế Brout–Englert–Higgs', domain: 'Hạt & Hạt nhân' },
  { id: 36, name: 'Tự do tiệm cận sắc động lực học (QCD)', domain: 'Hạt & Hạt nhân' },
  { id: 37, name: 'Giam cầm màu (Color Confinement)', domain: 'Hạt & Hạt nhân' },
  { id: 38, name: 'Định lý Coleman–Mandula', domain: 'Hạt & Hạt nhân' },
  { id: 39, name: 'Định lý Haag–Łopuszański–Sohnius', domain: 'Hạt & Hạt nhân' },
  { id: 40, name: 'Định lý Optical (Ma trận tán xạ S)', domain: 'Hạt & Hạt nhân' },
  { id: 41, name: 'Định lý Weinberg–Witten', domain: 'Hạt & Hạt nhân' },
  { id: 42, name: 'Định lý Froissart (Giới hạn tiết diện)', domain: 'Hạt & Hạt nhân' },
  { id: 43, name: 'Công thức Bethe–Weizsäcker (Giọt lỏng hạt nhân)', domain: 'Hạt & Hạt nhân' },
  { id: 44, name: 'Định luật Geiger–Nuttall (Phân rã Alpha)', domain: 'Hạt & Hạt nhân' },
  { id: 45, name: 'Tiêu chuẩn Lawson nhiệt hạch', domain: 'Hạt & Hạt nhân' },
  { id: 46, name: 'Đỉnh Gamow nhiệt hạch', domain: 'Hạt & Hạt nhân' },
  { id: 47, name: 'Độ hụt khối hạt nhân', domain: 'Hạt & Hạt nhân' },
  { id: 48, name: 'Tích phân đường Feynman', domain: 'Hạt & Hạt nhân' },
  { id: 49, name: 'Định lý Wick (Khai triển trường)', domain: 'Hạt & Hạt nhân' },
  { id: 50, name: 'Định lý Ward–Takahashi', domain: 'Hạt & Hạt nhân' },
  { id: 51, name: 'Phương trình nhóm tái chuẩn hóa Callan–Symanzik', domain: 'Hạt & Hạt nhân' },
  { id: 52, name: 'Định luật phóng xạ hàm mũ', domain: 'Hạt & Hạt nhân' },
  { id: 53, name: 'Bức xạ Cherenkov', domain: 'Hạt & Hạt nhân' },
  { id: 54, name: 'Tán xạ Compton lượng tử', domain: 'Hạt & Hạt nhân' },
  { id: 55, name: 'Hệ số nhân nơtron dây chuyền k_eff', domain: 'Hạt & Hạt nhân' },
  { id: 56, name: 'Phương trình trường Einstein', domain: 'Tương đối & Hố đen' },
  { id: 57, name: 'Hệ thức năng lượng-động lượng tương đối tính', domain: 'Tương đối & Hố đen' },
  { id: 58, name: 'Giãn nở thời gian Lorentz', domain: 'Tương đối & Hố đen' },
  { id: 59, name: 'Co chiều dài Lorentz–FitzGerald', domain: 'Tương đối & Hố đen' },
  { id: 60, name: 'Định lý Không tóc hố đen (No-Hair)', domain: 'Tương đối & Hố đen' },
  { id: 61, name: 'Định lý Diện tích Hawking', domain: 'Tương đối & Hố đen' },
  { id: 62, name: 'Bức xạ Hawking & Nhiệt độ hố đen', domain: 'Tương đối & Hố đen' },
  { id: 63, name: 'Entropy hố đen Bekenstein–Hawking', domain: 'Tương đối & Hố đen' },
  { id: 64, name: 'Định lý kỳ dị Penrose–Hawking', domain: 'Tương đối & Hố đen' },
  { id: 65, name: 'Bán kính Schwarzschild', domain: 'Tương đối & Hố đen' },
  { id: 66, name: 'Cầu photon & Quỹ đạo ISCO', domain: 'Tương đối & Hố đen' },
  { id: 67, name: 'Kéo hệ quy chiếu Kerr (Frame Dragging)', domain: 'Tương đối & Hố đen' },
  { id: 68, name: 'Lệch hướng ánh sáng Einstein', domain: 'Tương đối & Hố đen' },
  { id: 69, name: 'Dịch chuyển đỏ hấp dẫn', domain: 'Tương đối & Hố đen' },
  { id: 70, name: 'Định lý Birkhoff', domain: 'Tương đối & Hố đen' },
  { id: 71, name: 'Hiệu ứng Doppler tương đối tính', domain: 'Tương đối & Hố đen' },
  { id: 72, name: 'Quỹ đạo Kepler III tổng quát', domain: 'Tương đối & Hố đen' },
  { id: 73, name: 'Thế năng hiệu dụng Paczyński–Wiita', domain: 'Tương đối & Hố đen' },
  { id: 74, name: 'Công thức tứ cực sóng hấp dẫn Einstein', domain: 'Tương đối & Hố đen' },
  { id: 75, name: 'Nguyên lý tương đương Einstein', domain: 'Tương đối & Hố đen' },
  { id: 76, name: 'Hệ 4 phương trình Maxwell', domain: 'Điện từ & Quang' },
  { id: 77, name: 'Lực Lorentz điện từ', domain: 'Điện từ & Quang' },
  { id: 78, name: 'Định luật cảm ứng Faraday & Lenz', domain: 'Điện từ & Quang' },
  { id: 79, name: 'Định lý Poynting', domain: 'Điện từ & Quang' },
  { id: 80, name: 'Phanh dòng điện xoáy Foucault (Eddy Brake)', domain: 'Điện từ & Quang' },
  { id: 81, name: 'Định lý Stokes từ thông ống dây Solenoid', domain: 'Điện từ & Quang' },
  { id: 82, name: 'Định lý Gauss điện trường', domain: 'Điện từ & Quang' },
  { id: 83, name: 'Định lý Gauss từ trường', domain: 'Điện từ & Quang' },
  { id: 84, name: 'Nguyên lý Huygens–Fresnel', domain: 'Điện từ & Quang' },
  { id: 85, name: 'Giao thoa khe kép Y-âng', domain: 'Điện từ & Quang' },
  { id: 86, name: 'Nguyên lý thời gian cực tiểu Fermat', domain: 'Điện từ & Quang' },
  { id: 87, name: 'Công thức bức xạ Larmor', domain: 'Điện từ & Quang' },
  { id: 88, name: 'Định luật Ohm & Bảo toàn điện tích liên tục', domain: 'Điện từ & Quang' },
  { id: 89, name: 'Định luật I Newton (Quán tính)', domain: 'Cơ & Nhiệt' },
  { id: 90, name: 'Định luật II Newton', domain: 'Cơ & Nhiệt' },
  { id: 91, name: 'Định luật III Newton (Tác dụng – Phản lực)', domain: 'Cơ & Nhiệt' },
  { id: 92, name: 'Định lý Công – Động năng', domain: 'Cơ & Nhiệt' },
  { id: 93, name: 'Nguyên lý tác dụng cực tiểu Hamilton (Lagrange)', domain: 'Cơ & Nhiệt' },
  { id: 94, name: 'Định lý Liouville (Không gian pha)', domain: 'Cơ & Nhiệt' },
  { id: 95, name: 'Định lý KAM (Kolmogorov–Arnold–Moser)', domain: 'Cơ & Nhiệt' },
  { id: 96, name: 'Định luật Bảo toàn Động lượng', domain: 'Cơ & Nhiệt' },
  { id: 97, name: 'Định luật I Nhiệt động lực học', domain: 'Cơ & Nhiệt' },
  { id: 98, name: 'Định luật II Nhiệt động lực học & Boltzmann', domain: 'Cơ & Nhiệt' },
  { id: 99, name: 'Định lý Phân bố đều năng lượng', domain: 'Cơ & Nhiệt' },
  { id: 100, name: 'Định lý Thăng giáng – Tiêu tán', domain: 'Cơ & Nhiệt' },
];

type AtLangKey = 'vi' | 'en' | 'ja' | 'zh' | 'es' | 'fr' | 'de';

function resolveAtLangKey(language?: string): AtLangKey {
  const s = String(language || '').trim().toLowerCase();
  if (s === 'english' || s.startsWith('en') || s.includes('tiếng anh')) return 'en';
  if (s === 'japanese' || s.startsWith('ja') || s === 'jp' || s.includes('日本語') || s.includes('tiếng nhật')) return 'ja';
  if (s === 'chinese' || s.startsWith('zh') || s.includes('中文') || s.includes('tiếng trung')) return 'zh';
  if (s === 'spanish' || s.startsWith('es') || s.includes('español') || s.includes('tiếng tây ban nha')) return 'es';
  if (s === 'french' || s.startsWith('fr') || s.includes('français') || s.includes('tiếng pháp')) return 'fr';
  if (s === 'german' || s.startsWith('de') || s.includes('deutsch') || s.includes('tiếng đức')) return 'de';
  return 'vi';
}

const AT_MODE_I18N: Record<AtCommandModeId, Record<AtLangKey, { label: string; desc: string }>> = {
  Code: {
    vi: { label: 'Lập trình', desc: 'Chế độ lập trình (mới xuất code)' },
    en: { label: 'Code', desc: 'Coding mode (enables code generation)' },
    ja: { label: 'コード', desc: 'プログラミングモード（コード出力有効）' },
    zh: { label: '编程', desc: '编程模式（启用代码输出）' },
    es: { label: 'Código', desc: 'Modo programación (genera código)' },
    fr: { label: 'Code', desc: 'Mode programmation (génère du code)' },
    de: { label: 'Code', desc: 'Programmiermodus (Code-Ausgabe aktiv)' },
  },
  AppRunner: {
    vi: { label: 'Chạy thử App', desc: 'Chạy thử app & đa tệp' },
    en: { label: 'App Runner', desc: 'Run multi-file web apps' },
    ja: { label: 'アプリ実行', desc: '複数ファイルアプリの実行' },
    zh: { label: '应用运行', desc: '运行多文件应用' },
    es: { label: 'App Runner', desc: 'Ejecutar apps multi-archivo' },
    fr: { label: 'App Runner', desc: 'Exécuter des apps multi-fichiers' },
    de: { label: 'App Runner', desc: 'Multi-Datei-Apps ausführen' },
  },
  Chat: {
    vi: { label: 'Trò chuyện', desc: 'Trò chuyện tự nhiên' },
    en: { label: 'Chat', desc: 'Natural conversation' },
    ja: { label: 'チャット', desc: '自然な会話' },
    zh: { label: '对话', desc: '自然对话' },
    es: { label: 'Chat', desc: 'Conversación natural' },
    fr: { label: 'Chat', desc: 'Conversation naturelle' },
    de: { label: 'Chat', desc: 'Natürliches Gespräch' },
  },
  Fast: {
    vi: { label: 'Nhanh', desc: 'Trả lời siêu nhanh' },
    en: { label: 'Fast', desc: 'Ultra-fast responses' },
    ja: { label: '高速', desc: '超高速レスポンス' },
    zh: { label: '快速', desc: '极速回答' },
    es: { label: 'Rápido', desc: 'Respuestas ultrarrápidas' },
    fr: { label: 'Rapide', desc: 'Réponses ultra-rapides' },
    de: { label: 'Schnell', desc: 'Ultraschnelle Antworten' },
  },
  Deep: {
    vi: { label: 'Phân tích sâu', desc: 'Phân tích chuyên sâu' },
    en: { label: 'Deep', desc: 'Deep step-by-step analysis' },
    ja: { label: '深層分析', desc: '深い段階的分析' },
    zh: { label: '深度分析', desc: '深度逐步分析' },
    es: { label: 'Profundo', desc: 'Análisis profundo paso a paso' },
    fr: { label: 'Approfondi', desc: 'Analyse détaillée étape par étape' },
    de: { label: 'Tief', desc: 'Tiefgehende Analyse' },
  },
  Research: {
    vi: { label: 'Nghiên cứu', desc: 'Nghiên cứu đa nguồn' },
    en: { label: 'Research', desc: 'Multi-source research' },
    ja: { label: 'リサーチ', desc: '複数ソースの調査' },
    zh: { label: '研究', desc: '多源深度研究' },
    es: { label: 'Investigación', desc: 'Investigación multifuente' },
    fr: { label: 'Recherche', desc: 'Recherche multi-sources' },
    de: { label: 'Recherche', desc: 'Quellenübergreifende Recherche' },
  },
  Creative: {
    vi: { label: 'Sáng tạo', desc: 'Sáng tạo nội dung' },
    en: { label: 'Creative', desc: 'Creative writing & ideas' },
    ja: { label: 'クリエイティブ', desc: '創造的な文章とアイデア' },
    zh: { label: '创意', desc: '创意写作与灵感' },
    es: { label: 'Creativo', desc: 'Escritura e ideas creativas' },
    fr: { label: 'Créatif', desc: 'Écriture et idées créatives' },
    de: { label: 'Kreativ', desc: 'Kreatives Schreiben & Ideen' },
  },
  Math: {
    vi: { label: 'Toán học', desc: 'Toán học & KaTeX' },
    en: { label: 'Math', desc: 'Mathematics & KaTeX proofs' },
    ja: { label: '数学', desc: '数学とKaTeX証明' },
    zh: { label: '数学', desc: '数学推导与 KaTeX' },
    es: { label: 'Matemáticas', desc: 'Matemáticas y KaTeX' },
    fr: { label: 'Maths', desc: 'Mathématiques & KaTeX' },
    de: { label: 'Mathe', desc: 'Mathematik & KaTeX' },
  },
  Trading: {
    vi: { label: 'Giao dịch', desc: 'Phân tích Trading định lượng 100 thuật toán' },
    en: { label: 'Trading', desc: '100-algo quant trading & TP/SL' },
    ja: { label: 'トレード', desc: '100アルゴリズム定量分析・TP/SL' },
    zh: { label: '交易', desc: '100算法量化交易与止盈止损' },
    es: { label: 'Trading', desc: 'Trading cuantitativo (100 algoritmos)' },
    fr: { label: 'Trading', desc: 'Trading quantitatif (100 algorithmes)' },
    de: { label: 'Trading', desc: 'Quant-Trading (100 Algorithmen)' },
  },
  Medical: {
    vi: { label: 'Y tế', desc: 'Y tế lâm sàng' },
    en: { label: 'Medical', desc: 'Clinical medical workspace' },
    ja: { label: '医療', desc: '臨床医療モード' },
    zh: { label: '医疗', desc: '临床医疗模式' },
    es: { label: 'Médico', desc: 'Espacio médico clínico' },
    fr: { label: 'Médical', desc: 'Espace médical clinique' },
    de: { label: 'Medizin', desc: 'Klinischer Medizin-Modus' },
  },
};

export function getLocalizedAtModeLabel(mode: AtCommandModeId, language?: string): string {
  const key = resolveAtLangKey(language);
  return AT_MODE_I18N[mode]?.[key]?.label || AT_MODE_I18N[mode]?.en.label || mode;
}

const AT_CMD_DESC_I18N: Record<string, Record<AtLangKey, string>> = {
  draw: {
    vi: 'Vẽ hành tinh, hố đen, graph, vector, 1D/2D/3D/4D/5D',
    en: 'Draw planets, black holes, graphs, vectors, 1D–5D',
    ja: '惑星・ブラックホール・グラフ・ベクトル・1D〜5Dを描画',
    zh: '绘制行星、黑洞、函数图、向量、1D–5D',
    es: 'Dibuja planetas, agujeros negros, gráficos, vectores, 1D–5D',
    fr: 'Dessine planètes, trous noirs, graphes, vecteurs, 1D–5D',
    de: 'Zeichne Planeten, Schwarze Löcher, Graphen, Vektoren, 1D–5D',
  },
  simulate: {
    vi: 'Mở mọi mô phỏng có sẵn & @simulate quantum (100 định lí)',
    en: 'Open all simulations & @simulate quantum (100 theorems)',
    ja: '全シミュレーション＆ @simulate quantum（100定理）',
    zh: '打开全部模拟与 @simulate quantum（100个定理）',
    es: 'Abre todas las simulaciones y @simulate quantum (100 teoremas)',
    fr: 'Ouvre toutes les simulations & @simulate quantum (100 théorèmes)',
    de: 'Alle Simulationen & @simulate quantum (100 Sätze)',
  },
  music: {
    vi: 'Phát nhạc, link YouTube hoặc điều khiển',
    en: 'Play songs, YouTube links, or control playback',
    ja: '音楽再生・YouTubeリンク・再生操作',
    zh: '播放音乐、YouTube链接或控制播放',
    es: 'Reproduce música, enlaces de YouTube o controla',
    fr: 'Lire musique, liens YouTube ou contrôler la lecture',
    de: 'Musik, YouTube-Links abspielen oder steuern',
  },
  theme: {
    vi: 'Đổi giao diện Dark/Light/Matrix/Galaxy...',
    en: 'Switch UI theme (Dark/Light/Matrix/Galaxy...)',
    ja: 'テーマ切替（Dark/Light/Matrix/Galaxy...）',
    zh: '切换主题（Dark/Light/Matrix/Galaxy...）',
    es: 'Cambiar tema (Dark/Light/Matrix/Galaxy...)',
    fr: 'Changer de thème (Dark/Light/Matrix/Galaxy...)',
    de: 'Design wechseln (Dark/Light/Matrix/Galaxy...)',
  },
  mode: {
    vi: 'Chuyển chế độ AI',
    en: 'Switch AI mode',
    ja: 'AIモードを切り替え',
    zh: '切换 AI 模式',
    es: 'Cambiar modo de IA',
    fr: 'Changer de mode IA',
    de: 'KI-Modus wechseln',
  },
  search: {
    vi: 'Bật tìm web và tìm kiếm ngay',
    en: 'Enable web search and search immediately',
    ja: 'Web検索を有効にして即座に検索',
    zh: '开启联网搜索并立即搜索',
    es: 'Activar búsqueda web y buscar ahora',
    fr: 'Activer la recherche web et chercher',
    de: 'Websuche aktivieren und sofort suchen',
  },
  voice: {
    vi: 'Bật/tắt đọc tiếng (EN: 3 giọng · JP: 2 giọng)',
    en: 'Toggle read-aloud (EN: 3 voices · JP: 2 voices)',
    ja: '読み上げ切替（EN: 3声・JP: 2声）',
    zh: '开关朗读（EN: 3种声音 · JP: 2种声音）',
    es: 'Activar lectura (EN: 3 voces · JP: 2 voces)',
    fr: 'Activer lecture (EN: 3 voix · JP: 2 voix)',
    de: 'Vorlesen umschalten (EN: 3 · JP: 2 Stimmen)',
  },
  new: {
    vi: 'Tạo đoạn chat mới',
    en: 'Create a new chat',
    ja: '新しいチャットを作成',
    zh: '新建对话',
    es: 'Crear nuevo chat',
    fr: 'Nouvelle discussion',
    de: 'Neuen Chat erstellen',
  },
  clear: {
    vi: 'Xóa sạch đoạn chat hiện tại',
    en: 'Clear current chat messages',
    ja: '現在のチャットを消去',
    zh: '清空当前对话',
    es: 'Limpiar el chat actual',
    fr: 'Effacer la discussion actuelle',
    de: 'Aktuellen Chat leeren',
  },
  help: {
    vi: 'Xem danh sách toàn bộ lệnh @',
    en: 'Show all @ commands',
    ja: 'すべての @ コマンドを表示',
    zh: '查看全部 @ 命令',
    es: 'Ver todos los comandos @',
    fr: 'Afficher toutes les commandes @',
    de: 'Alle @-Befehle anzeigen',
  },
};

export const AT_VOICE_SUGGESTIONS: Array<{ target: string; description: string }> = [
  { target: 'on', description: 'Bật đọc to câu trả lời' },
  { target: 'off', description: 'Tắt đọc to câu trả lời' },
  { target: 'lookout3d', description: 'Giọng LookOut3D' },
  { target: 'mitsuri', description: 'Giọng Mitsuri' },
  { target: 'grox', description: 'Giọng Grox' },
  { target: 'gojo_satoru', description: 'Giọng Gojo Satoru' },
];

const AT_TOP_COMMANDS: Array<{
  name: string;
  aliases: string[];
  syntax: string;
  insertText: string;
  description: string;
  badge: string;
  immediate?: boolean;
}> = [
  { name: 'draw', aliases: ['draw', 've'], syntax: '@draw <tên>', insertText: '@draw ', description: 'Vẽ hành tinh, hố đen, graph, vector, 1D/2D/3D/4D/5D', badge: 'cmd' },
  { name: 'simulate', aliases: ['simulate', 'sim', 'mophong'], syntax: '@simulate <tên>', insertText: '@simulate ', description: 'Mở mọi mô phỏng có sẵn & @simulate quantum', badge: 'cmd' },
  { name: 'music', aliases: ['music', 'nhac', 'play'], syntax: '@music <bài / link>', insertText: '@music ', description: 'Phát nhạc, link YouTube hoặc điều khiển', badge: 'cmd' },
  { name: 'theme', aliases: ['theme', 'giaodien'], syntax: '@theme <tên>', insertText: '@theme ', description: 'Đổi giao diện Dark/Light/Matrix/Galaxy...', badge: 'cmd' },
  { name: 'mode', aliases: ['mode', 'chedo'], syntax: '@mode <tên mode>', insertText: '@mode ', description: 'Chuyển chế độ AI', badge: 'cmd' },
  { name: 'search', aliases: ['search', 'tim', 'web'], syntax: '@search <từ khóa>', insertText: '@search ', description: 'Bật tìm web và tìm kiếm ngay', badge: 'cmd' },
  { name: 'voice', aliases: ['voice', 'doc', 'giong'], syntax: '@voice <on|off|tên>', insertText: '@voice ', description: 'Bật/tắt đọc tiếng hoặc đổi giọng', badge: 'cmd' },
  { name: 'new', aliases: ['new', 'moi'], syntax: '@new', insertText: '@new', description: 'Tạo đoạn chat mới', badge: 'cmd', immediate: true },
  { name: 'clear', aliases: ['clear', 'xoa'], syntax: '@clear', insertText: '@clear', description: 'Xóa sạch đoạn chat hiện tại', badge: 'cmd', immediate: true },
  { name: 'help', aliases: ['help', 'lenh', 'commands'], syntax: '@help', insertText: '@help', description: 'Xem danh sách toàn bộ lệnh @', badge: 'cmd', immediate: true },
];

const AT_TOP_SYNTAX_I18N: Record<string, Record<AtLangKey, string>> = {
  draw: {
    vi: '@draw <uni | 2d | 3d | 4d | 5d>',
    en: '@draw <uni | 2d | 3d | 4d | 5d>',
    ja: '@draw <uni | 2d | 3d | 4d | 5d>',
    zh: '@draw <uni | 2d | 3d | 4d | 5d>',
    es: '@draw <uni | 2d | 3d | 4d | 5d>',
    fr: '@draw <uni | 2d | 3d | 4d | 5d>',
    de: '@draw <uni | 2d | 3d | 4d | 5d>',
  },
  simulate: {
    vi: '@simulate <tên mô phỏng>',
    en: '@simulate <simulation name>',
    ja: '@simulate <シミュレーション名>',
    zh: '@simulate <模拟名称>',
    es: '@simulate <simulación>',
    fr: '@simulate <simulation>',
    de: '@simulate <Simulation>',
  },
  music: {
    vi: '@music <bài / link>',
    en: '@music <song / link>',
    ja: '@music <曲名 / URL>',
    zh: '@music <歌曲 / 链接>',
    es: '@music <canción / enlace>',
    fr: '@music <titre / lien>',
    de: '@music <Titel / Link>',
  },
  theme: {
    vi: '@theme <tên giao diện>',
    en: '@theme <theme name>',
    ja: '@theme <テーマ名>',
    zh: '@theme <主题名称>',
    es: '@theme <tema>',
    fr: '@theme <thème>',
    de: '@theme <Design>',
  },
  mode: {
    vi: '@mode <tên chế độ>',
    en: '@mode <mode name>',
    ja: '@mode <モード名>',
    zh: '@mode <模式名称>',
    es: '@mode <modo>',
    fr: '@mode <mode>',
    de: '@mode <Modus>',
  },
  search: {
    vi: '@search <từ khóa>',
    en: '@search <query>',
    ja: '@search <検索ワード>',
    zh: '@search <关键词>',
    es: '@search <consulta>',
    fr: '@search <requête>',
    de: '@search <Suchbegriff>',
  },
  voice: {
    vi: '@voice <on|off|tên giọng>',
    en: '@voice <on|off|voice>',
    ja: '@voice <on|off|音声名>',
    zh: '@voice <on|off|音色>',
    es: '@voice <on|off|voz>',
    fr: '@voice <on|off|voix>',
    de: '@voice <on|off|Stimme>',
  },
};

const AT_THEME_DESC_I18N: Record<AtCommandThemeId, Record<AtLangKey, string>> = {
  Dark: { vi: 'Giao diện tối mặc định', en: 'Default dark theme', ja: 'デフォルトダーク', zh: '默认深色主题', es: 'Tema oscuro', fr: 'Thème sombre', de: 'Dunkles Design' },
  Light: { vi: 'Giao diện sáng gọn gàng', en: 'Clean light theme', ja: 'クリーンライト', zh: '简洁浅色主题', es: 'Tema claro', fr: 'Thème clair', de: 'Helles Design' },
  Matrix: { vi: 'Xanh lá terminal', en: 'Green terminal style', ja: '緑ターミナル風', zh: '绿色终端风格', es: 'Terminal verde', fr: 'Terminal vert', de: 'Grünes Terminal' },
  Cyberpunk: { vi: 'Neon tím hồng tương lai', en: 'Futuristic neon magenta', ja: 'ネオン・サイバー', zh: '霓虹赛博朋克', es: 'Neón futurista', fr: 'Néon futuriste', de: 'Neon-Cyberpunk' },
  Galaxy: { vi: 'Không gian vũ trụ', en: 'Deep cosmic space', ja: '宇宙スペース', zh: '深空宇宙主题', es: 'Espacio cósmico', fr: 'Espace cosmique', de: 'Kosmos-Design' },
  Pixel: { vi: 'Retro khối vuông 8-bit', en: 'Retro 8-bit pixel style', ja: 'レトロ8ビット風', zh: '复古 8 位像素风', es: 'Retro 8-bit', fr: 'Rétro 8-bit', de: 'Retro-8-Bit' },
  '???': { vi: 'Vô Lượng Không Xứ (JJK)', en: 'Unlimited Void (JJK)', ja: '無量空処 (JJK)', zh: '无量空处 (JJK)', es: 'Vacío Ilimitado (JJK)', fr: 'Sphère de l’Espace Infini', de: 'Grenzenlose Leere (JJK)' },
};

const AT_SIMULATE_DESC_I18N: Record<string, Record<AtLangKey, string>> = {
  'hố đen': { vi: 'Hố đen Gargantua (mặc định visual)', en: 'Gargantua black hole visual simulation', ja: 'ガルガンチュア視覚シミュレーション', zh: '卡冈图雅黑洞视觉模拟', es: 'Simulación agujero negro', fr: 'Simulation trou noir', de: 'Schwarzes Loch Simulation' },
  'hệ mặt trời': { vi: 'Quỹ đạo 10 thiên thể quanh Mặt Trời', en: '10 celestial orbits around the Sun', ja: '太陽周回10天体軌道', zh: '太阳系10天体轨道模拟', es: 'Órbitas de 10 cuerpos celestes', fr: 'Orbites de 10 astres', de: '10 Himmelskörper-Orbits' },
  quantum: { vi: 'Phòng thí nghiệm 100 Định lí Vật lý', en: '100 Physics Theorems Lab', ja: '100物理定理ラボ', zh: '100个物理定理实验室', es: 'Laboratorio de 100 teoremas físicos', fr: 'Labo 100 théorèmes de physique', de: '100 Physik-Sätze Labor' },
  'mạch điện tử esp32': { vi: 'Thiết kế & chạy mạch EDA/SPICE', en: 'EDA/SPICE electronic circuit lab', ja: 'EDA/SPICE電子回路シミュレータ', zh: 'EDA/SPICE 电子电路仿真', es: 'Simulador circuitos EDA/SPICE', fr: 'Labo circuits EDA/SPICE', de: 'EDA/SPICE Schaltungssimulator' },
  'redstone minecraft': { vi: 'Mạch logic & piston 3D', en: '3D Minecraft Redstone & pistons', ja: '3D レッドストーン＆ピストン回路', zh: '3D 我的世界红石电路', es: 'Circuitos Redstone 3D', fr: 'Circuits Redstone 3D', de: '3D Redstone-Schaltkreise' },
};

export function resolveAtMode(raw: string): (typeof AT_MODE_ENTRIES)[number] | null {
  const f = normalizeVietnameseFold(raw).replace(/\s+/g, '');
  if (!f) return null;
  return AT_MODE_ENTRIES.find((m) => m.aliases.includes(f) || normalizeVietnameseFold(m.mode).replace(/\s+/g, '') === f) ?? null;
}

export function resolveAtTheme(raw: string): (typeof AT_THEME_ENTRIES)[number] | null {
  const f = normalizeVietnameseFold(raw).replace(/\s+/g, '');
  if (!f) return null;
  return AT_THEME_ENTRIES.find((t) => t.aliases.includes(f) || normalizeVietnameseFold(t.theme).replace(/\s+/g, '') === f) ?? null;
}

export function buildDrawPrompt(target: string): string {
  const t = target.trim();
  const f = normalizeVietnameseFold(t);
  if (!t) return 'vẽ hệ mặt trời';
  const stripped = t.replace(/^(?:uni(?:verse)?|v[uũ]\s*tr[uụ]|2d|3d|4d|5d)\s+/i, '').trim() || t;
  const fStripped = normalizeVietnameseFold(stripped);

  if (/^(?:1d|1\s*chieu)\b|truc\s*so/.test(f)) {
    return `Vẽ biểu đồ trục số 1D trực quan bằng khối \`\`\`recharts {"type":"coordinate_2d",...}\`\`\` (trục Ox nằm ngang với y=0, chỉ vẽ các điểm/vector 1 chiều trên trục x) cho: ${stripped}. Không từ chối vẽ và không viết ASCII art.`;
  }
  if (/^(?:4d|tesseract|16[\s-]*cell|5[\s-]*cell|duoprism|clifford)/.test(f)) {
    return `Vẽ mô hình 4D tương tác bằng khối \`\`\`model3d\`\`\` (category: "shape_4d"): ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/^(?:5d|penteract|5[\s-]*orthoplex|5[\s-]*simplex|demipenteract|5[\s-]*torus)/.test(f)) {
    return `Vẽ mô hình 5D tương tác bằng khối \`\`\`model3d\`\`\` (category: "shape_5d"): ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/dai\s*ngan\s*ha|giai\s*ngan\s*ha|ngan\s*ha|thien\s*ha|milky\s*way|andromeda|nebula|tinh\s*van/.test(f)) {
    return `Vẽ mô hình 3D dải ngân hà bằng khối \`\`\`model3d\`\`\` (category: "galaxy_3d"): ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/^(?:vu\s*tru|universe|cosmos|cosmic\s*web)$|cosmic\s*web|mang\s*luoi\s*thien\s*ha|mo\s*phong\s*vu\s*tru/.test(fStripped) || /cosmic\s*web|mang\s*luoi\s*thien\s*ha|mo\s*phong\s*vu\s*tru/.test(f)) {
    return `Vẽ mô hình 3D vũ trụ (mạng lưới thiên hà giãn nở) bằng khối \`\`\`model3d\`\`\` (category: "universe_3d"): ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/quoc\s*gia|dat\s*nuoc|ban\s*do\s*3d|qua\s*dia\s*cau|\bglobe\b|viet\s*nam|nhat\s*ban|hoa\s*ky|\bmy\b|\busa\b|\bjapan\b|\bfrance\b|han\s*quoc|trung\s*quoc/.test(f)) {
    return `Vẽ mô phỏng 3D quốc gia bằng khối \`\`\`model3d\`\`\` (category: "nation_3d"): ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/^(?:3d|lap\s*phuong|cau|tru|non|chop|torus)/.test(f)) {
    if (/(?:vector[\s_-]*3d|3d[\s_-]*vector|oxyz)/.test(fStripped)) {
      return `Vẽ hệ vector không gian Oxyz bằng khối \`\`\`recharts\`\`\`: ${stripped}.`;
    }
    return `Vẽ mô hình 3D tương tác bằng khối \`\`\`model3d\`\`\` cho "${stripped}". Không từ chối và không vẽ ASCII art.`;
  }
  if (/^(?:2d|tam\s*giac|duong\s*tron|hinh\s*tron|hinh\s*vuong|blueprint|cutaway|cad)/.test(f)) {
    if (/^(?:graph|do\s*thi|ham\s*so|parabol|oxy|vector|bieu\s*do|bar\s*chart|chart|flowchart|organigramme|so\s*do|luu\s*do)/.test(fStripped)) {
      return `Vẽ biểu đồ / đồ thị tương tác bằng khối \`\`\`recharts\`\`\`: ${stripped}.`;
    }
    return `Vẽ hình 2D tương tác bằng khối \`\`\`shape2d\`\`\` / \`\`\`blueprint\`\`\`: ${stripped}. Không từ chối và không vẽ ASCII art.`;
  }
  if (/^(?:uni(?:verse)?|v[uũ]\s*tr[uụ])\s+/.test(f)) {
    return `vẽ ${stripped}`;
  }
  if (/^(?:graph|do\s*thi|ham\s*so|parabol|oxyz?|surface|vector|bieu\s*do|chart|flowchart|so\s*do|luu\s*do)/.test(f)) {
    return `Vẽ biểu đồ / đồ thị tương tác bằng khối \`\`\`recharts\`\`\`: ${t}.`;
  }
  return `vẽ ${t}`;
}

export function getLocalizedAtReply(
  kind: 'mode' | 'mode_code_extra' | 'theme' | 'voice_on' | 'voice_off' | 'voice_unsupported' | 'voice_set' | 'voice_usage',
  language: string | undefined,
  vars: Record<string, string> = {}
): string {
  const k = resolveAtLangKey(language);
  const label = vars.label || '';
  const langName = vars.langName || String(language || '');
  const allowed = vars.allowed || '';
  const voice = vars.voice || '';
  switch (kind) {
    case 'mode':
      return {
        vi: `Đã chuyển sang chế độ **${label}**.`,
        en: `Switched to **${label}** mode.`,
        ja: `**${label}** モードに切り替えました。`,
        zh: `已切换至 **${label}** 模式。`,
        es: `Cambiado al modo **${label}**.`,
        fr: `Mode **${label}** activé.`,
        de: `Zum Modus **${label}** gewechselt.`,
      }[k];
    case 'mode_code_extra':
      return {
        vi: ' Đã bật chế độ lập trình — bạn có thể yêu cầu viết/sửa code.',
        en: ' Coding mode enabled — you can now ask to write or edit code.',
        ja: ' コーディングモードが有効になりました。コード作成・修正を依頼できます。',
        zh: ' 已开启编程模式——现在可以直接要求编写或修改代码。',
        es: ' Modo programación activado — ya puedes pedir código.',
        fr: ' Mode programmation activé — vous pouvez demander du code.',
        de: ' Programmiermodus aktiviert — Sie können nun Code anfordern.',
      }[k];
    case 'theme':
      return {
        vi: `Đã đổi giao diện sang **${label}**.`,
        en: `Theme changed to **${label}**.`,
        ja: `テーマを **${label}** に変更しました。`,
        zh: `界面主题已切换为 **${label}**。`,
        es: `Tema cambiado a **${label}**.`,
        fr: `Thème changé en **${label}**.`,
        de: `Design zu **${label}** geändert.`,
      }[k];
    case 'voice_off':
      return {
        vi: 'Đã tắt đọc to câu trả lời.',
        en: 'Read-aloud turned off.',
        ja: '読み上げをオフにしました。',
        zh: '已关闭语音朗读。',
        es: 'Lectura en voz alta desactivada.',
        fr: 'Lecture audio désactivée.',
        de: 'Vorlesen deaktiviert.',
      }[k];
    case 'voice_on':
      return {
        vi: `Đã bật đọc to (**${langName}**: ${allowed}).`,
        en: `Read-aloud enabled (**${langName}**: ${allowed}).`,
        ja: `読み上げをオンにしました（**${langName}**: ${allowed}）。`,
        zh: `已开启语音朗读（**${langName}**: ${allowed}）。`,
        es: `Lectura activada (**${langName}**: ${allowed}).`,
        fr: `Lecture activée (**${langName}** : ${allowed}).`,
        de: `Vorlesen aktiviert (**${langName}**: ${allowed}).`,
      }[k];
    case 'voice_set':
      return {
        vi: `Đã chuyển giọng đọc (**${langName}**) sang **${voice}** và bật đọc to.`,
        en: `Narrator voice (**${langName}**) switched to **${voice}** with read-aloud on.`,
        ja: `音声（**${langName}**）を **${voice}** に切り替えて読み上げを有効にしました。`,
        zh: `已将朗读语音（**${langName}**）切换为 **${voice}** 并开启朗读。`,
        es: `Voz (**${langName}**) cambiada a **${voice}** con lectura activada.`,
        fr: `Voix (**${langName}**) passée à **${voice}** avec lecture activée.`,
        de: `Stimme (**${langName}**) auf **${voice}** gestellt und Vorlesen aktiviert.`,
      }[k];
    case 'voice_unsupported':
      return {
        vi: `Giọng nhân vật chỉ dùng đúng ngôn ngữ gốc: **English** (\`lookout3d\`, \`mitsuri\`, \`grox\`) và **Japanese** (\`gojo_satoru\`). Tiếng Việt chỉ hỗ trợ \`@voice on\` / \`@voice off\`.`,
        en: `Narrator characters match their own language: **English** (\`lookout3d\`, \`mitsuri\`, \`grox\`) and **Japanese** (\`gojo_satoru\`).`,
        ja: `ナレーターキャラは対応言語専用です: **English** (\`lookout3d\`, \`mitsuri\`, \`grox\`) / **Japanese** (\`gojo_satoru\`)。`,
        zh: `角色语音仅支持对应语言：**English**（\`lookout3d\`, \`mitsuri\`, \`grox\`）和 **Japanese**（\`gojo_satoru\`）。`,
        es: `Las voces de personajes coinciden con su idioma: English (\`lookout3d\`, \`mitsuri\`, \`grox\`) y Japanese (\`gojo_satoru\`).`,
        fr: `Les voix de personnages correspondent à leur langue : English (\`lookout3d\`, \`mitsuri\`, \`grox\`) et Japanese (\`gojo_satoru\`).`,
        de: `Sprecher-Charaktere nutzen ihre eigene Sprache: English (\`lookout3d\`, \`mitsuri\`, \`grox\`) und Japanese (\`gojo_satoru\`).`,
      }[k];
    case 'voice_usage':
      return {
        vi: `Ngôn ngữ **${langName}** chỉ hỗ trợ \`@voice on\`, \`@voice off\`, hoặc: ${allowed}.`,
        en: `**${langName}** supports \`@voice on\`, \`@voice off\`, or: ${allowed}.`,
        ja: `**${langName}** では \`@voice on\`, \`@voice off\` または ${allowed} が使えます。`,
        zh: `**${langName}** 仅支持 \`@voice on\`、\`@voice off\` 或：${allowed}。`,
        es: `**${langName}** admite \`@voice on\`, \`@voice off\` o: ${allowed}.`,
        fr: `**${langName}** prend en charge \`@voice on\`, \`@voice off\` ou : ${allowed}.`,
        de: `**${langName}** unterstützt \`@voice on\`, \`@voice off\` oder: ${allowed}.`,
      }[k];
  }
}

export function getAtCommandSuggestions(textBeforeCursor: string, language?: string): AtSuggestionState {
  const empty: AtSuggestionState = { active: false, query: '', replaceStart: -1, header: '', items: [] };
  const raw = String(textBeforeCursor || '');
  if (!raw.includes('@')) return empty;

  // Match an @command token at start of line or after whitespace (avoid emails like a@b.com)
  const m = raw.match(/(?:^|\s)(@([^\n]*))$/);
  if (!m) return empty;
  const fullToken = m[1];
  const replaceStart = raw.length - fullToken.length;
  const afterAt = m[2];
  const spaceIdx = afterAt.indexOf(' ');

  // Level 1: Typing @command
  const langKey = resolveAtLangKey(language);
  if (spaceIdx === -1) {
    const q = normalizeVietnameseFold(afterAt);
    const items: AtSuggestionItem[] = [];

    for (const cmd of AT_TOP_COMMANDS) {
      if (!q || cmd.name.startsWith(q) || cmd.aliases.some((a) => a.startsWith(q))) {
        items.push({
          key: `cmd-${cmd.name}`,
          insertText: cmd.insertText,
          syntax: AT_TOP_SYNTAX_I18N[cmd.name]?.[langKey] || cmd.syntax,
          description: AT_CMD_DESC_I18N[cmd.name]?.[langKey] || cmd.description,
          badge: '',
          immediate: Boolean(cmd.immediate),
          kind: 'command',
        });
      }
    }

    if (items.length === 0) return empty;
    const rootHeaders: Record<AtLangKey, string> = {
      vi: 'Lệnh @ (↑↓ chọn · Tab điền · Enter chạy)',
      en: '@ Commands (↑↓ select · Tab fill · Enter run)',
      ja: '@ コマンド (↑↓ 選択 · Tab 補完 · Enter 実行)',
      zh: '@ 命令 (↑↓ 选择 · Tab 补全 · Enter 执行)',
      es: 'Comandos @ (↑↓ elegir · Tab llenar · Enter ejecutar)',
      fr: 'Commandes @ (↑↓ choisir · Tab remplir · Enter lancer)',
      de: '@-Befehle (↑↓ wählen · Tab füllen · Enter starten)',
    };
    return {
      active: true,
      query: afterAt,
      replaceStart,
      header: rootHeaders[langKey],
      items,
    };
  }

  // Level 2: Typing argument after "@command "
  const cmdName = normalizeVietnameseFold(afterAt.slice(0, spaceIdx));
  const argRaw = afterAt.slice(spaceIdx + 1);
  const argFold = normalizeVietnameseFold(argRaw);

  if (cmdName === 'mode' || cmdName === 'chedo') {
    const hiddenModes = new Set<AtCommandModeId>(['AppRunner', 'Fast', 'Deep', 'Creative', 'Research', 'Medical']);
    const items = AT_MODE_ENTRIES.filter((x) => {
      if (hiddenModes.has(x.mode)) return false;
      const loc = AT_MODE_I18N[x.mode]?.[langKey];
      const labelFold = normalizeVietnameseFold(loc?.label || x.label);
      const descFold = normalizeVietnameseFold(loc?.desc || x.description);
      return !argFold || x.alias.includes(argFold) || labelFold.includes(argFold) || descFold.includes(argFold);
    }).map((x) => {
      const loc = AT_MODE_I18N[x.mode]?.[langKey];
      const modeName = loc?.label || x.label;
      return {
        key: `arg-mode-${x.alias}`,
        insertText: `@mode ${x.alias}`,
        syntax: `${x.alias} · ${modeName}`,
        description: loc?.desc || x.description,
        badge: '',
        immediate: true,
        kind: 'arg' as const,
      };
    });
    const modeHeader: Record<AtLangKey, string> = {
      vi: '@mode <tên chế độ>',
      en: '@mode <mode name>',
      ja: '@mode <モード名>',
      zh: '@mode <模式名称>',
      es: '@mode <nombre del modo>',
      fr: '@mode <nom du mode>',
      de: '@mode <Modusname>',
    };
    return items.length > 0
      ? { active: true, query: argRaw, replaceStart, header: modeHeader[langKey], items }
      : empty;
  }

  if (cmdName === 'theme' || cmdName === 'giaodien') {
    const items = AT_THEME_ENTRIES.filter((x) => {
      const locDesc = AT_THEME_DESC_I18N[x.theme]?.[langKey] || x.description;
      return !argFold || x.alias.includes(argFold) || normalizeVietnameseFold(locDesc).includes(argFold);
    }).map((x) => ({
      key: `arg-theme-${x.alias}`,
      insertText: `@theme ${x.alias}`,
      syntax: x.alias,
      description: AT_THEME_DESC_I18N[x.theme]?.[langKey] || x.description,
      badge: '',
      immediate: true,
      kind: 'arg' as const,
    }));
    const themeHeader: Record<AtLangKey, string> = {
      vi: '@theme <tên giao diện>',
      en: '@theme <theme name>',
      ja: '@theme <テーマ名>',
      zh: '@theme <主题名称>',
      es: '@theme <tema>',
      fr: '@theme <thème>',
      de: '@theme <Design>',
    };
    return items.length > 0
      ? { active: true, query: argRaw, replaceStart, header: themeHeader[langKey], items }
      : empty;
  }

  if (cmdName === 'draw' || cmdName === 've') {
    const argFoldKeepSpace = argRaw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');

    const subDrawMatch = argFoldKeepSpace.match(/^\s*(uni(?:verse)?|vu[\s_-]*tru|2d|3d|4d|5d)\s+(.*)$/);
    if (subDrawMatch) {
      const rawCat = subDrawMatch[1].replace(/\s+/g, '');
      const folder: 'uni' | '2d' | '3d' | '4d' | '5d' =
        rawCat === '2d'
          ? '2d'
          : rawCat === '3d'
            ? '3d'
            : rawCat === '4d'
              ? '4d'
              : rawCat === '5d'
                ? '5d'
                : 'uni';
      const rawSubQuery = argRaw.replace(/^\s*(?:uni(?:verse)?|v[uũ][\s_-]*tr[uụ]|2d|3d|4d|5d)\s+/i, '').trim();
      const subQ = normalizeVietnameseFold(rawSubQuery);

      const folderItems: AtSuggestionItem[] = AT_DRAW_ITEMS_LOCALIZED.filter((item) => {
        if (item.folder !== folder) return false;
        if (!subQ) return true;
        const loc = item.labels[langKey] || item.labels.en;
        return (
          normalizeVietnameseFold(loc.target).includes(subQ) ||
          normalizeVietnameseFold(item.target).includes(subQ) ||
          normalizeVietnameseFold(loc.desc).includes(subQ)
        );
      }).map((item) => {
        const loc = item.labels[langKey] || item.labels.en;
        return {
          key: `arg-draw-${folder}-${item.target}`,
          insertText: `@draw ${folder} ${loc.target}`,
          syntax: loc.target,
          description: loc.desc,
          badge: folder,
          immediate: true,
          kind: 'arg' as const,
        };
      });

      if (rawSubQuery) {
        const exactExists = folderItems.some(
          (i) => normalizeVietnameseFold(i.syntax) === subQ
        );
        if (!exactExists) {
          const customDescMap: Record<AtLangKey, string> = {
            vi: `Vẽ ${folder.toUpperCase()} tùy chỉnh: "${rawSubQuery}"`,
            en: `Draw custom ${folder.toUpperCase()}: "${rawSubQuery}"`,
            ja: `カスタム ${folder.toUpperCase()} を描画: "${rawSubQuery}"`,
            zh: `自定义绘制 ${folder.toUpperCase()}: "${rawSubQuery}"`,
            es: `Dibujar ${folder.toUpperCase()} personalizado: "${rawSubQuery}"`,
            fr: `Dessiner ${folder.toUpperCase()} personnalisé : "${rawSubQuery}"`,
            de: `Benutzerdefiniertes ${folder.toUpperCase()} zeichnen: "${rawSubQuery}"`,
          };
          folderItems.unshift({
            key: `arg-draw-custom-${folder}`,
            insertText: `@draw ${folder} ${rawSubQuery}`,
            syntax: `${folder} ${rawSubQuery}`,
            description: customDescMap[langKey],
            badge: folder,
            immediate: true,
            kind: 'arg' as const,
          });
        }
      }

      const folderHeaderMap: Record<AtLangKey, string> = {
        vi: `@draw ${folder} <tên hình muốn vẽ>`,
        en: `@draw ${folder} <shape name>`,
        ja: `@draw ${folder} <描画名>`,
        zh: `@draw ${folder} <图形名称>`,
        es: `@draw ${folder} <nombre>`,
        fr: `@draw ${folder} <nom>`,
        de: `@draw ${folder} <Name>`,
      };
      return folderItems.length > 0
        ? { active: true, query: argRaw, replaceStart, header: folderHeaderMap[langKey], items: folderItems }
        : empty;
    }

    // Level 2 root: show category folders first (uni, 2d, 3d, 4d, 5d), plus matching shortcuts when user types directly
    const categoryItems: AtSuggestionItem[] = AT_DRAW_CATEGORY_SUGGESTIONS.filter(
      (cat) => !argFold || cat.folder.startsWith(argFold) || normalizeVietnameseFold(cat.description[langKey]).includes(argFold)
    ).map((cat) => ({
      key: `arg-draw-cat-${cat.folder}`,
      insertText: cat.insertText,
      syntax: cat.syntax[langKey],
      description: cat.description[langKey],
      badge: cat.badge,
      immediate: false,
      kind: 'arg' as const,
    }));

    const shortcutItems: AtSuggestionItem[] = argFold
      ? AT_DRAW_ITEMS_LOCALIZED.filter((item) => {
          const loc = item.labels[langKey] || item.labels.en;
          return (
            normalizeVietnameseFold(loc.target).includes(argFold) ||
            normalizeVietnameseFold(item.target).includes(argFold) ||
            normalizeVietnameseFold(loc.desc).includes(argFold)
          );
        }).map((item) => {
          const loc = item.labels[langKey] || item.labels.en;
          return {
            key: `arg-draw-item-${item.folder}-${item.target}`,
            insertText: `@draw ${item.folder} ${loc.target}`,
            syntax: `${item.folder} · ${loc.target}`,
            description: loc.desc,
            badge: item.folder,
            immediate: true,
            kind: 'arg' as const,
          };
        })
      : [];

    const combined = [...categoryItems, ...shortcutItems];
    if (argRaw.trim() && shortcutItems.length === 0 && !/^(?:uni|2d|3d|4d|5d)$/.test(argFold)) {
      const customRootDesc: Record<AtLangKey, string> = {
        vi: `Vẽ ngay "${argRaw.trim()}"`,
        en: `Draw "${argRaw.trim()}" now`,
        ja: `"${argRaw.trim()}" を描画`,
        zh: `立即绘制 "${argRaw.trim()}"`,
        es: `Dibujar "${argRaw.trim()}" ahora`,
        fr: `Dessiner "${argRaw.trim()}" maintenant`,
        de: `"${argRaw.trim()}" jetzt zeichnen`,
      };
      combined.push({
        key: 'arg-draw-root-custom',
        insertText: `@draw ${argRaw.trim()}`,
        syntax: argRaw.trim(),
        description: customRootDesc[langKey],
        badge: 'draw',
        immediate: true,
        kind: 'arg' as const,
      });
    }

    const drawHeaderMap: Record<AtLangKey, string> = {
      vi: '@draw <uni | 2d | 3d | 4d | 5d> · chọn mục hoặc gõ tên hình',
      en: '@draw <uni | 2d | 3d | 4d | 5d> · pick a category or type name',
      ja: '@draw <uni | 2d | 3d | 4d | 5d> · カテゴリまたは名前',
      zh: '@draw <uni | 2d | 3d | 4d | 5d> · 选择分类或输入图形名称',
      es: '@draw <uni | 2d | 3d | 4d | 5d> · elige categoría o nombre',
      fr: '@draw <uni | 2d | 3d | 4d | 5d> · choisissez une catégorie',
      de: '@draw <uni | 2d | 3d | 4d | 5d> · Kategorie oder Name',
    };
    return combined.length > 0
      ? { active: true, query: argRaw, replaceStart, header: drawHeaderMap[langKey], items: combined }
      : empty;
  }

  if (cmdName === 'simulate' || cmdName === 'sim' || cmdName === 'mophong') {
    // Subcommand: @simulate quantum [tên] (also supports typo "quantumn", "theorem", "dinhli")
    const qMatch = argFold.match(/^(quantumn?|theorems?|dinh\s*li)(?:\s+(.*))?$/);
    if (qMatch) {
      const subQ = (qMatch[2] || '').trim();
      const matched = AT_QUANTUM_THEOREMS_100.filter((th) => {
        if (!subQ) return true;
        return (
          String(th.id) === subQ ||
          `#${th.id}` === subQ ||
          normalizeVietnameseFold(th.name).includes(subQ) ||
          normalizeVietnameseFold(th.domain).includes(subQ)
        );
      });
      if (matched.length === 0) return empty;
      const qSyntax: Record<AtLangKey, string> = {
        vi: `@simulate quantum <tên / số 1–100> (${matched.length}/100)`,
        en: `@simulate quantum <name / #1–100> (${matched.length}/100)`,
        ja: `@simulate quantum <定理名 / 1–100> (${matched.length}/100)`,
        zh: `@simulate quantum <定理名称 / 1–100> (${matched.length}/100)`,
        es: `@simulate quantum <nombre / #1–100> (${matched.length}/100)`,
        fr: `@simulate quantum <nom / #1–100> (${matched.length}/100)`,
        de: `@simulate quantum <Name / #1–100> (${matched.length}/100)`,
      };
      return {
        active: true,
        query: argRaw,
        replaceStart,
        header: qSyntax[langKey],
        items: matched.map((th) => ({
          key: `arg-sim-quantum-${th.id}`,
          insertText: `@simulate quantum ${th.id} ${th.name}`,
          syntax: `#${th.id} ${th.name}`,
          description: th.domain,
          badge: '',
          immediate: true,
          kind: 'arg' as const,
        })),
      };
    }

    const items = AT_SIMULATE_SUGGESTIONS.filter(
      (x) =>
        !argFold ||
        normalizeVietnameseFold(x.target).includes(argFold) ||
        normalizeVietnameseFold(x.description).includes(argFold) ||
        normalizeVietnameseFold(x.badge).includes(argFold)
    ).map((x) => {
      const qLabel = langKey === 'vi' ? 'quantum <tên>' : 'quantum <name>';
      return {
        key: `arg-sim-${x.target}`,
        insertText: x.target === 'quantum' ? '@simulate quantum ' : `@simulate ${x.target}`,
        syntax: x.target === 'quantum' ? qLabel : x.target,
        description: AT_SIMULATE_DESC_I18N[x.target]?.[langKey] || x.description,
        badge: '',
        immediate: x.target !== 'quantum',
        kind: 'arg' as const,
      };
    });
    const simHeader: Record<AtLangKey, string> = {
      vi: `@simulate <tên mô phỏng | quantum> (${items.length})`,
      en: `@simulate <simulation name | quantum> (${items.length})`,
      ja: `@simulate <シミュレーション | quantum> (${items.length})`,
      zh: `@simulate <模拟名称 | quantum> (${items.length})`,
      es: `@simulate <simulación | quantum> (${items.length})`,
      fr: `@simulate <simulation | quantum> (${items.length})`,
      de: `@simulate <Simulation | quantum> (${items.length})`,
    };
    return items.length > 0
      ? { active: true, query: argRaw, replaceStart, header: simHeader[langKey], items }
      : empty;
  }

  if (cmdName === 'music' || cmdName === 'nhac' || cmdName === 'play') {
    const actions: Array<{ target: string; desc: Record<AtLangKey, string>; immediate: boolean }> = [
      { target: 'pause', desc: { vi: 'Tạm dừng nhạc', en: 'Pause playback', ja: '一時停止', zh: '暂停播放', es: 'Pausar música', fr: 'Mettre en pause', de: 'Musik pausieren' }, immediate: true },
      { target: 'resume', desc: { vi: 'Tiếp tục phát', en: 'Resume playback', ja: '再生再開', zh: '继续播放', es: 'Reanudar', fr: 'Reprendre', de: 'Fortsetzen' }, immediate: true },
      { target: 'next', desc: { vi: 'Chuyển bài tiếp theo', en: 'Next track', ja: '次の曲へ', zh: '下一首', es: 'Siguiente canción', fr: 'Piste suivante', de: 'Nächster Titel' }, immediate: true },
      { target: 'prev', desc: { vi: 'Quay lại bài trước', en: 'Previous track', ja: '前の曲へ', zh: '上一首', es: 'Canción anterior', fr: 'Piste précédente', de: 'Vorheriger Titel' }, immediate: true },
      { target: 'stop', desc: { vi: 'Tắt hẳn trình nhạc', en: 'Stop player', ja: 'プレーヤー停止', zh: '关闭播放器', es: 'Detener reproductor', fr: 'Arrêter le lecteur', de: 'Player stoppen' }, immediate: true },
      { target: 'loop', desc: { vi: 'Đổi chế độ lặp lại', en: 'Toggle repeat mode', ja: 'リピート切替', zh: '切换循环模式', es: 'Alternar repetición', fr: 'Mode boucle', de: 'Wiederholung umschalten' }, immediate: true },
    ];
    const items = actions
      .filter((a) => !argFold || a.target.startsWith(argFold) || normalizeVietnameseFold(a.desc[langKey]).includes(argFold))
      .map((a) => ({
        key: `arg-music-${a.target}`,
        insertText: `@music ${a.target}`,
        syntax: a.target,
        description: a.desc[langKey],
        badge: 'music',
        immediate: a.immediate,
        kind: 'arg' as const,
      }));
    if (argRaw.trim() && items.length === 0) {
      const customMusicHeader: Record<AtLangKey, string> = {
        vi: '@music <tên bài hát / link YouTube>',
        en: '@music <song name / YouTube URL>',
        ja: '@music <曲名 / YouTube URL>',
        zh: '@music <歌曲名 / YouTube链接>',
        es: '@music <canción / URL YouTube>',
        fr: '@music <titre / lien YouTube>',
        de: '@music <Titel / YouTube-Link>',
      };
      const enterPlayDesc: Record<AtLangKey, string> = {
        vi: 'Nhấn Enter để mở bài hát này',
        en: 'Press Enter to play this track',
        ja: 'Enterで再生します',
        zh: '按 Enter 立即播放此曲',
        es: 'Pulsa Enter para reproducir',
        fr: 'Appuyez sur Entrée pour lire',
        de: 'Enter drücken zum Abspielen',
      };
      return {
        active: true,
        query: argRaw,
        replaceStart,
        header: customMusicHeader[langKey],
        items: [
          {
            key: 'arg-music-custom',
            insertText: `@music ${argRaw.trim()}`,
            syntax: argRaw.trim(),
            description: enterPlayDesc[langKey],
            badge: 'play',
            immediate: true,
            kind: 'arg',
          },
        ],
      };
    }
    const musicRootHeader: Record<AtLangKey, string> = {
      vi: '@music <tên bài / link YouTube | pause | next | stop>',
      en: '@music <song / YouTube URL | pause | next | stop>',
      ja: '@music <曲名 / URL | pause | next | stop>',
      zh: '@music <歌名 / 链接 | pause | next | stop>',
      es: '@music <canción / URL | pause | next | stop>',
      fr: '@music <titre / URL | pause | next | stop>',
      de: '@music <Titel / URL | pause | next | stop>',
    };
    return {
      active: true,
      query: argRaw,
      replaceStart,
      header: musicRootHeader[langKey],
      items,
    };
  }

  if (cmdName === 'voice' || cmdName === 'doc' || cmdName === 'giong') {
    const voiceDescMap: Record<string, Record<AtLangKey, string>> = {
      on: { vi: 'Bật đọc to câu trả lời', en: 'Turn on read-aloud', ja: '読み上げをオン', zh: '开启朗读', es: 'Activar lectura', fr: 'Activer lecture', de: 'Vorlesen an' },
      off: { vi: 'Tắt đọc to câu trả lời', en: 'Turn off read-aloud', ja: '読み上げをオフ', zh: '关闭朗读', es: 'Desactivar lectura', fr: 'Désactiver lecture', de: 'Vorlesen aus' },
      lookout3d: { vi: 'Giọng LookOut3D', en: 'LookOut3D voice', ja: 'LookOut3D 音声', zh: 'LookOut3D 音色', es: 'Voz LookOut3D', fr: 'Voix LookOut3D', de: 'LookOut3D-Stimme' },
      mitsuri: { vi: 'Giọng Mitsuri', en: 'Mitsuri voice', ja: '甘露寺蜜璃ボイス', zh: '甘露寺蜜璃音色', es: 'Voz Mitsuri', fr: 'Voix Mitsuri', de: 'Mitsuri-Stimme' },
      grox: { vi: 'Giọng Grox', en: 'Grox voice', ja: 'Grox 音声', zh: 'Grox 音色', es: 'Voz Grox', fr: 'Voix Grox', de: 'Grox-Stimme' },
      gojo_satoru: { vi: 'Giọng Gojo Satoru', en: 'Gojo Satoru voice', ja: '五条悟ボイス', zh: '五条悟音色', es: 'Voz Gojo Satoru', fr: 'Voix Gojo Satoru', de: 'Gojo Satoru-Stimme' },
      villager: { vi: 'Giọng Villager', en: 'Villager voice', ja: 'Villager 音声', zh: 'Villager 音色', es: 'Voz Villager', fr: 'Voix Villager', de: 'Villager-Stimme' },
    };

    const allowedTargets =
      langKey === 'en'
        ? AT_VOICE_SUGGESTIONS.filter((x) => x.target === 'on' || x.target === 'off' || x.target === 'lookout3d' || x.target === 'mitsuri' || x.target === 'grox')
        : langKey === 'ja'
        ? AT_VOICE_SUGGESTIONS.filter((x) => x.target === 'on' || x.target === 'off' || x.target === 'gojo_satoru')
        : AT_VOICE_SUGGESTIONS.filter((x) => x.target === 'on' || x.target === 'off');

    const header =
      langKey === 'en'
        ? '@voice (English: lookout3d | mitsuri | grox)'
        : langKey === 'ja'
        ? '@voice (Japanese: gojo_satoru)'
        : langKey === 'vi'
        ? '@voice (Chỉ dùng on | off; EN: lookout3d/mitsuri/grox, JA: gojo_satoru)'
        : '@voice (on | off — EN: lookout3d/mitsuri/grox, JA: gojo_satoru)';

    const items = allowedTargets.filter((x) => {
      const desc = voiceDescMap[x.target]?.[langKey] || x.description;
      return !argFold || x.target.includes(argFold) || normalizeVietnameseFold(desc).includes(argFold);
    }).map((x) => ({
      key: `arg-voice-${x.target}`,
      insertText: `@voice ${x.target}`,
      syntax: x.target,
      description: voiceDescMap[x.target]?.[langKey] || x.description,
      badge: 'voice',
      immediate: true,
      kind: 'arg' as const,
    }));
    return items.length > 0
      ? { active: true, query: argRaw, replaceStart, header, items }
      : empty;
  }

  return empty;
}

export function parseAtCommand(rawText: string, language?: string): ParsedAtCommand | null {
  const trimmed = String(rawText || '').trim();
  if (!trimmed.startsWith('@')) return null;

  const m = trimmed.match(/^@([^\s]+)(?:\s+([\s\S]+))?$/);
  if (!m) return null;
  const cmd = normalizeVietnameseFold(m[1]);
  const arg = String(m[2] || '').trim();
  const argFold = normalizeVietnameseFold(arg);

  if (cmd === 'help' || cmd === 'lenh' || cmd === 'commands') return { kind: 'help' };
  if (cmd === 'new' || cmd === 'moi') return { kind: 'new' };
  if (cmd === 'clear' || cmd === 'xoa') return { kind: 'clear' };

  if (cmd === 'mode' || cmd === 'chedo') {
    const resolved = resolveAtMode(arg);
    if (resolved) {
      return {
        kind: 'mode',
        mode: resolved.mode,
        label: language ? getLocalizedAtModeLabel(resolved.mode, language) : resolved.label,
      };
    }
    return null;
  }

  if (cmd === 'theme' || cmd === 'giaodien') {
    const resolved = resolveAtTheme(arg);
    if (resolved) return { kind: 'theme', theme: resolved.theme, label: resolved.label };
    return null;
  }

  if (cmd === 'music' || cmd === 'nhac' || cmd === 'play') {
    if (!arg) return { kind: 'help' };
    if (argFold === 'pause' || argFold === 'tam dung') return { kind: 'music', action: 'pause' };
    if (argFold === 'resume' || argFold === 'tiep tuc') return { kind: 'music', action: 'resume' };
    if (argFold === 'next' || argFold === 'bai tiep') return { kind: 'music', action: 'next' };
    if (argFold === 'prev' || argFold === 'bai truoc') return { kind: 'music', action: 'prev' };
    if (argFold === 'stop' || argFold === 'tat' || argFold === 'dung') return { kind: 'music', action: 'stop' };
    if (argFold === 'loop' || argFold === 'lap') return { kind: 'music', action: 'loop' };
    return { kind: 'music', action: 'play', query: arg };
  }

  if (cmd === 'draw' || cmd === 've') {
    if (!arg) return { kind: 'help' };
    return { kind: 'draw', target: arg, prompt: buildDrawPrompt(arg) };
  }

  if (cmd === 'simulate' || cmd === 'sim' || cmd === 'mophong') {
    if (!arg) return { kind: 'help' };
    const qMatch = argFold.match(/^(?:quantumn?|theorems?|dinh\s*li)(?:\s+(.*))?$/);
    if (qMatch) {
      const subQ = (qMatch[1] || '').trim();
      const numMatch = subQ.match(/^#?(\d+)\b/);
      let theorem = numMatch ? AT_QUANTUM_THEOREMS_100.find((t) => t.id === Number(numMatch[1])) : undefined;
      if (!theorem && subQ) {
        theorem = AT_QUANTUM_THEOREMS_100.find((t) => normalizeVietnameseFold(t.name).includes(subQ));
      }
      if (theorem) {
        return {
          kind: 'simulate',
          target: `quantum ${theorem.name}`,
          prompt: `mô phỏng định lí #${theorem.id}: ${theorem.name} (theorem_lab)`,
        };
      }
      return {
        kind: 'simulate',
        target: arg,
        prompt: `mô phỏng định lí lượng tử ${subQ || '100 định lí'} (theorem_lab)`,
      };
    }
    return { kind: 'simulate', target: arg, prompt: `mô phỏng ${arg}` };
  }

  if (cmd === 'search' || cmd === 'tim' || cmd === 'web') {
    if (!arg) return { kind: 'help' };
    return { kind: 'search', query: arg };
  }

  if (cmd === 'voice' || cmd === 'doc' || cmd === 'giong') {
    if (!arg) return { kind: 'voice', value: 'toggle' };
    return { kind: 'voice', value: argFold };
  }

  return null;
}

export function buildAtHelpMarkdown(language?: string): string {
  const k = resolveAtLangKey(language);
  if (k !== 'vi') {
    return [
      '**`@` Command Reference** (type `@` or click `@` next to input):',
      '',
      '- `@mode <name>` — Switch AI mode (`code`, `app`, `chat`, `fast`, `deep`, `research`, `creative`, `math`, `trading`, `medical`)',
      '- `@draw <uni | 2d | 3d | 4d | 5d> <name>` — Draw Universe, 2D shapes/charts, 3D custom models, 4D & 5D hypershapes',
      '- `@simulate <name>` — Launch physics, universe, EDA/SPICE circuits, or 3D Redstone',
      '- `@simulate quantum <name | 1–100>` — Open any of the 100 Physics Theorems',
      '- `@music <song / URL>` — Play music or control (`pause`, `resume`, `next`, `prev`, `stop`, `loop`)',
      '- `@theme <name>` — Switch UI theme (`dark`, `light`, `matrix`, `cyberpunk`, `galaxy`, `pixel`)',
      '- `@search <query>` — Enable web search and search immediately',
      '- `@voice <on | off | voice>` — Toggle read-aloud (**English**: `lookout3d`, `mitsuri`, `grox` | **Japanese**: `gojo_satoru`)',
      '- `@new` / `@clear` — Start a new chat / Clear current messages',
    ].join('\n');
  }
  return [
    '**Danh sách lệnh `@`** (gõ `@` hoặc bấm nút `@` cạnh ô nhập):',
    '',
    '- `@mode <tên>` — Chuyển chế độ AI ngay (`code`, `app`, `chat`, `fast`, `deep`, `research`, `creative`, `math`, `trading`, `medical`; *chỉ `@mode code` / `@mode app` mới viết code*)',
    '- `@draw <uni | 2d | 3d | 4d | 5d> <tên>` — Vẽ Vũ trụ (`uni`), hình `2d`/đồ thị, khối `3d <tên>`, siêu hình `4d` & `5d`',
    '- `@simulate <tên>` — Mở toàn bộ mô phỏng vật lý / vũ trụ / mạch điện / redstone',
    '- `@simulate quantum <tên | số 1–100>` — Mở trực tiếp 1 trong 100 Định lí Vật lý *(hỗ trợ cả `quantumn`)*',
    '- `@music <tên bài / link>` — Mở nhạc trực tiếp (hoặc `pause`, `resume`, `next`, `prev`, `stop`, `loop`)',
    '- `@theme <tên>` — Đổi giao diện (`dark`, `light`, `matrix`, `cyberpunk`, `galaxy`, `pixel`)',
    '- `@search <từ khóa>` — Bật tìm web và tìm ngay',
    '- `@voice <on | off | tên giọng>` — Bật/tắt đọc to (*English: `lookout3d`, `mitsuri`, `grox` | Japanese: `gojo_satoru`*)',
    '- `@new` / `@clear` — Tạo chat mới / Xóa đoạn chat hiện tại',
  ].join('\n');
}
