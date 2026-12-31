import React, { useState } from 'react';
import { Check, Cpu, Pencil, RefreshCw, X } from 'lucide-react';
import {
  formatLmStudioModelLabel,
  LMSTUDIO_AUTO_MODEL,
  type LmStudioModelInfo,
} from '../lib/models';
import type { ModelPickerAccent } from './GeminiModelPicker';

export interface LmStudioPickerState {
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  models: LmStudioModelInfo[];
  defaultModel?: string;
  reachable: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
}

interface LmStudioModelPickerProps {
  lmStudio: LmStudioPickerState;
  onBeforeChange?: () => void;
  variant?: 'toolbar' | 'navbar';
  accent?: ModelPickerAccent;
  boxed?: boolean;
}

const FOCUS_RING_CLASS: Record<ModelPickerAccent, string> = {
  emerald: 'focus:ring-emerald-400',
  cyan: 'focus:ring-cyan-400',
  purple: 'focus:ring-purple-400',
};

export const LmStudioModelPicker: React.FC<LmStudioModelPickerProps> = ({
  lmStudio,
  onBeforeChange,
  variant = 'toolbar',
  accent = 'cyan',
  boxed = false,
}) => {
  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState('');

  const {
    selectedModel,
    onSelectModel,
    models,
    defaultModel,
    reachable,
    isRefreshing,
    onRefresh,
  } = lmStudio;

  const loadedModels = models.filter((m) => m.state === 'loaded');
  const otherModels = models.filter((m) => m.state !== 'loaded');
  const hasSelectedInList =
    !selectedModel || models.some((m) => m.id === selectedModel);

  const autoOptionLabel = defaultModel
    ? `Auto (${defaultModel})`
    : reachable
      ? 'Auto (Loaded model)'
      : 'Auto (LM Studio offline)';

  const ringClass = FOCUS_RING_CLASS[accent];

  const commitModel = (nextModel: string) => {
    onBeforeChange?.();
    onSelectModel(nextModel);
  };

  const openCustomEditor = () => {
    setCustomDraft(selectedModel);
    setIsEditingCustom(true);
  };

  const applyCustomModel = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = customDraft.trim();
    commitModel(cleaned || LMSTUDIO_AUTO_MODEL);
    setIsEditingCustom(false);
  };

  const cancelCustomEditor = () => {
    setIsEditingCustom(false);
    setCustomDraft('');
  };

  const statusDotClass = reachable
    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]'
    : 'bg-amber-400';

  const statusTitle = reachable
    ? `LM Studio connected (${models.length} ${models.length === 1 ? 'model' : 'models'} available)`
    : 'LM Studio server not reachable. Start the local server in LM Studio and click refresh.';

  if (variant === 'navbar') {
    return (
      <div
        className="flex items-center gap-1.5 bg-slate-900 border border-cyan-500/30 rounded-lg px-2 py-1 text-xs"
        title={statusTitle}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass}`} />
        <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0 hidden sm:block" />
        <select
          aria-label="LM Studio model switcher"
          value={selectedModel}
          onChange={(e) => commitModel(e.target.value)}
          className="bg-slate-950 text-slate-200 border border-slate-800 rounded px-2 py-0.5 text-[11px] font-mono max-w-[140px] sm:max-w-[190px] truncate focus:outline-none focus:ring-1 focus:ring-cyan-400"
        >
          <option value={LMSTUDIO_AUTO_MODEL}>{autoOptionLabel}</option>
          {loadedModels.length > 0 && (
            <optgroup label="Loaded in LM Studio">
              {loadedModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {formatLmStudioModelLabel(m)}
                </option>
              ))}
            </optgroup>
          )}
          {otherModels.length > 0 && (
            <optgroup
              label={
                loadedModels.length > 0
                  ? 'Downloaded in LM Studio'
                  : 'Available in LM Studio'
              }
            >
              {otherModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {formatLmStudioModelLabel(m)}
                </option>
              ))}
            </optgroup>
          )}
          {!hasSelectedInList && selectedModel && (
            <optgroup label="Custom Model ID">
              <option value={selectedModel}>{selectedModel} (Custom)</option>
            </optgroup>
          )}
        </select>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Refresh LM Studio models"
          aria-label="Refresh LM Studio models"
          className="p-1 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800 disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
        >
          <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    );
  }

  const containerClass = boxed
    ? 'flex flex-wrap items-center gap-1.5 bg-slate-900 border border-cyan-500/30 p-1.5 rounded-xl text-xs'
    : 'flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-400';

  const selectClass = boxed
    ? `bg-slate-950 text-slate-200 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono max-w-[240px] truncate focus:outline-none focus:ring-1 ${ringClass}`
    : `bg-slate-950 text-slate-200 border border-slate-800 rounded px-2 py-0.5 text-xs font-mono max-w-[220px] truncate focus:outline-none focus:ring-1 ${ringClass}`;

  return (
    <div className={containerClass}>
      <span
        className="inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-300 pl-0.5 whitespace-nowrap"
        title={statusTitle}
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDotClass}`} />
        <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
        <span>LM Studio:</span>
      </span>

      {isEditingCustom ? (
        <form onSubmit={applyCustomModel} className="inline-flex items-center gap-1">
          <input
            type="text"
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                cancelCustomEditor();
              }
            }}
            placeholder="e.g. qwen2.5-coder-14b"
            aria-label="Custom LM Studio model ID"
            autoFocus
            className={`bg-slate-950 text-slate-100 placeholder-slate-500 border border-cyan-500/50 rounded px-2 py-0.5 text-xs font-mono w-44 focus:outline-none focus:ring-1 ${ringClass}`}
          />
          <button
            type="submit"
            title="Apply custom model ID (leave blank for Auto)"
            aria-label="Apply custom model ID"
            className="p-1 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/25 transition-colors"
          >
            <Check className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={cancelCustomEditor}
            title="Cancel"
            aria-label="Cancel custom model ID"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </form>
      ) : (
        <>
          <select
            aria-label="LM Studio model"
            value={selectedModel}
            onChange={(e) => commitModel(e.target.value)}
            className={selectClass}
          >
            <option value={LMSTUDIO_AUTO_MODEL}>{autoOptionLabel}</option>
            {loadedModels.length > 0 && (
              <optgroup label="Loaded in LM Studio">
                {loadedModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {formatLmStudioModelLabel(m)}
                  </option>
                ))}
              </optgroup>
            )}
            {otherModels.length > 0 && (
              <optgroup
                label={
                  loadedModels.length > 0
                    ? 'Downloaded in LM Studio'
                    : 'Available in LM Studio'
                }
              >
                {otherModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {formatLmStudioModelLabel(m)}
                  </option>
                ))}
              </optgroup>
            )}
            {!hasSelectedInList && selectedModel && (
              <optgroup label="Custom Model ID">
                <option value={selectedModel}>{selectedModel} (Custom)</option>
              </optgroup>
            )}
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh available models from LM Studio"
            aria-label="Refresh LM Studio models"
            className="p-1 rounded border border-slate-800 bg-slate-950 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40 disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openCustomEditor}
            title="Enter a custom LM Studio model ID"
            aria-label="Enter custom LM Studio model ID"
            className="p-1 rounded border border-slate-800 bg-slate-950 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          >
            <Pencil className="w-3 h-3" />
          </button>
        </>
      )}
    </div>
  );
};
