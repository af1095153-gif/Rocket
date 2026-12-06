import { useEffect, useState } from 'react';
import { ExternalLink, Eye, EyeOff, KeyRound, X } from 'lucide-react';
import type { AppSettings } from '../types/builder';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const [githubToken, setGithubToken] = useState(settings.githubToken);
  const [showGhToken, setShowGhToken] = useState(false);

  useEffect(() => {
    if (isOpen) setGithubToken(settings.githubToken);
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#18181b] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h2 id="settings-modal-title" className="text-sm font-semibold text-zinc-100">
              GitHub Integration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ githubToken: githubToken.trim() });
            onClose();
          }}
          className="space-y-5 p-5"
        >
          {/* GitHub PAT */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="github-token-input"
                className="text-xs font-medium text-zinc-200"
              >
                GitHub Personal Access Token (Classic)
              </label>
              <a
                href="https://github.com/settings/tokens/new?scopes=repo&description=NimForge%20Studio"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
              >
                <span>Generate token on GitHub</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="relative mt-1.5">
              <input
                id="github-token-input"
                type={showGhToken ? 'text' : 'password'}
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="ghp_..."
                className="h-9 w-full rounded-lg border border-zinc-700 bg-[#09090b] pl-3 pr-9 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowGhToken((v) => !v)}
                aria-label={showGhToken ? 'Hide GitHub token' : 'Show GitHub token'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
              >
                {showGhToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-zinc-400">
              <li>
                Open GitHub Tokens above and choose <strong className="text-zinc-200">Tokens (classic)</strong> with the{' '}
                <code className="text-zinc-300">repo</code> scope enabled.
              </li>
              <li>
                Click <strong className="text-zinc-200">Generate token</strong>, copy it, and paste it here (saved only in <code className="text-zinc-300">localStorage</code>).
              </li>
            </ol>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
