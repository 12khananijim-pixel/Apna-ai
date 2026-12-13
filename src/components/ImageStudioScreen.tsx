import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Eye,
  Info,
  Loader2,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { analyzeImageVision, createAiArtwork } from '../services/aiClient';
import { STUDIO_SAMPLE_ASSETS, SupportedLanguage } from '../types';

interface ImageStudioScreenProps {
  language: SupportedLanguage;
}

type StudioTab = 'create' | 'enhance' | 'background' | 'vision';
type BgPreset = 'transparent' | 'white' | 'dark' | 'gradient' | 'custom';

export const ImageStudioScreen: React.FC<ImageStudioScreenProps> = ({ language }) => {
  const [tab, setTab] = useState<StudioTab>('create');
  const [imageSrc, setImageSrc] = useState<string>(STUDIO_SAMPLE_ASSETS.aurora);
  const [bgImageSrc, setBgImageSrc] = useState<string>(STUDIO_SAMPLE_ASSETS.sanctuary);

  // Create Image (Gemini SVG/Canvas Artwork)
  const [createPrompt, setCreatePrompt] = useState('');
  const [artStyle, setArtStyle] = useState('Futuristic Glow');
  const [creating, setCreating] = useState(false);
  const [generatedArt, setGeneratedArt] = useState<{
    title: string;
    description: string;
    palette: string[];
    svg: string;
    dataUrl: string;
  } | null>(null);

  // Enhance sliders
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [warmth, setWarmth] = useState(0);
  const [sharpen, setSharpen] = useState(0);
  const [hdScale, setHdScale] = useState<1 | 2>(2);

  // Background removal settings
  const [tolerance, setTolerance] = useState(42);
  const [bgPreset, setBgPreset] = useState<BgPreset>('gradient');

  // Vision analysis
  const [visionTask, setVisionTask] = useState<'analyze' | 'ocr' | 'prompt'>('analyze');
  const [visionResult, setVisionResult] = useState('');
  const [visionLoading, setVisionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const renderCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || tab === 'create') return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSrc;

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image failed to load.'));
    }).catch(() => {});

    if (!img.width || !img.height) return;

    const maxPreviewW = 900;
    const ratio = img.width > maxPreviewW ? maxPreviewW / img.width : 1;
    const w = Math.round(img.width * ratio);
    const h = Math.round(img.height * ratio);

    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    if (tab === 'background') {
      if (bgPreset === 'white') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      } else if (bgPreset === 'dark') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
      } else if (bgPreset === 'gradient') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#4f46e5');
        grad.addColorStop(0.55, '#06b6d4');
        grad.addColorStop(1, '#9333ea');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (bgPreset === 'custom' && bgImageSrc) {
        const bgImg = new Image();
        bgImg.crossOrigin = 'anonymous';
        bgImg.src = bgImageSrc;
        await new Promise<void>((res) => {
          bgImg.onload = () => res();
          bgImg.onerror = () => res();
        });
        if (bgImg.width) {
          ctx.drawImage(bgImg, 0, 0, w, h);
        }
      }

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;
      octx.drawImage(img, 0, 0, w, h);

      const frame = octx.getImageData(0, 0, w, h);
      const d = frame.data;

      const samplePts = [
        0,
        (w - 1) * 4,
        (Math.floor(h * 0.15) * w + 2) * 4,
        (Math.floor(h * 0.15) * w + w - 3) * 4,
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const idx of samplePts) {
        bgR += d[idx];
        bgG += d[idx + 1];
        bgB += d[idx + 2];
      }
      bgR /= samplePts.length;
      bgG /= samplePts.length;
      bgB /= samplePts.length;

      const maxDist = tolerance * 2.4;
      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - bgR;
        const dg = d[i + 1] - bgG;
        const db = d[i + 2] - bgB;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < maxDist) {
          const edgeAlpha =
            dist < maxDist * 0.65 ? 0 : ((dist - maxDist * 0.65) / (maxDist * 0.35)) * 255;
          d[i + 3] = Math.min(d[i + 3], Math.round(edgeAlpha));
        }
      }
      octx.putImageData(frame, 0, 0);
      ctx.drawImage(off, 0, 0, w, h);
      return;
    }

    // Photo Enhance mode
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${Math.max(0, warmth)}%)`;
    ctx.drawImage(img, 0, 0, w, h);
    ctx.filter = 'none';

    if (sharpen > 0) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const copy = new Uint8ClampedArray(data);
      const amount = sharpen / 100;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) {
            const center = copy[i + c] * 5;
            const neighbors =
              copy[((y - 1) * w + x) * 4 + c] +
              copy[((y + 1) * w + x) * 4 + c] +
              copy[(y * w + (x - 1)) * 4 + c] +
              copy[(y * w + (x + 1)) * 4 + c];
            const sharpened = center - neighbors;
            data[i + c] = Math.min(255, Math.max(0, copy[i + c] * (1 - amount) + sharpened * amount));
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }, [bgImageSrc, bgPreset, brightness, contrast, imageSrc, saturation, sharpen, tab, tolerance, warmth]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleCreateArtwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createPrompt.trim()) return;
    setErrorMsg(null);
    setCreating(true);
    try {
      const art = await createAiArtwork({
        prompt: createPrompt.trim(),
        style: artStyle,
        language,
      });
      const svgBlob = new Blob([art.svg], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      setGeneratedArt({ ...art, dataUrl: svgUrl });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create artwork.');
    } finally {
      setCreating(false);
    }
  };

  const handleDownloadGeneratedPng = async () => {
    if (!generatedArt) return;
    const img = new Image();
    img.src = generatedArt.dataUrl;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1024 * hdScale;
    exportCanvas.height = 1024 * hdScale;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, exportCanvas.width, exportCanvas.height);
    const link = document.createElement('a');
    link.download = `apna-ai-art-${hdScale}x.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const handleSendGeneratedToEditor = () => {
    if (!generatedArt) return;
    setImageSrc(generatedArt.dataUrl);
    setTab('enhance');
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>, isBg = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        if (isBg) {
          setBgImageSrc(reader.result);
          setBgPreset('custom');
        } else {
          setImageSrc(reader.result);
          setVisionResult('');
          if (tab === 'create') setTab('enhance');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAutoEnhance = () => {
    setBrightness(108);
    setContrast(114);
    setSaturation(112);
    setWarmth(8);
    setSharpen(35);
  };

  const handleReset = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setWarmth(0);
    setSharpen(0);
    setTolerance(42);
  };

  const handleDownloadHd = () => {
    if (tab === 'create') {
      void handleDownloadGeneratedPng();
      return;
    }
    const srcCanvas = canvasRef.current;
    if (!srcCanvas) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = srcCanvas.width * hdScale;
    exportCanvas.height = srcCanvas.height * hdScale;
    const ectx = exportCanvas.getContext('2d');
    if (!ectx) return;
    ectx.imageSmoothingEnabled = true;
    ectx.imageSmoothingQuality = 'high';
    ectx.drawImage(srcCanvas, 0, 0, exportCanvas.width, exportCanvas.height);

    const link = document.createElement('a');
    link.download = `apna-ai-studio-${hdScale}x.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const handleVisionAnalyze = async () => {
    const srcCanvas = canvasRef.current;
    if (!srcCanvas) return;
    setErrorMsg(null);
    setVisionLoading(true);
    try {
      const dataUrl = srcCanvas.toDataURL('image/jpeg', 0.9);
      const base64 = dataUrl.split(',')[1] ?? '';
      const result = await analyzeImageVision({
        imageBase64: base64,
        mimeType: 'image/jpeg',
        task: visionTask,
        language,
      });
      setVisionResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Vision analysis failed.');
    } finally {
      setVisionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white">
            AI Image Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Create custom vector artwork with Gemini, enhance photos, remove backgrounds, and run Vision OCR.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleUploadImage(e, false)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Photo</span>
          </button>
          <button
            type="button"
            disabled={tab === 'create' && !generatedArt}
            onClick={handleDownloadHd}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download {hdScale}x HD</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/60 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-indigo-600 dark:text-cyan-400 shrink-0 mt-0.5" />
        <span>
          <strong>Create Image</strong> crafts custom non-human HD vector compositions via Gemini. For photorealistic raster diffusion models (`gemini-3.1-flash-lite-image`), attach a billing-enabled API key in AI Studio Settings &gt; Secrets.
        </span>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 gap-1">
        <button
          type="button"
          onClick={() => setTab('create')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
            tab === 'create'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Wand2 className="w-4 h-4" />
          <span>Create Image</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('enhance')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
            tab === 'enhance'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Image Editing</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('background')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
            tab === 'background'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Eraser className="w-4 h-4" />
          <span>Background Removal</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('vision')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
            tab === 'vision'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-cyan-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>AI Vision & OCR</span>
        </button>
      </div>

      {tab === 'create' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateArtwork}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold">Generate AI Artwork</h2>
            <div>
              <label className="block text-xs font-medium mb-1.5">Describe your scene or artwork</label>
              <textarea
                rows={4}
                required
                value={createPrompt}
                onChange={(e) => setCreatePrompt(e.target.value)}
                placeholder="e.g., Futuristic glowing mountain peak above calm ocean waves under emerald aurora..."
                className="w-full p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Visual Style</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  'Futuristic Glow',
                  'Cosmic Aurora',
                  'Minimalist Vector',
                  'Architectural Glass',
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setArtStyle(s)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      artStyle === s
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}

            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-600 to-purple-600 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              <span>{creating ? 'Generating...' : 'Create Image'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center min-h-[380px]">
            {generatedArt ? (
              <div className="w-full space-y-4">
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
                  <img
                    src={generatedArt.dataUrl}
                    alt={generatedArt.title}
                    className="w-full max-h-[460px] object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">{generatedArt.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {generatedArt.description}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSendGeneratedToEditor}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Edit Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadGeneratedPng}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save PNG</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center max-w-sm space-y-2 py-12">
                <Wand2 className="w-8 h-8 text-indigo-500 mx-auto" />
                <p className="text-sm font-semibold">Describe an image to create</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gemini generates a layered high-definition illustration that you can export in PNG or edit in Image Studio.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Canvas Preview */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-4 flex flex-col items-center justify-center min-h-[360px]">
            <div
              className="w-full flex items-center justify-center rounded-xl overflow-hidden"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.16) 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <canvas ref={canvasRef} className="max-w-full max-h-[520px] object-contain" />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { label: 'Mountain Aurora', src: STUDIO_SAMPLE_ASSETS.aurora },
                { label: 'Crystal Prism', src: STUDIO_SAMPLE_ASSETS.crystal },
                { label: 'Modern Interior', src: STUDIO_SAMPLE_ASSETS.sanctuary },
              ].map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setImageSrc(sample.src)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Controls */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#141720] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            {tab === 'enhance' && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Image Enhancement</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleAutoEnhance}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {[
                  { label: 'Brightness', val: brightness, min: 50, max: 160, set: setBrightness, unit: '%' },
                  { label: 'Contrast', val: contrast, min: 50, max: 160, set: setContrast, unit: '%' },
                  { label: 'Saturation', val: saturation, min: 0, max: 180, set: setSaturation, unit: '%' },
                  { label: 'Warmth', val: warmth, min: 0, max: 60, set: setWarmth, unit: '%' },
                  { label: 'HD Clarity / Sharpen', val: sharpen, min: 0, max: 100, set: setSharpen, unit: '%' },
                ].map((ctrl) => (
                  <div key={ctrl.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{ctrl.label}</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        {ctrl.val}
                        {ctrl.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={ctrl.val}
                      onChange={(e) => ctrl.set(Number(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>
                ))}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-medium">Export Resolution</span>
                  <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 gap-1">
                    {([1, 2] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setHdScale(s)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          hdScale === s
                            ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                            : 'text-slate-500'
                        }`}
                      >
                        {s}x {s === 2 ? 'HD' : 'Standard'}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'background' && (
              <>
                <h2 className="text-base font-semibold">Background Removal & Replacement</h2>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">Removal Tolerance</span>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">{tolerance}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium">Replacement Backdrop</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'transparent', label: 'Transparent PNG' },
                        { id: 'white', label: 'Studio White' },
                        { id: 'dark', label: 'Obsidian Dark' },
                        { id: 'gradient', label: 'Aurora Gradient' },
                      ] as { id: BgPreset; label: string }[]
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setBgPreset(p.id)}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                          bgPreset === p.id
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <input
                    ref={bgInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleUploadImage(e, true)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => bgInputRef.current?.click()}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Custom Background</span>
                  </button>
                </div>
              </>
            )}

            {tab === 'vision' && (
              <>
                <h2 className="text-base font-semibold">AI Vision Analysis & OCR</h2>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      { id: 'analyze', label: 'Describe' },
                      { id: 'ocr', label: 'Extract Text' },
                      { id: 'prompt', label: 'Craft Prompt' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setVisionTask(item.id)}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                        visionTask === item.id
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={visionLoading}
                  onClick={handleVisionAnalyze}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {visionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                  <span>{visionLoading ? 'Analyzing...' : 'Analyze Current Canvas'}</span>
                </button>

                {errorMsg && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>
                )}

                {visionResult && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                    {visionResult}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
