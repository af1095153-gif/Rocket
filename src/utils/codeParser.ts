import type { DesignThemeConfig, ProjectFiles } from '../types/builder';

export interface ParsedAiResponse {
  explanation: string;
  files: ProjectFiles;
  updatedFiles: string[];
  activeStreamingFile: string | null;
}

const VALID_FILENAME_RE = /^[a-zA-Z0-9._/-]+\.(html|css|js|json|svg|txt|md)$/i;

function detectFilename(info: string, precedingLine: string): string | null {
  const trimmedInfo = info.trim();
  const colonIdx = trimmedInfo.indexOf(':');
  if (colonIdx !== -1) {
    const candidate = trimmedInfo.slice(colonIdx + 1).trim();
    if (VALID_FILENAME_RE.test(candidate)) {
      return candidate.replace(/^\.\//, '');
    }
  }

  const firstToken = trimmedInfo.split(/\s+/)[0] || '';
  if (VALID_FILENAME_RE.test(firstToken)) {
    return firstToken.replace(/^\.\//, '');
  }

  const prevClean = precedingLine.replace(/[*#`]/g, '').trim();
  const prevMatch = prevClean.match(/([a-zA-Z0-9._/-]+\.(?:html|css|js))/i);
  if (prevMatch && VALID_FILENAME_RE.test(prevMatch[1])) {
    return prevMatch[1].replace(/^\.\//, '');
  }

  const lower = trimmedInfo.toLowerCase();
  if (lower === 'html') return 'index.html';
  if (lower === 'css') return 'styles.css';
  if (lower === 'js' || lower === 'javascript') return 'script.js';

  return null;
}

export function parseGeneratedResponse(
  markdown: string,
  fallbackFiles: ProjectFiles = { 'index.html': '', 'styles.css': '', 'script.js': '' }
): ParsedAiResponse {
  const files: ProjectFiles = { ...fallbackFiles };
  const updatedSet = new Set<string>();
  let activeStreamingFile: string | null = null;

  const lines = markdown.split('\n');
  const explanationLines: string[] = [];

  let inFence = false;
  let currentTarget: string | null = null;
  let currentBlockLines: string[] = [];
  let lastNonEmptyLine = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!inFence && trimmed.startsWith('```')) {
      const info = trimmed.slice(3);
      currentTarget = detectFilename(info, lastNonEmptyLine);
      inFence = true;
      currentBlockLines = [];
      if (currentTarget) {
        activeStreamingFile = currentTarget;
      }
      continue;
    }

    if (inFence && trimmed === '```') {
      if (currentTarget) {
        files[currentTarget] = currentBlockLines.join('\n').trimEnd();
        updatedSet.add(currentTarget);
      }
      inFence = false;
      currentTarget = null;
      currentBlockLines = [];
      continue;
    }

    if (inFence) {
      currentBlockLines.push(line);
    } else {
      explanationLines.push(line);
      if (trimmed.length > 0) {
        lastNonEmptyLine = trimmed;
      }
    }
  }

  if (inFence && currentTarget && currentBlockLines.length > 0) {
    files[currentTarget] = currentBlockLines.join('\n');
    updatedSet.add(currentTarget);
  }

  const explanation = explanationLines
    .filter((line) => {
      const t = line.replace(/[*#`]/g, '').trim().toLowerCase();
      return !VALID_FILENAME_RE.test(t);
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    explanation,
    files,
    updatedFiles: Array.from(updatedSet),
    activeStreamingFile: inFence ? activeStreamingFile : null,
  };
}

export function buildThemeStyleCss(theme?: DesignThemeConfig): string {
  if (!theme) return '';
  const safeFont = theme.fontFamily.replace(/[^a-zA-Z0-9\s-]/g, '') || 'Inter';
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(theme.accentColor)
    ? theme.accentColor
    : '#10b981';
  const safeRadius = /^[0-9]+(px|rem)$/.test(theme.borderRadius)
    ? theme.borderRadius
    : '10px';

  return `:root {
  --accent-color: ${safeAccent};
  --site-radius: ${safeRadius};
  --site-font: '${safeFont}', -apple-system, BlinkMacSystemFont, sans-serif;
}
body {
  font-family: var(--site-font);
}
.accent-bg { background-color: var(--accent-color) !important; }
.accent-text { color: var(--accent-color) !important; }
.surface-card, button, input, select, textarea { border-radius: var(--site-radius); }`;
}

function buildPreviewBridgeScript(initialSelectMode: boolean): string {
  return `(function () {
  var selectMode = ${initialSelectMode ? 'true' : 'false'};
  var hoveredEl = null;
  var overlay = null;
  var labelBadge = null;

  function send(payload) {
    try {
      window.parent.postMessage(payload, '*');
    } catch (_) {}
  }

  function formatArg(arg) {
    if (arg instanceof Error) return arg.message || String(arg);
    if (typeof arg === 'object' && arg !== null) {
      try { return JSON.stringify(arg); } catch (_) { return String(arg); }
    }
    return String(arg);
  }

  var origError = console.error;
  console.error = function () {
    var msg = Array.prototype.slice.call(arguments).map(formatArg).join(' ');
    send({ type: 'nimforge:console', level: 'error', message: msg });
    return origError.apply(console, arguments);
  };

  var origWarn = console.warn;
  console.warn = function () {
    var msg = Array.prototype.slice.call(arguments).map(formatArg).join(' ');
    if (msg.indexOf('cdn.tailwindcss.com') === -1) {
      send({ type: 'nimforge:console', level: 'warn', message: msg });
    }
    return origWarn.apply(console, arguments);
  };

  window.addEventListener('error', function (e) {
    send({
      type: 'nimforge:console',
      level: 'error',
      message: e.message || 'Uncaught runtime error',
      line: e.lineno || undefined
    });
  });

  window.addEventListener('unhandledrejection', function (e) {
    var reason = e.reason ? formatArg(e.reason) : 'Unhandled promise rejection';
    send({ type: 'nimforge:console', level: 'error', message: reason });
  });

  function ensureOverlay() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.id = '__nimforge_select_overlay';
    overlay.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #10b981;background:rgba(16,185,129,0.12);border-radius:4px;display:none;transition:all 60ms ease-out;';
    labelBadge = document.createElement('div');
    labelBadge.style.cssText = 'position:absolute;top:-22px;left:-2px;background:#10b981;color:#09090b;font-family:monospace;font-size:11px;font-weight:600;padding:1px 6px;border-radius:3px;white-space:nowrap;';
    overlay.appendChild(labelBadge);
    document.body.appendChild(overlay);
  }

  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
  }

  function describeEl(el) {
    if (!el || !el.tagName) return '';
    var tag = el.tagName.toLowerCase();
    var id = el.id ? '#' + el.id : '';
    var cls = '';
    if (el.className && typeof el.className === 'string') {
      var parts = el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2);
      if (parts.length) cls = '.' + parts.join('.');
    }
    return tag + id + cls;
  }

  document.addEventListener('mousemove', function (e) {
    if (!selectMode) return;
    var target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || target === document.body || target === document.documentElement || target.id === '__nimforge_select_overlay') {
      hideOverlay();
      return;
    }
    hoveredEl = target;
    ensureOverlay();
    var rect = target.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.top = rect.top + 'px';
    overlay.style.left = rect.left + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
    labelBadge.textContent = describeEl(target);
  }, true);

  document.addEventListener('mouseleave', function () {
    hideOverlay();
  }, true);

  document.addEventListener('click', function (e) {
    if (selectMode) {
      e.preventDefault();
      e.stopPropagation();
      var target = hoveredEl || e.target;
      if (target && target !== document.body && target !== document.documentElement) {
        var snippet = (target.outerHTML || '').slice(0, 1800);
        send({
          type: 'nimforge:element-selected',
          selector: describeEl(target),
          tagName: target.tagName.toLowerCase(),
          snippet: snippet
        });
      }
      return;
    }

    var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:') || href.startsWith('tel:')) {
      return;
    }
    var cleanPage = href.split('#')[0].split('?')[0].replace(/^\\.\\//, '');
    if (cleanPage.endsWith('.html')) {
      e.preventDefault();
      send({ type: 'nimforge:navigate', page: cleanPage });
    }
  }, true);

  window.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'nimforge:toggle-select') {
      selectMode = Boolean(data.enabled);
      document.body.style.cursor = selectMode ? 'crosshair' : '';
      if (!selectMode) hideOverlay();
    } else if (data.type === 'nimforge:apply-theme' && typeof data.css === 'string') {
      var tag = document.getElementById('__nimforge_theme_style');
      if (!tag) {
        tag = document.createElement('style');
        tag.id = '__nimforge_theme_style';
        document.head.appendChild(tag);
      }
      tag.textContent = data.css;
      if (typeof data.fontUrl === 'string' && data.fontUrl) {
        var fontLink = document.getElementById('__nimforge_theme_font');
        if (!fontLink) {
          fontLink = document.createElement('link');
          fontLink.id = '__nimforge_theme_font';
          fontLink.rel = 'stylesheet';
          document.head.appendChild(fontLink);
        }
        fontLink.href = data.fontUrl;
      }
    }
  });
})();`;
}

export function getGoogleFontUrl(fontFamily: string): string {
  const familyParam = encodeURIComponent(fontFamily.trim() || 'Inter').replace(/%20/g, '+');
  return `https://fonts.googleapis.com/css2?family=${familyParam}:wght@400;500;600;700&display=swap`;
}

export interface BuildSrcDocOptions {
  activePage?: string;
  theme?: DesignThemeConfig;
  includeBridge?: boolean;
  initialSelectMode?: boolean;
}

export function buildSrcDoc(
  files: ProjectFiles,
  options: BuildSrcDocOptions = {}
): string {
  const activePage = options.activePage && files[options.activePage] ? options.activePage : 'index.html';
  const rawHtml = files[activePage] ?? files['index.html'] ?? '';

  const htmlInput = rawHtml.trim()
    ? rawHtml
    : '<!DOCTYPE html><html><head><meta charset="UTF-8" /></head><body class="bg-zinc-950 text-zinc-200 p-8"><h1>No HTML content yet</h1></body></html>';

  // Strip relative local stylesheet/script links so sandboxed iframe doesn't 404
  const cssFileNames = Object.keys(files).filter((f) => f.endsWith('.css'));
  const jsFileNames = Object.keys(files).filter((f) => f.endsWith('.js'));

  let doc = htmlInput
    .replace(/<link[^>]*href=["'](?:\.\/)?[^"']+\.css["'][^>]*>/gi, '')
    .replace(/<script[^>]*src=["'](?:\.\/)?[^"']+\.js["'][^>]*>\s*<\/script>/gi, '');

  const combinedCss = cssFileNames
    .map((name) => files[name] || '')
    .filter((c) => c.trim().length > 0)
    .join('\n\n')
    .replace(/<\/style>/gi, '<\\/style>');

  const themeCss = options.theme ? buildThemeStyleCss(options.theme) : '';
  const fontTag = options.theme
    ? `<link id="__nimforge_theme_font" rel="stylesheet" href="${getGoogleFontUrl(options.theme.fontFamily)}" />`
    : '';

  const headInjections = [
    fontTag,
    combinedCss ? `<style>\n${combinedCss}\n</style>` : '',
    themeCss ? `<style id="__nimforge_theme_style">\n${themeCss}\n</style>` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (headInjections) {
    if (/<\/head>/i.test(doc)) {
      doc = doc.replace(/<\/head>/i, `${headInjections}\n</head>`);
    } else {
      doc = `${headInjections}\n${doc}`;
    }
  }

  const combinedJs = jsFileNames
    .map((name) => files[name] || '')
    .filter((c) => c.trim().length > 0)
    .join('\n\n')
    .replace(/<\/script>/gi, '<\\/script>');

  const bridgeScript =
    options.includeBridge !== false
      ? `<script>\n${buildPreviewBridgeScript(Boolean(options.initialSelectMode))}\n</script>`
      : '';

  const bodyInjections = [
    bridgeScript,
    combinedJs ? `<script>\n${combinedJs}\n</script>` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (bodyInjections) {
    if (/<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, `${bodyInjections}\n</body>`);
    } else {
      doc = `${doc}\n${bodyInjections}`;
    }
  }

  return doc;
}

export interface ParsedSseChunk {
  tokens: string;
  done: boolean;
  remaining: string;
  error?: string;
}

export function parseSseBuffer(buffer: string): ParsedSseChunk {
  const lines = buffer.split('\n');
  const remaining = lines.pop() ?? '';

  let tokens = '';
  let done = false;
  let error: string | undefined;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(':')) continue;
    if (!line.startsWith('data:')) continue;

    const dataStr = line.slice(5).trim();
    if (dataStr === '[DONE]') {
      done = true;
      continue;
    }

    try {
      const parsed = JSON.parse(dataStr);
      if (parsed?.error) {
        error =
          typeof parsed.error === 'string'
            ? parsed.error
            : parsed.error?.message || 'Upstream stream error';
      }
      const delta = parsed?.choices?.[0]?.delta;
      if (typeof delta?.content === 'string') {
        tokens += delta.content;
      }
    } catch {
      // ignore non-JSON SSE frames
    }
  }

  return { tokens, done, remaining, error };
}
