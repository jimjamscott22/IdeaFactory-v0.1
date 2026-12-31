import React from 'react';
import type { GeminiModelOption } from '../lib/models';

export type ModelPickerAccent = 'emerald' | 'cyan' | 'purple';

interface GeminiModelPickerProps {
  value: string;
  onChange: (modelId: string) => void;
  options: readonly GeminiModelOption[];
  accent?: ModelPickerAccent;
  boxed?: boolean;
  label?: string;
}

const FOCUS_RING_CLASS: Record<ModelPickerAccent, string> = {
  emerald: 'focus:ring-emerald-400',
  cyan: 'focus:ring-cyan-400',
  purple: 'focus:ring-purple-400',
};

export const GeminiModelPicker: React.FC<GeminiModelPickerProps> = ({
  value,
  onChange,
  options,
  accent = 'emerald',
  boxed = false,
  label = 'Model:',
}) => {
  const ringClass = FOCUS_RING_CLASS[accent];

  if (boxed) {
    return (
      <label className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-1.5 rounded-xl text-xs">
        <span className="text-slate-400 text-[11px] font-mono pl-1 whitespace-nowrap">{label}</span>
        <select
          aria-label="Gemini model"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`bg-slate-950 text-slate-200 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono focus:outline-none focus:ring-1 ${ringClass}`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
      <span className="whitespace-nowrap">{label}</span>
      <select
        aria-label="Gemini model"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`bg-slate-950 text-slate-200 border border-slate-800 rounded px-2 py-0.5 text-xs font-mono focus:outline-none focus:ring-1 ${ringClass}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
};
