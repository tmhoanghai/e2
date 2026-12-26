// @vitest-environment jsdom
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, fireEvent, screen } from '@testing-library/react';
afterEach(() => cleanup());
import {
  CELESTIAL_BODIES,
  PHYSICS_CATALOG,
  createSolarSystemBodies,
  isPhysicsOrBlackHolePrompt,
  matchCatalogPhysicsSimType,
  parsePhysicsSimConfig,
  resolveCelestialBodyId,
  resolveCelestialBodyIds,
  resolveOrbitalBodyVisualId,
  resolvePhysicsSimType,
  stepOrbitalBodies,
} from '../src/lib/physicsSimEngine';
import { drawSolarSystemBody2D } from '../src/components/PhysicsSimulationBox';
import {
  hasDrawOrSimVerb,
  isCelestialDrawOrSimPrompt,
  isPhysicsOrBlackHolePrompt as isPhysicsHelper,
  isSolarSystemOrbitPrompt,
} from '../src/lib/physicsSimHelpers';
import { extractFilesFromMarkdown } from '../src/lib/fileGenerator';
import { classifyImplicitVisualIntent, getSystemPrompt } from '../src/lib/neuralBridge';
import MarkdownRenderer from '../src/components/MarkdownRenderer';
import { AIMode, Language } from '../src/types';

const PHYSICS_BOX_SOURCE = readFileSync(
  resolve(process.cwd(), 'src/components/PhysicsSimulationBox.tsx'),
  'utf8'
);
const MASTER_BRAIN_SOURCE = readFileSync(
  resolve(process.cwd(), 'src/masterBrainService.ts'),
  'utf8'
);
const NEURAL_BRIDGE_SOURCE = readFileSync(
  resolve(process.cwd(), 'src/lib/neuralBridge.ts'),
  'utf8'
);

const EXPECTED_KEYS = [
  'sun', 'mercury', 'venus', 'earth', 'moon',
  'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
  'pluto', 'vesta', 'tethys', 'callisto', 'europa',
  'io', 'titan', 'mimas', 'ganymede', 'triton',
  'phobos', 'deimos', 'dione', 'rhea', 'iapetus',
];

