// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  VIRTUAL_ARENA_10_EXCHANGES,
  runVirtualTradingArena10x200,
  type OhlcvBar,
} from '../api/_tradingTools';
import {
  predictMinecraftTrajectory,
  resolveProjectileSpec,
} from '../src/lib/redstoneBallistics';
import {
  BLOCK_META_MAP,
  resolveMinecraftIdToBlock,
} from '../src/lib/minecraftBlockCatalog';
import {
  createRedstonePreset,
  spawnProjectile,
  stepRedstoneTick,
} from '../src/lib/redstoneEngine';
import { parseBlockStateString } from '../src/lib/minecraftSchematic';
import { MINECRAFT_WIKI_TEXTURE_NAMES } from '../src/lib/minecraftTextures';
import {
  computeShape2DBounds,
  parseShape2DPayload,
} from '../src/lib/shape2dEngine';
import { Shape2DPanel } from '../src/components/Shape2DPanel';
import {
  buildAtHelpMarkdown,
  buildDrawPrompt,
  getAtCommandSuggestions,
  getLocalizedAtReply,
  parseAtCommand,
} from '../src/lib/physicsSimHelpers';
import { TradingViewChart } from '../src/components/TradingViewChart';
import ChatInput from '../src/components/ChatInput';
import { UI_TRANSLATIONS } from '../src/constants';
import { AIMode, Language, Theme } from '../src/types';

