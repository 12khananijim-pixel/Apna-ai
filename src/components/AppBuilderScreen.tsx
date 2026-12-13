import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  Briefcase,
  Bug,
  Check,
  Code2,
  Copy,
  Download,
  FolderOpen,
  Gamepad2,
  Globe,
  Layers,
  Loader2,
  MessageCircle,
  Monitor,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import {
  ApkBuildResult,
  buildAndroidApk,
  debugAppProject,
  generateAppProject,
  modifyAppProject,
} from '../services/aiClient';
import {
  createAppProject,
  deleteAppProject,
  updateAppProject,
} from '../services/companionDb';
import {
  AppBuilderTarget,
  AppBuilderTemplate,
  AppProject,
  SupportedLanguage,
  UserProfile,
} from '../types';

interface AppBuilderScreenProps {
  profile: UserProfile;
  projects: AppProject[];
}

type BuilderTab = 'build' | 'code' | 'debug' | 'projects';
type ViewportSize = 'mobile' | 'tablet' | 'desktop';

interface TemplateDef {
  id: AppBuilderTemplate;
  label: string;
  subtitle: string;
  defaultTarget: AppBuilderTarget;
  icon: typeof Layers;
  prompt: string;
  starterName: string;
  starterPackage: string;
  starterDescription: string;
  starterHtml: string;
  starterNative: string;
}

const TARGET_OPTIONS: {
  id: AppBuilderTarget;
  label: string;
  nativeFile: string;
  icon: typeof Smartphone;
}[] = [
  { id: 'android', label: 'Android App', nativeFile: 'MainActivity.kt', icon: Smartphone },
  { id: 'ios', label: 'iOS App', nativeFile: 'ContentView.swift', icon: Smartphone },
  { id: 'web', label: 'Website', nativeFile: 'App.tsx', icon: Globe },
  { id: 'game', label: 'Game', nativeFile: 'GameEngine.ts', icon: Gamepad2 },
  { id: 'business', label: 'Business App', nativeFile: 'BusinessApp.tsx', icon: Briefcase },
];

const LANGUAGES: SupportedLanguage[] = ['English', 'Urdu', 'Pashto', 'Arabic', 'Hindi'];

