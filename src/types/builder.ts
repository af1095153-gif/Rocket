export type ProjectFiles = Record<string, string>;

export interface SelectedElementInfo {
  selector: string;
  tagName: string;
  snippet: string;
}

export interface ConsoleEntry {
  id: string;
  level: 'error' | 'warn';
  message: string;
  line?: number;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  rawResponse?: string;
  imageDataUrl?: string;
  selectedElement?: SelectedElementInfo;
  updatedFiles?: string[];
  statusText?: string;
  timestamp: number;
  isStreaming?: boolean;
  error?: string;
}

export interface GitHubRepoLink {
  owner: string;
  repo: string;
  url: string;
  pagesUrl?: string;
}

export interface DesignThemeConfig {
  accentColor: string;
  fontFamily: string;
  borderRadius: string;
}

export interface Project {
  id: string;
  name: string;
  model: string;
  files: ProjectFiles;
  messages: ChatMessage[];
  theme: DesignThemeConfig;
  updatedAt: number;
  githubRepo?: GitHubRepoLink;
}

export interface ProjectVersion {
  id: string;
  projectId: string;
  prompt: string;
  model: string;
  files: ProjectFiles;
  createdAt: number;
}

export interface NimModelOption {
  id: string;
  label: string;
  tag: string;
  supportsVision?: boolean;
  isCustom?: boolean;
}

export const NIM_MODELS: NimModelOption[] = [
  {
    id: 'moonshotai/kimi-k3.1-pro',
    label: 'Kimi K3.1 Pro',
    tag: 'Best for full websites & screenshots',
  },
  {
    id: 'minimaxai/minimax-m3.1-flash',
    label: 'MiniMax M3.1 Flash',
    tag: 'Fast coding',
  },
  {
    id: 'mistralai/mistral-large-4',
    label: 'Mistral Large 4',
    tag: 'General reasoning',
  },
  {
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    label: 'Nemotron 3.5 Super VL',
    tag: 'Vision + Coding',
    supportsVision: true,
  },
  {
    id: 'deepseek-ai/deepseek-r1',
    label: 'DeepSeek R1',
    tag: 'Reasoning',
  },
  {
    id: 'qwen/qwen2.5-coder-32b-instruct',
    label: 'Qwen 2.5 Coder 32B',
    tag: 'Code generation',
  },
];

export const VISION_MODEL_ID = 'nvidia/nemotron-3.5-super-vl-120b-a12b';

export interface AppSettings {
  githubToken: string;
}

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';
export type WorkspaceTab = 'preview' | 'code' | 'theme';

export const DEFAULT_THEME_CONFIG: DesignThemeConfig = {
  accentColor: '#10b981',
  fontFamily: 'Inter',
  borderRadius: '10px',
};
