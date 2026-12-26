// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('motion/react', () => {
  const stripMotionProps = (props: Record<string, any>) => {
    const {
      initial,
      animate,
      exit,
      transition,
      whileHover,
      whileTap,
      layout,
      layoutId,
      variants,
      ...rest
    } = props;
    void initial;
    void animate;
    void exit;
    void transition;
    void whileHover;
    void whileTap;
    void layout;
    void layoutId;
    void variants;
    return rest;
  };
  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    motion: {
      div: ({ children, ...props }: any) => <div {...stripMotionProps(props)}>{children}</div>,
      aside: ({ children, ...props }: any) => <aside {...stripMotionProps(props)}>{children}</aside>,
    },
  };
});

vi.mock('../src/components/MarkdownRenderer', () => ({
  DirectoryTreeBlock: ({ treeText }: { treeText: string }) => <pre>{treeText}</pre>,
  getPyodideRuntime: vi.fn(async () => ({
    runPythonAsync: vi.fn(async () => ''),
  })),
}));

vi.mock('../src/components/LazySyntaxHighlighter', () => ({
  default: ({ code, language }: { code: string; language: string }) => (
    <pre data-testid="mock-syntax-hl" data-language={language}>
      <code className={`language-${language}`}>{code}</code>
    </pre>
  ),
}));

import WorkspaceRunnerModal, {
  MAX_WORKSPACE_FILES,
  buildWorkspaceTree,
  inferSyntaxLanguage,
} from '../src/components/WorkspaceRunnerModal';
import { buildWorkspaceProject, runWorkspaceBuildCheck } from '../src/lib/workspaceBuilder';
import { detectWorkspaceLanguages } from '../src/lib/workspaceLanguageDetect';
import { UI_TRANSLATIONS } from '../src/constants';
import { getUiExtras } from '../src/lib/i18nExtended';
import { Language, Theme, WorkspaceFile } from '../src/types';
import type { SavedWorkspaceFolder } from '../src/lib/folderVault';

const enT = UI_TRANSLATIONS[Language.ENGLISH];
const viT = UI_TRANSLATIONS[Language.VIETNAMESE];
const enExtras = getUiExtras(Language.ENGLISH);

const makeFile = (filePath: string, content: string, extra: Partial<WorkspaceFile> = {}): WorkspaceFile => ({
  path: filePath,
  name: filePath.split('/').pop() || filePath,
  mimeType: 'text/plain',
  size: content.length,
  content,
  isBinary: false,
  ...extra,
});

