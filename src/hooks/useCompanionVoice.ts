import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchCompanionSpeech,
  getSpeechLocale,
  transcribeUserAudio,
} from '../services/aiClient';
import { SupportedLanguage, VoiceGender } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export function useCompanionVoice(options: {
  language: SupportedLanguage;
  voiceStyle: string;
  voiceGender?: VoiceGender;
  micAllowed: boolean;
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
}) {
  const {
    language,
    voiceStyle,
    voiceGender = 'female',
    micAllowed,
    onTranscript,
    onError,
  } = options;

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechIdRef = useRef(0);
  const lastSpokenRef = useRef<{ text: string; emotion: string } | null>(null);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopSpeaking = useCallback(() => {
    speechIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopMeter();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [stopMeter]);

  const pauseSpeaking = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPaused(true);
      stopMeter();
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      stopMeter();
    }
  }, [stopMeter]);

  const resumeSpeaking = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.play().catch(() => {});
      setIsPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
    };
  }, [stopListening, stopSpeaking]);

  const speak = useCallback(
    async (text: string, emotion = 'affectionate') => {
      if (!text.trim() || speakerMuted) return;
      stopSpeaking();
      lastSpokenRef.current = { text, emotion };
      const mySpeechId = ++speechIdRef.current;
      setIsSpeaking(true);
      setIsPaused(false);

      try {
        const { audioBase64 } = await fetchCompanionSpeech({
          text,
          voiceStyle,
          voiceGender,
          emotion,
          language,
        });

        if (mySpeechId !== speechIdRef.current) return;

        const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
        audioRef.current = audio;

        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = audioCtxRef.current ?? new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevel = () => {
            if (mySpeechId !== speechIdRef.current || audio.ended) {
              stopMeter();
              return;
            }
            if (!audio.paused) {
              analyser.getByteFrequencyData(dataArray);
              let sum = 0;
              for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
              }
              const avg = sum / (dataArray.length * 255);
              setAudioLevel(Math.min(1, avg * 2.4));
            }
            rafRef.current = requestAnimationFrame(updateLevel);
          };
          rafRef.current = requestAnimationFrame(updateLevel);
        } catch {
          const pulse = () => {
            if (mySpeechId !== speechIdRef.current || !audioRef.current || audioRef.current.ended) {
              stopMeter();
              return;
            }
            if (!audioRef.current.paused) {
              setAudioLevel(0.25 + Math.random() * 0.55);
            }
            rafRef.current = requestAnimationFrame(pulse);
          };
          rafRef.current = requestAnimationFrame(pulse);
        }

        audio.onended = () => {
          if (mySpeechId === speechIdRef.current) {
            stopMeter();
            setIsSpeaking(false);
            setIsPaused(false);
          }
        };
        audio.onerror = () => {
          if (mySpeechId === speechIdRef.current) {
            stopMeter();
            setIsSpeaking(false);
            setIsPaused(false);
          }
        };

        await audio.play();
      } catch {
        if (mySpeechId !== speechIdRef.current) return;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = getSpeechLocale(language);
          utterance.pitch = voiceGender === 'male' ? 0.92 : 1.08;
          utterance.rate = 0.97;

          let frameId: number | null = null;
          const animateSynth = () => {
            if (mySpeechId !== speechIdRef.current || !window.speechSynthesis.speaking) {
              setAudioLevel(0);
              return;
            }
            setAudioLevel(0.2 + Math.random() * 0.5);
            frameId = requestAnimationFrame(animateSynth);
          };

          utterance.onstart = () => {
            frameId = requestAnimationFrame(animateSynth);
          };
          utterance.onend = () => {
            if (frameId) cancelAnimationFrame(frameId);
            setAudioLevel(0);
            setIsSpeaking(false);
            setIsPaused(false);
          };
          utterance.onerror = () => {
            if (frameId) cancelAnimationFrame(frameId);
            setAudioLevel(0);
            setIsSpeaking(false);
            setIsPaused(false);
          };

          window.speechSynthesis.speak(utterance);
        } else {
          setIsSpeaking(false);
          onError?.('Audio playback is unavailable in this browser.');
        }
      }
    },
    [language, onError, speakerMuted, stopMeter, stopSpeaking, voiceGender, voiceStyle]
  );

  const repeatLastSpeech = useCallback(() => {
    if (lastSpokenRef.current) {
      speak(lastSpokenRef.current.text, lastSpokenRef.current.emotion);
    }
  }, [speak]);

  const startListening = useCallback(async () => {
    if (!micAllowed) {
      onError?.('Microphone permission is disabled in Privacy & Security Settings.');
      return;
    }

    stopSpeaking();

    const RecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (RecognitionCtor) {
      try {
        const recognition = new RecognitionCtor();
        recognition.lang = getSpeechLocale(language);
        recognition.interimResults = true;
        recognition.continuous = false;

        let finalTranscript = '';

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) {
              finalTranscript += result[0].transcript + ' ';
            } else {
              interim += result[0].transcript;
            }
          }
          setInterimText(interim || finalTranscript);
        };

        recognition.onerror = (ev) => {
          if (ev.error === 'not-allowed') {
            onError?.('Microphone access was denied by your browser.');
          }
          setIsListening(false);
          setInterimText('');
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimText('');
          const cleaned = finalTranscript.trim();
          if (cleaned) {
            onTranscript(cleaned);
          }
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        if (blob.size < 400) return;

        setIsTranscribing(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              resolve(result.split(',')[1] ?? '');
            };
            reader.onerror = () => reject(new Error('Failed to read audio recording.'));
            reader.readAsDataURL(blob);
          });

          const text = await transcribeUserAudio({
            audioBase64: base64,
            mimeType,
            preferredLanguage: language,
          });
          if (text.trim()) {
            onTranscript(text.trim());
          }
        } catch (err) {
          onError?.(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setIsTranscribing(false);
        }
      };

      setIsListening(true);
      recorder.start();
    } catch {
      onError?.('Unable to access microphone. Please grant browser audio permissions.');
      setIsListening(false);
    }
  }, [language, micAllowed, onError, onTranscript, stopSpeaking]);

  return {
    isSpeaking,
    isPaused,
    isListening,
    isTranscribing,
    interimText,
    speakerMuted,
    setSpeakerMuted,
    audioLevel,
    canRepeat: Boolean(lastSpokenRef.current),
    speak,
    stopSpeaking,
    pauseSpeaking,
    resumeSpeaking,
    repeatLastSpeech,
    startListening,
    stopListening,
  };
}
