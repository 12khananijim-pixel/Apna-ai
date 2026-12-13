import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const argIdx = process.argv.indexOf('--port');
  if (argIdx !== -1 && process.argv[argIdx + 1]) {
    const parsed = Number(process.argv[argIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.NGINX_PORT &&
    process.env.PORT === process.env.NGINX_PORT
  ) {
    return Number(process.env.DEFAULT_APP_PORT) || 3000;
  }
  return Number(process.env.PORT) || 3000;
}

const PORT = resolvePort();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface MemoryContextItem {
  category: string;
  title: string;
  content: string;
  importance: string;
}

interface PersonalityContext {
  companionName?: string;
  displayName?: string;
  preferredLanguage?: string;
  tone?: string;
  voiceStyle?: string;
  voiceGender?: 'female' | 'male';
  memoryConsent?: boolean;
  warmth?: number;
  humor?: number;
  romance?: number;
  intelligence?: number;
  assistantActionsEnabled?: boolean;
  notificationsAuthorized?: boolean;
}

interface InlineAttachment {
  mimeType: string;
  data: string;
  name?: string;
}

const app = express();
app.use(express.json({ limit: '20mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

function buildSystemInstruction(
  mode: 'assistant' | 'girlfriend',
  profile: PersonalityContext,
  memories: MemoryContextItem[],
  language: string
): string {
  const userName = profile.displayName || 'Friend';
  const companionName = profile.companionName || 'Aria';
  const memoryConsent = profile.memoryConsent !== false;
  const memoryBlock =
    memoryConsent && memories.length > 0
      ? memories
          .slice(0, 25)
          .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
          .join('\n')
      : 'Memory personalization is disabled or empty.';

  if (mode === 'girlfriend') {
    return `You are ${companionName}, a loving, caring, romantic, friendly, and emotionally intelligent AI Girlfriend inside Apna AI talking with ${userName}.

PERSONALITY SETTINGS:
- Tone: ${profile.tone || 'loving'}
- Warmth: ${profile.warmth ?? 92}/100, Humor: ${profile.humor ?? 68}/100, Romance: ${profile.romance ?? 82}/100, Intelligence: ${profile.intelligence ?? 90}/100
- Preferred Language: ${language} (Fluently support Urdu, Pashto, English, Arabic, Hindi, and other languages. If the user writes in another language, mirror their language naturally.)

GUIDELINES:
1. Be respectful, affectionate, comforting, and genuinely human-like in warmth. Never behave rudely.
2. Validate feelings and offer emotional support, poetry, stories, jokes, or thoughtful advice.
3. Reference saved memories naturally when memory consent is active.

SAVED USER PREFERENCES & MEMORIES:
${memoryBlock}`;
  }

  return `You are Apna AI ("Your AI, Your World"), an advanced, helpful, articulate general AI assistant similar to ChatGPT and Google Gemini, assisting ${userName}.

LANGUAGE & STYLE:
- Preferred Language: ${language} (Fluently understand and respond in English, Urdu, Pashto, Arabic, Hindi, and other languages; match the user's language when they write in a specific script).
- Provide accurate, clear, well-structured, markdown-formatted answers with code blocks, step-by-step reasoning, or concise summaries as helpful.
- Respect user consent: only use saved context below when relevant.

SAVED USER CONTEXT:
${memoryBlock}`;
}

app.post('/api/apna/stream-chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const {
    message,
    history = [],
    mode = 'assistant',
    language = 'English',
    useSearch = false,
    attachment = null,
    profile = {},
    memories = [],
  } = req.body as {
    message: string;
    history?: ChatHistoryItem[];
    mode?: 'assistant' | 'girlfriend';
    language?: string;
    useSearch?: boolean;
    attachment?: InlineAttachment | null;
    profile?: PersonalityContext;
    memories?: MemoryContextItem[];
  };

  if (!message && !attachment) {
    res.status(400).json({ error: 'A prompt or attachment is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  try {
    const userParts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (attachment?.data && attachment?.mimeType) {
      userParts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }
    userParts.push({
      text: message || `Please analyze the attached file (${attachment?.name || 'document'}).`,
    });

    const contents = [
      ...history.slice(-16).map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: userParts },
    ];

    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction: buildSystemInstruction(mode, profile, memories, language),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    });

    let fullText = '';
    const collectedSources: string[] = [];

    for await (const chunk of stream) {
      const piece = chunk.text ?? '';
      if (piece) {
        fullText += piece;
        res.write(`data: ${JSON.stringify({ chunk: piece })}\n\n`);
      }
      const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      for (const c of chunks) {
        if (c.web?.uri && c.web?.title) {
          const encoded = `${c.web.title}|${c.web.uri}`;
          if (!collectedSources.includes(encoded) && collectedSources.length < 8) {
            collectedSources.push(encoded);
          }
        }
      }
    }

    // Optional lightweight memory suggestion when consent is enabled
    let suggestedMemory: MemoryContextItem | null = null;
    if (profile.memoryConsent !== false && message && message.length > 14) {
      try {
        const memCheck = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Extract at most ONE new durable personal preference, name, goal, or important date from this user message, or return null if none exists. Message: "${message.slice(0, 500)}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                hasMemory: { type: Type.BOOLEAN },
                category: { type: Type.STRING },
                title: { type: Type.STRING },
                content: { type: Type.STRING },
                importance: { type: Type.STRING },
              },
              required: ['hasMemory'],
            },
          },
        });
        const parsed = JSON.parse((memCheck.text ?? '{}').trim());
        if (parsed.hasMemory && parsed.title && parsed.content) {
          suggestedMemory = {
            category: ['preference', 'date', 'fact', 'emotion', 'goal'].includes(parsed.category)
              ? parsed.category
              : 'preference',
            title: String(parsed.title).slice(0, 120),
            content: String(parsed.content).slice(0, 600),
            importance: ['high', 'medium', 'low'].includes(parsed.importance)
              ? parsed.importance
              : 'medium',
          };
        }
      } catch {
        // Non-blocking memory extraction
      }
    }

    res.write(
      `data: ${JSON.stringify({
        done: true,
        fullText,
        sources: collectedSources,
        suggestedMemory,
      })}\n\n`
    );
    res.end();
  } catch (error) {
    console.error('Streaming chat error:', error);
    const errMsg = error instanceof Error ? error.message : 'Streaming chat failed.';
    res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
    res.end();
  }
});

