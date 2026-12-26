import React, { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Send,
  Trash2,
  Paperclip,
  Mic,
  MicOff,
  Zap,
  Eraser,
  Image,
  FileUp,
  FolderUp,
  FolderTree,
  Volume2,
  VolumeX,
  Globe,
  Film,
  Music,
  FileText,
  ChevronDown,
  Check,
  X,
  AtSign,
} from "lucide-react";
import { Theme, AIMode, Language, Attachment, TranslationStrings, BlackHolePhase } from "../types";
import { FileBrandIcon } from "./FileBrandIcon";
import { formatMediaSize, isAudioMedia, isVideoMedia } from "../lib/mediaUtils";
import { getUiExtras } from "../lib/i18nExtended";
import type { AtSuggestionItem, AtSuggestionState } from "../lib/physicsSimHelpers";
import {
  EnglishNarratorId,
  JapaneseNarratorId,
  NARRATOR_VOICES,
  NarratorSelection,
  getVisibleNarratorsForLanguage,
  isJapaneseLanguageHint,
  resolveNarratorForText,
} from "../lib/narratorVoices";

interface ChatInputProps {
  input: string;
  suggestion: string;
  isThinking: boolean;
  isRecording: boolean;
  isTranscribing?: boolean;
  micError?: string | null;
  readAloudEnabled?: boolean;
  isSpeaking?: boolean;
  isFocused: boolean;
  theme: Theme;
  mode: AIMode;
  language: Language;
  t: TranslationStrings;
  attachments: Attachment[];
  modeStyles: any;
  mentionMenu: any;
  mentionIndex: number;
  magicChips: any[];
  typingParticles: any[];
  tiltStyle: any;
  chatMousePos: { x: number; y: number };
  wpm: number;
  isCyberpunkDeleting: boolean;
  isMatrixFading: boolean;
  isClearingText?: boolean;
  isClearLocked?: boolean;
  isBlackHoleActive: boolean;
  isSucking: boolean;
  isExploding: boolean;
  blackHolePhase?: BlackHolePhase;
  blackHoleAnchor?: { x: number; y: number } | null;
  suckingTextSnapshot?: string;
  username?: string;
  onInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onInputKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onSend: (textOverride?: string) => void;
  onClear: () => void;
  onAttachClick?: () => void;
  onAttachImageClick?: () => void;
  onAttachMediaClick?: () => void;
  onAttachFileClick?: () => void;
  onAttachFolderClick?: () => void;
  onOpenCustomTree?: () => void;
  onInsertPromptTemplate?: (template: string) => void;
  onToggleRecording: () => void;
  onToggleReadAloud?: () => void;
  onStopSpeaking?: () => void;
  onClearMicError?: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onRemoveAttachment: (id: string) => void;
  onSuggestionClick: () => void;
  onMentionSelect: (username: string) => void;
  nukeConversation: () => void;
  chatBarRef: React.RefObject<HTMLDivElement>;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  replyTo: any;
  onCancelReply: () => void;
  onShowTools: () => void;
  isToolsMenuOpen: boolean;
  isEcoMode: boolean;
  onToggleEco: () => void;
  chargeProgress: number;
  startCharge: () => void;
  endCharge: () => void;
  onOpenPromptBuilder: () => void;
  onStop?: () => void;
  webSearchEnabled?: boolean;
  onToggleWebSearch?: () => void;
  narratorVoice?: NarratorSelection;
  preferredEnglishNarrator?: EnglishNarratorId;
  preferredJapaneseNarrator?: JapaneseNarratorId;
  onChangeNarratorVoice?: (voice: NarratorSelection) => void;
  atMenu?: AtSuggestionState | null;
  atIndex?: number;
  onAtSelect?: (item: AtSuggestionItem) => void;
  onAtHover?: (idx: number) => void;
  onOpenAtMenu?: () => void;
}

