import { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { ChatPanel } from './components/ChatPanel';
import { GitHubPushModal } from './components/GitHubPushModal';
import { HistoryDrawer } from './components/HistoryDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ToastContainer, type ToastItem } from './components/ToastContainer';
import { TopNav } from './components/TopNav';
import { WorkspacePanel } from './components/WorkspacePanel';
import {
  NIM_MODELS,
  VISION_MODEL_ID,
  type AppSettings,
  type ChatMessage,
  type DesignThemeConfig,
  type NimModelOption,
  type Project,
  type ProjectVersion,
  type SelectedElementInfo,
  type ViewportMode,
  type WorkspaceTab,
} from './types/builder';
import { parseGeneratedResponse, parseSseBuffer } from './utils/codeParser';
import {
  bakeThemeIntoFiles,
  createId,
  createNewProject,
  createProjectCheckpoint,
  deleteProjectFileInList,
  deleteProjectFromList,
  duplicateProjectInList,
  generateProjectReadme,
  renameProjectInList,
  sanitizeSlug,
  updateProjectFileInList,
} from './utils/projectHelpers';
import {
  deleteVersionsForProjectIdb,
  loadAppSettings,
  loadProjectsFromIdb,
  loadProjectVersionsFromIdb,
  saveAppSettings,
  saveProjectsToIdb,
  saveProjectVersionToIdb,
} from './utils/storage';

function userFriendlyProviderError(status: number, details?: string) {
  if (status === 401 || status === 403) return 'Your API key was rejected or is missing. Check Settings for NVIDIA NIM, or edit this model to update its provider key.';
  if (status === 404) return 'Model ID not found. Check that you included the provider prefix, such as "moonshotai/kimi-k3.1-pro".';
  if (status === 429) return 'The provider is rate-limiting requests. Wait a moment, then try again.';
  if (status >= 500) return 'The model provider had a server error. Try again shortly or check the selected provider\'s status.';
  return details || `The model provider request failed (HTTP ${status}).`;
}

function usesNvidiaEndpoint(baseUrl?: string) {
  if (!baseUrl) return true;
  try {
    return new URL(baseUrl).hostname === 'integrate.api.nvidia.com';
  } catch {
    return false;
  }
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() => [createNewProject()]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [hydrated, setHydrated] = useState(false);

  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [hasServerNimFallback, setHasServerNimFallback] = useState(false);
  const [customModels, setCustomModels] = useState<NimModelOption[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem('rocket-custom-models') || '[]');
      return Array.isArray(stored) ? stored.filter((item): item is NimModelOption => item && item.isCustom && typeof item.id === 'string' && typeof item.label === 'string') : [];
    } catch { return []; }
  });
  const [promptValue, setPromptValue] = useState('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [selectedElement, setSelectedElement] = useState<SelectedElementInfo | null>(null);
  const [selectElementMode, setSelectElementMode] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('preview');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [mobilePane, setMobilePane] = useState<'chat' | 'workspace'>('chat');

  const [leftPanePercent, setLeftPanePercent] = useState(35);
  const isResizingRef = useRef(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate projects from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    loadProjectsFromIdb().then(({ projects: loaded, activeProjectId: loadedActiveId }) => {
      if (!mounted) return;
      setProjects(loaded);
      setActiveProjectId(loadedActiveId);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist projects to IndexedDB after hydration
  useEffect(() => {
    if (!hydrated || !activeProject?.id) return;
    saveProjectsToIdb(projects, activeProject.id);
  }, [projects, activeProject?.id, hydrated]);

  // Load version checkpoints whenever active project changes
  useEffect(() => {
    if (!hydrated || !activeProject?.id) return;
    let mounted = true;
    loadProjectVersionsFromIdb(activeProject.id).then((list) => {
      if (mounted) setVersions(list);
    });
    return () => {
      mounted = false;
    };
  }, [activeProject?.id, hydrated]);

  useEffect(() => {
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.hasServerKey === 'boolean') {
          setHasServerNimFallback(data.hasServerKey);
        }
      })
      .catch(() => {});
  }, []);

  // Resizable split pane drag handling
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nextPercent = ((e.clientX - rect.left) / rect.width) * 100;
      setLeftPanePercent(Math.min(55, Math.max(24, nextPercent)));
    };

    const handleMouseUp = () => {
      if (isResizingRef.current) {
        isResizingRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleStartResize = () => {
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const recordCheckpoint = useCallback(
    async (projectSnapshot: Project, label: string) => {
      const cp = createProjectCheckpoint(projectSnapshot, label);
      await saveProjectVersionToIdb(cp);
      setVersions((prev) => [cp, ...prev]);
    },
    []
  );

  const handleCreateProject = () => {
    const nextNum = projects.length + 1;
    const created = createNewProject(`Project ${nextNum}`, activeProject.model);
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setSelectedElement(null);
    setSelectElementMode(false);
    notify('info', `Created "${created.name}".`);
  };

  const handleDuplicateProject = (id: string) => {
    const { projects: nextProjects, duplicated } = duplicateProjectInList(projects, id);
    if (!duplicated) return;
    setProjects(nextProjects);
    setActiveProjectId(duplicated.id);
    notify('success', `Duplicated as "${duplicated.name}".`);
  };

  const handleRenameProject = (id: string, name: string) => {
    setProjects((prev) => renameProjectInList(prev, id, name));
  };

  const handleDeleteProject = (id: string) => {
    const { projects: nextProjects, nextActiveId } = deleteProjectFromList(
      projects,
      id,
      activeProject.id
    );
    setProjects(nextProjects);
    setActiveProjectId(nextActiveId);
    deleteVersionsForProjectIdb(id);
    notify('info', 'Project removed.');
  };

  const handleSelectModel = (model: string) => {
    setProjects((prev) => prev.map((p) => p.id === activeProject.id ? { ...p, model, updatedAt: Date.now() } : p));
  };

  const handleAddCustomModel = (model: NimModelOption, previousId?: string) => {
    const next = [...customModels.filter((item) => item.id !== model.id && item.id !== previousId), model];
    setCustomModels(next);
    localStorage.setItem('rocket-custom-models', JSON.stringify(next));
    if (previousId) {
      setProjects((prev) => prev.map((project) => project.model === previousId
        ? { ...project, model: model.id, updatedAt: Date.now() }
        : project));
      notify('success', `${model.label} was updated.`);
      return;
    }
    handleSelectModel(model.id);
    notify('success', `${model.label} was added to your model list.`);
  };

  const handleDeleteCustomModel = (id: string) => {
    const next = customModels.filter((model) => model.id !== id);
    setCustomModels(next);
    localStorage.setItem('rocket-custom-models', JSON.stringify(next));
    if (activeProject.model === id) handleSelectModel(NIM_MODELS[0].id);
    notify('info', 'Custom model removed.');
  };

  const handleFileChange = (filename: string, value: string) => {
    setProjects((prev) =>
      updateProjectFileInList(prev, activeProject.id, filename, value)
    );
  };

  const handleCreateFile = (filename: string) => {
    if (activeProject.files[filename] !== undefined) {
      notify('info', `${filename} already exists.`);
      return;
    }
    const template = filename.endsWith('.html')
      ? `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${filename}</title>\n    <script src="https://cdn.tailwindcss.com"></script>\n    <link rel="stylesheet" href="styles.css" />\n  </head>\n  <body class="bg-zinc-950 text-zinc-100 p-8">\n    <h1 class="text-2xl font-semibold">${filename}</h1>\n    <script src="script.js"></script>\n  </body>\n</html>\n`
      : '';
    setProjects((prev) =>
      updateProjectFileInList(prev, activeProject.id, filename, template)
    );
    notify('success', `Created ${filename}.`);
  };

  const handleDeleteFile = (filename: string) => {
    setProjects((prev) =>
      deleteProjectFileInList(prev, activeProject.id, filename)
    );
    notify('info', `Deleted ${filename}.`);
  };

  const handleThemeChange = (nextTheme: DesignThemeConfig) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...p, theme: nextTheme, updatedAt: Date.now() }
          : p
      )
    );
  };

  const handleBakeTheme = async () => {
    const updatedFiles = bakeThemeIntoFiles(activeProject.files, activeProject.theme);
    const updatedProject: Project = {
      ...activeProject,
      files: updatedFiles,
      updatedAt: Date.now(),
    };
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? updatedProject : p))
    );
    await recordCheckpoint(
      updatedProject,
      `Baked theme (${activeProject.theme.fontFamily}, ${activeProject.theme.accentColor})`
    );
    notify('success', 'Theme variables and Google Font baked into project files.');
  };

  const handleRestoreVersion = (version: ProjectVersion) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id
          ? { ...p, files: { ...version.files }, updatedAt: Date.now() }
          : p
      )
    );
    setHistoryOpen(false);
    notify('success', `Restored checkpoint: "${version.prompt}"`);
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveAppSettings(next);
    notify('success', 'Settings saved locally.');
  };

  const handleExportZip = async () => {
    try {
      const zip = new JSZip();
      for (const [filename, content] of Object.entries(activeProject.files)) {
        zip.file(filename, content);
      }
      zip.file('README.md', generateProjectReadme(activeProject));

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sanitizeSlug(activeProject.name)}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      notify('success', `Exported ${sanitizeSlug(activeProject.name)}.zip.`);
    } catch {
      notify('error', 'Failed to generate ZIP archive.');
    }
  };

  const handleAttachImage = (dataUrl: string | null) => {
    setAttachedImage(dataUrl);
    if (dataUrl) {
      const currentIsVision = [...NIM_MODELS, ...customModels].find((m) => m.id === activeProject.model)?.supportsVision;
      if (!currentIsVision && activeProject.model !== VISION_MODEL_ID) {
        handleSelectModel(VISION_MODEL_ID);
        notify('info', 'Switched to Nemotron 3.5 Super VL 120B for Screenshot-to-Code.');
      }
    }
  };

  const handleEnhancePrompt = async () => {
    const raw = promptValue.trim();
    if (!raw || isEnhancing || isGenerating) return;

    if (!settings.nvidiaApiKey.trim() && !hasServerNimFallback) {
      notify('error', 'Add your free NVIDIA NIM API key in Settings to use Enhance.');
      setSettingsOpen(true);
      return;
    }

    setIsEnhancing(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const selectedModel = [...NIM_MODELS, ...customModels].find((model) => model.id === activeProject.model);
      const requestKey = selectedModel?.apiKey?.trim() || (usesNvidiaEndpoint(selectedModel?.baseUrl) ? settings.nvidiaApiKey.trim() : '');
      if (requestKey) headers['x-custom-api-key'] = requestKey;
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'enhance',
          model: activeProject.model,
          baseUrl: selectedModel?.baseUrl,
          prompt: raw,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(userFriendlyProviderError(res.status, data?.error));
      }
      if (typeof data?.enhancedPrompt === 'string' && data.enhancedPrompt.trim()) {
        setPromptValue(data.enhancedPrompt.trim());
        notify('success', 'Prompt expanded into a structured design brief.');
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to enhance prompt.');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  const handleSubmitPrompt = async (promptOverride?: string) => {
    const text = (promptOverride ?? promptValue).trim();
    if (!text || isGenerating) return;

    if (!settings.nvidiaApiKey.trim() && !hasServerNimFallback) {
      notify('error', 'Missing NVIDIA NIM API key. Add your free key in Settings.');
      setSettingsOpen(true);
      return;
    }

    const targetProjectId = activeProject.id;
    const baseFiles = { ...activeProject.files };
    const imageToSend = promptOverride ? undefined : attachedImage || undefined;
    const elementToSend = promptOverride ? undefined : selectedElement || undefined;
    const modelToUse =
      imageToSend && ![...NIM_MODELS, ...customModels].find((m) => m.id === activeProject.model)?.supportsVision
        ? VISION_MODEL_ID
        : activeProject.model;

    const userMsg: ChatMessage = {
      id: createId('msg'),
      role: 'user',
      content: text,
      imageDataUrl: imageToSend,
      selectedElement: elementToSend,
      timestamp: Date.now(),
    };

    const assistantMsgId = createId('msg');
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      statusText: 'Thinking...',
      timestamp: Date.now(),
      isStreaming: true,
    };

    const conversationHistory = [...activeProject.messages, userMsg].map((m) => ({
      role: m.role,
      content: m.rawResponse || m.content,
      imageDataUrl: m.imageDataUrl,
      selectedElement: m.selectedElement,
    }));

    if (!promptOverride) {
      setPromptValue('');
      setAttachedImage(null);
      setSelectedElement(null);
      setSelectElementMode(false);
    }

    setIsGenerating(true);
    setProjects((prev) =>
      prev.map((p) =>
        p.id === targetProjectId
          ? {
              ...p,
              model: modelToUse,
              messages: [...p.messages, userMsg, assistantPlaceholder],
              updatedAt: Date.now(),
            }
          : p
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let fullMarkdown = '';
    let sseRemainder = '';

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const selectedModel = [...NIM_MODELS, ...customModels].find((model) => model.id === modelToUse);
      const requestKey = selectedModel?.apiKey?.trim() || (usesNvidiaEndpoint(selectedModel?.baseUrl) ? settings.nvidiaApiKey.trim() : '');
      if (requestKey) headers['x-custom-api-key'] = requestKey;

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'generate',
          model: modelToUse,
          baseUrl: selectedModel?.baseUrl,
          messages: conversationHistory,
          currentFiles: baseFiles,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(userFriendlyProviderError(res.status, errData?.error));
      }

      if (!res.body) {
        throw new Error('No response stream received from server.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        sseRemainder += decoder.decode(value, { stream: true });
        const parsedChunk = parseSseBuffer(sseRemainder);
        sseRemainder = parsedChunk.remaining;

        if (parsedChunk.error) {
          throw new Error(parsedChunk.error);
        }

        if (parsedChunk.tokens) {
          fullMarkdown += parsedChunk.tokens;
          const parsedCode = parseGeneratedResponse(fullMarkdown, baseFiles);
          const nextStatus = parsedCode.activeStreamingFile
            ? `Writing ${parsedCode.activeStreamingFile}...`
            : 'Designing layout...';

          setProjects((prev) =>
            prev.map((p) =>
              p.id === targetProjectId
                ? {
                    ...p,
                    files: parsedCode.files,
                    messages: p.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: parsedCode.explanation,
                            rawResponse: fullMarkdown,
                            updatedFiles: parsedCode.updatedFiles,
                            statusText: nextStatus,
                          }
                        : m
                    ),
                    updatedAt: Date.now(),
                  }
                : p
            )
          );
        }

        if (parsedChunk.done) break;
      }

      const finalParsed = parseGeneratedResponse(fullMarkdown, baseFiles);
      let updatedSnapshot: Project | null = null;

      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== targetProjectId) return p;
          const nextProj: Project = {
            ...p,
            files: finalParsed.files,
            messages: p.messages.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    content: finalParsed.explanation || 'Updated project files.',
                    rawResponse: fullMarkdown,
                    updatedFiles: finalParsed.updatedFiles,
                    statusText: undefined,
                    isStreaming: false,
                  }
                : m
            ),
            updatedAt: Date.now(),
          };
          updatedSnapshot = nextProj;
          return nextProj;
        })
      );

      if (updatedSnapshot) {
        await recordCheckpoint(updatedSnapshot, text);
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === targetProjectId
              ? {
                  ...p,
                  messages: p.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: m.content || 'Generation stopped.',
                          statusText: undefined,
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : p
          )
        );
        notify('info', 'Generation stopped.');
      } else {
        const errMessage = err instanceof Error ? err.message : 'Unable to generate website.';
        setProjects((prev) =>
          prev.map((p) =>
            p.id === targetProjectId
              ? {
                  ...p,
                  messages: p.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          error: errMessage,
                          statusText: undefined,
                          isStreaming: false,
                        }
                      : m
                  ),
                }
              : p
          )
        );
        notify('error', errMessage);
      }
    } finally {
      setIsGenerating(false);
      abortControllerRef.current = null;
    }
  };

  const handleFixWithAi = (errorMessage: string) => {
    setMobilePane('chat');
    handleSubmitPrompt(
      `Fix this runtime error detected in the Live Preview console without breaking any existing layout or features:\n\n${errorMessage}`
    );
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#09090b] text-zinc-100">
      <TopNav
        projects={projects}
        activeProject={activeProject}
        versionCount={versions.length}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          setSelectedElement(null);
          setSelectElementMode(false);
        }}
        onCreateProject={handleCreateProject}
        onDuplicateProject={handleDuplicateProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
  onSelectModel={handleSelectModel}
  customModels={customModels}
  hasServerNimFallback={hasServerNimFallback}
  onAddCustomModel={handleAddCustomModel}
  onDeleteCustomModel={handleDeleteCustomModel}
  onOpenHistory={() => setHistoryOpen(true)}
        onExportZip={handleExportZip}
        onOpenGitHubModal={() => setGithubModalOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Mobile Pane Switcher */}
      <div className="flex border-b border-zinc-800 bg-[#111113] px-3 py-1.5 md:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-md border border-zinc-800 bg-[#09090b] p-0.5">
          <button
            type="button"
            onClick={() => setMobilePane('chat')}
            className={`rounded py-1.5 text-xs font-medium transition-colors ${
              mobilePane === 'chat' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
            }`}
          >
            AI Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('workspace')}
            className={`rounded py-1.5 text-xs font-medium transition-colors ${
              mobilePane === 'workspace' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400'
            }`}
          >
            Preview & Code
          </button>
        </div>
      </div>

      {/* Desktop Split-Screen IDE / Mobile Single Pane */}
      <main
        ref={splitContainerRef}
        className="flex flex-1 min-h-0 flex-col overflow-hidden md:flex-row"
      >
        <div
          style={{ '--left-pane': `${leftPanePercent}%` } as React.CSSProperties}
          className={`split-left-pane min-h-0 flex-1 border-zinc-800 md:flex-none md:border-r ${
            mobilePane === 'chat' ? 'flex flex-col' : 'hidden md:flex md:flex-col'
          }`}
        >
          <ChatPanel
            messages={activeProject.messages}
            promptValue={promptValue}
            attachedImage={attachedImage}
            selectedElement={selectedElement}
            isGenerating={isGenerating}
            isEnhancing={isEnhancing}
            hasApiKey={Boolean(settings.nvidiaApiKey.trim()) || hasServerNimFallback}
            onPromptChange={setPromptValue}
            onAttachImage={handleAttachImage}
            onClearSelectedElement={() => setSelectedElement(null)}
            onEnhancePrompt={handleEnhancePrompt}
            onSubmitPrompt={handleSubmitPrompt}
            onStopGenerating={handleStopGenerating}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        </div>

        {/* Resizable Handle (Desktop only) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize chat and workspace panels"
          onMouseDown={handleStartResize}
          className="hidden w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-emerald-500/50 md:block"
        />

        <div
          className={`min-w-0 min-h-0 flex-1 flex-col ${
            mobilePane === 'workspace' ? 'flex' : 'hidden md:flex'
          }`}
        >
          <WorkspacePanel
            files={activeProject.files}
            theme={activeProject.theme}
            activeTab={workspaceTab}
            viewport={viewport}
            selectElementMode={selectElementMode}
            onTabChange={setWorkspaceTab}
            onViewportChange={setViewport}
            onToggleSelectElement={() => setSelectElementMode((v) => !v)}
            onElementSelected={(info) => {
              setSelectedElement(info);
              setSelectElementMode(false);
              setMobilePane('chat');
              notify('info', `Selected <${info.tagName}> (${info.selector}) for targeted editing.`);
            }}
            onFileChange={handleFileChange}
            onCreateFile={handleCreateFile}
            onDeleteFile={handleDeleteFile}
            onThemeChange={handleThemeChange}
            onBakeTheme={handleBakeTheme}
            onFixWithAi={handleFixWithAi}
          />
        </div>
      </main>

      <HistoryDrawer
        isOpen={historyOpen}
        versions={versions}
        onClose={() => setHistoryOpen(false)}
        onSaveCheckpoint={async () => {
          await recordCheckpoint(activeProject, 'Manual Checkpoint');
          notify('success', 'Saved version checkpoint to IndexedDB.');
        }}
        onRestoreVersion={handleRestoreVersion}
      />

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        hasServerNimFallback={hasServerNimFallback}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />

      <GitHubPushModal
        isOpen={githubModalOpen}
        githubToken={settings.githubToken}
        project={activeProject}
        onClose={() => setGithubModalOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onPushSuccess={(repoInfo) => {
          setProjects((prev) =>
            prev.map((p) =>
              p.id === activeProject.id
                ? { ...p, githubRepo: repoInfo, updatedAt: Date.now() }
                : p
            )
          );
        }}
        onNotify={notify}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
