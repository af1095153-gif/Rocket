import type { IncomingMessage, ServerResponse } from 'node:http';
import type { SelectedElementInfo } from '../src/types/builder.js';
import { buildNimMessages, ENHANCE_PROMPT_SYSTEM } from '../src/utils/nimPrompt.js';

const DEFAULT_CHAT_COMPLETIONS_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_MODEL = 'moonshotai/kimi-k3.1-pro';
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const customHeader = req.headers['x-custom-api-key'];
  const legacyHeader = req.headers['x-nvidia-api-key'];
  const headerKey = (Array.isArray(customHeader) ? customHeader[0] : customHeader)?.trim();
  const legacyKey = (Array.isArray(legacyHeader) ? legacyHeader[0] : legacyHeader)?.trim();
  const envKey = process.env.NVIDIA_NIM_API_KEY?.trim();
  const apiKey = headerKey || legacyKey || envKey;

  if (!apiKey) {
    sendJson(res, 401, {
      error: 'Missing NVIDIA NIM API key. Add your free key in Settings or set NVIDIA_NIM_API_KEY.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const mode = body.mode === 'enhance' ? 'enhance' : 'generate';
  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : DEFAULT_MODEL;

  if (model.length > 160 || !/^[a-zA-Z0-9._:/-]+$/.test(model)) {
    sendJson(res, 400, { error: 'Invalid model ID. Include the provider prefix, for example moonshotai/kimi-k3.1-pro.' });
    return;
  }

  let chatCompletionsUrl = DEFAULT_CHAT_COMPLETIONS_URL;
  if (typeof body.baseUrl === 'string' && body.baseUrl.trim()) {
    try {
      const baseUrl = new URL(body.baseUrl.trim());
      if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password || /^(localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(baseUrl.hostname) || /^172\.(1[6-9]|2[0-9]|3[01])\./.test(baseUrl.hostname)) {
        throw new Error('Use a public HTTPS provider URL.');
      }
      chatCompletionsUrl = baseUrl.pathname.replace(/\/$/, '').endsWith('/chat/completions')
        ? baseUrl.toString()
        : `${baseUrl.toString().replace(/\/$/, '')}/chat/completions`;
    } catch {
      sendJson(res, 400, { error: 'Invalid provider base URL. Use a public HTTPS OpenAI-compatible endpoint.' });
      return;
    }
  }

  if (mode === 'enhance') {
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!rawPrompt) {
      sendJson(res, 400, { error: 'Enter a short prompt idea before enhancing.' });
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
        sendJson(res, upstream.status, { error: `NVIDIA NIM enhance failed (${upstream.status}).` });
        return;
      }
      const data = await upstream.json();
      const enhancedPrompt = data?.choices?.[0]?.message?.content?.trim() || rawPrompt;
      sendJson(res, 200, { enhancedPrompt });
    } catch (err) {
      sendJson(res, 502, { error: err instanceof Error ? err.message : 'Failed to enhance prompt.' });
    }
    return;
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const sanitizedMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    imageDataUrl?: string;
    selectedElement?: SelectedElementInfo;
  }> = [];

  for (const raw of rawMessages) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    if (obj.role !== 'user' && obj.role !== 'assistant') continue;
    if (typeof obj.content !== 'string' || !obj.content.trim()) continue;

    const safeImage =
      typeof obj.imageDataUrl === 'string' &&
      obj.imageDataUrl.length <= 6_000_000 &&
      SAFE_DATA_IMAGE_RE.test(obj.imageDataUrl)
        ? obj.imageDataUrl
        : undefined;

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

    sanitizedMessages.push({
      role: obj.role,
      content: obj.content.slice(0, 40000),
      imageDataUrl: safeImage,
      selectedElement: safeElement,
    });
  }

  if (sanitizedMessages.length === 0) {
    sendJson(res, 400, { error: 'At least one user message is required.' });
    return;
  }

  const currentFiles: Record<string, string> | undefined =
    body.currentFiles && typeof body.currentFiles === 'object' && !Array.isArray(body.currentFiles)
      ? Object.fromEntries(
          Object.entries(body.currentFiles as Record<string, unknown>)
            .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
            .map(([k, v]) => [k, v.slice(0, 120_000)])
        )
      : undefined;

  const nimMessages = buildNimMessages(sanitizedMessages, currentFiles);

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
    });

    if (!upstream.ok || !upstream.body) {
      const errorText = await upstream.text().catch(() => '');
      let message = `NVIDIA NIM request failed (${upstream.status}).`;
      try {
        const parsed = JSON.parse(errorText);
        message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
      } catch {
        if (errorText.trim()) message = errorText.slice(0, 300);
      }
      sendJson(res, upstream.status || 502, { error: message });
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to connect to NVIDIA NIM.';
    if (!res.headersSent) {
      sendJson(res, 502, { error: message });
    } else {
      res.end();
    }
  }
}
