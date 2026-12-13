export type SupportedLanguage =
  | 'English'
  | 'Urdu'
  | 'Pashto'
  | 'Arabic'
  | 'Hindi'
  | 'Other';
export type ThemeMode = 'light' | 'dark';
export type CompanionTone = 'loving' | 'playful' | 'thoughtful' | 'poetic';
export type VoiceStyle = 'warm' | 'gentle' | 'cheerful';
export type VoiceGender = 'female' | 'male';
export type ChatMode = 'assistant' | 'girlfriend';
export type SubscriptionTier = 'free' | 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'canceled';
export type MemoryCategory = 'preference' | 'date' | 'fact' | 'emotion' | 'goal';
export type MemoryImportance = 'high' | 'medium' | 'low';
export type MessageChannel = 'chat' | 'voice' | 'video';

export type ScreenId =
  | 'splash'
  | 'auth'
  | 'home'
  | 'chat'
  | 'girlfriend'
  | 'voice'
  | 'video'
  | 'image'
  | 'search'
  | 'tools'
  | 'memory'
  | 'personality'
  | 'profile'
  | 'privacy'
  | 'assistant'
  | 'builder';

export type AuthSubScreen = 'login' | 'signup' | 'google' | 'phone' | 'forgot';

export interface UserProfile {
  uid: string;
  displayName: string;
  companionName: string;
  preferredLanguage: SupportedLanguage;
  theme: ThemeMode;
  tone: CompanionTone;
  voiceStyle: VoiceStyle;
  voiceGender?: VoiceGender;
  memoryConsent?: boolean;
  warmth: number;
  humor: number;
  romance: number;
  intelligence: number;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: SubscriptionStatus;
  micEnabled: boolean;
  cameraEnabled: boolean;
  notificationsAuthorized: boolean;
  assistantActionsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phoneNumber: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemoryItem {
  id: string;
  userId: string;
  category: MemoryCategory;
  title: string;
  content: string;
  importance: MemoryImportance;
  source: 'manual' | 'ai_extracted';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatThread {
  id: string;
  userId: string;
  title: string;
  mode: ChatMode;
  language: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ThreadMessage {
  id: string;
  userId: string;
  threadId: string;
  role: 'user' | 'assistant';
  text: string;
  language: string;
  emotion: string;
  channel: MessageChannel;
  sources: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  text: string;
  language: string;
  emotion: string;
  channel: MessageChannel;
  createdAt?: unknown;
}

export interface AssistantItem {
  id: string;
  userId: string;
  itemType: 'reminder' | 'note';
  title: string;
  details: string;
  dueAt: string;
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssistantActionType =
  | 'none'
  | 'create_reminder'
  | 'create_note'
  | 'open_app'
  | 'toggle_theme'
  | 'request_call'
  | 'request_message'
  | 'read_notifications'
  | 'web_search';

export interface ProposedAssistantAction {
  actionType: AssistantActionType;
  title?: string;
  details?: string;
  dueAt?: string;
  target?: string;
  requiresConfirmation: boolean;
}

export type AiToolId =
  | 'story'
  | 'essay'
  | 'translate'
  | 'code'
  | 'math'
  | 'pdf'
  | 'summarize'
  | 'youtube'
  | 'social';

export type AppBuilderTarget = 'android' | 'ios' | 'web' | 'game' | 'business';

export type AppBuilderTemplate =
  | 'blank'
  | 'chat'
  | 'social'
  | 'shopping'
  | 'business';

export interface AppProject {
  id: string;
  userId: string;
  name: string;
  target: AppBuilderTarget;
  template: AppBuilderTemplate;
  language: SupportedLanguage;
  prompt: string;
  description: string;
  htmlCode: string;
  nativeCode: string;
  packageName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  displayNameMax: 80,
  companionNameMax: 40,
  threadTitleMax: 120,
  threadMessageMax: 16000,
  memoryTitleMax: 120,
  memoryContentMax: 600,
  messageTextMax: 4000,
  assistantTitleMax: 140,
  assistantDetailsMax: 1000,
  assistantDueMax: 64,
  emailMax: 200,
  phoneMax: 32,
  appNameMax: 120,
  appPromptMax: 2000,
  appDescriptionMax: 600,
  appCodeMax: 120000,
  appPackageMax: 120,
} as const;

export const STUDIO_SAMPLE_ASSETS = {
  aurora: '/src/assets/images/aurora_mountain_sample_1796338391387.jpg',
  crystal: '/src/assets/images/abstract_crystal_sample_1796338391230.jpg',
  sanctuary: '/src/assets/images/sanctuary_backdrop_1796334907728.jpg',
} as const;