const STARTER_CHAT_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>PulseChat</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: #090d16; color: #f8fafc; height: 100vh; display: flex; flex-direction: column; }
  header { padding: 14px 16px; background: #111827; border-bottom: 1px solid #1e293b; display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; }
  .badge { width: 32px; height: 32px; border-radius: 10px; background: linear-gradient(135deg,#6366f1,#06b6d4); display: grid; place-items: center; font-size: 13px; }
  .status { font-size: 11px; color: #34d399; }
  .feed { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
  .msg { max-width: 80%; padding: 10px 13px; border-radius: 14px; font-size: 13px; line-height: 1.45; }
  .bot { align-self: flex-start; background: #1e293b; color: #e2e8f0; border-bottom-left-radius: 4px; }
  .me { align-self: flex-end; background: linear-gradient(135deg,#4f46e5,#0891b2); color: white; border-bottom-right-radius: 4px; }
  form { padding: 10px 12px; background: #111827; border-top: 1px solid #1e293b; display: flex; gap: 8px; }
  input { flex: 1; background: #090d16; border: 1px solid #334155; color: #fff; border-radius: 10px; padding: 10px 12px; font-size: 13px; outline: none; }
  button { background: #4f46e5; color: #fff; border: none; border-radius: 10px; padding: 0 16px; font-weight: 600; font-size: 13px; cursor: pointer; }
</style>
</head>
<body>
  <header>
    <div class="brand"><div class="badge">PC</div><div><div>PulseChat</div><div class="status">Online · End-to-End Ready</div></div></div>
    <button id="clearBtn" style="background:#1e293b;padding:6px 10px;font-size:11px">Clear</button>
  </header>
  <div class="feed" id="feed">
    <div class="msg bot">Welcome to PulseChat! Send a message below to test live replies.</div>
  </div>
  <form id="chatForm">
    <input id="msgInput" placeholder="Write a message..." autocomplete="off" />
    <button type="submit">Send</button>
  </form>
  <script>
    const feed = document.getElementById('feed');
    const form = document.getElementById('chatForm');
    const input = document.getElementById('msgInput');
    const replies = [
      'Got it! Your interactive chat template is running smoothly.',
      'Message received. You can customize colors, rooms, or language with AI Modify!',
      'Looking great! Ready to export as ZIP or Android APK.'
    ];
    let idx = 0;
    function addMsg(text, cls) {
      const d = document.createElement('div');
      d.className = 'msg ' + cls;
      d.textContent = text;
      feed.appendChild(d);
      feed.scrollTop = feed.scrollHeight;
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) return;
      addMsg(v, 'me');
      input.value = '';
      setTimeout(() => addMsg(replies[idx++ % replies.length], 'bot'), 320);
    });
    document.getElementById('clearBtn').addEventListener('click', () => {
      feed.innerHTML = '<div class="msg bot">Conversation cleared. Say hello!</div>';
    });
  </script>
</body>
</html>`;

const STARTER_SOCIAL_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>NovaFeed Social</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: #090c14; color: #f1f5f9; padding-bottom: 24px; }
  header { position: sticky; top: 0; background: rgba(15,23,42,.92); backdrop-filter: blur(8px); padding: 14px 16px; border-bottom: 1px solid #1e293b; display: flex; justify-content: space-between; align-items: center; }
  .logo { font-weight: 800; font-size: 16px; background: linear-gradient(90deg,#38bdf8,#a855f7); -webkit-background-clip: text; color: transparent; }
  .wrap { max-width: 520px; margin: 14px auto; padding: 0 12px; display: flex; flex-direction: column; gap: 12px; }
  .card { background: #111827; border: 1px solid #1f2937; border-radius: 14px; padding: 14px; }
  textarea { width: 100%; background: #090c14; border: 1px solid #334155; border-radius: 10px; padding: 10px; color: #fff; font-size: 13px; resize: none; }
  .btn { margin-top: 8px; background: linear-gradient(135deg,#6366f1,#06b6d4); border: none; color: #fff; padding: 8px 14px; border-radius: 9px; font-weight: 600; font-size: 12px; cursor: pointer; }
  .meta { display: flex; align-items: center; gap: 9px; margin-bottom: 8px; font-size: 13px; font-weight: 600; }
  .monogram { width: 28px; height: 28px; border-radius: 8px; background: #312e81; color: #a5b4fc; display: grid; place-items: center; font-size: 11px; }
  .body { font-size: 13px; line-height: 1.5; color: #cbd5e1; margin-bottom: 10px; }
  .actions { display: flex; gap: 10px; }
  .chip { background: #1e293b; border: 1px solid #334155; color: #cbd5e1; border-radius: 8px; padding: 5px 10px; font-size: 11px; cursor: pointer; }
  .chip.liked { background: #4c1d95; border-color: #8b5cf6; color: #f5f3ff; }
</style>
</head>
<body>
  <header><div class="logo">NovaFeed</div><span style="font-size:11px;color:#94a3b8">Live Community</span></header>
  <div class="wrap">
    <div class="card">
      <textarea id="postText" rows="2" placeholder="Share an update with your community..."></textarea>
      <button class="btn" id="publishBtn">Publish Post</button>
    </div>
    <div id="posts"></div>
  </div>
  <script>
    const posts = [
      { id: 1, author: 'TechOrbit', tag: 'TO', text: 'Launched our mobile prototype with Apna AI App Builder today!', likes: 18, liked: false },
      { id: 2, author: 'StudioCraft', tag: 'SC', text: 'Clean dark typography makes mobile feeds effortless to scan.', likes: 9, liked: false }
    ];
    function render() {
      const root = document.getElementById('posts');
      root.innerHTML = '';
      posts.forEach((p) => {
        const el = document.createElement('div');
        el.className = 'card';
        el.style.marginBottom = '10px';
        el.innerHTML = '<div class="meta"><div class="monogram">' + p.tag + '</div><span>' + p.author + '</span></div>' +
          '<div class="body"></div>' +
          '<div class="actions"><button class="chip ' + (p.liked ? 'liked' : '') + '">Likes (' + p.likes + ')</button></div>';
        el.querySelector('.body').textContent = p.text;
        el.querySelector('.chip').addEventListener('click', () => {
          p.liked = !p.liked;
          p.likes += p.liked ? 1 : -1;
          render();
        });
        root.appendChild(el);
      });
    }
    document.getElementById('publishBtn').addEventListener('click', () => {
      const box = document.getElementById('postText');
      const val = box.value.trim();
      if (!val) return;
      posts.unshift({ id: Date.now(), author: 'You', tag: 'ME', text: val, likes: 1, liked: true });
      box.value = '';
      render();
    });
    render();
  </script>
</body>
</html>`;

const STARTER_SHOPPING_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>AuraMart Store</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: #090d16; color: #f8fafc; padding: 14px; }
  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .title { font-size: 17px; font-weight: 800; }
  .cart-pill { background: #4f46e5; padding: 7px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(145px,1fr)); gap: 10px; }
  .item { background: #111827; border: 1px solid #1f2937; border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; }
  .thumb { height: 74px; border-radius: 10px; background: linear-gradient(135deg,#1e1b4b,#0f766e); display: grid; place-items: center; font-weight: 700; font-size: 12px; color: #c7d2fe; }
  .price { color: #34d399; font-weight: 700; font-size: 14px; }
  button { background: #0ea5e9; border: none; color: #fff; border-radius: 9px; padding: 7px; font-size: 12px; font-weight: 600; cursor: pointer; }
  .summary { margin-top: 14px; background: #111827; border: 1px solid #1e293b; border-radius: 14px; padding: 12px; font-size: 13px; display: flex; justify-content: space-between; align-items: center; }
</style>
</head>
<body>
  <header><div class="title">AuraMart</div><div class="cart-pill" id="cartBadge">Cart: 0</div></header>
  <div class="grid" id="grid"></div>
  <div class="summary"><span id="totalText">Total: $0.00</span><button id="checkoutBtn" style="background:#10b981;padding:8px 14px">Checkout</button></div>
  <script>
    const catalog = [
      { id: 1, name: 'Nova Earbuds', tag: 'AUDIO', price: 59 },
      { id: 2, name: 'Pulse Watch', tag: 'WEAR', price: 129 },
      { id: 3, name: 'Aero Lamp', tag: 'HOME', price: 45 },
      { id: 4, name: 'Cloud Keyboard', tag: 'TECH', price: 89 }
    ];
    let cart = [];
    function updateSummary(msg) {
      const total = cart.reduce((s, x) => s + x.price, 0);
      document.getElementById('cartBadge').textContent = 'Cart: ' + cart.length;
      document.getElementById('totalText').textContent = msg || ('Total: $' + total.toFixed(2));
    }
    const grid = document.getElementById('grid');
    catalog.forEach((p) => {
      const el = document.createElement('div');
      el.className = 'item';
      el.innerHTML = '<div class="thumb">' + p.tag + '</div><div style="font-weight:600;font-size:13px">' + p.name + '</div><div class="price">$' + p.price + '</div><button>Add to Cart</button>';
      el.querySelector('button').addEventListener('click', () => { cart.push(p); updateSummary(); });
      grid.appendChild(el);
    });
    document.getElementById('checkoutBtn').addEventListener('click', () => {
      if (!cart.length) { updateSummary('Add items first!'); return; }
      const count = cart.length;
      cart = [];
      updateSummary('Order placed for ' + count + ' item(s)!');
    });
  </script>
</body>
</html>`;

const STARTER_BUSINESS_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>ApexBiz CRM</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
  body { background: #090d16; color: #f8fafc; padding: 14px; }
  h1 { font-size: 17px; font-weight: 800; margin-bottom: 12px; }
  .kpis { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; margin-bottom: 14px; }
  .kpi { background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 10px; }
  .kpi span { font-size: 10px; color: #94a3b8; display: block; }
  .kpi strong { font-size: 16px; color: #38bdf8; }
  .row { display: flex; gap: 8px; margin-bottom: 12px; }
  input { flex: 1; background: #111827; border: 1px solid #334155; color: #fff; border-radius: 9px; padding: 8px 10px; font-size: 12px; }
  button { background: #6366f1; border: none; color: #fff; border-radius: 9px; padding: 8px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }
  .task { background: #111827; border: 1px solid #1e293b; border-radius: 10px; padding: 9px 12px; margin-bottom: 7px; display: flex; justify-content: space-between; font-size: 12px; }
</style>
</head>
<body>
  <h1>ApexBiz Operations</h1>
  <div class="kpis">
    <div class="kpi"><span>Monthly Rev</span><strong>$24,800</strong></div>
    <div class="kpi"><span>Active Deals</span><strong id="dealCount">3</strong></div>
    <div class="kpi"><span>On-Time</span><strong>96%</strong></div>
  </div>
  <div class="row">
    <input id="dealInput" placeholder="Add new client invoice or task..." />
    <button id="addBtn">Add</button>
  </div>
  <div id="list"></div>
  <script>
    const deals = ['Northstar Logistics · $4,200', 'Crescent Retail POS · $2,950', 'Beacon Cloud Audit · $1,800'];
    function render() {
      document.getElementById('dealCount').textContent = deals.length;
      const root = document.getElementById('list');
      root.innerHTML = '';
      deals.forEach((d, i) => {
        const el = document.createElement('div');
        el.className = 'task';
        el.innerHTML = '<span></span><button style="background:#1e293b;padding:4px 8px;font-size:11px">Done</button>';
        el.querySelector('span').textContent = d;
        el.querySelector('button').addEventListener('click', () => { deals.splice(i, 1); render(); });
        root.appendChild(el);
      });
    }
    document.getElementById('addBtn').addEventListener('click', () => {
      const inp = document.getElementById('dealInput');
      if (!inp.value.trim()) return;
      deals.unshift(inp.value.trim());
      inp.value = '';
      render();
    });
    render();
  </script>
</body>
</html>`;

const TEMPLATES: TemplateDef[] = [
  {
    id: 'blank',
    label: 'Custom App',
    subtitle: 'Build any app, game, or website from scratch',
    defaultTarget: 'android',
    icon: Sparkles,
    prompt: 'Create a modern habit & goal tracker Android app with streak counters, daily check-ins, and glowing dark cards.',
    starterName: 'Apna Starter App',
    starterPackage: 'com.apnaai.starter',
    starterDescription: 'Starter template ready for your custom AI prompt.',
    starterHtml: STARTER_CHAT_HTML,
    starterNative: '// Enter a prompt and click Generate with AI to synthesize complete native code.',
  },
  {
    id: 'chat',
    label: 'Chat App',
    subtitle: 'Messaging threads, live replies & clean dark UX',
    defaultTarget: 'android',
    icon: MessageCircle,
    prompt: 'Build a sleek encrypted-style mobile Chat App with contact channels, quick emoji replies, typing status, and message search.',
    starterName: 'PulseChat Messenger',
    starterPackage: 'com.apnaai.pulsechat',
    starterDescription: 'Interactive messaging app template with real-time reply flow.',
    starterHtml: STARTER_CHAT_HTML,
    starterNative: `package com.apnaai.pulsechat\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\n\nclass MainActivity : ComponentActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    setContent { MaterialTheme { Text("PulseChat Ready") } }\n  }\n}`,
  },
  {
    id: 'social',
    label: 'Social Media',
    subtitle: 'Interactive community feed, likes & post composer',
    defaultTarget: 'android',
    icon: Users,
    prompt: 'Create a futuristic dark Social Media mobile app with trending tags, post publishing, interactive likes, and saved bookmarks.',
    starterName: 'NovaFeed Social',
    starterPackage: 'com.apnaai.novafeed',
    starterDescription: 'Social community feed with live post publishing and like reactions.',
    starterHtml: STARTER_SOCIAL_HTML,
    starterNative: `package com.apnaai.novafeed\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport androidx.compose.material3.Text\n\nclass MainActivity : ComponentActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    setContent { Text("NovaFeed Social Ready") }\n  }\n}`,
  },
  {
    id: 'shopping',
    label: 'Shopping App',
    subtitle: 'Product catalog, live cart & instant checkout',
    defaultTarget: 'android',
    icon: ShoppingBag,
    prompt: 'Create a modern e-commerce Shopping App with product categories, search bar, discount badges, live cart counter, and order checkout.',
    starterName: 'AuraMart Store',
    starterPackage: 'com.apnaai.auramart',
    starterDescription: 'Mobile storefront with interactive catalog, cart state, and checkout.',
    starterHtml: STARTER_SHOPPING_HTML,
    starterNative: `package com.apnaai.auramart\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport androidx.compose.material3.Text\n\nclass MainActivity : ComponentActivity() {\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    setContent { Text("AuraMart Store Ready") }\n  }\n}`,
  },
  {
    id: 'business',
    label: 'Business App',
    subtitle: 'KPI metrics, client deals & invoice tracker',
    defaultTarget: 'business',
    icon: Briefcase,
    prompt: 'Create a professional Business CRM & Invoice Management app with revenue KPI cards, client pipeline tracking, and expense logging.',
    starterName: 'ApexBiz CRM',
    starterPackage: 'com.apnaai.apexbiz',
    starterDescription: 'Business operations dashboard with KPI summary and interactive deal tracker.',
    starterHtml: STARTER_BUSINESS_HTML,
    starterNative: `import React from 'react';\nexport function BusinessApp() {\n  return <div>ApexBiz Operations</div>;\n}`,
  },
];

function injectPreviewErrorBridge(html: string): string {
  const bridge = `<script>
(function(){
  function sendErr(msg){
    try { window.parent.postMessage({ source: 'apna-app-preview', type: 'runtime-error', message: String(msg) }, '*'); } catch(e){}
  }
  window.addEventListener('error', function(e){
    sendErr((e.message || 'Runtime Error') + (e.lineno ? ' (Line ' + e.lineno + ')' : ''));
  });
  window.addEventListener('unhandledrejection', function(e){
    sendErr('Unhandled Promise Rejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
  });
})();
</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `${bridge}</head>`);
  }
  return `${bridge}${html}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AppBuilderScreen: React.FC<AppBuilderScreenProps> = ({
  profile,
  projects,
}) => {
  const [activeTab, setActiveTab] = useState<BuilderTab>('build');
  const [viewport, setViewport] = useState<ViewportSize>('mobile');
  const [previewKey, setPreviewKey] = useState(0);

  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('PulseChat Messenger');
  const [packageName, setPackageName] = useState('com.apnaai.pulsechat');
  const [description, setDescription] = useState(
    'Interactive messaging app template with real-time reply flow.'
  );
  const [target, setTarget] = useState<AppBuilderTarget>('android');
  const [template, setTemplate] = useState<AppBuilderTemplate>('chat');
  const [language, setLanguage] = useState<SupportedLanguage>(profile.preferredLanguage);

  const [prompt, setPrompt] = useState(TEMPLATES[1].prompt);
  const [modifyInstruction, setModifyInstruction] = useState('');

  const [htmlCode, setHtmlCode] = useState(STARTER_CHAT_HTML);
  const [nativeCode, setNativeCode] = useState(TEMPLATES[1].starterNative);
  const [previousSnapshot, setPreviousSnapshot] = useState<{
    htmlCode: string;
    nativeCode: string;
  } | null>(null);
  const [codeTab, setCodeTab] = useState<'html' | 'native'>('html');

  const [runtimeErrors, setRuntimeErrors] = useState<string[]>([]);
  const [manualErrorInput, setManualErrorInput] = useState('');
  const [debugReport, setDebugReport] = useState<{
    summary: string;
    issues: string[];
  } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isModifying, setIsModifying] = useState(false);
  const [isDebugging, setIsDebugging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isBuildingApk, setIsBuildingApk] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [apkResult, setApkResult] = useState<ApkBuildResult | null>(null);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data as { source?: string; type?: string; message?: string } | null;
      if (data?.source === 'apna-app-preview' && data.type === 'runtime-error' && data.message) {
        setRuntimeErrors((prev) => {
          if (prev.includes(data.message!)) return prev;
          return [...prev.slice(-9), data.message!];
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const targetMeta = useMemo(
    () => TARGET_OPTIONS.find((t) => t.id === target) ?? TARGET_OPTIONS[0],
    [target]
  );

  const instrumentedHtml = useMemo(
    () => injectPreviewErrorBridge(htmlCode),
    [htmlCode]
  );

  const handleSelectTemplate = (tpl: TemplateDef) => {
    setEditingProjectId(null);
    setTemplate(tpl.id);
    setTarget(tpl.defaultTarget);
    setPrompt(tpl.prompt);
    setProjectName(tpl.starterName);
    setPackageName(tpl.starterPackage);
    setDescription(tpl.starterDescription);
    setHtmlCode(tpl.starterHtml);
    setNativeCode(tpl.starterNative);
    setRuntimeErrors([]);
    setDebugReport(null);
    setPreviewKey((k) => k + 1);
    setStatusMessage(`Loaded ${tpl.label} starter. Customize the prompt or click Generate with AI.`);
    setErrorBanner(null);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorBanner(null);
    setStatusMessage(null);
    setRuntimeErrors([]);
    setDebugReport(null);

    try {
      setPreviousSnapshot({ htmlCode, nativeCode });
      const res = await generateAppProject({
        prompt: prompt.trim(),
        target,
        template,
        language,
      });
      setProjectName(res.name);
      setPackageName(res.packageName);
      setDescription(res.description);
      setHtmlCode(res.htmlCode);
      setNativeCode(res.nativeCode);
      setPreviewKey((k) => k + 1);
      setStatusMessage(`Built "${res.name}" for ${targetMeta.label} in ${language}.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'App generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifyInstruction.trim() || isModifying) return;
    setIsModifying(true);
    setErrorBanner(null);
    setRuntimeErrors([]);

    try {
      setPreviousSnapshot({ htmlCode, nativeCode });
      const res = await modifyAppProject({
        instruction: modifyInstruction.trim(),
        target,
        language,
        htmlCode,
        nativeCode,
        appName: projectName,
      });
      setProjectName(res.name);
      setDescription(res.description);
      setHtmlCode(res.htmlCode);
      setNativeCode(res.nativeCode);
      setModifyInstruction('');
      setPreviewKey((k) => k + 1);
      setStatusMessage(res.changelog);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Modification failed.');
    } finally {
      setIsModifying(false);
    }
  };

  const handleRunDebugger = async () => {
    if (isDebugging) return;
    setIsDebugging(true);
    setErrorBanner(null);

    const combinedLogs = [
      ...runtimeErrors.map((e, i) => `Preview Error ${i + 1}: ${e}`),
      manualErrorInput.trim(),
    ]
      .filter(Boolean)
      .join('\n');

    try {
      setPreviousSnapshot({ htmlCode, nativeCode });
      const res = await debugAppProject({
        errorLogs: combinedLogs,
        target,
        language,
        htmlCode,
        nativeCode,
      });
      setDebugReport({ summary: res.summary, issues: res.issues });
      setHtmlCode(res.fixedHtmlCode);
      setNativeCode(res.fixedNativeCode);
      setRuntimeErrors([]);
      setPreviewKey((k) => k + 1);
      setStatusMessage('AI Debugger audited and updated your project code.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'AI debugging failed.');
    } finally {
      setIsDebugging(false);
    }
  };

  const handleRestorePrevious = () => {
    if (!previousSnapshot) return;
    setHtmlCode(previousSnapshot.htmlCode);
    setNativeCode(previousSnapshot.nativeCode);
    setPreviousSnapshot(null);
    setPreviewKey((k) => k + 1);
    setStatusMessage('Restored previous code snapshot.');
  };

  const handleSaveProject = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorBanner(null);

    try {
      const payload = {
        name: projectName.trim() || 'Apna Built App',
        target,
        template,
        language,
        prompt: prompt.trim() || projectName.trim() || 'Custom App',
        description: description.trim(),
        htmlCode,
        nativeCode,
        packageName: packageName.trim() || 'com.apnaai.myapp',
      };

      if (editingProjectId) {
        await updateAppProject(profile.uid, editingProjectId, payload);
        setStatusMessage(`Updated saved project "${payload.name}" in cloud memory.`);
      } else {
        const newId = await createAppProject(profile.uid, payload);
        setEditingProjectId(newId);
        setStatusMessage(`Saved "${payload.name}" to your Apna AI projects.`);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not save project.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadProject = (proj: AppProject) => {
    setEditingProjectId(proj.id);
    setProjectName(proj.name);
    setTarget(proj.target);
    setTemplate(proj.template);
    setLanguage(proj.language);
    setPrompt(proj.prompt);
    setDescription(proj.description);
    setHtmlCode(proj.htmlCode);
    setNativeCode(proj.nativeCode);
    setPackageName(proj.packageName);
    setRuntimeErrors([]);
    setDebugReport(null);
    setPreviewKey((k) => k + 1);
    setActiveTab('build');
    setStatusMessage(`Loaded saved project "${proj.name}".`);
  };

  const handleDeleteProject = async (projId: string) => {
    try {
      await deleteAppProject(profile.uid, projId);
      if (editingProjectId === projId) setEditingProjectId(null);
      setStatusMessage('Project deleted.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to delete project.');
    }
  };

  const handleDownloadZip = async () => {
    try {
      const zip = new JSZip();
      const slug = (projectName || 'apna-app').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      zip.file('index.html', htmlCode);
      zip.file(`src/${targetMeta.nativeFile}`, nativeCode || '// Native source code');
      zip.file(
        'package.json',
        JSON.stringify(
          {
            name: slug,
            version: '1.0.0',
            description,
            scripts: { start: 'npx serve .' },
          },
          null,
          2
        )
      );
      zip.file(
        'manifest.json',
        JSON.stringify(
          {
            name: projectName,
            short_name: projectName.slice(0, 12),
            start_url: './index.html',
            display: 'standalone',
            background_color: '#090c14',
            theme_color: '#6366f1',
          },
          null,
          2
        )
      );
      zip.file(
        'README.md',
        `# ${projectName}\n\n${description}\n\n- Platform: ${targetMeta.label}\n- Language: ${language}\n- Package ID: ${packageName}\n\nOpen \`index.html\` in any modern browser or check \`src/${targetMeta.nativeFile}\` for native source.\n`
      );
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(blob, `${slug}-source.zip`);
      setStatusMessage(`Downloaded source code archive (${slug}-source.zip).`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'ZIP creation failed.');
    }
  };

  const handleBuildApk = async () => {
    if (isBuildingApk) return;
    setIsBuildingApk(true);
    setErrorBanner(null);

    try {
      const res = await buildAndroidApk({
        name: projectName,
        packageName,
        htmlCode,
        nativeCode,
        target,
      });
      setApkResult(res);

      if (res.mode === 'apk_binary' && res.apkBase64) {
        const binary = atob(res.apkBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/vnd.android.package-archive' });
        triggerBlobDownload(blob, res.fileName);
        setStatusMessage(`Built and downloaded ${res.fileName}!`);
      } else if (res.mode === 'gradle_bundle' && res.files?.length) {
        const zip = new JSZip();
        for (const f of res.files) {
          zip.file(f.path, f.content);
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        triggerBlobDownload(blob, res.fileName);
        setStatusMessage(`Exported Android APK Gradle & CI build bundle (${res.fileName}).`);
      } else if (res.mode === 'remote_url' && res.downloadUrl) {
        setStatusMessage(`APK build ready: ${res.downloadUrl}`);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'APK build failed.');
    } finally {
      setIsBuildingApk(false);
    }
  };

  const handleCopyActiveCode = async () => {
    const content = codeTab === 'html' ? htmlCode : nativeCode;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-slate-800 p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 via-cyan-600 to-purple-600 text-white flex items-center justify-center shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-display font-bold text-slate-900 dark:text-white truncate">
              AI App Builder
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Generate, preview, debug & export Android, iOS, web, game & business apps
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectTemplate(TEMPLATES[0])}
            className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={handleSaveProject}
            disabled={isSaving}
            className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{editingProjectId ? 'Update Saved' : 'Save Project'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download ZIP</span>
          </button>

          <button
            type="button"
            onClick={handleBuildApk}
            disabled={isBuildingApk}
            className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {isBuildingApk ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Package className="w-3.5 h-3.5" />
            )}
            <span>Build & Export APK</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorBanner && (
        <div className="rounded-xl px-4 py-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl px-4 py-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          {previousSnapshot && (
            <button
              type="button"
              onClick={handleRestorePrevious}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Undo</span>
            </button>
          )}
        </div>
      )}

      {/* APK Build Logs Drawer when triggered */}
      {apkResult && (
        <div className="rounded-2xl bg-[#0b101b] border border-emerald-500/30 p-4 text-xs text-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-emerald-400">
              <Package className="w-4 h-4" />
              <span>
                Android Build Service · {apkResult.packageName} ({apkResult.buildId})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setApkResult(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          {apkResult.message && (
            <p className="text-slate-300 leading-relaxed">{apkResult.message}</p>
          )}
          {apkResult.downloadUrl && (
            <p className="text-cyan-300 break-all">APK Download URL: {apkResult.downloadUrl}</p>
          )}
          <div className="rounded-xl bg-black/50 border border-slate-800 p-3 font-mono text-[11px] text-emerald-300 space-y-1 max-h-36 overflow-y-auto">
            {apkResult.logs.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Workbench: Prompt, Templates, Editor, Debugger, Projects */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Sub-tabs */}
          <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#10131e]">
            {[
              { id: 'build' as BuilderTab, label: 'Build & Edit', icon: Wand2 },
              { id: 'code' as BuilderTab, label: 'Source Code', icon: Code2 },
              {
                id: 'debug' as BuilderTab,
                label: runtimeErrors.length ? `Debug (${runtimeErrors.length})` : 'AI Debug',
                icon: Bug,
              },
              {
                id: 'projects' as BuilderTab,
                label: `Projects (${projects.length})`,
                icon: FolderOpen,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-2 py-2 text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 text-indigo-600 dark:text-cyan-400 bg-white dark:bg-[#141722]'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4">
            {activeTab === 'build' && (
              <>
                {/* Templates */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Modern Starter Templates
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {TEMPLATES.map((tpl) => {
                      const Icon = tpl.icon;
                      const selected = template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleSelectTemplate(tpl)}
                          className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400/60'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Icon className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400 shrink-0" />
                            <span className="truncate">{tpl.label}</span>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {tpl.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target Platform & Language */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Target Platform
                    </label>
                    <select
                      value={target}
                      onChange={(e) => setTarget(e.target.value as AppBuilderTarget)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {TARGET_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label} ({opt.nativeFile})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                      App Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* App Identity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                      App Name
                    </label>
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      maxLength={120}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                      Android Package ID
                    </label>
                    <input
                      type="text"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                      maxLength={120}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Generate / Regenerate Prompt */}
                <form onSubmit={handleGenerate} className="space-y-2.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Describe Your App (Prompt)
                  </label>
                  <textarea
                    rows={4}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe features, colors, screens, or gameplay in English, Urdu, Pashto, Arabic, or Hindi..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={isGenerating || !prompt.trim()}
                      className="flex-1 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-600 to-purple-600 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Generating App Code...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate / Regenerate App</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {/* Iterative AI Modification */}
                <form
                  onSubmit={handleModify}
                  className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Edit & Modify Current Project with AI
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={modifyInstruction}
                      onChange={(e) => setModifyInstruction(e.target.value)}
                      placeholder="e.g. Add search bar, Urdu labels, or a neon scoreboard..."
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={isModifying || !modifyInstruction.trim()}
                      className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      {isModifying ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                      )}
                      <span>Modify</span>
                    </button>
                  </div>
                </form>
              </>
            )}

            {activeTab === 'code' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setCodeTab('html')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        codeTab === 'html'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      index.html (Live Bundle)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeTab('native')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        codeTab === 'native'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {targetMeta.nativeFile}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyActiveCode}
                    className="min-h-[34px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>

                <textarea
                  value={codeTab === 'html' ? htmlCode : nativeCode}
                  onChange={(e) =>
                    codeTab === 'html'
                      ? setHtmlCode(e.target.value)
                      : setNativeCode(e.target.value)
                  }
                  spellCheck={false}
                  rows={18}
                  className="w-full p-3 rounded-xl bg-[#090d16] border border-slate-800 text-emerald-300 font-mono text-[11px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Direct edits to index.html update the live preview immediately.
                </p>
              </div>
            )}

            {activeTab === 'debug' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Captured Live Preview Errors ({runtimeErrors.length})
                    </span>
                    {runtimeErrors.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setRuntimeErrors([])}
                        className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {runtimeErrors.length === 0 ? (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      No runtime errors detected in the live preview. You can still run a full AI code audit below.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[11px] font-mono text-rose-500">
                      {runtimeErrors.map((err, i) => (
                        <li key={i} className="break-words">
                          • {err}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                    Paste Additional Error Logs or Describe Bug
                  </label>
                  <textarea
                    rows={4}
                    value={manualErrorInput}
                    onChange={(e) => setManualErrorInput(e.target.value)}
                    placeholder="Optional: paste console stack trace, Gradle error, or describe what isn't working..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleRunDebugger}
                  disabled={isDebugging}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isDebugging ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Auditing & Fixing Code...</span>
                    </>
                  ) : (
                    <>
                      <Bug className="w-4 h-4" />
                      <span>Detect & Fix Errors with AI</span>
                    </>
                  )}
                </button>

                {debugReport && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Debug Summary
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {debugReport.summary}
                    </p>
                    {debugReport.issues.length > 0 && (
                      <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {debugReport.issues.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'projects' && (
              <div className="space-y-2.5">
                {projects.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No saved app projects yet. Click "Save Project" above to sync to cloud memory.
                    </p>
                  </div>
                ) : (
                  projects.map((proj) => (
                    <div
                      key={proj.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        editingProjectId === proj.id
                          ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadProject(proj)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {proj.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {proj.target.toUpperCase()} · {proj.language} · {proj.packageName}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteProject(proj.id)}
                        aria-label="Delete project"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Interactive Live App Preview */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#141722] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#10131e] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Live Preview
              </span>
              {runtimeErrors.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('debug')}
                  className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Bug className="w-3 h-3" />
                  <span>{runtimeErrors.length} error(s)</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { id: 'mobile' as ViewportSize, icon: Smartphone, label: 'Mobile' },
                { id: 'tablet' as ViewportSize, icon: Tablet, label: 'Tablet' },
                { id: 'desktop' as ViewportSize, icon: Monitor, label: 'Desktop' },
              ].map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.label}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer ${
                      viewport === vp.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{vp.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setRuntimeErrors([]);
                  setPreviewKey((k) => k + 1);
                }}
                title="Reload Preview"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-4 bg-slate-100 dark:bg-[#080b12] flex items-center justify-center min-h-[540px]">
            <div
              className={`bg-[#090d16] rounded-2xl border border-slate-300 dark:border-slate-700 shadow-xl overflow-hidden transition-all duration-200 ${
                viewport === 'mobile'
                  ? 'w-[360px] max-w-full h-[600px]'
                  : viewport === 'tablet'
                  ? 'w-[600px] max-w-full h-[600px]'
                  : 'w-full h-[600px]'
              }`}
            >
              <iframe
                key={previewKey}
                title="Apna AI App Live Preview"
                sandbox="allow-scripts allow-forms allow-modals allow-popups"
                srcDoc={instrumentedHtml}
                className="w-full h-full border-0 bg-[#090d16]"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
