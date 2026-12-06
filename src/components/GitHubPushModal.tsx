import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import type { Project } from '../types/builder';
import {
  createGitHubRepo,
  enableGitHubPages,
  getGitHubUser,
  listGitHubRepos,
  upsertGitHubFile,
  type GitHubRepoSummary,
  type GitHubUser,
} from '../utils/githubApi';
import { generateProjectReadme, sanitizeSlug } from '../utils/projectHelpers';

interface GitHubPushModalProps {
  isOpen: boolean;
  githubToken: string;
  project: Project;
  onClose: () => void;
  onOpenSettings: () => void;
  onPushSuccess: (repoInfo: { owner: string; repo: string; url: string; pagesUrl?: string }) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function GitHubPushModal({
  isOpen,
  githubToken,
  project,
  onClose,
  onOpenSettings,
  onPushSuccess,
  onNotify,
}: GitHubPushModalProps) {
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [ghUser, setGhUser] = useState<GitHubUser | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);

  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [repoName, setRepoName] = useState(sanitizeSlug(project.name));
  const [description, setDescription] = useState(`Built with NimForge Studio (${project.model})`);
  const [isPrivate, setIsPrivate] = useState(false);

  const [selectedExistingRepo, setSelectedExistingRepo] = useState('');
  const [branch, setBranch] = useState('main');
  const [commitMessage, setCommitMessage] = useState(`Update ${project.name} via NimForge Studio`);
  const [enablePages, setEnablePages] = useState(true);

