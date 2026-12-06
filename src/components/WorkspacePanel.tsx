import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code,
  Copy,
  Crosshair,
  ExternalLink,
  Eye,
  FileCode2,
  FilePlus2,
  Monitor,
  Palette,
  RefreshCw,
  Smartphone,
  Tablet,
  TerminalSquare,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  ConsoleEntry,
  DesignThemeConfig,
  ProjectFiles,
  SelectedElementInfo,
  ViewportMode,
  WorkspaceTab,
} from '../types/builder';
import {
  buildSrcDoc,
  buildThemeStyleCss,
  getGoogleFontUrl,
} from '../utils/codeParser';
import { createId } from '../utils/projectHelpers';
import { SyntaxCodeEditor } from './SyntaxCodeEditor';

interface WorkspacePanelProps {
  files: ProjectFiles;
  theme: DesignThemeConfig;
  activeTab: WorkspaceTab;
  viewport: ViewportMode;
  selectElementMode: boolean;
  onTabChange: (tab: WorkspaceTab) => void;
  onViewportChange: (viewport: ViewportMode) => void;
  onToggleSelectElement: () => void;
  onElementSelected: (info: SelectedElementInfo) => void;
  onFileChange: (filename: string, value: string) => void;
  onCreateFile: (filename: string) => void;
  onDeleteFile: (filename: string) => void;
  onThemeChange: (next: DesignThemeConfig) => void;
  onBakeTheme: () => void;
  onFixWithAi: (errorMessage: string) => void;
}

