import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Heart,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Pause,
  PhoneCall,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sliders,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import {
  streamApnaChat,
  StreamAttachment,
  SuggestedMemory,
} from '../services/aiClient';
import {
  addMemory,
  addThreadMessage,
  createThread,
  deleteThreadMessage,
  updateThreadMessageText,
  updateThreadTitle,
} from '../services/companionDb';
import {
  ChatMode,
  ChatThread,
  MemoryItem,
  ScreenId,
  SupportedLanguage,
  ThreadMessage,
  UserProfile,
} from '../types';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

export interface PendingChatRequest {
  prompt: string;
  useSearch: boolean;
  attachment: StreamAttachment | null;
}

interface ApnaChatWorkspaceProps {
  mode: ChatMode;
  profile: UserProfile;
  threads: ChatThread[];
  activeThreadId: string | null;
  messages: ThreadMessage[];
  memories: MemoryItem[];
  pendingRequest?: PendingChatRequest | null;
  onConsumePendingRequest?: () => void;
  onSelectThread: (threadId: string) => void;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onNavigate: (screen: ScreenId) => void;
}

function isRtlText(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F]/.test(text);
}

function parseSourceEntry(entry: string): { title: string; uri: string } {
  const idx = entry.lastIndexOf('|');
  if (idx === -1) return { title: entry, uri: entry };
  return { title: entry.slice(0, idx), uri: entry.slice(idx + 1) };
}