  const [isPushing, setIsPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState('');
  const [result, setResult] = useState<{ repoUrl: string; pagesUrl?: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setResult(null);
    setAuthError(null);
    setRepoName(project.githubRepo?.repo || sanitizeSlug(project.name));
    setCommitMessage(`Deploy ${project.name} via NimForge Studio`);

    if (!githubToken.trim()) {
      setGhUser(null);
      setRepos([]);
      return;
    }

    let cancelled = false;
    setLoadingAuth(true);

    Promise.all([getGitHubUser(githubToken), listGitHubRepos(githubToken)])
      .then(([user, userRepos]) => {
        if (cancelled) return;
        setGhUser(user);
        setRepos(userRepos);
        if (userRepos.length > 0) {
          const matching = project.githubRepo
            ? userRepos.find((r) => r.name === project.githubRepo?.repo)
            : userRepos[0];
          const chosen = matching || userRepos[0];
          setSelectedExistingRepo(chosen.name);
          setBranch(chosen.default_branch || 'main');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to authenticate with GitHub.';
        setAuthError(msg);
        onNotify('error', msg);
      })
      .finally(() => {
        if (!cancelled) setLoadingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, githubToken, project.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPushing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPushing, onClose]);

  if (!isOpen) return null;

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ghUser) return;

    setIsPushing(true);
    setResult(null);

    try {
      let targetOwner = ghUser.login;
      let targetRepo = selectedExistingRepo;
      let targetBranch = branch.trim() || 'main';
      let repoUrl = `https://github.com/${targetOwner}/${targetRepo}`;

      if (mode === 'new') {
        const cleanName = sanitizeSlug(repoName);
        setPushStatus(`Creating repository ${cleanName}...`);
        const created = await createGitHubRepo(githubToken, {
          name: cleanName,
          description,
          isPrivate,
        });
        targetRepo = created.name;
        targetBranch = created.default_branch || 'main';
        repoUrl = created.html_url;
      } else {
        if (!targetRepo) {
          throw new Error('Select an existing repository to push to.');
        }
        const matched = repos.find((r) => r.name === targetRepo);
        if (matched) {
          repoUrl = matched.html_url;
        }
      }

      const filesToCommit: Array<{ path: string; content: string }> = [
        ...Object.entries(project.files).map(([filePath, content]) => ({
          path: filePath,
          content,
        })),
        { path: 'README.md', content: generateProjectReadme(project) },
      ];

      for (const file of filesToCommit) {
        setPushStatus(`Pushing ${file.path}...`);
        await upsertGitHubFile(githubToken, {
          owner: targetOwner,
          repo: targetRepo,
          path: file.path,
          content: file.content,
          message: commitMessage.trim() || 'Update website files',
          branch: targetBranch,
        });
      }

      let pagesUrl: string | undefined;
      if (enablePages) {
        setPushStatus('Enabling GitHub Pages...');
        try {
          pagesUrl = await enableGitHubPages(githubToken, targetOwner, targetRepo, targetBranch);
        } catch (pagesErr) {
          const pagesMsg =
            pagesErr instanceof Error ? pagesErr.message : 'GitHub Pages activation requires public repo or Pro plan.';
          onNotify('info', pagesMsg);
        }
      }

      setResult({ repoUrl, pagesUrl });
      onPushSuccess({
        owner: targetOwner,
        repo: targetRepo,
        url: repoUrl,
        pagesUrl,
      });
      onNotify('success', `Pushed ${targetOwner}/${targetRepo} to GitHub.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to push files to GitHub.';
      onNotify('error', msg);
    } finally {
      setIsPushing(false);
      setPushStatus('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={() => !isPushing && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="github-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#18181b] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Github className="h-4 w-4 text-zinc-100" />
            <h2 id="github-modal-title" className="text-sm font-semibold text-zinc-100">
              Push to GitHub
            </h2>
          </div>
          <button
            type="button"
            disabled={isPushing}
            onClick={onClose}
            aria-label="Close GitHub modal"
            className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {!githubToken.trim() ? (
            <div className="space-y-4 text-xs text-zinc-300">
              <p className="leading-relaxed text-zinc-400">
                Connect a free GitHub Personal Access Token (classic <code className="text-zinc-200">repo</code> scope) in Settings to create repositories, commit files, and deploy to GitHub Pages.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  Open Settings
                </button>
              </div>
            </div>
          ) : loadingAuth ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              <span>Verifying GitHub account...</span>
            </div>
          ) : authError ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-red-200">
                {authError}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  Update Token
                </button>
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
                <div className="flex items-center gap-2 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Files committed to GitHub</span>
                </div>
                <p className="mt-1.5 text-zinc-300">
                  Committed <code className="text-zinc-100">index.html</code>,{' '}
                  <code className="text-zinc-100">styles.css</code>,{' '}
                  <code className="text-zinc-100">script.js</code>, and{' '}
                  <code className="text-zinc-100">README.md</code>.
                </p>

                <div className="mt-3 space-y-2">
                  <a
                    href={result.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-md border border-zinc-700 bg-[#09090b] px-3 py-2 font-medium text-zinc-100 hover:border-zinc-500"
                  >
                    <span>View Repository</span>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                  </a>

                  {result.pagesUrl && (
                    <a
                      href={result.pagesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-md border border-emerald-500/40 bg-[#09090b] px-3 py-2 font-medium text-emerald-300 hover:border-emerald-400"
                    >
                      <span className="truncate">{result.pagesUrl}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  )}
                </div>
                {result.pagesUrl && (
                  <p className="mt-2 text-[11px] text-zinc-400">
                    GitHub Pages builds in roughly 30–60 seconds on first deployment.
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePush} className="space-y-4">
              {ghUser && (
                <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={ghUser.avatar_url}
                      alt={ghUser.login}
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 rounded-full"
                    />
                    <span className="font-medium text-zinc-200">@{ghUser.login}</span>
                  </div>
                  <span className="text-[11px] text-emerald-400">Authenticated</span>
                </div>
              )}

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-800 bg-[#09090b] p-1">
                <button
                  type="button"
                  onClick={() => setMode('new')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'new' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Create New Repository
                </button>
                <button
                  type="button"
                  onClick={() => setMode('existing')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'existing'
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Push to Existing
                </button>
              </div>

              {mode === 'new' ? (
                <>
                  <div>
                    <label htmlFor="gh-repo-name" className="text-xs font-medium text-zinc-300">
                      Repository Name
                    </label>
                    <input
                      id="gh-repo-name"
                      type="text"
                      required
                      value={repoName}
                      onChange={(e) => setRepoName(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="gh-repo-desc" className="text-xs font-medium text-zinc-300">
                      Description
                    </label>
                    <input
                      id="gh-repo-desc"
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] px-3 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                      <input
                        type="radio"
                        name="visibility"
                        checked={!isPrivate}
                        onChange={() => setIsPrivate(false)}
                        className="accent-emerald-500"
                      />
                      <Globe className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Public</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                      <input
                        type="radio"
                        name="visibility"
                        checked={isPrivate}
                        onChange={() => setIsPrivate(true)}
                        className="accent-emerald-500"
                      />
                      <Lock className="h-3.5 w-3.5 text-zinc-400" />
                      <span>Private</span>
                    </label>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label htmlFor="gh-existing-repo" className="text-xs font-medium text-zinc-300">
                      Repository
                    </label>
                    <select
                      id="gh-existing-repo"
                      value={selectedExistingRepo}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedExistingRepo(val);
                        const found = repos.find((r) => r.name === val);
                        if (found?.default_branch) setBranch(found.default_branch);
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] px-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    >
                      {repos.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="gh-branch" className="text-xs font-medium text-zinc-300">
                      Branch
                    </label>
                    <input
                      id="gh-branch"
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="gh-commit-msg" className="text-xs font-medium text-zinc-300">
                  Commit Message
                </label>
                <input
                  id="gh-commit-msg"
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] px-3 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={enablePages}
                  onChange={(e) => setEnablePages(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                <span>Enable GitHub Pages (free hosting on main branch)</span>
              </label>

              <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
                <span className="text-[11px] text-zinc-400">{pushStatus}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPushing}
                    onClick={onClose}
                    className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPushing}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {isPushing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{isPushing ? 'Pushing...' : 'Push & Deploy'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