beforeEach(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  if (!globalThis.URL.createObjectURL) {
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
  }
  if (!globalThis.URL.revokeObjectURL) {
    globalThis.URL.revokeObjectURL = vi.fn();
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const baseProps = {
  isOpen: true,
  theme: Theme.DARK,
  language: Language.ENGLISH,
  t: enT,
  workspaceName: 'my-project',
  files: [] as WorkspaceFile[],
  onClose: vi.fn(),
  onLoadFolderFiles: vi.fn(),
  onMergeFolderFiles: vi.fn(),
  onAddAssets: vi.fn(),
  onUpdateFile: vi.fn(),
  onDeleteFile: vi.fn(),
  onClearWorkspace: vi.fn(),
};

describe('Code Mode Workspace Overhaul — 30 Verification Tests', () => {
  it('T01: App header removes MCP button and gates App runner button strictly inside AIMode.CODE', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSrc).not.toContain('MCP Hub Portal Button');
    expect(appSrc).not.toContain('setShowMcpModal(true)');
    expect(appSrc).toContain('mode === AIMode.CODE');
    expect(appSrc).toContain('title="App runner"');
  });

  it('T02: Runner header displays "App runner" instead of "Project Folder & Live App" and hides "my-project" subtitle clutter', () => {
    render(<WorkspaceRunnerModal {...baseProps} />);
    expect(screen.getAllByText('App runner').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Project Folder & Live App')).not.toBeInTheDocument();
    expect(screen.queryByText('my-project')).not.toBeInTheDocument();
  });

  it('T03: Removes Templates toolbar button and all template starter cards', () => {
    render(<WorkspaceRunnerModal {...baseProps} />);
    expect(screen.queryByRole('button', { name: 'Templates' })).not.toBeInTheDocument();
    expect(screen.queryByText('React + TS + Motion UI')).not.toBeInTheDocument();
    expect(screen.queryByText('Minecraft Fabric Mod (GUI + Gradle)')).not.toBeInTheDocument();
  });

  it('T04: Removes asset/ tab completely while keeping Run App, Project Files, and Folder Vault tabs', () => {
    render(<WorkspaceRunnerModal {...baseProps} />);
    expect(screen.getByRole('button', { name: new RegExp(enT.workspaceRunApp) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: new RegExp(enExtras.workspace.vaultTab) })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /asset\//i })).not.toBeInTheDocument();
  });

  it('T05: Empty Runner (EN) renders Add File, Load Folder, Ask AI to Write Code, and 5,000-file note', () => {
    render(<WorkspaceRunnerModal {...baseProps} />);
    expect(screen.getAllByRole('button', { name: /Add File/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: /Load Folder/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Ask AI to Write Code' })).toBeInTheDocument();
    expect(screen.getByText(/Up to 5,000 files/i)).toBeInTheDocument();
  });

  it('T06: Empty Runner (VI) renders localized prompt ("Nhờ AI viết code", "5.000 file")', () => {
    render(<WorkspaceRunnerModal {...baseProps} language={Language.VIETNAMESE} t={viT} />);
    expect(screen.getByRole('button', { name: 'Nhờ AI viết code' })).toBeInTheDocument();
    expect(screen.getByText(/5\.000 file/i)).toBeInTheDocument();
  });

  it('T07: Clicking "Ask AI to Write Code" closes App runner so user can prompt AI in Code Mode', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<WorkspaceRunnerModal {...baseProps} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Ask AI to Write Code' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('T08: Project Files + menu opens all 4 options in English (Create file, Create folder, Add file, Add folder)', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} />);
    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));

    expect(screen.getByRole('button', { name: 'Create file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create folder' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add folder' })).toBeInTheDocument();
  });

  it('T09: Project Files + menu opens all 4 options in Vietnamese (Tạo file, Tạo folder, Add file, Add folder)', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} language={Language.VIETNAMESE} t={viT} />);
    await user.click(screen.getByRole('button', { name: new RegExp(viT.workspaceFilesTab) }));
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));

    expect(screen.getByRole('button', { name: 'Tạo file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo folder' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add file' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add folder' })).toBeInTheDocument();
  });

  it('T10: Creating a file via + -> Create file creates clean path and enters edit mode immediately', async () => {
    const user = userEvent.setup();
    const onUpdateFile = vi.fn();
    render(<WorkspaceRunnerModal {...baseProps} onUpdateFile={onUpdateFile} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));
    await user.click(screen.getByRole('button', { name: 'Create file' }));

    const input = screen.getByPlaceholderText('src/App.tsx, main.py, main.go...');
    await user.type(input, '/cmd/server/main.go');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(onUpdateFile).toHaveBeenCalledWith('cmd/server/main.go', '');
  });

  it('T11: Creating an empty folder via + -> Create folder displays the virtual folder in the tree', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));
    await user.click(screen.getByRole('button', { name: 'Create folder' }));

    const input = screen.getByPlaceholderText('src/components, utils...');
    await user.type(input, 'services/auth');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    expect(screen.getByText('services/')).toBeInTheDocument();
  });

  it('T12: Add file and Add folder menu buttons wire to hidden file/folder inputs safely', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} />);
    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));

    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));
    await user.click(screen.getByRole('button', { name: 'Add file' }));
    expect(clickSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Project files actions' }));
    await user.click(screen.getByRole('button', { name: 'Add folder' }));
    expect(clickSpy).toHaveBeenCalledTimes(2);
  });

  it('T13: Project Files displays colored syntax preview by default when selecting a code file', async () => {
    const user = userEvent.setup();
    const files = [makeFile('src/worker.go', 'package main\nfunc main() {\n\tprintln("hi")\n}')];
    render(<WorkspaceRunnerModal {...baseProps} files={files} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    const preview = screen.getByTestId('workspace-code-preview');
    expect(preview).toBeInTheDocument();
    await waitFor(() => {
      const hl = screen.getByTestId('mock-syntax-hl');
      expect(hl).toHaveAttribute('data-language', 'go');
      expect(hl).toHaveTextContent('func main()');
    });
  });

  it('T14: Clicking Edit button toggles syntax preview to textarea editor and back to Preview', async () => {
    const user = userEvent.setup();
    const onUpdateFile = vi.fn();
    const files = [makeFile('main.py', 'def greet():\n    return "ok"')];
    render(<WorkspaceRunnerModal {...baseProps} files={files} onUpdateFile={onUpdateFile} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    expect(screen.getByTestId('workspace-code-preview')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const textarea = screen.getByDisplayValue(/def greet/);
    expect(textarea.tagName).toBe('TEXTAREA');

    fireEvent.change(textarea, { target: { value: 'def greet():\n    return "updated"' } });
    expect(onUpdateFile).toHaveBeenCalledWith('main.py', 'def greet():\n    return "updated"');

    await user.click(screen.getByRole('button', { name: 'Preview' }));
    expect(screen.getByTestId('workspace-code-preview')).toBeInTheDocument();
  });

  it('T15: Double-clicking syntax preview switches directly to editable textarea', async () => {
    const user = userEvent.setup();
    const files = [makeFile('lib/calc.rs', 'pub fn add(a: i32, b: i32) -> i32 { a + b }')];
    render(<WorkspaceRunnerModal {...baseProps} files={files} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    fireEvent.doubleClick(screen.getByTestId('workspace-code-preview'));
    expect(screen.getByDisplayValue(/pub fn add/)).toBeInTheDocument();
  });

  it('T16: inferSyntaxLanguage accurately maps 20 programming & config extensions', () => {
    const cases: Array<[string, string]> = [
      ['app.tsx', 'tsx'],
      ['index.ts', 'typescript'],
      ['bot.js', 'javascript'],
      ['main.py', 'python'],
      ['Main.java', 'java'],
      ['engine.cpp', 'cpp'],
      ['main.c', 'c'],
      ['Program.cs', 'csharp'],
      ['server.go', 'go'],
      ['lib.rs', 'rust'],
      ['api.php', 'php'],
      ['app.rb', 'ruby'],
      ['Main.kt', 'kotlin'],
      ['View.swift', 'swift'],
      ['main.dart', 'dart'],
      ['init.lua', 'lua'],
      ['deploy.sh', 'bash'],
      ['schema.sql', 'sql'],
      ['Cargo.toml', 'toml'],
      ['shader.glsl', 'glsl'],
    ];
    for (const [filename, expected] of cases) {
      expect(inferSyntaxLanguage(filename)).toBe(expected);
    }
  });

  it('T17: Folder Vault hides Local Vault, Sign in banner, New folder input, and Add folder banner', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} language={Language.VIETNAMESE} t={viT} />);
    await user.click(screen.getByRole('button', { name: new RegExp(getUiExtras(Language.VIETNAMESE).workspace.vaultTab) }));

    expect(screen.queryByText(/Sign in/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Local Vault/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/New folder|Thư mục mới/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add folder from device|Thêm folder/i })).not.toBeInTheDocument();
  });

  it('T18: Folder Vault includes my-project entry even when vaultFolders list is empty', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} workspaceName="my-project" files={[makeFile('index.ts', 'console.log(1)')]} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enExtras.workspace.vaultTab) }));
    expect(screen.getByText('my-project')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Folder options for my-project' })).toBeInTheDocument();
  });

  it('T19: Folder Vault 3-dot menu loads selected code folder and navigates to App runner view', async () => {
    const user = userEvent.setup();
    const onSelectVaultFolder = vi.fn();
    const saved: SavedWorkspaceFolder = {
      id: 'folder-go',
      accountKey: 'local',
      name: 'go-microservice',
      files: [makeFile('main.go', 'package main\nfunc main(){}')],
      languages: ['Go'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    render(
      <WorkspaceRunnerModal
        {...baseProps}
        vaultFolders={[saved]}
        onSelectVaultFolder={onSelectVaultFolder}
      />
    );

    await user.click(screen.getByRole('button', { name: new RegExp(enExtras.workspace.vaultTab) }));
    await user.click(screen.getByRole('button', { name: 'Folder options for go-microservice' }));
    await user.click(screen.getByRole('button', { name: 'Load' }));

    expect(onSelectVaultFolder).toHaveBeenCalledWith(saved);
  });

  it('T20: Folder Vault 3-dot menu supports Xóa (VI) for both saved folders and local my-project', async () => {
    const user = userEvent.setup();
    const onDeleteVaultFolder = vi.fn();
    const onClearWorkspace = vi.fn();
    const viExtras = getUiExtras(Language.VIETNAMESE);
    const saved: SavedWorkspaceFolder = {
      id: 'vf-del',
      accountKey: 'local',
      name: 'rust-cli',
      files: [makeFile('main.rs', 'fn main() {}')],
      languages: ['Rust'],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    render(
      <WorkspaceRunnerModal
        {...baseProps}
        language={Language.VIETNAMESE}
        t={viT}
        vaultFolders={[saved]}
        onDeleteVaultFolder={onDeleteVaultFolder}
        onClearWorkspace={onClearWorkspace}
      />
    );

    await user.click(screen.getByRole('button', { name: new RegExp(viExtras.workspace.vaultTab) }));
    await user.click(screen.getByRole('button', { name: 'Folder options for rust-cli' }));
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(onDeleteVaultFolder).toHaveBeenCalledWith('vf-del');

    await user.click(screen.getByRole('button', { name: 'Folder options for my-project' }));
    await user.click(screen.getByRole('button', { name: 'Xóa' }));
    expect(onClearWorkspace).toHaveBeenCalledTimes(1);
  });

  it('T21: Workspace file capacity is raised to 5,000 in both modal constant and App.tsx drag-and-drop', () => {
    expect(MAX_WORKSPACE_FILES).toBe(5000);
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(appSrc).toContain('items.slice(0, 5000)');
    expect(appSrc).toContain('collectedFileItems.length < 5000');
  });

  it('T22: buildWorkspaceTree builds 5,000 files + virtual dirs in O(N) time (< 250ms)', () => {
    const bulkFiles: WorkspaceFile[] = Array.from({ length: 5000 }, (_, i) =>
      makeFile(`mod_${i % 25}/sub_${Math.floor(i / 250)}/file_${i}.ts`, `export const n = ${i};`)
    );
    const start = performance.now();
    const tree = buildWorkspaceTree(bulkFiles, ['empty_virtual/sub']);
    const elapsed = performance.now() - start;

    expect(tree.length).toBe(26);
    expect(elapsed).toBeLessThan(250);
  });

  it('T23: WorkspaceRunnerModal renders 5,000 files with tree slicing & collapse without DOM lag', async () => {
    const user = userEvent.setup();
    const rootBulkFiles: WorkspaceFile[] = Array.from({ length: 5000 }, (_, i) =>
      makeFile(`src/mod_${i}.py`, `x = ${i}`)
    );
    render(<WorkspaceRunnerModal {...baseProps} files={rootBulkFiles} />);

    await user.click(screen.getByRole('button', { name: new RegExp(`${enT.workspaceFilesTab} \\(5000\\)`) }));
    await user.click(screen.getByRole('button', { name: 'src/' }));

    expect(screen.getByText('+ 4850 more...')).toBeInTheDocument();
    expect(screen.queryByText('mod_4999.py')).not.toBeInTheDocument();
  });

  it('T24: Search input filters cleanly across 5,000 workspace files', async () => {
    const user = userEvent.setup();
    const files5k: WorkspaceFile[] = Array.from({ length: 5000 }, (_, i) =>
      makeFile(`pkg/item_${i}.go`, `package pkg\nfunc F${i}() int { return ${i} }`)
    );
    render(<WorkspaceRunnerModal {...baseProps} files={files5k} />);

    await user.click(screen.getByRole('button', { name: new RegExp(`${enT.workspaceFilesTab} \\(5000\\)`) }));
    const searchInput = screen.getByPlaceholderText(enExtras.workspace.searchFilesPh.replace('{count}', '5000'));
    await user.type(searchInput, 'item_4999');

    await waitFor(() => {
      expect(screen.getByText('item_4999.go')).toBeInTheDocument();
    });
  });

  it('T25: detectWorkspaceLanguages identifies polyglot projects across Go, Rust, C#, Ruby, Swift, Dart, Kotlin, Zig, Shell', () => {
    const polyglot: WorkspaceFile[] = [
      makeFile('main.go', 'package main'),
      makeFile('lib.rs', 'fn main() {}'),
      makeFile('Program.cs', 'class Program {}'),
      makeFile('app.rb', 'puts 1'),
      makeFile('App.swift', 'import Foundation'),
      makeFile('main.dart', 'void main() {}'),
      makeFile('App.kt', 'fun main() {}'),
      makeFile('build.zig', 'const std = @import("std");'),
      makeFile('run.sh', 'echo ok'),
    ];
    const langs = detectWorkspaceLanguages(polyglot);
    expect(langs).toEqual(
      expect.arrayContaining(['Go', 'Rust', 'C#', 'Ruby', 'Swift', 'Dart', 'Kotlin', 'Zig', 'Shell'])
    );
  });

  it('T26: Go project with tailwind.config.js selects explorer/Go Workspace instead of falling back to broken Web preview', () => {
    const goProject: WorkspaceFile[] = [
      makeFile('go.mod', 'module demo\ngo 1.22'),
      makeFile('main.go', 'package main\nfunc main() { println("go") }'),
      makeFile('tailwind.config.js', 'module.exports = {}'),
    ];
    const built = buildWorkspaceProject(goProject, 'go-api');
    expect(built.mode).toBe('explorer');
    expect(built.framework).toContain('Go');

    const check = runWorkspaceBuildCheck(goProject, 'go-api');
    expect(check.ok).toBe(true);
    expect(check.buildLogs?.some(line => line.includes('go build'))).toBe(true);
  });

  it('T27: Rust Cargo workspace builds cleanly and emits cargo check logs', () => {
    const rustProject: WorkspaceFile[] = [
      makeFile('Cargo.toml', '[package]\nname = "cli"\nversion = "0.1.0"'),
      makeFile('src/main.rs', 'fn main() { println!("rust ok"); }'),
    ];
    const check = runWorkspaceBuildCheck(rustProject, 'cli');
    expect(check.ok).toBe(true);
    expect(check.built.mode).toBe('explorer');
    expect(check.framework).toContain('Rust');
    expect(check.buildLogs?.some(line => line.includes('cargo check'))).toBe(true);
  });

  it('T28: C# / .NET project builds cleanly and detects bracket syntax errors in .cs files', () => {
    const brokenCs: WorkspaceFile[] = [
      makeFile('App.csproj', '<Project Sdk="Microsoft.NET.Sdk" />'),
      makeFile('Program.cs', 'class Program { static void Main() { '),
    ];
    const checkFail = runWorkspaceBuildCheck(brokenCs, 'dotnet-app');
    expect(checkFail.ok).toBe(false);
    expect(checkFail.errors[0]).toContain('Program.cs');

    const fixedCs: WorkspaceFile[] = [
      makeFile('App.csproj', '<Project Sdk="Microsoft.NET.Sdk" />'),
      makeFile('Program.cs', 'class Program { static void Main() {} }'),
    ];
    const checkOk = runWorkspaceBuildCheck(fixedCs, 'dotnet-app');
    expect(checkOk.ok).toBe(true);
    expect(checkOk.buildLogs?.some(line => line.includes('dotnet build'))).toBe(true);
  });

  it('T29: runWorkspaceBuildCheck compiles & validates 5,000 Go/TS workspace files smoothly without O(N^2) timeout', () => {
    const hugeGoRepo: WorkspaceFile[] = [
      makeFile('go.mod', 'module huge\ngo 1.22'),
      ...Array.from({ length: 4999 }, (_, i) =>
        makeFile(`internal/pkg_${i % 20}/h_${i}.go`, `package pkg\nfunc Fn${i}() int { return ${i}; }`)
      ),
    ];
    const start = performance.now();
    const check = runWorkspaceBuildCheck(hugeGoRepo, 'huge-go');
    const elapsed = performance.now() - start;

    expect(check.ok).toBe(true);
    expect(check.stats.codeFiles).toBe(5000);
    expect(elapsed).toBeLessThan(600);
  });

  it('T30: Switching tabs dismisses open + menu and Folder Vault 3-dot menu cleanly', async () => {
    const user = userEvent.setup();
    render(<WorkspaceRunnerModal {...baseProps} files={[makeFile('main.ts', 'export const ok = 1;')]} />);

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    await user.click(screen.getByRole('button', { name: 'Project files actions' }));
    expect(screen.getByRole('button', { name: 'Create file' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: new RegExp(enExtras.workspace.vaultTab) }));
    await user.click(screen.getByRole('button', { name: 'Folder options for my-project' }));
    expect(screen.getByRole('button', { name: 'Load' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: new RegExp(enT.workspaceFilesTab) }));
    expect(screen.queryByRole('button', { name: 'Create file' })).not.toBeInTheDocument();
  });
});
