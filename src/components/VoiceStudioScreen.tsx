import React, { useEffect, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import { sendCompanionChat } from '../services/aiClient';
import {
  addChatMessage,
  addMemory,
  updatePersonalitySettings,
} from '../services/companionDb';
import {
  ChatMessage,
  ChatMode,
  MemoryItem,
  SupportedLanguage,
  UserProfile,
  VoiceGender,
} from '../types';
import { ApnaOrb, VoiceWaveform } from './ApnaOrb';

interface VoiceStudioScreenProps {
  profile: UserProfile;
  messages: ChatMessage[];
  memories: MemoryItem[];
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onEndCall: () => void;
}

export const VoiceStudioScreen: React.FC<VoiceStudioScreenProps> = ({
  profile,
  messages,
  memories,
  onChangeLanguage,
  onEndCall,
}) => {
  const [mode, setMode] = useState<ChatMode>('assistant');
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(
    profile.voiceGender ?? 'female'
  );
  const [seconds, setSeconds] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [lastReply, setLastReply] = useState(
    `Hello ${profile.displayName}. Tap Speak to start a real-time voice conversation.`
  );
  const [lastUserSpeech, setLastUserSpeech] = useState('');
  const [emotion, setEmotion] = useState('helpful');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleGenderSwitch = async (gender: VoiceGender) => {
    setVoiceGender(gender);
    await updatePersonalitySettings(profile.uid, {
      companionName: profile.companionName,
      tone: profile.tone,
      voiceStyle: profile.voiceStyle,
      voiceGender: gender,
      warmth: profile.warmth,
      humor: profile.humor,
      romance: profile.romance,
      intelligence: profile.intelligence,
    });
  };

  const handleUserSpeech = async (transcript: string) => {
    if (!transcript.trim()) return;
    setLastUserSpeech(transcript);
    setErrorMsg(null);
    setProcessing(true);

    try {
      await addChatMessage(profile.uid, {
        role: 'user',
        text: transcript,
        language: profile.preferredLanguage,
        emotion: 'neutral',
        channel: 'voice',
      });

      const res = await sendCompanionChat({
        message: transcript,
        history: messages,
        profile: { ...profile, voiceGender },
        memories,
        channel: 'voice',
        mode,
      });

      setLastReply(res.reply);
      setEmotion(res.detectedEmotion || 'warm');

      await addChatMessage(profile.uid, {
        role: 'assistant',
        text: res.reply,
        language: profile.preferredLanguage,
        emotion: res.detectedEmotion || 'warm',
        channel: 'voice',
      });

      if (profile.memoryConsent !== false && res.extractedMemories?.length) {
        const existingTitles = new Set(memories.map((m) => m.title.toLowerCase()));
        for (const mem of res.extractedMemories.slice(0, 1)) {
          if (!existingTitles.has(mem.title.toLowerCase())) {
            await addMemory(profile.uid, {
              ...mem,
              source: 'ai_extracted',
            });
          }
        }
      }

      await voice.speak(res.reply, res.detectedEmotion || 'warm');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Voice response failed.');
    } finally {
      setProcessing(false);
    }
  };

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender,
    micAllowed: profile.micEnabled,
    onTranscript: handleUserSpeech,
    onError: (msg) => setErrorMsg(msg),
  });

  const formatTimer = (total: number) => {
    const mins = Math.floor(total / 60)
      .toString()
      .padStart(2, '0');
    const secs = (total % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const languages: SupportedLanguage[] = [
    'English',
    'Urdu',
    'Pashto',
    'Arabic',
    'Hindi',
  ];

  return (
    <div className="min-h-[calc(100vh-140px)] rounded-3xl bg-gradient-to-b from-[#131828] via-[#171226] to-[#0f111a] text-white p-6 sm:p-8 flex flex-col justify-between border border-slate-800">
      {/* Header & Voice Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-indigo-300 font-medium">
            Voice AI · {mode === 'girlfriend' ? profile.companionName : 'Apna AI Assistant'}
          </p>
          <h2 className="text-xl font-bold mt-0.5">Real-Time Voice Studio</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white/10 gap-1">
            <button
              type="button"
              onClick={() => setMode('assistant')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'assistant' ? 'bg-indigo-600 text-white' : 'text-white/75'
              }`}
            >
              Apna AI
            </button>
            <button
              type="button"
              onClick={() => setMode('girlfriend')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'girlfriend' ? 'bg-pink-600 text-white' : 'text-white/75'
              }`}
            >
              AI Girlfriend
            </button>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-white/10 gap-1">
            <button
              type="button"
              onClick={() => handleGenderSwitch('female')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                voiceGender === 'female' ? 'bg-white text-slate-900' : 'text-white/75'
              }`}
            >
              Female Voice
            </button>
            <button
              type="button"
              onClick={() => handleGenderSwitch('male')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                voiceGender === 'male' ? 'bg-white text-slate-900' : 'text-white/75'
              }`}
            >
              Male Voice
            </button>
          </div>

          <select
            aria-label="Voice language"
            value={profile.preferredLanguage}
            onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
            className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-xs text-white cursor-pointer"
          >
            {languages.map((lang) => (
              <option key={lang} value={lang} className="text-slate-900">
                {lang}
              </option>
            ))}
          </select>

          <span className="font-mono text-xs text-indigo-200">{formatTimer(seconds)}</span>
        </div>
      </div>

      {/* Center Visualizer — Glowing AI Circle + Live Voice Waveform */}
      <div className="my-8 flex flex-col items-center text-center space-y-6">
        <ApnaOrb
          size="xl"
          theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
          state={
            voice.isListening
              ? 'listening'
              : processing || voice.isTranscribing
              ? 'thinking'
              : voice.isSpeaking && !voice.isPaused
              ? 'speaking'
              : 'idle'
          }
          audioLevel={voice.audioLevel}
        />

        <VoiceWaveform
          active={voice.isListening || (voice.isSpeaking && !voice.isPaused)}
          audioLevel={voice.audioLevel}
          bars={24}
          theme={mode === 'girlfriend' ? 'companion' : 'aurora'}
          className="h-10"
        />

        <div className="space-y-2 max-w-xl">
          <p className="text-xs uppercase tracking-wider text-indigo-300 font-semibold">
            {voice.isListening
              ? 'Listening...'
              : voice.isTranscribing
              ? 'Transcribing...'
              : processing
              ? 'Thinking...'
              : voice.isPaused
              ? 'Audio Paused'
              : voice.isSpeaking
              ? `Speaking (${voiceGender} · ${emotion})`
              : 'Ready'}
          </p>

          {voice.interimText && (
            <p className="text-sm text-pink-200 italic">“{voice.interimText}”</p>
          )}
          {!voice.interimText && lastUserSpeech && (
            <p className="text-xs text-white/60">You: “{lastUserSpeech}”</p>
          )}
          <p className="text-base sm:text-lg text-white/95 leading-relaxed">{lastReply}</p>
        </div>

        {errorMsg && (
          <p className="text-xs text-rose-300 bg-rose-950/60 border border-rose-800 px-3.5 py-2 rounded-xl">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Play, Pause, Repeat, Mic, Mute, End Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            const next = !voice.speakerMuted;
            voice.setSpeakerMuted(next);
            if (next) voice.stopSpeaking();
          }}
          className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
        >
          {voice.speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{voice.speakerMuted ? 'Muted' : 'Speaker'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (voice.isSpeaking && !voice.isPaused) {
              voice.pauseSpeaking();
            } else if (voice.isPaused) {
              voice.resumeSpeaking();
            } else {
              voice.speak(lastReply, emotion);
            }
          }}
          className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center gap-2 text-xs font-medium cursor-pointer"
        >
          {voice.isSpeaking && !voice.isPaused ? (
            <>
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>{voice.isPaused ? 'Resume' : 'Play'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!voice.canRepeat}
          onClick={voice.repeatLastSpeech}
          className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center gap-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Repeat</span>
        </button>

        <button
          type="button"
          disabled={processing || voice.isTranscribing}
          onClick={() =>
            voice.isListening ? voice.stopListening() : voice.startListening()
          }
          className={`min-h-[52px] px-6 py-3 rounded-2xl font-semibold text-sm flex items-center gap-2 cursor-pointer ${
            voice.isListening
              ? 'bg-rose-600 text-white'
              : 'bg-gradient-to-r from-indigo-600 to-pink-600 text-white'
          }`}
        >
          {processing || voice.isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : voice.isListening ? (
            <MicOff className="w-4 h-4" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
          <span>{voice.isListening ? 'Stop & Send' : 'Tap to Speak'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            voice.stopSpeaking();
            voice.stopListening();
            onEndCall();
          }}
          className="min-h-[48px] px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-2 text-xs font-semibold cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
          <span>Exit</span>
        </button>
      </div>
    </div>
  );
};
