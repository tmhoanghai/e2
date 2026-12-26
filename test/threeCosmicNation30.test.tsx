// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import {
  detectCosmicOrNationScene,
  generateSpiralGalaxyBuffers,
  generateUniverseCosmicWebData,
  getNationPresetData,
  parseModel3DPayload,
  type NationPresetKey,
} from '../src/lib/model3dEngine';
import { classifyImplicitVisualIntent } from '../src/lib/neuralBridge';
import { buildDrawPrompt } from '../src/lib/physicsSimHelpers';
import Model3DPanel from '../src/components/Model3DPanel';

afterEach(() => {
  cleanup();
});

const UNSAFE_REGEX_PATTERNS = [
  { name: 'lookbehind positive', re: /\(\?<=/ },
  { name: 'lookbehind negative', re: /\(\?<!/ },
  { name: 'named capture group', re: /\(\?<[A-Za-z_][A-Za-z0-9_]*>/ },
  { name: 'named backreference', re: /\\k<[A-Za-z_][A-Za-z0-9_]*>/ },
];

function collectSrcFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSrcFiles(full));
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs|css|json)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Three.js Cosmic & Nation 3D Simulations (30 Tests)', () => {
  // 1-9: Detection
  it('T01: detects Vietnamese "dải ngân hà" as galaxy_3d milky_way', () => {
    const d = detectCosmicOrNationScene('mô phỏng 3d dải ngân hà chân thực');
    expect(d?.category).toBe('galaxy_3d');
    expect(d?.spec.galaxy3d?.variant).toBe('milky_way');
  });

  it('T02: handles common typo "giải ngân hà" as galaxy_3d milky_way', () => {
    const d = detectCosmicOrNationScene('vẽ giải ngân hà 3d bằng three.js');
    expect(d?.category).toBe('galaxy_3d');
    expect(d?.spec.galaxy3d?.variant).toBe('milky_way');
  });

  it('T03: detects Andromeda M31 variant', () => {
    const d = detectCosmicOrNationScene('3d galaxy andromeda M31');
    expect(d?.category).toBe('galaxy_3d');
    expect(d?.spec.galaxy3d?.variant).toBe('andromeda');
  });

  it('T04: detects Ring galaxy variant', () => {
    const d = detectCosmicOrNationScene('thiên hà vành 3d ring galaxy');
    expect(d?.category).toBe('galaxy_3d');
    expect(d?.spec.galaxy3d?.variant).toBe('ring');
  });

  it('T05: detects Elliptical galaxy variant', () => {
    const d = detectCosmicOrNationScene('mô phỏng thiên hà elip elliptical galaxy');
    expect(d?.category).toBe('galaxy_3d');
    expect(d?.spec.galaxy3d?.variant).toBe('elliptical');
  });

  it('T06: detects universe / cosmic web prompts as universe_3d', () => {
    const d = detectCosmicOrNationScene('mô phỏng vũ trụ và mạng vũ trụ cosmic web 3d');
    expect(d?.category).toBe('universe_3d');
    expect(d?.spec.universe3d?.showFilaments).toBe(true);
  });

  it('T07: detects Vietnam nation diorama prompt', () => {
    const d = detectCosmicOrNationScene('mô phỏng 3d quốc gia Việt Nam');
    expect(d?.category).toBe('nation_3d');
    expect(d?.spec.nation3d?.countryKey).toBe('vietnam');
  });

  it('T08: detects globe view style for world / địa cầu prompts', () => {
    const d = detectCosmicOrNationScene('mô phỏng 3d địa cầu thế giới');
    expect(d?.category).toBe('nation_3d');
    expect(d?.spec.nation3d?.viewStyle).toBe('globe');
  });

  it('T09: excludes black hole & solar system from cosmic/nation detector', () => {
    expect(detectCosmicOrNationScene('mô phỏng hố đen gargantua 3d')).toBeNull();
    expect(detectCosmicOrNationScene('mô phỏng hệ mặt trời 3d')).toBeNull();
  });

  // 10-12: Payload parsing
  it('T10: parseModel3DPayload parses plain text galaxy prompt', () => {
    const spec = parseModel3DPayload('dải ngân hà');
    expect(spec.category).toBe('galaxy_3d');
    expect(spec.galaxy3d).toBeDefined();
  });

  it('T11: parseModel3DPayload parses JSON universe_3d payload', () => {
    const spec = parseModel3DPayload(
      JSON.stringify({
        title: 'Cosmic Web',
        category: 'universe_3d',
        universe3d: {
          galaxyCount: 220,
          clusterCount: 8,
          expansionScale: 1.2,
          cosmicAgeGyr: 13.8,
          showFilaments: true,
          showBackgroundStars: true,
          accentColor: '#60a5fa',
        },
      })
    );
    expect(spec.category).toBe('universe_3d');
    expect(spec.universe3d?.expansionScale).toBeCloseTo(1.2, 2);
  });

  it('T12: parseModel3DPayload parses JSON nation_3d globe payload', () => {
    const spec = parseModel3DPayload(
      JSON.stringify({
        title: 'Japan Globe',
        category: 'nation_3d',
        nation3d: {
          countryKey: 'japan',
          countryName: 'Nhật Bản',
          viewStyle: 'globe',
          elevationScale: 1.1,
          cityDensity: 1.2,
          showRoutes: true,
          showOcean: true,
          primaryColor: '#ef4444',
          terrainColor: '#3f7c54',
          oceanColor: '#0c4a6e',
        },
      })
    );
    expect(spec.category).toBe('nation_3d');
    expect(spec.nation3d?.countryKey).toBe('japan');
    expect(spec.nation3d?.viewStyle).toBe('globe');
  });

  // 13-17: Spiral galaxy generator (incl. GLSL phases buffer)
  it('T13: generateSpiralGalaxyBuffers is deterministic for the same seed', () => {
    const spec = {
      variant: 'milky_way' as const,
      starCount: 1500,
      arms: 4,
      radius: 6,
      spin: 1.5,
      rotationSpeed: 0.2,
      coreColor: '#fff6da',
      innerColor: '#7dd3fc',
      outerColor: '#818cf8',
      showDustLanes: true,
      showSolarMarker: true,
    };
    const a = generateSpiralGalaxyBuffers(spec, 42);
    const b = generateSpiralGalaxyBuffers(spec, 42);
    expect(a.positions[0]).toBe(b.positions[0]);
    expect(a.phases[10]).toBe(b.phases[10]);
  });

  it('T14: generateSpiralGalaxyBuffers clamps starCount minimum to >= 800', () => {
    const res = generateSpiralGalaxyBuffers(
      {
        variant: 'milky_way',
        starCount: 100,
        arms: 4,
        radius: 6,
        spin: 1.5,
        rotationSpeed: 0.2,
        coreColor: '#fff',
        innerColor: '#0af',
        outerColor: '#66f',
        showDustLanes: true,
        showSolarMarker: true,
      },
      7
    );
    expect(res.starCount).toBeGreaterThanOrEqual(800);
    expect(res.positions.length).toBe(res.starCount * 3);
  });

  it('T15: generateSpiralGalaxyBuffers produces finite phases buffer for GLSL twinkle', () => {
    const res = generateSpiralGalaxyBuffers(
      {
        variant: 'andromeda',
        starCount: 1200,
        arms: 3,
        radius: 6,
        spin: 1.4,
        rotationSpeed: 0.2,
        coreColor: '#fff',
        innerColor: '#9cf',
        outerColor: '#88f',
        showDustLanes: true,
        showSolarMarker: false,
      },
      19
    );
    expect(res.phases).toBeInstanceOf(Float32Array);
    expect(res.phases.length).toBe(res.starCount);
    for (let i = 0; i < res.phases.length; i++) {
      expect(Number.isFinite(res.phases[i])).toBe(true);
    }
  });

  it('T16: generateSpiralGalaxyBuffers respects showDustLanes toggle', () => {
    const base = {
      variant: 'milky_way' as const,
      starCount: 1000,
      arms: 4,
      radius: 6,
      spin: 1.5,
      rotationSpeed: 0.2,
      coreColor: '#fff',
      innerColor: '#7dd3fc',
      outerColor: '#818cf8',
      showSolarMarker: true,
    };
    const withDust = generateSpiralGalaxyBuffers({ ...base, showDustLanes: true }, 42);
    const noDust = generateSpiralGalaxyBuffers({ ...base, showDustLanes: false }, 42);
    expect(withDust.dustCount).toBeGreaterThan(0);
    expect(noDust.dustCount).toBe(0);
    expect(noDust.dustPositions.length).toBe(0);
  });

  it('T17: generateSpiralGalaxyBuffers includes nebulae and halo stars', () => {
    const res = generateSpiralGalaxyBuffers(
      {
        variant: 'milky_way',
        starCount: 1200,
        arms: 4,
        radius: 6,
        spin: 1.5,
        rotationSpeed: 0.2,
        coreColor: '#fff',
        innerColor: '#7dd3fc',
        outerColor: '#818cf8',
        showDustLanes: true,
        showSolarMarker: true,
      },
      5
    );
    expect(res.nebulaCount).toBeGreaterThan(0);
    expect(res.haloCount).toBe(900);
    expect(res.haloPositions.length).toBe(900 * 3);
  });

  // 18-20: Universe cosmic web generator
  it('T18: generateUniverseCosmicWebData emits curved filaments when enabled', () => {
    const data = generateUniverseCosmicWebData(
      {
        galaxyCount: 180,
        clusterCount: 7,
        expansionScale: 1,
        cosmicAgeGyr: 13.8,
        showFilaments: true,
        showBackgroundStars: true,
        accentColor: '#60a5fa',
      },
      108
    );
    expect(data.clusters.length).toBe(7);
    expect(data.galaxies.length).toBe(180);
    expect(data.filamentSegments.length).toBeGreaterThan(0);
    expect(data.filamentSegments.length % 6).toBe(0);
  });

  it('T19: generateUniverseCosmicWebData emits zero filament floats when showFilaments=false', () => {
    const data = generateUniverseCosmicWebData(
      {
        galaxyCount: 120,
        clusterCount: 6,
        expansionScale: 1,
        cosmicAgeGyr: 13.8,
        showFilaments: false,
        showBackgroundStars: false,
        accentColor: '#60a5fa',
      },
      108
    );
    expect(data.filamentSegments.length).toBe(0);
    expect(data.filamentColors.length).toBe(0);
    expect(data.bgStarPositions.length).toBe(0);
  });

  it('T20: generateUniverseCosmicWebData produces finite coordinates & scales', () => {
    const data = generateUniverseCosmicWebData(
      {
        galaxyCount: 90,
        clusterCount: 5,
        expansionScale: 1.0,
        cosmicAgeGyr: 13.8,
        showFilaments: true,
        showBackgroundStars: true,
        accentColor: '#60a5fa',
      },
      33
    );
    for (const g of data.galaxies) {
      expect(Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.z)).toBe(true);
      expect(g.scale).toBeGreaterThan(0.3);
      expect(g.scale).toBeLessThan(2.0);
    }
  });

  // 21-23: Nation presets
  it('T21: getNationPresetData returns valid geometry for all 7 presets + custom', () => {
    const keys: NationPresetKey[] = ['vietnam', 'japan', 'usa', 'france', 'korea', 'china', 'world', 'custom'];
    for (const k of keys) {
      const p = getNationPresetData(k, 'Testland');
      expect(p.outline.length).toBeGreaterThanOrEqual(3);
      expect(p.cities.length).toBeGreaterThanOrEqual(1);
      if (k !== 'world') {
        expect(p.mountains.length).toBeGreaterThanOrEqual(1);
      }
      for (const [ia, ib] of p.routes) {
        expect(ia).toBeGreaterThanOrEqual(0);
        expect(ia).toBeLessThan(p.cities.length);
        expect(ib).toBeGreaterThanOrEqual(0);
        expect(ib).toBeLessThan(p.cities.length);
      }
    }
  });

  it('T22: Vietnam preset includes sovereign archipelagos / islands', () => {
    const vn = getNationPresetData('vietnam');
    expect(vn.islands.length).toBeGreaterThanOrEqual(3);
  });

  it('T23: custom nation preset extracts custom country name', () => {
    const d = detectCosmicOrNationScene('mô phỏng 3d quốc gia Brazil');
    expect(d?.category).toBe('nation_3d');
    expect(d?.spec.nation3d?.countryName.toLowerCase()).toContain('brazil');
  });

  // 24-27: Neural routing & draw prompts
  it('T24: classifyImplicitVisualIntent prefers 3D model for "giải ngân hà"', () => {
    const intent = classifyImplicitVisualIntent('vẽ 3d giải ngân hà chân thực');
    expect(intent.preferModel3D).toBe(true);
  });

  it('T25: classifyImplicitVisualIntent handles accented Vietnamese boundaries ("vũ trụ")', () => {
    const intent = classifyImplicitVisualIntent('mô phỏng 3d vũ trụ');
    expect(intent.preferModel3D).toBe(true);
  });

  it('T26: classifyImplicitVisualIntent prefers 3D model for "quốc gia việt nam"', () => {
    const intent = classifyImplicitVisualIntent('mô phỏng 3d quốc gia việt nam');
    expect(intent.preferModel3D).toBe(true);
  });

  it('T27: buildDrawPrompt handles galaxy, universe, and Vietnam nation targets', () => {
    expect(buildDrawPrompt('3d dải ngân hà').toLowerCase()).toMatch(/ngân hà|galaxy/);
    expect(buildDrawPrompt('3d vũ trụ').toLowerCase()).toMatch(/vũ trụ|universe/);
    expect(buildDrawPrompt('3d quốc gia việt nam').toLowerCase()).toMatch(/việt nam|vietnam/);
  });

  // 28: Model3DPanel smoke + collapsible dock toggle + no star icon + no Image->3D blob button
  it('T28: Model3DPanel renders galaxy_3d without star icon, without Image->3D blob tool, and toggles dock', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container, getByRole, queryByText } = render(<Model3DPanel config="mô phỏng dải ngân hà" />);
    const toggleBtn = getByRole('button', { name: /Điều khiển ngân hà/i });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(queryByText('Andromeda')).not.toBeNull();
    expect(container.querySelector('input[type="file"][accept="image/*"]')).toBeNull();
    expect(queryByText(/Ảnh → 3D|Img → 3D/i)).toBeNull();
    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(queryByText('Andromeda')).toBeNull();

    const panelSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Model3DPanel.tsx'), 'utf8');
    expect(/\bSparkles\b/.test(panelSrc)).toBe(false);
    expect(/AdditiveBlending/.test(panelSrc)).toBe(false);
    expect(/const isShowingImage3D = false;/.test(panelSrc)).toBe(true);
    errSpy.mockRestore();
  });

  // 29: Legacy regex compatibility scan across all 5 touched source files
  it('T29: touched cosmic/nation 3D files contain zero lookbehind or named regex groups', () => {
    const files = [
      'src/lib/model3dEngine.ts',
      'src/components/Model3DPanel.tsx',
      'src/lib/neuralBridge.ts',
      'src/masterBrainService.ts',
      'src/lib/physicsSimHelpers.ts',
    ];
    for (const rel of files) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      for (const pat of UNSAFE_REGEX_PATTERNS) {
        expect(pat.re.test(content), `${rel} matched ${pat.name}`).toBe(false);
      }
    }
  });

  // 30: src/ strictly 98 files invariant
  it('T30: src/ directory remains strictly 98 files', () => {
    const files = collectSrcFiles(path.resolve(process.cwd(), 'src'));
    expect(files.length).toBe(98);
  });
});
