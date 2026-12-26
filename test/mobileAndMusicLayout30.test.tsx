// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, fireEvent, screen } from '@testing-library/react';
import { AIMode, Language, Theme } from '../src/types';
import { UI_TRANSLATIONS } from '../src/constants';

vi.mock('motion/react', () => {
  const strip = (p: Record<string, any>) => {
    const { initial, animate, exit, transition, whileHover, whileTap, layout, layoutId, variants, ...rest } = p;
    void initial; void animate; void exit; void transition; void whileHover; void whileTap; void layout; void layoutId; void variants;
    return rest;
  };
  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    motion: {
      div: ({ children, ...p }: any) => <div {...strip(p)}>{children}</div>,
      button: ({ children, ...p }: any) => <button {...strip(p)}>{children}</button>,
    },
  };
});

vi.mock('../src/components/MarkdownRenderer', () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div>{content}</div>,
  DirectoryTreeBlock: ({ treeText }: { treeText: string }) => <pre>{treeText}</pre>,
  getPyodideRuntime: vi.fn(async () => ({ runPythonAsync: vi.fn(async () => '') })),
}));

import { BackgroundMusicPlayer } from '../src/components/BackgroundMusicPlayer';
import type { MusicTrack } from '../src/lib/mcpMusicClient';
import ChatInput from '../src/components/ChatInput';
import MessageList from '../src/components/MessageList';
import WorkspaceRunnerModal from '../src/components/WorkspaceRunnerModal';

afterEach(() => {
  cleanup();
});

const SAMPLE_TRACK: MusicTrack = {
  id: 'dQw4w9WgXcQ',
  title: 'Mobile Crisp Audio Test Track With Long Title For Marquee',
  channelTitle: 'TheMaster Audio',
};

const appTsx = fs.readFileSync(path.resolve(__dirname, '../src/App.tsx'), 'utf8');
const musicTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/BackgroundMusicPlayer.tsx'), 'utf8');
const chatInputTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/ChatInput.tsx'), 'utf8');
const messageListTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/MessageList.tsx'), 'utf8');
const markdownTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/MarkdownRenderer.tsx'), 'utf8');
const workspaceTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/WorkspaceRunnerModal.tsx'), 'utf8');
const indexCss = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');

function renderMusicPlayer(overrides: Partial<React.ComponentProps<typeof BackgroundMusicPlayer>> = {}) {
  return render(
    <BackgroundMusicPlayer
      queue={[]}
      currentIndex={0}
      isPlaying={false}
      isLoading={false}
      error={null}
      loopMode="off"
      theme={Theme.DARK}
      language={Language.VIETNAMESE}
      onTogglePlay={vi.fn()}
      onNext={vi.fn()}
      onPrev={vi.fn()}
      onClose={vi.fn()}
      onCycleLoopMode={vi.fn()}
      onPlayUrl={vi.fn()}
      onSearchQuery={vi.fn()}
      {...overrides}
    />
  );
}

