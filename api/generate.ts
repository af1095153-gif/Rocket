import type { SelectedElementInfo } from '../src/types/builder.js';
import { buildNimMessages, ENHANCE_PROMPT_SYSTEM } from '../src/utils/nimPrompt.js';

export const config = { runtime: 'edge' };

const DEFAULT_CHAT_COMPLETIONS_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_MODEL = 'moonshotai/kimi-k3.1-pro';
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  imageDataUrl?: string;
  selectedElement?: SelectedElementInfo;
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function getProviderUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return DEFAULT_CHAT_COMPLETIONS_URL;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const localHost = host === 'localhost' || host.endsWith('.localhost') || host === '::1' || host === '[::1]' ||
      /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === '0.0.0.0';
    if (url.protocol !== 'https:' || url.username || url.password || localHost) return null;
    if (!url.pathname.replace(/\/$/, '').endsWith('/chat/completions')) {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/chat/completions`;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizeMessages(rawMessages: unknown[]): IncomingMessage[] {
  const result: IncomingMessage[] = [];
  for (const raw of rawMessages) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    if ((obj.role !== 'user' && obj.role !== 'assistant') || typeof obj.content !== 'string' || !obj.content.trim()) continue;

    const imageDataUrl = typeof obj.imageDataUrl === 'string' && obj.imageDataUrl.length <= 6_000_000 && SAFE_DATA_IMAGE_RE.test(obj.imageDataUrl)
      ? obj.imageDataUrl
      : undefined;
    let selectedElement: SelectedElementInfo | undefined;
    if (obj.selectedElement && typeof obj.selectedElement === 'object') {
      const el = obj.selectedElement as Record<string, unknown>;
      if (typeof el.selector === 'string' && typeof el.tagName === 'string' && typeof el.snippet === 'string') {
        selectedElement = { selector: el.selector.slice(0, 300), tagName: el.tagName.slice(0, 60), snippet: el.snippet.slice(0, 6000) };
      }
    }
    result.push({ role: obj.role, content: obj.content.slice(0, 40_000), imageDataUrl, selectedElement });
  }
  return result;
}

function sanitizeFiles(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const files = Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[0].length > 0 && entry[0].length <= 120)
    .map(([name, content]) => [name, content.slice(0, 120_000)]));
  return Object.keys(files).length ? files : undefined;
}

async function streamWebsiteContent(upstream: Response): Promise<Response> {
  if (!upstream.body) return json({ error: 'The model provider returned an empty stream.' }, 502);
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).join('\n');
            if (!data) continue;
            if (data === '[DONE]') {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
              await reader.cancel();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const delta = parsed?.choices?.[0]?.delta;
              if (typeof delta?.content === 'string' && delta.content) {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: delta.content } }] })}\n\n`));
              } else if (parsed?.error) {
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: parsed.error })}\n\n`));
              }
            } catch {
              // Ignore provider keepalive or non-JSON SSE frames.
            }
          }
          if (done) {
            if (buffer.trim()) {
              const finalData = buffer.split(/\r?\n/).find((line) => line.startsWith('data:'))?.slice(5).trim();
              if (finalData === '[DONE]') controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            }
            controller.close();
            return;
          }
          if (frames.length > 0) return;
        }
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() { return reader.cancel(); },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' } });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const customHeaderKey = request.headers.get('x-custom-api-key')?.trim();
  const customBodyKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const suppliedKey = customHeaderKey || customBodyKey;

  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : DEFAULT_MODEL;
  if (model.length > 160 || !/^[a-zA-Z0-9._:/-]+$/.test(model)) {
    return json({ error: 'Invalid model ID. Include its provider prefix, such as moonshotai/kimi-k3.1-pro.' }, 400);
  }
  const providerUrl = getProviderUrl(body.baseUrl);
  if (!providerUrl) return json({ error: 'Invalid provider Base URL. Use a public HTTPS OpenAI-compatible endpoint.' }, 400);

  const providerHost = new URL(providerUrl).hostname;
  const serverKey = providerHost === 'integrate.api.nvidia.com' ? process.env.NVIDIA_NIM_API_KEY?.trim() : '';
  const apiKey = suppliedKey || serverKey;
  if (!apiKey) {
    return json({ error: suppliedKey ? 'API key is missing for the selected provider.' : 'Add this provider’s API key to the model, or use NVIDIA NIM with a server key.' }, 401);
  }

  const mode = body.mode === 'enhance' ? 'enhance' : 'generate';
  if (mode === 'enhance') {
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) return json({ error: 'Enter a short prompt idea before enhancing.' }, 400);
    try {
      const upstream = await fetch(providerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: ENHANCE_PROMPT_SYSTEM }, { role: 'user', content: prompt.slice(0, 4000) }], temperature: 0.6, max_tokens: 800, stream: false }),
      });
      if (!upstream.ok) {
        const errorText = await upstream.text().catch(() => '');
        let message = `Model provider request failed (${upstream.status}).`;
        try {
          const parsed = JSON.parse(errorText);
          message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
        } catch { if (errorText.trim()) message = errorText.slice(0, 300); }
        return json({ error: message }, upstream.status);
      }
      const data = await upstream.json();
      return json({ enhancedPrompt: data?.choices?.[0]?.message?.content?.trim() || prompt });
    } catch {
      return json({ error: 'Could not connect to the selected model provider.' }, 502);
    }
  }

  const messages = sanitizeMessages(Array.isArray(body.messages) ? body.messages : []);
  if (!messages.length) return json({ error: 'At least one user message is required.' }, 400);
  const nimMessages = buildNimMessages(messages, sanitizeFiles(body.currentFiles));

  try {
    const upstream = await fetch(providerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, Accept: 'text/event-stream' },
      body: JSON.stringify({ model, messages: nimMessages, max_tokens: 16_384, temperature: 1.0, top_p: 0.95, stream: true }),
    });
    if (!upstream.ok) {
      const errorText = await upstream.text().catch(() => '');
      let message = `Model provider request failed (${upstream.status}).`;
      try {
        const parsed = JSON.parse(errorText);
        message = parsed?.detail || parsed?.error?.message || parsed?.message || message;
      } catch { if (errorText.trim()) message = errorText.slice(0, 300); }
      return json({ error: message }, upstream.status);
    }
    return streamWebsiteContent(upstream);
  } catch {
    return json({ error: 'Could not connect to the selected model provider.' }, 502);
  }
}
