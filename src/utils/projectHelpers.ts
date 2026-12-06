import { DEFAULT_STARTER_FILES } from '../data/starters';
import {
  DEFAULT_THEME_CONFIG,
  NIM_MODELS,
  type DesignThemeConfig,
  type Project,
  type ProjectFiles,
  type ProjectVersion,
} from '../types/builder';
import { buildThemeStyleCss, getGoogleFontUrl } from './codeParser';

export function createId(prefix = 'proj'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeSlug(input: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'nimforge-website';
}

export function createNewProject(
  name = 'Kinetix Cloud Landing',
  model = NIM_MODELS[0].id,
  files: ProjectFiles = { ...DEFAULT_STARTER_FILES }
): Project {
  return {
    id: createId('proj'),
    name,
    model,
    files,
    messages: [],
    theme: { ...DEFAULT_THEME_CONFIG },
    updatedAt: Date.now(),
  };
}

export function duplicateProjectInList(projects: Project[], id: string): {
  projects: Project[];
  duplicated: Project | null;
} {
  const source = projects.find((p) => p.id === id);
  if (!source) return { projects, duplicated: null };

  const copy: Project = {
    ...source,
    id: createId('proj'),
    name: `${source.name} (Copy)`,
    files: { ...source.files },
    messages: source.messages.map((m) => ({ ...m })),
    theme: { ...source.theme },
    githubRepo: undefined,
    updatedAt: Date.now(),
  };

  return {
    projects: [copy, ...projects],
    duplicated: copy,
  };
}

export function renameProjectInList(projects: Project[], id: string, nextName: string): Project[] {
  const trimmed = nextName.trim();
  if (!trimmed) return projects;
  return projects.map((p) => (p.id === id ? { ...p, name: trimmed, updatedAt: Date.now() } : p));
}

export function deleteProjectFromList(
  projects: Project[],
  id: string,
  activeId: string
): { projects: Project[]; nextActiveId: string } {
  const filtered = projects.filter((p) => p.id !== id);
  if (filtered.length === 0) {
    const fallback = createNewProject('Untitled Website');
    return { projects: [fallback], nextActiveId: fallback.id };
  }
  const nextActiveId = activeId === id ? filtered[0].id : activeId;
  return { projects: filtered, nextActiveId };
}

export function updateProjectFileInList(
  projects: Project[],
  projectId: string,
  filename: string,
  content: string
): Project[] {
  return projects.map((p) =>
    p.id === projectId
      ? {
          ...p,
          files: {
            ...p.files,
            [filename]: content,
          },
          updatedAt: Date.now(),
        }
      : p
  );
}

export function deleteProjectFileInList(
  projects: Project[],
  projectId: string,
  filename: string
): Project[] {
  if (filename === 'index.html') return projects;
  return projects.map((p) => {
    if (p.id !== projectId) return p;
    const nextFiles = { ...p.files };
    delete nextFiles[filename];
    return {
      ...p,
      files: nextFiles,
      updatedAt: Date.now(),
    };
  });
}

export function bakeThemeIntoFiles(
  files: ProjectFiles,
  theme: DesignThemeConfig
): ProjectFiles {
  const next = { ...files };
  const themeBlockStart = '/* nimforge-theme-start */';
  const themeBlockEnd = '/* nimforge-theme-end */';
  const bakedCss = `${themeBlockStart}\n${buildThemeStyleCss(theme)}\n${themeBlockEnd}`;

  const existingCss = next['styles.css'] || '';
  const blockRe = /\/\* nimforge-theme-start \*\/[\s\S]*?\/\* nimforge-theme-end \*\//;
  next['styles.css'] = blockRe.test(existingCss)
    ? existingCss.replace(blockRe, bakedCss)
    : `${bakedCss}\n\n${existingCss}`.trim();

  const fontHref = getGoogleFontUrl(theme.fontFamily);
  const fontLinkTag = `<link rel="stylesheet" href="${fontHref}" data-nimforge-font="true" />`;

  for (const [name, content] of Object.entries(next)) {
    if (!name.endsWith('.html')) continue;
    let html = content.replace(/<link[^>]*data-nimforge-font="true"[^>]*>\s*/gi, '');
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, `  ${fontLinkTag}\n  </head>`);
    }
    next[name] = html;
  }

  return next;
}

export function createProjectCheckpoint(
  project: Project,
  prompt: string
): ProjectVersion {
  return {
    id: createId('ver'),
    projectId: project.id,
    prompt: prompt.slice(0, 140) || 'Manual Checkpoint',
    model: project.model,
    files: { ...project.files },
    createdAt: Date.now(),
  };
}

export function generateProjectReadme(project: Project): string {
  const fileList = Object.keys(project.files)
    .map((f) => `- \`${f}\``)
    .join('\n');

  return `# ${project.name}

Generated with **NimForge Studio** using NVIDIA NIM (\`${project.model}\`).

## Included Files

${fileList}

## Local Preview

Open \`index.html\` directly in any modern browser, or serve the folder locally:

\`\`\`bash
npx serve .
\`\`\`
`;
}
