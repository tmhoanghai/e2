import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildWorkspaceProject } from '../src/lib/workspaceBuilder';
import type { WorkspaceFile } from '../src/types';

const APP_SRC = fs.readFileSync(path.resolve('src/App.tsx'), 'utf-8');
const WB_SRC = fs.readFileSync(path.resolve('src/lib/workspaceBuilder.ts'), 'utf-8');

function countSrcFiles(dir: string): number {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += countSrcFiles(full);
    else total += 1;
  }
  return total;
}

function wf(filePath: string, content: string): WorkspaceFile {
  const parts = filePath.split('/');
  return {
    path: filePath,
    name: parts[parts.length - 1],
    content,
    size: content.length,
    mimeType: filePath.endsWith('.json') ? 'application/json' : 'text/plain',
    isBinary: false,
  };
}

function makeFabricMod(extraFiles: WorkspaceFile[] = [], keyConst = 'GLFW.GLFW_KEY_RIGHT_SHIFT', openClass = 'MainMenuScreen'): WorkspaceFile[] {
  return [
    wf(
      'src/main/resources/fabric.mod.json',
      JSON.stringify({
        schemaVersion: 1,
        id: 'themaster',
        version: '1.1.0',
        name: 'TheMaster',
        entrypoints: { client: ['com.tm.TheMasterClient'] },
        depends: { minecraft: '1.21.11' },
      })
    ),
    wf(
      'gradle.properties',
      'minecraft_version=1.21.11\nloader_version=0.16.5\nmod_version=1.1.0\narchives_base_name=themaster\n'
    ),
    wf(
      'src/main/java/com/tm/TheMasterClient.java',
      `package com.tm;
public class TheMasterClient implements ClientModInitializer {
  private static KeyBinding openGuiKey;
  public void onInitializeClient() {
    openGuiKey = KeyBindingHelper.registerKeyBinding(new KeyBinding("key.tm.open", InputUtil.Type.KEYSYM, ${keyConst}, "cat.tm"));
    ClientTickEvents.END_CLIENT_TICK.register(client -> {
      while (openGuiKey.wasPressed()) {
        client.setScreen(new ${openClass}());
      }
    });
  }
}`
    ),
    ...extraFiles,
  ];
}

function makeScreen(name: string, opts?: { handled?: boolean; buttons?: string[] }): WorkspaceFile {
  const base = opts?.handled ? 'HandledScreen<MyHandler>' : 'Screen';
  const btns = (opts?.buttons || [])
    .map((lbl, i) => `addDrawableChild(ButtonWidget.builder(Text.literal("${lbl}"), b -> {}).dimensions(10, ${20 + i * 24}, 120, 20).build());`)
    .join('\n');
  return wf(
    `src/main/java/com/tm/gui/${name}.java`,
    `package com.tm.gui;
public class ${name} extends ${base} {
  public ${name}() { super(Text.literal("${name}")); }
  protected void init() {
    ${btns}
  }
}`
  );
}

