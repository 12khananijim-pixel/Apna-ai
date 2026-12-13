import React, { useState } from 'react';
import {
  Brain,
  Check,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  addMemory,
  removeMemory,
  updateMemory,
  updatePersonalitySettings,
  updatePrivacyPermissions,
} from '../services/companionDb';
import {
  CompanionTone,
  FIELD_LIMITS,
  MemoryCategory,
  MemoryImportance,
  MemoryItem,
  UserProfile,
  VoiceGender,
  VoiceStyle,
} from '../types';

export const PersonalitySettingsScreen: React.FC<{
  profile: UserProfile;
}> = ({ profile }) => {
  const [companionName, setCompanionName] = useState(profile.companionName);
  const [tone, setTone] = useState<CompanionTone>(profile.tone);
  const [voiceStyle, setVoiceStyle] = useState<VoiceStyle>(profile.voiceStyle);
  const [voiceGender, setVoiceGender] = useState<VoiceGender>(
    profile.voiceGender ?? 'female'
  );
  const [warmth, setWarmth] = useState(profile.warmth);
  const [humor, setHumor] = useState(profile.humor);
  const [romance, setRomance] = useState(profile.romance);
  const [intelligence, setIntelligence] = useState(profile.intelligence);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await updatePersonalitySettings(profile.uid, {
        companionName,
        tone,
        voiceStyle,
        voiceGender,
        warmth,
        humor,
        romance,
        intelligence,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const tones: { id: CompanionTone; label: string; desc: string }[] = [
    { id: 'loving', label: 'Loving & Caring', desc: 'Deeply affectionate, reassuring, and attentive' },
    { id: 'playful', label: 'Playful & Warm', desc: 'Lighthearted banter, smiles, and cheerful energy' },
    { id: 'thoughtful', label: 'Thoughtful & Calm', desc: 'Gentle reflection, wise advice, and steady support' },
    { id: 'poetic', label: 'Poetic & Romantic', desc: 'Lyrical, tender expressions and heartfelt warmth' },
  ];

  const voiceStyles: { id: VoiceStyle; label: string }[] = [
    { id: 'warm', label: 'Warm' },
    { id: 'gentle', label: 'Gentle' },
    { id: 'cheerful', label: 'Cheerful' },
  ];

  const sliders: {
    label: string;
    value: number;
    onChange: (val: number) => void;
  }[] = [
    { label: 'Emotional Warmth', value: warmth, onChange: setWarmth },
    { label: 'Playful Humor', value: humor, onChange: setHumor },
    { label: 'Romantic Affection', value: romance, onChange: setRomance },
    { label: 'Conversational Depth', value: intelligence, onChange: setIntelligence },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            AI Personality & Voice
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Customize your AI Girlfriend companion personality and Apna AI Male/Female voice options.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 text-white text-sm font-semibold flex items-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer"
        >
          {savedNotice ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          <span>{saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save Settings'}</span>
        </button>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Companion Name
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.companionNameMax}
              value={companionName}
              onChange={(e) => setCompanionName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Voice Gender
            </p>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
              {(['female', 'male'] as VoiceGender[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setVoiceGender(g)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    voiceGender === g
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {g} Voice
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
            Companion Tone
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tones.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTone(t.id)}
                className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                  tone === t.id
                    ? 'bg-pink-50 dark:bg-pink-950/30 border-pink-500 text-slate-900 dark:text-white'
                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="text-sm font-semibold">{t.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
            Voice Cadence
          </p>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
            {voiceStyles.map((vs) => (
              <button
                key={vs.id}
                type="button"
                onClick={() => setVoiceStyle(vs.id)}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  voiceStyle === vs.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {vs.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {sliders.map((slider) => (
            <div key={slider.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {slider.label}
                </span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {slider.value}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={slider.value}
                onChange={(e) => slider.onChange(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};

export const MemoryManagementScreen: React.FC<{
  profile: UserProfile;
  memories: MemoryItem[];
}> = ({ profile, memories }) => {
  const [filter, setFilter] = useState<'all' | MemoryCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [category, setCategory] = useState<MemoryCategory>('preference');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [importance, setImportance] = useState<MemoryImportance>('medium');
  const [submitting, setSubmitting] = useState(false);

  const consentEnabled = profile.memoryConsent !== false;

  const toggleConsent = async () => {
    await updatePrivacyPermissions(profile.uid, {
      micEnabled: profile.micEnabled,
      cameraEnabled: profile.cameraEnabled,
      notificationsAuthorized: profile.notificationsAuthorized,
      assistantActionsEnabled: profile.assistantActionsEnabled,
      memoryConsent: !consentEnabled,
    });
  };

  const filtered = memories.filter((m) => {
    const matchesCat = filter === 'all' || m.category === filter;
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q || m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setCategory('preference');
    setTitle('');
    setContent('');
    setImportance('medium');
  };

  const handleEditStart = (item: MemoryItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setTitle(item.title);
    setContent(item.content);
    setImportance(item.importance);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSubmitting(true);
    try {
      if (editingId) {
        await updateMemory(profile.uid, editingId, {
          category,
          title,
          content,
          importance,
        });
      } else {
        await addMemory(profile.uid, {
          category,
          title,
          content,
          importance,
          source: 'manual',
        });
      }
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const categories: { id: 'all' | MemoryCategory; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'preference', label: 'Preferences' },
    { id: 'date', label: 'Important Dates' },
    { id: 'fact', label: 'Personal Facts' },
    { id: 'emotion', label: 'Emotions' },
    { id: 'goal', label: 'Goals' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            AI Memory
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Remember preferences with your consent. View, edit, or delete saved facts anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Memory</span>
        </button>
      </div>

      {/* Consent Banner */}
      <div className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Brain className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">Memory Personalization Consent</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {consentEnabled
                ? 'Enabled: Apna AI may ask to save helpful preferences and personalize future chats.'
                : 'Paused: Apna AI will not suggest or apply saved memories in conversations.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={consentEnabled}
          onClick={toggleConsent}
          className={`min-h-[32px] w-14 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
            consentEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`block w-6 h-6 rounded-full bg-white transition-transform ${
              consentEnabled ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-[#141720] border border-indigo-400 dark:border-indigo-700 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Memory' : 'New Memory'}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="preference">Preferences</option>
                <option value="date">Important Date</option>
                <option value="fact">Personal Fact</option>
                <option value="emotion">Emotional Note</option>
                <option value="goal">Goal & Dream</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Importance</label>
              <select
                value={importance}
                onChange={(e) => setImportance(e.target.value as MemoryImportance)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Title</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.memoryTitleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Preferred programming language or Birthday"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Details</label>
            <textarea
              required
              rows={3}
              maxLength={FIELD_LIMITS.memoryContentMax}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Details you want Apna AI to remember..."
              className="w-full p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Save Memory'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search saved memories..."
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                filter === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm font-medium">No saved memories yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add memories manually or approve memory suggestions during chats.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize mb-1.5">
                  {item.category} · {item.importance} priority ·{' '}
                  {item.source === 'ai_extracted' ? 'Saved from chat' : 'Added manually'}
                </p>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {item.content}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleEditStart(item)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeMemory(profile.uid, item.id)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
