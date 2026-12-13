import React, { useRef, useState } from 'react';
import {
  Code2,
  Globe,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import { StreamAttachment } from '../services/aiClient';
import { ScreenId, SupportedLanguage, UserProfile } from '../types';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

interface HomeHubScreenProps {
  profile: UserProfile;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onNavigate: (screen: ScreenId) => void;
  onSubmitPrompt: (prompt: string, options: { useSearch: boolean; attachment: StreamAttachment | null }) => void;
}

export const HomeHubScreen: React.FC<HomeHubScreenProps> = ({
  profile,
  onChangeLanguage,
  onNavigate,
  onSubmitPrompt,
}) => {
  const [prompt, setPrompt] = useState('');
  const [useSearch, setUseSearch] = useState(false);
  const [attachment, setAttachment] = useState<StreamAttachment | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender: profile.voiceGender ?? 'female',
    micAllowed: profile.micEnabled,
    onTranscript: (text) => {
      setPrompt((prev) => (prev ? `${prev} ${text}` : text));
    },
    onError: (msg) => setVoiceError(msg),
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setVoiceError('Please select a file smaller than 8 MB.');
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned && !attachment) return;
    onSubmitPrompt(cleaned, { useSearch, attachment });
  };

  const actionButtons: {
    id: ScreenId;
    label: string;
    icon: typeof MessageSquare;
    iconColor: string;
  }[] = [
    {
      id: 'chat',
      label: 'AI Chat',
      icon: MessageSquare,
      iconColor: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      id: 'voice',
      label: 'Voice Assistant',
      icon: Mic,
      iconColor: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      id: 'image',
      label: 'Create Image',
      icon: ImageIcon,
      iconColor: 'text-purple-600 dark:text-purple-400',
    },
    {
      id: 'search',
      label: 'Internet Search',
      icon: Globe,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'girlfriend',
      label: 'AI Companion',
      icon: Heart,
      iconColor: 'text-pink-600 dark:text-pink-400',
    },
    {
      id: 'builder',
      label: 'AI App Builder',
      icon: Code2,
      iconColor: 'text-cyan-600 dark:text-cyan-300',
    },
  ];

  const languages: SupportedLanguage[] = ['English', 'Urdu', 'Pashto', 'Arabic', 'Hindi'];

  const suggestions = [
    'Summarize a PDF or write a YouTube script',
    'Write a heartfelt poem in Urdu or Pashto',
    'Search today’s top global science & tech news',
    'Help me debug code or solve a math equation',
  ];

  return (
    <div className="min-h-[calc(100vh-110px)] flex flex-col items-center justify-center px-3 py-6 sm:py-10 text-center">
      <div className="max-w-3xl w-full flex flex-col items-center">
        {/* Centered Animated Glowing AI Circle */}
        <div className="mb-6">
          <ApnaOrb
            size="xl"
            theme="aurora"
            state={voice.isListening ? 'listening' : voice.isSpeaking ? 'speaking' : 'idle'}
            audioLevel={voice.audioLevel}
          />
        </div>

        <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-white">
          Hello! Welcome to Apna AI
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Your AI, Your World · Ready for {profile.displayName}
        </p>

        {/* Live Voice Waveform Indicator when listening */}
        {(voice.isListening || voice.isTranscribing) && (
          <div className="mt-4 inline-flex items-center gap-3 px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs font-medium text-indigo-700 dark:text-indigo-300">
            <VoiceWaveform active audioLevel={Math.max(0.4, voice.audioLevel)} bars={12} className="h-5" />
            <span>
              {voice.isTranscribing
                ? 'Transcribing speech...'
                : voice.interimText || 'Listening... speak now'}
            </span>
          </div>
        )}

        {voiceError && (
          <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{voiceError}</p>
        )}

        {/* Central Ask Anything Composer */}
        <form
          onSubmit={handleSubmit}
          className="mt-7 w-full rounded-2xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 shadow-sm space-y-2 focus-within:ring-2 focus-within:ring-indigo-500"
        >
          {attachment && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Paperclip className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">{attachment.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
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
              title="Attach PDF, Image, or Document"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setUseSearch((v) => !v)}
              title="Toggle Live Internet Search"
              className={`min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                useSearch
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything..."
              className="flex-1 min-h-[44px] px-2 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
              aria-label={voice.isListening ? 'Stop voice input' : 'Microphone input'}
              className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${
                voice.isListening
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-cyan-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="submit"
              disabled={!prompt.trim() && !attachment}
              aria-label="Send prompt"
              className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-600 to-purple-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Primary Mode Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {actionButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onNavigate(btn.id)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-cyan-500/60 text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Icon className={`w-4 h-4 ${btn.iconColor}`} />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        {/* Language Quick Switcher */}
        <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          {languages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => onChangeLanguage(lang)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                profile.preferredLanguage === lang
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm font-semibold'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        {/* Quick Conversation Starters */}
        <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
          {suggestions.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => onSubmitPrompt(text, { useSearch: false, attachment: null })}
              className="min-h-[44px] px-4 py-3 rounded-xl bg-white dark:bg-[#141722] border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-cyan-500/50 transition-colors cursor-pointer"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