const ACCENT_SWATCHES = [
  { label: 'Emerald', value: '#10b981' },
  { label: 'Violet', value: '#8b5cf6' },
  { label: 'Sky', value: '#0ea5e9' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#f43f5e' },
  { label: 'Zinc', value: '#f4f4f5' },
];

const FONT_OPTIONS = [
  'Inter',
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Playfair Display',
  'DM Sans',
];

const RADIUS_OPTIONS = [
  { label: 'Sharp (2px)', value: '2px' },
  { label: 'Crisp (6px)', value: '6px' },
  { label: 'Rounded (10px)', value: '10px' },
  { label: 'Soft (16px)', value: '16px' },
];

export function WorkspacePanel({
  files,
  theme,
  activeTab,
  viewport,
  selectElementMode,
  onTabChange,
  onViewportChange,
  onToggleSelectElement,
  onElementSelected,
  onFileChange,
  onCreateFile,
  onDeleteFile,
  onThemeChange,
  onBakeTheme,
  onFixWithAi,
}: WorkspacePanelProps) {
  const fileNames = useMemo(() => Object.keys(files), [files]);
  const htmlPages = useMemo(
    () => fileNames.filter((name) => name.endsWith('.html')),
    [fileNames]
  );

  const [activeFile, setActiveFile] = useState<string>('index.html');
  const [activePage, setActivePage] = useState<string>('index.html');
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [copied, setCopied] = useState(false);

  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);

  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!files[activeFile]) {
      setActiveFile(fileNames[0] || 'index.html');
    }
  }, [files, activeFile, fileNames]);

  useEffect(() => {
    if (!files[activePage]) {
      setActivePage(htmlPages[0] || 'index.html');
    }
  }, [files, activePage, htmlPages]);

  const srcDoc = useMemo(
    () =>
      buildSrcDoc(files, {
        activePage,
        theme,
        includeBridge: true,
        initialSelectMode: selectElementMode,
      }),
    [files, activePage, refreshSeed]
  );

  const newTabSrcDoc = useMemo(
    () =>
      buildSrcDoc(files, {
        activePage,
        theme,
        includeBridge: false,
      }),
    [files, activePage, theme]
  );

  const previewBlobUrl = useMemo(() => {
    const blob = new Blob([newTabSrcDoc], { type: 'text/html;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [newTabSrcDoc]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(previewBlobUrl);
    };
  }, [previewBlobUrl]);

  // Sync Select Element toggle with active iframe via postMessage
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'nimforge:toggle-select', enabled: selectElementMode },
      '*'
    );
  }, [selectElementMode]);

  // Live Theme injection into active iframe via postMessage
  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: 'nimforge:apply-theme',
        css: buildThemeStyleCss(theme),
        fontUrl: getGoogleFontUrl(theme.fontFamily),
      },
      '*'
    );
  }, [theme]);

  // Listen to preview iframe bridge events (navigate, element-selected, console)
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (iframeRef.current && event.source !== iframeRef.current.contentWindow) {
        return;
      }
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'nimforge:navigate' && typeof data.page === 'string') {
        if (files[data.page]) {
          setActivePage(data.page);
        }
      } else if (
        data.type === 'nimforge:element-selected' &&
        typeof data.selector === 'string' &&
        typeof data.tagName === 'string' &&
        typeof data.snippet === 'string'
      ) {
        onElementSelected({
          selector: data.selector,
          tagName: data.tagName,
          snippet: data.snippet,
        });
      } else if (
        data.type === 'nimforge:console' &&
        typeof data.message === 'string' &&
        (data.level === 'error' || data.level === 'warn')
      ) {
        setConsoleEntries((prev) => [
          ...prev.slice(-29),
          {
            id: createId('log'),
            level: data.level,
            message: data.message,
            line: typeof data.line === 'number' ? data.line : undefined,
            timestamp: Date.now(),
          },
        ]);
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [files, onElementSelected]);

  const currentCode = files[activeFile] || '';
  const lineCount = Math.max(1, currentCode.split('\n').length);
  const errorCount = consoleEntries.filter((e) => e.level === 'error').length;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleAddFileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFileName.trim().replace(/^\/+/, '');
    if (!clean) return;
    onCreateFile(clean);
    setActiveFile(clean);
    setNewFileName('');
    setNewFileOpen(false);
  };

  const viewportWidthClass =
    viewport === 'mobile'
      ? 'w-[375px] max-w-full'
      : viewport === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full';

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#09090b]">
      {/* Workspace Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 bg-[#111113] px-3 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Workspace view mode"
          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090b] p-0.5 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            onClick={() => onTabChange('preview')}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'preview'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Preview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'code'}
            onClick={() => onTabChange('code')}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'code'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Code className="h-3.5 w-3.5" />
            <span>Code Editor</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'theme'}
            onClick={() => onTabChange('theme')}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'theme'
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Design Theme</span>
          </button>
        </div>

        {/* Right Controls per Active Tab */}
        {activeTab === 'preview' ? (
          <div className="flex items-center gap-1.5 shrink-0">
            {htmlPages.length > 1 && (
              <select
                aria-label="Preview HTML page"
                value={activePage}
                onChange={(e) => setActivePage(e.target.value)}
                className="h-7 rounded-md border border-zinc-800 bg-[#09090b] px-2 font-mono text-[11px] text-zinc-200 outline-none focus:border-emerald-500"
              >
                {htmlPages.map((p) => (
                  <option key={p} value={p}>
                    /{p}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onToggleSelectElement}
              aria-pressed={selectElementMode}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectElementMode
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-[#09090b] text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Select Element</span>
            </button>

            <div className="hidden items-center gap-0.5 rounded-md border border-zinc-800 bg-[#09090b] p-0.5 md:inline-flex">
              <button
                type="button"
                onClick={() => onViewportChange('desktop')}
                aria-label="Desktop viewport"
                title="Desktop (100%)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'desktop'
                    ? 'bg-zinc-800 text-emerald-400'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onViewportChange('tablet')}
                aria-label="Tablet viewport"
                title="Tablet (768px)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'tablet'
                    ? 'bg-zinc-800 text-emerald-400'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Tablet className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onViewportChange('mobile')}
                aria-label="Mobile viewport"
                title="Mobile (375px)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'mobile'
                    ? 'bg-zinc-800 text-emerald-400'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setConsoleOpen((o) => !o)}
              aria-expanded={consoleOpen}
              aria-label="Toggle preview console"
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                errorCount > 0
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : consoleOpen
                    ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                    : 'border-zinc-800 bg-[#09090b] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <TerminalSquare className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Console</span>
              {consoleEntries.length > 0 && (
                <span className="tabular-nums">({consoleEntries.length})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setConsoleEntries([]);
                setRefreshSeed((n) => n + 1);
              }}
              aria-label="Refresh preview"
              title="Refresh preview"
              className="rounded-md border border-zinc-800 bg-[#09090b] p-1.5 text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <a
              href={previewBlobUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open in New Tab"
              title="Open in New Tab"
              className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090b] p-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 2xl:px-2.5 2xl:py-1 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Open in New Tab</span>
            </a>
          </div>
        ) : activeTab === 'code' ? (
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden font-mono text-[11px] tabular-nums text-zinc-400 sm:inline">
              {lineCount} lines · {currentCode.length} chars
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090b] px-2.5 py-1 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="hidden items-center text-[11px] text-zinc-400 sm:flex shrink-0">
            Live CSS variables preview
          </div>
        )}
      </div>

      {/* Main Workspace Body */}
      {activeTab === 'preview' ? (
        <div className="flex flex-1 min-h-0 flex-col">
          <div className="flex flex-1 min-h-0 items-stretch justify-center overflow-auto bg-[#09090b] p-2 sm:p-3">
            <div
              data-testid="preview-frame-wrapper"
              data-viewport={viewport}
              className={`flex h-full min-h-[380px] flex-col overflow-hidden rounded-lg border border-zinc-800 bg-white shadow-2xl transition-[width] duration-200 ${viewportWidthClass}`}
            >
              <iframe
                ref={iframeRef}
                key={`${refreshSeed}-${activePage}`}
                title="Live website preview"
                sandbox="allow-scripts allow-forms allow-modals"
                srcDoc={srcDoc}
                className="h-full w-full flex-1 border-0 bg-white"
              />
            </div>
          </div>

          {consoleOpen && (
            <div className="h-44 shrink-0 border-t border-zinc-800 bg-[#111113] flex flex-col">
              <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5">
                <span className="text-xs font-medium text-zinc-300">
                  Preview Console ({consoleEntries.length})
                </span>
                <button
                  type="button"
                  onClick={() => setConsoleEntries([])}
                  className="text-[11px] text-zinc-400 hover:text-zinc-200"
                >
                  Clear
                </button>
              </div>
              <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5 font-mono text-xs">
                {consoleEntries.length === 0 ? (
                  <p className="text-zinc-500">No runtime errors or warnings captured.</p>
                ) : (
                  consoleEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 ${
                        entry.level === 'error'
                          ? 'border-red-500/30 bg-red-500/10 text-red-200'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {entry.message}
                          {entry.line ? ` (line ${entry.line})` : ''}
                        </span>
                      </div>
                      {entry.level === 'error' && (
                        <button
                          type="button"
                          onClick={() => onFixWithAi(entry.message)}
                          className="flex items-center gap-1 rounded bg-red-500/20 px-2 py-1 font-sans text-[11px] font-medium text-red-200 hover:bg-red-500/30 whitespace-nowrap shrink-0"
                        >
                          <Wrench className="h-3 w-3" />
                          <span>Fix with AI</span>
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'code' ? (
        <div className="flex flex-1 min-h-0 flex-col sm:flex-row bg-[#09090b]">
          {/* Multi-file Sidebar */}
          <div className="flex w-full shrink-0 flex-col border-b border-zinc-800 bg-[#111113] sm:w-52 sm:border-b-0 sm:border-r">
            <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2">
              <span className="text-[11px] font-medium text-zinc-400">Files</span>
              <button
                type="button"
                onClick={() => setNewFileOpen((v) => !v)}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-emerald-400 hover:bg-emerald-500/10"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>+ New File</span>
              </button>
            </div>

            {newFileOpen && (
              <form onSubmit={handleAddFileSubmit} className="border-b border-zinc-800 p-2">
                <input
                  type="text"
                  autoFocus
                  aria-label="New file name"
                  placeholder="pricing.html"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="h-7 w-full rounded border border-zinc-700 bg-[#09090b] px-2 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                />
                <div className="mt-1.5 flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setNewFileOpen(false)}
                    className="rounded px-2 py-0.5 text-[11px] text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-zinc-950"
                  >
                    Create
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-row gap-1 overflow-x-auto p-1.5 sm:flex-col sm:overflow-y-auto">
              {fileNames.map((name) => {
                const selected = activeFile === name;
                return (
                  <div
                    key={name}
                    className={`group flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs ${
                      selected
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFile(name)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left font-mono text-xs"
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate">{name}</span>
                    </button>
                    {name !== 'index.html' && (
                      <button
                        type="button"
                        onClick={() => onDeleteFile(name)}
                        aria-label={`Delete file ${name}`}
                        className="rounded p-0.5 text-zinc-500 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <SyntaxCodeEditor
            filename={activeFile}
            value={currentCode}
            onChange={(val) => onFileChange(activeFile, val)}
          />
        </div>
      ) : (
        /* Design Theme Panel */
        <div className="flex-1 overflow-y-auto bg-[#09090b] p-5 sm:p-8">
          <div className="mx-auto max-w-2xl space-y-8">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">Design System & Theme</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Adjust accent colors, typography, and corner radius live, then bake directly into your project CSS and HTML files.
              </p>
            </div>

            {/* Accent Color */}
            <div className="space-y-3 border-t border-zinc-800 pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-200">Primary Accent Color</span>
                <span className="font-mono text-xs text-zinc-400">{theme.accentColor}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENT_SWATCHES.map((swatch) => {
                  const active = theme.accentColor.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => onThemeChange({ ...theme, accentColor: swatch.value })}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-emerald-500 bg-zinc-900 text-zinc-100'
                          : 'border-zinc-800 bg-[#111113] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: swatch.value }}
                      />
                      <span>{swatch.label}</span>
                    </button>
                  );
                })}
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs text-zinc-300">
                  <span>Custom</span>
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={theme.accentColor}
                    onChange={(e) => onThemeChange({ ...theme, accentColor: e.target.value })}
                    className="h-5 w-6 cursor-pointer bg-transparent"
                  />
                </label>
              </div>
            </div>

            {/* Font Pairing */}
            <div className="space-y-3 border-t border-zinc-800 pt-5">
              <label htmlFor="theme-font-select" className="block text-xs font-medium text-zinc-200">
                Font Pairing (Google Fonts)
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FONT_OPTIONS.map((font) => {
                  const active = theme.fontFamily === font;
                  return (
                    <button
                      key={font}
                      type="button"
                      onClick={() => onThemeChange({ ...theme, fontFamily: font })}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                          : 'border-zinc-800 bg-[#111113] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {font}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Corner Radius */}
            <div className="space-y-3 border-t border-zinc-800 pt-5">
              <span className="block text-xs font-medium text-zinc-200">Corner Radius</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RADIUS_OPTIONS.map((opt) => {
                  const active = theme.borderRadius === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onThemeChange({ ...theme, borderRadius: opt.value })}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                          : 'border-zinc-800 bg-[#111113] text-zinc-300 hover:border-zinc-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#111113] p-4">
              <div className="text-xs text-zinc-300">
                Ready to persist these variables into <code className="text-zinc-100">styles.css</code>?
              </div>
              <button
                type="button"
                onClick={onBakeTheme}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
              >
                Bake Theme into Code
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
