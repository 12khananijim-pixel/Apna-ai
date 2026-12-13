import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AriaAvatar } from './AriaAvatar';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import { sendCompanionChat } from '../services/aiClient';
import { addChatMessage } from '../services/companionDb';
import { ChatMessage, MemoryItem, SupportedLanguage, UserProfile } from '../types';

interface VideoCallScreenProps {
  profile: UserProfile;
  messages: ChatMessage[];
  memories: MemoryItem[];
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onEndCall: () => void;
}

export const VideoCallScreen: React.FC<VideoCallScreenProps> = ({
  profile,
  messages,
  memories,
  onChangeLanguage,
  onEndCall,
}) => {
  const [seconds, setSeconds] = useState(0);
  const [emotion, setEmotion] = useState('affectionate');
  const [caption, setCaption] = useState(
    `Hello ${profile.displayName}, it feels wonderful seeing you. Tap Speak anytime.`
  );
  const [showCaptions, setShowCaptions] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const userVideoRef = useRef<HTMLVideoElement | null>(null);
  const userStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const stopCamera = () => {
    if (userStreamRef.current) {
      userStreamRef.current.getTracks().forEach((t) => t.stop());
      userStreamRef.current = null;
    }
    setCameraOn(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const toggleCamera = async () => {
    setErrorMsg(null);
    if (cameraOn) {
      stopCamera();
      return;
    }
    if (!profile.cameraEnabled) {
      setErrorMsg('Camera permission is disabled in Privacy & Security Settings.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      userStreamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (userVideoRef.current) {
          userVideoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setErrorMsg('Unable to access camera. Check browser permissions.');
    }
  };

  const handleUserSpeech = async (transcript: string) => {
    if (!transcript.trim()) return;
    setErrorMsg(null);
    setProcessing(true);

    try {
      await addChatMessage(profile.uid, {
        role: 'user',
        text: transcript,
        language: profile.preferredLanguage,
        emotion: 'neutral',
        channel: 'video',
      });

      const res = await sendCompanionChat({
        message: transcript,
        history: messages,
        profile,
        memories,
        channel: 'video',
      });

      setCaption(res.reply);
      setEmotion(res.detectedEmotion || 'happy');

      await addChatMessage(profile.uid, {
        role: 'assistant',
        text: res.reply,
        language: profile.preferredLanguage,
        emotion: res.detectedEmotion || 'happy',
        channel: 'video',
      });

      await voice.speak(res.reply, res.detectedEmotion || 'happy');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Video call response failed.');
    } finally {
      setProcessing(false);
    }
  };

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender: profile.voiceGender ?? 'female',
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

  const handleEnd = () => {
    voice.stopSpeaking();
    voice.stopListening();
    stopCamera();
    onEndCall();
  };

  const languages: SupportedLanguage[] = ['English', 'Urdu', 'Pashto', 'Arabic', 'Hindi', 'Other'];

  return (
    <div className="fixed inset-0 z-50 bg-[#120918] text-white flex flex-col">
      <div className="relative flex-1 max-w-5xl w-full mx-auto sm:my-4 overflow-hidden sm:rounded-3xl">
        <AriaAvatar
          name={profile.companionName}
          emotion={emotion}
          isSpeaking={voice.isSpeaking}
          isListening={voice.isListening}
          audioLevel={voice.audioLevel}
          variant="fullscreen"
        />

        {/* Top Call Timer & Language */}
        <div className="absolute top-14 left-4 right-4 flex items-center justify-between gap-3 pointer-events-auto">
          <div>
            <h2 className="text-lg font-bold drop-shadow">{profile.companionName}</h2>
            <p className="text-xs font-mono text-pink-200">{formatTimer(seconds)}</p>
          </div>
          <select
            aria-label="Video call language"
            value={profile.preferredLanguage}
            onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md border border-white/15 text-xs text-white focus:outline-none cursor-pointer"
          >
            {languages.map((lang) => (
              <option key={lang} value={lang} className="text-slate-900">
                {lang}
              </option>
            ))}
          </select>
        </div>

        {/* Optional User Self-View PiP */}
        {cameraOn && (
          <div className="absolute top-28 right-4 w-28 h-36 sm:w-36 sm:h-48 rounded-2xl overflow-hidden border border-white/25 bg-black shadow-lg">
            <video
              ref={userVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
        )}

        {/* Live Captions & Status Overlay */}
        <div className="absolute bottom-24 left-4 right-4 flex flex-col items-center gap-2 pointer-events-none">
          {errorMsg && (
            <div className="px-3.5 py-2 rounded-xl bg-rose-950/85 border border-rose-700 text-xs text-rose-100 pointer-events-auto">
              {errorMsg}
            </div>
          )}
          {showCaptions && (
            <div className="max-w-xl w-full px-4 py-3 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 text-center">
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed">
                {voice.isListening
                  ? voice.interimText || 'Listening...'
                  : processing
                  ? `${profile.companionName} is thinking...`
                  : caption}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Control Dock */}
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              const next = !voice.speakerMuted;
              voice.setSpeakerMuted(next);
              if (next) voice.stopSpeaking();
            }}
            aria-label={voice.speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:bg-black/75 cursor-pointer"
          >
            {voice.speakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
            className={`min-h-[48px] min-w-[48px] rounded-2xl backdrop-blur-md border flex items-center justify-center cursor-pointer ${
              cameraOn
                ? 'bg-purple-600/80 border-purple-400 text-white'
                : 'bg-black/55 border-white/15 text-white hover:bg-black/75'
            }`}
          >
            {cameraOn ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
          </button>

          <button
            type="button"
            disabled={processing || voice.isTranscribing}
            onClick={() =>
              voice.isListening ? voice.stopListening() : voice.startListening()
            }
            className={`min-h-[48px] px-5 py-2.5 rounded-2xl font-semibold text-sm flex items-center gap-2 cursor-pointer ${
              voice.isListening
                ? 'bg-pink-500 text-white'
                : 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
            }`}
          >
            {processing || voice.isTranscribing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : voice.isListening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
            <span>
              {voice.isListening
                ? 'Stop'
                : voice.isSpeaking
                ? 'Interrupt'
                : 'Speak'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            aria-label="Toggle captions"
            className={`min-h-[48px] min-w-[48px] rounded-2xl backdrop-blur-md border flex items-center justify-center cursor-pointer ${
              showCaptions
                ? 'bg-white/20 border-white/30'
                : 'bg-black/55 border-white/15'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleEnd}
            aria-label="End video call"
            className="min-h-[48px] min-w-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center cursor-pointer"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
