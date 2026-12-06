const GITHUB_API_BASE = 'https://api.github.com';

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  html_url: string;
}

export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function parseGitHubError(res: Response, fallback: string): Promise<string> {
  if (res.status === 401) {
    return 'Invalid or expired GitHub Personal Access Token.';
  }
  if (res.status === 403) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      return 'GitHub API rate limit reached. Please wait a few minutes and try again.';
    }
    return 'GitHub token lacks required permissions (ensure classic PAT has "repo" scope).';
  }
  try {
    const data = await res.json();
    if (res.status === 422 && Array.isArray(data?.errors)) {
      const firstErr = data.errors[0];
      if (firstErr?.message?.includes('name already exists')) {
        return 'A repository with that name already exists on your GitHub account.';
      }
      if (firstErr?.message) {
        return firstErr.message;
      }
    }
    if (typeof data?.message === 'string') {
      return data.message;
    }
  } catch {
    // ignore JSON parse failure
  }
  return `${fallback} (HTTP ${res.status})`;
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function getGitHubUser(token: string): Promise<GitHubUser> {
  const res = await fetch(`${GITHUB_API_BASE}/user`, {
    headers: githubHeaders(token),
  });
  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to authenticate with GitHub'));
  }
  return res.json();
}

export async function listGitHubRepos(token: string): Promise<GitHubRepoSummary[]> {
  const res = await fetch(`${GITHUB_API_BASE}/user/repos?sort=updated&per_page=50&affiliation=owner`, {
    headers: githubHeaders(token),
  });
  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to fetch repositories'));
  }
  return res.json();
}

export async function createGitHubRepo(
  token: string,
  options: { name: string; description: string; isPrivate: boolean }
): Promise<GitHubRepoSummary> {
  const res = await fetch(`${GITHUB_API_BASE}/user/repos`, {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: options.name.trim(),
      description: options.description.trim(),
      private: options.isPrivate,
      auto_init: false,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseGitHubError(res, 'Failed to create repository'));
  }
  return res.json();
}

export async function upsertGitHubFile(
  token: string,
  params: {
    owner: string;
    repo: string;
    path: string;
    content: string;
    message: string;
    branch?: string;
  }
): Promise<void> {
  const branch = params.branch || 'main';
  const encodedPath = params.path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(
    params.repo
  )}/contents/${encodedPath}`;

  let existingSha: string | undefined;
  const checkRes = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, {
    headers: githubHeaders(token),
  });
  if (checkRes.ok) {
    const existingData = await checkRes.json();
    if (typeof existingData?.sha === 'string') {
      existingSha = existingData.sha;
    }
  }

  const putRes = await fetch(url, {
    method: 'PUT',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: params.message,
      content: encodeBase64Utf8(params.content),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    throw new Error(await parseGitHubError(putRes, `Failed to push ${params.path}`));
  }
}

export async function enableGitHubPages(
  token: string,
  owner: string,
  repo: string,
  branch = 'main'
): Promise<string> {
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      source: {
        branch,
        path: '/',
      },
    }),
  });

  const expectedPagesUrl = `https://${owner}.github.io/${repo}/`;

  if (res.ok) {
    const data = await res.json().catch(() => null);
    return data?.html_url || expectedPagesUrl;
  }

  // 409 means GitHub Pages is already enabled on this repository
  if (res.status === 409) {
    const existingRes = await fetch(url, { headers: githubHeaders(token) });
    if (existingRes.ok) {
      const existingData = await existingRes.json().catch(() => null);
      if (existingData?.html_url) return existingData.html_url;
    }
    return expectedPagesUrl;
  }

  throw new Error(await parseGitHubError(res, 'Repository pushed, but enabling GitHub Pages failed'));
}