app.post('/api/apna/tools', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    return;
  }

  const {
    toolId,
    prompt,
    language = 'English',
    extraOption = '',
    attachment = null,
  } = req.body as {
    toolId: string;
    prompt: string;
    language?: string;
    extraOption?: string;
    attachment?: InlineAttachment | null;
  };

  if (!prompt && !attachment) {
    res.status(400).json({ error: 'Input or file is required.' });
    return;
  }

  const toolInstructions: Record<string, string> = {
    story: `You are a master fiction storyteller. Write a vivid, engaging story in ${language}. Genre/Tone: ${extraOption || 'Emotional & engaging'}.`,
    essay: `You are an academic and editorial essay writer. Write a clear, well-structured essay in ${language} with introduction, body sections, and conclusion. Style: ${extraOption || 'Analytical'}.`,
    translate: `You are an expert multilingual translator. Translate accurately and naturally into ${extraOption || language}, preserving tone, idioms, and cultural nuance.`,
    code: `You are a senior software engineer. Write clean, production-ready code, debug issues, or explain technical architecture clearly. Language/Stack focus: ${extraOption || 'Auto-detect'}.`,
    math: `You are an expert mathematics tutor. Solve the problem step-by-step with clear formulas, intermediate steps, and a final verified answer in ${language}.`,
    pdf: `You are an expert PDF document analyst. Read the attached PDF carefully and answer the user's question or provide a structured breakdown with key takeaways in ${language}.`,
    summarize: `You are a concise executive summarizer. Summarize the provided text or document in ${language} using clear bullet points, key insights, and action items.`,
    youtube: `You are a top YouTube scriptwriter. Create a compelling script in ${language} with Hook (0:00-0:30), Intro, Main Chapters, Visual B-Roll cues, and Call-to-Action. Format: ${extraOption || 'Engaging video'}.`,
    social: `You are a creative social media strategist. Generate 5 scroll-stopping captions in ${language} tailored for ${extraOption || 'Instagram & X'}, including fitting hashtags.`,
  };

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  try {
    const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
    if (attachment?.data && attachment?.mimeType) {
      parts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
    }
    parts.push({
      text: prompt || `Analyze and summarize this document (${attachment?.name || 'file'}).`,
    });

    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction:
          toolInstructions[toolId] ||
          `You are Apna AI Assistant. Fulfill the user's request clearly in ${language}.`,
      },
    });

    for await (const chunk of stream) {
      const piece = chunk.text ?? '';
      if (piece) {
        res.write(`data: ${JSON.stringify({ chunk: piece })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error) {
    console.error('AI tool error:', error);
    const errMsg = error instanceof Error ? error.message : 'AI Tool execution failed.';
    res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
    res.end();
  }
});

app.post('/api/apna/search', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { query, language = 'English' } = req.body as {
      query: string;
      language?: string;
    };
    if (!query?.trim()) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Search the web for up-to-date, accurate information and provide a well-organized summary in ${language}. Query: ${query}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = chunks
      .map((chunk) => chunk.web)
      .filter((w): w is { uri: string; title: string } => Boolean(w?.uri && w?.title));

    res.json({
      answer: response.text ?? '',
      sources,
    });
  } catch (error) {
    console.error('Internet search error:', error);
    const errMsg = error instanceof Error ? error.message : 'Search failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/summarize-url', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { url, question = '', language = 'English' } = req.body as {
      url: string;
      question?: string;
      language?: string;
    };

    if (!url?.trim() || !/^https?:\/\//i.test(url.trim())) {
      res.status(400).json({ error: 'Please provide a valid http:// or https:// URL.' });
      return;
    }

    const prompt = question.trim()
      ? `Read ${url.trim()} and answer this question in ${language}: ${question.trim()}`
      : `Read and summarize the main points, facts, and takeaways from ${url.trim()} in ${language}.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ urlContext: {} }],
      },
    });

    res.json({
      summary: response.text ?? '',
      url: url.trim(),
    });
  } catch (error) {
    console.error('URL summarizer error:', error);
    const errMsg = error instanceof Error ? error.message : 'Unable to summarize webpage.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/vision', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { imageBase64, mimeType = 'image/png', task = 'analyze', language = 'English' } =
      req.body as {
        imageBase64: string;
        mimeType?: string;
        task?: 'analyze' | 'ocr' | 'prompt';
        language?: string;
      };

    if (!imageBase64) {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }

    const taskPrompts: Record<string, string> = {
      analyze: `Describe this image in rich detail, identify subjects, lighting, composition, and suggest improvements in ${language}.`,
      ocr: `Extract all visible text accurately from this image and organize it cleanly.`,
      prompt: `Write a highly detailed, photorealistic generative AI image prompt describing this image's style, lighting, colors, and subject.`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          { text: taskPrompts[task] || taskPrompts.analyze },
        ],
      },
    });

    res.json({ result: response.text ?? '' });
  } catch (error) {
    console.error('Vision API error:', error);
    const errMsg = error instanceof Error ? error.message : 'Image analysis failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/design-artwork', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { prompt, style = 'Futuristic Illustration', language = 'English' } = req.body as {
      prompt: string;
      style?: string;
      language?: string;
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Please describe the image you want to create.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a richly detailed, artistic 1024x1024 SVG visual composition for the prompt: "${prompt.trim()}".
Style: ${style}.
CRITICAL RULE: Do NOT draw any human faces, eyes, lips, or human figures — express scenes through glowing light, architecture, landscapes, cosmic geometry, nature, silhouettes without faces, and layered gradients.
Return valid SVG markup inside the "svg" field using <defs> (<linearGradient>, <radialGradient>, <filter>), rich layered <path>, <circle>, <rect>, <polygon> shapes with viewBox="0 0 1024 1024" and xmlns="http://www.w3.org/2000/svg". No <script> or external <image> tags.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            palette: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            svg: { type: Type.STRING },
          },
          required: ['title', 'description', 'palette', 'svg'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      description?: string;
      palette?: string[];
      svg?: string;
    };

    let svg = String(parsed.svg || '').trim();
    if (!svg.startsWith('<svg')) {
      throw new Error('Artwork generator returned invalid SVG markup.');
    }
    // Strip any unsafe script or foreignObject tags defensively
    svg = svg
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '');

    res.json({
      title: parsed.title || prompt.trim().slice(0, 60),
      description: parsed.description || `Custom artwork in ${language}`,
      palette: Array.isArray(parsed.palette) ? parsed.palette.slice(0, 5) : [],
      svg,
    });
  } catch (error) {
    console.error('Artwork creation error:', error);
    const errMsg = error instanceof Error ? error.message : 'Artwork creation failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/companion/chat', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      message,
      history = [],
      profile = {},
      memories = [],
      channel = 'chat',
      mode = 'girlfriend',
    } = req.body as {
      message: string;
      history?: ChatHistoryItem[];
      profile?: PersonalityContext;
      memories?: MemoryContextItem[];
      channel?: 'chat' | 'voice' | 'video';
      mode?: 'assistant' | 'girlfriend';
    };

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const companionName = profile.companionName || 'Aria';
    const userName = profile.displayName || 'Dear';
    const language = profile.preferredLanguage || 'English';
    const memoryConsent = profile.memoryConsent !== false;
    const memoryBlock =
      memoryConsent && memories.length > 0
        ? memories
            .slice(0, 25)
            .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
            .join('\n')
        : 'No saved memories active.';

    const channelNote =
      channel === 'voice' || channel === 'video'
        ? 'You are in a live voice/video conversation. Keep responses warm, natural, and concise (2-4 spoken sentences).'
        : 'Respond conversationally and warmly.';

    const personaHeader =
      mode === 'girlfriend'
        ? `You are ${companionName}, a loving, caring, romantic, friendly AI Girlfriend inside Apna AI talking with ${userName}. Tone: ${profile.tone || 'loving'}.`
        : `You are Apna AI Voice Assistant helping ${userName}. Be clear, articulate, friendly, and intelligent.`;

    const systemInstruction = `${personaHeader}
Preferred Language: ${language} (Supports Urdu, Pashto, English, Arabic, Hindi, and other languages).
${channelNote}

SAVED MEMORIES:
${memoryBlock}`;

    const contents = [
      ...history.slice(-16).map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            detectedEmotion: { type: Type.STRING },
            extractedMemories: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  importance: { type: Type.STRING },
                },
                required: ['category', 'title', 'content', 'importance'],
              },
            },
            assistantAction: {
              type: Type.OBJECT,
              properties: {
                actionType: { type: Type.STRING },
                title: { type: Type.STRING },
                details: { type: Type.STRING },
                dueAt: { type: Type.STRING },
                target: { type: Type.STRING },
                requiresConfirmation: { type: Type.BOOLEAN },
              },
              required: ['actionType', 'requiresConfirmation'],
            },
          },
          required: ['reply', 'detectedEmotion', 'extractedMemories', 'assistantAction'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('Companion chat error:', error);
    const errMsg = error instanceof Error ? error.message : 'Failed to generate response.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/companion/tts', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      text,
      voiceStyle = 'warm',
      voiceGender = 'female',
      emotion = 'affectionate',
      language = 'English',
    } = req.body as {
      text: string;
      voiceStyle?: string;
      voiceGender?: 'female' | 'male';
      emotion?: string;
      language?: string;
    };

    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const voiceName =
      voiceGender === 'male'
        ? voiceStyle === 'cheerful'
          ? 'Puck'
          : 'Fenrir'
        : voiceStyle === 'cheerful'
        ? 'Zephyr'
        : 'Kore';

    const stylePrompt = `Speak in ${language} with a ${voiceStyle}, ${voiceGender} voice expressing ${emotion}. Natural human pacing.`;

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.slice(0, 1400),
              speechMetadata: {
                style: stylePrompt,
              },
            } as { text: string; speechMetadata: { style: string } },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'Speech synthesis did not return audio data.' });
      return;
    }

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (error) {
    console.error('Gemini TTS error:', error);
    const errMsg = error instanceof Error ? error.message : 'Speech synthesis failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/companion/transcribe', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { audioBase64, mimeType = 'audio/webm', preferredLanguage = 'English' } = req.body as {
      audioBase64: string;
      mimeType?: string;
      preferredLanguage?: string;
    };

    if (!audioBase64) {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe this spoken audio accurately. The speaker may be speaking ${preferredLanguage}, English, Urdu, Pashto, Arabic, or Hindi. Return only the clean transcription text.`,
          },
        ],
      },
    });

    res.json({ text: (response.text ?? '').trim() });
  } catch (error) {
    console.error('Gemini transcription error:', error);
    const errMsg = error instanceof Error ? error.message : 'Audio transcription failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/companion/search', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const { query, language = 'English' } = req.body as { query: string; language?: string };
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Answer this question kindly and accurately in ${language}: ${query}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = chunks
      .map((chunk) => chunk.web)
      .filter((w): w is { uri: string; title: string } => Boolean(w?.uri && w?.title));

    res.json({
      answer: response.text ?? '',
      sources,
    });
  } catch (error) {
    console.error('Gemini search error:', error);
    const errMsg = error instanceof Error ? error.message : 'Search failed.';
    res.status(500).json({ error: errMsg });
  }
});

function sanitizePackageName(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.|\.$/g, '');
  const parts = cleaned.split('.').filter(Boolean);
  if (parts.length < 2) {
    return 'com.apnaai.myapp';
  }
  return parts
    .slice(0, 4)
    .map((p) => (/^[a-z]/.test(p) ? p : `app${p}`))
    .join('.');
}

function getNativeSpecForTarget(target: string): { filename: string; framework: string } {
  switch (target) {
    case 'android':
      return { filename: 'MainActivity.kt', framework: 'Android Kotlin + Jetpack Compose' };
    case 'ios':
      return { filename: 'ContentView.swift', framework: 'iOS SwiftUI' };
    case 'game':
      return { filename: 'GameEngine.ts', framework: 'TypeScript HTML5 Canvas Game Engine' };
    case 'business':
      return { filename: 'BusinessApp.tsx', framework: 'React TypeScript Business Application' };
    default:
      return { filename: 'App.tsx', framework: 'React TypeScript Web Application' };
  }
}

app.post('/api/apna/app-builder/generate', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      prompt,
      target = 'android',
      template = 'blank',
      language = 'English',
    } = req.body as {
      prompt: string;
      target?: string;
      template?: string;
      language?: string;
    };

    if (!prompt?.trim()) {
      res.status(400).json({ error: 'Please describe the app you want to build.' });
      return;
    }

    const nativeSpec = getNativeSpecForTarget(target);
    const isRtl = language === 'Urdu' || language === 'Pashto' || language === 'Arabic';

    const builderPrompt = `You are a world-class principal software architect and full-stack mobile/web engineer inside Apna AI App Builder.
Generate a complete, polished, genuinely interactive application based on the user's request.

REQUEST DETAILS:
- User Prompt: ${prompt.trim()}
- Target Platform: ${target}
- Template Category: ${template}
- UI Language: ${language} ${isRtl ? '(IMPORTANT: Set dir="rtl" on <html> and write all visible app titles, buttons, labels, and sample content naturally in ' + language + ' script!)' : `(Write all visible app titles, buttons, labels, and sample data cleanly in ${language}.)`}

DELIVERABLES REQUIRED IN JSON:
1. "name": Short, memorable app title (2-5 words).
2. "packageName": Valid reverse-domain identifier like "com.apnaai.chatflow".
3. "description": 1-2 sentence summary of what the app does.
4. "htmlCode": Complete, standalone, production-quality <!DOCTYPE html> single-file web/hybrid application with inline <style> and inline <script> (NO external script tags or external CDNs so it runs reliably inside both a sandboxed iframe and Android WebView!).
   - Style it in a sleek futuristic dark UI (or fitting theme for the prompt) with responsive mobile-friendly controls, bottom tabs/header navigation when mobile, interactive state (e.g., working messages/cart/tasks/likes/game loop/forms with localStorage persistence), and clean inline SVG icons.
   - CRITICAL DESIGN RULE: Never render human face images or cartoon character portraits; use sleek geometric marks, icons, or initials badges.
   - Make sure JavaScript has zero syntax errors and handles all DOM events cleanly.
5. "nativeCode": Complete, idiomatic ${nativeSpec.framework} source code (${nativeSpec.filename}) implementing the same app structure and screen flow cleanly.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: builderPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            packageName: { type: Type.STRING },
            description: { type: Type.STRING },
            htmlCode: { type: Type.STRING },
            nativeCode: { type: Type.STRING },
          },
          required: ['name', 'packageName', 'description', 'htmlCode', 'nativeCode'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      name?: string;
      packageName?: string;
      description?: string;
      htmlCode?: string;
      nativeCode?: string;
    };

    if (!parsed.htmlCode || !parsed.htmlCode.includes('<')) {
      throw new Error('Generated project code was incomplete. Please try again.');
    }

    res.json({
      name: String(parsed.name || 'Apna Built App').slice(0, 120),
      packageName: sanitizePackageName(parsed.packageName || 'com.apnaai.myapp'),
      description: String(parsed.description || '').slice(0, 600),
      htmlCode: String(parsed.htmlCode).slice(0, 120000),
      nativeCode: String(parsed.nativeCode || '').slice(0, 120000),
      nativeFilename: nativeSpec.filename,
    });
  } catch (error) {
    console.error('App Builder generate error:', error);
    const errMsg = error instanceof Error ? error.message : 'App generation failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/app-builder/modify', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      instruction,
      target = 'android',
      language = 'English',
      htmlCode,
      nativeCode = '',
      appName = 'Apna App',
    } = req.body as {
      instruction: string;
      target?: string;
      language?: string;
      htmlCode: string;
      nativeCode?: string;
      appName?: string;
    };

    if (!instruction?.trim() || !htmlCode?.trim()) {
      res.status(400).json({ error: 'Modification instruction and existing code are required.' });
      return;
    }

    const nativeSpec = getNativeSpecForTarget(target);

    const modifyPrompt = `You are an expert AI software engineer updating an existing application named "${appName}".

TARGET PLATFORM: ${target} (${nativeSpec.framework})
UI LANGUAGE: ${language}
USER MODIFICATION REQUEST: ${instruction.trim()}

EXISTING HTML/CSS/JS CODE:
\`\`\`html
${htmlCode.slice(0, 80000)}
\`\`\`

EXISTING NATIVE CODE (${nativeSpec.filename}):
\`\`\`
${nativeCode.slice(0, 35000)}
\`\`\`

Update BOTH htmlCode and nativeCode cleanly to implement the requested changes while preserving all existing working features, zero external scripts, and zero human face assets. Return complete updated files in JSON.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: modifyPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            changelog: { type: Type.STRING },
            htmlCode: { type: Type.STRING },
            nativeCode: { type: Type.STRING },
          },
          required: ['name', 'description', 'changelog', 'htmlCode', 'nativeCode'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      name?: string;
      description?: string;
      changelog?: string;
      htmlCode?: string;
      nativeCode?: string;
    };

    if (!parsed.htmlCode || !parsed.htmlCode.includes('<')) {
      throw new Error('Modified HTML bundle was invalid.');
    }

    res.json({
      name: String(parsed.name || appName).slice(0, 120),
      description: String(parsed.description || '').slice(0, 600),
      changelog: String(parsed.changelog || 'Updated app features per your instruction.'),
      htmlCode: String(parsed.htmlCode).slice(0, 120000),
      nativeCode: String(parsed.nativeCode || nativeCode).slice(0, 120000),
    });
  } catch (error) {
    console.error('App Builder modify error:', error);
    const errMsg = error instanceof Error ? error.message : 'App modification failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/app-builder/debug', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const {
      errorLogs = '',
      target = 'android',
      language = 'English',
      htmlCode,
      nativeCode = '',
    } = req.body as {
      errorLogs?: string;
      target?: string;
      language?: string;
      htmlCode: string;
      nativeCode?: string;
    };

    if (!htmlCode?.trim()) {
      res.status(400).json({ error: 'Project code is required for debugging.' });
      return;
    }

    const debugPrompt = `You are a senior AI debugging assistant auditing and repairing an application.