describe('Fabric Mod trigger keybind, Main Menu & Medical modal removal (30 tests)', () => {
  const mod17 = makeFabricMod([
    makeScreen('ExC', { handled: true }),
    makeScreen('PacketMapper', { buttons: ['Capture', 'Clear'] }),
    makeScreen('ScriptsBrowsingScreen', { buttons: ['Load', 'Run'] }),
    makeScreen('MainMenuScreen', { buttons: ['Scripts', 'PacketMapper', 'Settings'] }),
    makeScreen('SettingsScreen', { buttons: ['Save'] }),
    ...Array.from({ length: 12 }, (_, i) => makeScreen(`SubPanel${i + 1}Screen`, { buttons: ['Apply'] })),
  ]);
  const built17 = buildWorkspaceProject(mod17, 'TheMaster');
  const html17 = built17.html;

  it('01: detects Fabric mod framework and MC 1.21.11', () => {
    expect(built17.framework).toBe('Fabric Mod (1.21.11)');
    expect(built17.mode).toBe('web');
  });

  it('02: extracts all 17 screens', () => {
    expect(html17).toContain('MainMenuScreen');
    expect(html17).toContain('ExC');
    expect(html17).toContain('ScriptsBrowsingScreen');
    expect(html17).toContain('PacketMapper');
  });

  it('03: prioritizes keybind setScreen target (MainMenuScreen) ahead of ExC HandledScreen', () => {
    const match = html17.match(/var SCREENS = (\[[\s\S]*?\]);/);
    expect(match).toBeTruthy();
    const screens = JSON.parse(match![1]);
    expect(screens.length).toBe(17);
    expect(screens[0].className).toBe('MainMenuScreen');
    expect(screens[screens.length - 1].className).toBe('ExC');
  });

  it('04: detects GLFW_KEY_RIGHT_SHIFT trigger keybind accurately', () => {
    const match = html17.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/);
    expect(match).toBeTruthy();
    const key = JSON.parse(match![1]);
    expect(key.label).toBe('Right Shift');
    expect(key.code).toBe('ShiftRight');
    expect(key.targetScreen).toBe('MainMenuScreen');
  });

  it('05: starts closed waiting for trigger key (menuOpen = false)', () => {
    expect(html17).toContain('var menuOpen = false;');
    expect(html17).toContain('id = \'triggerMenuBtn\'');
    expect(html17).toContain('Mở menu chính');
  });

  it('06: attaches keyboard listener for trigger key and Escape to close', () => {
    expect(html17).toContain("window.addEventListener('keydown'");
    expect(html17).toContain("e.key === 'Escape'");
    expect(html17).toContain('openMainMenu(0)');
    expect(html17).toContain('closeMenu()');
  });

  it('07: replaces wrapped multi-row pill dump with compact single-row select dropdown', () => {
    expect(html17).not.toContain('display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;');
    expect(html17).toContain("document.createElement('select')");
    expect(html17).toContain("sel.id = 'screenSelect'");
  });

  it('08: header button is clean short "GUI" instead of verbose "Fabric Screen GUI (17)"', () => {
    expect(html17).toContain('>GUI</button>');
    expect(html17).not.toContain('Fabric Screen GUI (17)');
  });

  it('09: marks primary screen as [Main] inside dropdown options', () => {
    expect(html17).toContain("'[Main] '");
  });

  it('10: detects GLFW_KEY_M trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('ClickGui')], 'GLFW.GLFW_KEY_M', 'ClickGui'), 'ModM');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: 'M', code: 'KeyM', targetScreen: 'ClickGui' });
  });

  it('11: detects GLFW_KEY_R trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('HubScreen')], 'GLFW.GLFW_KEY_R', 'HubScreen'), 'ModR');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: 'R', code: 'KeyR', targetScreen: 'HubScreen' });
  });

  it('12: detects GLFW_KEY_F8 trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('ConfigScreen')], 'GLFW.GLFW_KEY_F8', 'ConfigScreen'), 'ModF8');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: 'F8', code: 'F8', targetScreen: 'ConfigScreen' });
  });

  it('13: detects GLFW_KEY_TAB trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('MenuScreen')], 'GLFW.GLFW_KEY_TAB', 'MenuScreen'), 'ModTab');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: 'Tab', code: 'Tab' });
  });

  it('14: detects GLFW_KEY_GRAVE_ACCENT trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('MenuScreen')], 'GLFW.GLFW_KEY_GRAVE_ACCENT', 'MenuScreen'), 'ModTilde');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: '~', code: 'Backquote' });
  });

  it('15: detects GLFW_KEY_RIGHT_CONTROL trigger keybind', () => {
    const b = buildWorkspaceProject(makeFabricMod([makeScreen('MenuScreen')], 'GLFW.GLFW_KEY_RIGHT_CONTROL', 'MenuScreen'), 'ModCtrl');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    expect(key).toMatchObject({ label: 'Right Ctrl', code: 'ControlRight' });
  });

  it('16: defaults to Right Shift when mod has no explicit KeyBinding', () => {
    const files = [
      wf('src/main/resources/fabric.mod.json', JSON.stringify({ id: 'nokey', name: 'NoKey', version: '1.0' })),
      makeScreen('ExC', { handled: true }),
      makeScreen('HomeMenuScreen', { buttons: ['Play'] }),
    ];
    const b = buildWorkspaceProject(files, 'NoKey');
    const key = JSON.parse(b.html.match(/var PRIMARY_KEY = (\{[\s\S]*?\});/)![1]);
    const screens = JSON.parse(b.html.match(/var SCREENS = (\[[\s\S]*?\]);/)![1]);
    expect(key.label).toBe('Right Shift');
    expect(key.code).toBe('ShiftRight');
    expect(screens[0].className).toBe('HomeMenuScreen');
  });

  it('17: demotes HandledScreen below normal Screen even without setScreen reference', () => {
    const files = [
      wf('src/main/resources/fabric.mod.json', JSON.stringify({ id: 'rank', name: 'Rank', version: '1.0' })),
      makeScreen('AAAInventoryScreen', { handled: true }),
      makeScreen('ZClientPanel', { buttons: ['Toggle A', 'Toggle B'] }),
    ];
    const b = buildWorkspaceProject(files, 'Rank');
    const screens = JSON.parse(b.html.match(/var SCREENS = (\[[\s\S]*?\]);/)![1]);
    expect(screens[0].className).toBe('ZClientPanel');
  });

  it('18: supports button label navigation to matching screen class', () => {
    expect(html17).toContain("log('log', '[FabricGUI] Switched -> ' + SCREENS[matchedIdx].className);");
  });

  it('19: includes build success message with detected trigger key', () => {
    expect(html17).toContain("Fabric Screen(s) · Key: ' + PRIMARY_KEY.label");
  });

  it('20: keeps ./gradlew build tab functional alongside GUI tab', () => {
    expect(html17).toContain("id=\"tabGradleBtn\"");
    expect(html17).toContain('./gradlew build');
  });

  it('21: does not crash when a Fabric mod has 0 screens', () => {
    const files = [wf('src/main/resources/fabric.mod.json', JSON.stringify({ id: 'empty', name: 'EmptyMod', version: '1.0' }))];
    const b = buildWorkspaceProject(files, 'EmptyMod');
    expect(b.html).toContain('No Screen / HandledScreen class found');
  });

  it('22: skips keyboard toggle while typing inside input/textarea/select except Escape', () => {
    expect(html17).toContain("if (tag === 'input' || tag === 'textarea' || tag === 'select')");
  });

  it('23: clicking a button logs and updates toast when no screen matches', () => {
    expect(html17).toContain("[FabricClient] Pressed \"");
  });

  it('24: closeMenu button displays ESC Đóng', () => {
    expect(html17).toContain("backBtn.textContent = 'ESC Đóng';");
  });

  it('25: generated HTML contains balanced <script> tags', () => {
    expect(html17.includes('<script>')).toBe(true);
    expect(html17.includes('</script>')).toBe(true);
  });

  it('26: handles standalone setScreen fallback when key var name differs', () => {
    const files = [
      wf('src/main/resources/fabric.mod.json', JSON.stringify({ id: 'fb', name: 'Fb', version: '1.0' })),
      wf('src/main/java/com/fb/Client.java', 'public class Client { void tick() { client.setScreen(new CustomDashboardScreen()); } }'),
      makeScreen('ExC', { handled: true }),
      makeScreen('CustomDashboardScreen', { buttons: ['OK'] }),
    ];
    const b = buildWorkspaceProject(files, 'Fb');
    const screens = JSON.parse(b.html.match(/var SCREENS = (\[[\s\S]*?\]);/)![1]);
    expect(screens[0].className).toBe('CustomDashboardScreen');
  });

  it('27: App.tsx no longer auto-opens MedicalWorkspaceModal when clicking Y tế in mode dropdown', () => {
    const dropdownBlock = APP_SRC.slice(APP_SRC.indexOf('{VISIBLE_AI_MODES.map((m) =>'), APP_SRC.indexOf('{/* Language Selector Dropdown */}'));
    expect(dropdownBlock).not.toContain('setIsMedicalModalOpen(true)');
  });

  it('28: App.tsx folds Medical mode into Chat and removes standalone header button', () => {
    expect(APP_SRC).not.toContain('mode === AIMode.MEDICAL && (');
    expect(APP_SRC).toContain('setMode(AIMode.CHAT);');
  });

  it('29: workspaceBuilder.ts contains zero lookbehinds or named capture groups', () => {
    expect(WB_SRC).not.toMatch(/\(\?<[=!]/);
    expect(WB_SRC).not.toMatch(/\(\?<[a-zA-Z_]/);
  });

  it('30: src/ maintains strictly 98 files', () => {
    expect(countSrcFiles(path.resolve('src'))).toBe(98);
  });
});
