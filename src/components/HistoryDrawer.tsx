import { useEffect } from 'react';
import { BookmarkPlus, Clock, RotateCcw, X } from 'lucide-react';
import type { ProjectVersion } from '../types/builder';

interface HistoryDrawerProps {
  isOpen: boolean;
  versions: ProjectVersion[];
  onClose: () => void;
  onSaveCheckpoint: () => void;
  onRestoreVersion: (version: ProjectVersion) => void;
}

export function HistoryDrawer({
  isOpen,
  versions,
  onClose,
  onSaveCheckpoint,
  onRestoreVersion,
}: HistoryDrawerProps) {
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
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-drawer-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-zinc-800 bg-[#111113] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-emerald-400" />
            <h2 id="history-drawer-title" className="text-sm font-semibold text-zinc-100">
              Version History
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveCheckpoint}
              className="flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-emerald-400" />
              <span>Save Checkpoint</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close history drawer"
              className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {versions.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-[#09090b] p-5 text-center">
              <p className="text-xs font-medium text-zinc-200">No checkpoints saved yet</p>
              <p className="mt-1.5 text-xs text-zinc-400">
                Snapshots are saved automatically after each AI generation, or click Save Checkpoint above.
              </p>
            </div>
          ) : (
            versions.map((ver, idx) => {
              const dateStr = new Date(ver.createdAt).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });
              const fileCount = Object.keys(ver.files).length;
              return (
                <div
                  key={ver.id}
                  className="rounded-lg border border-zinc-800 bg-[#09090b] p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
                        <span>{dateStr}</span>
                        <span aria-hidden="true">·</span>
                        <span>{fileCount} files</span>
                        {idx === 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400">Latest</span>
                          </>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs font-medium text-zinc-100">
                        {ver.prompt}
                      </p>
                      <p className="mt-1 truncate font-mono text-[11px] text-zinc-500">
                        {ver.model}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreVersion(ver)}
                      className="flex items-center gap-1 rounded-md border border-zinc-700 bg-[#111113] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-emerald-500/50 hover:text-emerald-300 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restore</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
