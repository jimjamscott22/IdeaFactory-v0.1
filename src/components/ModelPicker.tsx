import React from 'react';
import type { ActiveLlmProvider, GeminiModelOption } from '../lib/models';
import { GeminiModelPicker, type ModelPickerAccent } from './GeminiModelPicker';
import { LmStudioModelPicker, type LmStudioPickerState } from './LmStudioModelPicker';

interface ModelPickerProps {
  provider: ActiveLlmProvider;
  geminiModel: string;
  onChangeGeminiModel: (modelId: string) => void;
  geminiOptions: readonly GeminiModelOption[];
  lmStudio: LmStudioPickerState;
  onBeforeLmStudioChange?: () => void;
  accent?: ModelPickerAccent;
  boxed?: boolean;
}

/**
 * Renders the dedicated LM Studio model switcher when LM Studio is active,
 * completely separated from the Gemini model picker used in Gemini/demo mode.
 */
export const ModelPicker: React.FC<ModelPickerProps> = ({
  provider,
  geminiModel,
  onChangeGeminiModel,
  geminiOptions,
  lmStudio,
  onBeforeLmStudioChange,
  accent = 'emerald',
  boxed = false,
}) => {
  if (provider === 'lmstudio') {
    return (
      <LmStudioModelPicker
        lmStudio={lmStudio}
        onBeforeChange={onBeforeLmStudioChange}
        accent={accent}
        boxed={boxed}
      />
    );
  }

  return (
    <GeminiModelPicker
      value={geminiModel}
      onChange={onChangeGeminiModel}
      options={geminiOptions}
      accent={accent}
      boxed={boxed}
    />
  );
};