describe('Planets 3D Solar System Simulation (32 tests)', () => {
  it('1. defines exactly 25 celestial bodies in the reference grid order', () => {
    expect(CELESTIAL_BODIES).toHaveLength(25);
    expect(CELESTIAL_BODIES.map((b) => b.key)).toEqual(EXPECTED_KEYS);
    expect(CELESTIAL_BODIES.map((b) => b.id)).toEqual(Array.from({ length: 25 }, (_, i) => i));
  });

  it('2. ensures every celestial body has complete Vietnamese metadata and aliases', () => {
    for (const body of CELESTIAL_BODIES) {
      expect(body.key.trim().length).toBeGreaterThan(0);
      expect(body.label.trim().length).toBeGreaterThan(0);
      expect(body.name.trim().length).toBeGreaterThan(0);
      expect(body.type.trim().length).toBeGreaterThan(0);
      expect(body.desc.trim().length).toBeGreaterThan(10);
      expect(body.radiusKm.trim().length).toBeGreaterThan(0);
      expect(body.parentBody.trim().length).toBeGreaterThan(0);
      expect(body.aliases.length).toBeGreaterThanOrEqual(1);
      expect(body.zoom).toBeGreaterThan(1.5);
      expect(Number.isFinite(body.tilt)).toBe(true);
    }
  });

  it('3. marks Sun, Earth clouds, and Saturn/Uranus rings accurately', () => {
    expect(CELESTIAL_BODIES[0].isSun).toBe(true);
    expect(CELESTIAL_BODIES[3].hasClouds).toBe(true);
    expect(CELESTIAL_BODIES[7].hasRings).toBe(true);
    expect(CELESTIAL_BODIES[8].hasRings).toBe(true);
    expect(CELESTIAL_BODIES[7].zoom).toBeGreaterThan(4.0);
  });

  it('4. registers planets_3d in PHYSICS_CATALOG under Hành tinh', () => {
    const entry = PHYSICS_CATALOG.find((item) => item.id === 'planets_3d');
    expect(entry).toBeDefined();
    expect(entry?.level).toBe('Hành tinh');
    expect(entry?.label).toContain('25');
  });

  it('5. resolveCelestialBodyId resolves numeric ids and out-of-range fallback', () => {
    expect(resolveCelestialBodyId(0)).toBe(0);
    expect(resolveCelestialBodyId(7)).toBe(7);
    expect(resolveCelestialBodyId(24)).toBe(24);
    expect(resolveCelestialBodyId('14')).toBe(14);
    expect(resolveCelestialBodyId(99)).toBe(0);
    expect(resolveCelestialBodyId(-3)).toBe(0);
  });

  it('6. resolveCelestialBodyId resolves English keys case-insensitively', () => {
    expect(resolveCelestialBodyId('SUN')).toBe(0);
    expect(resolveCelestialBodyId('Mercury')).toBe(1);
    expect(resolveCelestialBodyId('Saturn')).toBe(7);
    expect(resolveCelestialBodyId('Europa')).toBe(14);
    expect(resolveCelestialBodyId('Iapetus')).toBe(24);
  });

  it('7. resolveCelestialBodyId resolves Vietnamese names with and without accents', () => {
    expect(resolveCelestialBodyId('Mặt Trời')).toBe(0);
    expect(resolveCelestialBodyId('mat troi')).toBe(0);
    expect(resolveCelestialBodyId('Trái Đất')).toBe(3);
    expect(resolveCelestialBodyId('trai dat')).toBe(3);
    expect(resolveCelestialBodyId('Sao Thổ')).toBe(7);
    expect(resolveCelestialBodyId('sao diem vuong')).toBe(10);
    expect(resolveCelestialBodyId('Sao Hải Vương')).toBe(9);
  });

  it('8. resolveCelestialBodyId matches short alias "io" strictly without substring false positives', () => {
    expect(resolveCelestialBodyId('io')).toBe(15);
    expect(resolveCelestialBodyId('vệ tinh io')).toBe(15);
    expect(resolveCelestialBodyId('simulation ion')).toBe(0);
    expect(resolveCelestialBodyId('station')).toBe(0);
  });

  it('9. resolveCelestialBodyIds parses array of keys/indices/labels and deduplicates', () => {
    expect(resolveCelestialBodyIds(['sun', 'saturn', 14, 'Sao Thổ', 'europa'])).toEqual([0, 7, 14]);
  });

  it('10. resolveCelestialBodyIds returns all 25 bodies for "all" / "tất cả" / empty input', () => {
    const all25 = Array.from({ length: 25 }, (_, i) => i);
    expect(resolveCelestialBodyIds(['all'])).toEqual(all25);
    expect(resolveCelestialBodyIds(['tất cả'])).toEqual(all25);
    expect(resolveCelestialBodyIds([])).toEqual(all25);
    expect(resolveCelestialBodyIds(undefined)).toEqual(all25);
  });

  it('11. resolveCelestialBodyIds extracts requested subset from natural Vietnamese sentence', () => {
    expect(resolveCelestialBodyIds('vẽ giúp tôi mặt trời, sao thổ, europa và phobos')).toEqual([0, 7, 14, 20]);
  });

  it('12. resolveCelestialBodyIds handles "io" inside a natural sentence without matching "action"', () => {
    expect(resolveCelestialBodyIds('mô phỏng action simulation')).toEqual(
      Array.from({ length: 25 }, (_, i) => i)
    );
    expect(resolveCelestialBodyIds('vẽ io và titan')).toEqual([15, 16]);
  });

  it('13. resolvePhysicsSimType routes explicit planet tags to planets_3d', () => {
    expect(resolvePhysicsSimType('planets_3d')).toBe('planets_3d');
    expect(resolvePhysicsSimType('planets')).toBe('planets_3d');
    expect(resolvePhysicsSimType('planet')).toBe('planets_3d');
    expect(resolvePhysicsSimType('celestial')).toBe('planets_3d');
    expect(resolvePhysicsSimType('thiên thể')).toBe('planets_3d');
    expect(resolvePhysicsSimType('hành tinh')).toBe('planets_3d');
  });

  it('14. resolvePhysicsSimType routes planet-drawing prompts and moon names to planets_3d', () => {
    expect(resolvePhysicsSimType(undefined, 'vẽ các hành tinh trong hệ mặt trời')).toBe('planets_3d');
    expect(resolvePhysicsSimType(undefined, 'mô phỏng sao thổ, europa, mimas')).toBe('planets_3d');
    expect(resolvePhysicsSimType(undefined, 'vẽ vệ tinh iapetus và vesta 3d')).toBe('planets_3d');
  });

  it('15. resolvePhysicsSimType preserves solar_system and orbit for orbital/Kepler prompts', () => {
    expect(resolvePhysicsSimType('solar_system', 'mô phỏng quỹ đạo hệ mặt trời')).toBe('solar_system');
    expect(resolvePhysicsSimType(undefined, 'quỹ đạo kepler của các hành tinh quanh mặt trời')).toBe('solar_system');
    expect(resolvePhysicsSimType(undefined, 'binary star n-body orbit simulation')).toBe('orbit');
  });

  it('16. resolvePhysicsSimType preserves blackhole for black hole & spacetime prompts', () => {
    expect(resolvePhysicsSimType('blackhole', 'hố đen Gargantua')).toBe('blackhole');
    expect(resolvePhysicsSimType(undefined, 'bẻ cong không thời gian quanh hố đen')).toBe('blackhole');
  });

  it('17. parsePhysicsSimConfig parses subset list JSON with explicit active planetId', () => {
    const cfg = parsePhysicsSimConfig(
      JSON.stringify({
        type: 'planets_3d',
        bodies: ['sun', 'saturn', 'europa'],
        planetId: 'saturn',
      })
    );
    expect(cfg.type).toBe('planets_3d');
    expect(cfg.planetIds).toEqual([0, 7, 14]);
    expect(cfg.planetId).toBe(7);
    expect(cfg.title).toBe('Mô phỏng 3D (3 thiên thể)');
  });

  it('18. parsePhysicsSimConfig defaults title to 25 Thiên thể Hệ Mặt Trời 3D when full list', () => {
    const cfg = parsePhysicsSimConfig(JSON.stringify({ type: 'planets_3d' }));
    expect(cfg.type).toBe('planets_3d');
    expect(cfg.planetIds).toHaveLength(25);
    expect(cfg.title).toBe('25 Thiên thể Hệ Mặt Trời 3D');
    expect(cfg.planetId).toBe(0);
  });

  it('19. parsePhysicsSimConfig keeps custom title when provided', () => {
    const cfg = parsePhysicsSimConfig(
      JSON.stringify({ type: 'planets_3d', title: 'Bộ 3 Vệ tinh Sao Mộc', bodies: ['io', 'europa', 'ganymede'] })
    );
    expect(cfg.title).toBe('Bộ 3 Vệ tinh Sao Mộc');
    expect(cfg.planetIds).toEqual([15, 14, 18]);
  });

  it('20. isPhysicsOrBlackHolePrompt recognizes new celestial body keywords in engine & helper', () => {
    const prompts = [
      'vẽ europa',
      'xem mimas',
      'mô phỏng iapetus',
      'sao diêm vương',
      'sao hải vương',
      'tiểu hành tinh vesta',
      'phobos và deimos',
      'planets_3d',
    ];
    for (const p of prompts) {
      expect(isPhysicsOrBlackHolePrompt(p)).toBe(true);
      expect(isPhysicsHelper(p)).toBe(true);
    }
  });

  it('21. fileGenerator treats planets_3d, planets, planet, celestial, thien_the as non-file blocks', () => {
    const langs = ['planets_3d', 'planets', 'planet', 'celestial', 'thien_the'];
    for (const lang of langs) {
      const md = `\`\`\`${lang}\n{"type":"planets_3d","bodies":["sun","earth"]}\n\`\`\``;
      expect(extractFilesFromMarkdown(md)).toHaveLength(0);
    }
  });

  it('22. MarkdownRenderer renders planets_3d block inside PhysicsSimulationBox without crashing in jsdom', async () => {
    const md = '```planets_3d\n{"type":"planets_3d","title":"Nhóm Hành Tinh","bodies":["sun","earth","saturn"]}\n```';
    render(<MarkdownRenderer content={md} />);
    expect(await screen.findByText('Nhóm Hành Tinh', undefined, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mặt Trời' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Trái Đất' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sao Thổ' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tất cả (25)' })).toBeNull();
  });

  it('23. clicking planet buttons updates readout cleanly without floating bottom-left overlay and shows cloud toggle only for Earth', async () => {
    const md = '```planets_3d\n{"type":"planets_3d","bodies":["sun","earth","saturn"]}\n```';
    render(<MarkdownRenderer content={md} />);
    const saturnBtn = await screen.findByRole('button', { name: 'Sao Thổ' });
    expect(screen.queryByRole('button', { name: /Mây:/i })).toBeNull();
    expect(screen.queryByText(CELESTIAL_BODIES[0].desc)).toBeNull();
    fireEvent.click(saturnBtn);
    expect(screen.getByText(/Sao Thổ \(Saturn\).*g = 10\.4 m\/s²/)).toBeTruthy();
    expect(screen.queryByText(CELESTIAL_BODIES[7].desc)).toBeNull();
    expect(screen.queryByRole('button', { name: /Mây:/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Trái Đất' }));
    expect(screen.getByText(/Trái Đất \(Earth\).*g = 9\.81 m\/s²/)).toBeTruthy();
    const cloudBtn = screen.getByRole('button', { name: 'Mây: Bật' });
    fireEvent.click(cloudBtn);
    expect(screen.getByRole('button', { name: 'Mây: Tắt' })).toBeTruthy();
  });

  it('24. strictly displays only requested celestial bodies with no "Tất cả (25)" button', async () => {
    const md = '```planets_3d\n{"type":"planets_3d","bodies":["sun","mars"]}\n```';
    render(<MarkdownRenderer content={md} />);
    expect(await screen.findByRole('button', { name: 'Mặt Trời' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sao Hỏa' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tất cả (25)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Iapetus' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mimas' })).toBeNull();
  });

  it('25. MarkdownRenderer routes generic JSON fence containing planetIds to PhysicsSimulationBox', async () => {
    const md = '```json\n{"type":"planets_3d","planetIds":[0,3,7],"title":"Json Planet Box"}\n```';
    render(<MarkdownRenderer content={md} />);
    expect(await screen.findByText('Json Planet Box')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mặt Trời' })).toBeTruthy();
  });

  it('26. neuralBridge system prompt instructs AI to emit planets_3d JSON with all 25 keys', () => {
    const prompt = getSystemPrompt(AIMode.CHAT, Language.VIETNAMESE, '', '', false);
    expect(prompt).toContain('```planets_3d');
    for (const key of EXPECTED_KEYS) {
      expect(prompt).toContain(key);
    }
  });

  it('27. masterBrainService visual hint documents planets_3d and all 25 celestial keys', () => {
    expect(MASTER_BRAIN_SOURCE).toContain('planets_3d');
    for (const key of EXPECTED_KEYS) {
      expect(MASTER_BRAIN_SOURCE).toContain(key);
    }
  });

  it('28. GLSL per-body shader builder includes all 25 body rendering branches (case 0..23 + default)', () => {
    for (let id = 0; id <= 23; id++) {
      expect(PHYSICS_BOX_SOURCE).toMatch(new RegExp(`\\bcase\\s+${id}:`));
    }
    expect(PHYSICS_BOX_SOURCE).toContain('default:');
    expect(PHYSICS_BOX_SOURCE).toContain('cassini');
    expect(PHYSICS_BOX_SOURCE).toContain('darkCassini');
  });

  it('29. GLSL shader includes photorealistic surface functions and landmark features', () => {
    expect(PHYSICS_BOX_SOURCE).toContain('applyBump');
    expect(PHYSICS_BOX_SOURCE).toContain('craterLayer');
    expect(PHYSICS_BOX_SOURCE).toContain('ridgeFbm');
    expect(PHYSICS_BOX_SOURCE).toContain('proceduralEarth');
    expect(PHYSICS_BOX_SOURCE).toContain('earth_atmos_2048.jpg');
    expect(PHYSICS_BOX_SOURCE).toContain('Blue_Marble_2002.png');
    expect(PHYSICS_BOX_SOURCE).toContain('hPos = normalize(vec3(0.52, 0.16, 0.84))');
    expect(PHYSICS_BOX_SOURCE).toContain('stickney');
    expect(PHYSICS_BOX_SOURCE).toContain('float heart =');
    expect(PHYSICS_BOX_SOURCE).toContain('encke');
  });

  it('30. GLSL shader uses per-body cached programs, WebGL 1.0 safe syntax, 2D fallback, and no duplicate getBodyColor or 27-cell Voronoi loop', () => {
    expect(PHYSICS_BOX_SOURCE).not.toContain('http://cdn.jsdelivr');
    expect(PHYSICS_BOX_SOURCE).not.toContain('http://upload.wikimedia');
    expect(PHYSICS_BOX_SOURCE).toContain('uEarthReady');
    expect(PHYSICS_BOX_SOURCE).toContain('uShowClouds');
    expect(PHYSICS_BOX_SOURCE).toContain('buildPlanetFragmentShader');
    expect(PHYSICS_BOX_SOURCE).toContain('programCache');
    expect(PHYSICS_BOX_SOURCE).toContain('webglcontextlost');
    expect(PHYSICS_BOX_SOURCE).toContain('drawPlanet2DFallback');
    expect(PHYSICS_BOX_SOURCE).toContain('GL_FRAGMENT_PRECISION_HIGH');
    const craterBlockMatch = PHYSICS_BOX_SOURCE.match(/float craterLayer\([\s\S]*?\n\s*}/);
    expect(craterBlockMatch).toBeTruthy();
    expect(craterBlockMatch?.[0]).not.toMatch(/for\s*\(/);
    expect(PHYSICS_BOX_SOURCE).not.toMatch(/getBodyColor\s*\(\s*uBodyId/);
  });

  it('31. ClassicalPhysicsCanvas narrows out planets_3d and box renders Planets3DWebGLCanvas', () => {
    expect(PHYSICS_BOX_SOURCE).toContain("Exclude<PhysicsSimType, 'blackhole' | 'planets_3d' | 'redstone_3d'>");
    expect(PHYSICS_BOX_SOURCE).toContain('<Planets3DWebGLCanvas');
  });

  it('32. preserves strict /src/ file count invariant of exactly 98 files', () => {
    const out = execSync('find src -type f | wc -l', { encoding: 'utf8' }).trim();
    expect(Number(out)).toBe(98);
  });

  it('33. matches NASA Planetary Fact Sheet axial tilts, radii, and landmark descriptions', () => {
    const radToDeg = (r: number) => (r * 180) / Math.PI;
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[1].tilt) - 0.034)).toBeLessThan(0.05);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[2].tilt) - 177.36)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[3].tilt) - 23.44)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[5].tilt) - 25.19)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[6].tilt) - 3.13)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[7].tilt) - 26.73)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[8].tilt) - 97.77)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[9].tilt) - 28.32)).toBeLessThan(0.1);
    expect(Math.abs(radToDeg(CELESTIAL_BODIES[10].tilt) - 119.51)).toBeLessThan(0.1);
    expect(CELESTIAL_BODIES[20].radiusKm).toBe('11,3 km');
    expect(CELESTIAL_BODIES[21].radiusKm).toBe('6,2 km');
    expect(CELESTIAL_BODIES[5].desc).toContain('hẻm vực khổng lồ Valles Marineris');
    expect(CELESTIAL_BODIES[9].desc).toContain('Hành tinh xa Mặt Trời nhất');
    expect(CELESTIAL_BODIES[24].desc).toContain('Cassini Regio');
    expect(CELESTIAL_BODIES[24].desc).toContain('gờ núi xích đạo');
  });

  it('34. aligns sunDir into Saturn tilted ring frame for accurate 3D planet/ring shadows', () => {
    expect(PHYSICS_BOX_SOURCE).toContain('sunLocal.xy *= rot(-uTilt);');
    expect(PHYSICS_BOX_SOURCE).toContain('sunLocal.xz *= rot(-uSpinAngle);');
    expect(PHYSICS_BOX_SOURCE).toContain('sunTilt.xy *= rot(-uTilt);');
    expect(PHYSICS_BOX_SOURCE).toContain('float bShadow = dot(hitP, sunTilt);');
  });

  it('35. classifies "vẽ tôi mặt trời", accented planets, "io", and bare lists as explicit_physics_or_blackhole with planets_3d prompt', () => {
    const drawPrompts = [
      'vẽ tôi mặt trời',
      'vẽ mặt trời',
      'vẽ sao thổ',
      'vẽ sao hỏa',
      'vẽ sao thủy',
      'vẽ trái đất',
      'vẽ mặt trăng',
      'vẽ io',
      'vẽ sun và saturn',
      'mặt trời, sao thổ, europa',
    ];
    for (const p of drawPrompts) {
      expect(isPhysicsHelper(p)).toBe(true);
      expect(isCelestialDrawOrSimPrompt(p)).toBe(true);
      const intent = classifyImplicitVisualIntent(p);
      expect(intent.reason).toBe('explicit_physics_or_blackhole');
      expect(intent.preferPhysicsSim).toBe(true);
      const sysPrompt = getSystemPrompt(AIMode.CHAT, Language.VIETNAMESE, '', '', false, 1, {
        userPrompt: p,
        visualIntent: intent,
      });
      expect(sysPrompt).toContain('```planets_3d');
      expect(sysPrompt).toContain('không thể vẽ tranh');
    }
    expect(resolvePhysicsSimType(undefined, 'vẽ tôi mặt trời')).toBe('planets_3d');
    expect(resolvePhysicsSimType(undefined, 'vẽ sao thổ')).toBe('planets_3d');
    expect(resolvePhysicsSimType(undefined, 'vẽ io')).toBe('planets_3d');
  });

  it('36. keeps pure factual astronomy trivia questions as plain_qa without hijacking into planets_3d', () => {
    const trivia = [
      'trái đất cách mặt trời bao xa?',
      'nhiệt độ bề mặt mặt trời là bao nhiêu?',
      'sao thổ nặng bao nhiêu?',
      'why is mars red?',
    ];
    for (const q of trivia) {
      expect(isCelestialDrawOrSimPrompt(q)).toBe(false);
      expect(classifyImplicitVisualIntent(q).reason).toBe('plain_qa');
    }
  });

  it('37. stabilizes planetIdsKey sync deps, caps DPR/buffer resolution, and builds balanced GLSL with NaN-safe pow()', () => {
    expect(PHYSICS_BOX_SOURCE).toContain("const planetIdsKey = (parsed.planetIds || []).join(',');");
    expect(PHYSICS_BOX_SOURCE).toMatch(/useEffect\([\s\S]*?planetIdsKey,/);
    expect(PHYSICS_BOX_SOURCE).toContain('960 / rawW, 640 / rawH');
    expect(PHYSICS_BOX_SOURCE).toContain('Math.min(window.devicePixelRatio || 1, 1.25)');
    expect(PHYSICS_BOX_SOURCE).toContain('pow(max(dot(normal, viewDir), 0.0001), 0.45)');
    expect(PHYSICS_BOX_SOURCE).toContain('pow(max(halo, 0.0001)');
    expect(PHYSICS_BOX_SOURCE).toContain('pow(max(1.0 - max(dot(normal, viewDir), 0.0), 0.0001), 3.3)');
    expect(PHYSICS_BOX_SOURCE).toContain("bumpExpr === '0.0'");
    // Confirm balanced braces in planets shader helpers
    const start = PHYSICS_BOX_SOURCE.indexOf('const PLANETS_GLSL_COMMON');
    const end = PHYSICS_BOX_SOURCE.indexOf('const BODY_2D_PALETTE');
    const slice = PHYSICS_BOX_SOURCE.slice(start, end);
    expect(slice.length).toBeGreaterThan(2000);
    expect(slice.split('{').length).toBe(slice.split('}').length);
    expect(slice.split('(').length).toBe(slice.split(')').length);
  });

  it('38. eliminates all reversed GLSL ES 1.00 smoothstep(a, b, x) calls where a >= b', () => {
    const start = PHYSICS_BOX_SOURCE.indexOf('const PLANETS_GLSL_COMMON');
    const end = PHYSICS_BOX_SOURCE.indexOf('const BODY_2D_PALETTE');
    const slice = PHYSICS_BOX_SOURCE.slice(start, end);
    const re = /smoothstep\s*\(\s*([^,]+),\s*([^,]+),/g;
    const reversed: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(slice)) !== null) {
      const a = parseFloat(m[1]);
      const b = parseFloat(m[2]);
      if (!Number.isNaN(a) && !Number.isNaN(b) && a >= b) {
        reversed.push(m[0]);
      }
    }
    expect(reversed).toEqual([]);
    expect(slice).toContain('uniform float uGravity;');
    expect(slice).toContain('1.0 - smoothstep(0.99, maxHalo, distToCenter)');
  });

  it('39. focuses single-body planets_3d 100% on the requested body with no dropdown, no selector strip, and no bottom-left overlay card', async () => {
    const md = '```planets_3d\n{"type":"planets_3d","title":"Mặt Trời 3D","bodies":["sun"]}\n```';
    render(<MarkdownRenderer content={md} />);
    expect(await screen.findByText('Mặt Trời 3D', undefined, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Chọn mô phỏng vật lý' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tất cả (25)' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sao Thổ' })).toBeNull();
    expect(screen.queryByText(CELESTIAL_BODIES[0].desc)).toBeNull();
    expect(screen.getByText(/Mặt Trời \(Sun\).*g = 274\.0 m\/s²/)).toBeTruthy();
  });

  it('40. renders interactive bottom controls (Trọng lực, Hướng quay, Tốc độ quay, Nghiêng trục, Zoom) and updates values + resets cleanly', async () => {
    const md = '```planets_3d\n{"type":"planets_3d","title":"Trái Đất 3D","bodies":["earth"]}\n```';
    render(<MarkdownRenderer content={md} />);
    expect(await screen.findByText('Trái Đất 3D', undefined, { timeout: 4000 })).toBeTruthy();

    const gravitySlider = screen.getByLabelText('Trọng lực') as HTMLInputElement;
    const dirBtn = screen.getByRole('button', { name: 'Hướng quay' });
    const speedSlider = screen.getByLabelText('Tốc độ quay') as HTMLInputElement;
    const tiltSlider = screen.getByLabelText('Nghiêng trục') as HTMLInputElement;
    const zoomSlider = screen.getByLabelText('Zoom thiên thể') as HTMLInputElement;

    expect(dirBtn.textContent).toContain('Thuận');
    fireEvent.click(dirBtn);
    expect(dirBtn.textContent).toContain('Nghịch');

    fireEvent.change(gravitySlider, { target: { value: '2' } });
    expect(screen.getByText(/Trọng lực \(19\.6 m\/s²\)/)).toBeTruthy();
    expect(screen.getByText(/g = 19\.6 m\/s².*Quay ngược/)).toBeTruthy();

    fireEvent.change(speedSlider, { target: { value: '3.5' } });
    expect(screen.getByText(/Tốc độ quay \(3\.5×\)/)).toBeTruthy();

    fireEvent.change(tiltSlider, { target: { value: '60' } });
    expect(screen.getByText(/Nghiêng trục \(60°\)/)).toBeTruthy();

    fireEvent.change(zoomSlider, { target: { value: '1.5' } });
    expect(screen.getByText(/Zoom \(1\.50×\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset cài đặt' }));
    expect(dirBtn.textContent).toContain('Thuận');
    expect(screen.getByText(/Trọng lực \(9\.81 m\/s²\)/)).toBeTruthy();
    expect(screen.getByText(/Tốc độ quay \(1\.0×\)/)).toBeTruthy();
  });

  it('41. populates accurate NASA surface gravity (m/s²) and retrograde flags across all 25 celestial bodies', () => {
    for (const body of CELESTIAL_BODIES) {
      expect(Number.isFinite(body.gravityMs2)).toBe(true);
      expect(body.gravityMs2).toBeGreaterThan(0);
    }
    expect(CELESTIAL_BODIES[0].gravityMs2).toBeCloseTo(274.0, 1);
    expect(CELESTIAL_BODIES[3].gravityMs2).toBeCloseTo(9.81, 2);
    expect(CELESTIAL_BODIES[4].gravityMs2).toBeCloseTo(1.62, 2);
    expect(CELESTIAL_BODIES[5].gravityMs2).toBeCloseTo(3.72, 2);
    expect(CELESTIAL_BODIES[6].gravityMs2).toBeCloseTo(24.79, 2);
    expect(CELESTIAL_BODIES[7].gravityMs2).toBeCloseTo(10.44, 2);
    expect(CELESTIAL_BODIES[2].retrograde).toBe(true);
    expect(CELESTIAL_BODIES[8].retrograde).toBe(true);
    expect(CELESTIAL_BODIES[10].retrograde).toBe(true);
    expect(CELESTIAL_BODIES[19].retrograde).toBe(true);
    expect(CELESTIAL_BODIES[3].retrograde).toBeFalsy();
  });

  it('42. uses seamless dual-grid cube-free craterCell fade with zero hard step borders or reversed smoothstep', () => {
    expect(PHYSICS_BOX_SOURCE).toContain('float craterCell(vec3 q)');
    expect(PHYSICS_BOX_SOURCE).toContain('1.0 - smoothstep(0.32, 0.49, edge)');
    const craterCellBlock = PHYSICS_BOX_SOURCE.match(/float craterCell\(vec3 q\)[\s\S]*?\n\s*}/);
    expect(craterCellBlock).toBeTruthy();
    expect(craterCellBlock?.[0]).not.toMatch(/\bstep\s*\(/);
    expect(craterCellBlock?.[0]).not.toMatch(/for\s*\(/);
  });

  it('43. equips Moon and Mercury with real NASA equirectangular textures and seamless procedural fallbacks (maria, Tycho rays, Caloris)', () => {
    expect(PHYSICS_BOX_SOURCE).toContain('MOON_TEXTURE_URLS');
    expect(PHYSICS_BOX_SOURCE).toContain('moon_1024.jpg');
    expect(PHYSICS_BOX_SOURCE).toContain('MERCURY_TEXTURE_URLS');
    expect(PHYSICS_BOX_SOURCE).toContain('2k_mercury.jpg');
    expect(PHYSICS_BOX_SOURCE).toContain('proceduralMoon');
    expect(PHYSICS_BOX_SOURCE).toContain('proceduralMercury');
    expect(PHYSICS_BOX_SOURCE).toContain('imbrium');
    expect(PHYSICS_BOX_SOURCE).toContain('tychoGlow');
    expect(PHYSICS_BOX_SOURCE).toContain('caloris');
    expect(PHYSICS_BOX_SOURCE).toContain('texCache');
  });

  it('44. removes the catalog dropdown completely across all simulation types and hides 100 Định lí outside theorem_lab', async () => {
    expect(PHYSICS_BOX_SOURCE).not.toContain('aria-label="Chọn mô phỏng vật lý"');
    expect(PHYSICS_BOX_SOURCE).not.toContain('groupedCatalog');

    const pendulumMd = '```physics\n{"type":"pendulum","title":"Con lắc đơn"}\n```';
    render(<MarkdownRenderer content={pendulumMd} />);
    expect((await screen.findAllByText('Con lắc đơn', undefined, { timeout: 4000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: '100 Định lí' })).toBeNull();
    cleanup();

    const blackholeMd = '```physics\n{"type":"blackhole","title":"Hố đen Gargantua"}\n```';
    render(<MarkdownRenderer content={blackholeMd} />);
    expect((await screen.findAllByText(/Gargantua/i, undefined, { timeout: 4000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: '100 Định lí' })).toBeNull();
    cleanup();

    const theoremMd = '```physics\n{"type":"theorem_lab","title":"Định lí Vật lý"}\n```';
    render(<MarkdownRenderer content={theoremMd} />);
    expect((await screen.findAllByText('Định lí Vật lý', undefined, { timeout: 4000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getAllByRole('button', { name: '100 Định lí' }).length).toBeGreaterThanOrEqual(1);
  });

  it('45. includes all 8 Solar System planets plus Sun and Pluto in exact NASA orbital order', () => {
    const solar = createSolarSystemBodies('solar');
    expect(solar.map((b) => b.name)).toEqual([
      'Mặt Trời',
      'Thủy',
      'Kim',
      'Trái Đất',
      'Hỏa',
      'Mộc',
      'Thổ',
      'Thiên Vương',
      'Hải Vương',
      'Diêm Vương',
    ]);
    expect(solar.map((b) => b.visualId)).toEqual([0, 1, 2, 3, 5, 6, 7, 8, 9, 10]);
    for (let i = 1; i < solar.length; i++) {
      const rPrev = Math.hypot(solar[i - 1].x, solar[i - 1].y);
      const rCurr = Math.hypot(solar[i].x, solar[i].y);
      expect(rCurr).toBeGreaterThan(rPrev);
    }
    // Saturn and Uranus both flagged with rings; retrograde planets match NASA tilt > 90 deg
    expect(solar[6].ring).toBe(true);
    expect(solar[7].ring).toBe(true);
    expect((solar[2].tilt ?? 0) > Math.PI / 2).toBe(true); // Venus
    expect((solar[7].tilt ?? 0) > Math.PI / 2).toBe(true); // Uranus
    expect((solar[9].tilt ?? 0) > Math.PI / 2).toBe(true); // Pluto
  });

  it('46. keeps all 10 Solar System bodies gravitationally stable over 400 Keplerian steps', () => {
    let bodies = createSolarSystemBodies('solar');
    const initialRadii = bodies.map((b) => Math.hypot(b.x, b.y));
    for (let step = 0; step < 400; step++) {
      bodies = stepOrbitalBodies(bodies, 0.02, 1200, 10);
    }
    bodies.forEach((b, i) => {
      expect(Number.isFinite(b.x)).toBe(true);
      expect(Number.isFinite(b.y)).toBe(true);
      if (i > 0) {
        const r = Math.hypot(b.x, b.y);
        expect(r).toBeGreaterThan(initialRadii[i] * 0.5);
        expect(r).toBeLessThan(initialRadii[i] * 1.6);
      }
    });
  });

  it('47. resolveOrbitalBodyVisualId maps Vietnamese/English names accurately and returns null for comets', () => {
    expect(resolveOrbitalBodyVisualId({ name: 'Mặt Trời' })).toBe(0);
    expect(resolveOrbitalBodyVisualId({ name: 'Thủy' })).toBe(1);
    expect(resolveOrbitalBodyVisualId({ name: 'Kim' })).toBe(2);
    expect(resolveOrbitalBodyVisualId({ name: 'Trái Đất' })).toBe(3);
    expect(resolveOrbitalBodyVisualId({ name: 'Mặt Trăng' })).toBe(4);
    expect(resolveOrbitalBodyVisualId({ name: 'Hỏa' })).toBe(5);
    expect(resolveOrbitalBodyVisualId({ name: 'Mộc' })).toBe(6);
    expect(resolveOrbitalBodyVisualId({ name: 'Thổ' })).toBe(7);
    expect(resolveOrbitalBodyVisualId({ name: 'Thiên Vương' })).toBe(8);
    expect(resolveOrbitalBodyVisualId({ name: 'Hải Vương' })).toBe(9);
    expect(resolveOrbitalBodyVisualId({ name: 'Diêm Vương' })).toBe(10);
    expect(resolveOrbitalBodyVisualId({ name: 'Sao chổi' })).toBeNull();
    expect(resolveOrbitalBodyVisualId({ name: 'Hành tinh P1', visualId: 6 })).toBe(6);
  });

  it('48. drawSolarSystemBody2D renders planet-specific details for all 11 bodies (Sun through Pluto + Moon)', () => {
    const makeMockCtx = () => {
      const counts: Record<string, number> = {};
      const bump = (k: string) => {
        counts[k] = (counts[k] ?? 0) + 1;
      };
      const grad = { addColorStop: () => {} };
      const ctx = {
        save: () => bump('save'),
        restore: () => bump('restore'),
        translate: () => bump('translate'),
        rotate: () => bump('rotate'),
        beginPath: () => bump('beginPath'),
        closePath: () => bump('closePath'),
        arc: () => bump('arc'),
        ellipse: () => bump('ellipse'),
        clip: () => bump('clip'),
        fill: () => bump('fill'),
        stroke: () => bump('stroke'),
        fillRect: () => bump('fillRect'),
        moveTo: () => bump('moveTo'),
        lineTo: () => bump('lineTo'),
        quadraticCurveTo: () => bump('quadraticCurveTo'),
        createRadialGradient: () => {
          bump('radialGradient');
          return grad;
        },
        createLinearGradient: () => grad,
        drawImage: () => bump('drawImage'),
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        globalAlpha: 1,
      };
      return { ctx: ctx as unknown as CanvasRenderingContext2D, counts };
    };

    for (let id = 0; id <= 10; id++) {
      const { ctx, counts } = makeMockCtx();
      drawSolarSystemBody2D(ctx, id, 120, 120, 14, 1.5, { sunX: 40, sunY: 120, tilt: 0.4 });
      expect(counts.arc ?? 0).toBeGreaterThanOrEqual(1);
      if (id === 7) {
        // Saturn multi-layered back + front rings + Cassini gap + planet shadow
        expect(counts.ellipse ?? 0).toBeGreaterThanOrEqual(9);
      }
      if (id === 8) {
        // Uranus thin back + front tilted rings
        expect(counts.ellipse ?? 0).toBeGreaterThanOrEqual(4);
      }
      if (id === 9) {
        // Neptune Great Dark Spot + methane cloud streaks
        expect(counts.ellipse ?? 0).toBeGreaterThanOrEqual(1);
        expect(counts.moveTo ?? 0).toBeGreaterThanOrEqual(2);
      }
      if (id === 6 || id === 5 || id === 4 || id === 10) {
        // Jupiter Great Red Spot, Mars polar caps, Moon maria, Pluto regions
        expect(counts.ellipse ?? 0).toBeGreaterThanOrEqual(2);
      }
    }
    expect(PHYSICS_BOX_SOURCE).toContain('drawSolarSystemBody2D(ctx, 4, mx, my');
  });

  it('49. solar_system UI shows preset tabs and minimalist controls without catalog dropdown or 100 Định lí', async () => {
    const solarMd = '```physics\n{"type":"solar_system","title":"Hệ Mặt Trời"}\n```';
    render(<MarkdownRenderer content={solarMd} />);
    expect((await screen.findAllByText('Hệ Mặt Trời', undefined, { timeout: 4000 })).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Hệ Mặt Trời' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Trái Đất – Mặt Trăng' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hệ Sao Đôi' })).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('button', { name: '100 Định lí' })).toBeNull();
  });

  it('50. routes Solar System orbital prompts to solar_system and defaults showGrid to false', () => {
    const orbitPrompts = [
      'vẽ hệ mặt trời',
      'vẽ cái hệ mặt trời',
      'vẽ cái hệ mặt trời là vẽ mấy cái hành tinh xong nó xoay quanh mtr á',
      'mô phỏng các hành tinh quay quanh mặt trời',
      'vẽ solar system',
      've he mat troi',
    ];
    for (const p of orbitPrompts) {
      expect(isSolarSystemOrbitPrompt(p)).toBe(true);
      expect(resolvePhysicsSimType(undefined, p)).toBe('solar_system');
      const cfg = parsePhysicsSimConfig(JSON.stringify({ type: 'solar_system', title: 'Hệ Mặt Trời' }));
      expect(cfg.type).toBe('solar_system');
      expect(cfg.planetaryPreset).toBe('solar');
      expect(cfg.showGrid).toBe(false);
    }
    // Keep explicit explicit showGrid: true override working
    const withGrid = parsePhysicsSimConfig(JSON.stringify({ type: 'solar_system', showGrid: true }));
    expect(withGrid.showGrid).toBe(true);
    // Keep list-of-planets prompt routed to planets_3d
    expect(isSolarSystemOrbitPrompt('vẽ các hành tinh trong hệ mặt trời')).toBe(false);
    expect(resolvePhysicsSimType(undefined, 'vẽ các hành tinh trong hệ mặt trời')).toBe('planets_3d');
  });

  it('51. matches partial/missing Vietnamese accents and slang like "trai đất" and "mtr"', () => {
    expect(isCelestialDrawOrSimPrompt('vẽ tôi trai đất')).toBe(true);
    expect(isCelestialDrawOrSimPrompt('vẽ mat trời')).toBe(true);
    expect(isCelestialDrawOrSimPrompt('vẽ sao thô')).toBe(true);
    expect(isCelestialDrawOrSimPrompt('vẽ sao thuy')).toBe(true);
    expect(isCelestialDrawOrSimPrompt('vẽ he mat troi')).toBe(true);
    expect(isCelestialDrawOrSimPrompt('vẽ mtr')).toBe(true);

    expect(resolveCelestialBodyId('trai đất')).toBe(3);
    expect(resolveCelestialBodyId('mat trời')).toBe(0);
    expect(resolveCelestialBodyId('mtr')).toBe(0);
    expect(resolveCelestialBodyId('sao thô')).toBe(7);
    expect(resolveCelestialBodyId('sao thuy')).toBe(1);

    expect(resolveCelestialBodyIds('vẽ tôi trai đất')).toEqual([3]);
    expect(resolveCelestialBodyIds('vẽ mtr và trai đất')).toEqual([0, 3]);
    expect(resolveCelestialBodyIds('vẽ sao thuy và sao thô')).toEqual([1, 7]);
    expect(resolvePhysicsSimType(undefined, 'vẽ tôi trai đất')).toBe('planets_3d');
    expect(resolvePhysicsSimType(undefined, 'vẽ mtr')).toBe('planets_3d');
  });

  it('52. prevents false substring matches on short celestial aliases like mtr/sun/io', () => {
    expect(isCelestialDrawOrSimPrompt('tính symmetry của phương trình')).toBe(false);
    expect(isCelestialDrawOrSimPrompt('so sánh samsung và iphone')).toBe(false);
    expect(isCelestialDrawOrSimPrompt('tối ưu input/output studio')).toBe(false);
    expect(classifyImplicitVisualIntent('vẽ tôi trai đất').reason).toBe('explicit_physics_or_blackhole');
    expect(classifyImplicitVisualIntent('vẽ cái hệ mặt trời là vẽ mấy cái hành tinh xong nó xoay quanh mtr á').reason).toBe('explicit_physics_or_blackhole');
  });

  it('53. masterBrainService has deterministic solar_system/planets_3d fallback and neuralBridge distinguishes both', () => {
    expect(MASTER_BRAIN_SOURCE).toContain('isSolarSystemOrbitPrompt(visualSourceText)');
    expect(MASTER_BRAIN_SOURCE).toContain('isCelestialDrawOrSimPrompt(visualSourceText)');
    expect(MASTER_BRAIN_SOURCE).toContain("type: 'solar_system'");
    expect(MASTER_BRAIN_SOURCE).toContain("type: 'planets_3d'");
    expect(MASTER_BRAIN_SOURCE).toContain('showGrid: false');
    expect(NEURAL_BRIDGE_SOURCE).toContain('{"type":"solar_system","title":"Hệ Mặt Trời","planetaryPreset":"solar","showGrid":false}');
    expect(NEURAL_BRIDGE_SOURCE).toContain('{"type":"planets_3d","title":"Trái Đất 3D","bodies":["earth"]}');
  });

  it('54. matchCatalogPhysicsSimType matches built-in simulations (with or without accents) and returns null for non-catalog prompts', () => {
    expect(hasDrawOrSimVerb('vẽ hố đen')).toBe(true);
    expect(hasDrawOrSimVerb('mô phỏng con lắc kép')).toBe(true);
    expect(hasDrawOrSimVerb('mo phong roi tu do')).toBe(true);
    expect(hasDrawOrSimVerb('cuộc sống hôm nay thế nào')).toBe(false);

    expect(matchCatalogPhysicsSimType(undefined, 'vẽ ho den')).toBe('blackhole');
    expect(matchCatalogPhysicsSimType(undefined, 'mô phỏng con lắc kép')).toBe('pendulum');
    expect(matchCatalogPhysicsSimType(undefined, 'mo phong roi tu do')).toBe('free_fall');
    expect(matchCatalogPhysicsSimType(undefined, 've nem xien')).toBe('projectile');
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ nam châm từ trường')).toBe('magnetic_field');
    expect(matchCatalogPhysicsSimType(undefined, 'mo phong phan hach hat nhan')).toBe('nuclear_fission');
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ sóng cơ giao thoa')).toBe('wave');
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ redstone minecraft')).toBe('redstone_3d');
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ máy gia tốc hạt lhc')).toBe('particle_accelerator');

    // Must NOT hijack non-catalog drawings/questions into 'incline' or 'wave'
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ con mèo')).toBeNull();
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ biểu đồ doanh thu')).toBeNull();
    expect(matchCatalogPhysicsSimType(undefined, 'vẽ hình tròn 2d')).toBeNull();
    expect(matchCatalogPhysicsSimType(undefined, 'cuộc sống của bạn thế nào')).toBeNull();
  });

  it('55. black hole simulations always default to visual viewMode unless grid/split is explicitly requested', () => {
    const visualPrompts = [
      'vẽ hố đen',
      'vẽ hố đen gargantua',
      'mô phỏng hố đen bẻ cong không thời gian',
      'vẽ hố đen với ánh sáng bị kéo giãn và dịch chuyển đỏ',
      'vẽ hố đen spaghettification',
      '{"type":"blackhole","preset":"m87","title":"M87*"}',
      '{"type":"blackhole","preset":"interstellar","lightStretch":true}',
    ];
    for (const p of visualPrompts) {
      const cfg = parsePhysicsSimConfig(p);
      expect(cfg.type).toBe('blackhole');
      expect(cfg.viewMode).toBe('visual');
    }

    // Explicit grid / Earth-on-grid / empty well / split remain respected
    expect(parsePhysicsSimConfig('{"type":"blackhole","preset":"phoenix_a","viewMode":"grid"}').viewMode).toBe('grid');
    expect(parsePhysicsSimConfig('{"type":"blackhole","preset":"sgr_a","viewMode":"split"}').viewMode).toBe('split');
    expect(parsePhysicsSimConfig('mô phỏng Trái Đất bẻ cong lưới không thời gian').viewMode).toBe('grid');
    expect(parsePhysicsSimConfig('lưới không thời gian ẩn thiên thể mô phỏng ánh sáng bị kéo giãn').viewMode).toBe('grid');
  });

  it('56. masterBrainService checks the whole simulation catalog on draw/sim verbs and defaults blackhole fallback to visual', () => {
    expect(MASTER_BRAIN_SOURCE).toContain('hasDrawOrSimVerb(visualSourceText)');
    expect(MASTER_BRAIN_SOURCE).toContain('matchCatalogPhysicsSimType(undefined, visualSourceText)');
    expect(MASTER_BRAIN_SOURCE).toContain("viewMode: explicitGrid ? 'grid' : 'visual'");
    expect(NEURAL_BRIDGE_SOURCE).toContain('mặc định LUÔN là \\`"viewMode":"visual"\\`');
  });
});
