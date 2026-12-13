import {
  AiToolId,
  AppBuilderTarget,
  AppBuilderTemplate,
  ChatMessage,
  ChatMode,
  MemoryCategory,
  MemoryImportance,
  MemoryItem,
  MessageChannel,
  ProposedAssistantAction,
  SupportedLanguage,
  UserProfile,
  VoiceGender,
} from '../types';

export interface CompanionChatResponse {
  reply: string;
  detectedEmotion: string;
  extractedMemories: {
    category: MemoryCategory;
    title: string;
    content: string;
    importance: MemoryImportance;
  }[];
  assistantAction: ProposedAssistantAction;
}

export interface StreamAttachment {
  mimeType: string;
  data: string;
  name?: string;
}

export interface SuggestedMemory {
  category: MemoryCategory;
  title: string;
  content: string;
  importance: MemoryImportance;
}

async function consumeSseStream(
  response: Response,
  onChunk: (chunk: string) => void
): Promise<{
  fullText?: string;
  sources?: string[];
  suggestedMemory?: SuggestedMemory | null;
}> {
  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalMeta: {
    fullText?: string;
    sources?: string[];
    suggestedMemory?: SuggestedMemory | null;
  } = {};

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const evt of events) {
      const line = evt
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (!line) continue;
      const jsonStr = line.slice(6).trim();
      if (!jsonStr) continue;
      const payload = JSON.parse(jsonStr);
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (typeof payload.chunk === 'string') {
        onChunk(payload.chunk);
      }
      if (payload.done) {
        finalMeta = {
          fullText: payload.fullText,
          sources: payload.sources ?? [],
          suggestedMemory: payload.suggestedMemory ?? null,
        };
      }
    }
  }

  return finalMeta;
}

export async function streamApnaChat(params: {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  mode: ChatMode;
  language: SupportedLanguage;
  useSearch: boolean;
  attachment?: StreamAttachment | null;
  profile: UserProfile | null;
  memories: MemoryItem[];
  onChunk: (chunk: string) => void;
}): Promise<{
  fullText: string;
  sources: string[];
  suggestedMemory: SuggestedMemory | null;
}> {
  const res = await fetch('/api/apna/stream-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      history: params.history.slice(-16),
      mode: params.mode,
      language: params.language,
      useSearch: params.useSearch,
      attachment: params.attachment ?? null,
      profile: params.profile ?? {},
      memories: params.memories.slice(0, 25).map((m) => ({
        category: m.category,
        title: m.title,
        content: m.content,
        importance: m.importance,
      })),
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Chat request failed (${res.status})`);
  }

  const meta = await consumeSseStream(res, params.onChunk);
  return {
    fullText: meta.fullText ?? '',
    sources: meta.sources ?? [],
    suggestedMemory: meta.suggestedMemory ?? null,
  };
}

export async function streamAiTool(params: {
  toolId: AiToolId;
  prompt: string;
  language: SupportedLanguage;
  extraOption?: string;
  attachment?: StreamAttachment | null;
  onChunk: (chunk: string) => void;
}): Promise<void> {
  const res = await fetch('/api/apna/tools', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      toolId: params.toolId,
      prompt: params.prompt,
      language: params.language,
      extraOption: params.extraOption ?? '',
      attachment: params.attachment ?? null,
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Tool request failed (${res.status})`);
  }

  await consumeSseStream(res, params.onChunk);
}

export async function searchInternetApna(
  query: string,
  language: SupportedLanguage
): Promise<{ answer: string; sources: { title: string; uri: string }[] }> {
  const res = await fetch('/api/apna/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, language }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Search failed (${res.status})`);
  }

  return res.json();
}

export async function summarizeWebUrl(
  url: string,
  question: string,
  language: SupportedLanguage
): Promise<{ summary: string; url: string }> {
  const res = await fetch('/api/apna/summarize-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, question, language }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `URL summary failed (${res.status})`);
  }

  return res.json();
}

export async function analyzeImageVision(params: {
  imageBase64: string;
  mimeType: string;
  task: 'analyze' | 'ocr' | 'prompt';
  language: SupportedLanguage;
}): Promise<string> {
  const res = await fetch('/api/apna/vision', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Image analysis failed (${res.status})`);
  }

  const data = await res.json();
  return data.result ?? '';
}

export async function createAiArtwork(params: {
  prompt: string;
  style: string;
  language: SupportedLanguage;
}): Promise<{
  title: string;
  description: string;
  palette: string[];
  svg: string;
}> {
  const res = await fetch('/api/apna/design-artwork', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Artwork creation failed (${res.status})`);
  }

  return res.json();
}

