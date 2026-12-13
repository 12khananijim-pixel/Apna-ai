import React from 'react';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

interface AriaAvatarProps {
  name: string;
  emotion: string;
  isSpeaking: boolean;
  isListening: boolean;
  audioLevel: number;
  variant?: 'card' | 'fullscreen';
}

export const AriaAvatar: React.FC<AriaAvatarProps> = ({
  name,
  emotion,
  isSpeaking,
  isListening,
  audioLevel,
  variant = 'card',
}) => {
  return (
    <div
      className={`relative overflow-hidden select-none bg-gradient-to-b from-[#130d1d] via-[#170f28] to-[#0b0d17] flex flex-col items-center justify-center ${
        variant === 'fullscreen'
          ? 'w-full h-full rounded-none sm:rounded-3xl'
          : 'w-full h-full rounded-3xl'
      }`}
    >
      {/* Ambient Resonance Backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          opacity: isSpeaking ? 0.45 + audioLevel * 0.45 : isListening ? 0.45 : 0.22,
          background:
            'radial-gradient(circle at 50% 45%, rgba(236, 72, 153, 0.35), rgba(99, 102, 241, 0.2) 55%, transparent 80%)',
        }}
      />

      {/* Top Disclosure Pill */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3 pointer-events-none">
        <div className="px-3 py-1.5 rounded-lg bg-black/45 backdrop-blur-md text-[11px] font-medium text-white/90 border border-white/10">
          {name} · Abstract AI Voice Orb
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-black/45 backdrop-blur-md text-[11px] font-medium text-pink-200 capitalize border border-white/10">
          {isListening ? 'Listening' : isSpeaking ? `Speaking · ${emotion}` : emotion}
        </div>
      </div>

      {/* Central Glowing Companion Orb + Waveform (Zero Human Faces) */}
      <div className="relative z-10 flex flex-col items-center gap-6">
        <ApnaOrb
          size="xl"
          theme="companion"
          state={isListening ? 'listening' : isSpeaking ? 'speaking' : 'idle'}
          audioLevel={audioLevel}
        />

        <VoiceWaveform
          active={isSpeaking || isListening}
          audioLevel={audioLevel}
          bars={22}
          theme="companion"
          className="h-10"
        />
      </div>
    </div>
  );
};