const ChatInput: React.FC<ChatInputProps> = ({
  input,
  isThinking,
  isRecording,
  isTranscribing = false,
  micError = null,
  readAloudEnabled = false,
  isSpeaking = false,
  isFocused,
  theme,
  language,
  t,
  attachments,
  magicChips,
  typingParticles,
  tiltStyle,
  chatMousePos,
  isCyberpunkDeleting,
  isMatrixFading,
  isClearingText = false,
  isSucking,
  isExploding,
  blackHolePhase = 'idle',
  blackHoleAnchor = null,
  suckingTextSnapshot = '',
  onInputChange,
  onInputKeyDown,
  onPaste,
  onSend,
  onClear,
  onAttachClick,
  onAttachImageClick,
  onAttachMediaClick,
  onAttachFileClick,
  onAttachFolderClick,
  onOpenCustomTree,
  onInsertPromptTemplate,
  onToggleRecording,
  isClearLocked: isClearLockedProp = false,
  onToggleReadAloud,
  onStopSpeaking,
  onClearMicError,
  onFocus,
  onBlur,
  onRemoveAttachment,
  chatBarRef,
  textareaRef,
  replyTo,
  onCancelReply,
  onStop,
  webSearchEnabled = false,
  onToggleWebSearch,
  narratorVoice = 'auto',
  preferredEnglishNarrator = 'lookout3d',
  preferredJapaneseNarrator = 'gojo_satoru',
  onChangeNarratorVoice,
  atMenu = null,
  atIndex = 0,
  onAtSelect,
  onAtHover,
  onOpenAtMenu,
}) => {
  const [isAttachmentMenuOpen, setIsAttachmentMenuOpen] = useState(false);
  const [isNarratorMenuOpen, setIsNarratorMenuOpen] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const isLight = theme === Theme.LIGHT;
  const chatUi = getUiExtras(language).chatInput;
  const resolvedNarratorPreview = resolveNarratorForText(
    narratorVoice,
    '',
    language,
    preferredEnglishNarrator,
    preferredJapaneseNarrator
  );

  const isClearLocked = Boolean(
    isClearLockedProp ||
      isClearingText ||
      isMatrixFading ||
      isCyberpunkDeleting ||
      isSucking ||
      isExploding ||
      (blackHolePhase && blackHolePhase !== 'idle')
  );
  const isInputLocked = isThinking || isClearLocked;

  useEffect(() => {
    if (isInputLocked) {
      setIsAttachmentMenuOpen(false);
      setIsNarratorMenuOpen(false);
    }
  }, [isInputLocked]);

  useEffect(() => {
    if (isClearLocked) {
      textareaRef.current?.blur();
    }
  }, [isClearLocked, textareaRef]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        attachmentMenuRef.current &&
        !attachmentMenuRef.current.contains(event.target as Node)
      ) {
        setIsAttachmentMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsNarratorMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const getThemeChatStyle = () => {
    switch (theme) {
      case Theme.MATRIX:
        return {
          bg: "bg-[#040c07]/95 border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.12)]",
          glow: "rgba(16, 185, 129, 0.22)",
          accent: "text-emerald-300 hover:bg-emerald-500/15 hover:border-emerald-400/50 border border-transparent",
          iconButton: "text-emerald-300 hover:text-emerald-100 hover:bg-emerald-500/15",
          buttonActive: "bg-emerald-500 hover:bg-emerald-400 text-black shadow-[0_0_15px_rgba(16,185,129,0.4)] border border-emerald-300 font-mono font-bold",
          borderFocused: "border-emerald-400 ring-2 ring-emerald-500/25 shadow-[0_0_30px_rgba(16,185,129,0.3)]",
          textarea: "font-mono text-emerald-100 placeholder:text-emerald-300/75 custom-caret-matrix",
          glassGlow: "from-transparent via-emerald-400/60 to-transparent",
          menuContainer: "rounded-2xl border-emerald-500/30 bg-[#051009]/95 text-emerald-100",
          menuHeader: "text-emerald-300 font-mono border-emerald-500/20 bg-emerald-950/30",
          itemStyles: "hover:bg-emerald-500/15 hover:text-emerald-100 text-emerald-200 border border-transparent hover:border-emerald-500/30",
        };
      case Theme.CYBERPUNK:
        return {
          bg: "bg-[#120520]/95 border-fuchsia-500/45 shadow-[0_0_25px_rgba(240,70,250,0.16)]",
          glow: "rgba(240, 70, 250, 0.25)",
          accent: "text-fuchsia-300 hover:bg-fuchsia-500/15 hover:border-fuchsia-400/50 border border-transparent",
          iconButton: "text-fuchsia-200 hover:text-white hover:bg-fuchsia-500/15",
          buttonActive: "bg-fuchsia-500 hover:bg-fuchsia-400 text-white shadow-[0_0_15px_rgba(240,70,250,0.4)] border border-fuchsia-300 font-bold",
          borderFocused: "border-fuchsia-400 ring-2 ring-fuchsia-500/25 shadow-[0_0_35px_rgba(240,70,250,0.3)]",
          textarea: "font-sans text-yellow-100 placeholder:text-fuchsia-200/75 custom-caret-cyber",
          glassGlow: "from-transparent via-fuchsia-400/60 to-transparent",
          menuContainer: "rounded-2xl border-fuchsia-500/30 bg-[#120520]/95 text-fuchsia-100",
          menuHeader: "text-fuchsia-300 font-bold border-fuchsia-500/20 bg-fuchsia-950/30",
          itemStyles: "hover:bg-fuchsia-500/15 hover:text-white text-fuchsia-200 border border-transparent hover:border-fuchsia-500/30",
        };
      case Theme.GALAXY:
        return {
          bg: "bg-[#07071a]/95 border-indigo-400/40 shadow-[0_0_30px_rgba(124,58,237,0.2)]",
          glow: "rgba(124, 58, 237, 0.3)",
          accent: "text-indigo-200 hover:bg-indigo-500/15 hover:border-indigo-400/50 border border-transparent",
          iconButton: "text-indigo-200 hover:text-white hover:bg-indigo-500/15",
          buttonActive: "bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-[0_0_15px_rgba(124,58,237,0.4)]",
          borderFocused: "border-violet-400 ring-2 ring-indigo-500/25 shadow-[0_0_40px_rgba(124,58,237,0.3)]",
          textarea: "font-sans text-sky-50 placeholder:text-indigo-200/75 custom-caret-galaxy",
          glassGlow: "from-transparent via-violet-400/60 to-transparent",
          menuContainer: "rounded-2xl border-indigo-400/30 bg-[#07071a]/95 text-sky-50",
          menuHeader: "text-indigo-200 font-bold border-indigo-500/20 bg-indigo-950/30",
          itemStyles: "hover:bg-violet-500/15 hover:text-white text-indigo-100 border border-transparent hover:border-violet-400/30",
        };
      case Theme.PIXEL:
        return {
          bg: "bg-[#1a1a22] border-4 border-amber-500 shadow-[6px_6px_0px_#78350f]",
          glow: "rgba(217, 119, 6, 0.12)",
          accent: "text-amber-300 hover:bg-amber-500/15 border-2 border-transparent hover:border-amber-400/40",
          iconButton: "text-amber-300 hover:text-amber-100 hover:bg-amber-500/15",
          buttonActive: "bg-amber-500 hover:bg-amber-400 text-black shadow-none border-2 border-black font-black font-mono uppercase rounded-none",
          borderFocused: "border-amber-400 shadow-[8px_8px_0px_#92400e]",
          textarea: "font-mono text-amber-100 placeholder:text-amber-300/75 custom-caret-pixel",
          glassGlow: "from-transparent via-amber-400/60 to-transparent",
          menuContainer: "rounded-none border-4 border-amber-500 bg-[#141418] text-amber-100",
          menuHeader: "text-amber-300 font-mono border-amber-500/30 bg-amber-950/30",
          itemStyles: "hover:bg-amber-500/15 hover:text-amber-100 text-amber-200 border-2 border-transparent hover:border-amber-500/30",
        };
      case Theme.UNKNOWN:
        return {
          bg: "six-eyes-bar backdrop-blur-md",
          glow: "rgba(186, 230, 253, 0.42)",
          accent: "text-sky-100 hover:bg-sky-300/18 hover:border-sky-200/60 border border-transparent",
          iconButton: "text-sky-200 hover:text-sky-50 hover:bg-sky-300/15",
          buttonActive: "six-eyes-send-btn",
          borderFocused: "six-eyes-bar-focused backdrop-blur-md",
          textarea: "text-sky-50 placeholder:text-sky-200/75 placeholder:leading-[1.6]",
          glassGlow: "from-transparent via-sky-200/75 to-transparent",
          menuContainer: "rounded-2xl border-sky-200/45 bg-[#04101f]/95 text-sky-50 backdrop-blur-md shadow-[0_0_28px_rgba(125,211,252,0.22)]",
          menuHeader: "text-sky-100 border-sky-200/20 bg-sky-950/45",
          itemStyles: "hover:bg-sky-300/18 hover:text-white text-sky-100/90 border border-transparent hover:border-sky-200/45",
        };
      case Theme.LIGHT:
        return {
          bg: "bg-white border-gray-300 shadow-[0_10px_28px_rgba(0,0,0,0.08)]",
          glow: "rgba(59, 130, 246, 0.12)",
          accent: "text-gray-700 hover:bg-gray-100 border border-transparent hover:border-gray-300",
          iconButton: "text-gray-700 hover:text-gray-950 hover:bg-gray-100",
          buttonActive: "bg-blue-600 hover:bg-blue-500 text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]",
          borderFocused: "border-blue-500 ring-4 ring-blue-500/15 shadow-[0_10px_35px_rgba(37,99,235,0.12)]",
          textarea: "font-sans text-gray-900 placeholder:text-gray-500 custom-caret-light",
          glassGlow: "from-transparent via-blue-500/50 to-transparent",
          menuContainer: "rounded-2xl border-gray-200 bg-white text-gray-900 shadow-xl",
          menuHeader: "text-gray-700 font-semibold border-gray-200 bg-gray-50",
          itemStyles: "hover:bg-gray-100 hover:text-gray-950 text-gray-700 border border-transparent hover:border-gray-200",
        };
      case Theme.DARK:
      default:
        return {
          bg: "bg-[#151518]/95 border-zinc-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.5)]",
          glow: "rgba(59, 130, 246, 0.2)",
          accent: "text-zinc-300 hover:bg-zinc-800 border border-transparent hover:border-zinc-600",
          iconButton: "text-zinc-300 hover:text-white hover:bg-zinc-800",
          buttonActive: "bg-blue-600 hover:bg-blue-500 text-white shadow-[0_4px_12px_rgba(37,99,235,0.3)]",
          borderFocused: "border-blue-500/70 ring-2 ring-blue-500/20 shadow-[0_0_35px_rgba(37,99,235,0.25)]",
          textarea: "font-sans text-zinc-100 placeholder:text-zinc-400 custom-caret-dark",
          glassGlow: "from-transparent via-blue-500/50 to-transparent",
          menuContainer: "rounded-2xl border-zinc-700 bg-[#141418]/95 text-zinc-100",
          menuHeader: "text-zinc-300 font-bold border-zinc-800 bg-zinc-900/60",
          itemStyles: "hover:bg-zinc-800 hover:text-white text-zinc-200 border border-transparent hover:border-zinc-700",
        };
    }
  };

  const style = getThemeChatStyle();

  const applyTemplate = (templateText: string) => {
    setIsAttachmentMenuOpen(false);
    if (onInsertPromptTemplate) {
      onInsertPromptTemplate(templateText);
    }
  };

  return (
    <div className="shrink-0 px-2.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-4 lg:p-6 relative z-30">
      <div className="max-w-4xl mx-auto relative">
        {/* Mic / Transcription Status or Inline Error */}
        <AnimatePresence>
          {(isRecording || isTranscribing || micError) && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="mb-3 flex items-center gap-2"
            >
              {isRecording && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/15 border border-red-500/40 text-red-400 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  <span>{t.micListening}</span>
                </div>
              )}
              {isTranscribing && !isRecording && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 border border-blue-500/40 text-blue-400 text-xs font-semibold">
                  <div className="w-3 h-3 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
                  <span>{t.micTranscribing}</span>
                </div>
              )}
              {micError && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-semibold">
                  <span>{micError}</span>
                  {onClearMicError && (
                    <button
                      type="button"
                      onClick={onClearMicError}
                      className="ml-1 hover:text-white"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reply / Quote Banner */}
        <AnimatePresence>
          {replyTo && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className={`mb-3 px-4 py-2 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                isLight ? "bg-white border-gray-200 text-gray-700" : "bg-white/5 border-white/10 text-text-secondary"
              }`}
            >
              <span className="truncate">{t.quotePrefix}: "{replyTo.text}"</span>
              <button type="button" onClick={onCancelReply} className="text-red-400 hover:text-red-300 font-bold">
                {t.cancel}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dynamic magic chips */}
        {magicChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <AnimatePresence>
              {magicChips.map((chip, idx) => (
                <motion.button
                  key={idx}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onClick={chip.action}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-white/10 transition-all hover:border-white/25 whitespace-nowrap ${chip.color}`}
                >
                  <Zap size={11} />
                  {chip.label}
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* Minecraft-style @ command autocomplete popup */}
        {atMenu && atMenu.active && atMenu.items.length > 0 && !isThinking && (
          <div
            role="listbox"
            aria-label="Gợi ý lệnh @"
            className={`absolute bottom-full left-0 mb-2 w-full sm:max-w-xl z-[90] border overflow-hidden shadow-2xl ${style.menuContainer}`}
          >
            <div className={`flex items-center justify-between px-3 py-1.5 text-[10px] font-mono border-b ${style.menuHeader}`}>
              <span className="truncate">{atMenu.header}</span>
              <span className="opacity-60 shrink-0 ml-2">↑↓ · Tab · Enter</span>
            </div>
            <div className="max-h-60 overflow-y-auto py-1">
              {atMenu.items.map((item, idx) => {
                const isActive = idx === atIndex;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onAtSelect?.(item);
                    }}
                    onMouseEnter={() => onAtHover?.(idx)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left text-xs transition-colors ${
                      isActive
                        ? isLight
                          ? "bg-zinc-100 text-zinc-900 font-semibold"
                          : theme === Theme.MATRIX
                          ? "bg-emerald-500/20 text-emerald-100"
                          : theme === Theme.CYBERPUNK
                          ? "bg-fuchsia-500/25 text-white"
                          : theme === Theme.PIXEL
                          ? "bg-amber-500/25 text-amber-100"
                          : theme === Theme.UNKNOWN
                          ? "bg-sky-300/20 text-sky-50"
                          : "bg-white/10 text-white"
                        : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <span className="font-mono truncate shrink-0">{item.syntax}</span>
                    <span className="text-[11px] opacity-65 truncate min-w-0">{item.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Chat Bar */}
        <motion.div
          ref={chatBarRef}
          style={tiltStyle}
          className={`relative border transition-colors duration-200 ${
            theme === Theme.PIXEL ? "rounded-none" : "rounded-2xl sm:rounded-3xl"
          } ${
            isFocused && !isClearLocked ? style.borderFocused : style.bg
          } ${isRecording ? "ring-4 ring-red-500/25 border-red-500/70" : ""} ${
            isExploding ? "supernova-flash" : ""
          } ${isClearLocked ? "pointer-events-none select-none cursor-not-allowed" : ""}`}
          aria-busy={isClearLocked || undefined}
          data-clear-locked={isClearLocked ? "true" : undefined}
        >
          {/* Typing particles */}
          {typingParticles.map((p) => (
            <motion.div
              key={p.id}
              initial={{ x: p.x, y: p.y, opacity: 1, scale: 1.5 }}
              animate={{
                y: p.y - 90,
                x: p.x + (Math.random() - 0.5) * 140,
                opacity: 0,
                scale: 0.2,
              }}
              transition={{ duration: 0.6 }}
              className="hidden sm:block fixed pointer-events-none select-none font-bold z-[100]"
              style={{ color: p.color }}
            >
              <span className="text-xs font-bold">{p.char}</span>
            </motion.div>
          ))}

          {/* Interactive mouse radial highlight overlay (desktop only) */}
          <div
            className={`hidden md:block absolute inset-0 pointer-events-none transition-opacity duration-300 ${
              theme === Theme.PIXEL ? "hidden" : "rounded-3xl overflow-hidden"
            }`}
            style={{
              opacity: isFocused ? 0.3 : 0.12,
              background: `radial-gradient(380px circle at ${chatMousePos.x}px ${chatMousePos.y}px, ${style.glow}, transparent 60%)`,
            }}
          />

          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className={`flex flex-wrap gap-2 p-2.5 sm:p-4 border-b overflow-hidden ${
              theme === Theme.PIXEL
                ? "border-amber-600/30 bg-black/20"
                : isLight
                ? "rounded-t-2xl sm:rounded-t-3xl border-gray-200 bg-gray-50"
                : "rounded-t-2xl sm:rounded-t-3xl border-white/10 bg-white/5"
            }`}>
              {attachments.map((file) => {
                const isAudio = isAudioMedia(file.mimeType, file.name);
                const isVideo = isVideoMedia(file.mimeType, file.name);
                return (
                <div
                  key={file.id}
                  className={`flex items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 max-w-full border rounded-xl sm:rounded-2xl relative pr-8 sm:pr-9 ${
                    isLight
                      ? "bg-white border-gray-200 text-gray-800"
                      : theme === Theme.MATRIX
                      ? "bg-black/60 border-emerald-500/30 text-emerald-200"
                      : "bg-tertiary/70 border-white/10 text-text-primary"
                  }`}
                >
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs ${
                    file.mimeType.startsWith("image/") ? "bg-amber-500/20 text-amber-400" :
                    isVideo ? "bg-purple-500/20 text-purple-400" :
                    isAudio ? "bg-cyan-500/20 text-cyan-400" :
                    file.mimeType === "application/pdf" ? "bg-rose-500/20 text-rose-400" :
                    file.mimeType === "application/x-directory" ? "bg-emerald-500/20 text-emerald-400" :
                    "bg-blue-600/20 text-blue-400"
                  }`}>
                    {file.mimeType.startsWith("image/") ? <Image size={14} /> :
                     isVideo ? <Film size={14} /> :
                     isAudio ? <Music size={14} /> :
                     file.mimeType === "application/pdf" ? <FileText size={14} /> :
                     file.mimeType === "application/x-directory" ? <FolderUp size={14} /> : <FileUp size={14} />}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold truncate max-w-[120px] sm:max-w-[160px]">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-text-secondary">
                      {file.isDetectingLanguage
                        ? chatUi.detectingLanguage
                        : file.detectedLanguage
                        ? `${file.detectedLanguage} · ${formatMediaSize(file.size)}`
                        : `${isVideo ? "VIDEO · " : isAudio ? "AUDIO · " : ""}${formatMediaSize(file.size)}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isThinking}
                    onClick={() => onRemoveAttachment(file.id)}
                    className={`absolute right-2 p-1 rounded-lg transition-all ${
                      isThinking
                        ? "opacity-30 cursor-not-allowed"
                        : "hover:bg-red-500/15 text-text-secondary hover:text-red-500"
                    }`}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                );
              })}
            </div>
          )}

          <div className="relative p-1 sm:p-2">
            <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
              {/* EXPANDED PAPERCLIP MENU */}
              <div className="relative shrink-0" ref={attachmentMenuRef}>
                <button
                  type="button"
                  disabled={isInputLocked}
                  onClick={() => !isInputLocked && setIsAttachmentMenuOpen(!isAttachmentMenuOpen)}
                  className={`p-2 sm:p-3.5 rounded-xl sm:rounded-2xl transition-all group relative ${style.accent} ${
                    isInputLocked ? "opacity-40 cursor-not-allowed pointer-events-none" : ""
                  }`}
                  title={t.attachAndCreate}
                >
                  <Paperclip size={18} className="group-hover:rotate-12 transition-transform" />
                  {attachments.length > 0 && (
                    <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-500" />
                  )}
                </button>

                <AnimatePresence>
                  {isAttachmentMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 12, scale: 0.96 }}
                      animate={{ opacity: 1, y: -4, scale: 1 }}
                      exit={{ opacity: 0, y: 12, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className={`absolute bottom-full left-1 mb-2.5 w-60 sm:w-64 max-w-[calc(100vw-2rem)] z-[9999] p-1.5 shadow-2xl border ${style.menuContainer}`}
                    >
                      <div className={`px-3 py-1.5 mb-1 text-[10px] font-bold uppercase tracking-wider border-b ${style.menuHeader}`}>
                        {t.attachAndCreate}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          (onAttachImageClick || onAttachClick)?.();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Image size={15} className="shrink-0 text-amber-400" />
                          <span>{t.attachImage}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">IMG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          (onAttachMediaClick || onAttachFileClick || onAttachClick)?.();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Film size={15} className="shrink-0 text-cyan-400" />
                          <span>{chatUi.audioVideo}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">MP3/MP4</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          (onAttachFileClick || onAttachClick)?.();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileUp size={15} className="shrink-0 text-blue-400" />
                          <span>{t.attachFile}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">FILE</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachmentMenuOpen(false);
                          onAttachFolderClick?.();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FolderUp size={15} className="shrink-0 text-emerald-400" />
                          <span>{t.attachFolder}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">DIR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyTemplate(t.templateDrawTree)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FolderTree size={15} className="shrink-0 text-teal-400" />
                          <span>{t.drawTree}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">TREE</span>
                      </button>

                      {onOpenCustomTree && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsAttachmentMenuOpen(false);
                            onOpenCustomTree();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <FolderTree size={15} className="shrink-0 text-emerald-400" />
                            <span>{t.customTreeBtn}</span>
                          </div>
                          <span className="text-[10px] opacity-60 font-mono">CUSTOM</span>
                        </button>
                      )}

                      <div className="my-1 border-t border-white/10" />

                      <button
                        type="button"
                        onClick={() => applyTemplate(t.templateCreateWord)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileBrandIcon type="docx" size={16} className="shrink-0" />
                          <span>{t.createWord}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">.DOCX</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyTemplate(t.templateCreatePptx)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileBrandIcon type="pptx" size={16} className="shrink-0" />
                          <span>{t.createPptx}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">.PPTX</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => applyTemplate(t.templateCreateZip)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold transition-all rounded-xl text-left ${style.itemStyles}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FileBrandIcon type="zip" size={16} className="shrink-0" />
                          <span>{t.createZip}</span>
                        </div>
                        <span className="text-[10px] opacity-60 font-mono">.ZIP</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {onOpenAtMenu && (() => {
                const lStr = String(language || '').toLowerCase();
                const atBtnLabel =
                  lStr.includes('english') || lStr === 'en'
                    ? { title: '@ commands (@code, @draw, @simulate, @music, @theme...)', aria: 'Open @ command list' }
                    : lStr.includes('japan') || lStr === 'ja'
                      ? { title: '@コマンド (@code, @draw, @simulate, @music, @theme...)', aria: '@コマンド一覧を開く' }
                      : lStr.includes('chin') || lStr === 'zh'
                        ? { title: '@命令 (@code, @draw, @simulate, @music, @theme...)', aria: '打开 @ 命令列表' }
                        : lStr.includes('span') || lStr === 'es'
                          ? { title: 'Comandos @ (@code, @draw, @simulate, @music, @theme...)', aria: 'Abrir lista de comandos @' }
                          : lStr.includes('fren') || lStr === 'fr'
                            ? { title: 'Commandes @ (@code, @draw, @simulate, @music, @theme...)', aria: 'Ouvrir la liste des commandes @' }
                            : lStr.includes('germ') || lStr === 'de'
                              ? { title: '@-Befehle (@code, @draw, @simulate, @music, @theme...)', aria: '@-Befehlsliste öffnen' }
                              : { title: 'Lệnh @ (@code, @draw, @simulate, @music, @theme...)', aria: 'Mở danh sách lệnh @' };
                return (
                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => !isInputLocked && onOpenAtMenu()}
                    className={`p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl transition-all shrink-0 ${
                      atMenu?.active
                        ? isLight
                          ? "bg-zinc-100 text-zinc-900 ring-1 ring-zinc-300"
                          : "bg-white/10 text-white"
                        : style.accent
                    } ${isInputLocked ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}
                    title={atBtnLabel.title}
                    aria-label={atBtnLabel.aria}
                  >
                    <AtSign size={17} />
                  </button>
                );
              })()}

              {/* Central text input box */}
              <div className="flex-1 relative flex items-center min-h-[44px] sm:min-h-[54px] min-w-0">
                <textarea
                  ref={textareaRef}
                  value={input}
                  readOnly={isInputLocked}
                  disabled={isClearLocked}
                  aria-disabled={isInputLocked}
                  onChange={onInputChange}
                  onKeyDown={onInputKeyDown}
                  onPaste={onPaste}
                  onFocus={() => {
                    onFocus();
                    if (typeof window !== 'undefined' && window.innerWidth < 1024 && window.scrollY !== 0) {
                      window.scrollTo(0, 0);
                    }
                  }}
                  onBlur={() => {
                    onBlur();
                    if (typeof window !== 'undefined' && window.innerWidth < 1024 && window.scrollY !== 0) {
                      requestAnimationFrame(() => window.scrollTo(0, 0));
                    }
                  }}
                  placeholder={
                    theme === Theme.PIXEL
                      ? t.commandPlaceholder
                      : theme === Theme.MATRIX
                      ? `> ${t.placeholder}`
                      : t.placeholder
                  }
                  rows={1}
                  className={`w-full bg-transparent border-none focus:ring-0 focus:outline-none ${
                    theme === Theme.UNKNOWN
                      ? "text-[17px] leading-[1.6] py-2 sm:py-2.5"
                      : "text-[16px] sm:text-base leading-[1.5] py-2.5 sm:py-3"
                  } font-medium pl-2 sm:pl-3 pr-1.5 resize-none no-scrollbar min-h-[44px] sm:min-h-[48px] h-auto max-h-36 overflow-y-auto self-center transition-colors ${style.textarea} ${
                    isInputLocked ? "opacity-60 cursor-not-allowed" : ""
                  } ${
                    isMatrixFading
                      ? "matrix-text-glitch"
                      : isCyberpunkDeleting
                      ? "cyberpunk-glitch-text"
                      : isClearingText
                      ? "animate-text-clear"
                      : ""
                  }`}
                />
              </div>

              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  <AnimatePresence>
                    {!isThinking && !isClearLocked && input.length > 0 && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        whileTap={{ rotate: -28, scale: 0.85 }}
                        onClick={onClear}
                        className={`p-1.5 sm:p-2.5 rounded-xl transition-all hover:text-red-500 ${style.iconButton}`}
                        title={t.clearInput}
                      >
                        <Eraser size={17} />
                      </motion.button>
                    )}
                  </AnimatePresence>

                  {onToggleWebSearch && (
                    <button
                      type="button"
                      disabled={isInputLocked}
                      onClick={() => {
                        if (!isInputLocked) onToggleWebSearch();
                      }}
                      className={`p-1.5 sm:p-2.5 rounded-xl transition-all ${
                        isInputLocked
                          ? "opacity-40 cursor-not-allowed pointer-events-none"
                          : webSearchEnabled
                          ? isLight
                            ? "bg-blue-50 text-blue-600 ring-1 ring-blue-200"
                            : "bg-blue-500/20 text-blue-400"
                          : style.iconButton
                      }`}
                      title={webSearchEnabled ? chatUi.webSearchOn : chatUi.webSearchOff}
                    >
                      <Globe size={17} />
                    </button>
                  )}

                  {onToggleReadAloud && (
                    <div className="relative flex items-center">
                      <button
                        type="button"
                        disabled={isInputLocked}
                        onClick={() => {
                          if (isInputLocked) return;
                          if (isSpeaking && onStopSpeaking) {
                            onStopSpeaking();
                          } else {
                            onToggleReadAloud();
                          }
                        }}
                        className={`p-1.5 sm:p-2.5 rounded-xl transition-all ${
                          isInputLocked
                            ? "opacity-40 cursor-not-allowed pointer-events-none"
                            : isSpeaking
                            ? "bg-blue-500 text-white animate-pulse"
                            : readAloudEnabled
                            ? "bg-blue-500/20 text-blue-400"
                            : style.iconButton
                        }`}
                        title={
                          isSpeaking
                            ? t.readAloudStop
                            : readAloudEnabled
                            ? t.readAloudEnabled
                            : t.readAloudEnable
                        }
                      >
                        {readAloudEnabled || isSpeaking ? <Volume2 size={17} /> : <VolumeX size={17} />}
                      </button>

                      {(() => {
                        const visibleNarrators = getVisibleNarratorsForLanguage(language);
                        if (!onChangeNarratorVoice || visibleNarrators.length === 0) return null;
                        const isJaPicker = isJapaneseLanguageHint(language);
                        return (
                          <>
                            <button
                              type="button"
                              data-testid="narrator-picker-btn"
                              disabled={isInputLocked}
                              onClick={() => !isInputLocked && setIsNarratorMenuOpen(true)}
                              title={`${chatUi.narratorLabel}: ${resolvedNarratorPreview.name}`}
                              className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                                isInputLocked
                                  ? "opacity-40 cursor-not-allowed pointer-events-none"
                                  : readAloudEnabled || isSpeaking
                                  ? "text-blue-400 hover:bg-blue-500/10"
                                  : style.iconButton
                              }`}
                            >
                              <span className="hidden sm:inline max-w-[84px] truncate">
                                {resolvedNarratorPreview.name}
                              </span>
                              <ChevronDown size={11} className="opacity-70 shrink-0" />
                            </button>

                            {typeof document !== 'undefined' &&
                              createPortal(
                                <AnimatePresence>
                                  {isNarratorMenuOpen && (
                                    <motion.div
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.16 }}
                                      onClick={() => setIsNarratorMenuOpen(false)}
                                      className="fixed inset-0 z-[140] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm"
                                    >
                                      <motion.div
                                        data-testid="narrator-picker-modal"
                                        initial={{ opacity: 0, scale: 0.96, y: 8 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.96, y: 6 }}
                                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`w-full ${isJaPicker ? "max-w-sm" : "max-w-xl"} max-h-[90dvh] flex flex-col border shadow-2xl overflow-hidden ${
                                          theme === Theme.PIXEL
                                            ? "rounded-none border-4 border-amber-500 bg-[#141418] text-amber-100"
                                            : isLight
                                            ? "rounded-2xl border-slate-200 bg-white text-slate-900"
                                            : "rounded-2xl border-white/10 bg-[#141417] text-zinc-100"
                                        }`}
                                      >
                                        <div
                                          className={`flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b shrink-0 ${
                                            isLight ? "border-slate-200" : "border-white/10"
                                          }`}
                                        >
                                          <div>
                                            <h3 className="text-base font-semibold tracking-tight">
                                              {isJaPicker ? "ナレーターを選択" : "Choose a narrator"}
                                            </h3>
                                            <p className={`text-[11px] mt-0.5 ${isLight ? "text-slate-500" : "text-zinc-400"}`}>
                                              {isJaPicker ? "Japanese voice" : "English voices"}
                                            </p>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => setIsNarratorMenuOpen(false)}
                                            aria-label="Close"
                                            className={`p-1.5 rounded-lg transition-colors ${
                                              isLight
                                                ? "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                                : "text-zinc-400 hover:text-white hover:bg-white/10"
                                            }`}
                                          >
                                            <X size={16} />
                                          </button>
                                        </div>

                                        <div className="p-4 sm:p-5 overflow-y-auto">
                                          <div className={`grid gap-3 ${isJaPicker ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"}`}>
                                            {visibleNarrators.map((id) => {
                                        const preset = NARRATOR_VOICES[id];
                                        const isActive =
                                          narratorVoice === id ||
                                          (narratorVoice === 'auto' &&
                                            resolvedNarratorPreview.id === id);
                                        const imgFailed = Boolean(failedAvatars[id]);

                                        return (
                                          <motion.button
                                            key={id}
                                            data-testid={`narrator-card-${id}`}
                                            type="button"
                                            whileHover={{ y: -4, scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            transition={{
                                              duration: 0.16,
                                              ease: [0.16, 1, 0.3, 1],
                                            }}
                                            onClick={() => {
                                              onChangeNarratorVoice(id);
                                              setIsNarratorMenuOpen(false);
                                            }}
                                            className={`group flex flex-col items-stretch p-3 rounded-xl border text-left transition-colors ${
                                              isActive
                                                ? isLight
                                                  ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
                                                  : "border-white/60 bg-white/[0.08] ring-1 ring-white/40"
                                                : isLight
                                                ? "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50/70"
                                                : "border-white/10 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.05]"
                                            }`}
                                          >
                                            <div className="flex items-center justify-between gap-1.5 mb-2">
                                              <span className="text-xs sm:text-sm font-semibold tracking-tight truncate">
                                                {preset.name}
                                              </span>
                                              <div className="flex items-center gap-1 shrink-0">
                                                <span className="text-[9px] font-mono uppercase opacity-60">
                                                  {preset.lang}
                                                </span>
                                                {isActive && (
                                                  <Check
                                                    size={13}
                                                    className={
                                                      isLight
                                                        ? "text-slate-900 shrink-0"
                                                        : "text-white shrink-0"
                                                    }
                                                  />
                                                )}
                                              </div>
                                            </div>
                                            <div
                                              className={`w-full aspect-square rounded-lg overflow-hidden border ${
                                                isLight
                                                  ? "border-slate-200 bg-slate-100"
                                                  : "border-white/10 bg-zinc-900"
                                              }`}
                                            >
                                              {preset.avatarUrl && !imgFailed ? (
                                                <img
                                                  src={preset.avatarUrl}
                                                  alt={preset.name}
                                                  referrerPolicy="no-referrer"
                                                  onError={() =>
                                                    setFailedAvatars((prev) => ({
                                                      ...prev,
                                                      [id]: true,
                                                    }))
                                                  }
                                                  className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-105"
                                                />
                                              ) : (
                                                <div className="w-full h-full flex items-center justify-center text-lg font-semibold opacity-70">
                                                  {preset.name}
                                                </div>
                                              )}
                                            </div>
                                          </motion.button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </motion.div>
                              </motion.div>
                            )}
                          </AnimatePresence>,
                          document.body
                        )}
                          </>
                        );
                      })()}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => {
                      if (!isInputLocked) onToggleRecording();
                    }}
                    className={`p-1.5 sm:p-2.5 rounded-xl transition-all relative ${
                      isInputLocked
                        ? "opacity-40 cursor-not-allowed pointer-events-none"
                        : isRecording
                        ? "bg-red-500 text-white shadow-lg shadow-red-500/30 animate-pulse"
                        : style.iconButton
                    }`}
                    title={isRecording ? t.micStop : t.micStart}
                  >
                    {isRecording ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
              </div>

              {/* Send / Stop button */}
              <div className="relative flex items-center justify-center min-w-[40px] min-h-[40px] sm:min-w-[48px] sm:min-h-[48px] shrink-0">
                {isThinking ? (
                  <button
                    key="cancel-state"
                    type="button"
                    onClick={() => onStop?.()}
                    className={`relative z-50 flex items-center justify-center select-none w-10 h-10 sm:w-11 sm:h-11 transition-all ${
                      theme === Theme.PIXEL
                        ? "border-4 border-amber-500 bg-[#18181a] rounded-none text-amber-500"
                        : isLight
                        ? "rounded-full bg-white border border-gray-300 shadow-md text-gray-800"
                        : "rounded-full bg-zinc-900 border border-white/15 shadow-lg text-zinc-100 hover:bg-zinc-800"
                    } cursor-pointer group`}
                    title={t.stopGenerating}
                  >
                    <div className="relative w-full h-full flex items-center justify-center">
                      <div
                        className="absolute inset-[3px] rounded-full border-2 animate-spin"
                        style={{
                          borderColor: "transparent",
                          borderTopColor:
                            theme === Theme.MATRIX
                              ? "#10b981"
                              : theme === Theme.CYBERPUNK
                              ? "#f046fa"
                              : theme === Theme.GALAXY
                              ? "#7c3aed"
                              : theme === Theme.UNKNOWN
                              ? "#7dd3fc"
                              : theme === Theme.LIGHT
                              ? "#2563eb"
                              : "#ffffff",
                        }}
                      />
                      <div
                        className={`w-3 h-3 rounded-[2px] ${
                          theme === Theme.MATRIX
                            ? "bg-emerald-400"
                            : theme === Theme.CYBERPUNK
                            ? "bg-fuchsia-400"
                            : theme === Theme.GALAXY
                            ? "bg-violet-400"
                            : theme === Theme.UNKNOWN
                            ? "bg-sky-300"
                            : theme === Theme.PIXEL
                            ? "bg-amber-500 rounded-none"
                            : isLight
                            ? "bg-gray-800"
                            : "bg-white"
                        }`}
                      />
                    </div>
                  </button>
                ) : (
                  <button
                    key="send-state"
                    type="button"
                    onClick={() => {
                      if (isInputLocked) return;
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        textareaRef.current?.blur();
                        requestAnimationFrame(() => window.scrollTo(0, 0));
                      }
                      onSend();
                    }}
                    disabled={isInputLocked || (!input.trim() && attachments.length === 0)}
                    className={`p-2.5 sm:p-3.5 mx-0.5 sm:mx-1 transition-all ${
                      theme === Theme.PIXEL ? "rounded-none" : "rounded-xl sm:rounded-2xl"
                    } ${
                      isInputLocked || (!input.trim() && attachments.length === 0)
                        ? isLight
                          ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                          : "bg-white/5 text-zinc-500 cursor-not-allowed"
                        : `${style.buttonActive} active:scale-95`
                    }`}
                  >
                    <Send size={18} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {typeof document !== 'undefined' &&
        theme === Theme.GALAXY &&
        blackHolePhase === 'suck-content' &&
        suckingTextSnapshot &&
        textareaRef.current &&
        (() => {
          const rect = textareaRef.current.getBoundingClientRect();
          const targetX = blackHoleAnchor?.x ?? window.innerWidth / 2;
          const targetY = blackHoleAnchor?.y ?? window.innerHeight * 0.44;
          const dx = targetX - (rect.left + rect.width / 2);
          const dy = targetY - (rect.top + rect.height / 2);
          return createPortal(
            <motion.div
              key="bh-sucking-input-text"
              initial={{
                x: 0,
                y: 0,
                scaleX: 1,
                scaleY: 1,
                opacity: 1,
                filter: 'blur(0px)',
              }}
              animate={{
                x: dx,
                y: dy,
                scaleX: 0.08,
                scaleY: 1.85,
                opacity: 0,
                filter: 'blur(5px)',
              }}
              transition={{ duration: 0.72, ease: [0.55, 0, 0.3, 1] }}
              style={{
                position: 'fixed',
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                pointerEvents: 'none',
                zIndex: 98,
                padding: '10px 8px 10px 12px',
                color: '#fffbeb',
                textShadow: '0 0 10px rgba(253, 224, 71, 0.65)',
                whiteSpace: 'pre-wrap',
                overflow: 'hidden',
              }}
              className="text-[16px] sm:text-base font-medium leading-snug"
            >
              {suckingTextSnapshot}
            </motion.div>,
            document.body
          );
        })()}
    </div>
  );
};

export default ChatInput;