export async function sendCompanionChat(params: {
  message: string;
  history: ChatMessage[];
  profile: UserProfile | null;
  memories: MemoryItem[];
  channel: MessageChannel;
  mode?: ChatMode;
}): Promise<CompanionChatResponse> {
  const res = await fetch('/api/companion/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      history: params.history.slice(-16).map((m) => ({
        role: m.role,
        text: m.text,
      })),
      profile: params.profile ?? {},
      memories: params.memories.slice(0, 25).map((m) => ({
        category: m.category,
        title: m.title,
        content: m.content,
        importance: m.importance,
      })),
      channel: params.channel,
      mode: params.mode ?? 'girlfriend',
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Chat request failed (${res.status})`);
  }

  return res.json();
}

export async function fetchCompanionSpeech(params: {
  text: string;
  voiceStyle?: string;
  voiceGender?: VoiceGender;
  emotion?: string;
  language?: SupportedLanguage;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const res = await fetch('/api/companion/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Speech synthesis failed (${res.status})`);
  }

  return res.json();
}

export async function transcribeUserAudio(params: {
  audioBase64: string;
  mimeType: string;
  preferredLanguage: SupportedLanguage;
}): Promise<string> {
  const res = await fetch('/api/companion/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Transcription failed (${res.status})`);
  }

  const data = await res.json();
  return data.text ?? '';
}

export async function searchCompanionWeb(
  query: string,
  language: SupportedLanguage
): Promise<{ answer: string; sources: { title: string; uri: string }[] }> {
  return searchInternetApna(query, language);
}

export function getSpeechLocale(language: SupportedLanguage): string {
  switch (language) {
    case 'Urdu':
      return 'ur-PK';
    case 'Pashto':
      return 'ps-AF';
    case 'Arabic':
      return 'ar-SA';
    case 'Hindi':
      return 'hi-IN';
    default:
      return 'en-US';
  }
}

export interface GeneratedAppPayload {
  name: string;
  packageName: string;
  description: string;
  htmlCode: string;
  nativeCode: string;
  nativeFilename: string;
}

export async function generateAppProject(params: {
  prompt: string;
  target: AppBuilderTarget;
  template: AppBuilderTemplate;
  language: SupportedLanguage;
}): Promise<GeneratedAppPayload> {
  const res = await fetch('/api/apna/app-builder/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `App generation failed (${res.status})`);
  }

  return res.json();
}

export async function modifyAppProject(params: {
  instruction: string;
  target: AppBuilderTarget;
  language: SupportedLanguage;
  htmlCode: string;
  nativeCode: string;
  appName: string;
}): Promise<{
  name: string;
  description: string;
  changelog: string;
  htmlCode: string;
  nativeCode: string;
}> {
  const res = await fetch('/api/apna/app-builder/modify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `App modification failed (${res.status})`);
  }

  return res.json();
}

export async function debugAppProject(params: {
  errorLogs: string;
  target: AppBuilderTarget;
  language: SupportedLanguage;
  htmlCode: string;
  nativeCode: string;
}): Promise<{
  summary: string;
  issues: string[];
  fixedHtmlCode: string;
  fixedNativeCode: string;
}> {
  const res = await fetch('/api/apna/app-builder/debug', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `AI debugging failed (${res.status})`);
  }

  return res.json();
}

export interface ApkBuildResult {
  mode: 'apk_binary' | 'remote_url' | 'gradle_bundle';
  buildId: string;
  appName: string;
  packageName: string;
  fileName: string;
  message?: string;
  apkBase64?: string;
  downloadUrl?: string;
  logs: string[];
  files?: { path: string; content: string }[];
}

export async function buildAndroidApk(params: {
  name: string;
  packageName: string;
  htmlCode: string;
  nativeCode: string;
  target: AppBuilderTarget;
}): Promise<ApkBuildResult> {
  const res = await fetch('/api/apna/app-builder/apk-build', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `APK build request failed (${res.status})`);
  }

  return res.json();
}