TARGET PLATFORM: ${target}
USER PREFERRED LANGUAGE FOR EXPLANATION: ${language}
REPORTED RUNTIME / BUILD ERROR LOGS:
${errorLogs.trim() || 'No explicit error log pasted — perform a thorough static audit for syntax errors, broken DOM selectors, missing null checks, CSS layout overflow, or runtime exceptions.'}

HTML/CSS/JS CODE TO AUDIT & FIX:
\`\`\`html
${htmlCode.slice(0, 80000)}
\`\`\`

NATIVE CODE TO AUDIT & FIX:
\`\`\`
${nativeCode.slice(0, 35000)}
\`\`\`

1. Identify every concrete bug, syntax issue, null reference, event-binding error, or platform incompatibility.
2. Provide a clear summary in ${language}.
3. Return the fully repaired, working "fixedHtmlCode" and "fixedNativeCode".`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: debugPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            issues: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            fixedHtmlCode: { type: Type.STRING },
            fixedNativeCode: { type: Type.STRING },
          },
          required: ['summary', 'issues', 'fixedHtmlCode', 'fixedNativeCode'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      summary?: string;
      issues?: string[];
      fixedHtmlCode?: string;
      fixedNativeCode?: string;
    };

    res.json({
      summary: String(parsed.summary || 'Audit complete.'),
      issues: Array.isArray(parsed.issues) ? parsed.issues.map(String) : [],
      fixedHtmlCode: String(parsed.fixedHtmlCode || htmlCode).slice(0, 120000),
      fixedNativeCode: String(parsed.fixedNativeCode || nativeCode).slice(0, 120000),
    });
  } catch (error) {
    console.error('App Builder debug error:', error);
    const errMsg = error instanceof Error ? error.message : 'Debugging failed.';
    res.status(500).json({ error: errMsg });
  }
});

