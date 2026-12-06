import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Code2,
  Cpu,
  Crosshair,
  ImagePlus,
  Loader2,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { STARTER_TEMPLATES } from '../data/starters';
import type { ChatMessage, NimModelOption, SelectedElementInfo } from '../types/builder';

interface ChatPanelProps {
  messages: ChatMessage[];
  modelOptions: NimModelOption[];
  selectedModel: string;
  onSelectModel: (model: string) => void;
  promptValue: string;
  attachedImage: string | null;
  selectedElement: SelectedElementInfo | null;
  isGenerating: boolean;
  isEnhancing: boolean;
  onPromptChange: (value: string) => void;
  onAttachImage: (dataUrl: string | null) => void;
  onClearSelectedElement: () => void;
  onEnhancePrompt: () => void;
  onSubmitPrompt: (promptOverride?: string) => void;
  onStopGenerating: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ChatPanel({
  messages,
  modelOptions,
  selectedModel,
  onSelectModel,
  promptValue,
  attachedImage,
  selectedElement,
  isGenerating,
  isEnhancing,
  onPromptChange,
  onAttachImage,
  onClearSelectedElement,
  onEnhancePrompt,
  onSubmitPrompt,
  onStopGenerating,
  onNotify,
}: ChatPanelProps) {
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expandedFilesMsg, setExpandedFilesMsg] = useState<Record<string, boolean>>({});
  const landingStarterLabels: Record<string, string> = {
    saas: 'Luxury SaaS Landing',
    portfolio: 'Minimalist Portfolio',
    ecommerce: 'E-Commerce Store',
    'ai-startup': 'AI Startup',
  };

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleSelectStarter = (prompt: string) => {
    onPromptChange(prompt);
    textareaRef.current?.focus();
  };

