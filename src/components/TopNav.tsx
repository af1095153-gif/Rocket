import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Copy,
  Download,
  FolderPlus,
  Github,
  Layers,
  Pencil,
  Settings,
  Trash2,
} from 'lucide-react';
import { NIM_MODELS, type Project } from '../types/builder';

interface TopNavProps {
  projects: Project[];
  activeProject: Project;
  versionCount: number;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onDuplicateProject: (id: string) => void;
  onRenameProject: (id: string, name: string) => void;
  onDeleteProject: (id: string) => void;
  onSelectModel: (model: string) => void;
  onOpenHistory: () => void;
  onExportZip: () => void;
  onOpenGitHubModal: () => void;
  onOpenSettings: () => void;
}

export function TopNav({
  projects,
  activeProject,
  versionCount,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onSelectModel,
  onOpenHistory,
  onExportZip,
  onOpenGitHubModal,
  onOpenSettings,
}: TopNavProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(activeProject.name);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);

  const isPresetModel = NIM_MODELS.some((m) => m.id === activeProject.model);
  const [customMode, setCustomMode] = useState(!isPresetModel);
  const [customModelInput, setCustomModelInput] = useState(
    !isPresetModel ? activeProject.model : ''
  );

  const switcherRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(activeProject.name);
    const preset = NIM_MODELS.some((m) => m.id === activeProject.model);
    setCustomMode(!preset);
    if (!preset) {
      setCustomModelInput(activeProject.model);
    }
  }, [activeProject.id, activeProject.name, activeProject.model]);

  useEffect(() => {
    if (isEditingName) {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    }
  }, [isEditingName]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) {
        setModelOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const commitName = () => {
    setIsEditingName(false);
    if (draftName.trim() && draftName.trim() !== activeProject.name) {
      onRenameProject(activeProject.id, draftName.trim());
    } else {
      setDraftName(activeProject.name);
    }
  };

  const activePreset = NIM_MODELS.find((m) => m.id === activeProject.model);
  const activeModelLabel = activePreset ? activePreset.label : activeProject.model;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-zinc-800 bg-[#09090b] px-2.5 sm:gap-4 sm:px-4">
      {/* Left: Brand, Editable Project Name, Project Switcher */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Layers className="h-4 w-4" />
          </div>
          <span className="hidden text-sm font-semibold tracking-tight text-zinc-100 sm:inline whitespace-nowrap">
            NimForge
          </span>
        </div>

        <span aria-hidden="true" className="hidden text-zinc-700 sm:inline">
          /
        </span>

        {isEditingName ? (
          <input
            ref={nameInputRef}
            type="text"
            aria-label="Edit project name"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') {
                setDraftName(activeProject.name);
                setIsEditingName(false);
              }
            }}
            className="h-8 min-w-0 w-28 rounded-md border border-emerald-500/60 bg-zinc-900 px-2 text-xs font-medium text-zinc-100 outline-none sm:w-44"
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsEditingName(true)}
            title="Click to rename project"
            className="group flex min-w-0 max-w-[90px] items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-900 sm:max-w-[200px] sm:px-2"
          >
            <span className="truncate">{activeProject.name}</span>
            <Pencil className="hidden h-3 w-3 shrink-0 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100 sm:inline" />
          </button>
        )}

        <div ref={switcherRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSwitcherOpen((prev) => !prev)}
            aria-expanded={switcherOpen}
            aria-label="Switch or create project"
            className="flex items-center gap-1 rounded-md border border-zinc-800 bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 whitespace-nowrap shrink-0 sm:px-2.5"
          >
            <span className="hidden md:inline">Projects</span>
            <span className="tabular-nums text-zinc-400">({projects.length})</span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </button>

          {switcherOpen && (
            <div className="absolute left-0 top-full z-40 mt-1.5 w-80 rounded-lg border border-zinc-800 bg-[#111113] p-1.5 shadow-2xl">
              <div className="mb-1 flex items-center justify-between px-2 py-1">
                <span className="text-[11px] font-medium text-zinc-400">Saved Projects</span>
                <button
                  type="button"
                  onClick={() => {
                    onCreateProject();
                    setSwitcherOpen(false);
                  }}
                  className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-emerald-400 transition-colors hover:bg-emerald-500/10"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>New Project</span>
                </button>
              </div>
              <div className="max-h-64 space-y-0.5 overflow-y-auto">
                {projects.map((proj) => {
                  const isActive = proj.id === activeProject.id;
                  return (
                    <div
                      key={proj.id}
                      className={`flex items-center justify-between gap-1 rounded-md px-2 py-1.5 text-xs ${
                        isActive ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-300 hover:bg-zinc-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          setSwitcherOpen(false);
                        }}
                        className="min-w-0 flex-1 truncate text-left font-medium"
                      >
                        {proj.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDuplicateProject(proj.id);
                          setSwitcherOpen(false);
                        }}
                        aria-label={`Duplicate project ${proj.name}`}
                        title="Duplicate project"
                        className="rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-700 hover:text-zinc-200"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        aria-label={`Delete project ${proj.name}`}
                        title="Delete project"
                        className="rounded p-1 text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Model Selector, History, Push to GitHub, Export ZIP, Settings */}
      <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
        <div ref={modelRef} className="relative">
          <button
            type="button"
            onClick={() => setModelOpen((prev) => !prev)}
            aria-expanded={modelOpen}
            aria-label="Select NVIDIA NIM model"
            className="flex max-w-[88px] items-center gap-1 rounded-md border border-zinc-800 bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 sm:max-w-[210px] sm:gap-1.5 sm:px-2.5 whitespace-nowrap shrink-0"
          >
            <span className="truncate">{activeModelLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          </button>

          {modelOpen && (
            <div className="absolute right-0 top-full z-40 mt-1.5 w-80 rounded-lg border border-zinc-800 bg-[#111113] p-2 shadow-2xl">
              <div className="px-2 pb-1.5 text-[11px] font-medium text-zinc-400">
                NVIDIA NIM Models
              </div>
              <div className="space-y-1">
                {NIM_MODELS.map((m) => {
                  const selected = activeProject.model === m.id && !customMode;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setCustomMode(false);
                        onSelectModel(m.id);
                        setModelOpen(false);
                      }}
                      className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
                        selected
                          ? 'bg-emerald-500/15 text-emerald-200'
                          : 'text-zinc-200 hover:bg-zinc-800/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-medium">
                        <span className="truncate">{m.label}</span>
                        <span className="shrink-0 text-[11px] text-zinc-400">{m.tag}</span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">{m.id}</p>
                    </button>
                  );
                })}

                <div className="mt-1 border-t border-zinc-800 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(true);
                      if (!customModelInput) {
                        setCustomModelInput(activeProject.model);
                      }
                    }}
                    className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                      customMode
                        ? 'bg-violet-500/15 text-violet-200'
                        : 'text-zinc-300 hover:bg-zinc-800/80'
                    }`}
                  >
                    Custom Model ID (build.nvidia.com)
                  </button>
                  {customMode && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (customModelInput.trim()) {
                          onSelectModel(customModelInput.trim());
                          setModelOpen(false);
                        }
                      }}
                      className="mt-2 flex items-center gap-1.5 px-1"
                    >
                      <input
                        type="text"
                        aria-label="Custom NVIDIA NIM model ID"
                        placeholder="org/model-name"
                        value={customModelInput}
                        onChange={(e) => setCustomModelInput(e.target.value)}
                        className="h-8 flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-2 font-mono text-xs text-zinc-100 outline-none focus:border-violet-500"
                      />
                      <button
                        type="submit"
                        className="h-8 rounded-md bg-violet-600 px-2.5 text-xs font-medium text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0"
                      >
                        Use
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* History */}
        <button
          type="button"
          onClick={onOpenHistory}
          aria-label="Version history"
          className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 sm:px-2.5 whitespace-nowrap shrink-0"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">History</span>
          {versionCount > 0 && (
            <span className="hidden tabular-nums text-zinc-500 sm:inline">({versionCount})</span>
          )}
        </button>

        {/* Push to GitHub */}
        <button
          type="button"
          onClick={onOpenGitHubModal}
          aria-label="Push to GitHub"
          className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800 sm:px-3 whitespace-nowrap shrink-0"
        >
          <Github className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Push to GitHub</span>
        </button>

        {/* Export ZIP */}
        <button
          type="button"
          onClick={onExportZip}
          aria-label="Export ZIP"
          className="flex items-center gap-1.5 rounded-md bg-emerald-500 px-2 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 sm:px-3 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Export ZIP</span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 sm:px-2.5 whitespace-nowrap shrink-0"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Settings</span>
        </button>
      </div>
    </header>
  );
}
