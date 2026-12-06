import { useState } from 'react';
import { X } from 'lucide-react';
import type { NimModelOption } from '../types/builder';

interface AddCustomModelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (model: NimModelOption) => void;
}

export function AddCustomModelModal({ isOpen, onClose, onSave }: AddCustomModelModalProps) {
  const [label, setLabel] = useState('');
  const [id, setId] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://integrate.api.nvidia.com/v1');
  const [apiKey, setApiKey] = useState('');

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
      baseUrl: baseUrl.trim() || 'https://integrate.api.nvidia.com/v1',
      apiKey: apiKey.trim(),
      isCustom: true,
    });
    setLabel('');
    setId('');
    setBaseUrl('https://integrate.api.nvidia.com/v1');
    setApiKey('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="add-model-title" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-lg rounded-xl border border-zinc-700 bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 id="add-model-title" className="text-base font-semibold text-zinc-100">Add a custom model</h2>
            <p className="mt-1 text-xs text-zinc-400">Add a model from NVIDIA NIM or any OpenAI-compatible provider.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={save} className="space-y-4 p-5">
          <label className="block text-xs font-medium text-zinc-200">Display name
            <input required maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="DeepSeek V3 or My Custom Model" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm text-zinc-100 outline-none focus:border-emerald-500" />
          </label>
          <label className="block text-xs font-medium text-zinc-200">Model ID
            <input required maxLength={160} value={id} onChange={(event) => setId(event.target.value)} placeholder="deepseek-ai/deepseek-r1" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
            <span className="mt-1 block font-normal leading-relaxed text-zinc-400">Copy the exact model ID from build.nvidia.com, e.g., <code>deepseek-ai/deepseek-r1</code>.</span>
          </label>
          <label className="block text-xs font-medium text-zinc-200">Provider Base URL <span className="font-normal text-zinc-500">(optional)</span>
            <input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://integrate.api.nvidia.com/v1" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
          </label>
          <label className="block text-xs font-medium text-zinc-200">Custom API Key <span className="font-normal text-zinc-500">(optional)</span>
            <input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Leave blank to use the key in Settings or Vercel" className="mt-1.5 h-10 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500" />
            <span className="mt-1 block font-normal leading-relaxed text-zinc-400">Saved in this browser with the model. Use only on a trusted device.</span>
          </label>
          <div className="flex justify-end gap-2 border-t border-zinc-800 pt-4">
            <button type="button" onClick={onClose} className="rounded-md border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800">Cancel</button>
            <button type="submit" className="rounded-md bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400">Save model</button>
          </div>
        </form>
      </section>
    </div>
  );
}
