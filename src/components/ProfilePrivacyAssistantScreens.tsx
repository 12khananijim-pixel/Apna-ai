import React, { useState } from 'react';
import { deleteUser, signOut } from 'firebase/auth';
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  LogOut,
  MessageSquare,
  Mic,
  Moon,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import { auth } from '../firebase';
import { searchCompanionWeb } from '../services/aiClient';
import {
  addAssistantItem,
  clearConversationHistory,
  deleteAllUserData,
  removeAssistantItem,
  toggleAssistantItemCompleted,
  updatePrivacyPermissions,
  updatePrivateContact,
  updateProfilePreferences,
  updateSubscriptionPlan,
} from '../services/companionDb';
import {
  AssistantItem,
  FIELD_LIMITS,
  SubscriptionTier,
  UserPrivateInfo,
  UserProfile,
} from '../types';

export const UserProfileScreen: React.FC<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  onToggleTheme: () => void;
}> = ({ profile, privateInfo, onToggleTheme }) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [email, setEmail] = useState(privateInfo?.email ?? '');
  const [phone, setPhone] = useState(privateInfo?.phoneNumber ?? '');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfilePreferences(profile.uid, {
        displayName,
        preferredLanguage: profile.preferredLanguage,
        theme: profile.theme,
      });
      await updatePrivateContact(profile.uid, {
        email,
        phoneNumber: phone,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const plans: {
    tier: SubscriptionTier;
    title: string;
    price: string;
    perks: string[];
  }[] = [
    {
      tier: 'free',
      title: 'Apna AI Free',
      price: '$0 / mo',
      perks: [
        'AI Chat, Search, 9 AI Tools & Image Studio',
        'Standard Male & Female Voice AI',
        'Synced personal memories & AI Girlfriend mode',
      ],
    },
    {
      tier: 'monthly',
      title: 'Apna AI Pro Monthly',
      price: '$9.99 / mo',
      perks: [
        'Priority voice & HD avatar video calls',
        'Unlimited cloud memory & chat history sync',
        'Full multilingual fluency (Urdu, Pashto, Arabic, Hindi, English)',
      ],
    },
    {
      tier: 'yearly',
      title: 'Premium Yearly',
      price: '$79.99 / yr',
      perks: [
        'Everything in Premium Monthly (Save 33%)',
        'Advanced lip-sync avatar expression modes',
        'Full mobile assistant workflow automation',
      ],
    },
  ];

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            User Profile & Membership
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Manage your account details, theme appearance, and companion plan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-sm font-semibold flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Secure Logout</span>
        </button>
      </div>

      {/* Profile Info Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Personal Information
          </h2>
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-pink-50 dark:bg-[#271c30] text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            {profile.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Switch to Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-purple-600" />
                <span>Switch to Dark Mode</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">Display Name</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">Private Email</label>
            <input
              type="email"
              maxLength={FIELD_LIMITS.emailMax}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">Private Phone</label>
            <input
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm font-mono"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {savedToast && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" />
              Profile saved
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Subscription Plans */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-pink-600 dark:text-pink-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Subscription Plans
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const isCurrent = profile.subscriptionTier === plan.tier;
            return (
              <div
                key={plan.tier}
                className={`rounded-3xl p-6 border flex flex-col justify-between gap-5 ${
                  isCurrent
                    ? 'bg-pink-50/80 dark:bg-[#2c1b36] border-pink-500'
                    : 'bg-white dark:bg-[#1c1422] border-pink-200/70 dark:border-purple-900/50'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-pink-700 dark:text-pink-300">
                    {isCurrent ? 'Current Plan' : 'Available Plan'}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                    {plan.title}
                  </h3>
                  <p className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2">
                    {plan.price}
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400 shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => updateSubscriptionPlan(profile.uid, plan.tier, 'active')}
                  className={`w-full min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-opacity cursor-pointer ${
                    isCurrent
                      ? 'bg-slate-900/10 dark:bg-white/10 text-slate-500 dark:text-slate-300 cursor-default'
                      : 'bg-gradient-to-r from-pink-600 to-purple-600 text-white hover:opacity-95'
                  }`}
                >
                  {isCurrent ? 'Active' : `Choose ${plan.title}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const PrivacySecurityScreen: React.FC<{
  profile: UserProfile;
  onAccountDeleted: () => void;
}> = ({ profile, onAccountDeleted }) => {
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const togglePermission = async (
    key:
      | 'micEnabled'
      | 'cameraEnabled'
      | 'notificationsAuthorized'
      | 'assistantActionsEnabled'
      | 'memoryConsent'
  ) => {
    await updatePrivacyPermissions(profile.uid, {
      micEnabled: key === 'micEnabled' ? !profile.micEnabled : profile.micEnabled,
      cameraEnabled:
        key === 'cameraEnabled' ? !profile.cameraEnabled : profile.cameraEnabled,
      notificationsAuthorized:
        key === 'notificationsAuthorized'
          ? !profile.notificationsAuthorized
          : profile.notificationsAuthorized,
      assistantActionsEnabled:
        key === 'assistantActionsEnabled'
          ? !profile.assistantActionsEnabled
          : profile.assistantActionsEnabled,
      memoryConsent:
        key === 'memoryConsent'
          ? !(profile.memoryConsent ?? true)
          : (profile.memoryConsent ?? true),
    });
  };

  const handleClearChat = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await clearConversationHistory(profile.uid);
      setConfirmClearChat(false);
      setStatusMsg('All conversation messages have been permanently deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear chat history.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteAllUserData(profile.uid);
      if (auth.currentUser) {
        await deleteUser(auth.currentUser);
      }
      onAccountDeleted();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'For security, please sign out and sign back in right before deleting your account.'
      );
      setBusy(false);
    }
  };

  const permissionRows: {
    key:
      | 'micEnabled'
      | 'cameraEnabled'
      | 'notificationsAuthorized'
      | 'assistantActionsEnabled'
      | 'memoryConsent';
    title: string;
    desc: string;
    icon: React.ReactNode;
    enabled: boolean;
  }[] = [
    {
      key: 'memoryConsent',
      title: 'AI Memory Consent',
      desc: 'Allow Apna AI to remember helpful preferences and details you share in chat.',
      icon: <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
      enabled: profile.memoryConsent ?? true,
    },
    {
      key: 'micEnabled',
      title: 'Microphone Permission',
      desc: 'Allow Voice AI, dictation, and voice or video calls.',
      icon: <Mic className="w-4 h-4 text-pink-600 dark:text-pink-400" />,
      enabled: profile.micEnabled,
    },
    {
      key: 'cameraEnabled',
      title: 'Camera Permission',
      desc: 'Allow self-view preview during AI video calls.',
      icon: <Camera className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
      enabled: profile.cameraEnabled,
    },
    {
      key: 'notificationsAuthorized',
      title: 'Read Notifications Authorization',
      desc: `Explicitly authorize ${profile.companionName} to summarize authorized alerts.`,
      icon: <Bell className="w-4 h-4 text-pink-600 dark:text-pink-400" />,
      enabled: profile.notificationsAuthorized,
    },
    {
      key: 'assistantActionsEnabled',
      title: 'Mobile Assistant Actions',
      desc: 'Allow reminders, notes, supported app launches, and confirmed calls/SMS.',
      icon: <Smartphone className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
      enabled: profile.assistantActionsEnabled,
    },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Privacy & Security Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          You remain in full control of device permissions, memories, and account data. OS permissions are never bypassed.
        </p>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 divide-y divide-pink-100 dark:divide-purple-900/40">
        {permissionRows.map((row) => (
          <div
            key={row.key}
            className="p-5 flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-[#271c30] flex items-center justify-center shrink-0">
                {row.icon}
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {row.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {row.desc}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={row.enabled}
              onClick={() => togglePermission(row.key)}
              className={`min-h-[34px] w-14 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                row.enabled
                  ? 'bg-gradient-to-r from-pink-600 to-purple-600'
                  : 'bg-slate-200 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                  row.enabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      {/* Data Deletion Controls */}
      <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-rose-200/80 dark:border-rose-900/50 p-6 space-y-5">
        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
          <ShieldAlert className="w-5 h-5" />
          <h2 className="text-base font-bold">Data & Account Controls</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-pink-100 dark:border-purple-900/40">
          <div>
            <p className="text-sm font-semibold">Delete Conversation History</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Permanently erase all chat, voice, and video transcripts.
            </p>
          </div>
          {!confirmClearChat ? (
            <button
              type="button"
              onClick={() => setConfirmClearChat(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
            >
              Delete Conversations
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleClearChat}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Deleting...' : 'Confirm Erase'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Delete Account</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Permanently remove your profile, memories, assistant items, and login account.
            </p>
          </div>
          {!confirmDeleteAccount ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer shrink-0"
            >
              Delete Account
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleDeleteAccount}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                {busy ? 'Deleting...' : 'Permanently Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MobileAssistantScreen: React.FC<{
  profile: UserProfile;
  items: AssistantItem[];
  onToggleTheme: () => void;
}> = ({ profile, items, onToggleTheme }) => {
  const [itemType, setItemType] = useState<'reminder' | 'note'>('reminder');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [dueAt, setDueAt] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<{
    answer: string;
    sources: { title: string; uri: string }[];
  } | null>(null);

  const [actionTarget, setActionTarget] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [pendingAction, setPendingAction] = useState<'call' | 'sms' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await addAssistantItem(profile.uid, {
      itemType,
      title,
      details,
      dueAt,
    });
    setTitle('');
    setDetails('');
    setDueAt('');
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await searchCompanionWeb(searchQuery.trim(), profile.preferredLanguage);
      setSearchResult(res);
    } finally {
      setSearching(false);
    }
  };

  const executeConfirmedAction = () => {
    const cleanPhone = actionTarget.replace(/[^\d+]/g, '');
    if (pendingAction === 'call') {
      if (cleanPhone) {
        window.location.href = `tel:${cleanPhone}`;
      }
      setFeedback(`Call confirmed for ${actionTarget}`);
    } else if (pendingAction === 'sms') {
      if (cleanPhone) {
        window.location.href = `sms:${cleanPhone}?&body=${encodeURIComponent(actionMessage)}`;
      }
      setFeedback(`Message handoff confirmed for ${actionTarget}`);
    }
    setPendingAction(null);
  };

  const supportedApps = [
    { name: 'Google Calendar', url: 'https://calendar.google.com' },
    { name: 'Google Maps', url: 'https://maps.google.com' },
    { name: 'Spotify', url: 'https://open.spotify.com' },
    { name: 'Gmail', url: 'https://mail.google.com' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Mobile Assistant
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Reminders, notes, web search, supported app shortcuts, and permission-confirmed calls or messages.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-xs font-medium text-purple-800 dark:text-purple-200">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Reminders & Notes */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleCreateItem}
            className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Reminders & Notes</h2>
              <div className="inline-flex p-1 rounded-xl bg-pink-50 dark:bg-[#271c30] gap-1">
                {(['reminder', 'note'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setItemType(t)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      itemType === t
                        ? 'bg-white dark:bg-[#3a2a47] text-pink-700 dark:text-pink-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={itemType === 'reminder' ? 'Reminder title...' : 'Note title...'}
                className="min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
              />
              <input
                type="text"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                placeholder={itemType === 'reminder' ? 'Time (e.g. 6:30 PM)' : 'Optional label'}
                className="min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
              />
            </div>

            <input
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Optional details..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
            />

            <button
              type="submit"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save {itemType}</span>
            </button>
          </form>

          <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 divide-y divide-pink-100 dark:divide-purple-900/40">
            {items.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                No reminders or notes yet.
              </p>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      toggleAssistantItemCompleted(profile.uid, item.id, !item.completed)
                    }
                    className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        item.completed
                          ? 'bg-pink-600 border-pink-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.completed && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          item.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                        {item.itemType}
                        {item.dueAt ? ` · ${item.dueAt}` : ''}
                        {item.details ? ` · ${item.details}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAssistantItem(profile.uid, item.id)}
                    aria-label="Delete item"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Apps, Search, Device Controls & Confirmed Actions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Web Search */}
          <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 p-6 space-y-4">
            <h2 className="text-base font-semibold">Search Information</h2>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask anything..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
              />
              <button
                type="submit"
                disabled={searching}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-pink-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{searching ? '...' : 'Search'}</span>
              </button>
            </form>
            {searchResult && (
              <div className="text-xs text-slate-700 dark:text-slate-300 space-y-2 pt-2 border-t border-pink-100 dark:border-purple-900/40">
                <p className="leading-relaxed">{searchResult.answer}</p>
                {searchResult.sources.slice(0, 3).map((s) => (
                  <a
                    key={s.uri}
                    href={s.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-purple-600 dark:text-purple-400 hover:underline"
                  >
                    <span>{s.title}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Supported Apps & Device Controls */}
          <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 p-6 space-y-4">
            <h2 className="text-base font-semibold">Supported Apps & Device Controls</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {supportedApps.map((appItem) => (
                <a
                  key={appItem.name}
                  href={appItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-pink-50/70 dark:bg-[#271c30] border border-pink-200/70 dark:border-purple-800/60 text-xs font-medium flex items-center justify-between hover:border-pink-400 transition-colors"
                >
                  <span>{appItem.name}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-pink-200 dark:border-purple-800 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {profile.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>Toggle {profile.theme === 'dark' ? 'Light' : 'Dark'} Appearance</span>
            </button>
          </div>

          {/* Confirmed Calls & Messages */}
          <div className="rounded-3xl bg-white dark:bg-[#1c1422] border border-pink-200/70 dark:border-purple-900/50 p-6 space-y-4">
            <h2 className="text-base font-semibold">Confirmed Call or Message</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calls and SMS messages always require your explicit confirmation before handoff.
            </p>
            <input
              type="tel"
              value={actionTarget}
              onChange={(e) => setActionTarget(e.target.value)}
              placeholder="Recipient phone number..."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm font-mono"
            />
            <input
              type="text"
              value={actionMessage}
              onChange={(e) => setActionMessage(e.target.value)}
              placeholder="Message text (for SMS)..."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-pink-50/50 dark:bg-[#271c30] border border-pink-200 dark:border-purple-800 text-sm"
            />

            {pendingAction ? (
              <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-700 space-y-2.5">
                <p className="text-xs font-semibold text-purple-900 dark:text-purple-200">
                  Confirm {pendingAction === 'call' ? 'phone call' : 'SMS message'} to{' '}
                  {actionTarget || 'recipient'}?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={executeConfirmedAction}
                    className="min-h-[38px] px-4 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAction(null)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-purple-800 text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!actionTarget.trim()}
                  onClick={() => setPendingAction('call')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-pink-50 dark:bg-[#271c30] text-pink-700 dark:text-pink-300 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Prepare Call</span>
                </button>
                <button
                  type="button"
                  disabled={!actionTarget.trim()}
                  onClick={() => setPendingAction('sms')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-purple-50 dark:bg-[#271c30] text-purple-700 dark:text-purple-300 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Prepare SMS</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