  const readImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please upload a PNG, JPEG, WebP, or GIF screenshot.');
      return;
    }
    if (file.size > 4_000_000) {
      onNotify('error', 'Screenshot must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAttachImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          readImageFile(file);
          return;
        }
      }
    }
  };

  return (
    <aside className={`flex h-full min-h-0 flex-col bg-[#09090b] ${messages.length === 0 ? 'landing-layout' : ''}`}>
      <div className={`chat-history flex-1 space-y-4 overflow-y-auto px-4 py-4 ${messages.length === 0 ? 'landing-history' : ''}`}>
        {messages.length === 0 ? (
          <div className="landing-content mx-auto w-full max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#111113] px-3 py-1.5 text-[11px] font-medium text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Your creative studio is ready
            </div>
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
              What will you build today?
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
              Start with an idea, a screenshot, or a direction. Your first draft will appear here as you work.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const filesList = msg.updatedFiles && msg.updatedFiles.length > 0 ? msg.updatedFiles : [];
            const activeFileName = msg.statusText?.match(/^Writing\s+(.+?)(?:\.{3}|…)?$/i)?.[1]?.trim();
            const isExpanded = Boolean(expandedFilesMsg[msg.id]);

            return (
              <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[94%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'border border-zinc-800 bg-[#111113] text-zinc-200'
                  }`}
                >
                  {msg.selectedElement && (
                    <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                      <Crosshair className="h-3 w-3 shrink-0" />
                      <span className="truncate">Target: {msg.selectedElement.selector}</span>
                    </div>
                  )}

                  {msg.imageDataUrl && (
                    <img
                      src={msg.imageDataUrl}
                      alt="Reference screenshot"
                      className="mb-2 max-h-36 rounded-md border border-zinc-700 object-cover"
                    />
                  )}

                  {msg.error ? (
                    <p className="text-red-300">{msg.error}</p>
                  ) : (
                    <p className="whitespace-pre-wrap">
                      {msg.content ||
                        (msg.isStreaming ? msg.statusText || 'Thinking...' : 'Updated workspace files.')}
                    </p>
                  )}

                  {!isUser && !msg.error && (msg.isStreaming || filesList.length > 0) && (
                    <div className="mt-2 border-t border-zinc-800 pt-2 text-[11px] text-zinc-400">
                      {msg.isStreaming ? (
                        <div className="rounded-lg border border-zinc-800 bg-[#09090b] p-3">
                          <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                            <span>{msg.statusText || 'Designing & writing code…'}</span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {['index.html', 'styles.css', 'script.js'].map((filename) => {
                              const isActive = activeFileName?.includes(filename);
                              const isReady = filesList.includes(filename);
                              return (
                                <span key={filename} className={`rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${isActive ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : isReady ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-zinc-800 text-zinc-500'}`}>
                                  {filename}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFilesMsg((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                            }
                            aria-expanded={isExpanded}
                            className="flex items-center gap-1.5 text-zinc-300 transition-colors hover:text-zinc-100"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                            )}
                            <Code2 className="h-3.5 w-3.5 text-emerald-400" />
                            <span>
                              Files Updated ({filesList.length})
                            </span>
                          </button>
                          {isExpanded && (
                            <div className="mt-1.5 pl-5 font-mono text-[11px] text-zinc-400">
                              {filesList.join(' · ')}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Prompt Input Area */}
      <div className={`prompt-dock border-t border-zinc-800 bg-[#09090b] p-3 ${messages.length === 0 ? 'landing-dock' : ''}`}>
        {messages.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectStarter(tpl.prompt)}
                className="rounded-md border border-zinc-800 bg-[#111113] px-2 py-1 text-[11px] text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200 whitespace-nowrap"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitPrompt();
          }}
          className={`prompt-card rounded-xl border border-zinc-800 bg-[#111113] p-3 transition-colors duration-150 focus-within:border-zinc-600 ${messages.length === 0 ? 'landing-prompt-card' : ''}`}
        >
          {/* Active Selected Element + Attached Image Previews */}
          {(selectedElement || attachedImage) && (
            <div className="mb-2 flex flex-wrap items-center gap-2 border-b border-zinc-800/80 pb-2">
              {selectedElement && (
                <div className="flex max-w-full items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 font-mono text-[11px] text-emerald-300">
                  <Crosshair className="h-3 w-3 shrink-0" />
                  <span className="truncate">{selectedElement.selector}</span>
                  <button
                    type="button"
                    onClick={onClearSelectedElement}
                    aria-label="Clear selected element"
                    className="rounded p-0.5 text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              {attachedImage && (
                <div className="relative inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 p-1 pr-2">
                  <img
                    src={attachedImage}
                    alt="Uploaded reference"
                    className="h-7 w-7 rounded object-cover"
                  />
                  <span className="text-[11px] text-zinc-300">Reference image</span>
                  <button
                    type="button"
                    onClick={() => onAttachImage(null)}
                    aria-label="Remove attached screenshot"
                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          <label htmlFor="builder-prompt-input" className="sr-only">
            Website prompt
          </label>
          <textarea
            ref={textareaRef}
            id="builder-prompt-input"
            rows={3}
            value={promptValue}
            onChange={(e) => onPromptChange(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                if (!isGenerating && promptValue.trim()) {
                  onSubmitPrompt();
                }
              }
            }}
            placeholder={messages.length === 0 ? 'Describe the site you have in mind…' : 'Ask for a change, paste a screenshot, or target an element…'}
            className={`w-full resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed text-zinc-100 placeholder-zinc-500 outline-none ${messages.length === 0 ? 'landing-textarea' : ''}`}
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload reference screenshot"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) readImageFile(file);
              e.target.value = '';
            }}
          />

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-2">
            <div className="flex min-w-0 items-center gap-1.5">
              {messages.length === 0 && (
                <>
                  <label className="sr-only" htmlFor="builder-model-select">AI model</label>
                  <select
                    id="builder-model-select"
                    aria-label="Select AI model"
                    value={selectedModel}
                    onChange={(event) => onSelectModel(event.target.value)}
                    className="h-8 max-w-36 rounded-md border border-zinc-800 bg-[#09090b] px-2 text-[11px] font-medium text-zinc-300 outline-none transition-colors hover:border-zinc-700 focus:border-zinc-600"
                  >
                    {modelOptions.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}
                  </select>
                </>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload reference screenshot"
                title="Screenshot-to-Code (Upload or paste image)"
                className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090b] px-2 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 whitespace-nowrap"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Screenshot</span>
              </button>

              <button
                type="button"
                disabled={!promptValue.trim() || isEnhancing || isGenerating}
                onClick={onEnhancePrompt}
                aria-label="Enhance prompt with AI"
                title="Expand short idea into full design brief"
                className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#09090b] px-2 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
              >
                {isEnhancing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Enhance</span>
              </button>
            </div>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGenerating}
                className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop Generating</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!promptValue.trim()}
                className="flex items-center gap-1.5 rounded-md bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <ArrowUp className="h-3.5 w-3.5" />
                <span>Generate</span>
              </button>
            )}
          </div>
        </form>
        {messages.length === 0 && (
          <div className="landing-starters mx-auto mt-4 flex max-w-3xl flex-wrap justify-center gap-2">
            {STARTER_TEMPLATES.filter((tpl) => landingStarterLabels[tpl.id]).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSubmitPrompt(tpl.prompt)}
                className="h-9 rounded-full border border-zinc-800 bg-[#111113] px-3.5 text-xs font-medium text-zinc-300 transition-colors duration-150 hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-50"
              >
                {landingStarterLabels[tpl.id]}
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
