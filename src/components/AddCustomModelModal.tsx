import { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import type { NimModelOption } from '../types/builder';

const DEFAULT_BASE_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';

interface AddCustomModelModalProps {
  isOpen: boolean;
  model?: NimModelOption | null;
  onClose: () => void;
  onSave: (model: NimModelOption, previousId?: string) => void;
}

export function AddCustomModelModal({ isOpen, model, onClose, onSave }: AddCustomModelModalProps) {
  const [label, setLabel] = useState('');
  const [id, setId] = useState('');
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [apiKey, setApiKey] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLabel(model?.label ?? '');
    setId(model?.id ?? '');
    setBaseUrl(model?.baseUrl || DEFAULT_BASE_URL);
    setApiKey(model?.apiKey ?? '');
  }, [isOpen, model]);

  if (!isOpen) return null;

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = label.trim();
    const modelId = id.trim();
    if (!name || !modelId) return;
    onSave({
      label: name,
      id: modelId,
      tag: 'Custom model',
      baseUrl: baseUrl.trim() || DEFAULT_BASE_URL,
      apiKey: apiKey.trim(),
      isCustom: true,
    }, model?.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="add-model-title" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 id="add-model-title" className="text-base font-semibold text-zinc-100">{model ? 'Edit model' : 'Add a model'}</h2>
            <p className="mt-1 text-xs text-zinc-400">Connect any NVIDIA NIM or OpenAI-compatible model.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={save} className="space-y-4 p-5">
          <label className="block text-xs font-medium text-zinc-200">Model Name
            <input required maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="DeepSeek R1" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-emerald-500" />
          </label>
          <label className="block text-xs font-medium text-zinc-200">Model ID
            <input required maxLength={160} pattern="[a-zA-Z0-9._:/-]+" value={id} onChange={(event) => setId(event.target.value)} placeholder="deepseek-ai/deepseek-r1" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
            <span className="mt-1 block font-normal leading-relaxed text-zinc-400">Paste the exact ID from build.nvidia.com, e.g. <code>deepseek-ai/deepseek-r1</code>.</span>
          </label>
          <label className="block text-xs font-medium text-zinc-200">Base URL <span className="font-normal text-zinc-500">(optional)</span>
            <input type="url" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder={DEFAULT_BASE_URL} className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
            <span className="mt-1 block font-normal leading-relaxed text-zinc-400">Defaults to NVIDIA NIM. Compatible providers may use their chat completions URL.</span>
          </label>
          <label className="block text-xs font-medium text-zinc-200">API Key <span className="font-normal text-zinc-500">(optional)</span>
            <input type="password" autoComplete="new-password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Uses your Settings or Vercel key if blank" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
            <span className="mt-1 block font-normal leading-relaxed text-zinc-400">Saved with this model in this browser. Use only on a trusted device.</span>
          </label>
          <div className="flex justify-end gap-2 border-t border-zinc-800 pt-4">
            <button type="button" onClick={onClose} className="rounded-md border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-2 rounded-md bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">{model && <Pencil className="h-3.5 w-3.5" />}{model ? 'Save changes' : 'Save model'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