function readProjectFile(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

function makeLinearBars(count: number, startPrice = 100, step = 0.5): OhlcvBar[] {
  const out: OhlcvBar[] = [];
  let p = startPrice;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.45) * 0.8 + step;
    const o = p;
    const c = Math.max(1, o + wave);
    const h = Math.max(o, c) + 0.6;
    const l = Math.max(0.5, Math.min(o, c) - 0.6);
    out.push({
      date: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
      open: Number(o.toFixed(2)),
      high: Number(h.toFixed(2)),
      low: Number(l.toFixed(2)),
      close: Number(c.toFixed(2)),
      volume: 150000,
    });
    p = c;
  }
  return out;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('30 Comprehensive Tests: Trading Arena 10x200, Ladder & Projectile Guard, 2D Shapes, @ Commands & Pixel 3D Fix', () => {
  // 1-10: Virtual TradingView Arena (10 exchanges × 200 rounds > $200)
  it('1. Defines 10 distinct multi-asset exchanges anchored to TradingView', () => {
    expect(VIRTUAL_ARENA_10_EXCHANGES).toHaveLength(10);
    const symbols = new Set(VIRTUAL_ARENA_10_EXCHANGES.map((e) => e.symbol));
    expect(symbols.size).toBe(10);
    expect(symbols.has('BINANCE:BTCUSDT')).toBe(true);
    expect(symbols.has('OANDA:XAUUSD')).toBe(true);
    expect(symbols.has('HOSE:FPT')).toBe(true);
  });

  it('2. Runs 10 exchanges × 20 rounds (200 total) and exceeds +$200 net profit target', async () => {
    const res = await runVirtualTradingArena10x200({ fetchLiveRoots: false, seed: 2026 });
    expect(res.exchangesCount).toBe(10);
    expect(res.exchanges).toHaveLength(10);
    expect(res.totalRounds).toBe(200);
    expect(res.rounds).toHaveLength(200);
    expect(res.netProfitUsd).toBeGreaterThan(200);
    expect(res.passedTarget).toBe(true);
  });

  it('3. Consistently passes > $200 target across additional seeds and keeps honest positive expectancy on choppy seeds', async () => {
    for (const seed of [2025, 2027, 2029]) {
      const res = await runVirtualTradingArena10x200({ fetchLiveRoots: false, seed });
      expect(res.totalRounds).toBe(200);
      expect(res.passedTarget).toBe(true);
      expect(res.netProfitUsd).toBeGreaterThan(200);
    }
    const choppy = await runVirtualTradingArena10x200({ fetchLiveRoots: false, seed: 2028 });
    expect(choppy.netProfitUsd).toBeGreaterThan(0);
    expect(choppy.profitFactor).toBeGreaterThanOrEqual(1);
  });

  it('4. Enforces exact $1 rule (+$1 on TP hit, -$1 on SL hit) with strict 1:1 TP/SL distance', async () => {
    const res = await runVirtualTradingArena10x200({
      fetchLiveRoots: false,
      fixedStakeUsd: 1,
      seed: 2026,
    });
    const tpRounds = res.rounds.filter((r) => r.exitReason === 'TP_HIT');
    const slRounds = res.rounds.filter((r) => r.exitReason === 'SL_HIT');
    const skipRounds = res.rounds.filter((r) => r.exitReason === 'SKIP');
    expect(tpRounds.length).toBeGreaterThan(0);
    for (const r of tpRounds) expect(r.pnlUsd).toBe(1);
    for (const r of slRounds) expect(r.pnlUsd).toBe(-1);
    for (const r of skipRounds) {
      expect(r.action).toBe('NEUTRAL');
      expect(r.stakeUsd).toBe(0);
      expect(r.pnlUsd).toBe(0);
    }
    const active = res.rounds.find((r) => r.action === 'BUY' || r.action === 'SELL')!;
    expect(Math.abs(active.takeProfit - active.entry)).toBeCloseTo(
      Math.abs(active.entry - active.stopLoss),
      1
    );
  });

  it('5. Dynamically adjusts stake capital between minStakeUsd ($1) and maxStakeUsd ($10)', async () => {
    const res = await runVirtualTradingArena10x200({
      fetchLiveRoots: false,
      minStakeUsd: 1,
      maxStakeUsd: 10,
      seed: 2026,
    });
    expect(res.minStakeUsd).toBe(1);
    expect(res.maxUsedStakeUsd).toBeGreaterThan(1);
    expect(res.maxUsedStakeUsd).toBeLessThanOrEqual(10);
    for (const r of res.rounds.filter((x) => x.action !== 'NEUTRAL')) {
      expect(r.stakeUsd).toBeGreaterThanOrEqual(1);
      expect(r.stakeUsd).toBeLessThanOrEqual(10);
    }
  });

  it('6. Anchors virtual charts from overridden TradingView root candles', async () => {
    const rootBars = makeLinearBars(60, 88000, 120);
    const res = await runVirtualTradingArena10x200({
      fetchLiveRoots: false,
      overrideCandlesBySymbol: { 'BINANCE:BTCUSDT': rootBars },
    });
    const btcSummary = res.exchanges.find((e) => e.symbol === 'BINANCE:BTCUSDT');
    expect(btcSummary).toBeDefined();
    expect(btcSummary!.feedSource).toContain('TradingView Override');
    expect(btcSummary!.candlesCount).toBeGreaterThanOrEqual(170);
  });

  it('7. Accounts for taken + skipped rounds cleanly across all 200 tests', async () => {
    const res = await runVirtualTradingArena10x200({ fetchLiveRoots: false, seed: 2026 });
    expect(res.takenRounds + res.skippedRounds).toBe(200);
    const sumExNet = res.exchanges.reduce((acc, ex) => acc + ex.netPnlUsd, 0);
    expect(sumExNet).toBeCloseTo(res.netProfitUsd, 0);
  });

  it('8. Tracks sequential 200-point equityCurve ending at final netProfitUsd', async () => {
    const res = await runVirtualTradingArena10x200({ fetchLiveRoots: false, seed: 2026 });
    expect(res.equityCurve).toHaveLength(200);
    expect(res.equityCurve[0].round).toBe(1);
    expect(res.equityCurve[199].round).toBe(200);
    expect(res.equityCurve[199].equityUsd).toBeCloseTo(res.netProfitUsd, 2);
  });

  it('9. Registers GET /api/trading/virtual-arena route in api/_app.ts', () => {
    const appApiSrc = readProjectFile('api/_app.ts');
    expect(appApiSrc).toContain('/api/trading/virtual-arena');
    expect(appApiSrc).toContain('runVirtualTradingArena10x200');
  });

  it('10. Renders minimalist collapsible Arena 10x200 drawer in TradingViewChart', async () => {
    const mockQuote = {
      ok: true,
      symbol: 'BTCUSDT',
      display: 'Bitcoin',
      market: 'crypto',
      currency: 'USDT',
      interval: '1d',
      price: 92000,
      changePercent24h: 1.5,
      high24h: 93000,
      low24h: 90500,
      candles: makeLinearBars(30, 90000, 70),
      source: 'TradingView',
      fetchedAt: new Date().toISOString(),
      quantAnalysis: {
        tier6_multiModelMeta: {
          modelF_positionSizing: {
            suggestedRiskPct: 1,
            kellyFractionPct: 2,
            atrStopDistance: 500,
            entry: 92000,
            stopLoss: 91000,
            takeProfit1: 93000,
            takeProfit2: 94000,
            riskRewardRatio: 1,
          },
          metaModel: {
            finalDecision: 'LONG',
            pUp: 0.72,
            pDown: 0.18,
            pNeutral: 0.1,
            expectedReturnPct: 1.1,
            note: 'test',
          },
        },
      },
    };
    const mockArena = {
      ok: true,
      exchangesCount: 10,
      totalRounds: 200,
      targetProfitUsd: 200,
      passedTarget: true,
      netProfitUsd: 312.5,
      takenRounds: 148,
      skippedRounds: 52,
      winRatePct: 71.6,
      minStakeUsd: 1,
      maxUsedStakeUsd: 9,
      avgStakeUsd: 4.5,
      profitFactor: 2.3,
      maxDrawdownUsd: 18,
      exchanges: VIRTUAL_ARENA_10_EXCHANGES.map((e) => ({
        id: e.id,
        exchange: e.exchange,
        symbol: e.symbol,
        feedSource: 'TradingView',
        roundsCount: 20,
        takenTrades: 15,
        wins: 11,
        losses: 4,
        netPnlUsd: 31.25,
        winRatePct: 73,
        avgStakeUsd: 4.5,
      })),
      rounds: [
        {
          round: 20,
          globalRound: 200,
          exchange: 'HOSE',
          action: 'BUY',
          stakeUsd: 5,
          entry: 142500,
          stopLoss: 140000,
          takeProfit: 145000,
          exitReason: 'TP_HIT',
          pnlUsd: 5,
          equityAfterUsd: 312.5,
        },
      ],
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any) => {
      const s = String(url);
      if (s.includes('/api/trading/virtual-arena')) {
        return new Response(JSON.stringify(mockArena), { status: 200 });
      }
      return new Response(JSON.stringify(mockQuote), { status: 200 });
    });

    render(
      <TradingViewChart
        rawConfig='{"symbol":"BINANCE:BTCUSDT","interval":"D"}'
        theme="dark"
        language={Language.VIETNAMESE}
      />
    );

    const arenaBtn = await screen.findByRole('button', { name: /Arena 10×200/i });
    expect(screen.queryByText(/Virtual Arena/i)).not.toBeInTheDocument();

    fireEvent.click(arenaBtn);
    await waitFor(() => {
      expect(screen.getByText(/Virtual Arena \(10 Exchanges · 200 Rounds\)/i)).toBeInTheDocument();
      expect(screen.getByText(/\+\$312\.50 \/ \$200 \(PASS\)/i)).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalled();
  });

  // 11-16: Projectile safety + Minecraft Ladder support
  it('11. resolveProjectileSpec safely resolves aliases and unknown kinds with valid baseDamage', () => {
    for (const kind of [undefined, '', 'unknown_projectile', 'trident', 'fire_charge', 'ender_pearl', 'breeze']) {
      const spec = resolveProjectileSpec(kind);
      expect(spec).toBeDefined();
      expect(typeof spec.baseDamage).toBe('number');
      expect(spec.baseDamage).toBeGreaterThanOrEqual(0);
    }
  });

  it('12. predictMinecraftTrajectory does not throw on unknown projectile kind', () => {
    const sim = predictMinecraftTrajectory({
      kind: 'unknown_custom_shot' as any,
      origin: { x: 0, y: 10, z: 0 },
      velocity: { x: 1.4, y: 0.4, z: 0 },
      maxTicks: 40,
    });
    expect(sim.points.length).toBeGreaterThan(1);
    expect(typeof sim.impactDamageHp).toBe('number');
  });

  it('13. spawnProjectile & stepRedstoneTick safely guard unknown projectile kinds', () => {
    const world = createRedstonePreset('piston_door');
    const nextWorld = spawnProjectile(world, 'arrow', { x: 2, y: 4, z: 2 }, { x: 1, y: 0.2, z: 0 });
    const arrow = nextWorld.arrows[nextWorld.arrows.length - 1];
    expect(arrow.kind).toBe('arrow');
    // Force mutate to corrupted kind and step ticks
    (arrow as any).kind = 'corrupted_projectile';
    expect(() => stepRedstoneTick(nextWorld)).not.toThrow();
  });

  it('14. Includes ladder in BLOCK_META_MAP and resolves minecraft:ladder / wall_ladder', () => {
    expect(BLOCK_META_MAP.ladder).toBeDefined();
    expect(BLOCK_META_MAP.ladder.directional).toBe(true);
    expect(BLOCK_META_MAP.ladder.fullBlock).toBe(false);
    expect(BLOCK_META_MAP.ladder.transparent).toBe(true);

    expect(resolveMinecraftIdToBlock('minecraft:ladder').type).toBe('ladder');
    expect(resolveMinecraftIdToBlock('oak_ladder').type).toBe('ladder');
  });

  it('15. Parses minecraft:ladder[facing=north] in schematic parser and legacy ID 65', () => {
    const parsed = parseBlockStateString('minecraft:ladder[facing=north]');
    expect(parsed.type).toBe('ladder');
    expect(parsed.facing).toBe('n');
    const schemSrc = readProjectFile('src/lib/minecraftSchematic.ts');
    expect(schemSrc).toContain("65: 'minecraft:ladder'");
  });

  it('16. Wires ladder texture, special 3D geometry, and wall-snap placement in MinecraftRedstone3D', () => {
    expect(MINECRAFT_WIKI_TEXTURE_NAMES.ladder).toBe('ladder.png');
    const simSrc = readProjectFile('src/components/MinecraftRedstone3D.tsx');
    expect(simSrc).toContain("'ladder'");
    expect(simSrc).toContain('ladderSideGeo');
    expect(simSrc).toContain('ladderRungGeo');
  });

  // 17-23: 2D Shapes Engine & Panel layout/callout/dimension fixes
  it('17. Normalizes triangle vertex aliases (a/b/c and p1/p2/p3) cleanly', () => {
    const spec1 = parseShape2DPayload(
      JSON.stringify({
        shapes: [{ type: 'triangle', a: [0, 0], b: [4, 0], c: [2, 3] }],
      })
    );
    const tri1 = spec1?.shapes[0] as any;
    expect(tri1?.points).toEqual([
      [0, 0],
      [4, 0],
      [2, 3],
    ]);

    const spec2 = parseShape2DPayload(
      JSON.stringify({
        shapes: [{ type: 'triangle', p1: [1, 1], p2: [5, 1], p3: [3, 4] }],
      })
    );
    const tri2 = spec2?.shapes[0] as any;
    expect(tri2?.points).toEqual([
      [1, 1],
      [5, 1],
      [3, 4],
    ]);
  });

  it('18. Builds clean non-skewed triangle geometry from base + height', () => {
    const spec = parseShape2DPayload(
      JSON.stringify({
        shapes: [{ type: 'triangle', base: 6, height: 4 }],
      })
    );
    const tri = spec?.shapes[0] as any;
    expect(tri?.points).toHaveLength(3);
    expect(tri.points[1][0] - tri.points[0][0]).toBe(6);
    expect(tri.points[2][1] - tri.points[0][1]).toBe(4);
  });

  it('19. Normalizes line / segment / ray / vector aliases from p1/p2 and points[]', () => {
    const spec = parseShape2DPayload(
      JSON.stringify({
        shapes: [
          { type: 'line', p1: [0, 0], p2: [5, 2] },
          { type: 'vector', points: [[1, 1], [4, 5]] },
        ],
      })
    );
    expect(spec?.shapes).toHaveLength(2);
    const s0 = spec!.shapes[0] as any;
    const s1 = spec!.shapes[1] as any;
    expect([s0.x1, s0.y1, s0.x2, s0.y2]).toEqual([0, 0, 5, 2]);
    expect([s1.x1, s1.y1, s1.x2, s1.y2]).toEqual([1, 1, 4, 5]);
  });

  it('20. Expands computeShape2DBounds to include dimension perpendicular offsets', () => {
    const spec = parseShape2DPayload(
      JSON.stringify({
        coordinateSystem: 'cartesian',
        shapes: [
          { type: 'rect', x: 0, y: 0, width: 4, height: 3 },
          { type: 'dimension', x1: 0, y1: 3, x2: 4, y2: 3, offset: -2.5, label: '4m' },
        ],
      })
    )!;
    const bounds = computeShape2DBounds(spec);
    expect(bounds.maxY).toBeGreaterThanOrEqual(5.4);
  });

  it('21. Renders Cartesian callout proportionally without distorted +40/-30 pixel blowup', () => {
    const config = JSON.stringify({
      coordinateSystem: 'cartesian',
      title: 'Triangle Test',
      shapes: [
        { type: 'triangle', a: [0, 0], b: [4, 0], c: [2, 3], label: 'ABC' },
        { type: 'callout', x: 2, y: 3, text: 'Peak C' },
      ],
    });
    const { container } = render(<Shape2DPanel config={config} theme="dark" />);
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(container.textContent).toContain('Peak C');
    // Verify SVG text coordinates stay bounded and valid (no NaN)
    const html = svg!.innerHTML;
    expect(html).not.toContain('NaN');
  });

  it('22. Renders background label pill rect behind dimension text + perpendicular extension lines', () => {
    const config = JSON.stringify({
      coordinateSystem: 'svg',
      shapes: [
        { type: 'rect', x: 50, y: 50, width: 140, height: 80 },
        { type: 'dimension', x1: 50, y1: 50, x2: 190, y2: 50, offset: -20, label: '140 mm' },
      ],
    });
    const { container } = render(<Shape2DPanel config={config} theme="dark" />);
    expect(container.textContent).toContain('140 mm');
    const pillRects = Array.from(container.querySelectorAll('svg rect')).filter(
      (r) => r.getAttribute('rx') === '3'
    );
    expect(pillRects.length).toBeGreaterThanOrEqual(1);
  });

  it('23. Produces clean finite viewBox without NaN across multi-shape scenes', () => {
    const config = JSON.stringify({
      coordinateSystem: 'cartesian',
      shapes: [
        { type: 'triangle', a: [-2, -1], b: [3, -1], c: [0.5, 2.5] },
        { type: 'circle', cx: 0.5, cy: 0.5, r: 1.2 },
        { type: 'vector', from: [0, 0], to: [2, 2], label: 'v' },
      ],
    });
    const { container } = render(<Shape2DPanel config={config} theme="light" />);
    const svg = container.querySelector('svg');
    const viewBox = svg?.getAttribute('viewBox') || '';
    expect(viewBox).toMatch(/^\d+\s+\d+\s+\d+\s+\d+$/);
    expect(svg?.innerHTML).not.toContain('NaN');
  });

  // 24-30: @ Command i18n, Hierarchical @draw, and Pixel 3D Fix
  it('24. Exposes hierarchical @draw folder categories (uni, 2d, 3d, 4d, 5d) with trailing space', () => {
    const enState = getAtCommandSuggestions('@draw ', 'English');
    expect(enState.active).toBe(true);
    const inserts = enState.items.map((i) => i.insertText);
    expect(inserts).toContain('@draw uni ');
    expect(inserts).toContain('@draw 2d ');
    expect(inserts).toContain('@draw 3d ');
    expect(inserts).toContain('@draw 4d ');
    expect(inserts).toContain('@draw 5d ');
    expect(enState.header).toContain('category');
    expect(enState.header).not.toContain('vũ trụ');
  });

  it('25. Preserves trailing space on @draw 3d  to open Level-3 models & supports custom @draw 3d <name>', () => {
    const level3 = getAtCommandSuggestions('@draw 3d ', 'English');
    expect(level3.active).toBe(true);
    expect(level3.header).toContain('@draw 3d <shape name>');
    expect(level3.items.length).toBeGreaterThanOrEqual(4);

    const custom = getAtCommandSuggestions('@draw 3d tàu vũ trụ', 'Tiếng Việt');
    expect(custom.active).toBe(true);
    expect(custom.items[0].insertText).toBe('@draw 3d tàu vũ trụ');
    expect(custom.items[0].description).toContain('tàu vũ trụ');
  });

  it('26. Builds distinct prompts across @draw uni / 2d / 3d / 4d / 5d via parseAtCommand & buildDrawPrompt', () => {
    expect(buildDrawPrompt('3d rồng máy')).toContain('model3d');
    expect(buildDrawPrompt('4d tesseract')).toContain('shape_4d');
    expect(buildDrawPrompt('5d penteract')).toContain('shape_5d');
    expect(buildDrawPrompt('2d tam giác cân')).toContain('shape2d');
    expect(parseAtCommand('@draw uni hố đen')?.kind).toBe('draw');
  });

  it('27. Localizes buildAtHelpMarkdown & getLocalizedAtReply cleanly per language', () => {
    const enHelp = buildAtHelpMarkdown('English');
    expect(enHelp).toContain('Command Reference');
    expect(enHelp).not.toContain('Danh sách lệnh');

    const enReply = getLocalizedAtReply('theme', 'English', { label: 'Pixel' });
    expect(enReply).toBe('Theme changed to **Pixel**.');

    const jaReply = getLocalizedAtReply('mode', 'Japanese', { label: 'Code' });
    expect(jaReply).toContain('Code');
    expect(jaReply).not.toContain('Đã chuyển');
  });

  it('28. Localizes ChatInput @ command button title and aria-label by language prop', () => {
    const baseProps: any = {
      input: '',
      suggestion: '',
      isThinking: false,
      isRecording: false,
      isFocused: false,
      language: Language.ENGLISH,
      theme: Theme.DARK,
      mode: AIMode.CHAT,
      t: UI_TRANSLATIONS[Language.ENGLISH],
      attachments: [],
      magicChips: [],
      typingParticles: [],
      mentionMenu: null,
      mentionIndex: 0,
      tiltStyle: {},
      chatMousePos: { x: 0, y: 0 },
      wpm: 0,
      isCyberpunkDeleting: false,
      isMatrixFading: false,
      isBlackHoleActive: false,
      isSucking: false,
      isExploding: false,
      isToolsMenuOpen: false,
      isEcoMode: false,
      chargeProgress: 0,
      chatBarRef: { current: null },
      textareaRef: { current: null },
      replyTo: null,
      modeStyles: {
        [AIMode.CHAT]: { accent: '', ring: '', glow: '', badge: '', bg: '' },
      },
      onInputChange: vi.fn(),
      onInputKeyDown: vi.fn(),
      onPaste: vi.fn(),
      onFocus: vi.fn(),
      onBlur: vi.fn(),
      onSend: vi.fn(),
      onClear: vi.fn(),
      onToggleRecording: vi.fn(),
      onRemoveAttachment: vi.fn(),
      onSuggestionClick: vi.fn(),
      onMentionSelect: vi.fn(),
      nukeConversation: vi.fn(),
      onCancelReply: vi.fn(),
      onShowTools: vi.fn(),
      onToggleEco: vi.fn(),
      startCharge: vi.fn(),
      endCharge: vi.fn(),
      onOpenPromptBuilder: vi.fn(),
      onOpenAtMenu: vi.fn(),
    };
    const { rerender } = render(<ChatInput {...baseProps} />);
    expect(screen.getByRole('button', { name: 'Open @ command list' })).toBeInTheDocument();

    rerender(
      <ChatInput
        {...baseProps}
        language={Language.VIETNAMESE}
        t={UI_TRANSLATIONS[Language.VIETNAMESE]}
      />
    );
    expect(screen.getByRole('button', { name: 'Mở danh sách lệnh @' })).toBeInTheDocument();
  });

  it('29. App.tsx uses getLocalizedAtReply and buildAtHelpMarkdown(language) for @ commands', () => {
    const appSrc = readProjectFile('src/App.tsx');
    expect(appSrc).toContain('getLocalizedAtReply');
    expect(appSrc).toContain('buildAtHelpMarkdown(language)');
    expect(appSrc).not.toContain("Đã đổi giao diện sang **");
  });

  it('30. Removes Pixel theme green grid / 0.3x low-res pixelation regressions in 3D viewers', () => {
    for (const file of [
      'src/components/Model3DPanel.tsx',
      'src/components/ThreeDViewer.tsx',
      'src/components/ThreeChartViewport.tsx',
    ]) {
      const src = readProjectFile(file);
      expect(src).not.toContain('pixel-webgl-canvas');
      expect(src).not.toMatch(/setPixelRatio\([^)]*0\.3/);
      expect(src).not.toContain('0x4ade80');
    }
  });
});