describe('Music Player Beside Menu & Mobile UI Crispness (30 Tests)', () => {
  it('T01: App header places BackgroundMusicPlayer inside header-left-cluster right beside sidebar toggle', () => {
    const headerSlice = appTsx.slice(appTsx.indexOf('<header'), appTsx.indexOf('</header>'));
    const leftCluster = headerSlice.slice(
      headerSlice.indexOf('data-testid="header-left-cluster"'),
      headerSlice.indexOf('ref={headerMenusRef}')
    );
    expect(leftCluster).toContain('setIsSidebarOpen(!isSidebarOpen)');
    expect(leftCluster).toContain('<BackgroundMusicPlayer');
  });

  it('T02: App header no longer wraps BackgroundMusicPlayer in a separate centered middle column', () => {
    const headerSlice = appTsx.slice(appTsx.indexOf('<header'), appTsx.indexOf('</header>'));
    expect(headerSlice).not.toContain('flex-1 flex items-center justify-center px-1.5 sm:px-2 min-w-0');
  });

  it('T03: Header right-side dropdowns constrain max width to viewport on narrow phones', () => {
    const headerSlice = appTsx.slice(appTsx.indexOf('<header'), appTsx.indexOf('</header>'));
    expect(headerSlice).toContain('w-52 max-w-[calc(100vw-1rem)]');
    expect(headerSlice).toContain('w-48 max-w-[calc(100vw-1rem)]');
  });

  it('T04: BackgroundMusicPlayer root container left-aligns next to the menu button', () => {
    expect(musicTsx).toContain('relative flex items-center justify-start min-w-0 max-w-full');
  });

  it('T05: Closed Music button renders visible label cleanly on mobile viewports', () => {
    const { container } = renderMusicPlayer();
    const btn = container.querySelector('button[type="button"]');
    expect(btn?.textContent).toContain('Nhạc');
  });

  it('T06: Music popover anchors left-aligned on sm+ and inset left-2 right-2 on mobile (never off-left clipping)', () => {
    const { container } = renderMusicPlayer();
    const trigger = container.querySelector('button[type="button"]')!;
    fireEvent.click(trigger);
    const popover = container.querySelector('.fixed.sm\\:absolute');
    expect(popover).not.toBeNull();
    expect(popover?.className).toContain('left-2');
    expect(popover?.className).toContain('right-2');
    expect(popover?.className).toContain('sm:left-0');
    expect(popover?.className).toContain('max-h-[78dvh]');
  });

  it('T07: Active Music bar provides flexible width with readable track marquee instead of tiny fixed 160px crush', () => {
    const { container } = renderMusicPlayer({
      queue: [SAMPLE_TRACK],
      isPlaying: true,
    });
    const activePill = container.querySelector('.min-w-\\[144px\\]');
    expect(activePill).not.toBeNull();
    expect(activePill?.className).toContain('max-w-[230px]');
    expect(activePill?.textContent).toContain(SAMPLE_TRACK.title);
  });

  it('T08: Active Music bar hides secondary SkipBack/SkipForward/Repeat on < sm to preserve mobile title space', () => {
    const { container } = renderMusicPlayer({
      queue: [SAMPLE_TRACK, { ...SAMPLE_TRACK, id: 'track2', title: 'Track 2' }],
      isPlaying: true,
    });
    const hiddenControls = container.querySelectorAll('button.hidden.sm\\:inline-flex');
    expect(hiddenControls.length).toBeGreaterThanOrEqual(3);
  });

  it('T09: Mobile Music popover still exposes Prev/Next buttons when header buttons collapse below sm', () => {
    const onNext = vi.fn();
    const onPrev = vi.fn();
    const { container } = renderMusicPlayer({
      queue: [SAMPLE_TRACK, { ...SAMPLE_TRACK, id: 'track2', title: 'Track 2' }],
      isPlaying: true,
      onNext,
      onPrev,
    });
    const queueBtn = container.querySelector('button[title="Danh sách phát nhạc"]')!;
    fireEvent.click(queueBtn);
    const mobileNavGroup = container.querySelector('.flex.sm\\:hidden');
    expect(mobileNavGroup).not.toBeNull();
    const navButtons = mobileNavGroup!.querySelectorAll('button');
    expect(navButtons.length).toBe(2);
    fireEvent.click(navButtons[1]);
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(navButtons[0]);
    expect(onPrev).toHaveBeenCalledTimes(1);
  });

  it('T10: index.css locks mobile text-size-adjust and sets crisp antialiased font smoothing', () => {
    expect(indexCss).toContain('-webkit-text-size-adjust: 100%');
    expect(indexCss).toContain('text-size-adjust: 100%');
    expect(indexCss).toContain('-webkit-font-smoothing: antialiased');
    expect(indexCss).toContain('text-rendering: optimizeLegibility');
  });

  it('T11: index.css constrains .markdown-body, pre, table, and .katex-display within mobile viewport width', () => {
    expect(indexCss).toContain('overflow-wrap: anywhere');
    expect(indexCss).toContain('.markdown-body pre');
    expect(indexCss).toContain('.markdown-body .katex-display');
    expect(indexCss).toContain('max-width: 100%');
    expect(indexCss).toContain('overflow-x: auto');
  });

  it('T12: index.css removes heavy blurry matrix text-shadow on mobile screens', () => {
    expect(indexCss).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*?\.matrix\s*\{[\s\S]*?text-shadow:\s*none\s*!important;/);
  });

  it('T13: ChatInput preserves 16px textarea font size on mobile to avoid iOS Safari auto-zoom blur', () => {
    const { container } = render(
      <ChatInput
        input=""
        theme={Theme.DARK}
        mode={AIMode.CHAT}
        language={Language.VIETNAMESE}
        t={UI_TRANSLATIONS[Language.VIETNAMESE]}
        isThinking={false}
        isFocused={false}
        isRecording={false}
        attachments={[]}
        onInputChange={vi.fn()}
        onInputKeyDown={vi.fn()}
        onSend={vi.fn()}
        onClear={vi.fn()}
        onFocus={vi.fn()}
        onBlur={vi.fn()}
        onToggleRecording={vi.fn()}
        onAttachClick={vi.fn()}
        onRemoveAttachment={vi.fn()}
      />
    );
    const ta = container.querySelector('textarea')!;
    expect(ta.className).toContain('text-[16px]');
  });

  it('T14: ChatInput hides text narrator name below sm so textarea stays wide on 360px phones', () => {
    const { container } = render(
      <ChatInput
        input="hello"
        theme={Theme.DARK}
        mode={AIMode.CHAT}
        language={Language.VIETNAMESE}
        t={translations[Language.VIETNAMESE]}
        isThinking={false}
        isFocused={false}
        isRecording={false}
        attachments={[]}
        readAloudEnabled={true}
        narratorVoice="lookout3d"
        onToggleReadAloud={vi.fn()}
        onChangeNarratorVoice={vi.fn()}
        onInputChange={vi.fn()}
        onInputKeyDown={vi.fn()}
        onSend={vi.fn()}
        onClear={vi.fn()}
        onFocus={vi.fn()}
        onBlur={vi.fn()}
        onToggleRecording={vi.fn()}
        onAttachClick={vi.fn()}
        onRemoveAttachment={vi.fn()}
      />
    );
    const narratorTextSpan = Array.from(container.querySelectorAll('span')).find((s) =>
      s.className.includes('max-w-[84px]')
    );
    expect(narratorTextSpan).toBeDefined();
    expect(narratorTextSpan?.className).toContain('hidden sm:inline');
  });

  it('T15: ChatInput Narrator picker modal enforces max-h-[90dvh] and scrollable body for small phone heights', () => {
    expect(chatInputTsx).toContain('max-h-[90dvh] flex flex-col border shadow-2xl overflow-hidden');
    expect(chatInputTsx).toContain('<div className="p-4 sm:p-5 overflow-y-auto">');
  });

  it('T16: ChatInput attachment chip wrapper enforces max-w-full and min-w-0 to prevent horizontal overflow', () => {
    expect(chatInputTsx).toContain('flex items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 max-w-full border');
    expect(chatInputTsx).toContain('truncate max-w-[120px] sm:max-w-[160px]');
  });

  it('T17: MessageList avoids blurry fractional CSS transform scale-90 on selection tooltip', () => {
    expect(messageListTsx).not.toContain('scale-90 lg:scale-100');
    expect(messageListTsx).toContain('max-w-[calc(100vw-1rem)]');
  });

  it('T18: MessageList wraps message cards cleanly with max-w-[96%] on mobile and min-w-0 flex safety', () => {
    const { container } = render(
      <MessageList
        messages={[
          { id: 'u1', role: 'user', content: 'A very long unbroken test message', timestamp: Date.now() },
          { id: 'a1', role: 'assistant', content: 'Assistant response', timestamp: Date.now() },
        ]}
        isThinking={false}
        theme={Theme.DARK}
        language={Language.VIETNAMESE}
        t={translations[Language.VIETNAMESE]}
        selection={null}
        onCopy={vi.fn()}
        onQuote={vi.fn()}
        onCloseSelection={vi.fn()}
        onVote={vi.fn()}
        scrollRef={{ current: null }}
        onScroll={vi.fn()}
      />
    );
    const constrainedRows = container.querySelectorAll('.max-w-\\[96\\%\\]');
    expect(constrainedRows.length).toBe(2);
    expect(container.querySelector('.break-words')?.textContent).toContain('A very long unbroken test message');
  });

  it('T19: MessageList TextAttachmentCard and DocumentAttachmentCard headers use flex-wrap on phones', () => {
    expect(messageListTsx).toContain('flex flex-wrap items-center justify-between gap-2 px-3 sm:px-3.5 py-2 text-xs');
  });

  it('T20: MarkdownRenderer root container bounds child code blocks and tables with min-w-0 max-w-full', () => {
    expect(markdownTsx).toContain('className="flex flex-col gap-1 min-w-0 max-w-full"');
    expect(markdownTsx).toContain('rounded-xl sm:rounded-2xl overflow-hidden border border-border-color bg-secondary shadow-md group max-w-full min-w-0');
  });

  it('T21: MarkdownRenderer CodeBlock header wraps controls cleanly on narrow phone screens', () => {
    expect(markdownTsx).toContain('flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 sm:py-2.5');
    expect(markdownTsx).toContain('hidden sm:flex items-center gap-1.5 flex-shrink-0');
  });

  it('T22: WorkspaceRunnerModal uses responsive 94dvh height and compact padding on mobile phones', () => {
    const { getAllByText } = render(
      <WorkspaceRunnerModal
        isOpen={true}
        onClose={vi.fn()}
        files={[]}
        workspaceName="my-project"
        theme={Theme.DARK}
        language={Language.VIETNAMESE}
        t={UI_TRANSLATIONS[Language.VIETNAMESE]}
        onLoadFolderFiles={vi.fn()}
        onAddAssets={vi.fn()}
        onUpdateFile={vi.fn()}
        onDeleteFile={vi.fn()}
        onClearWorkspace={vi.fn()}
      />
    );
    expect(getAllByText('App runner').length).toBeGreaterThanOrEqual(1);
    expect(workspaceTsx).toContain('h-[94dvh] sm:h-[88vh]');
    expect(workspaceTsx).toContain('px-3 sm:px-5 py-2.5 sm:py-3');
  });

  it('T23: WorkspaceRunnerModal Project Files limits mobile folder tree height so code preview remains visible', () => {
    const { container } = render(
      <WorkspaceRunnerModal
        isOpen={true}
        onClose={vi.fn()}
        files={[
          {
            path: 'main.py',
            name: 'main.py',
            mimeType: 'text/x-python',
            size: 20,
            content: 'print("hello crisp UI")',
            isBinary: false,
          },
        ]}
        workspaceName="my-project"
        theme={Theme.DARK}
        language={Language.VIETNAMESE}
        t={UI_TRANSLATIONS[Language.VIETNAMESE]}
        onLoadFolderFiles={vi.fn()}
        onAddAssets={vi.fn()}
        onUpdateFile={vi.fn()}
        onDeleteFile={vi.fn()}
        onClearWorkspace={vi.fn()}
      />
    );
    const filesTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(UI_TRANSLATIONS[Language.VIETNAMESE].workspaceFilesTab)
    )!;
    fireEvent.click(filesTabBtn);
    const treePanel = container.querySelector('.max-h-\\[38\\%\\]');
    expect(treePanel).not.toBeNull();
    expect(screen.getByTestId('workspace-code-preview')).toBeTruthy();
  });

  it('T24: LazySyntaxHighlighter accepts explicit showLineNumbers prop cleanly', () => {
    const highlighterSrc = fs.readFileSync(
      path.resolve(__dirname, '../src/components/LazySyntaxHighlighter.tsx'),
      'utf8'
    );
    expect(highlighterSrc).toContain('showLineNumbers?: boolean;');
    expect(highlighterSrc).toContain('showLineNumbers = true');
    expect(highlighterSrc).toContain('showLineNumbers={showLineNumbers}');
  });

  it('T25: WorkspaceRunnerModal uses single flex-col md:grid layout in Project Files to prevent mobile grid collapse', () => {
    expect(workspaceTsx).toContain('flex-1 min-h-0 flex flex-col md:grid md:grid-cols-3');
  });

  it('T26: ChatInput Send/Stop button shrinks gracefully on narrow phones without pushing input off screen', () => {
    expect(chatInputTsx).toContain('min-w-[40px] min-h-[40px] sm:min-w-[48px] sm:min-h-[48px] shrink-0');
    expect(chatInputTsx).toContain('p-2.5 sm:p-3.5 mx-0.5 sm:mx-1');
  });

  it('T27: Header left cluster reserves min-w-0 flex-1 so active music bar shares width cleanly with right actions', () => {
    expect(appTsx).toContain('<div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1" data-testid="header-left-cluster">');
  });

  it('T28: Music player active bar caps width cleanly on desktop & mobile without overlapping header buttons', () => {
    expect(musicTsx).toContain('min-w-[144px] w-full max-w-[230px] sm:w-[320px] sm:max-w-[320px] md:w-[400px] md:max-w-[400px]');
  });

  it('T29: Sidebar drawer stays capped to 85vw on mobile screens', () => {
    const sidebarTsx = fs.readFileSync(path.resolve(__dirname, '../src/components/Sidebar.tsx'), 'utf8');
    expect(sidebarTsx).toContain('max-w-[85vw]');
  });

  it('T30: src/ file count remains strictly 98 files after all mobile and header updates', () => {
    const srcRoot = path.resolve(__dirname, '../src');
    let count = 0;
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(dir, entry.name));
        else if (entry.isFile()) count++;
      }
    };
    walk(srcRoot);
    expect(count).toBe(98);
  });
});
