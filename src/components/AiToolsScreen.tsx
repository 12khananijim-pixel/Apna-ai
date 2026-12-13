import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  Languages,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  PenTool,
  Share2,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCompanionVoice } from '../hooks/useCompanionVoice';
import { streamAiTool, StreamAttachment } from '../services/aiClient';
import { AiToolId, SupportedLanguage, UserProfile } from '../types';

const TOOLS: {
  id: AiToolId;
  name: string;
  desc: string;
  placeholder: string;
  extraLabel?: string;
  extraPlaceholder?: string;
  supportsFile?: boolean;
  icon: typeof PenTool;
}[] = [
  {
    id: 'story',
    name: 'Story Writer',
    desc: 'Craft vivid fiction, short stories, or bedtime tales.',
    placeholder: 'Describe your story idea, characters, or setting...',
    extraLabel: 'Genre / Mood',
    extraPlaceholder: 'e.g. Emotional, Sci-Fi, Mystery, Folklore',
    icon: BookOpen,
  },
  {
    id: 'essay',
    name: 'Essay Writer',
    desc: 'Structured academic, persuasive, or reflective essays.',
    placeholder: 'Enter your essay topic or thesis statement...',
    extraLabel: 'Style / Length',
    extraPlaceholder: 'e.g. Academic 600 words, Persuasive',
    icon: PenTool,
  },
  {
    id: 'translate',
    name: 'Translator',
    desc: 'Fluent translation across Urdu, Pashto, Arabic, English, Hindi & more.',
    placeholder: 'Paste text to translate...',
    extraLabel: 'Target Language',
    extraPlaceholder: 'e.g. Urdu, Pashto, Arabic, English, Hindi, French',
    icon: Languages,
  },
  {
    id: 'code',
    name: 'Code Assistant',
    desc: 'Write, debug, optimize, and explain code in any stack.',
    placeholder: 'Describe the function you need or paste code to debug...',
    extraLabel: 'Language / Stack',
    extraPlaceholder: 'e.g. TypeScript, Python, React, SQL',
    icon: Code2,
  },
  {
    id: 'math',
    name: 'Math Solver',
    desc: 'Step-by-step algebra, calculus, geometry, and word problems.',
    placeholder: 'Enter an equation or math word problem...',
    icon: Calculator,
  },
  {
    id: 'pdf',
    name: 'PDF Reader',
    desc: 'Upload any PDF document to read, extract insights, and answer questions.',
    placeholder: 'What would you like to know or extract from this PDF?',
    supportsFile: true,
    icon: FileText,
  },
  {
    id: 'summarize',
    name: 'Document Summarizer',
    desc: 'Distill long articles, notes, or uploaded files into key takeaways.',
    placeholder: 'Paste document text or attach a .txt/.pdf file...',
    supportsFile: true,
    icon: Sparkles,
  },
  {
    id: 'youtube',
    name: 'YouTube Script',
    desc: 'Generate viral hooks, structured chapters, B-roll cues, and CTAs.',
    placeholder: 'Enter your video topic and target audience...',
    extraLabel: 'Video Style / Duration',
    extraPlaceholder: 'e.g. 8-min tech review, 60s Short',
    icon: Video,
  },
  {
    id: 'social',
    name: 'Social Captions',
    desc: 'Scroll-stopping captions and hashtags for Instagram, X, and LinkedIn.',
    placeholder: 'Describe your post, photo, or product announcement...',
    extraLabel: 'Platform & Tone',
    extraPlaceholder: 'e.g. Instagram aesthetic, LinkedIn professional',
    icon: MessageSquarePlus,
  },
];

export const AiToolsScreen: React.FC<{
  profile: UserProfile;
}> = ({ profile }) => {
  const [activeTool, setActiveTool] = useState<AiToolId>('story');
  const [prompt, setPrompt] = useState('');
  const [extraOption, setExtraOption] = useState('');
  const [attachment, setAttachment] = useState<StreamAttachment | null>(null);
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const currentTool = TOOLS.find((t) => t.id === activeTool) ?? TOOLS[0];

  const voice = useCompanionVoice({
    language: profile.preferredLanguage,
    voiceStyle: profile.voiceStyle,
    voiceGender: profile.voiceGender ?? 'female',
    micAllowed: profile.micEnabled,
    onTranscript: (text) => setPrompt(text),
  });

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Please choose a file under 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] ?? '';
      if (base64) {
        setAttachment({
          mimeType: file.type || 'application/pdf',
          data: base64,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !attachment) return;
    setLoading(true);
    setErrorMsg(null);
    setOutput('');

    try {
      await streamAiTool({
        toolId: activeTool,
        prompt: prompt.trim(),
        language: profile.preferredLanguage,
        extraOption: extraOption.trim(),
        attachment,
        onChunk: (chunk) => setOutput((prev) => prev + chunk),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Tool generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apna-ai-${activeTool}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          AI Tools Suite
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Nine specialized AI workflows with live streaming output in {profile.preferredLanguage}.
        </p>
      </div>

      {/* 9-Tool Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setActiveTool(tool.id);
                setErrorMsg(null);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white dark:bg-[#141720] border-slate-200 dark:border-slate-800 hover:border-indigo-400'
              }`}
            >
              <Icon
                className={`w-4 h-4 mb-2 ${
                  isActive ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'
                }`}
              />
              <p className="text-xs font-semibold truncate">{tool.name}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tool Input Form */}
        <form
          onSubmit={handleRunTool}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {currentTool.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {currentTool.desc}
            </p>
          </div>

          {currentTool.extraLabel && (
            <div>
              <label className="block text-xs font-medium mb-1.5">
                {currentTool.extraLabel}
              </label>
              <input
                type="text"
                value={extraOption}
                onChange={(e) => setExtraOption(e.target.value)}
                placeholder={currentTool.extraPlaceholder}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          )}

          {currentTool.supportsFile && (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.txt,.md,image/*"
                onChange={handleFileAttach}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                  <span>Attach PDF / Document</span>
                </button>
                {attachment && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-300 truncate">
                    {attachment.name}
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className="cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1.5">Input / Instructions</label>
            <textarea
              rows={6}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={currentTool.placeholder}
              className="w-full p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={loading || (!prompt.trim() && !attachment)}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Generating...' : `Run ${currentTool.name}`}</span>
          </button>
        </form>

        {/* Streaming Output */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 min-h-[420px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Generated Output
            </span>
            {output && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    voice.isSpeaking
                      ? voice.stopSpeaking()
                      : voice.speak(output, 'helpful')
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {voice.isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{voice.isSpeaking ? 'Stop' : 'Listen'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(output);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save .txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (navigator.share) {
                      navigator.share({ title: currentTool.name, text: output }).catch(() => {});
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 pt-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 overflow-y-auto">
            {output || (
              <span className="text-slate-400">
                Your {currentTool.name.toLowerCase()} result will stream here in real time.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
