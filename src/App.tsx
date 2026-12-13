import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Brain,
  Code2,
  Globe,
  Heart,
  Home,
  Image as ImageIcon,
  Lock,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Plus,
  Sliders,
  Sun,
  Trash2,
  User as UserIcon,
  Wrench,
  X,
} from 'lucide-react';
import { AiToolsScreen } from './components/AiToolsScreen';
import { ApnaChatWorkspace, PendingChatRequest } from './components/ApnaChatWorkspace';
import { ApnaLogoMark } from './components/ApnaOrb';
import { AppBuilderScreen } from './components/AppBuilderScreen';
import { AuthScreen } from './components/AuthScreen';
import { HomeHubScreen } from './components/HomeHubScreen';
import { ImageStudioScreen } from './components/ImageStudioScreen';
import { InternetSearchScreen } from './components/InternetSearchScreen';
import {
  MemoryManagementScreen,
  PersonalitySettingsScreen,
} from './components/PersonalityMemoryScreens';
import {
  MobileAssistantScreen,
  PrivacySecurityScreen,
  UserProfileScreen,
} from './components/ProfilePrivacyAssistantScreens';
import { SplashScreen } from './components/SplashScreen';
import { VideoCallScreen } from './components/VideoCallScreen';
import { VoiceStudioScreen } from './components/VoiceStudioScreen';
import { auth } from './firebase';
import {
  createThread,
  deleteThread,
  ensureUserDocuments,
  subscribeAppProjects,
  subscribeAssistantItems,
  subscribeMemories,
  subscribeMessages,
  subscribePrivateInfo,
  subscribeThreadMessages,
  subscribeThreads,
  subscribeUserProfile,
  updateProfilePreferences,
} from './services/companionDb';
import {
  AppProject,
  AssistantItem,
  ChatMessage,
  ChatMode,
  ChatThread,
  MemoryItem,
  ScreenId,
  SupportedLanguage,
  ThemeMode,
  ThreadMessage,
  UserPrivateInfo,
  UserProfile,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [postAuthScreen, setPostAuthScreen] = useState<ScreenId>('home');
  const [pendingChatRequest, setPendingChatRequest] = useState<PendingChatRequest | null>(null);
  const [localTheme, setLocalTheme] = useState<ThemeMode>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [legacyMessages, setLegacyMessages] = useState<ChatMessage[]>([]);
  const [assistantItems, setAssistantItems] = useState<AssistantItem[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<ThreadMessage[]>([]);
  const [appProjects, setAppProjects] = useState<AppProject[]>([]);

  useEffect(() => {
    const activeTheme = profile?.theme ?? localTheme;
    document.documentElement.classList.toggle('dark', activeTheme === 'dark');
  }, [localTheme, profile?.theme]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          await ensureUserDocuments(firebaseUser);
        } catch (err) {
          console.error('Failed to ensure user docs:', err);
        }
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setMemories([]);
        setLegacyMessages([]);
        setAssistantItems([]);
        setThreads([]);
        setActiveThreadId(null);
        setThreadMessages([]);
        setAppProjects([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const unsubProfile = subscribeUserProfile(user.uid, (data) => {
      if (data) setProfile(data);
    });
    const unsubPrivate = subscribePrivateInfo(user.uid, setPrivateInfo);
    const unsubMemories = subscribeMemories(user.uid, setMemories);
    const unsubMessages = subscribeMessages(user.uid, setLegacyMessages);
    const unsubAssistant = subscribeAssistantItems(user.uid, setAssistantItems);
    const unsubThreads = subscribeThreads(user.uid, (items) => {
      setThreads(items);
    });
    const unsubAppProjects = subscribeAppProjects(user.uid, setAppProjects);

    return () => {
      unsubProfile();
      unsubPrivate();
      unsubMemories();
      unsubMessages();
      unsubAssistant();
      unsubThreads();
      unsubAppProjects();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!user || !activeThreadId) {
      setThreadMessages([]);
      return;
    }
    const unsub = subscribeThreadMessages(user.uid, activeThreadId, setThreadMessages);
    return () => unsub();
  }, [user, activeThreadId]);

  const handleToggleTheme = async () => {
    const current = profile?.theme ?? localTheme;
    const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
    setLocalTheme(next);
    if (profile) {
      await updateProfilePreferences(profile.uid, {
        displayName: profile.displayName,
        preferredLanguage: profile.preferredLanguage,
        theme: next,
      });
    }
  };

  const handleChangeLanguage = async (lang: SupportedLanguage) => {
    if (!profile) return;
    await updateProfilePreferences(profile.uid, {
      displayName: profile.displayName,
      preferredLanguage: lang,
      theme: profile.theme,
    });
  };

  const handleNewChat = async (mode: ChatMode = 'assistant') => {
    if (!profile) return;
    const newId = await createThread(profile.uid, {
      title: mode === 'girlfriend' ? `${profile.companionName} Chat` : 'New Chat',
      mode,
      language: profile.preferredLanguage,
    });
    setActiveThreadId(newId);
    setScreen(mode === 'girlfriend' ? 'girlfriend' : 'chat');
    setMobileMenuOpen(false);
  };

  const handleOpenMode = (target: ScreenId) => {
    if (target === 'chat' || target === 'girlfriend') {
      const desiredMode: ChatMode = target === 'girlfriend' ? 'girlfriend' : 'assistant';
      const currentThread = threads.find((t) => t.id === activeThreadId);
      if (!currentThread || currentThread.mode !== desiredMode) {
        const match = threads.find((t) => t.mode === desiredMode);
        setActiveThreadId(match ? match.id : null);
      }
    }
    setScreen(target);
    setMobileMenuOpen(false);
  };

  const handleHomePromptSubmit = (
    prompt: string,
    options: { useSearch: boolean; attachment: PendingChatRequest['attachment'] }
  ) => {
    setActiveThreadId(null);
    setPendingChatRequest({
      prompt,
      useSearch: options.useSearch,
      attachment: options.attachment,
    });
    setScreen('chat');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090c14] text-slate-700 dark:text-slate-200">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium">Loading Apna AI...</p>
        </div>
      </div>
    );
  }

  if (screen === 'splash') {
    return (
      <SplashScreen
        isAuthenticated={Boolean(user)}
        onContinue={(targetScreen, initialPrompt) => {
          const dest = targetScreen ?? 'home';
          if (initialPrompt) {
            setPendingChatRequest({ prompt: initialPrompt, useSearch: false, attachment: null });
          }
          if (user) {
            handleOpenMode(dest);
          } else {
            setPostAuthScreen(dest);
            setScreen('auth');
          }
        }}
      />
    );
  }

  if (!user || screen === 'auth') {
    return (
      <AuthScreen
        onBackToSplash={() => setScreen('splash')}
        onAuthenticated={() => handleOpenMode(postAuthScreen)}
      />
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090c14] text-slate-700 dark:text-slate-200">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-medium">Preparing your Apna AI workspace...</p>
        </div>
      </div>
    );
  }

  const navItems: { id: ScreenId; label: string; icon: typeof MessageSquare }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'voice', label: 'Voice Assistant', icon: Mic },
    { id: 'image', label: 'Create & Edit Image', icon: ImageIcon },
    { id: 'search', label: 'Internet Search', icon: Globe },
    { id: 'girlfriend', label: 'AI Companion', icon: Heart },
    { id: 'builder', label: 'AI App Builder', icon: Code2 },
    { id: 'tools', label: 'AI Tools & PDF', icon: Wrench },
    { id: 'memory', label: 'AI Memory', icon: Brain },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#10131e] border-r border-slate-200 dark:border-slate-800">
      {/* Brand + New Chat */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleOpenMode('home')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <ApnaLogoMark className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-display font-bold text-slate-900 dark:text-white truncate">
                Apna AI
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Your AI, Your World.
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleNewChat(screen === 'girlfriend' ? 'girlfriend' : 'assistant')}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Primary Modules */}
      <div className="p-3 space-y-1 border-b border-slate-200 dark:border-slate-800">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpenMode(item.id)}
              className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                active
                  ? item.id === 'girlfriend'
                    ? 'bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 font-semibold'
                    : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-cyan-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        <p className="px-2 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
          Chat History
        </p>
        {threads.length === 0 ? (
          <p className="px-2 py-2 text-xs text-slate-400">
            No saved chats yet. Start typing to save history.
          </p>
        ) : (
          threads.map((t) => {
            const selected = activeThreadId === t.id && (screen === 'chat' || screen === 'girlfriend');
            return (
              <div
                key={t.id}
                className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-xs transition-colors ${
                  selected
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveThreadId(t.id);
                    setScreen(t.mode === 'girlfriend' ? 'girlfriend' : 'chat');
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                >
                  {t.mode === 'girlfriend' ? (
                    <Heart className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                  ) : (
                    <MessageSquare className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  )}
                  <span className="truncate">{t.title}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteThread(profile.uid, t.id);
                    if (activeThreadId === t.id) setActiveThreadId(null);
                  }}
                  aria-label="Delete chat"
                  className="opacity-70 lg:opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Settings & Theme */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <button
          type="button"
          onClick={() => handleOpenMode('personality')}
          className={`w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2.5 cursor-pointer ${
            screen === 'personality'
              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>AI Personality & Voice</span>
        </button>
        <button
          type="button"
          onClick={() => handleOpenMode('privacy')}
          className={`w-full min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2.5 cursor-pointer ${
            screen === 'privacy'
              ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Privacy & Security</span>
        </button>

        <div className="pt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleOpenMode('profile')}
            className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-left min-w-0 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-semibold truncate">{profile.displayName}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label="Toggle dark mode"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            {profile.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-600" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090c14] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 h-screen sticky top-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-72 max-w-[82vw] h-full">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-3 bg-white/95 dark:bg-[#10131e]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleOpenMode('home')}
              className="flex items-center gap-2 cursor-pointer"
            >
              <ApnaLogoMark className="w-6 h-6" />
              <span className="font-display font-bold text-sm">Apna AI</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleNewChat(screen === 'girlfriend' ? 'girlfriend' : 'assistant')}
              className="min-h-[36px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              {profile.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-6">
          {screen === 'home' && (
            <HomeHubScreen
              profile={profile}
              onChangeLanguage={handleChangeLanguage}
              onNavigate={handleOpenMode}
              onSubmitPrompt={handleHomePromptSubmit}
            />
          )}

          {(screen === 'chat' || screen === 'girlfriend') && (
            <ApnaChatWorkspace
              mode={screen === 'girlfriend' ? 'girlfriend' : 'assistant'}
              profile={profile}
              threads={threads}
              activeThreadId={activeThreadId}
              messages={threadMessages}
              memories={memories}
              pendingRequest={pendingChatRequest}
              onConsumePendingRequest={() => setPendingChatRequest(null)}
              onSelectThread={setActiveThreadId}
              onChangeLanguage={handleChangeLanguage}
              onNavigate={handleOpenMode}
            />
          )}

          {screen === 'voice' && (
            <VoiceStudioScreen
              profile={profile}
              messages={legacyMessages}
              memories={memories}
              onChangeLanguage={handleChangeLanguage}
              onEndCall={() => setScreen('home')}
            />
          )}

          {screen === 'video' && (
            <VideoCallScreen
              profile={profile}
              messages={legacyMessages}
              memories={memories}
              onChangeLanguage={handleChangeLanguage}
              onEndCall={() => setScreen('girlfriend')}
            />
          )}

          {screen === 'image' && (
            <ImageStudioScreen language={profile.preferredLanguage} />
          )}

          {screen === 'search' && <InternetSearchScreen profile={profile} />}

          {screen === 'tools' && <AiToolsScreen profile={profile} />}

          {screen === 'memory' && (
            <MemoryManagementScreen profile={profile} memories={memories} />
          )}

          {screen === 'personality' && (
            <PersonalitySettingsScreen profile={profile} />
          )}

          {screen === 'profile' && (
            <UserProfileScreen
              profile={profile}
              privateInfo={privateInfo}
              onToggleTheme={handleToggleTheme}
            />
          )}

          {screen === 'privacy' && (
            <PrivacySecurityScreen
              profile={profile}
              onAccountDeleted={() => setScreen('auth')}
            />
          )}

          {screen === 'assistant' && (
            <MobileAssistantScreen
              profile={profile}
              items={assistantItems}
              onToggleTheme={handleToggleTheme}
            />
          )}

          {screen === 'builder' && (
            <AppBuilderScreen profile={profile} projects={appProjects} />
          )}
        </main>
      </div>
    </div>
  );
}
