import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SelectedElementInfo } from './src/types/builder.ts';
import { buildNimMessages, ENHANCE_PROMPT_SYSTEM } from './src/utils/nimPrompt.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NVIDIA_CHAT_COMPLETIONS_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_MODEL = 'moonshotai/kimi-k3.1-pro';
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

const app = express();
app.use(express.json({ limit: '10mb' }));

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  imageDataUrl?: string;
  selectedElement?: SelectedElementInfo;
}

function sanitizeMessages(rawMessages: unknown[]): IncomingMessage[] {
  const result: IncomingMessage[] = [];
  for (const raw of rawMessages) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    if (obj.role !== 'user' && obj.role !== 'assistant') continue;
    if (typeof obj.content !== 'string' || !obj.content.trim()) continue;

    let safeImage: string | undefined;
    if (
      typeof obj.imageDataUrl === 'string' &&
      obj.imageDataUrl.length <= 6_000_000 &&
      SAFE_DATA_IMAGE_RE.test(obj.imageDataUrl)
    ) {
      safeImage = obj.imageDataUrl;
    }

    let safeElement: SelectedElementInfo | undefined;
    if (obj.selectedElement && typeof obj.selectedElement === 'object') {
      const el = obj.selectedElement as Record<string, unknown>;
      if (
        typeof el.selector === 'string' &&
        typeof el.tagName === 'string' &&
        typeof el.snippet === 'string'
      ) {
        safeElement = {
          selector: el.selector.slice(0, 300),
          tagName: el.tagName.slice(0, 60),
          snippet: el.snippet.slice(0, 6000),
        };
      }
    }

    result.push({
      role: obj.role,
      content: obj.content.slice(0, 40000),
      imageDataUrl: safeImage,
      selectedElement: safeElement,
    });
  }
  return result;
}

function sanitizeFiles(rawFiles: unknown): Record<string, string> | undefined {
  if (!rawFiles || typeof rawFiles !== 'object' || Array.isArray(rawFiles)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawFiles as Record<string, unknown>)) {
    if (typeof v === 'string' && k.length > 0 && k.length <= 120) {
      out[k] = v.slice(0, 120_000);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

app.get('/api/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ hasServerKey: Boolean(process.env.NVIDIA_NIM_API_KEY?.trim()) });
});

app.post('/api/generate', async (req, res) => {
  const headerKey = req.header('x-custom-api-key')?.trim() || req.header('x-nvidia-api-key')?.trim();
  const envKey = process.env.NVIDIA_NIM_API_KEY?.trim();
  const body = req.body ?? {};
  const mode = body.mode === 'enhance' ? 'enhance' : 'generate';
  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : DEFAULT_MODEL;

  if (model.length > 160 || !/^[a-zA-Z0-9._:/-]+$/.test(model)) {
    res.status(400).json({ error: 'Model ID not found. Check the exact ID and provider prefix, such as moonshotai/kimi-k3.1-pro.' });
    return;
  }

  let chatCompletionsUrl = NVIDIA_CHAT_COMPLETIONS_URL;
  if (typeof body.baseUrl === 'string' && body.baseUrl.trim()) {
    try {
      const baseUrl = new URL(body.baseUrl.trim());
      if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password || /^(localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(baseUrl.hostname) || /^172\.(1[6-9]|2[0-9]|3[01])\./.test(baseUrl.hostname)) throw new Error('invalid');
      const cleanPath = baseUrl.pathname.split('/').filter(Boolean).join('/');
      baseUrl.pathname = `/${cleanPath}`;
      if (!baseUrl.pathname.endsWith('/chat/completions')) baseUrl.pathname = `${baseUrl.pathname === '/' ? '' : baseUrl.pathname}/chat/completions`;
      chatCompletionsUrl = baseUrl.toString();
    } catch {
      res.status(400).json({ error: 'Provider Base URL must be a public HTTPS OpenAI-compatible endpoint.' });
      return;
    }
  }

  const bodyKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const providerHost = new URL(chatCompletionsUrl).hostname;
  const apiKey = headerKey || bodyKey || (providerHost === 'integrate.api.nvidia.com' ? envKey : '');
  if (!apiKey) {
    res.status(401).json({ error: 'Add this provider’s API key to the model, or use NVIDIA NIM with a server key.' });
    return;
  }

  if (mode === 'enhance') {
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!rawPrompt) {
      res.status(400).json({ error: 'Enter a short prompt idea before enhancing.' });
      return;
    }

    try {
      const upstream = await fetch(chatCompletionsUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: ENHANCE_PROMPT_SYSTEM },
            { role: 'user', content: rawPrompt.slice(0, 4000) },
          ],
          temperature: 0.6,
          max_tokens: 800,
          stream: false,
        }),
      });

      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        let message = `NVIDIA NIM enhance failed (${upstream.status}).`;
        try {
          const parsed = JSON.parse(errText);
          message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
        } catch {
          if (errText.trim()) message = errText.slice(0, 300);
        }
        if (upstream.status === 401 || upstream.status === 403) {
          message = 'Invalid NVIDIA NIM API key. Please check your key in Settings.';
        }
        res.status(upstream.status).json({ error: message });
        return;
      }

      const data = await upstream.json();
      const enhancedPrompt = data?.choices?.[0]?.message?.content?.trim() || rawPrompt;
      res.json({ enhancedPrompt });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to enhance prompt.';
      res.status(502).json({ error: message });
    }
    return;
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const sanitizedMessages = sanitizeMessages(rawMessages);
  const currentFiles = sanitizeFiles(body.currentFiles);

  if (sanitizedMessages.length === 0) {
    res.status(400).json({ error: 'At least one user message is required.' });
    return;
  }

  const nimMessages = buildNimMessages(sanitizedMessages, currentFiles);

  const abortController = new AbortController();
  req.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const upstream = await fetch(chatCompletionsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model,
        messages: nimMessages,
          temperature: 1.0,
          top_p: 0.95,
          max_tokens: 16384,
        stream: true,
      }),
      signal: abortController.signal,
    });

    if (!upstream.ok) {
      const errorText = await upstream.text().catch(() => '');
      let message = `NVIDIA NIM request failed (${upstream.status}).`;
      try {
        const parsed = JSON.parse(errorText);
        message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
      } catch {
        if (errorText.trim()) {
          message = errorText.slice(0, 300);
        }
      }

      if (upstream.status === 401 || upstream.status === 403) {
        message = 'Invalid NVIDIA NIM API key. Please check your key in Settings.';
      } else if (upstream.status === 429) {
        message = 'NVIDIA NIM rate limit reached. Wait a moment and try again.';
      } else if (upstream.status === 404) {
        message = `Model "${model}" was not found on NVIDIA NIM. Verify the model ID.`;
      }

      res.status(upstream.status).json({ error: message });
      return;
    }

    if (!upstream.body) {
      res.status(502).json({ error: 'Empty response stream from NVIDIA NIM.' });
      return;
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      res.write(chunk);
    }

    res.end();
  } catch (err) {
    if (abortController.signal.aborted) {
      if (!res.writableEnded) {
        res.end();
      }
      return;
    }
    const message = err instanceof Error ? err.message : 'Failed to connect to NVIDIA NIM.';
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    } else {
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer();
