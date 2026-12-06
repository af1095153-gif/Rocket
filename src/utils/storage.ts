import {
  DEFAULT_THEME_CONFIG,
  type AppSettings,
  type Project,
  type ProjectFiles,
  type ProjectVersion,
} from '../types/builder';
import { createNewProject } from './projectHelpers';

const DB_NAME = 'nimforge_idb_v2';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const VERSIONS_STORE = 'versions';

const LEGACY_PROJECTS_KEY = 'nimforge_projects_v1';
const ACTIVE_PROJECT_KEY = 'nimforge_active_project_v2';
const SETTINGS_STORAGE_KEY = 'nimforge_settings_v1';

function normalizeFiles(rawFiles: unknown): ProjectFiles {
  if (!rawFiles || typeof rawFiles !== 'object') {
    return createNewProject().files;
  }
  const obj = rawFiles as Record<string, unknown>;
  // Migrate v1 { html, css, js } shape
  if ('html' in obj || 'css' in obj || 'js' in obj) {
    return {
      'index.html': typeof obj.html === 'string' ? obj.html : '',
      'styles.css': typeof obj.css === 'string' ? obj.css : '',
      'script.js': typeof obj.js === 'string' ? obj.js : '',
    };
  }
  const out: ProjectFiles = {};
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') out[k] = v;
  }
  if (!('index.html' in out)) out['index.html'] = '';
  return out;
}

function normalizeProject(raw: Project): Project {
  return {
    ...raw,
    files: normalizeFiles(raw.files),
    theme: raw.theme || { ...DEFAULT_THEME_CONFIG },
    messages: Array.isArray(raw.messages) ? raw.messages : [],
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(VERSIONS_STORE)) {
        const store = db.createObjectStore(VERSIONS_STORE, { keyPath: 'id' });
        store.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadProjectsFromIdb(): Promise<{
  projects: Project[];
  activeProjectId: string;
}> {
  const savedActiveId = localStorage.getItem(ACTIVE_PROJECT_KEY);

  try {
    const db = await openDb();
    const projects = await new Promise<Project[]>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const store = tx.objectStore(PROJECTS_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as Project[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (projects.length > 0) {
      const normalized = projects
        .map(normalizeProject)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const activeId = normalized.some((p) => p.id === savedActiveId)
        ? (savedActiveId as string)
        : normalized[0].id;
      return { projects: normalized, activeProjectId: activeId };
    }

    // Migrate legacy v1 localStorage projects if present
    const legacyRaw = localStorage.getItem(LEGACY_PROJECTS_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const migrated = parsed.map(normalizeProject);
        await saveProjectsToIdb(migrated, migrated[0].id);
        return { projects: migrated, activeProjectId: migrated[0].id };
      }
    }
  } catch {
    // Fallback if IndexedDB is blocked
  }

  const starter = createNewProject();
  await saveProjectsToIdb([starter], starter.id).catch(() => {});
  return { projects: [starter], activeProjectId: starter.id };
}

export async function saveProjectsToIdb(
  projects: Project[],
  activeProjectId: string
): Promise<void> {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, activeProjectId);
  } catch {
    // ignore
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      const store = tx.objectStore(PROJECTS_STORE);
      store.clear();
      for (const proj of projects) {
        store.put(proj);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors gracefully
  }
}

export async function saveProjectVersionToIdb(version: ProjectVersion): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VERSIONS_STORE, 'readwrite');
      const store = tx.objectStore(VERSIONS_STORE);
      store.put(version);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadProjectVersionsFromIdb(
  projectId: string
): Promise<ProjectVersion[]> {
  try {
    const db = await openDb();
    return await new Promise<ProjectVersion[]>((resolve, reject) => {
      const tx = db.transaction(VERSIONS_STORE, 'readonly');
      const store = tx.objectStore(VERSIONS_STORE);
      const index = store.index('projectId');
      const req = index.getAll(projectId);
      req.onsuccess = () => {
        const list = ((req.result as ProjectVersion[]) || []).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteVersionsForProjectIdb(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    const existing = await loadProjectVersionsFromIdb(projectId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VERSIONS_STORE, 'readwrite');
      const store = tx.objectStore(VERSIONS_STORE);
      for (const v of existing) {
        store.delete(v.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const settings = { githubToken: typeof parsed?.githubToken === 'string' ? parsed.githubToken : '' };
      if (parsed && typeof parsed === 'object' && 'nvidiaApiKey' in parsed) {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      }
      return settings;
    }
  } catch {
    // ignore
  }
  return { githubToken: '' };
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