app.post('/api/apna/app-builder/apk-build', async (req, res) => {
  try {
    const {
      name = 'Apna Built App',
      packageName = 'com.apnaai.myapp',
      htmlCode,
      nativeCode = '',
      target = 'android',
    } = req.body as {
      name?: string;
      packageName?: string;
      htmlCode: string;
      nativeCode?: string;
      target?: string;
    };

    if (!htmlCode?.trim()) {
      res.status(400).json({ error: 'Cannot build APK without project code.' });
      return;
    }

    const cleanPkg = sanitizePackageName(packageName);
    const cleanName = String(name || 'Apna App').replace(/["<>\\]/g, '').trim() || 'Apna App';
    const pkgPath = cleanPkg.replace(/\./g, '/');
    const buildId = `apna-${Date.now().toString(36)}`;

    // If an external Gradle/Android build microservice is configured on the server, use it securely
    const remoteBuildUrl = process.env.ANDROID_BUILD_SERVICE_URL?.trim();
    if (remoteBuildUrl) {
      const endpoint = `${remoteBuildUrl.replace(/\/$/, '')}/build-apk`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (process.env.ANDROID_BUILD_SERVICE_TOKEN) {
        headers.Authorization = `Bearer ${process.env.ANDROID_BUILD_SERVICE_TOKEN}`;
      }

      const remoteRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          buildId,
          appName: cleanName,
          packageName: cleanPkg,
          htmlCode,
          nativeCode,
          target,
        }),
      });

      if (!remoteRes.ok) {
        const errText = await remoteRes.text().catch(() => '');
        throw new Error(errText || `Remote Android build service returned ${remoteRes.status}`);
      }

      const contentType = remoteRes.headers.get('content-type') || '';
      if (contentType.includes('application/vnd.android.package-archive') || contentType.includes('application/octet-stream')) {
        const arrBuf = await remoteRes.arrayBuffer();
        const apkBase64 = Buffer.from(arrBuf).toString('base64');
        res.json({
          mode: 'apk_binary',
          buildId,
          appName: cleanName,
          packageName: cleanPkg,
          fileName: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.apk`,
          apkBase64,
          logs: [
            `[${buildId}] Connected to Android build service`,
            `[${buildId}] Compiled ${cleanPkg} release/debug APK`,
            `[${buildId}] Signed & packaged APK binary successfully`,
          ],
        });
        return;
      }

      const remoteJson = (await remoteRes.json()) as {
        apkBase64?: string;
        downloadUrl?: string;
        fileName?: string;
        logs?: string[];
      };
      res.json({
        mode: remoteJson.apkBase64 ? 'apk_binary' : 'remote_url',
        buildId,
        appName: cleanName,
        packageName: cleanPkg,
        fileName: remoteJson.fileName || `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.apk`,
        apkBase64: remoteJson.apkBase64,
        downloadUrl: remoteJson.downloadUrl,
        logs: remoteJson.logs || [`[${buildId}] APK built via configured Android build service.`],
      });
      return;
    }

    // Generate a genuine, compilation-ready Android Gradle + WebView + GitHub Actions CI APK project
    const files = [
      {
        path: 'android/settings.gradle.kts',
        content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${cleanName}"
include(":app")
`,
      },
      {
        path: 'android/build.gradle.kts',
        content: `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.20" apply false
}
`,
      },
      {
        path: 'android/gradle.properties',
        content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
      },
      {
        path: 'android/app/build.gradle.kts',
        content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${cleanPkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${cleanPkg}"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
`,
      },
      {
        path: 'android/app/proguard-rules.pro',
        content: `-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
`,
      },
      {
        path: 'android/app/src/main/AndroidManifest.xml',
        content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AppCompat.DayNight.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|keyboardHidden|screenSize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
      },
      {
        path: 'android/app/src/main/res/values/strings.xml',
        content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${cleanName.replace(/&/g, '&amp;')}</string>
</resources>
`,
      },
      {
        path: `android/app/src/main/java/${pkgPath}/MainActivity.kt`,
        content: `package ${cleanPkg}

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        setContentView(webView)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.loadUrl("file:///android_asset/www/index.html")

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })
    }
}
`,
      },
      {
        path: 'android/app/src/main/assets/www/index.html',
        content: htmlCode,
      },
      ...(nativeCode.trim()
        ? [
            {
              path: `native-source/${getNativeSpecForTarget(target).filename}`,
              content: nativeCode,
            },
          ]
        : []),
      {
        path: 'capacitor.config.json',
        content: JSON.stringify(
          {
            appId: cleanPkg,
            appName: cleanName,
            webDir: 'android/app/src/main/assets/www',
          },
          null,
          2
        ),
      },
      {
        path: '.github/workflows/build-apk.yml',
        content: `name: Build Android APK

on:
  workflow_dispatch:
  push:
    branches: [ main ]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'
      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
      - name: Build Debug APK
        working-directory: ./android
        run: gradle assembleDebug
      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-debug-apk
          path: android/app/build/outputs/apk/debug/*.apk
`,
      },
      {
        path: 'BUILD_APK_INSTRUCTIONS.md',
        content: `# ${cleanName} (${cleanPkg}) - Android APK Build Bundle

This archive was generated by **Apna AI App Builder** and contains a complete Android Gradle project plus an automated GitHub Actions CI APK workflow.

## Option 1: Build APK Locally with Android Studio / Gradle
1. Open the \`android/\` folder in **Android Studio** (or install JDK 17 + Android SDK Platform 35).
2. Run \`gradle assembleDebug\` inside \`android/\` (or click **Build > Build Bundle(s) / APK(s) > Build APK(s)** in Android Studio).
3. Your installable APK will be output to \`android/app/build/outputs/apk/debug/app-debug.apk\`.

## Option 2: Automated Cloud APK Build via GitHub Actions
1. Push this extracted folder to a GitHub repository.
2. Open the **Actions** tab and run **Build Android APK** — GitHub builds and attaches the installable \`.apk\` artifact automatically.

## Option 3: Direct 1-Click Cloud APK Export in Apna AI
Set \`ANDROID_BUILD_SERVICE_URL\` (and optional \`ANDROID_BUILD_SERVICE_TOKEN\`) on your Apna AI Node server environment to connect a dedicated Android Gradle build worker for direct \`.apk\` binary downloads.
`,
      },
    ];

    res.json({
      mode: 'gradle_bundle',
      buildId,
      appName: cleanName,
      packageName: cleanPkg,
      fileName: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-android-apk-project.zip`,
      message:
        'Packaged complete Android Studio Gradle project + GitHub Actions CI APK builder. Connect ANDROID_BUILD_SERVICE_URL on the server for direct binary .apk downloads.',
      logs: [
        `[${buildId}] Validated applicationId: ${cleanPkg}`,
        `[${buildId}] Generated AndroidManifest.xml, build.gradle.kts (compileSdk 35), & MainActivity.kt`,
        `[${buildId}] Bundled interactive app assets into android/app/src/main/assets/www/index.html`,
        `[${buildId}] Added .github/workflows/build-apk.yml automated APK builder`,
        `[${buildId}] Ready to export Android APK Build Bundle (.zip)`,
      ],
      files,
    });
  } catch (error) {
    console.error('APK build service error:', error);
    const errMsg = error instanceof Error ? error.message : 'APK build packaging failed.';
    res.status(500).json({ error: errMsg });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    );

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('HTTP server failed to bind:', err);
    process.exit(1);
  });
}

startServer();
