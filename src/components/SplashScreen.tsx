import React, { useState } from 'react';
import {
  ArrowRight,
  Code2,
  Globe,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
} from 'lucide-react';
import { ScreenId } from '../types';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

interface SplashScreenProps {
  onContinue: (targetScreen?: ScreenId, initialPrompt?: string) => void;
  isAuthenticated: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onContinue,
  isAuthenticated,
}) => {
  const [prompt, setPrompt] = useState('');
  const [hoverVoice, setHoverVoice] = useState(false);

  const quickButtons: {
    id: ScreenId;
    label: string;
    icon: typeof MessageSquare;
    accent: string;
  }[] = [
    {
      id: 'chat',
      label: 'AI Chat',
      icon: MessageSquare,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      id: 'voice',
      label: 'Voice Assistant',
      icon: Mic,
      accent: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      id: 'image',
      label: 'Create Image',
      icon: ImageIcon,
      accent: 'text-purple-600 dark:text-purple-400',
    },
    {
      id: 'search',
      label: 'Internet Search',
      icon: Globe,
      accent: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'girlfriend',
      label: 'AI Companion',
      icon: Heart,
      accent: 'text-pink-600 dark:text-pink-400',
    },
    {
      id: 'builder',
      label: 'AI App Builder',
      icon: Code2,
      accent: 'text-cyan-600 dark:text-cyan-300',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onContinue('chat', prompt.trim() || undefined);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#090c14] text-slate-900 dark:text-slate-100 relative overflow-hidden">
      {/* Subtle Futuristic Ambient Gradient Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_24%,rgba(99,102,241,0.16),transparent_55%),radial-gradient(circle_at_75%_75%,rgba(56,189,248,0.1),transparent_50%)]"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          Apna AI
        </span>
        <button
          type="button"
          onClick={() => onContinue('home')}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isAuthenticated ? 'Open Workspace' : 'Sign In'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </header>

      {/* Center Glowing AI Circle + Welcome + Ask Anything */}
      <main className="relative z-10 max-w-3xl w-full mx-auto px-5 py-8 flex-1 flex flex-col items-center justify-center text-center">
        <div
          onMouseEnter={() => setHoverVoice(true)}
          onMouseLeave={() => setHoverVoice(false)}
          className="mb-7"
        >
          <ApnaOrb
            size="xl"
            theme="aurora"
            state={hoverVoice ? 'speaking' : 'idle'}
            audioLevel={hoverVoice ? 0.45 : 0}
          />
        </div>

        <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight text-slate-900 dark:text-white">
          Hello! Welcome to Apna AI
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-lg">
          Your AI, Your World. Chat, speak in real time, create visuals, search the live web, and analyze documents in English, Urdu, and Pashto.
        </p>

        {/* Central Ask Anything Input Box */}
        <form
          onSubmit={handleSubmit}
          className="mt-8 w-full max-w-2xl rounded-2xl bg-white dark:bg-[#121624] border border-slate-200 dark:border-slate-800 p-2 shadow-sm flex items-center gap-2 focus-within:ring-2 focus-within:ring-indigo-500"
        >
          <button
            type="button"
            onClick={() => onContinue('voice')}
            aria-label="Open Voice Assistant"
            title="Voice Assistant"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-cyan-400 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask anything..."
            className="flex-1 min-h-[44px] px-2 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />

          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-600 to-purple-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Ask Apna AI</span>
          </button>
        </form>

        {/* Five Core Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {quickButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => onContinue(btn.id)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#121624] border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-cyan-500/60 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Icon className={`w-4 h-4 ${btn.accent}`} />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-7 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
          <span>Real-time Voice Waveform</span>
          <VoiceWaveform active={hoverVoice} audioLevel={0.4} bars={9} className="h-4" />
        </div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Apna AI · Urdu · Pashto · English · Arabic · Powered by Gemini & Firebase
      </footer>
    </div>
  );
};