export const ApnaChatWorkspace: React.FC<ApnaChatWorkspaceProps> = ({
  mode,
  profile,
  threads,
  activeThreadId,
  messages,
  memories,
  pendingRequest = null,
  onConsumePendingRequest,
  onSelectThread,
  onChangeLanguage,
  onNavigate,
}) => {
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [attachment, setAttachment] = useState<StreamAttachment | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [memoryPrompt, setMemoryPrompt] = useState<SuggestedMemory | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender: profile.voiceGender ?? 'female',
    micAllowed: profile.micEnabled,
    onTranscript: (text) => {
      setInput((prev) => (prev ? `${prev} ${text}` : text));
    },
    onError: (msg) => setErrorMsg(msg),
  });

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText, memoryPrompt]);

  useEffect(() => {
    if (pendingRequest && !isStreaming) {
      const req = pendingRequest;
      onConsumePendingRequest?.();
      if (req.useSearch) setUseWebSearch(true);
      void handleSend(req.prompt, req.useSearch, req.attachment);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRequest]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('Please attach a file smaller than 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] ?? '';
      if (base64) {
        setAttachment({
          mimeType: file.type || 'application/octet-stream',
          data: base64,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (
    customPrompt?: string,
    overrideSearch?: boolean,
    overrideAttachment?: StreamAttachment | null
  ) => {
    const promptText = (customPrompt ?? input).trim();
    const currentAttachment = overrideAttachment !== undefined ? overrideAttachment : attachment;
    const searchActive = overrideSearch !== undefined ? overrideSearch : useWebSearch;
    if ((!promptText && !currentAttachment) || isStreaming) return;

    setErrorMsg(null);
    setMemoryPrompt(null);
    if (!customPrompt) setInput('');
    if (overrideAttachment === undefined) setAttachment(null);
    setIsStreaming(true);
    setStreamingText('');

    try {
      let threadId = activeThreadId;
      const existingThread = threads.find((t) => t.id === threadId && t.mode === mode);
      if (!threadId || !existingThread) {
        const initialTitle = promptText
          ? promptText.slice(0, 48)
          : currentAttachment?.name || (mode === 'girlfriend' ? `${profile.companionName} Chat` : 'New Chat');
        threadId = await createThread(profile.uid, {
          title: initialTitle,
          mode,
          language: profile.preferredLanguage,
        });
        onSelectThread(threadId);
      } else if (messages.length === 0 && promptText) {
        await updateThreadTitle(
          profile.uid,
          threadId,
          promptText.slice(0, 48),
          profile.preferredLanguage
        );
      }

      const displayMessage = currentAttachment
        ? `${promptText || 'Analyze attached file'}\n[Attached: ${currentAttachment.name}]`
        : promptText;

      await addThreadMessage(profile.uid, threadId, {
        role: 'user',
        text: displayMessage,
        language: profile.preferredLanguage,
        emotion: 'neutral',
        channel: 'chat',
      });

      const result = await streamApnaChat({
        message: promptText,
        history: messages.map((m) => ({ role: m.role, text: m.text })),
        mode,
        language: profile.preferredLanguage,
        useSearch: searchActive,
        attachment: currentAttachment,
        profile,
        memories,
        onChunk: (chunk) => {
          setStreamingText((prev) => prev + chunk);
        },
      });

      const finalReply = result.fullText.trim() || 'I am here to help. Please try asking again.';
      await addThreadMessage(profile.uid, threadId, {
        role: 'assistant',
        text: finalReply,
        language: profile.preferredLanguage,
        emotion: mode === 'girlfriend' ? 'affectionate' : 'helpful',
        channel: 'chat',
        sources: result.sources,
      });

      if (result.suggestedMemory && profile.memoryConsent !== false) {
        const exists = memories.some(
          (m) => m.title.toLowerCase() === result.suggestedMemory?.title.toLowerCase()
        );
        if (!exists) {
          setMemoryPrompt(result.suggestedMemory);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Apna AI right now.');
    } finally {
      setIsStreaming(false);
      setStreamingText('');
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleShare = async (text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Apna AI',
          text,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(text);
    showToast('Response copied to clipboard for sharing');
  };

  const handleSaveEdit = async (msg: ThreadMessage) => {
    if (!editDraft.trim() || !activeThreadId) return;
    await updateThreadMessageText(profile.uid, activeThreadId, msg.id, editDraft.trim());
    setEditingId(null);
    setEditDraft('');
    showToast('Message updated');
  };

  const handleSaveSuggestedMemory = async () => {
    if (!memoryPrompt) return;
    await addMemory(profile.uid, {
      ...memoryPrompt,
      source: 'ai_extracted',
    });
    setMemoryPrompt(null);
    showToast('Saved to AI Memory');
  };

  const languages: SupportedLanguage[] = [
    'English',
    'Urdu',
    'Pashto',
    'Arabic',
    'Hindi',
    'Other',
  ];

  const starters =
    mode === 'girlfriend'
      ? [
          'Hey, how is your day going?',
          'Write me a sweet romantic poem in Urdu',
          'I feel stressed today, comfort me',
          'Tell me a cute joke to make me smile',
        ]
      : [
          'Explain quantum computing simply',
          'Write a Python REST API example',
          'Translate "Peace be upon you" into Urdu, Pashto, and Arabic',
          'Give me a 7-day productivity plan',
        ];

  return (
    <div className="flex flex-col h-[calc(100vh-118px)] lg:h-[calc(100vh-76px)] rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Top Workspace Header */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ApnaOrb
            size="sm"
            theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
            state={isStreaming ? 'thinking' : voice.isSpeaking ? 'speaking' : 'idle'}
            audioLevel={voice.audioLevel}
          />
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              {mode === 'girlfriend' ? `${profile.companionName} · AI Companion` : 'Apna AI Chat'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {mode === 'girlfriend'
                ? `${profile.tone} conversation mode · ${profile.preferredLanguage}`
                : `Your AI, Your World · ${profile.preferredLanguage}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Language"
            value={profile.preferredLanguage}
            onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          {mode === 'girlfriend' && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('voice')}
                title="Voice Call"
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Voice</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('video')}
                title="Video Call"
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Video</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('personality')}
                title="AI Personality"
                className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {toastMsg && (
        <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {toastMsg}
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
        {messages.length === 0 && !isStreaming && (
          <div className="max-w-2xl mx-auto py-8 sm:py-12 text-center space-y-6">
            <div className="flex justify-center">
              <ApnaOrb
                size="lg"
                theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
                state={voice.isListening ? 'listening' : 'idle'}
                audioLevel={voice.audioLevel}
              />
            </div>

            <div>
              <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                {mode === 'girlfriend'
                  ? `Hi ${profile.displayName}, ${profile.companionName} is here for you`
                  : 'Hello! Welcome to Apna AI'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-md mx-auto">
                {mode === 'girlfriend'
                  ? 'Caring, warm, emotionally intelligent conversation mode without a human avatar. Speak or write in your language anytime.'
                  : 'Ask anything in English, Urdu, Pashto, Arabic, or Hindi. Attach PDFs or images, or enable Web Search for live answers.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {starters.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="min-h-[46px] p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-pink-500 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          const rtl = isRtlText(msg.text);
          const isEditing = editingId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div className="shrink-0 mt-1">
                  <ApnaOrb
                    size="xs"
                    theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
                  />
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[75%] space-y-1.5 ${
                  isUser ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  dir={rtl ? 'rtl' : 'ltr'}
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? mode === 'girlfriend'
                        ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
                        : 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-2 min-w-[240px]">
                      <textarea
                        rows={3}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full p-2 rounded-lg bg-white text-slate-900 text-sm border border-slate-300"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-md bg-slate-200 text-slate-800 text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(msg)}
                          className="px-3 py-1 rounded-md bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 flex flex-wrap gap-2">
                      {msg.sources.map((entry) => {
                        const s = parseSourceEntry(entry);
                        return (
                          <a
                            key={s.uri}
                            href={s.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-300 hover:underline"
                          >
                            <span>{s.title}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Message Toolbar: Copy, Edit, Share, Delete, Audio Play/Pause/Repeat */}
                <div
                  className={`flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleCopy(msg.id, msg.text)}
                    title="Copy message"
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(msg.id);
                      setEditDraft(msg.text);
                    }}
                    title="Edit message"
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShare(msg.text)}
                    title="Share message"
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>

                  {!isUser && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          voice.isSpeaking
                            ? voice.isPaused
                              ? voice.resumeSpeaking()
                              : voice.pauseSpeaking()
                            : voice.speak(msg.text, msg.emotion)
                        }
                        title={voice.isSpeaking && !voice.isPaused ? 'Pause audio' : 'Play audio'}
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer text-indigo-600 dark:text-indigo-400"
                      >
                        {voice.isSpeaking && !voice.isPaused ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {voice.isSpeaking ? (voice.isPaused ? 'Resume' : 'Pause') : 'Listen'}
                        </span>
                      </button>

                      {voice.canRepeat && (
                        <button
                          type="button"
                          onClick={voice.repeatLastSpeech}
                          title="Repeat audio"
                          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}

                  {activeThreadId && (
                    <button
                      type="button"
                      onClick={() => deleteThreadMessage(profile.uid, activeThreadId, msg.id)}
                      title="Delete message"
                      className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Live Streaming Bubble */}
        {isStreaming && (
          <div className="flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 mt-1">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-slate-100 dark:bg-slate-800/85 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70">
              <p className="whitespace-pre-wrap">
                {streamingText || (mode === 'girlfriend' ? `${profile.companionName} is typing...` : 'Thinking...')}
              </p>
            </div>
          </div>
        )}

        {/* Consent-Based Memory Suggestion */}
        {memoryPrompt && (
          <div className="max-w-lg rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Brain className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                  Save to AI Memory? (With your permission)
                </p>
                <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                  {memoryPrompt.title}: {memoryPrompt.content}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSaveSuggestedMemory}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setMemoryPrompt(null)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141720] space-y-2"
      >
        {attachment && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs">
            <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
            <span className="truncate max-w-[200px]">{attachment.name}</span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              className="text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {(voice.isListening || voice.isSpeaking || voice.isTranscribing) && (
          <div className="flex items-center gap-2.5 px-2 py-1 text-xs text-indigo-600 dark:text-cyan-400">
            <VoiceWaveform
              active
              audioLevel={Math.max(0.35, voice.audioLevel)}
              bars={10}
              theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
              className="h-4"
            />
            <span>
              {voice.isTranscribing
                ? 'Transcribing...'
                : voice.isListening
                ? voice.interimText || 'Listening...'
                : 'Speaking response...'}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.txt,.md"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach PDF, Image, or Text"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setUseWebSearch((v) => !v)}
            title="Toggle Live Internet Search"
            className={`min-h-[44px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
              useWebSearch
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={() =>
              voice.isListening ? voice.stopListening() : voice.startListening()
            }
            aria-label={voice.isListening ? 'Stop voice input' : 'Voice input'}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
              voice.isListening
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === 'girlfriend'
                ? `Message ${profile.companionName} in ${profile.preferredLanguage}...`
                : `Ask Apna AI anything in ${profile.preferredLanguage}...`
            }
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <button
            type="submit"
            disabled={isStreaming || (!input.trim() && !attachment)}
            aria-label="Send message"
            className={`min-h-[44px] min-w-[44px] px-4 rounded-xl text-white font-semibold text-sm flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0 ${
              mode === 'girlfriend'
                ? 'bg-gradient-to-r from-pink-600 to-purple-600'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {mode === 'girlfriend' ? <Heart className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
};
