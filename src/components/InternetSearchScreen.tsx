import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import { searchInternetApna, summarizeWebUrl } from '../services/aiClient';
import { SupportedLanguage, UserProfile } from '../types';

export const InternetSearchScreen: React.FC<{
  profile: UserProfile;
}> = ({ profile }) => {
  const [mode, setMode] = useState<'search' | 'url'>('search');
  const [query, setQuery] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlQuestion, setUrlQuestion] = useState('');

  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState<{ title: string; uri: string }[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender: profile.voiceGender ?? 'female',
    micAllowed: profile.micEnabled,
    onTranscript: (text) => setQuery(text),
  });

  const handleSearch = async (customQuery?: string) => {
    const q = (customQuery ?? query).trim();
    if (!q) return;
    if (customQuery) setQuery(customQuery);
    setLoading(true);
    setErrorMsg(null);
    setAnswer('');
    setSources([]);

    try {
      const res = await searchInternetApna(q, profile.preferredLanguage);
      setAnswer(res.answer);
      setSources(res.sources);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Internet search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSummarizeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setAnswer('');
    setSources([]);

    try {
      const res = await summarizeWebUrl(
        urlInput.trim(),
        urlQuestion.trim(),
        profile.preferredLanguage
      );
      setAnswer(res.summary);
      setSources([{ title: res.url, uri: res.url }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to summarize URL.');
    } finally {
      setLoading(false);
    }
  };

  const quickTopics = [
    'Latest global AI and technology news today',
    'How does renewable solar energy grid storage work?',
    'World economic and science highlights this week',
    'Best study techniques backed by cognitive science',
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Internet Search & Web Reader
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Real-time online search with cited sources and instant webpage summarization.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              mode === 'search'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Live Search</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              mode === 'url'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Summarize URL</span>
          </button>
        </div>
      </div>

      {mode === 'search' ? (
        <div className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search current news or research in ${profile.preferredLanguage}...`}
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>Search</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {quickTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => handleSearch(topic)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSummarizeUrl}
          className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-5 space-y-3"
        >
          <input
            type="url"
            required
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://example.com/article"
            className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={urlQuestion}
              onChange={(e) => setUrlQuestion(e.target.value)}
              placeholder="Optional: Ask a specific question about this webpage..."
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              <span>Summarize Page</span>
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {answer && (
        <div className="rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold">Summary & Answer</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  voice.isSpeaking
                    ? voice.stopSpeaking()
                    : voice.speak(answer, 'helpful')
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {voice.isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{voice.isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(answer);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100">
            {answer}
          </div>

          {sources.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Verified Sources & Website References
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between gap-2 hover:border-indigo-400 transition-colors"
                  >
                    <span className="truncate font-medium text-indigo-600 dark:text-indigo-300">
                      {src.title}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
